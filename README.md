# 3D Papercraft Biography Film — Agent Skill

**把 3D 紙雕人物傳記電影（從角色 A-Pose 設定集、四段式活動紙偶拆件、雙語配音、Lyria 3 三樂章配樂、Three.js 橫向立體書場景到 1080p `-14 LUFS` 雙語字幕成片）完整封裝成可重複觸發的 Agent Skill。**

Build cohesive, emotional `1080p` `24 fps` 3D pop-up papercraft biography films in Three.js—complete with OpenRouter Gemini sprite sheets, 4-part articulated paper dolls with brass brads, bespoke timeline ground designs, Gemini TTS acting, 3-movement Lyria 3 orchestral soundtracks, `-14 LUFS` mastering, and bilingual ASS subtitles.

> **Security Note:** This repository contains **zero API keys or private credentials**. All API-enabled scripts read `OPENROUTER_API_KEY` from environment variables only.

---

## Visual Samples (Real 1080p Output QA Boards)

### Sample 1 — Steve Jobs《Connecting the Dots》(1955–2011)
*Bespoke Timeline:* Hand-inked calligraphy brushstroke curve + glowing **"Connecting the Dots"** stepping discs + Minimalist Apple-Gallery White Cardstock Floor Tiles.

![Steve Jobs 6-Panel 1080p QA Sample](./samples/sample_01_steve_jobs.jpg)

### Sample 2 — Morris Chang 張忠謀《The Architect of Silicon》(1931–)
*Bespoke Timeline:* 45°-chamfered Gold & Emerald photolithography silicon traces + copper via pads + Octagonal Emerald-Gold Silicon Die Plaques *(includes 1998 phone-call cameo with young Jensen Huang)*.

![Morris Chang 6-Panel 1080p QA Sample](./samples/sample_02_morris_chang.jpg)

### Sample 3 — Kobe Bryant《Dear Basketball & Mamba Mentality》(1978–2020) · `v1.1.0`
*Bespoke Timeline:* Maple court baseline rails + tactical basketball playbook dashed arc + Purple & Gold Championship Pennants, powered by our **`v1.1.0` Multi-Pose Replacement (`attachPoses`/`setPose`) & Expressive Acting Engine**.

- **Play Full 720p Preview MP4 (`231s`, `-14 LUFS` audio + ASS subtitles):** [kobe_bryant_papercraft_720p_preview.mp4](./examples/papercraft-kobe/kobe_bryant_papercraft_720p_preview.mp4)
- **Complete Reproducible Example Folder:** [examples/papercraft-kobe/](./examples/papercraft-kobe/)

![Kobe Bryant 6-Panel 1080p QA Sample](./samples/sample_03_kobe_bryant.jpg)

| Ch1 Parabolic Jump Shot & Swish QA | Ch3–Ch5 Action Poses & Proportions QA |
| :---: | :---: |
| ![Kobe Jump Shot Sequence QA](./samples/sample_03_kobe_shot_sequence.jpg) | ![Kobe Multi-Pose Replacement QA](./samples/sample_03_kobe_poses.jpg) |

---

## What's New in `v1.1.0`

- **Multi-Pose Replacement (`attachPoses` / `setPose`)**: Swap between base 4-part articulated puppets and bespoke full-body action poses (jump-shot gather & empty-hand gooseneck release, crouching Achilles ankle-clutch, free-throw follow-through, championship roar, Mamba Out mic wave) with tactile `160ms` paper swap-pop elasticity.
- **Lively Expressive Puppet Animation (`animatePuppet`)**: Asymmetric alternating dominant arms (`lDom`/`rDom`), 3D `faceYaw` & `leanDir` partner turns, `reactEnv` reactive listener nods, breathing weight-shifts, and `limp_walk` stride pacing—eliminating stiff symmetric waving.
- **Cross-Prop Rigging (`lock_arm_l` / `lock_arm_r`) & Proportion Guardrails**: Preserves held towels, clipboards, and basketballs intact via `"empty": true` manifest flags plus exact torso/head pixel calibration and visual pocket inspection rules.

---

## 7-Stage Pipeline Architecture

