# Three.js Papercraft & Windows FFmpeg Pitfalls

Lessons learned and verified directly across real renders—follow every rule below
to avoid black/broken geometry, inverted text, or wasted full-length renders.

## 1. Never Call `H.paper.mat(...)`
In `papercraft/lib/paperkit-3d.js`, `H.paper` is the paper **texture bundle** object passed into `prismFold({ paper: H.paper })`, NOT a namespace containing `.mat()`.
- **Wrong:** `H.paper.mat('#123456')` -> throws `TypeError: H.paper.mat is not a function` at runtime!
- **Right:**
  ```js
  import { prismFold, imageCard, paperMaterial } from 'papercraft/lib/paperkit-3d.js';
  const mat = paperMaterial({ color: '#123456', paper: H.paper });
  ```

## 2. Never Pass `roof: 'gable'` to `prismFold`
`prismFold` supports `roof: 'flat'` (and bevelled/stepped tops). Passing `roof: 'gable'` leaves a hollow roof/crash depending on polygon winding. Build pitched roofs or front gables as layered `popup()` cards instead.

## 3. Always Pass Explicit `yaw: 0` on Wide Front-Facing Banners
`H.popup(pts, paint, opts)` applies an automatic camera-facing / gentle organic yaw when `opts.yaw` is omitted. On standalone props that looks lively; on wide architectural beams (e.g., `"STAY HUNGRY · STAY FOOLISH"` atop columns), auto-yaw can twist the beam 60–90° sideways into a knife-thin edge!
- **Rule:** Always pass `yaw: 0` on wide signage, lintels, frames, and flat architectural backdrops.

## 4. `popup()` Canvas Uses Y-Up Coordinates — Flip `fillText()` Vertically!
When painting typography inside `popup(pts, (P) => { P.parts((g, ink) => { ... }); })`, the 2D context is Y-up to match 3D world height (`y = 0` at floor, `+y` upward). Drawing text directly prints every letter upside-down!
- **Rule:** Always wrap `fillText` inside a vertical Y-flip transform and negate the `y` coordinate:
  ```js
  g.save();
  g.scale(1, -1);
  g.font = 'bold 0.56px "Segoe UI", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('TITLE TEXT', 0, -2.55); // prints at world Y = +2.55 upright!
  g.restore();
  ```

## 5. Windows FFmpeg ASS Path Escaping
Passing an absolute Windows path such as `-vf "ass=D:\path\to\project\subtitles.ass"` inside FFmpeg filtergraphs breaks on the drive-letter colon and backslashes.
- **Rule:** Run `subprocess.run(..., cwd=project_root)` and always pass `-vf "ass=subtitles.ass"` as a bare relative filename inside `project_root`.

## 6. Always Run the 6-Still 720p Gate Before 1080p Full Capture
Full 1080p WebGL capture renders `~5,000–6,500` frames (~`3–5 min`). Never render the full video blind:
1. Run `capture.py` in `--still` mode at `1280x720` across 6 timestamps (`--times`)—takes <15 seconds total.
2. Visually inspect ALL 6 stills for:
   - Inverted text, sideways banners (`yaw`), or z-fighting pedestals.
   - Arm/torso clipping seams or floating props.
   - Shadow exposure clipping (`H.mixMood` brightness transitions).
3. Only after all 6 chapter stills pass cleanly, launch the full `1920x1080` `24 fps` capture.

## 7. Avoiding Wooden "Flapping Penguin" Puppet Motion
Rotating both `armL` and `armR` symmetrically up and down makes puppets look stiff and mechanical.
- **Rule:** Use `animatePuppet()`'s asymmetric alternating dominant hand weight (`lDom` / `rDom`), subtle 3D `faceYaw` & `leanDir` toward conversation partners, `reactEnv` reactive nodding on listeners, organic breathing weight-shifts, and `setPose()` replacement cards with a subtle `160ms` paper swap-pop for dramatic full-body beats (crouches, jumps, celebration roars).

## 8. Uncalibrated Action-Pose Heights & Oversized Props
Passing an arbitrary `height` (e.g., `3.7`) to an action-pose card whose tight canvas already includes raised arms or a bent knee makes the character shrink or giant-inflate on cut! Likewise, large `height = 2.0` sports-ball cutouts look like beach balls beside a `3.65` hero.
- **Rule:** Compute each pose card's Three.js `height` directly from measured torso/head pixels vs the base A-pose (`pose_Hpx / base_px_per_unit`), keep crouching heights around `70%–75%` of standing height, keep basketball cutouts `~0.9` high, and use `r ≈ 0.23` for 3D animated balls.

## 9. Over-Clearing White Uniforms / Socks in Pocket Cleanup
Blindly applying large interior `pockets` boxes on jerseys, white compression sleeves, or shoes punches transparent holes through clothing.
- **Rule:** Visually inspect interior candidate components with numbered debug overlays on dark slate before adding `pockets` entries to `cutouts.json`.
