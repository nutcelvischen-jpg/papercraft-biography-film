"""
Mux 1080p Three.js WebGL capture with -14 LUFS master audio and burned-in ASS subtitles,
run ffprobe verification, extract 1080p cover JPEG, and build a 6-panel final QA board.

Spec JSON format:
{
  "project_root": ".",
  "video_in": "frames/film.mp4",
  "audio_in": "out/master_mix.wav",
  "ass_file": "subtitles.ass",
  "timeline_file": "timeline.json",
  "out_mp4": "subject_papercraft_story_1080p.mp4",
  "out_cover": "subject_cover_1080p.jpg",
  "qa_sheet": "out/final_mp4_qa_sheet.png",
  "cover_beat_id": "b_ch5_act",
  "qa_shots": [
    {"beat_id": "b_ch1_a", "label": "01. Ch1 Early Roots"},
    ...
  ]
}
"""

import argparse
import json
import os
from pathlib import Path
import subprocess

from PIL import Image, ImageDraw, ImageFont


def main() -> int:
    parser = argparse.ArgumentParser(description="Assemble final 1080p MP4 with burned-in ASS subtitles & 6-panel QA sheet.")
    parser.add_argument("--spec", required=True, help="Path to assembly JSON spec.")
    args = parser.parse_args()

    spec_path = Path(args.spec).resolve()
    spec = json.loads(spec_path.read_text(encoding="utf-8"))
    root = Path(spec.get("project_root", ".")).resolve() if Path(spec.get("project_root", ".")).is_absolute() else (spec_path.parent / spec.get("project_root", ".")).resolve()

    video_rel = spec.get("video_in", "frames/film.mp4")
    audio_rel = spec.get("audio_in", "out/master_mix.wav")
    ass_rel = spec.get("ass_file", "subtitles.ass")
    tl_path = root / spec.get("timeline_file", "timeline.json")
    out_mp4 = root / spec.get("out_mp4", "papercraft_story_1080p.mp4")
    out_cover = root / spec.get("out_cover", "papercraft_cover_1080p.jpg")
    qa_sheet = root / spec.get("qa_sheet", "out/final_mp4_qa_sheet.png")
    qa_sheet.parent.mkdir(parents=True, exist_ok=True)

    video_in = root / video_rel
    audio_in = root / audio_rel
    if not video_in.exists():
        raise FileNotFoundError(f"Missing rendered video: {video_in}")
    if not audio_in.exists():
        raise FileNotFoundError(f"Missing master audio: {audio_in}")

    # Always run ffmpeg inside cwd=root with relative -vf ass=subtitles.ass (avoids Windows C:\ colon escaping issues)
    cmd = [
        "ffmpeg", "-y",
        "-i", video_rel,
        "-i", audio_rel,
        "-vf", f"ass={ass_rel}",
        "-map", "0:v:0", "-map", "1:a:0",
        "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-profile:v", "high",
        "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
        "-movflags", "+faststart", "-shortest",
        os.path.relpath(out_mp4, root),
    ]
    subprocess.run(cmd, cwd=str(root), check=True)
    print("Muxed final 1080p MP4:", out_mp4)

    tl = json.loads(tl_path.read_text(encoding="utf-8"))
    beats = {b["id"]: (b["t0"] + b["t1"]) * 0.5 for b in tl["beats"]}
    cover_id = spec.get("cover_beat_id") or tl["beats"][-1]["id"]
    cov_t = round(beats.get(cover_id, tl["totalDur"] * 0.65), 1)
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-ss", str(cov_t), "-i", str(video_in), "-frames:v", "1", "-q:v", "2", str(out_cover)],
        check=True,
    )
    print("Saved 1080p cover:", out_cover)

    probe = subprocess.run(
        [
            "ffprobe", "-v", "error",
            "-show_entries", "format=duration,size",
            "-show_entries", "stream=codec_type,codec_name,width,height,r_frame_rate,sample_rate,channels,duration",
            "-of", "json", str(out_mp4),
        ],
        capture_output=True, text=True, check=True,
    )
    print("FFprobe:", probe.stdout)

    qa_shots = spec.get("qa_shots") or [
        {"sec": round(tl["totalDur"] * (i + 0.5) / 6.0, 2), "label": f"0{i+1}. Segment {i+1}"}
        for i in range(6)
    ]
    tw, th, pad, hh = 800, 450, 20, 36
    rows = (len(qa_shots) + 1) // 2
    board = Image.new("RGB", (2 * tw + 3 * pad, rows * (th + hh) + (rows + 1) * pad), (24, 24, 26))
    draw = ImageDraw.Draw(board)
    try:
        font = ImageFont.truetype("arial.ttf", 20)
    except Exception:
        font = ImageFont.load_default()

    for idx, item in enumerate(qa_shots):
        sec = float(beats[item["beat_id"]]) if "beat_id" in item and item["beat_id"] in beats else float(item.get("sec", 1.0))
        lbl = item["label"]
        tmp_png = root / "out" / f"_qa_{idx}.png"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{sec:.2f}", "-i", str(out_mp4), "-frames:v", "1", str(tmp_png)], check=True)
        r, c = divmod(idx, 2)
        x = pad + c * (tw + pad)
        y = pad + r * (th + hh + pad)
        im = Image.open(tmp_png).convert("RGB").resize((tw, th), Image.Resampling.LANCZOS)
        board.paste(im, (x, y))
        draw.rectangle([x, y + th, x + tw, y + th + hh], fill=(42, 42, 46))
        draw.text((x + 12, y + th + 7), lbl, fill=(248, 246, 240), font=font)
        tmp_png.unlink(missing_ok=True)

    board.save(qa_sheet)
    print("Saved final QA sheet:", qa_sheet)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
