"""
Prépare la musique de fond : volume lissé, fin fondue sous le nouveau début, boucle sans couture.
    python3 scripts/musique.py original.mp3      (ffmpeg et numpy requis)

Le fichier produit se lit ainsi : un premier passage normal, puis la boucle. L'accord final s'éteint pendant que
l'intro repart en rythme. DEBUT et FIN tombent sur deux instants au contenu identique : le saut est inaudible,
même si un navigateur décale légèrement le décodage du MP3. Reporter les deux valeurs affichées dans src/client/son.ts.
"""
import subprocess, sys
import numpy as np
SR = 44100
INTRO, ACCORD, REPRISE = 0.40, 144.50, 1.20  # première note, accord final, délai entre l'accord et le retour de l'intro
PAUSE = (78.55, 79.45)  # au milieu, un silence de plus d'une seconde : on n'en garde qu'une respiration
FONDU = (0.9, 5.5)  # l'accord final s'efface entre ces deux instants
SORTIE = 'src/client/sons/musique.mp3'

brut = subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
x = np.frombuffer(brut, np.float32).astype(np.float64)

p0, p1, f = int(PAUSE[0] * SR), int(PAUSE[1] * SR), int(.05 * SR)
pente = np.linspace(0, 1, f)
x = np.concatenate([x[:p0], x[p0:p0 + f] * (1 - pente) + x[p1:p1 + f] * pente, x[p1 + f:]])
ACCORD -= (p1 - p0) / SR

# Volume lissé : le dernier tiers est 8 dB plus fort que le début. Gain lent, sans pompage, et le silence voulu reste un silence.
pas = SR // 10
rms = np.array([np.sqrt((x[i:i + pas] ** 2).mean()) for i in range(0, len(x) - pas, pas)])
t = np.arange(len(rms))
noyau = np.exp(-0.5 * (np.arange(-60, 61) / 22) ** 2)
plein = rms > 10 ** (-42 / 20)
niveau = np.sqrt(np.convolve(np.where(plein, rms ** 2, 0), noyau, 'same') / np.maximum(np.convolve(plein * 1.0, noyau, 'same'), 1e-3))
gain = np.clip(20 * np.log10(10 ** (-18 / 20) / np.maximum(niveau, 1e-4)) * 0.85, -8, 7)
x = x * 10 ** (np.interp(np.arange(len(x)), t * pas + pas / 2, gain) / 20)

a, fin = int(INTRO * SR), int(ACCORD * SR)
corps = x[a:].copy()
rel = np.arange(len(corps)) / SR - (ACCORD - INTRO)
corps *= np.where(rel < FONDU[0], 1, np.cos(np.clip((rel - FONDU[0]) / (FONDU[1] - FONDU[0]), 0, 1) * np.pi / 2) ** 2)
corps[:int(.01 * SR)] *= np.linspace(0, 1, int(.01 * SR))
boucle = fin - a + int(REPRISE * SR)   # durée d'un tour
marge = 9 * SR                          # au-delà, l'accord précédent a totalement disparu
y = np.zeros(boucle + marge + SR)
n = min(len(corps), len(y)); y[:n] += corps[:n]
y[boucle:] += corps[:len(y) - boucle]
y *= 0.89 / np.abs(y).max()
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-i', '-', '-map_metadata', '-1', '-metadata', "title=Sergio's Magic Dustbin (adapté en boucle)", '-metadata', 'artist=Kevin MacLeod (incompetech.com), CC BY 4.0', '-c:a', 'libmp3lame', '-b:a', '64k', SORTIE], input=y.astype(np.float32).tobytes(), check=True)
print(f'DEBUT = {marge / SR:.6f}  FIN = {(boucle + marge) / SR:.6f}  durée = {len(y) / SR:.2f} s')
