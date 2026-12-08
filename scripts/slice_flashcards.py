#!/usr/bin/env python3
"""
Slice public/assets/flashcards-sheet.png (if present) into a 2x3 grid of 6
transparent PNGs saved as public/assets/items/custom_1.png .. custom_6.png,
and refresh src/data/assetManifest.ts.
"""

from __future__ import annotations

import sys
from collections import deque
from pathlib import Path

from PIL import Image

from fetch_assets import ASSET_SPECS, ITEMS_DIR, write_asset_manifest

ROOT_DIR = Path(__file__).resolve().parent.parent
SHEET_PATH = ROOT_DIR / "public" / "assets" / "flashcards-sheet.png"


def remove_edge_background(cell: Image.Image, tolerance: int = 32) -> Image.Image:
    """Flood-fill background from cell borders to keep interior white details intact."""
    rgba = cell.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    if px is None:
        return rgba

    corners = [px[0, 0], px[w - 1, 0], px[0, h - 1], px[w - 1, h - 1]]
    bg_r = sum(c[0] for c in corners) // 4
    bg_g = sum(c[1] for c in corners) // 4
    bg_b = sum(c[2] for c in corners) // 4

    def is_bg(r: int, g: int, b: int, a: int) -> bool:
        if a < 10:
            return True
        return (
            abs(r - bg_r) <= tolerance
            and abs(g - bg_g) <= tolerance
            and abs(b - bg_b) <= tolerance
        )

    visited = bytearray(w * h)
    queue: deque[tuple[int, int]] = deque()

    for x in range(w):
        queue.append((x, 0))
        queue.append((x, h - 1))
    for y in range(h):
        queue.append((0, y))
        queue.append((w - 1, y))

    while queue:
        x, y = queue.popleft()
        idx = y * w + x
        if visited[idx]:
            continue
        visited[idx] = 1
        r, g, b, a = px[x, y]
        if not is_bg(r, g, b, a):
            continue
        px[x, y] = (r, g, b, 0)
        if x > 0:
            queue.append((x - 1, y))
        if x + 1 < w:
            queue.append((x + 1, y))
        if y > 0:
            queue.append((x, y - 1))
        if y + 1 < h:
            queue.append((x, y + 1))

    bbox = rgba.getbbox()
    if bbox:
        cropped = rgba.crop(bbox)
        pad = 8
        padded = Image.new("RGBA", (cropped.width + pad * 2, cropped.height + pad * 2), (0, 0, 0, 0))
        padded.paste(cropped, (pad, pad))
        return padded
    return rgba


def slice_sheet() -> list[Path]:
    ITEMS_DIR.mkdir(parents=True, exist_ok=True)
    with Image.open(SHEET_PATH) as img:
        rgba = img.convert("RGBA")
        width, height = rgba.size

    # Support 2 rows x 3 cols (landscape sheet) or 3 rows x 2 cols (portrait sheet)
    cols, rows = (3, 2) if width >= height else (2, 3)
    cell_w = width // cols
    cell_h = height // rows

    saved: list[Path] = []
    idx = 1
    for r in range(rows):
        for c in range(cols):
            box = (c * cell_w, r * cell_h, (c + 1) * cell_w, (r + 1) * cell_h)
            cell = rgba.crop(box)
            cleaned = remove_edge_background(cell)
            out_path = ITEMS_DIR / f"custom_{idx}.png"
            cleaned.save(out_path, "PNG")
            saved.append(out_path)
            idx += 1

    return saved


def main() -> int:
    if not SHEET_PATH.is_file():
        print(f"Optional sheet not found at {SHEET_PATH}; skipping 2x3 slicing.")
        count = write_asset_manifest(ASSET_SPECS)
        print(f"Manifest refreshed with {count} verified item(s).")
        return 0

    sliced = slice_sheet()
    for p in sliced:
        print(f"Sliced: {p} ({p.stat().st_size} bytes)")
    count = write_asset_manifest(ASSET_SPECS)
    print(f"Manifest refreshed with {count} verified item(s).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
