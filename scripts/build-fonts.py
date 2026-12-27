#!/usr/bin/env python3
"""
Writes the site's typefaces to app/fonts, cut down to what the site uses.

    python3 scripts/build-fonts.py <folder with the three source fonts>

The folder needs these files, as .ttf or .woff2, from Google Fonts:

    archivo            Archivo, variable (wght, wdth)
    instrument-sans    Instrument Sans, variable (wght, wdth)
    tiro-devanagari    Tiro Devanagari Sanskrit, regular

Needs fontTools with brotli:  pip install fonttools brotli

What is cut, and why:

- Archivo keeps one width (112 %), the one the brand uses, and weights 300 to 700.
- Instrument Sans keeps its normal width and weights 400 to 600.
- Tiro Devanagari Sanskrit keeps the five characters of the name and the rules
  that join them. If other Devanagari is ever set, add it to NAME and rebuild.

Two static cuts go beside them for the social cards (lib/card.tsx), because the
card renderer cannot read variable fonts or .woff2.

All three faces are under the SIL Open Font License. app/fonts/OFL.txt carries
the copyright lines and the licence and has to stay with the files.
"""
import sys
from pathlib import Path

from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

OUT = Path(__file__).resolve().parent.parent / "app" / "fonts"
NAME = "कर्ता"

# Basic Latin, Latin-1, and the punctuation and signs a page of English needs.
LATIN = (
    set(range(0x20, 0x7F))
    | set(range(0xA0, 0x100))
    | {0x131, 0x152, 0x153, 0x2C6, 0x2DA, 0x2DC}
    | {0x2002, 0x2003, 0x2009, 0x200A, 0x2010, 0x2011, 0x2013, 0x2014}
    | {0x2018, 0x2019, 0x201A, 0x201C, 0x201D, 0x201E, 0x2022, 0x2026}
    | {0x2032, 0x2033, 0x2039, 0x203A, 0x20AC, 0x20B9, 0x2122, 0x2212}
)


def source(folder: Path, stem: str) -> TTFont:
    for suffix in (".ttf", ".woff2"):
        path = folder / f"{stem}{suffix}"
        if path.exists():
            return TTFont(path)
    sys.exit(f"Missing {stem}.ttf or {stem}.woff2 in {folder}")


def cut(font: TTFont, codepoints: set[int], features: list[str]) -> TTFont:
    options = Options()
    options.layout_features = features
    options.name_IDs = ["*"]
    options.hinting = False
    options.notdef_outline = True
    subsetter = Subsetter(options)
    subsetter.populate(unicodes=codepoints)
    subsetter.subset(font)
    return font


def save(font: TTFont, name: str, flavor: str | None) -> None:
    font.flavor = flavor
    path = OUT / name
    font.save(path)
    print(f"{path.relative_to(OUT.parent.parent)}  {path.stat().st_size / 1024:.1f} KB")


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    folder = Path(sys.argv[1])
    OUT.mkdir(parents=True, exist_ok=True)
    latin_features = ["ccmp", "kern", "liga", "locl", "mark", "mkmk", "lnum", "pnum", "tnum"]

    archivo = instantiateVariableFont(source(folder, "archivo"), {"wdth": 112, "wght": (300, 700)})
    save(cut(archivo, LATIN, latin_features), "archivo.woff2", "woff2")

    instrument = instantiateVariableFont(source(folder, "instrument-sans"), {"wdth": 100, "wght": (400, 600)})
    save(cut(instrument, LATIN, latin_features), "instrument-sans.woff2", "woff2")

    deva = source(folder, "tiro-devanagari")
    save(cut(deva, {ord(character) for character in NAME}, ["*"]), "tiro-devanagari.woff2", "woff2")

    for stem, axes, name in (
        ("archivo", {"wdth": 112, "wght": 650}, "card-display.ttf"),
        ("instrument-sans", {"wdth": 100, "wght": 500}, "card-text.ttf"),
    ):
        static = instantiateVariableFont(source(folder, stem), axes, updateFontNames=False)
        save(cut(static, LATIN, ["ccmp", "kern", "liga"]), name, None)


if __name__ == "__main__":
    main()
