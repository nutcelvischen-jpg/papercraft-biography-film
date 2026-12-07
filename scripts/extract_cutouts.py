"""
Extract transparent RGBA character and prop cutouts from sprite sheets and render a QA board.

Spec JSON format:
{
  "concepts_dir": "./concepts",
  "out_dir": "./assets/cutouts",
  "items": [
    {
      "source": "01_evolution_sheet.jpg",
      "name": "hero_young",
      "box": [20, 80, 355, 730],
      "thresh": 25.0,
      "pockets": [[206, 175, 232, 212, 16.0]]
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


def flood_remove_bg(crop: Image.Image, thresh: float = 26.0) -> Image.Image:
    rgba = crop.convert("RGBA")
    arr = np.array(rgba, dtype=np.float32)
    H, W, _ = arr.shape
    rgb = arr[:, :, :3]
    border_px = np.concatenate([rgb[0, :], rgb[-1, :], rgb[:, 0], rgb[:, -1]], axis=0)
    bg = np.median(border_px, axis=0)
    dist = np.linalg.norm(rgb - bg[None, None, :], axis=2)

    visited = np.zeros((H, W), dtype=bool)
    is_bg = np.zeros((H, W), dtype=bool)
    q: deque[tuple[int, int]] = deque()

    def try_push(y: int, x: int) -> None:
        if 0 <= y < H and 0 <= x < W and not visited[y, x] and dist[y, x] <= thresh:
            visited[y, x] = True
            is_bg[y, x] = True
            q.append((y, x))

    for x in range(W):
        try_push(0, x)
        try_push(H - 1, x)
    for y in range(H):
        try_push(y, 0)
        try_push(y, W - 1)
    while q:
        cy, cx = q.popleft()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < H and 0 <= nx < W and not visited[ny, nx]:
                visited[ny, nx] = True
                if dist[ny, nx] <= thresh:
                    is_bg[ny, nx] = True
                    q.append((ny, nx))

    alpha = np.where(is_bg, 0, 255).astype(np.uint8)
    a_im = Image.fromarray(alpha, "L").filter(ImageFilter.GaussianBlur(radius=0.55))
    out_arr = arr.astype(np.uint8)
    a_np = np.array(a_im)
    a_np[is_bg & (a_np < 90)] = 0
    a_np[~is_bg & (a_np > 200)] = 255
    out_arr[:, :, 3] = a_np

    ys, xs = np.where(out_arr[:, :, 3] > 20)
    if len(xs) == 0:
        return Image.fromarray(out_arr, "RGBA")
    pad = 12
    x0, x1 = max(0, int(xs.min()) - pad), min(W, int(xs.max()) + 1 + pad)
    y0, y1 = max(0, int(ys.min()) - pad), min(H, int(ys.max()) + 1 + pad)
    sub = Image.new("RGBA", (x1 - x0, y1 - y0), (0, 0, 0, 0))
    core = Image.fromarray(
        out_arr[int(ys.min()) : int(ys.max()) + 1, int(xs.min()) : int(xs.max()) + 1],
        "RGBA",
    )
    sub.paste(core, (int(xs.min()) - x0, int(ys.min()) - y0))
    return sub


def clear_pocket_box(im: Image.Image, box: tuple[int, int, int, int], thresh: float = 20.0) -> Image.Image:
    """Clear trapped enclosed background pockets (e.g., behind raised arms or tool handles)."""
    arr = np.array(im.convert("RGBA"))
    H, W, _ = arr.shape
    x0, y0, x1, y1 = max(0, box[0]), max(0, box[1]), min(W, box[2]), min(H, box[3])
    sub = arr[y0:y1, x0:x1]
    lum = sub[:, :, :3].mean(axis=2)
    mask_ok = (sub[:, :, 3] > 200) & (lum > 232)
    if not np.any(mask_ok):
        return im
    ys_s, xs_s = np.where(mask_ok)
    best = int(np.argmax(lum[ys_s, xs_s]))
    sy, sx = y0 + int(ys_s[best]), x0 + int(xs_s[best])
    seed_rgb = arr[sy, sx, :3].astype(np.float32)
    dist = np.linalg.norm(arr[:, :, :3].astype(np.float32) - seed_rgb[None, None, :], axis=2)
    visited = np.zeros((H, W), dtype=bool)
    cleared = np.zeros((H, W), dtype=bool)
    q: deque[tuple[int, int]] = deque([(sy, sx)])
    visited[sy, sx] = True
    cleared[sy, sx] = True
    while q:
        cy, cx = q.popleft()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < H and 0 <= nx < W and not visited[ny, nx]:
                visited[ny, nx] = True
                if arr[ny, nx, 3] > 20 and dist[ny, nx] <= thresh:
                    cleared[ny, nx] = True
                    q.append((ny, nx))
    arr[cleared, 3] = 0
    return Image.fromarray(arr, "RGBA")


def main() -> int:
    parser = argparse.ArgumentParser(description="Extract transparent RGBA cutouts from sprite sheets.")
    parser.add_argument("--spec", required=True, help="Path to cutouts JSON spec.")
    args = parser.parse_args()

    spec_path = Path(args.spec).resolve()
    spec = json.loads(spec_path.read_text(encoding="utf-8"))
    base_dir = spec_path.parent
    concepts_dir = Path(spec.get("concepts_dir", base_dir / "concepts"))
    out_dir = Path(spec.get("out_dir", base_dir / "assets" / "cutouts"))
    if not concepts_dir.is_absolute():
        concepts_dir = (base_dir / concepts_dir).resolve()
    if not out_dir.is_absolute():
        out_dir = (base_dir / out_dir).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    loaded_sources: dict[str, Image.Image] = {}
    extracted: list[tuple[str, Image.Image]] = []

    for item in spec.get("items") or []:
        src_name = item["source"]
        if src_name not in loaded_sources:
            loaded_sources[src_name] = Image.open(concepts_dir / src_name).convert("RGBA")
        src_im = loaded_sources[src_name]
        box = tuple(int(v) for v in item["box"])
        thresh = float(item.get("thresh", 26.0))
        piece = flood_remove_bg(src_im.crop(box), thresh=thresh)
        for pspec in item.get("pockets") or []:
            px0, py0, px1, py1 = (int(pspec[0]), int(pspec[1]), int(pspec[2]), int(pspec[3]))
            pth = float(pspec[4]) if len(pspec) > 4 else 18.0
            piece = clear_pocket_box(piece, (px0, py0, px1, py1), thresh=pth)
        piece.save(out_dir / f"{item['name']}.png")
        extracted.append((item["name"], piece))
        print(f"Extracted {item['name']:26s}: {piece.size}")

    if not extracted:
        print("No cutouts defined in spec.", file=sys.stderr)
        return 1

    cols = 5
    rows = (len(extracted) + cols - 1) // cols
    cw, ch = 260, 300
    qa = Image.new("RGB", (cols * cw, rows * ch), (32, 36, 40))
    d = ImageDraw.Draw(qa)
    for i, (name, im) in enumerate(extracted):
        r, c = divmod(i, cols)
        x0, y0 = c * cw, r * ch
        fit = im.copy()
        fit.thumbnail((cw - 20, ch - 40), Image.Resampling.LANCZOS)
        qa.paste(fit, (x0 + (cw - fit.width) // 2, y0 + 8), fit)
        d.text((x0 + 10, y0 + ch - 26), name, fill=(238, 228, 208))
    qa.save(out_dir / "_cutouts_qa.png")
    print(f"Saved QA board -> {out_dir / '_cutouts_qa.png'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
