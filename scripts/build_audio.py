"""
Bilingual Audio & Subtitle Pipeline for 3D Papercraft Biography Films:
- Cached OpenRouter Gemini TTS beats (Mandarin narration + English character acting)
- 24 fps RMS speech envelopes for puppet arm/head choreography
- 3-Movement Lyria 3 instrumental score with optional hushed-silence breath + acoustic fallback
- Procedural paper-flap / chime / telephone-ring SFX + sidechain ducking
- 2-pass -14 LUFS loudnorm mastering -> out/master_mix.wav, timeline.json, subtitles.ass, subtitles.srt

Requires environment variable OPENROUTER_API_KEY. Never stores or logs secrets.
"""

import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import re
import struct
import subprocess
import wave

import numpy as np
import requests


def load_openrouter_key() -> str:
    key = os.environ.get("OPENROUTER_API_KEY", "").strip()
    if not key:
        raise RuntimeError(
            "OPENROUTER_API_KEY environment variable is not set. "
            "Set it in your shell before running build_audio.py."
        )
    return key


def decode_tts_bytes(raw_bytes: bytes, out_wav: Path) -> None:
    raw_tmp = out_wav.with_suffix(".raw")
    raw_tmp.write_bytes(raw_bytes)
    head = raw_bytes[:16]
    is_container = (
        head.startswith(b"RIFF")
        or head.startswith(b"ID3")
        or head.startswith(b"fLaC")
        or head.startswith(b"OggS")
        or (len(head) >= 2 and head[0] == 0xFF and (head[1] & 0xE0) == 0xE0)
    )
    af = (
        "silenceremove=start_periods=1:start_threshold=-45dB:detection=peak,"
        "areverse,silenceremove=start_periods=1:start_threshold=-45dB:detection=peak,areverse"
    )
    if is_container:
        cmd = ["ffmpeg", "-y", "-i", str(raw_tmp), "-ar", "48000", "-ac", "1", "-af", af, str(out_wav)]
    else:
        cmd = ["ffmpeg", "-y", "-f", "s16le", "-ar", "24000", "-ac", "1", "-i", str(raw_tmp), "-ar", "48000", "-ac", "1", "-af", af, str(out_wav)]
    subprocess.run(cmd, capture_output=True, check=True)
    raw_tmp.unlink(missing_ok=True)


def gen_tts_beat(key: str, beat: dict, voice_map: dict, beats_dir: Path) -> tuple[str, float, str]:
    out_wav = beats_dir / f"{beat['id']}.wav"
    tag_file = Path(str(out_wav) + ".hash")
    voices = voice_map[beat["speaker"]]
    cache_tag = hashlib.sha1(f"{voices[0]}:{beat['voice_text']}".encode("utf-8")).hexdigest()[:12]
    if out_wav.exists() and tag_file.exists() and tag_file.read_text(encoding="utf-8").strip() == cache_tag:
        with wave.open(str(out_wav), "rb") as w:
            return str(out_wav), w.getnframes() / float(w.getframerate()), voices[0]

    last_err = None
    for v in voices:
        try:
            r = requests.post(
                "https://openrouter.ai/api/v1/audio/speech",
                headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
                json={"model": "google/gemini-3.8-flash-tts", "input": beat["voice_text"], "voice": v},
                timeout=60,
            )
            if r.ok and len(r.content) > 512:
                decode_tts_bytes(r.content, out_wav)
                tag_file.write_text(hashlib.sha1(f"{v}:{beat['voice_text']}".encode("utf-8")).hexdigest()[:12], encoding="utf-8")
                with wave.open(str(out_wav), "rb") as w:
                    return str(out_wav), w.getnframes() / float(w.getframerate()), v
            last_err = f"{r.status_code} {r.text[:140]}"
        except Exception as exc:
            last_err = str(exc)
    raise RuntimeError(f"TTS failed for {beat['id']}: {last_err}")


