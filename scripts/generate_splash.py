#!/usr/bin/env python3
"""
Generate resources/splash.png (2732x2732) from resources/icon.png if missing,
using the matching pastel blue background and centering the mascot artwork.
"""

from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image

ROOT_DIR = Path(__file__).resolve().parent.parent
RESOURCES_DIR = ROOT_DIR / "resources"
ICON_PATH = RESOURCES_DIR / "icon.png"
SPLASH_PATH = RESOURCES_DIR / "splash.png"

SPLASH_SIZE = 2732
CENTER_ICON_SIZE = 960


def main() -> int:
    if not ICON_PATH.is_file():
        print(f"ERROR: Missing {ICON_PATH}", file=sys.stderr)
        return 1

    if SPLASH_PATH.is_file():
        print(f"Splash already exists at {SPLASH_PATH}")
        return 0

    with Image.open(ICON_PATH) as src:
        icon_rgba = src.convert("RGBA")
        corner = icon_rgba.getpixel((0, 0))
        bg_color = (
            (corner[0], corner[1], corner[2], 255)
            if isinstance(corner, tuple) and len(corner) >= 3 and corner[3] > 200
            else (171, 227, 242, 255)
        )

        splash = Image.new("RGBA", (SPLASH_SIZE, SPLASH_SIZE), bg_color)
        resized_icon = icon_rgba.resize(
            (CENTER_ICON_SIZE, CENTER_ICON_SIZE), Image.Resampling.LANCZOS
        )
        offset = (SPLASH_SIZE - CENTER_ICON_SIZE) // 2
        splash.alpha_composite(resized_icon, (offset, offset))
        splash.save(SPLASH_PATH, "PNG")

    print(
        f"Generated {SPLASH_PATH} ({SPLASH_SIZE}x{SPLASH_SIZE}, "
        f"bg={bg_color[:3]}, size={SPLASH_PATH.stat().st_size} bytes)"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
