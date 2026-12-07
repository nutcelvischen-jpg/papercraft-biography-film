"""
Split full-body transparent character cutouts into 4-part articulated paper-doll puppets
(body, head + neck tab, arm_l, arm_r + shoulder caps & metallic brads) + 3-pose QA sheet.

Spec JSON format:
{
  "cutouts_dir": "./assets/cutouts",
  "out_dir": "./assets/puppets",
  "puppets": [
    {
      "name": "hero_young",
      "head_p": [160, 122],
      "arm_l_p": [92, 156],
      "arm_r_p": [224, 156],
      "head_cut_y": 126,
      "body_head_y": 114,
      "armpit_y": 218,
      "seam_l_x": 100,
      "seam_r_x": 216,
      "cap_r": 20.0,
      "skin_rgb": [228, 188, 154],
      "mono": false,
      "draw_side_seams": false,
      "arm_l_poly_pts": [[0, 132], [102, 132], [96, 218], [92, 445], [0, 445]],
      "arm_r_poly_pts": [[214, 132], [320, 132], [320, 445], [220, 445], [216, 218]]
    }
  ]
}
"""

import argparse
from collections import deque
import json
from pathlib import Path
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUTLINE_RGBA = (36, 29, 24, 255)


def poly_mask(size: tuple[int, int], poly: list[tuple[float, float]]) -> np.ndarray:
    m = Image.new("L", size, 0)
    ImageDraw.Draw(m).polygon([tuple(pt) for pt in poly], fill=255)
    return np.array(m) > 127


def circle_mask(size: tuple[int, int], center: tuple[float, float], r: float) -> np.ndarray:
    m = Image.new("L", size, 0)
    cx, cy = center
    ImageDraw.Draw(m).ellipse([cx - r, cy - r, cx + r, cy + r], fill=255)
    return np.array(m) > 127


def keep_largest_component(mask: np.ndarray, min_pixels: int = 180) -> np.ndarray:
    H, W = mask.shape
    visited = np.zeros_like(mask, dtype=bool)
    out = np.zeros_like(mask, dtype=bool)
    for y in range(H):
        for x in range(W):
            if mask[y, x] and not visited[y, x]:
                q = deque([(y, x)])
                visited[y, x] = True
                comp = []
                while q:
                    cy, cx = q.popleft()
                    comp.append((cy, cx))
                    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < H and 0 <= nx < W and mask[ny, nx] and not visited[ny, nx]:
                            visited[ny, nx] = True
                            q.append((ny, nx))
                if len(comp) >= min_pixels:
                    for py, px in comp:
                        out[py, px] = True
    return out


def paint_brad(img: Image.Image, center: tuple[float, float], r: float, mono: bool = False) -> None:
    d = ImageDraw.Draw(img)
    cx, cy = center
    fill_col = (182, 186, 192, 255) if mono else (204, 162, 72, 255)
    hi_col = (232, 235, 240, 235) if mono else (242, 224, 175, 235)
    d.ellipse([cx - r - 1.1, cy - r - 1.1, cx + r + 1.1, cy + r + 1.1], fill=OUTLINE_RGBA)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=fill_col)
    hr = max(1.2, r * 0.36)
    d.ellipse([cx - r * 0.42, cy - r * 0.42, cx - r * 0.42 + hr * 2, cy - r * 0.42 + hr * 2], fill=hi_col)


def extend_neck_tab(
    head_im: Image.Image,
    pivot: tuple[float, float],
    neck_w: float,
    tab_drop: float,
    skin_rgb: tuple[int, int, int],
) -> Image.Image:
    W, H = head_im.size
    px, py = pivot
    tab = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(tab).rounded_rectangle(
        [px - neck_w * 0.5, py - 12, px + neck_w * 0.5, py + tab_drop],
        radius=neck_w * 0.42,
        fill=(*skin_rgb, 255),
    )
    tab.alpha_composite(head_im)
    return tab


def clean_limb(
    base_arr: np.ndarray,
    limb_mask: np.ndarray,
    cap_center: tuple[float, float],
    cap_r: float,
    mono: bool = False,
) -> Image.Image:
    H, W, _ = base_arr.shape
    cap = circle_mask((W, H), cap_center, cap_r)
    combined = keep_largest_component(limb_mask & ((base_arr[:, :, 3] > 35) | cap), min_pixels=200)
    im_arr = np.zeros_like(base_arr)
    im_arr[combined] = base_arr[combined]
    need_fill = cap & combined & (im_arr[:, :, 3] < 200)
    if np.any(need_fill):
        valid = combined & (base_arr[:, :, 3] > 210)
        if not mono:
            valid = valid & (base_arr[:, :, :3].mean(axis=2) < 218)
        if np.any(valid):
            im_arr[need_fill, :3] = np.median(base_arr[valid][:, :3], axis=0).astype(np.uint8)
            im_arr[need_fill, 3] = 255
    km_img = Image.fromarray(((im_arr[:, :, 3] > 80).astype(np.uint8) * 255), "L")
    eroded = np.array(km_img.filter(ImageFilter.MinFilter(5))) > 127
    im_arr[(im_arr[:, :, 3] > 80) & (~eroded) & cap] = np.array(OUTLINE_RGBA, dtype=np.uint8)
    im = Image.fromarray(im_arr, "RGBA")
    paint_brad(im, cap_center, r=3.6 if H < 460 else 4.4, mono=mono)
    return im