def compute_envelope(wav_path: str, fps: int = 24) -> list[float]:
    with wave.open(wav_path, "rb") as wf:
        sr = wf.getframerate()
        raw = wf.readframes(wf.getnframes())
    samples = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    hop = max(1, int(round(sr / fps)))
    n_frames = max(1, int(math.ceil(len(samples) / hop)))
    rms = np.zeros(n_frames, dtype=np.float32)
    for i in range(n_frames):
        seg = samples[i * hop : (i + 1) * hop]
        if len(seg) > 0:
            rms[i] = float(np.sqrt(np.mean(seg * seg)))
    voiced = rms[rms > rms.max() * 0.04]
    ref = float(np.percentile(voiced, 95)) if len(voiced) > 3 else max(1e-5, float(rms.max()))
    norm = np.clip(rms / max(ref, 1e-5), 0.0, 1.0)
    smoothed = np.zeros_like(norm)
    cur = 0.0
    for i, val in enumerate(norm):
        v = float(val)
        cur = cur + (v - cur) * (0.52 if v > cur else 0.24)
        smoothed[i] = cur
    if smoothed.max() > 0.05:
        smoothed = np.clip(smoothed / smoothed.max(), 0.0, 1.0)
    return [round(float(x), 2) for x in smoothed]


def try_lyria_clip(key: str, prompt: str, out_path: Path) -> str | None:
    if out_path.exists() and out_path.stat().st_size > 40000:
        return str(out_path)
    import base64

    for model_id in ("google/lyria-3-pro-preview", "google/lyria-3-clip-preview"):
        try:
            r = requests.post(
                "https://openrouter.ai/api/v1/chat/completions",
                headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
                json={"model": model_id, "modalities": ["audio", "text"], "stream": True, "messages": [{"role": "user", "content": prompt}]},
                timeout=120,
                stream=True,
            )
            if not r.ok:
                continue
            b64_chunks: list[str] = []
            for raw_line in r.iter_lines(decode_unicode=True):
                if not raw_line or not raw_line.startswith("data:"):
                    continue
                payload = raw_line[5:].strip()
                if payload == "[DONE]":
                    break
                try:
                    ev = json.loads(payload)
                except Exception:
                    continue
                for ch in ev.get("choices", []):
                    delta = ch.get("delta") or ch.get("message") or {}
                    aud = delta.get("audio")
                    if isinstance(aud, dict) and aud.get("data"):
                        b64_chunks.append(aud["data"])
                    cont = delta.get("content")
                    if isinstance(cont, list):
                        for item in cont:
                            if isinstance(item, dict) and item.get("type") in ("output_audio", "audio") and item.get("data"):
                                b64_chunks.append(item["data"])
            if b64_chunks:
                raw_tmp = Path(str(out_path) + ".raw")
                raw_tmp.write_bytes(base64.b64decode("".join(b64_chunks)))
                subprocess.run(["ffmpeg", "-y", "-i", str(raw_tmp), "-ar", "48000", "-ac", "2", str(out_path)], capture_output=True, check=True)
                raw_tmp.unlink(missing_ok=True)
                print(f"Generated Lyria 3 track ({model_id}) -> {out_path.name}", flush=True)
                return str(out_path)
        except Exception as exc:
            print(f"Lyria ({model_id}) fallback note: {exc}")
    return None


def synth_acoustic_fallback(out_path: Path, dur: float = 32.0) -> str:
    sr = 48000
    n = int(dur * sr)
    L = np.zeros(n, dtype=np.float32)
    chords = [(48, [60, 64, 67, 72]), (45, [57, 60, 64, 69]), (41, [53, 57, 60, 65]), (43, [55, 59, 62, 67])]
    bar = 4.0
    for b_idx in range(int(dur / bar)):
        _, arp = chords[b_idx % len(chords)]
        bt = b_idx * bar
        for k, m in enumerate(arp):
            f = 440.0 * (2.0 ** ((m - 69) / 12.0))
            i0 = int((bt + k * 0.6) * sr)
            i1 = min(n, int((bt + k * 0.6 + 2.5) * sr))
            lt = np.arange(i1 - i0, dtype=np.float32) / sr
            L[i0:i1] += np.sin(2 * np.pi * f * lt) * (1 - np.exp(-lt / 0.015)) * np.exp(-lt / 1.4) * 0.12
    raw_wav = Path(str(out_path) + ".dry.wav")
    with wave.open(str(raw_wav), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        inter = np.empty(n * 2, dtype=np.int16)
        inter[0::2] = np.clip(L * 24000, -32767, 32767).astype(np.int16)
        inter[1::2] = inter[0::2]
        wf.writeframes(inter.tobytes())
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(raw_wav), "-af", "aecho=0.8:0.88:42|78:0.25|0.16", "-ar", "48000", "-ac", "2", str(out_path)],
        check=True,
    )
    raw_wav.unlink(missing_ok=True)
    return str(out_path)


