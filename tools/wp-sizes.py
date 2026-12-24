#!/usr/bin/env python3
"""Make the phone/tablet/desktop copies of the built-in wallpapers: bg/NN.jpg -> bg/r/NN-{1200,2000,3400}.jpg.
Run after adding a wallpaper to bg/ (and to WPS in index.html). The originals stay as they are.
  python3 tools/wp-sizes.py            # only missing copies
  python3 tools/wp-sizes.py --all      # redo every copy
"""
import os, sys
from PIL import Image, ImageOps
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "bg")
os.makedirs(os.path.join(ROOT, "r"), exist_ok=True)
for f in sorted(os.listdir(ROOT)):
    if not f.endswith(".jpg"): continue
    im = None
    for w in (1200, 2000, 3400):
        out = os.path.join(ROOT, "r", f"{f[:-4]}-{w}.jpg")
        if os.path.exists(out) and "--all" not in sys.argv: continue
        if im is None: im = ImageOps.exif_transpose(Image.open(os.path.join(ROOT, f))).convert("RGB")
        im.resize((w, round(im.height * w / im.width)), Image.LANCZOS).save(out, quality=84, optimize=True, progressive=True)
        print("wrote", out)
