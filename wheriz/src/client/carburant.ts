/** Plein intelligent : les prix officiels en temps réel, comparés détour compris. */
import { auMetre, boites, projeter, type Point } from './geo.ts';
import { detours, type Route } from './itineraire.ts';

export const CARBURANTS = { gazole: 'Gazole', e10: 'SP95-E10', sp95: 'SP95', sp98: 'SP98', e85: 'E85', gplc: 'GPL' } as const;
export type Carburant = keyof typeof CARBURANTS;
export interface Vehicule { carburant: Carburant; conso: number; litres: number; autonomie: number | null; detourMax: number }
export interface Station extends Point {
  id: string; adresse: string; ville: string; autoroute: boolean; prix: number; maj: number;
  /** Distance depuis le départ, le long de la route. */ s: number; ecart: number;
  /** Coût du plein + carburant brûlé par le détour. */ cout: number;
  /** Détour en mètres et secondes ; `reel` quand il a été calculé par un vrai itinéraire. */ detour: number; detourS: number; reel: boolean;
}
export interface Resultat { stations: Station[]; moyenne: number; autoroute: number | null; nombre: number }

const JEU = 'https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/prix-des-carburants-en-france-flux-instantane-v2', API = `${JEU}/exports/json`;
const LARGEUR = 3000, FRAICHEUR = 7 * 86_400_000;

