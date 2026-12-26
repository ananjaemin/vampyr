"""Writes card/glyphs.blood: the outlines of Arimo's Latin letters, since pkg/svg draws shapes but no text.
Usage: python tools/glyphs.py Arimo-Regular.ttf Arimo-Bold.ttf > card/glyphs.blood   (needs fonttools)"""
import sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
CHARS = [*range(33, 127), 0x2013, 0x2212, 0x2018, 0x2019, 0x201C, 0x201D, 0x2026, 0xB7]
print("/// Letter outlines from Arimo (see ARIMO-LICENSE.txt), 1000 units to the em, y up.\n/// Written by tools/glyphs.py.\nnamespace vampyr_card\n")
for name, file in zip(("regular", "bold"), sys.argv[1:]):
    font = TTFont(file); glyphs = font.getGlyphSet(); cmap = font.getBestCmap(); k = 1000 / font["head"].unitsPerEm
    print(f"/// Advance width and outline. No outline means the font table has no such letter.\npriv fn {name}(c: u32) -> (u64, str) {{\n    match c {{")
    print(f"        32 => ({round(glyphs[cmap[32]].width * k)}, \"\"),")
    for c in CHARS:
        pen = SVGPathPen(glyphs, ntos=lambda v: str(round(v))); glyphs[cmap[c]].draw(TransformPen(pen, (k, 0, 0, k, 0, 0)))
        print(f"        {c} => ({round(glyphs[cmap[c]].width * k)}, \"{pen.getCommands()}\"),")
    print("        _ => (0, \"\"),\n    }\n}\n")
