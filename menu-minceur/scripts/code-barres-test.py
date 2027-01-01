"""Fabrique une vidéo de test (y4m) qui montre un code-barres EAN-13, pour la caméra simulée de Chromium.
   python3 scripts/code-barres-test.py 376000000001 tests/fixtures/ean.y4m   (12 chiffres : la clé est ajoutée)"""
import subprocess, sys
from PIL import Image, ImageDraw
L = ['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011']
G = [c[::-1].translate(str.maketrans('01','10')) for c in L]
R = [c.translate(str.maketrans('01','10')) for c in L]
PAR = ['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL']
def cle(d12): s = sum(int(c) * (3 if i % 2 else 1) for i, c in enumerate(d12)); return str((10 - s % 10) % 10)
d12, sortie = sys.argv[1], sys.argv[2]
code = d12 + cle(d12)
bits = '101' + ''.join((L if p == 'L' else G)[int(c)] for c, p in zip(code[1:7], PAR[int(code[0])])) + '01010' + ''.join(R[int(c)] for c in code[7:]) + '101'
m, w = 4, 640
img = Image.new('L', (w, 480), 255); dr = ImageDraw.Draw(img)
x0 = (w - len(bits) * m) // 2
for i, b in enumerate(bits):
    if b == '1': dr.rectangle([x0 + i * m, 140, x0 + i * m + m - 1, 340], fill=0)
img.save('/tmp/_ean.png')
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-loop', '1', '-i', '/tmp/_ean.png', '-t', '3', '-r', '10', '-pix_fmt', 'yuv420p', sortie], check=True)
print(code)
