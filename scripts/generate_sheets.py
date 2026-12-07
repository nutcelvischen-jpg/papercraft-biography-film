"""
Generate sprite & prop concept sheets concurrently via OpenRouter Gemini image models.

Requires environment variable OPENROUTER_API_KEY.
Spec JSON format:
{
  "out_dir": "./concepts",
  "models": ["google/gemini-3-pro-image-preview", "google/gemini-3-pro-image", "google/gemini-2.5-flash-image"],
  "sheets": [
    {"out": "01_evolution_sheet.jpg", "aspect_ratio": "16:9", "prompt": "..."}
  ]
}
"""

import argparse
import base64
from concurrent.futures import ThreadPoolExecutor, as_completed
import io
import json
import os
from pathlib import Path
import sys

from PIL import Image
import requests

DEFAULT_MODELS = [
    "google/gemini-3-pro-image-preview",
    "google/gemini-3-pro-image",
    "google/gemini-2.5-flash-image",
    "openai/gpt-5-image",
]


def load_openrouter_key() -> str:
    key = os.environ.get("OPENROUTER_API_KEY", "").strip()
    if not key:
        raise RuntimeError(
            "OPENROUTER_API_KEY environment variable is not set. "
            "Export it before running generate_sheets.py (never hardcode API keys)."
        )
    return key


def extract_image_bytes(resp_json: dict) -> bytes | None:
    choices = resp_json.get("choices") or []
    if not choices:
        return None
    msg = choices[0].get("message") or {}
    urls: list[str] = []
    for img in msg.get("images") or []:
        if isinstance(img, dict):
            u = (img.get("image_url") or {}).get("url") or img.get("url")
            if u:
                urls.append(u)
    content = msg.get("content")
    if isinstance(content, list):
        for part in content:
            if isinstance(part, dict) and part.get("type") == "image_url":
                u = (part.get("image_url") or {}).get("url")
                if u:
                    urls.append(u)
    for u in urls:
        if u.startswith("data:image/"):
            _, b64 = u.split(",", 1)
            return base64.b64decode(b64)
        if u.startswith("http://") or u.startswith("https://"):
            r = requests.get(u, timeout=60)
            if r.ok:
                return r.content
    return None


def generate_one(api_key: str, models: list[str], out_path: Path, prompt: str, aspect_ratio: str) -> tuple[str, str, tuple[int, int]]:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
    errors: list[str] = []
    for model_id in models:
        payload = {
            "model": model_id,
            "messages": [{"role": "user", "content": prompt}],
            "modalities": ["image", "text"],
            "image_config": {"aspect_ratio": aspect_ratio},
        }
        try:
            resp = requests.post(
                "https://openrouter.ai/api/v1/chat/completions",
                headers=headers,
                json=payload,
                timeout=120,
            )
            if not resp.ok:
                errors.append(f"{model_id}: HTTP {resp.status_code}")
                continue
            raw = extract_image_bytes(resp.json())
            if not raw:
                errors.append(f"{model_id}: empty payload")
                continue
            im = Image.open(io.BytesIO(raw)).convert("RGB")
            im.save(out_path, "JPEG", quality=94, optimize=True)
            return out_path.name, model_id, im.size
        except Exception as exc:
            errors.append(f"{model_id}: {type(exc).__name__}: {exc}")
    raise RuntimeError(f"All models failed for {out_path}: {' | '.join(errors)}")


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate A-pose sprite & prop sheets via OpenRouter.")
    parser.add_argument("--spec", required=True, help="Path to sprite sheet JSON spec.")
    parser.add_argument("--only", nargs="*", help="Only regenerate sheets whose output path matches substring.")
    args = parser.parse_args()

    spec_path = Path(args.spec).resolve()
    spec = json.loads(spec_path.read_text(encoding="utf-8"))
    base_dir = spec_path.parent
    out_dir = Path(spec.get("out_dir", base_dir / "concepts"))
    if not out_dir.is_absolute():
        out_dir = (base_dir / out_dir).resolve()
    models = spec.get("models") or DEFAULT_MODELS

    targets = spec.get("sheets") or []
    if args.only:
        targets = [s for s in targets if any(tok in s["out"] for tok in args.only)]
    if not targets:
        print("No matching sheets in spec.", file=sys.stderr)
        return 1

    api_key = load_openrouter_key()
    failures: list[str] = []
    with ThreadPoolExecutor(max_workers=min(4, len(targets))) as pool:
        futs = {}
        for item in targets:
            out_p = Path(item["out"])
            if not out_p.is_absolute():
                out_p = out_dir / out_p
            fut = pool.submit(generate_one, api_key, models, out_p, item["prompt"], item.get("aspect_ratio", "16:9"))
            futs[fut] = out_p
        for fut in as_completed(futs):
            out_p = futs[fut]
            try:
                fn, model_id, size = fut.result()
                kb = out_p.stat().st_size / 1024.0
                print(f"OK {fn} | model={model_id} | size={size[0]}x{size[1]} | {kb:.1f} KB", flush=True)
            except Exception as exc:
                failures.append(f"{out_p}: {exc}")
                print(f"FAIL {out_p}: {exc}", file=sys.stderr, flush=True)
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
