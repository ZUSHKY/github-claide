/** Le chemin vraiment parcouru. Il reste en mémoire dans le téléphone : jamais envoyé, jamais enregistré. */
import { distance, type Point } from './geo.ts';
import type { Avancee } from './guidage.ts';
import type { Route } from './itineraire.ts';

export class Journal {
  readonly trace: Point[] = [];
  metres = 0;
  /** Mètres à péage des routes remplacées en chemin par un recalcul. */ peage = 0;
  private suivi: { route: Route; s: number } | null = null;
  constructor(readonly depuis = Date.now()) {}
  private ajouter(p: Point, seuil = 0) {
    const d = this.trace.at(-1), m = d ? distance(d, p) : 0;
    if (d && m <= seuil) return;
    this.metres += m; this.trace.push({ lat: p.lat, lon: p.lon });
  }
  /** `f` est la position reçue, `a` sa place sur la route prévue. */
  noter(route: Route, a: Avancee, f: Point & { precision: number }): void {
    if (a.horsRoute || a.ecart >= 40) {
      this.suivi = null;
      // À l'arrêt, le GPS danse de quelques mètres : on ne compte que les vrais déplacements.
      if (f.precision < 60) this.ajouter(f, Math.max(12, f.precision));
      return;
    }
    // Sur la route prévue, on en reprend les virages : le tracé reste juste même dans un tunnel.
    const de = this.suivi?.route === route ? this.suivi.s : null;
    if (de !== null && a.s <= de) return;
    if (de !== null) for (let i = premier(route.cumul, de); i < route.cumul.length && route.cumul[i] < a.s; i++) this.ajouter(route.ligne[i]);
    this.ajouter(a, de === null ? 12 : 0);
    this.suivi = { route, s: a.s };
  }
}
function premier(c: number[], s: number): number {
  let a = 0, b = c.length;
  while (a < b) { const m = (a + b) >> 1; if (c[m] <= s) a = m + 1; else b = m; }
  return a;
}

/** Le tracé, sans fond de carte, mis à l'échelle d'une boîte : le nord en haut, les proportions respectées. */
export function cadrerTrace(l: Point[], largeur: number, hauteur: number): [number, number][] {
  if (!l.length) return [];
  const k = Math.cos((l.reduce((s, p) => s + p.lat, 0) / l.length) * Math.PI / 180), xs = l.map((p) => p.lon * k), ys = l.map((p) => -p.lat);
  const min = (v: number[]) => v.reduce((a, b) => Math.min(a, b)), max = (v: number[]) => v.reduce((a, b) => Math.max(a, b));
  const x0 = min(xs), y0 = min(ys), dx = max(xs) - x0, dy = max(ys) - y0, e = Math.min(largeur / (dx || 1e-9), hauteur / (dy || 1e-9));
  const mx = (largeur - dx * e) / 2, my = (hauteur - dy * e) / 2, out: [number, number][] = [];
  l.forEach((_, i) => {
    const p: [number, number] = [(xs[i] - x0) * e + mx, (ys[i] - y0) * e + my], d = out.at(-1);
    // Des points plus serrés que deux pixels ne se voient pas.
    if (!d || i === l.length - 1 || Math.hypot(p[0] - d[0], p[1] - d[1]) > 2) out.push(p);
  });
  return out;
}
/** Une adresse ne doit pas finir sur les réseaux : on ne garde que la ville. */
export function villeDe(l: { nom: string; detail?: string } | null): string {
  if (!l) return '';
  const m = l.detail?.match(/(?:^|, )\d{5} ([^,]+)$/);
  if (m) return m[1];
  const station = l.nom.match(/^Station(?: autoroute)?, (.+)$/);
  if (station) return station[1];
  // Une commune a pour détail « 69001, Rhône, … » ; tout autre lieu sans ville reste anonyme.
  return /^\d{5}, /.test(l.detail ?? '') ? l.nom : '';
}
export const kilometres = (m: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: m < 9950 ? 1 : 0 }).format(m / 1000);