export type Brute = Record<string, unknown> & { id: number | string; geom: Point | null };
export function lireStation(b: Brute, v: Vehicule, r: Route, maintenant: number, largeur = LARGEUR): Station | null {
  const prix = Number(b[`${v.carburant}_prix`]), maj = Date.parse(String(b[`${v.carburant}_maj`] ?? ''));
  if (!b.geom || !(prix > 0.2) || !(maintenant - maj < FRAICHEUR)) return null;
  const p = projeter(b.geom, r.ligne, r.cumul);
  if (p.ecart > largeur) return null;
  const detour = 2 * p.ecart * 1.35;
  return completer({ id: String(b.id), lat: b.geom.lat, lon: b.geom.lon, adresse: propre(b.adresse), ville: propre(b.ville), autoroute: b.pop === 'A', prix, maj, s: p.s, ecart: p.ecart, detour, detourS: detour / 11 + 60, reel: false, cout: 0 }, v);
}
const completer = (s: Station, v: Vehicule): Station => ({ ...s, cout: s.prix * (v.litres + (Math.max(0, s.detour) / 1000) * (v.conso / 100)) });
/** Les adresses officielles sont souvent tout en majuscules. */
export function propre(t: unknown): string {
  const x = String(t ?? '').trim();
  return x && x === x.toUpperCase() ? x.toLowerCase().replace(/(^|[\s'’(-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase()).replace(/ (De|Du|Des|La|Le|Les|Sur|En|Et|À|Aux?) (?=\S)/g, (m) => m.toLowerCase()) : x;
}
/** On ne garde que ce qui est atteignable, avec 15 % de marge sur l'autonomie annoncée. */
export function classer(l: Station[], v: Vehicule): Station[] {
  return l.filter((s) => s.detourS <= v.detourMax * 60 && (v.autonomie === null || s.s + s.detour / 2 <= v.autonomie * 850)).sort((a, b) => a.cout - b.cout);
}
const moyenne = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;

export async function plein(r: Route, v: Vehicule, o: { signal: AbortSignal; suivi?: (x: Resultat) => void; sansPeage?: boolean }): Promise<Resultat> {
  const brutes = await lireZones(boites(r.ligne, r.cumul, 25_000, LARGEUR), v, o.signal);
  const t = Date.now(), toutes = brutes.map((b) => lireStation(b, v, r, t)).filter((s): s is Station => !!s);
  const auto = toutes.filter((s) => s.autoroute).map((s) => s.prix);
  const base = { moyenne: toutes.length ? moyenne(toutes.map((s) => s.prix)) : 0, autoroute: auto.length ? moyenne(auto) : null, nombre: toutes.length };
  // Avant vérification, le détour n'est qu'une estimation : on ne s'en sert pas encore pour éliminer.
  const candidates = classer(toutes, { ...v, detourMax: Infinity });
  o.suivi?.({ ...base, stations: espacer(candidates) });
  // Une station « à 200 m » peut être de l'autre côté de l'autoroute : on mesure les vrais détours, tronçon par tronçon.
  const groupes = tronconner(candidates, r.longueur), verifiees: Station[] = [];
  for (let n = 0; n < 10 && groupes.length; n++) {
    const g = groupes.shift()!, a = Math.max(0, g[0].s - MARGE), b = Math.min(r.longueur, g.at(-1)!.s + MARGE);
    const de = a === 0 ? r.ligne[0] : auMetre(r.ligne, r.cumul, a), vers = b === r.longueur ? r.ligne.at(-1)! : auMetre(r.ligne, r.cumul, b);
    try {
      const d = await detours(de, vers, g, { sansPeage: o.sansPeage }, o.signal);
      // Un tronçon trop long pour le serveur : on le recoupe en deux.
      if (!d && g.length > 1) groupes.unshift(g.slice(0, g.length >> 1), g.slice(g.length >> 1));
      d?.forEach((x, i) => { if (x) verifiees.push(completer({ ...g[i], detour: Math.max(0, x.m), detourS: Math.max(0, x.s), reel: true }, v)); });
    } catch (e) { if (o.signal.aborted) throw e; }
    o.suivi?.({ ...base, stations: espacer(classer(verifiees, v)) });
  }
  return { ...base, stations: verifiees.length ? espacer(classer(verifiees, v)) : espacer(classer(candidates, v)) };
}
const MARGE = 10_000, TRONCON = 60_000;
/** Les meilleures stations de chaque tronçon (le serveur accepte 9 lieux par demande) ; sept tronçons au plus, pour ménager le serveur public. */
export function tronconner(l: Station[], longueur: number, parTroncon = 9): Station[][] {
  const n = Math.max(1, Math.ceil(longueur / TRONCON)), g: Station[][] = Array.from({ length: n }, () => []);
  for (const s of l) { const k = Math.min(n - 1, Math.floor((s.s / longueur) * n)); if (g[k].length < parTroncon) g[k].push(s); }
  return g.filter((x) => x.length).sort((a, b) => a[0].cout - b[0].cout).slice(0, 7).map((x) => x.sort((a, b) => a.s - b.s));
}
/** La moins chère, puis deux autres ailleurs sur la route : trois stations de la même ville n'aident pas à choisir. */
export function espacer(l: Station[], ecart = 40_000): Station[] {
  const out: Station[] = [];
  for (const e of [ecart, 0]) for (const s of l) if (out.length < 3 && !out.includes(s) && out.every((x) => Math.abs(x.s - s.s) >= e)) out.push(s);
  return out;
}
export async function lireZones(zones: [number, number, number, number][], v: Vehicule, signal: AbortSignal, services = false): Promise<Brute[]> {
  const brutes = new Map<string, Brute>(), lots: string[] = [], c = v.carburant;
  for (let i = 0; i < zones.length; i += 20) lots.push(zones.slice(i, i + 20).map((b) => `in_bbox(geom, ${b.map((x) => x.toFixed(4)).join(', ')})`).join(' or '));
  await Promise.all(lots.map(async (zone) => {
    const u = new URLSearchParams({ select: `id, geom, pop, adresse, ville, ${c}_prix, ${c}_maj${services ? ', services_service' : ''}`, where: services ? `services_service is not null and (${zone})` : `${c}_prix is not null and (${zone})` });
    const rep = await fetch(`${API}?${u}`, { signal });
    if (!rep.ok) throw new Error(`Prix des carburants : ${rep.status}`);
    for (const b of await rep.json() as Brute[]) brutes.set(String(b.id), b);
  }));
  return [...brutes.values()];
}
/** Les stations les moins chères autour d'un point, aller-retour compris. */
export async function autour(p: Point, v: Vehicule, signal: AbortSignal, rayon = 8000): Promise<Resultat> {
  const l = [{ lat: p.lat, lon: p.lon }, { lat: p.lat, lon: p.lon + 1e-5 }], ici = { ligne: l, cumul: [0, 1] };
  const brutes = await lireZones(boites(l, [0, 1], 1, rayon), v, signal), t = Date.now();
  const toutes = brutes.map((b) => lireStation(b, v, ici as Route, t, rayon)).filter((s): s is Station => !!s);
  const choix = [...toutes].sort((a, b) => a.cout - b.cout).slice(0, 9), d = choix.length ? await detours(p, p, choix, {}, signal).catch((e) => { if (signal.aborted) throw e; return null; }) : null;
  const stations = choix.map((s, i) => (d?.[i] ? completer({ ...s, s: d[i]!.m / 2, detour: d[i]!.m, detourS: d[i]!.s, reel: true }, v) : { ...s, s: s.ecart })).sort((a, b) => a.cout - b.cout).slice(0, 4);
  return { stations, moyenne: toutes.length ? moyenne(toutes.map((s) => s.prix)) : 0, autoroute: null, nombre: toutes.length };
}
const moyens = new Map<Carburant, Promise<number | null>>();
/** Prix moyen du moment en France, pour estimer le carburant d'un trajet. */
export function prixMoyen(c: Carburant): Promise<number | null> {
  let p = moyens.get(c);
  if (!p) moyens.set(c, (p = fetch(`${JEU}/records?${new URLSearchParams({ select: `avg(${c}_prix) as prix`, limit: '1' })}`).then(async (r) => (r.ok ? ((await r.json()) as { results: { prix: number }[] }).results[0]?.prix ?? null : null)).catch(() => { moyens.delete(c); return null; })));
  return p;
}
/**
 * Péage estimé, en euros, pour une voiture (classe 1). Aucun tarif officiel n'est en accès libre : on applique une moyenne,
 * calée sur quatre trajets publiés pour 2026 (Paris–Lyon, Paris–Marseille, Paris–Bordeaux, Lyon–Marseille : de 0,100 à 0,110 € par km).
 */
export const EURO_KM = 0.104;
export const peageEuros = (metres: number) => (metres > 500 ? Math.max(1, Math.round((metres / 1000) * EURO_KM)) : 0);
export const peageEstime = (r: Route) => peageEuros(r.peage);
