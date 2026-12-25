/** Réduit une photo à un petit carré JPEG (≈ 10 ko) avant tout envoi : l'original ne quitte jamais le téléphone. */
const TAILLE = 176, MAX = 24_000;
export async function preparer(fichier: File): Promise<string> {
  const url = URL.createObjectURL(fichier);
  try {
    const img = new Image();
    await new Promise((ok, ko) => { img.onload = ok; img.onerror = () => ko(new Error('illisible')); img.src = url; });
    const { naturalWidth: w, naturalHeight: h } = img;
    if (!w || !h) throw new Error('vide');
    // Cadrage carré, un peu resserré et décalé vers le haut : c'est là qu'est le visage sur un selfie.
    const c = Math.min(w, h) * 0.9;
    const cv = document.createElement('canvas'); cv.width = cv.height = TAILLE;
    cv.getContext('2d')!.drawImage(img, (w - c) / 2, (h - c) * 0.4, c, c, 0, 0, TAILLE, TAILLE);
    for (const q of [0.8, 0.65, 0.5, 0.35]) { const d = cv.toDataURL('image/jpeg', q); if (d.length <= MAX) return d; }
    throw new Error('trop lourde');
  } finally { URL.revokeObjectURL(url); }
}
