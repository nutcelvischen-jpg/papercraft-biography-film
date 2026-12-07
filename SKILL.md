---
name: papercraft-biography-film
description: >-
  Builds complete 1080p 3D papercraft biography short films in Three.js with
  custom-rigged 4-part articulated paper-doll puppets, Multi-Pose Replacement
  (`attachPoses`/`setPose`) action sheets, lively asymmetric puppet animation,
  OpenRouter Gemini sprite sheets, bespoke per-subject ground timelines, bilingual
  Mandarin/English voiceover, 3-movement Lyria 3 orchestral scores, -14 LUFS
  loudness mastering, and burned-in ASS subtitles. Use when the user asks to
  create a biography, founder story, or historical timeline video in a handcrafted
  3D pop-up diorama paper-doll style.
license: MIT
metadata:
  author: nutcelvischen-jpg
  version: "1.1.0"
---

# 3D Papercraft Biography Film Studio

End-to-end production runbook for turning any historical figure or founder
biography into a synchronized `1920x1080` `24 fps` 3D pop-up paper diorama film.

> [!CAUTION] **Zero-Secret Rule:** All scripts read `OPENROUTER_API_KEY` from the
> process environment (`os.environ["OPENROUTER_API_KEY"]`) ONLY. Never hardcode,
> print, commit, or read keys from personal files inside generated scripts or repos.

## Companion Skills & Prerequisites

- **Core Papercraft Engine (MIT):** Activate the installed `papercraft` skill
  first for the base Three.js engine (`paperkit-2d.js`, `paperkit-3d.js`,
  `paper-motion.js`, `paper-life.js`, `harness.js`, `scripts/capture.py`).
- **Runtime Dependencies:** Python 3.11+ (`numpy`, `Pillow`, `requests`),
  Playwright + Chromium (headless WebGL capture), and `ffmpeg` / `ffprobe` on `PATH`.
- **API Environment Variable:**
  ```powershell
  $env:OPENROUTER_API_KEY = "sk-or-v1-..."   # PowerShell (replace with your key)
  ```

## 7-Stage Production Pipeline

### 1. Narrative Arc, Emotional Color & Bespoke Timeline Design
1. Design an **18-beat bilingual script** across 6 chronological chapters (`hook`,
   `ch1`..`ch6`), alternating warm Mandarin narration with poignant first-person
   English acting lines (`speaker`, `lang`, `camX/Z/Dist/Azim/pitchDeg`, `pauseAfter`).
2. Plan a **3-act atmospheric color shift** (e.g., Sepia/Monochrome Roots -> Steel
   or Crisis Tension -> Radiant Legacy Bloom) via `CUSTOM_MOODS` + `H.mixMood()`.
3. Choose a **distinct timeline path & floor plaque style** tailored to the subject
   instead of repeating generic ribbons—see [references/timeline-styles.md](./references/timeline-styles.md).

### 2. Character & Prop Sprite Sheets (`scripts/generate_sheets.py`)
Author a `sheets.json` spec requesting 2 clean studio sprite sheets on a flat
`#FBF9F4` background (`01_<subject>_evolution_sheet.jpg` with 4 life-stage figures
in 25–30° A-pose + `02_<subject>_cast_props.jpg` with 4 supporting characters in A-pose
and 5 standalone props). Enforce strict zero-shadow, zero-overlap rules in
[references/art-and-rigging.md](./references/art-and-rigging.md).
- **Optional Action-Pose Replacement Sheets:** For key dramatic beats (jump shots,
  kneeling/crouching agony, free throws, celebration roars, microphone farewells),
  add `03_<subject>_action_poses_a.jpg` (3 full-body poses per 16:9 `#FFFFFF` sheet,
  explicitly referencing `01_<subject>_evolution_sheet.jpg` for likeness/style, with
  **empty hands** on any projectile-release pose).
```bash
py -3 scripts/generate_sheets.py --spec sheets.json
```
Visually inspect every sheet before extracting cutouts. Regenerate any figure with
overlapping arms, cluttered torsos, or stray balls in release poses immediately.

