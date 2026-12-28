/** Guidage : où en est-on sur la route, quelle est la prochaine manœuvre, que dire et quand. */
import { projeter, type Point } from './geo.ts';
import { kmDits } from './format.ts';
import type { Manoeuvre, Route } from './itineraire.ts';

export interface Fix extends Point { vitesse: number | null; cap: number | null; precision: number; t: number }
export interface Avancee {
  s: number; ecart: number; cap: number; lat: number; lon: number; horsRoute: boolean; arrive: boolean;
  prochaine: Manoeuvre; suivante: Manoeuvre | null; dans: number; reste: number; resteS: number; etapesFaites: number; dire: string | null;
}
const DEPART = new Set([1, 2, 3]), ARRIVEE = new Set([4, 5, 6]);
const minuscule = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

export class Guide {
  private s = 0;
  private hors = 0;
  private horsDepuis = 0;
  private dit = new Map<number, number>();
  private commence = false;
  constructor(readonly route: Route) {}

  avancer(f: Fix): Avancee {
    const { ligne, cumul, manoeuvres: ms, longueur } = this.route;
    // On cherche d'abord près de la dernière position : la route peut repasser au même endroit.
    let p = projeter(f, ligne, cumul, this.s - 150, this.s + 2500);
    if (p.ecart > 120) { const g = projeter(f, ligne, cumul); if (g.ecart < p.ecart / 2) p = g; }
    const tolerance = Math.max(45, Math.min(120, f.precision * 1.5));
    if (p.ecart <= tolerance) { this.hors = 0; this.s = p.s; } else { if (!this.hors) this.horsDepuis = f.t; this.hors++; }
    const s = this.s, v = f.vitesse ?? 12;
    let k = ms.findIndex((m) => !DEPART.has(m.type) && m.s > s + 5);
    if (k < 0) k = ms.length - 1;
    const prochaine = ms[k], dans = Math.max(0, prochaine.s - s), courante = ms[Math.max(0, k - 1)];
    const part = courante.longueur > 0 ? Math.min(1, dans / courante.longueur) : 0;
    const resteS = courante.temps * part + ms.slice(k).reduce((a, m) => a + m.temps, 0);
    return {
      s, ecart: p.ecart, cap: p.cap, lat: p.lat, lon: p.lon, prochaine, dans, reste: longueur - s, resteS,
      suivante: ms.slice(k + 1).find((m) => !DEPART.has(m.type)) ?? null,
      horsRoute: this.hors >= 4 && f.t - this.horsDepuis >= 3000, arrive: longueur - s < 35 && this.hors === 0,
      etapesFaites: this.route.etapes.filter((e) => e < s + 120).length, dire: this.hors ? null : this.parler(k, dans, v, s),
    };
  }
  /** Trois annonces par manœuvre au plus : de loin, de près, puis la suite une fois passée. */
  private parler(k: number, dans: number, v: number, s: number): string | null {
    const ms = this.route.manoeuvres, m = ms[k], niveau = this.dit.get(k) ?? 0;
    if (!this.commence) { this.commence = true; const d = ms[0]; if (dans > 150) return d.avant ?? d.texte; }
    const pres = Math.max(45, v * 7), loin = v > 25 ? 1500 : v > 14 ? 600 : 250;
    if (niveau < 2 && dans <= pres) { this.dit.set(k, 2); return m.avant ?? m.texte; }
    if (niveau < 1 && dans <= loin && dans > pres * 1.8) { this.dit.set(k, 1); return `Dans ${kmDits(dans)}, ${minuscule(m.alerte ?? m.texte)}`; }
    const passee = ms[k - 1];
    if (passee && this.dit.get(k - 1) === 2 && s - passee.s > 40 && dans > 2000 && passee.apres) { this.dit.set(k - 1, 3); return passee.apres; }
    return null;
  }
}
export const estArrivee = (m: Manoeuvre) => ARRIVEE.has(m.type);
