"""Subset Fusion Pixel 12px to the characters the game uses.
Usage: python3 tools/build-font.py <fontsource package dir>   (needs fonttools, brotli)"""
import glob, sys, pathlib
from fontTools import subset
from fontTools.ttLib import TTFont
root = pathlib.Path(__file__).resolve().parent.parent
text = "".join(p.read_text("utf8") for p in [root / "index.html", *(root / "js").glob("*.js")])
need = {ord(c) for c in text if ord(c) >= 32} | set(range(32, 127))
files = sorted(glob.glob(sys.argv[1] + "/files/*.woff2"), key=lambda f: len(TTFont(f).getBestCmap()))
left = set(need)
for src, out in ((next(f for f in files if "latin" in f), "pixel-latin"), (files[-1], "pixel")):
    font = TTFont(src); have = need & set(font.getBestCmap()); left -= have
    s = subset.Subsetter(subset.Options(name_IDs=["*"])); s.populate(unicodes=have); s.subset(font)
    font.flavor = "woff2"; font.save(root / f"fonts/{out}.woff2")
print("chars", len(need), "missing:", "".join(map(chr, sorted(left))))
