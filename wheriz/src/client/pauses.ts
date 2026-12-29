/** Pause du groupe : trois arrêts qui conviennent à tout le monde, tirés des stations officielles et de leurs services. */
import { CARBURANTS, lireZones, propre, type Brute, type Vehicule } from './carburant.ts';
import { boites, projeter, type Point } from './geo.ts';
import { detoursLeLong, type Route } from './itineraire.ts';
import type { OptionPause, Service } from '../shared/protocole.ts';

export type Moment = 'bientot' | 'demi' | 'heure';
/** Fenêtre de temps, en secondes à partir de maintenant. */
export const MOMENTS: Record<Moment, [number, number]> = { bientot: [480, 2100], demi: [1800, 3900], heure: [3600, 6000] };
const LARGEUR = 1500, DETOUR_MAX = 600, MARGE = 8000, ETENDUE = 80_000;

const TRADUIRE: [RegExp, Service][] = [[/^Toilettes/, 'toilettes'], [/^Restauration/, 'manger'], [/^Espace bébé/, 'enfants'], [/^Boutique alim/, 'boutique'], [/^Bornes élec/, 'recharge']];
export const lireServices = (l: unknown): Service[] => (Array.isArray(l) ? [...new Set(l.flatMap((x) => TRADUIRE.filter(([r]) => r.test(String(x))).map(([, s]) => s)))] : []);