| Stage | Module / Script | Key Output | Quality Gate |
| :--- | :--- | :--- | :--- |
| **1. Story & Style** | `story_spec.json` + [references/timeline-styles.md](./references/timeline-styles.md) | 18-beat bilingual script + bespoke ground style | No repeated timeline motifs across subjects |
| **2. Sprite Sheets** | [scripts/generate_sheets.py](./scripts/generate_sheets.py) | 2× `1376x768` `#FBF9F4` sprite sheets | Strict 25–30° A-pose, zero cast shadows |
| **3. Cutouts** | [scripts/extract_cutouts.py](./references/art-and-rigging.md) | 13 RGBA cutouts + `_cutouts_qa.png` | Trapped background pockets cleared |
| **4. Paper-Doll Rigs** | [scripts/split_puppets.py](./scripts/split_puppets.py) | `body/head/arm_l/arm_r` + `rig_manifest.json` | 3-pose `_rig_preview.png` shoulder & neck check |
| **5. Audio & Subs** | [scripts/build_audio.py](./scripts/build_audio.py) | `-14 LUFS` `master_mix.wav`, `timeline.json`, `.ass` | 3-movement Lyria 3 + hushed-breath pause + 24 fps envelopes |
| **6. 3D Diorama QA** | [templates/scene_starter.js](./templates/scene_starter.js) | Three.js diorama + 6× `720p` chapter stills | Visual check BEFORE full 1080p render |
| **7. Final 1080p Mux** | [scripts/assemble_final.py](./scripts/assemble_final.py) | `*_1080p.mp4`, cover JPG, `final_mp4_qa_sheet.png` | `ffprobe` audit + 6-panel final frame inspection |

---

## Repository Structure

```text
papercraft-biography-film/
├── SKILL.md                      # Main Agent Skill instructions & 7-stage runbook
├── README.md                     # Bilingual project documentation & quickstart
├── LICENSE                       # MIT License
├── .gitignore                    # Excludes secrets (.env), raw audio, frames & mp4 renders
├── references/
│   ├── art-and-rigging.md        # A-pose sprite prompts, BFS alpha extraction & 4-part rigging
│   ├── timeline-styles.md        # 5 anti-monotony ground timeline & plaque motifs + Canvas code
│   ├── audio-and-subtitles.md    # 18-beat pacing, Lyria 3 scoring, -14 LUFS & ASS subtitle specs
│   └── threejs-pitfalls.md       # Essential Three.js paperkit & Windows FFmpeg guardrails
├── scripts/
│   ├── generate_sheets.py        # OpenRouter concurrent Gemini sprite-sheet generator
│   ├── extract_cutouts.py        # Border-seeded BFS alpha extractor + pocket cleaner + QA board
│   ├── split_puppets.py          # 4-part articulated puppet slicer + brads + 3-pose QA sheet
│   ├── build_audio.py            # Gemini TTS + RMS envelopes + Lyria 3 + ducking + -14 LUFS + ASS/SRT
│   └── assemble_final.py         # Relative-cwd ASS burn-in, H.264/BT.709 mux, cover & QA sheet
├── templates/
│   ├── .env.example              # Environment variable template (no secrets)
│   ├── index.html                # Bilingual interactive Three.js timeline player HUD
│   ├── scene_starter.js          # Modular Three.js diorama + Multi-Pose Swap starter scene
│   └── story_spec.example.json   # Minimal JSON schema template for build_audio.py
├── examples/
│   └── papercraft-kobe/          # Full Kobe Bryant (1978–2020) v1.1.0 example + 720p preview MP4
└── samples/
    ├── sample_01_steve_jobs.jpg         # 6-panel 1080p QA sample (Steve Jobs)
    ├── sample_02_morris_chang.jpg       # 6-panel 1080p QA sample (Morris Chang)
    ├── sample_03_kobe_bryant.jpg        # 6-panel 1080p QA sample (Kobe Bryant)
    ├── sample_03_kobe_shot_sequence.jpg # Ch1 parabolic jump-shot & rim swish QA strip
    └── sample_03_kobe_poses.jpg         # Ch3-Ch5 Multi-Pose Replacement & ball proportion QA strip
```

---

## Installation & Quick Start

### 1. Install as an Antigravity / Workspace Skill
Clone directly into your project's `.agents/skills/` folder or global `~/.gemini/config/skills/` directory:

```bash
git clone https://github.com/nutcelvischen-jpg/papercraft-biography-film.git .agents/skills/papercraft-biography-film
```

Make sure the base `papercraft` engine skill (`paperkit-2d.js`, `paperkit-3d.js`, `paper-motion.js`, `paper-life.js`, `harness.js`, `capture.py`) is also available in your skills directory.

### 2. Set Environment Requirements
```powershell
# Windows PowerShell
pip install numpy pillow requests playwright
playwright install chromium
$env:OPENROUTER_API_KEY = "your_openrouter_api_key_here"
```

Verify `ffmpeg` and `ffprobe` are on your `PATH`.

### 3. Run Pipeline Scripts with Specs
```bash
py -3 scripts/generate_sheets.py --spec my_sheets.json
py -3 scripts/extract_cutouts.py --spec my_cutouts.json
py -3 scripts/split_puppets.py   --spec my_rigs.json
py -3 scripts/build_audio.py     --spec my_story.json --out-dir ./my-film
py -3 scripts/assemble_final.py  --spec my_assemble.json
```

Just tell your AI agent:
> **「用 papercraft-biography-film 幫我製作〈人物名稱〉的 3D 紙雕傳記短片，時間軸線條要有專屬設計。」**
