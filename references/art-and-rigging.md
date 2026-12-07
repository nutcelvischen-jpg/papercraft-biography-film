# Art Direction, Cutouts & 4-Part Paper-Doll Rigging

This guide documents the prompt engineering, alpha extraction, pocket cleanup, and
articulated rigging method proven across the Buffett, Musk, Steve Jobs, and Morris Chang
biography films.

## 1. Sprite Sheet Layout (`1376x768`, `16:9`)

Generate **2 studio sprite sheets** per biography on a 100% solid warm-white `#FBF9F4`
background:

1. **`01_<subject>_evolution_sheet.jpg` (4 Life-Stage Standees)**:
   - Ordered left to right chronologically (e.g., Youth -> Breakthrough -> Crisis/Exile -> Elder Icon).
   - Generous empty whitespace between adjacent characters.
2. **`02_<subject>_cast_props.jpg` (Supporting Cast + Props)**:
   - **Top Row**: 4 supporting character standees in clean A-pose (collaborators, mentors, executives, cameo crossovers).
   - **Bottom Row**: 5 standalone hero props (artifacts, devices, documents, architectural tokens), zero overlap.

### Mandatory A-Pose Rigging Rules for Image Prompts
Always include these exact constraints in every character prompt:
- **Zero ground shadows**, zero pedestal bases under shoes, zero text headers/labels, zero divider lines.
- **25°–30° Clean A-Pose**: Both arms angled outward away from the torso so shoulders, armpits, hips, and legs are clearly separated by `#FBF9F4` background.
- **Props Held Outward**: Small held objects (scroll, slide rule, soldering iron, silicone wafer, briefcase, diplomatic folder) MUST be painted cleanly outward past the hip in the outer hand—NEVER resting across the abdomen or thighs, otherwise torso cuts slice the prop in half during arm animation.
- **Uniform Aesthetic**: Editorial hand-inked matte cardstock paper-doll illustration, crisp thin black ink outlines, hand-painted gouache paper grain, ~`1:3.5` stylized head-to-body proportions, zero glossy plastic sheen.

## 2. Cutout Extraction (`scripts/extract_cutouts.py`)

1. Measure bounding boxes `[x0, y0, x1, y1]` around each character/prop on the `1376x768` sheet.
2. Border-seeded BFS flood-fill samples the median border RGB and removes background pixels within Euclidean color distance `thresh` (typically `24.0–28.0`), applying a soft `0.55px` edge anti-alias filter.
3. **Enclosed Background Pockets**: Even with A-pose separation, tools or bent elbows can enclose small white triangular pockets (e.g., behind a soldering cord or briefcase handle). Inspect `_cutouts_qa.png` on a dark `#202428` matte slate and specify `pockets` boxes `[x0, y0, x1, y1, thresh]` in `cutouts.json` so `clear_pocket_box()` flood-clears those enclosed bright pixels before rigging.

## 3. 4-Part Articulated Slicing (`scripts/split_puppets.py`)

Each standing cutout is split into 4 layer-ordered PNGs exported alongside `rig_manifest.json`:

| Part | Role | Z-Order in 3D | Pivot & Overlap Treatment |
| :--- | :--- | :--- | :--- |
| `body` | Torso & legs | `0.000` | Cropped at `body_head_y` (`6–8px` above collar) with optional inner torso side seams (`draw_side_seams`) |
| `arm_l` | Viewer's left arm | `+0.036` | Cut via shoulder polygon + circular shoulder cap (`cap_r`) + ink rim + metallic brad pin (or skipped when `lock_arm_l: true`) |
| `arm_r` | Viewer's right arm | `+0.040` | Same clean round shoulder cap & brad pin so `-56°..+56°` rotation never reveals square corners (or skipped when `lock_arm_r: true`) |
| `head` | Head & neck tab | `+0.056` | `head_cut_y` chin curve + protruding rounded neck tab (`tab_drop=12–14px`) matching shirt/skin RGB so head tilts never leave floating neck gaps |

- **`lock_arm_l` / `lock_arm_r` for Crossed Held Props:** When a sprite already holds a basketball, towel, or clipboard across its waist/chest, set `"lock_arm_l": true` or `"lock_arm_r": true` (and `"draw_side_seams": false` if needed) in `rigs.json`. `split_puppets.py` keeps that arm attached on `body`, omits any side seam across the prop, writes an empty placeholder PNG, and flags `"empty": true` in `rig_manifest.json` so `placePuppet()` skips mounting a duplicate slice.
- **Metallic Paper Brads**: Warm aged brass `(204, 162, 72)` for color characters, brushed pewter `(182, 186, 192)` for monochrome/sepia early-life standees.
- **3-Pose Visual QA**: Always inspect `assets/puppets/_rig_preview.png` (`Rest 0°`, `Speak -42°/+40°/+8°`, `Gesture -56°/+52°/-8°`) AND `_bodies_audit.png` to confirm:
  - No floating suit stripes, briefcase corners, trophy shards, or basketball fragments clinging to the torso.
  - No square shoulder tears when raised `52°`.
  - Clean `head` neck tab overlapping smoothly into the collar.

## 4. Action-Pose Replacement Sheets & Pose-Scale Calibration

Simple 2D shoulder rotation cannot convincingly depict deep athletic bends (crouching to grip an injured ankle, airborne jump-shot follow-throughs, wide victory roars, or microphone farewells). Use **Multi-Pose Replacement (`attachPoses`/`setPose`)**:

1. **Prompt 3-Pose `#FFFFFF` Sheets (`03_<subject>_action_poses_*.jpg`)**:
   - Explicitly inspect and reference `01_<subject>_evolution_sheet.jpg` so face likeness, ink weight, jersey numbers, and warm watercolor paper texture match 1:1.
   - Space 3 full-body poses cleanly on flat `#FFFFFF` with **zero shadows, zero text, and zero props overlapping adjacent figures**.
   - **Empty-Hand Projectile Rule:** When a 3D projectile/ball leaves the puppet (e.g., `pose_teen_shoot_release`, `pose_achilles_freethrow`), prompt **EMPTY HANDS with no basketball** so the airborne 3D mesh separates cleanly without leaving a ghost ball in hand.
2. **Visual Pocket Verification**: Before appending `pockets` boxes to `cutouts.json`, render candidate interior bright regions with color overlays + IDs on the crops—never blindly flood-clear white leg sleeves, jersey numbers, socks, or sneakers.
3. **Exact 3D `height` Formula**: Measure the pose sprite's torso/jersey+head pixel span relative to the base A-pose (`base_px_per_unit = base_Hpx / base_world_height`), then set:
   - Standing/overhead poses: `pose_world_height ≈ pose_Hpx / base_px_per_unit` (adjusting if fingertips extend above head crown).
   - Crouching/kneeling poses: verify head pixel height matches the base character so crouching stays realistically around `70%–75%` of standing height (~`2.55–2.75` for a `3.70` hero).

## 5. Prop-to-Hero Proportion Guidelines

Keep interactive props and podium cutouts strictly scaled against `heroHeight = 3.6–3.7`:
- **Basketball / Sports Balls:** Standing cutout display height around `0.85–0.95` on compact plinths (`h: 0.55–0.65`); 3D animated basketball disc radius `~0.22–0.24` (diameter `~0.46`, fitting naturally inside the hoop rim and hero hands).
- Inspect key hero-plus-prop scenes (`trainerDoc` + kneeling hero + podium prop) at 720p before launching the full 1080p render.
