# Kobe Bryant Papercraft Story (1978–2020)

Full working `v1.1.0` example built with **papercraft-biography-film**:
*3D Horizontal Pop-Up Diorama · Multi-Pose Replacement (`attachPoses`/`setPose`) · Synced Parabolic Jump Shots & Foley · Lively Puppet Acting · Bilingual Mandarin/English Voiceover & Subtitles*

[![Watch 720p Full Preview MP4](./kobe_bryant_cover_1080p.jpg)](./kobe_bryant_papercraft_720p_preview.mp4)

- **Included GitHub Preview Video:** [kobe_bryant_papercraft_720p_preview.mp4](./kobe_bryant_papercraft_720p_preview.mp4) (`1280x720`, `24 fps`, H.264/AAC, `231.29s` full length with `-14 LUFS` audio + burned-in ASS subtitles)
- **Visual Samples:**
  - [6-Panel Final Output Board](../../samples/sample_03_kobe_bryant.jpg)
  - [Ch1 Jump-Shot Arc & Rim Swish QA](../../samples/sample_03_kobe_shot_sequence.jpg)
  - [Ch3–Ch5 Action Poses & Ball Proportions QA](../../samples/sample_03_kobe_poses.jpg)

---

## Key Features Demonstrated in This Example

1. **Multi-Pose Replacement Engine (`scene.js` -> `attachPoses` / `setPose`)**
   - `pose_teen_shoot_load`: #8 afro Kobe bent-knee jump-shot gather holding the ball high before release (`0.00–0.26s`).
   - `pose_teen_shoot_release`: Airborne vertical gooseneck follow-through with empty hands as the 3D basketball arcs into the rim (`0.26–1.28s`).
   - `pose_achilles_crouch`: 2013 Achilles injury kneel-down gripping his left ankle in agony while `trainerDoc` leans in anxiously.
   - `pose_achilles_freethrow`: Gritty two-shot free-throw sequence at the spotlight line with synced net-swish audio (`142.455s`, `146.055s`).
   - `pose_dynasty_roar`: #24 double-fist championship celebration roar (`b_ch3_act_24`, `b_ch5_a`).
   - `pose_mamba_mic`: Handheld silver microphone farewell wave (`"Mamba out"`).
2. **Expressive Non-Wooden Puppet Animation (`animatePuppet`)**
   - Asymmetric alternating dominant arms while speaking (`lDom`/`rDom`), 3D `faceYaw` & `leanDir` partner turns, `reactEnv` reactive listener nods, breathing weight-shift, `160ms` paper swap-pop elasticity, and Chapter 4's limping exit walk (`limp_walk`).
3. **Regulation Ball & Plinth Proportions**
   - Chapter 1 flying basketball radius `0.23` (`by = 0.24` bounce) and Chapter 4 free-throw prop cutout `height: 0.92` on a scaled plinth (`h: 0.62`).

---

## Re-Rendering Full 1080p Locally

Set your OpenRouter key strictly via environment variable if regenerating TTS/music/sheets:

```powershell
$env:OPENROUTER_API_KEY = "your_openrouter_api_key_here"
```

1. Serve `examples/papercraft-kobe/` locally (`index.html` + `scene.js` + `assets/`) or run `papercraft`'s `capture.py` at `1080p` (`231.285s @ 24 fps`).
2. Run `mix_bball_sfx.py` after `build_audio.py` to synthesize Chapter 1 jump-shot & Chapter 4 free-throw foley into `out/master_mix.wav` (`-14 LUFS`).
3. Run `assemble_final.py --spec assemble.json` to burn in `subtitles.ass` and export the 1080p H.264/AAC master.
