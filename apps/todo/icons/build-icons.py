#!/usr/bin/env python3
"""Regenerate every launcher icon in apps/todo/public from the Android app's icon.

Run it when the artwork changes, never by hand-editing the PNGs:

    pip install Pillow
    python3 apps/todo/icons/build-icons.py

`source/launcher.png` is a verbatim copy of `app/src/main/ic_launcher-playstore.png` in
teddy-fyi-android, the icon of the whole app (the `full` flavour), so an installed todo
web app sits on the home screen looking like the app it came from. Copy a new export
over it and rerun this; nothing here pins coordinates.

There is no monochrome icon. The mark is a full-colour portrait in a circle, and a
themed launcher keeps only the alpha, which here is a plain disc.
"""

import pathlib
import sys

try:
    from PIL import Image, ImageDraw, ImageFilter
except ModuleNotFoundError:  # pragma: no cover - a developer's local machine
    sys.exit("Pillow is not installed: pip install Pillow")

HERE = pathlib.Path(__file__).parent
SOURCE = HERE / "source" / "launcher.png"
OUT = HERE.parent / "public"

# The page the portrait's circle sits on in the Play Store export.
PAPER = (255, 255, 255)

# How much of a maskable icon's canvas the portrait's disc spans.
#
# Chrome's WebAPK path, which is how the app is installed, does not hand the bitmap to
# Android as a whole adaptive layer. It pads it first, so that the spec's 80% safe circle
# lands on Android's 66dp keyline: the canvas becomes about 82.5 of the layer's 108dp, and
# the launcher shows the middle 72dp. A disc fitted to the keyline (66/108 of the canvas,
# what this used to be) therefore came out about 50dp across inside a 72dp mask, a small
# disc on a ring of paper, where the native app's adaptive foreground spans 75.5dp and
# fills the mask. 0.91 of 82.5dp is 75dp: the same slight overscan as the native icon.
#
# The cost is the plain shortcut Chrome pins when it cannot mint a WebAPK. That one passes
# the bitmap through unpadded, so the disc is about 98dp in a 72dp mask and the launcher
# crops it to the face and shoulders. The WebAPK is the path that matters.
DISC = 0.91

# Outside the disc a maskable canvas is still visible to any mask that is not a circle (a
# squircle or rounded square reaches into the corners). White there reads as a plate, so
# the corners are a heavily blurred, enlarged copy of the mark: the same colours, no edge.
WASH_BLUR = 0.08


def flat(image, size):
    """The mark at `size`, opaque, on its own paper."""
    canvas = Image.new("RGB", (size, size), PAPER)
    mark = image.resize((size, size), Image.LANCZOS)
    canvas.paste(mark, (0, 0), mark)
    return canvas


def maskable(image, size):
    """The disc filling the launcher's mask, over a wash of its own colours."""
    wash_size = round(size * 1.5)
    wash = flat(image, wash_size).filter(ImageFilter.GaussianBlur(size * WASH_BLUR))
    trim = (wash_size - size) // 2
    canvas = wash.crop((trim, trim, trim + size, trim + size))

    inner = round(size * DISC)
    disc = image.resize((inner, inner), Image.LANCZOS)
    # The source is a square with white paper in its corners; keep only the disc so the
    # wash, not the paper, shows round it.
    mask = Image.new("L", (inner * 4, inner * 4), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, inner * 4 - 1, inner * 4 - 1), fill=255)
    mask = mask.resize((inner, inner), Image.LANCZOS)
    offset = (size - inner) // 2
    canvas.paste(disc.convert("RGB"), (offset, offset), mask)
    return canvas


def main():
    image = Image.open(SOURCE).convert("RGBA")
    outputs = {
        "icon-192.png": flat(image, 192),
        "icon-512.png": flat(image, 512),
        "icon-maskable-192.png": maskable(image, 192),
        "icon-maskable-512.png": maskable(image, 512),
        # iOS composites a transparent home-screen icon onto black, and rounds the corners
        # itself, so this is the flat one.
        "apple-touch-icon.png": flat(image, 180),
        "favicon-16.png": flat(image, 16),
        "favicon-32.png": flat(image, 32),
        "favicon-48.png": flat(image, 48),
    }
    for name, icon in outputs.items():
        icon.save(OUT / name, optimize=True)
        print(f"wrote {name} {icon.size[0]}x{icon.size[1]}")


if __name__ == "__main__":
    main()
