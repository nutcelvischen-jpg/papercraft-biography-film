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
| `arm_l` | Viewer's left arm | `+0.036` | Cut via shoulder polygon + circular shoulder cap (`cap_r`) + ink rim + metallic brad pin |
| `arm_r` | Viewer's right arm | `+0.040` | Same clean round shoulder cap & brad pin so `-56°..+56°` rotation never reveals square corners |
| `head` | Head & neck tab | `+0.056` | `head_cut_y` chin curve + protruding rounded neck tab (`tab_drop=12–14px`) matching shirt/skin RGB so head tilts never leave floating neck gaps |

- **Metallic Paper Brads**: Warm aged brass `(204, 162, 72)` for color characters, brushed pewter `(182, 186, 192)` for monochrome/sepia early-life standees.
- **3-Pose Visual QA**: Always inspect `assets/puppets/_rig_preview.png` (`Rest 0°`, `Speak -42°/+40°/+8°`, `Gesture -56°/+52°/-8°`) to confirm:
  - No floating suit stripes, briefcase corners, or held prop fragments clinging to the torso.
  - No square shoulder tears when raised `52°`.
  - Clean `head` neck tab overlapping smoothly into the collar.
