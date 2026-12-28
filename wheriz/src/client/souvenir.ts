/** La carte souvenir : photo, tracé du trajet et kilomètres dans le cadre officiel. Tout est dessiné sur le téléphone. */
import { duree } from './format.ts';
import type { Point } from './geo.ts';
import { cadrerTrace, kilometres } from './journal.ts';
import { couleur } from './theme.ts';

export interface Voyage { trace: Point[]; metres: number; /** Dont mètres à péage. */ peage: number; ms: number; ville: string; jour: number; voitures: number; simule: boolean; /** Adresse écrite sous le logo. */ site: string }
export type Place = 'haut' | 'milieu' | 'bas';
export interface Reglages { titre: string; place: Place; photo: ImageBitmap | HTMLImageElement | null; /** Cadrage de la photo, de 0 à 1 sur chaque axe. */ x: number; y: number }
export const LARGEUR = 1080, HAUTEUR = 1920;
/** La fenêtre du cadre, mesurée dans l'image officielle. */
const F = { x: 60, y: 86, l: 960, h: 1358 };

let cadre: Promise<HTMLImageElement> | null = null;
const charger = () => (cadre ??= new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { cadre = null; non(new Error('Cadre introuvable')); }; i.src = '/marque/souvenir.webp'; }));
export async function preparer(): Promise<HTMLImageElement> {
  const [i] = await Promise.all([charger(), document.fonts.load('700 100px "Fredoka Variable"', 'km 0123'), document.fonts.load('800 40px "Nunito Sans Variable"', 'é')]);
  return i;
}
export async function lirePhoto(f: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(f), i = new Image();
  try { i.src = url; await i.decode(); return i; } finally { setTimeout(() => URL.revokeObjectURL(url), 5000); }
}

export function dessiner(c: CanvasRenderingContext2D, img: HTMLImageElement, v: Voyage, r: Reglages): void {
  const blanc = couleur('--blanc'), marque = couleur('--framboise'), orange = couleur('--orange'), encre = couleur('--encre');
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, LARGEUR, HAUTEUR); c.save();
  c.beginPath(); c.rect(F.x, F.y, F.l, F.h); c.clip();
  if (r.photo) {
    const l = r.photo.width, h = r.photo.height, e = Math.max(F.l / l, F.h / h);
    c.drawImage(r.photo, F.x - (l * e - F.l) * r.x, F.y - (h * e - F.h) * r.y, l * e, h * e);
  } else {
    const g = c.createLinearGradient(F.x, F.y, F.x + F.l, F.y + F.h);
    g.addColorStop(0, couleur('--orange-lumineux')); g.addColorStop(.45, orange); g.addColorStop(1, marque);
    c.fillStyle = g; c.fillRect(F.x, F.y, F.l, F.h);
  }
  const T = { l: 620, h: 430 }, bloc = T.h + 300, haut = r.place === 'haut' ? F.y + 235 : r.place === 'bas' ? F.y + F.h - bloc - 45 : F.y + (F.h - bloc) / 2 + 70;
  const cx = F.x + F.l / 2;
  // Un voile léger derrière les textes, pour rester lisible sur une photo claire sans l'assombrir entière.
  c.globalAlpha = r.photo ? 1 : .35;
  for (const [y, rayon, force] of [[F.y + 60, 520, .3], [haut + bloc / 2, 600, .26]] as const) {
    const g = c.createRadialGradient(cx, y, 0, cx, y, rayon);
    g.addColorStop(0, `rgb(43 23 32 / ${force})`); g.addColorStop(.6, `rgb(43 23 32 / ${force * .6})`); g.addColorStop(1, 'rgb(43 23 32 / 0)');
    c.fillStyle = g; c.fillRect(F.x, F.y, F.l, F.h);
  }
  c.globalAlpha = 1;

  const texte = (t: string, y: number, taille: number, police: string, max = F.l - 120) => {
    c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = blanc; c.shadowColor = 'rgb(43 23 32 / .7)'; c.shadowBlur = 22; c.shadowOffsetY = 3;
    c.font = police.replace('$', String(taille));
    const l = c.measureText(t).width; if (l > max) c.font = police.replace('$', String(Math.floor(taille * max / l)));
    c.fillText(t, cx, y); c.shadowColor = 'transparent';
  };
  const TITRE = '700 $px "Fredoka Variable", sans-serif', NOTE = '800 $px "Nunito Sans Variable", sans-serif';
  if (r.titre) texte(r.titre, F.y + 128, 84, TITRE);
  texte(v.simule ? 'Trajet simulé' : new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(v.jour), F.y + (r.titre ? 186 : 120), 38, NOTE);

  const pts = cadrerTrace(v.trace, T.l, T.h).map(([x, y]) => [x + cx - T.l / 2, y + haut] as const);
  if (pts.length > 1) {
    const trait = (epais: number, teinte: string, ombre = false) => {
      c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.lineJoin = c.lineCap = 'round'; c.lineWidth = epais; c.strokeStyle = teinte; c.shadowColor = ombre ? 'rgb(43 23 32 / .5)' : 'transparent'; c.shadowBlur = ombre ? 22 : 0; c.shadowOffsetY = ombre ? 5 : 0; c.stroke(); c.shadowColor = 'transparent';
    };
    trait(25, blanc, true); trait(13, marque);
    // Départ en anneau, arrivée en repère : les mêmes que sur le logo.
    const [dx, dy] = pts[0], [ax, ay] = pts.at(-1)!;
    const rond = (x: number, y: number, rayon: number, teinte: string) => { c.beginPath(); c.arc(x, y, rayon, 0, 7); c.fillStyle = teinte; c.fill(); };
    rond(dx, dy, 25, blanc); rond(dx, dy, 19, orange); rond(dx, dy, 8, blanc);
    c.save(); c.translate(ax, ay); c.beginPath(); c.moveTo(0, 4); c.bezierCurveTo(-16, -22, -36, -36, -36, -62); c.arc(0, -62, 36, Math.PI, 0); c.bezierCurveTo(36, -36, 16, -22, 0, 4); c.closePath();
    c.fillStyle = marque; c.strokeStyle = blanc; c.lineWidth = 7; c.fill(); c.stroke(); c.restore(); rond(ax, ay - 62, 14, blanc);
  }
  texte(`${kilometres(v.metres)} km`, haut + T.h + 178, 168, TITRE);
  const infos = [duree(v.ms / 1000), v.voitures > 1 ? `convoi de ${v.voitures} voitures` : ''].filter(Boolean).join('  ·  ');
  c.font = NOTE.replace('$', '42'); const l = Math.min(F.l - 100, c.measureText(infos).width + 72), y = haut + T.h + 216;
  c.beginPath(); c.roundRect(cx - l / 2, y, l, 76, 38); c.fillStyle = blanc; c.fill();
  c.fillStyle = encre; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(infos, cx, y + 40);
  c.restore();
  c.drawImage(img, 0, 0, LARGEUR, HAUTEUR);
  // L'adresse du site, sous le logo : elle reste lisible même là où aucun lien n'est cliquable.
  c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = couleur('--framboise-fonce'); c.font = NOTE.replace('$', '36'); c.fillText(v.site, 735, 1858);
}