def make_bgm_wav(key: str, spec: dict, total_dur: float, built_beats: list[dict], audio_dir: Path, out_wav: Path) -> None:
    by_id = {b["id"]: b for b in built_beats}
    mv = spec.get("lyria_movements") or {}
    m1 = mv.get("act1") or {}
    m2 = mv.get("act2") or {}
    m3 = mv.get("act3") or {}

    t_act2 = by_id[m2["start_beat_id"]]["t0"] if m2.get("start_beat_id") in by_id else total_dur * 0.34
    t_act3 = by_id[m3["start_beat_id"]]["t0"] if m3.get("start_beat_id") in by_id else total_dur * 0.67

    c1 = try_lyria_clip(key, m1.get("prompt", "Warm acoustic guitar and upright piano, 80 bpm, instrumental, no vocals"), audio_dir / m1.get("out_name", "lyria_act1.wav")) or synth_acoustic_fallback(audio_dir / "fallback_act1.wav")
    c2 = try_lyria_clip(key, m2.get("prompt", "Cello and determined hopeful strings, 94 bpm, instrumental, no vocals"), audio_dir / m2.get("out_name", "lyria_act2.wav")) or synth_acoustic_fallback(audio_dir / "fallback_act2.wav")
    c3 = try_lyria_clip(key, m3.get("prompt", "Luminous minimalist piano and warm serene orchestral strings, 72 bpm, instrumental, no vocals"), audio_dir / m3.get("out_name", "lyria_act3.wav")) or synth_acoustic_fallback(audio_dir / "fallback_act3.wav")

    d1 = max(4.0, t_act2 + 1.8)
    d2 = max(4.0, t_act3 - t_act2 + 1.8)
    d3 = max(4.0, total_dur - t_act3 + 1.8)
    fade_out_st = max(1.0, total_dur - 3.6)

    hush_id = spec.get("hush_beat_id")
    if hush_id and hush_id in by_id:
        t_hush = by_id[hush_id]["t0"]
        hush_fade = max(1.0, t_hush - 0.65)
        hush_low_st = max(1.0, t_hush - 0.20)
        hush_low_en = t_hush + 1.40
        hush_swell = t_hush + 3.00
        vol_expr = (
            f"if(lt(t,{hush_fade:.2f}),1.0,"
            f"if(lt(t,{hush_low_st:.2f}),1.0-0.93*(t-{hush_fade:.2f})/{max(0.05, hush_low_st - hush_fade):.2f},"
            f"if(lt(t,{hush_low_en:.2f}),0.07,"
            f"if(lt(t,{hush_swell:.2f}),0.07+0.93*(t-{hush_low_en:.2f})/{max(0.05, hush_swell - hush_low_en):.2f},1.05))))"
        )
        vol_filter = f"volume='{vol_expr}':eval=frame,"
    else:
        vol_filter = ""

    fc = (
        f"[0:a]aloop=loop=-1:size=2000000000,atrim=0:{d1:.3f},asetpts=PTS-STARTPTS[a0];"
        f"[1:a]aloop=loop=-1:size=2000000000,atrim=0:{d2:.3f},asetpts=PTS-STARTPTS[a1];"
        f"[2:a]aloop=loop=-1:size=2000000000,atrim=0:{d3:.3f},asetpts=PTS-STARTPTS[a2];"
        f"[a0][a1]acrossfade=d=1.8:c1=tri:c2=tri[a01];"
        f"[a01][a2]acrossfade=d=1.8:c1=tri:c2=tri,atrim=0:{total_dur:.3f},"
        f"{vol_filter}"
        f"afade=t=in:st=0:d=0.9,afade=t=out:st={fade_out_st:.3f}:d=3.4[bgm]"
    )
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", c1, "-i", c2, "-i", c3, "-filter_complex", fc, "-map", "[bgm]", "-ar", "48000", "-ac", "2", str(out_wav)],
        check=True,
    )
    print("Built 3-movement soundtrack ->", out_wav.name, flush=True)