/** « AUTOROUTE A7, AIRE DE SAULCE » → « Aire de Saulce ». */
export function nomAire(adresse: unknown, ville: unknown, autoroute = false): string {
  const m = propre(adresse).match(/\baire\b.*$/i)?.[0].replace(/\s*[,(–].*$/, '').replace(/\s*[- ]*(autoroute\s*)?\b[AN]\s?\d+\b.*$/i, '').replace(/\s*autoroute.*$/i, '').trim();
  const nom = m && m.length > 6 ? propre(m) : '';
  return (nom ? nom.charAt(0).toUpperCase() + nom.slice(1) : `${autoroute ? 'Aire d’autoroute' : 'Station'}, ${propre(ville)}`).slice(0, 60);
}
/** Temps de route jusqu'à s mètres, et l'inverse. */
export const tempsA = (r: Route, s: number) => r.manoeuvres.reduce((t, m) => t + (m.longueur > 0 ? m.temps * Math.max(0, Math.min(1, (s - m.s) / m.longueur)) : 0), 0);
export function metreA(r: Route, t: number): number {
  let reste = t;
  for (const m of r.manoeuvres) { if (reste <= m.temps && m.temps > 0) return m.s + m.longueur * (reste / m.temps); reste -= m.temps; }
  return r.longueur;
}
export interface Candidate extends Point { id: string; nom: string; autoroute: boolean; services: Service[]; s: number; ecart: number; prix: number | null; detour: number }

export function lireCandidate(b: Brute, r: Route, v: Vehicule, maintenant: number): Candidate | null {
  if (!b.geom) return null;
  const p = projeter(b.geom, r.ligne, r.cumul), services = lireServices(b.services_service);
  if (p.ecart > LARGEUR || !(services.includes('toilettes') || services.includes('manger') || services.includes('boutique'))) return null;
  const prix = Number(b[`${v.carburant}_prix`]), maj = Date.parse(String(b[`${v.carburant}_maj`] ?? ''));
  return { id: String(b.id), lat: b.geom.lat, lon: b.geom.lon, nom: nomAire(b.adresse, b.ville, b.pop === 'A'), autoroute: b.pop === 'A', services, s: p.s, ecart: p.ecart, prix: prix > 0.2 && maintenant - maj < 7 * 86_400_000 ? prix : null, detour: 0 };
}
const manque = (c: Candidate, besoins: Service[]) => besoins.filter((b) => !c.services.includes(b)).length;
/** Trois propositions vraiment différentes : la plus directe, la plus complète, la moins chère. */
export function choisirTrois(l: Candidate[], besoins: Service[], carburant: string): OptionPause[] {
  const mini = Math.min(...l.map((c) => manque(c, besoins))), bons = l.filter((c) => manque(c, besoins) === mini), autres = l.filter((c) => manque(c, besoins) > mini);
  const pris = new Set<string>(), out: OptionPause[] = [];
  const prendre = (c: Candidate | undefined, atout: OptionPause['atout']) => {
    if (!c || out.length >= 3) return;
    pris.add(c.id); out.push({ nom: c.nom, lat: c.lat, lon: c.lon, atout, services: c.services, detour: Math.round(c.detour), prix: c.prix, carburant });
  };
  const libres = (x: Candidate[]) => x.filter((c) => !pris.has(c.id));
  prendre([...bons].sort((a, b) => a.detour - b.detour)[0], 'rapide');
  prendre(libres(bons).sort((a, b) => b.services.length - a.services.length || a.detour - b.detour)[0], 'complete');
  const prix = libres(bons).filter((c) => c.prix !== null).sort((a, b) => a.prix! - b.prix!)[0], deja = Math.min(...bons.filter((c) => pris.has(c.id)).map((c) => c.prix ?? Infinity));
  prendre(prix, prix && prix.prix! < deja ? 'prix' : 'autre');
  for (const c of [...libres(bons), ...libres(autres).sort((a, b) => manque(a, besoins) - manque(b, besoins) || a.detour - b.detour)]) prendre(c, 'autre');
  return out;
}
interface Demande { depuis: number; devant: number; moment: Moment; besoins: Service[]; sansPeage: boolean; signal: AbortSignal }
/** `depuis` : ma place sur la route. `devant` : celle de la voiture la plus avancée ; personne ne doit faire demi-tour. */
export async function chercherPauses(r: Route, v: Vehicule, o: Demande): Promise<OptionPause[]> {
  const t0 = tempsA(r, o.depuis), [a, b] = MOMENTS[o.moment];
  const de = Math.max(metreA(r, t0 + a), o.devant + 4000), fin = Math.max(metreA(r, t0 + b), de + 25_000);
  let l = await dansFenetre(r, v, o, de, fin);
  // Les aires sont parfois espacées de 40 km : s'il manque du choix, on regarde un peu plus loin.
  if (l.length < 3) l = [...l, ...await dansFenetre(r, v, o, fin, fin + 45_000)];
  return l.length ? choisirTrois(l, o.besoins, CARBURANTS[v.carburant]) : [];
}
async function dansFenetre(r: Route, v: Vehicule, o: Demande, de: number, jusqua: number): Promise<Candidate[]> {
  const fin = Math.min(r.longueur - 2000, jusqua, de + ETENDUE);
  if (fin - de < 1000) return [];
  const i = Math.max(1, r.cumul.findIndex((c) => c >= de)), j = r.cumul.findIndex((c) => c >= fin), ligne = r.ligne.slice(i - 1, (j < 0 ? r.ligne.length : j) + 1), base = r.cumul[i - 1], cumul = r.cumul.slice(i - 1, i - 1 + ligne.length).map((c) => c - base);
  const t = Date.now(), l = (await lireZones(boites(ligne, cumul, 25_000, LARGEUR), v, o.signal, true)).map((x) => lireCandidate(x, r, v, t)).filter((c): c is Candidate => !!c && c.s >= de && c.s <= fin);
  // Neuf au plus par demande : d'abord ce qui convient, puis les aires d'autoroute, puis le plus près de la route.
  const tri = l.sort((x, y) => manque(x, o.besoins) - manque(y, o.besoins) || Number(y.autoroute) - Number(x.autoroute) || x.ecart - y.ecart).slice(0, 9).sort((x, y) => x.s - y.s);
  if (!tri.length) return [];
  const d = await detoursLeLong(r, tri, MARGE, { sansPeage: o.sansPeage }, o.signal).catch((e) => { if (o.signal.aborted) throw e; return null; });
  // Service en panne : on ne garde que ce qui touche la route, hors autoroute : l'aire pourrait être de l'autre côté.
  return d ? d.filter((x) => x.d.s <= DETOUR_MAX).map((x) => ({ ...x.lieu, detour: x.d.s })) : tri.filter((c) => c.ecart < 250 && !c.autoroute);
}
