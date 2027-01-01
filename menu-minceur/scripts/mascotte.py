"""Recale la mascotte sur les couleurs exactes de la charte, recadre et l'enregistre en WebP transparent.
   python3 scripts/mascotte.py image.png salut   → public/mascotte/mascotte-salut.webp (512 px)"""
import sys
import numpy as np
from PIL import Image
src, nom = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGBA')
a = np.asarray(im, dtype=float)
rgb, alpha = a[..., :3].reshape(-1, 3), a[..., 3]
# Couleurs présentes (corail, bleu, blanc) → couleurs de la charte, en gardant les mélanges des bords.
mes = np.array([[251, 94, 63], [17, 62, 248], [245, 245, 245]], dtype=float)
charte = np.array([[0xFF, 0x69, 0x4D], [0x24, 0x4C, 0xFF], [0xF7, 0xF7, 0xF7]], dtype=float)
A = np.vstack([mes.T, np.ones(3)])
w, *_ = np.linalg.lstsq(A, np.hstack([rgb, np.ones((len(rgb), 1))]).T, rcond=None)
w = np.clip(w.T, 0, 1); w /= np.maximum(w.sum(1, keepdims=True), 1e-6)
dom = w.max(1) > 0.85; w[dom] = np.eye(3)[w[dom].argmax(1)]
out = np.dstack([(w @ charte).reshape(a.shape[0], a.shape[1], 3), alpha]).round().astype(np.uint8)
img = Image.fromarray(out, 'RGBA')
x0, y0, x1, y1 = img.getbbox()
cote = max(x1 - x0, y1 - y0) + 40
carre = Image.new('RGBA', (cote, cote), (0, 0, 0, 0))
carre.paste(img.crop((x0, y0, x1, y1)), ((cote - (x1 - x0)) // 2, (cote - (y1 - y0)) // 2))
chemin = f'public/mascotte/mascotte-{nom}.webp'
carre.resize((512, 512), Image.LANCZOS).save(chemin, 'WEBP', quality=90, method=6)
import os; print(chemin, os.path.getsize(chemin) // 1024, 'Ko')