def split_one(im: Image.Image, cfg: dict) -> dict:
    W, H = im.size
    arr = np.array(im)
    head_p = tuple(cfg["head_p"])
    arm_l_p = tuple(cfg["arm_l_p"])
    arm_r_p = tuple(cfg["arm_r_p"])
    head_cut_y = float(cfg["head_cut_y"])
    body_head_y = float(cfg["body_head_y"])
    armpit_y = float(cfg["armpit_y"])
    seam_l_x = float(cfg["seam_l_x"])
    seam_r_x = float(cfg["seam_r_x"])
    cap_r = float(cfg.get("cap_r", 20.0))
    skin_rgb = tuple(int(c) for c in cfg.get("skin_rgb", [228, 188, 154]))
    mono = bool(cfg.get("mono", False))
    draw_side_seams = bool(cfg.get("draw_side_seams", False))
    lock_l = bool(cfg.get("lock_arm_l", False))
    lock_r = bool(cfg.get("lock_arm_r", False))

    hx, _ = head_p
    head_poly = [
        (0, 0), (W, 0), (W, head_cut_y),
        (hx + 28, head_cut_y + 4), (hx, head_cut_y + 10), (hx - 28, head_cut_y + 4),
        (0, head_cut_y),
    ]
    head_raw = Image.fromarray(np.where(poly_mask((W, H), head_poly)[:, :, None], arr, 0).astype(np.uint8), "RGBA")
    head_im = extend_neck_tab(head_raw, head_p, neck_w=24 if W < 260 else 30, tab_drop=13, skin_rgb=skin_rgb)

    gap = 6 if W > 260 else 4
    arm_l_poly = cfg.get("arm_l_poly_pts") or [
        (0, arm_l_p[1] - 24), (seam_l_x + 12, arm_l_p[1] - 24),
        (seam_l_x, armpit_y), (seam_l_x - gap, armpit_y + 18),
        (seam_l_x - gap, int(H * 0.82)), (0, int(H * 0.82)),
    ]
    arm_r_poly = cfg.get("arm_r_poly_pts") or [
        (seam_r_x - 12, arm_r_p[1] - 24), (W, arm_r_p[1] - 24),
        (W, int(H * 0.82)), (seam_r_x + gap, int(H * 0.82)),
        (seam_r_x + gap, armpit_y + 18), (seam_r_x, armpit_y),
    ]
    arm_l_m = np.zeros((H, W), dtype=bool) if lock_l else (poly_mask((W, H), arm_l_poly) | circle_mask((W, H), arm_l_p, cap_r))
    arm_r_m = np.zeros((H, W), dtype=bool) if lock_r else (poly_mask((W, H), arm_r_poly) | circle_mask((W, H), arm_r_p, cap_r))
    arm_l_im = Image.new("RGBA", (8, 8), (0, 0, 0, 0)) if lock_l else clean_limb(arr, arm_l_m, arm_l_p, cap_r, mono=mono)
    arm_r_im = Image.new("RGBA", (8, 8), (0, 0, 0, 0)) if lock_r else clean_limb(arr, arm_r_m, arm_r_p, cap_r, mono=mono)

    body_arr = arr.copy()
    body_arr[poly_mask((W, H), [(0, 0), (W, 0), (W, body_head_y), (0, body_head_y)])] = 0
    if not lock_l:
        body_arr[arm_l_m] = 0
    if not lock_r:
        body_arr[arm_r_m] = 0
    cleaned = np.zeros_like(body_arr)
    keep = keep_largest_component(body_arr[:, :, 3] > 35, min_pixels=180)
    cleaned[keep] = body_arr[keep]
    body_im = Image.fromarray(cleaned, "RGBA")
    if draw_side_seams:
        d = ImageDraw.Draw(body_im)
        y_bot = min(H - 60, armpit_y + (145 if H > 500 else 100))
        if not lock_l:
            d.line([(seam_l_x + 2, armpit_y - 12), (seam_l_x + 1, armpit_y + 10), (seam_l_x + 2, y_bot)], fill=OUTLINE_RGBA, width=3)
        if not lock_r:
            d.line([(seam_r_x - 2, armpit_y - 12), (seam_r_x - 1, armpit_y + 10), (seam_r_x - 2, y_bot)], fill=OUTLINE_RGBA, width=3)

    return {
        "canvas": [W, H],
        "empty": {"arm_l": lock_l, "arm_r": lock_r},
        "parts": {
            "body": (body_im, [W / 2.0, float(H)]),
            "head": (head_im, list(head_p)),
            "arm_l": (arm_l_im, list(arm_l_p)),
            "arm_r": (arm_r_im, list(arm_r_p)),
        },
    }


