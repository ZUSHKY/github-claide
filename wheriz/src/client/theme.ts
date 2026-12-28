/** Jour ou nuit : choisi à la main, ou automatique selon la hauteur du soleil là où l'on est. */
import type { Point } from './geo.ts';
import { memoire } from './memoire.ts';
export type Apparence = 'auto' | 'jour' | 'nuit';
const systeme = matchMedia('(prefers-color-scheme: dark)');
let ici: Point | null = null, nuit = false;
const suites = new Set<() => void>();

/** Hauteur du soleil en degrés (à un demi-degré près, largement assez pour allumer la nuit). */
export function soleil(p: Point, t: number): number {
  const r = Math.PI / 180, d = t / 864e5 + 2440587.5 - 2451545, g = (357.529 + 0.98560028 * d) * r;
  const L = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * r, e = 23.439 * r;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
  const H = (280.46061837 + 360.98564736629 * d + p.lon) * r - ra;
  return Math.asin(Math.sin(p.lat * r) * Math.sin(dec) + Math.cos(p.lat * r) * Math.cos(dec) * Math.cos(H)) / r;
}
export const estNuit = () => nuit;
export const surTheme = (f: () => void) => suites.add(f);
export function appliquer(p?: Point | null): void {
  if (p) ici = p;
  const a = memoire.apparence(), n = a === 'auto' ? (ici ? soleil(ici, Date.now()) < -2 : systeme.matches) : a === 'nuit';
  const change = n !== nuit || !document.documentElement.dataset.theme;
  nuit = n;
  if (!change) return;
  document.documentElement.dataset.theme = n ? 'nuit' : 'jour';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', couleur('--fond'));
  for (const f of suites) f();
}
/** Lit une couleur du système de design, pour la carte qui ne connaît pas les variables CSS. */
export function couleur(nom: string): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(nom).trim();
  const m = v.match(/^var\((--[\w-]+)\)$/);
  return m ? couleur(m[1]) : v;
}
systeme.addEventListener('change', () => appliquer());
setInterval(() => appliquer(), 60_000);
appliquer();
