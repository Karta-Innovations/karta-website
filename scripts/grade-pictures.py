#!/usr/bin/env python3
"""
Writes the pictures that are cropped and graded for the site.

    python3 scripts/grade-pictures.py "<field pictures dir>"      needs Pillow, numpy and opencv-python

skyanchor-close.jpg           The module's lens, close, from the site's own cut-out of the module.
skyanchor-marking.png         The lettering on its face, from the same cut-out, for the module that is drawn live.
field/site-*.jpg              The photographs of the test site, brought to the light of the drawn morning: their own
                              colours, slate in the shadows and warmth in the highlights. site-shelter-aircraft is
                              cropped to the aircraft; site-sunset-sky is cut just under the horizon, above
                              the people and the car, for the closing section.

Nothing is drawn in or taken out. The crop of the aircraft leaves out the test
equipment at the left edge and the building behind. The close-up loses only a
light hairline that cutting the module out left along its edge.
"""
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / "public" / "imagery"
LUMA = np.array([0.2126, 0.7152, 0.0722], np.float32)
NIGHT, SLATE, PALE = (20, 25, 27), (84, 124, 146), (255, 232, 200)

# The metal under a grey sky: what each brightness of the cut-out becomes.
METAL = [(0.0, (12, 15, 17)), (0.12, (26, 32, 35)), (0.35, (72, 81, 85)), (0.6, (147, 154, 157)), (1.0, (242, 244, 243))]


def clean_edge(rgba, depth=5):
    """Carries the metal just inside the cut-out's edge over the edge itself."""
    solid = (rgba[..., 3] > 250).astype(np.uint8)
    inside = cv2.erode(solid, np.ones((2 * depth + 1, 2 * depth + 1), np.uint8))
    return cv2.inpaint(rgba[..., :3], 1 - inside, 3, cv2.INPAINT_TELEA)


def close_up(source: Path, box=(460, 400, 1700, 1121), width=2400):
    """Enlarged to about twice its size, so the noise in the darks is calmed first and a fine grain added after."""
    x0, y0, x1, y1 = box
    height = round(width * (y1 - y0) / (x1 - x0))
    cut = Image.new("RGBA", (x1 - x0, y1 - y0))
    cut.paste(Image.open(source).convert("RGBA").crop(box))
    rgba = np.asarray(cut)
    calm = cv2.bilateralFilter(clean_edge(rgba).astype(np.float32), 7, 9, 5)
    rgba = rgba.astype(np.float32)
    flat = np.concatenate([calm * rgba[..., 3:] / 255, rgba[..., 3:]], -1)
    big = cv2.resize(flat, (width, height), interpolation=cv2.INTER_LANCZOS4)
    alpha = np.clip(big[..., 3:] / 255, 0, 1)
    rgb = np.clip(big[..., :3] / np.maximum(alpha, 1e-3), 0, 255)

    stops, colours = zip(*METAL)
    brightness = (rgb @ LUMA) / 255
    toned = np.stack([np.interp(brightness, stops, [c[k] for c in colours]) for k in range(3)], -1)
    rgb = rgb * 0.15 + toned * 0.85
    grain = cv2.GaussianBlur(np.random.default_rng(7).normal(0, 1.1, (height, width)), (0, 0), 0.6)[..., None] * 1.6
    ground = np.array(NIGHT, np.float32)
    return rgb * alpha + ground * (1 - alpha) + grain * alpha


def marking(source: Path, box=(150, 312, 473, 418), dark=55, light=200):
    """White where there is print and black where there is metal, at twice its size."""
    grey = np.asarray(Image.open(source).convert("RGB").crop(box)).astype(float).mean(-1)
    print_ = Image.fromarray((np.clip((grey - dark) / (light - dark), 0, 1) * 255).astype(np.uint8))
    return print_.resize((2 * print_.width, 2 * print_.height), Image.LANCZOS)


def morning(source: Path, box=None, exposure=1.0, colour=1.0, contrast=1.06, tint=0.22):
    """The light of the drawn morning: the photograph keeps its own colours, with slate in the shadows and warmth in the highlights."""
    picture = Image.open(source).convert("RGB")
    rgb = np.asarray(picture.crop(box) if box else picture).astype(np.float32) / 255
    # A soft shoulder, so that a brighter sky keeps its clouds and its colour.
    light = rgb**2.2 * exposure
    light = light * (1 + light * 0.12) / (1 + light * 0.12 * exposure + np.maximum(light - 0.6, 0) * 0.5)
    rgb = np.clip(light, 0, 1) ** (1 / 2.2)
    grey = (rgb @ LUMA)[..., None]
    level = np.clip((grey - 0.5) * contrast + 0.5, 0, 1)
    tone = np.array(SLATE, np.float32) / 255 * (1 - level) + np.array(PALE, np.float32) / 255 * level
    tone *= level / np.maximum(tone @ LUMA, 1e-3)[..., None]
    own = level + (rgb - grey) * colour
    return (own * (1 - tint) + tone * tint) * 255


def write(name: str, pixels: np.ndarray, quality: int):
    path = OUT / name
    Image.fromarray(np.clip(pixels, 0, 255).astype(np.uint8)).save(path, quality=quality, progressive=True, optimize=True)
    print(f"{name}: {pixels.shape[1]} x {pixels.shape[0]}, {path.stat().st_size // 1024} KB")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    write("skyanchor-close.jpg", close_up(OUT / "skyanchor-module.png"), 84)
    marking(OUT / "skyanchor-module.png").save(OUT / "skyanchor-marking.png", optimize=True)
    field = Path(sys.argv[1])
    camp = field / "WhatsApp Image 2026-11-24 at 11.06.26 AM.jpeg"
    shelter = field / "WhatsApp Image 2026-11-24 at 11.06.26 AM(1).jpeg"
    stand = field / "WhatsApp Image 2026-11-23 at 2.24.29 PM.jpeg"
    sunset = field / "WhatsApp Image 2026-11-23 at 2.25.58 PM(1).jpeg"
    write("field/site-golden-hour-quad.jpg", morning(camp, exposure=1.12, colour=0.86), 86)
    write("field/site-shelter-aircraft.jpg", morning(shelter, (140, 268, 1280, 960), 0.92, 0.95), 86)
    write("field/site-dusk-aircraft-wide.jpg", morning(stand, exposure=1.12, colour=1.4), 86)
    write("field/site-sunset.jpg", morning(sunset, exposure=1.25, colour=1.12), 86)
    write("field/site-sunset-sky.jpg", morning(sunset, (0, 0, 1600, 564), 1.2, 1.12), 86)