### 3. Transparent Cutout Extraction (`scripts/extract_cutouts.py`)
Define pixel crop boxes `[x0, y0, x1, y1]` (plus optional enclosed `pockets` boxes)
and extract clean alpha PNGs + `_cutouts_qa.png`:
```bash
py -3 scripts/extract_cutouts.py --spec cutouts.json
```
Inspect `_cutouts_qa.png` (and visually verify labeled pocket boxes) for trapped
background pockets (under arms, between legs, around props) BEFORE punching them—never
blindly erase white jersey numbers, white leg sleeves, or socks. For action-pose
cutouts, measure pixel torso/head height against the base A-pose to lock exact 3D
`height` scaling.

### 4. 4-Part Articulated Paper-Doll Rigging (`scripts/split_puppets.py`)
Define shoulder/neck pivot coordinates (`head_p`, `arm_l_p`, `arm_r_p`, `cap_r`) for
each character in `rigs.json` and slice `body`, `head` (with neck tab), `arm_l`, and
`arm_r` (with shoulder circle caps & brass/silver brads). For supporting cast or
characters holding cross-body props (towels, clipboards, basketballs), set
`"lock_arm_l": true` or `"lock_arm_r": true` so the crossed arm stays fused on
`body` (exporting `empty: true` in `rig_manifest.json`) without slicing the prop:
```bash
py -3 scripts/split_puppets.py --spec rigs.json
```
Always inspect `_rig_preview.png` across Rest (`0°`), Speak (`-42°/+40°`), and
Gesture (`-56°/+52°`) poses before moving to 3D staging.

### 5. Bilingual Voiceover, 3-Movement Lyria 3 Score & Mastering (`scripts/build_audio.py`)
Write a `story_spec.json` (modeled on [templates/story_spec.example.json](./templates/story_spec.example.json))
and generate cached Gemini TTS (`google/gemini-3.8-flash-tts`) beats, 24 fps RMS
speech envelopes, 3-movement Lyria 3 (`google/lyria-3-pro-preview`) music with
optional **hushed-silence breath automation**, procedural paper SFX, sidechain ducking,
`-14 LUFS` `out/master_mix.wav`, `timeline.json`, `subtitles.ass`, and `subtitles.srt`:
```bash
py -3 scripts/build_audio.py --spec story_spec.json --out-dir ./my-film
```
Details on voice casting, envelope curves, and ASS styling live in [references/audio-and-subtitles.md](./references/audio-and-subtitles.md).

### 6. Three.js Horizontal Pop-Up Diorama, Pose-Swaps & 720p Stills QA
Copy the `papercraft` kit libs (`lib/` + `harness.js`) alongside [templates/index.html](./templates/index.html)
and customize [templates/scene_starter.js](./templates/scene_starter.js) for your ground,
backdrops, folded pedestals (`prismFold`), props, puppets (`attachPoses`/`setPose`),
and expressive `animatePuppet()` cues:
- Keep puppet acting lively rather than wooden: alternate asymmetric speaking arms
  (`lDom`/`rDom`), add `faceYaw`/`leanDir` turns toward conversation partners,
  `reactEnv` listener nods, organic breathing weight-shifts, and a tactile `160ms`
  swap-pop elasticity on every `setPose()` transition.
- Calibrate prop-to-hero world proportions carefully (sports balls and tabletop props
  must match regulation scale vs `heroHeight = 3.6–3.7`).
Read [references/threejs-pitfalls.md](./references/threejs-pitfalls.md) before editing `scene.js`.

**Mandatory Fast Gate:** Serve the directory locally and capture 6+ lightweight `1280x720`
chapter/action stills first; inspect every still visually (check text uprightness,
banner `yaw: 0`, puppet seam alignment, pose scale consistency, prop proportions, and
camera framing) BEFORE running full 1080p capture.

### 7. 1080p Capture, ASS Subtitle Burn-In & Final QA (`scripts/assemble_final.py`)
1. Run `papercraft`'s `capture.py` at `1920x1080`, `24 fps`, full `timeline.json` `totalDur` to produce `frames/film.mp4`.
2. Mux H.264/BT.709 video + `out/master_mix.wav` + burned-in `subtitles.ass`, verify `ffprobe`, extract cover JPEG, and build the 6-panel `out/final_mp4_qa_sheet.png`:
```bash
py -3 scripts/assemble_final.py --spec assemble.json
```
Visually inspect `out/final_mp4_qa_sheet.png` and `*_cover_1080p.jpg` before final delivery.
