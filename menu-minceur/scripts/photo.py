"""Range une photo de recette : recadre en 4:3, réduit à 1000 × 750 et compresse en WebP.
   python3 scripts/photo.py image.(png|jpg|webp) A-0      → public/photos/recette-A-0.webp"""
import sys
from PIL import Image
src, cle = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGB')
w, h = im.size
if w / h > 4 / 3: nw = round(h * 4 / 3); im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
else: nh = round(w * 3 / 4); im = im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
im = im.resize((1000, 750), Image.LANCZOS)
out = f'public/photos/recette-{cle}.webp'
im.save(out, 'WEBP', quality=76, method=6)
import os; print(out, os.path.getsize(out) // 1024, 'Ko')