def crop_and_save(im: Image.Image, path: Path, pad: int = 4) -> list[int]:
    W, H = im.size
    ys, xs = np.where(np.array(im)[:, :, 3] > 10)
    if len(xs) == 0:
        im.save(path)
        return [0, 0, W, H]
    x0, y0 = max(0, int(xs.min()) - pad), max(0, int(ys.min()) - pad)
    x1, y1 = min(W, int(xs.max()) + 1 + pad), min(H, int(ys.max()) + 1 + pad)
    im.crop((x0, y0, x1, y1)).save(path)
    return [x0, y0, x1, y1]


def compose_pose(spec: dict, al: float, ar: float, hd: float) -> Image.Image:
    W, H = spec["canvas"]
    pad = 160
    CW, CH = W + pad * 2, H + pad
    canvas = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
    ox, oy = pad, int(pad * 0.65)
    for k, deg in [("body", 0.0), ("arm_l", al), ("arm_r", ar), ("head", hd)]:
        im, bbox, piv = spec[k]
        x0, y0, _, _ = bbox
        px, py = piv
        layer = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
        layer.paste(im, (ox + x0, oy + y0))
        if abs(deg) > 0.01:
            layer = layer.rotate(deg, resample=Image.BICUBIC, center=(ox + px, oy + py))
        canvas.alpha_composite(layer)
    return canvas


def main() -> int:
    parser = argparse.ArgumentParser(description="Slice transparent character cutouts into 4-part rigs.")
    parser.add_argument("--spec", required=True, help="Path to rigs JSON spec.")
    args = parser.parse_args()

    spec_path = Path(args.spec).resolve()
    spec = json.loads(spec_path.read_text(encoding="utf-8"))
    base_dir = spec_path.parent
    cutouts_dir = Path(spec.get("cutouts_dir", base_dir / "assets" / "cutouts"))
    out_dir = Path(spec.get("out_dir", base_dir / "assets" / "puppets"))
    if not cutouts_dir.is_absolute():
        cutouts_dir = (base_dir / cutouts_dir).resolve()
    if not out_dir.is_absolute():
        out_dir = (base_dir / out_dir).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    puppets = spec.get("puppets") or []
    if not puppets:
        print("No puppets defined in spec.", file=sys.stderr)
        return 1

    manifest: dict = {}
    preview_specs: dict = {}
    names: list[str] = []
    for cfg in puppets:
        name = cfg["name"]
        names.append(name)
        im = Image.open(cutouts_dir / f"{name}.png").convert("RGBA")
        res = split_one(im, cfg)
        pdir = out_dir / name
        pdir.mkdir(parents=True, exist_ok=True)
        meta, loaded = {}, {}
        for pk, (pim, piv) in res["parts"].items():
            out_p = pdir / f"{pk}.png"
            is_empty = bool(res.get("empty", {}).get(pk, False))
            if is_empty:
                pim.save(out_p)
                bbox = [0, 0, pim.width, pim.height]
                meta[pk] = {"bbox": bbox, "pivot": [round(float(piv[0]), 2), round(float(piv[1]), 2)], "empty": True}
            else:
                bbox = crop_and_save(pim, out_p, pad=4)
                meta[pk] = {"bbox": bbox, "pivot": [round(float(piv[0]), 2), round(float(piv[1]), 2)]}
            loaded[pk] = (Image.open(out_p).convert("RGBA"), bbox, piv)
        manifest[name] = {"canvas": res["canvas"], "parts": meta}
        preview_specs[name] = {"canvas": res["canvas"], **loaded}
        print(f"Rigged {name:24s}: canvas={res['canvas']}")

    (out_dir / "rig_manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")

    poses = [
        ("Rest (0,0,0)", 0.0, 0.0, 0.0),
        ("Speak (-42,+40,+8)", -42.0, 40.0, 8.0),
        ("Gesture (-56,+52,-8)", -56.0, 52.0, -8.0),
    ]
    cw, ch = 360, 430
    sheet = Image.new("RGBA", (len(poses) * cw, len(names) * ch), (240, 234, 222, 255))
    d = ImageDraw.Draw(sheet)
    for ri, name in enumerate(names):
        for ci, (plbl, al, ar, hd) in enumerate(poses):
            posed = compose_pose(preview_specs[name], al, ar, hd)
            sc = min((cw - 20) / posed.width, (ch - 40) / posed.height)
            res_im = posed.resize((int(posed.width * sc), int(posed.height * sc)), Image.Resampling.LANCZOS)
            sheet.alpha_composite(res_im, (ci * cw + (cw - res_im.width) // 2, ri * ch + (ch - 30 - res_im.height)))
            d.rectangle([ci * cw, ri * ch, (ci + 1) * cw - 1, (ri + 1) * ch - 1], outline=(195, 185, 165, 255))
            d.text((ci * cw + 10, ri * ch + ch - 24), f"{name} | {plbl}", fill=(36, 29, 24, 255))
    sheet.convert("RGB").save(out_dir / "_rig_preview.png")
    print(f"Saved _rig_preview.png & rig_manifest.json -> {out_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
