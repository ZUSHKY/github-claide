"""Nettoie le logo fourni (aplats aux couleurs exactes de la charte) et en tire toutes les icônes de l'appli.
   python3 scripts/icone-depuis-logo.py chemin/du/logo.(png|webp)"""
import sys
import numpy as np
from PIL import Image
BLEU, BLANC, CORAIL = np.array([0x24, 0x4C, 0xFF]), np.array([0xF7, 0xF7, 0xF7]), np.array([0xFF, 0x69, 0x4D])
src = np.asarray(Image.open(sys.argv[1]).convert('RGB').resize((1024, 1024), Image.LANCZOS), dtype=float)
# Couleurs mesurées dans l'image d'origine (fond, lettres, point).
M = np.array([[15, 58, 253], [249, 247, 246], [251, 117, 85]], dtype=float)
# Chaque pixel = mélange des 3 couleurs d'origine : on retrouve les proportions, puis on recompose avec les couleurs de la charte.
A = np.vstack([M.T, np.ones(3)])
px = src.reshape(-1, 3)
b = np.hstack([px, np.ones((px.shape[0], 1))])
w, *_ = np.linalg.lstsq(A, b.T, rcond=None)
w = np.clip(w.T, 0, 1); w /= w.sum(1, keepdims=True)
# Les zones presque unies deviennent parfaitement unies (plus de grain) ; seuls les bords gardent leur dégradé.
dominant = w.max(1) > 0.85
w[dominant] = np.eye(3)[w[dominant].argmax(1)]
propre = (w @ np.vstack([BLEU, BLANC, CORAIL])).reshape(1024, 1024, 3).round().astype(np.uint8)
logo = Image.fromarray(propre)
logo.save('public/icones/icone-source.png')
for taille, nom in [(512, 'icone-512.png'), (192, 'icone-192.png'), (180, 'apple-touch-icon.png'), (32, 'favicon-32.png')]:
    logo.resize((taille, taille), Image.LANCZOS).save('public/icones/' + nom)
# Android découpe l'icône en cercle : on réduit le logo pour qu'il tienne dans la zone sûre (80 % au centre).
fond = Image.new('RGB', (1024, 1024), tuple(BLEU))
petit = logo.resize((820, 820), Image.LANCZOS)
fond.paste(petit, (102, 102))
fond.resize((512, 512), Image.LANCZOS).save('public/icones/icone-maskable-512.png')
print('icônes écrites')
