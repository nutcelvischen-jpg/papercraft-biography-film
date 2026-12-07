"""Synthesize empty-gym basketball jump-shot foley synchronized to exact timeline shotTimes."""
import json
import math
import os
from pathlib import Path
import re
import struct
import subprocess
import wave

ROOT = Path(__file__).resolve().parent


def synth_bball_sfx(shot_times: list[float], total_dur: float, out_wav: Path, ft_swish_times: list[float] | None = None) -> None:
    sr = 48000
    n_samples = int(math.ceil(total_dur * sr))
    buf_l = [0.0] * n_samples
    buf_r = [0.0] * n_samples

    def add_mono(at_s: float, mono: list[float], pan: float = 0.0, gain: float = 1.0) -> None:
        i0 = int(at_s * sr)
        gl = gain * (1.0 - max(0.0, pan) * 0.45)
        gr = gain * (1.0 - max(0.0, -pan) * 0.45)
        for i, v in enumerate(mono):
            p = i0 + i
            if 0 <= p < n_samples:
                buf_l[p] += v * gl
                buf_r[p] += v * gr

    def bounce(amp: float = 0.55, pitch0: float = 122.0) -> list[float]:
        n = int(0.32 * sr)
        out = []
        seed = 918273
        for i in range(n):
            t = i / sr
            seed = (1103515245 * seed + 12345) & 0x7FFFFFFF
            noise = (seed / 1073741824.0) - 1.0
            f = pitch0 - 42.0 * (1.0 - math.exp(-t / 0.025))
            body = math.sin(2 * math.pi * f * t) * math.exp(-t / 0.055)
            slap = noise * math.exp(-t / 0.010) * 0.45
            # faint empty-gym slap echo at +75ms
            echo = (math.sin(2 * math.pi * f * max(0.0, t - 0.075)) * math.exp(-max(0.0, t - 0.075) / 0.065) * 0.16) if t >= 0.075 else 0.0
            out.append((body + slap + echo) * amp)
        return out

    def squeak() -> list[float]:
        n = int(0.11 * sr)
        out = []
        for i in range(n):
            t = i / sr
            f = 2350.0 + 480.0 * math.sin(t * 28.0)
            env = math.sin(math.pi * (i / n)) ** 1.6 * math.exp(-t / 0.045)
            out.append(math.sin(2 * math.pi * f * t) * env * 0.09)
        return out

    def net_swish() -> list[float]:
        n = int(0.34 * sr)
        out = []
        seed = 554433
        hp_prev, x_prev, lp = 0.0, 0.0, 0.0
        for i in range(n):
            t = i / sr
            seed = (1103515245 * seed + 12345) & 0x7FFFFFFF
            w = (seed / 1073741824.0) - 1.0
            # crude bandpass crisp nylon brush
            hp = 0.78 * (hp_prev + w - x_prev)
            x_prev, hp_prev = w, hp
            lp = lp * 0.48 + hp * 0.52
            env = (math.sin(math.pi * min(1.0, t / 0.22)) ** 1.1) * math.exp(-max(0.0, t - 0.05) / 0.095)
            # soft rim rattle tick
            rim = math.sin(2 * math.pi * 410.0 * t) * math.exp(-t / 0.020) * 0.09
            out.append(lp * env * 1.15 + rim)
        return out

    for t_shot in shot_times:
        # 1. Pre-shot gym sneaker squeak + crisp ball release palm slap synced to 0.26s release swap
        add_mono(max(0.0, t_shot + 0.02), squeak(), pan=-0.25, gain=0.85)
        add_mono(max(0.0, t_shot + 0.24), bounce(amp=0.36, pitch0=132.0), pan=-0.22, gain=0.72)
        # 2. Nylon net SWISH dead-center when ball reaches rim at +1.15s
        add_mono(t_shot + 1.15, net_swish(), pan=+0.28, gain=1.05)
        # 3. Decaying hardwood court double bounce after falling through net
        add_mono(t_shot + 1.62, bounce(amp=0.52, pitch0=116.0), pan=+0.24, gain=0.85)
        add_mono(t_shot + 2.02, bounce(amp=0.30, pitch0=112.0), pan=+0.20, gain=0.68)

    # Subtle spotlight arena free-throw swishes during Chapter 4 b_ch4_b
    for t_ft in (ft_swish_times or []):
        add_mono(t_ft, net_swish(), pan=+0.15, gain=0.55)
        add_mono(t_ft + 0.48, bounce(amp=0.32, pitch0=114.0), pan=+0.15, gain=0.42)

    with wave.open(str(out_wav), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        pcm = bytearray()
        for l, r in zip(buf_l, buf_r):
            pcm += struct.pack("<hh", int(max(-0.98, min(0.98, l)) * 32767), int(max(-0.98, min(0.98, r)) * 32767))
        wf.writeframes(pcm)


def main() -> int:
    tl_path = ROOT / "timeline.json"
    tl = json.loads(tl_path.read_text(encoding="utf-8"))
    by_id = {b["id"]: b for b in tl["beats"]}
    b1a = by_id["b_ch1_a"]
    b800 = by_id["b_ch1_act_800"]
    b4b = by_id["b_ch4_b"]
    shot_times = sorted([
        round(b1a["t1"] - 9.8, 3),
        round(b1a["t1"] - 6.4, 3),
        round(b1a["t1"] - 3.0, 3),
        round(b800["t0"] + 0.05, 3),
        round(b800["t0"] + 2.35, 3),
        round(b800["t0"] + 4.60, 3),
    ])
    ft_swish_times = [round(b4b["t0"] + 3.85, 3), round(b4b["t0"] + 7.45, 3)]
    tl["shotTimes"] = shot_times
    tl_path.write_text(json.dumps(tl, ensure_ascii=False, indent=2), encoding="utf-8")
    print("Updated timeline.json shotTimes:", shot_times, "ftSwishes:", ft_swish_times)

    bball_wav = ROOT / "audio" / "sfx_bball.wav"
    synth_bball_sfx(shot_times, tl["totalDur"], bball_wav, ft_swish_times=ft_swish_times)

    raw_mix = ROOT / "out" / "raw_mix.wav"
    raw_bball = ROOT / "out" / "raw_mix_bball.wav"
    master_mix = ROOT / "out" / "master_mix.wav"
    subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-i", str(raw_mix), "-i", str(bball_wav),
            "-filter_complex", "[0:a][1:a]amix=inputs=2:duration=first:normalize=0[m]",
            "-map", "[m]", "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(raw_bball),
        ],
        check=True,
    )
    null_sink = "NUL" if os.name == "nt" else "/dev/null"
    p1 = subprocess.run(["ffmpeg", "-y", "-i", str(raw_bball), "-af", "loudnorm=I=-14:TP=-1.2:LRA=9:print_format=json", "-f", "null", null_sink], capture_output=True, text=True, check=True)
    m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", p1.stderr, re.S)
    if m:
        d = json.loads(m.group(0))
        ln = f"loudnorm=I=-14:TP=-1.2:LRA=9:measured_I={d['input_i']}:measured_LRA={d['input_lra']}:measured_TP={d['input_tp']}:measured_thresh={d['input_thresh']}:offset={d['target_offset']}:linear=true"
    else:
        ln = "loudnorm=I=-14:TP=-1.2:LRA=9"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(raw_bball), "-af", ln, "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(master_mix)], check=True)
    print("Remastered out/master_mix.wav (-14 LUFS) with synced basketball foley.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