def make_sfx_wav(total_dur: float, chapter_starts: list[float], chime_times: list[float], phone_times: list[float], out_wav: Path) -> None:
    sr = 48000
    n_samples = int(math.ceil(total_dur * sr))
    buf = [0.0] * (n_samples * 2)

    def add(at_s: float, mono: list[float], gain: float) -> None:
        i0 = int(at_s * sr)
        for i, s in enumerate(mono):
            p = i0 + i
            if 0 <= p < n_samples:
                buf[2 * p] += s * gain
                buf[2 * p + 1] += s * gain

    def paper_flap(d: float = 0.22) -> list[float]:
        n = int(d * sr)
        out, seed, lp1, lp2 = [], 4242, 0.0, 0.0
        for i in range(n):
            seed = (1103515245 * seed + 12345) & 0x7FFFFFFF
            w = (seed / 1073741824.0) - 1.0
            lp1 = lp1 * 0.90 + w * 0.10
            lp2 = lp2 * 0.94 + lp1 * 0.06
            env = math.sin(math.pi * (i / n)) ** 1.3
            thud = math.sin(2 * math.pi * 108 * (i / sr)) * math.exp(-i / (0.045 * sr)) * 0.35
            out.append(lp2 * env * 1.8 + thud)
        return out

    def chime() -> list[float]:
        freqs = [523.25, 659.25, 783.99, 1046.5]
        n = int(0.95 * sr)
        out = []
        for i in range(n):
            t = i / sr
            v = sum(math.sin(2 * math.pi * f * t) * math.exp(-max(0.0, t - k * 0.07) / 0.28) for k, f in enumerate(freqs) if t >= k * 0.07)
            out.append(v * 0.13)
        return out

    def vintage_phone_ring() -> list[float]:
        n = int(0.85 * sr)
        out = []
        for i in range(n):
            t = i / sr
            ring = (math.sin(2 * math.pi * 1020 * t) + math.sin(2 * math.pi * 1240 * t)) * (0.5 + 0.5 * math.sin(2 * math.pi * 22 * t))
            gate = 1.0 if (t < 0.32 or (0.44 < t < 0.78)) else 0.0
            out.append(ring * gate * 0.14)
        return out

    for tf in chapter_starts:
        add(max(0.0, tf - 0.14), paper_flap(), 0.30)
    for tc in chime_times:
        add(max(0.0, tc), chime(), 0.23)
    for tp in phone_times:
        add(max(0.0, tp), vintage_phone_ring(), 0.26)

    with wave.open(str(out_wav), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(sr)
        pcm = bytearray()
        for s in buf:
            pcm += struct.pack("<h", int(max(-0.98, min(0.98, s)) * 32767))
        w.writeframes(pcm)


def fmt_srt_ts(sec: float) -> str:
    ms = int(round(sec * 1000))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def fmt_ass_ts(sec: float) -> str:
    cs = int(round(sec * 100))
    h, cs = divmod(cs, 360000)
    m, cs = divmod(cs, 6000)
    s, cs = divmod(cs, 100)
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


def wrap_cjk(text: str, max_chars: int = 34) -> str:
    if len(text) <= max_chars:
        return text
    mid = len(text) // 2
    for off in range(0, 10):
        for cand in (mid + off, mid - off):
            if 0 < cand < len(text) and text[cand - 1] in "，。、；：！？—」』 ":
                return text[:cand].strip() + r"\N" + text[cand:].strip()
    return text[:mid].strip() + r"\N" + text[mid:].strip()


def wrap_en(text: str, max_chars: int = 70) -> str:
    words, lines, cur = text.split(), [], ""
    for w in words:
        if len(cur) + len(w) + 1 <= max_chars:
            cur = (cur + " " + w).strip()
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return r"\N".join(lines)


def write_subtitles(spec: dict, built_beats: list[dict], chapter_bounds: dict, total_dur: float, out_root: Path) -> None:
    speaker_labels = spec.get("speaker_labels") or {}
    chapter_badges = spec.get("chapter_badges") or {}

    with open(out_root / "subtitles.srt", "w", encoding="utf-8") as f:
        for i, b in enumerate(built_beats, 1):
            sp_lbl = speaker_labels.get(b["speaker"], "")
            txt = f"[{sp_lbl}] {b['en_text']}\n{b['zh_text']}" if b.get("en_text") else b["zh_text"]
            f.write(f"{i}\n{fmt_srt_ts(b['t0'])} --> {fmt_srt_ts(b['t1'])}\n{txt}\n\n")

    title = spec.get("title", "Papercraft Biography Story")
    ass_header = f"""[Script Info]
Title: {title}
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Narrator,Microsoft JhengHei,40,&H00E4F2FA,&H000000FF,&H3012100E,&H00000000,-1,0,0,0,100,100,0.8,0,3,10,0,2,90,90,26,1
Style: ActZH,Microsoft JhengHei,36,&H00E4F2FA,&H000000FF,&H3012100E,&H00000000,0,0,0,0,100,100,0.6,0,3,10,0,2,90,90,24,1
Style: ChapterPill,Segoe UI,28,&H00E4F2FA,&H000000FF,&H34181512,&H00000000,-1,0,0,0,100,100,2.0,0,3,12,0,7,48,48,36,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    events = []
    for ch, (c_start, c_end) in chapter_bounds.items():
        badge = chapter_badges.get(ch, "")
        if badge:
            events.append(f"Dialogue: 1,{fmt_ass_ts(c_start)},{fmt_ass_ts(min(total_dur, c_end))},ChapterPill,,0,0,0,,{{\\fad(350,350)}}{badge}")
    for b in built_beats:
        t0, t1 = fmt_ass_ts(b["t0"]), fmt_ass_ts(b["t1"])
        if b.get("lang") == "en":
            sp = speaker_labels.get(b["speaker"], b["speaker"]).upper()
            txt = f"{{\\fad(120,120)\\fs24\\b1\\c&H006FD4FF&}}[ {sp} ]\\N{{\\fs34\\b1\\c&H0098E6B8&}}{wrap_en(b['en_text'], 70)}\\N{{\\fs34\\b0\\c&H00E4F2FA&}}{wrap_cjk(b['zh_text'], 38)}"
            events.append(f"Dialogue: 2,{t0},{t1},ActZH,,0,0,24,,{txt}")
        else:
            events.append(f"Dialogue: 2,{t0},{t1},Narrator,,0,0,26,,{{\\fad(140,140)}}{wrap_cjk(b['zh_text'], 34)}")
    (out_root / "subtitles.ass").write_text(ass_header + "\n".join(events) + "\n", encoding="utf-8")
    print("Wrote bilingual subtitles.srt & subtitles.ass", flush=True)


def main() -> int:
    parser = argparse.ArgumentParser(description="Build bilingual TTS, Lyria 3 score, -14 LUFS mix & ASS/SRT.")
    parser.add_argument("--spec", required=True, help="Path to story JSON spec.")
    parser.add_argument("--out-dir", default="", help="Project root output directory (defaults to spec parent).")
    args = parser.parse_args()

    spec_path = Path(args.spec).resolve()
    spec = json.loads(spec_path.read_text(encoding="utf-8"))
    out_root = Path(args.out_dir).resolve() if args.out_dir else spec_path.parent
    audio_dir = out_root / "audio"
    beats_dir = audio_dir / "beats"
    out_dir = out_root / "out"
    beats_dir.mkdir(parents=True, exist_ok=True)
    out_dir.mkdir(parents=True, exist_ok=True)

    key = load_openrouter_key()
    voice_map = spec["voice_map"]
    t = 0.65
    built_beats, chapter_bounds, chapter_starts, seen = [], {}, [], set()
    for b in spec["beats"]:
        wav, dur, used_voice = gen_tts_beat(key, b, voice_map, beats_dir)
        env = compute_envelope(wav, fps=24)
        t0, t1 = round(t, 3), round(t + dur, 3)
        built_beats.append(dict(b, t0=t0, t1=t1, dur=round(dur, 3), wav=wav, used_voice=used_voice, envFps=24, env=env))
        ch = b["chapter"]
        if ch not in seen:
            seen.add(ch)
            chapter_starts.append(t0)
            chapter_bounds[ch] = [t0, t1 + b["pauseAfter"]]
        else:
            chapter_bounds[ch][1] = t1 + b["pauseAfter"]
        print(f"Beat {b['id']:22s} [{b['speaker']:13s}/{used_voice:6s}] {t0:6.2f}s -> {t1:6.2f}s ({dur:5.2f}s)", flush=True)
        t = t1 + b["pauseAfter"]

    total_dur = round(t + 1.2, 3)
    chapter_bounds[built_beats[-1]["chapter"]][1] = total_dur
    bgm_wav = audio_dir / "bgm_lyria.wav"
    make_bgm_wav(key, spec, total_dur, built_beats, audio_dir, bgm_wav)

    by_id = {b["id"]: b["t0"] for b in built_beats}
    chime_times = [by_id[bid] for bid in (spec.get("sfx_chime_beat_ids") or []) if bid in by_id]
    phone_times = [max(0.0, by_id[bid] - 0.88) for bid in (spec.get("sfx_phone_beat_ids") or []) if bid in by_id]
    sfx_wav = audio_dir / "sfx.wav"
    make_sfx_wav(total_dur, chapter_starts, chime_times, phone_times, sfx_wav)

    raw_mix = out_dir / "raw_mix.wav"
    master_mix = out_dir / "master_mix.wav"
    inputs = ["-i", str(bgm_wav), "-i", str(sfx_wav)]
    fc_parts, v_labels = [], []
    for i, b in enumerate(built_beats):
        inputs += ["-i", b["wav"]]
        lbl = f"v{i}"
        d_ms = int(round(b["t0"] * 1000))
        fc_parts.append(f"[{i+2}:a]aresample=48000,aformat=channel_layouts=stereo,adelay={d_ms}|{d_ms},apad=whole_dur={total_dur:.3f}[{lbl}]")
        v_labels.append(f"[{lbl}]")
    fc_parts.append("".join(v_labels) + f"amix=inputs={len(built_beats)}:duration=longest:normalize=0,acompressor=threshold=-18dB:ratio=2.8:attack=5:release=90,volume=1.65[voice]")
    fc_parts.append("[0:a]volume=0.34[mus]")
    fc_parts.append("[voice]asplit=2[v_main][v_sc]")
    fc_parts.append("[mus][v_sc]sidechaincompress=threshold=0.02:ratio=5.2:attack=25:release=280[mus_duck]")
    fc_parts.append("[1:a]aresample=48000,aformat=channel_layouts=stereo,volume=0.72[sfx]")
    fc_parts.append("[v_main][mus_duck][sfx]amix=inputs=3:duration=first:normalize=0[mix]")

    subprocess.run(["ffmpeg", "-y", "-loglevel", "error"] + inputs + ["-filter_complex", ";".join(fc_parts), "-map", "[mix]", "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(raw_mix)], check=True)
    null_sink = "NUL" if os.name == "nt" else "/dev/null"
    p1 = subprocess.run(["ffmpeg", "-y", "-i", str(raw_mix), "-af", "loudnorm=I=-14:TP=-1.2:LRA=9:print_format=json", "-f", "null", null_sink], capture_output=True, text=True, check=True)
    m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", p1.stderr, re.S)
    if m:
        d = json.loads(m.group(0))
        ln = f"loudnorm=I=-14:TP=-1.2:LRA=9:measured_I={d['input_i']}:measured_LRA={d['input_lra']}:measured_TP={d['input_tp']}:measured_thresh={d['input_thresh']}:offset={d['target_offset']}:linear=true"
    else:
        ln = "loudnorm=I=-14:TP=-1.2:LRA=9"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(raw_mix), "-af", ln, "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(master_mix)], check=True)

    write_subtitles(spec, built_beats, chapter_bounds, total_dur, out_root)
    (out_root / "timeline.json").write_text(
        json.dumps({"totalDur": total_dur, "chapters": chapter_bounds, "beats": [{k: v for k, v in b.items() if k != "wav"} for b in built_beats]}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"Audio complete: totalDur={total_dur:.2f}s -> {master_mix}", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
