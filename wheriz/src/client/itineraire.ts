/** Calcul d'itinéraire avec Valhalla (serveur public de FOSSGIS, données OpenStreetMap). */
import { auMetre, cumuler, decoder, type Point } from './geo.ts';
import type { PleinPrevu } from './frais.ts';

const SERVEUR = 'https://valhalla1.openstreetmap.de';
export interface Lieu extends Point { nom: string; detail?: string; /** Pour choisir le bon dessin. */ genre?: 'ville' | 'rue' | 'parking' | 'gare' | 'hopital'; /** Présent si WHERIZ a conseillé d'y faire le plein. */ plein?: PleinPrevu }
export interface Manoeuvre {
  type: number; texte: string; rues: string[]; s: number; longueur: number; temps: number; peage: boolean;
  alerte?: string; avant?: string; apres?: string; sortie?: string; vers?: string; rondPoint?: number; voies?: Voie[];
}
/** Une voie de circulation : ses flèches au sol (codes de Valhalla) et celle à suivre. */
export interface Voie { sens: number; suivre: number }
export interface Route {
  ligne: Point[]; cumul: number[]; manoeuvres: Manoeuvre[]; longueur: number; temps: number; peage: number; etapes: number[];
  /** Tracé compressé de chaque étape, tel que reçu : sert à demander les limitations de vitesse. */ formes: { trace: string; debut: number }[];
}
interface Options { sansPeage?: boolean; cap?: number }
interface MVal {
  type: number; instruction: string; street_names?: string[]; begin_street_names?: string[]; length: number; time: number; begin_shape_index: number; toll?: boolean;
  verbal_transition_alert_instruction?: string; verbal_pre_transition_instruction?: string; verbal_post_transition_instruction?: string; roundabout_exit_count?: number; lanes?: { directions: number; valid?: number; active?: number }[];
  sign?: Record<'exit_number_elements' | 'exit_branch_elements' | 'exit_toward_elements' | 'exit_name_elements', { text: string }[] | undefined>;
}
interface RVal { trip: { legs: { shape: string; maneuvers: MVal[] }[]; summary: { length: number; time: number } } }

/** Le serveur public est partagé : on ne lui envoie jamais plus d'une demande par seconde environ. */
let file: Promise<unknown> = Promise.resolve();
let dernier = 0;
function aTour<T>(f: () => Promise<T>, signal?: AbortSignal): Promise<T> {
  const p = file.then(async () => {
    signal?.throwIfAborted();
    const attente = dernier + 900 - Date.now();
    if (attente > 0) await new Promise((r) => setTimeout(r, attente));
    signal?.throwIfAborted();
    dernier = Date.now();
    return f();
  });
  file = p.catch(() => undefined);
  return p;
}

/** AbortSignal.any n'existe pas avant iOS 17.4. */
function ensemble(a: AbortSignal | undefined, b: AbortSignal): AbortSignal {
  if (!a) return b;
  const c = new AbortController();
  for (const s of [a, b]) { if (s.aborted) c.abort(s.reason); else s.addEventListener('abort', () => c.abort(s.reason), { once: true }); }
  return c.signal;
}
export class ErreurRoute extends Error {}

export function lireRoute(r: RVal): Route {
  const ligne: Point[] = [], manoeuvres: Manoeuvre[] = [], etapes: number[] = [], formes: Route['formes'] = [];
  const brutes: { m: MVal; i: number }[] = [];
  for (const leg of r.trip.legs) {
    const pts = decoder(leg.shape), base = ligne.length ? ligne.length - 1 : 0;
    formes.push({ trace: leg.shape, debut: base });
    ligne.push(...(ligne.length ? pts.slice(1) : pts));
    for (const m of leg.maneuvers) brutes.push({ m, i: base + m.begin_shape_index });
    etapes.push(ligne.length - 1);
  }
  const cumul = cumuler(ligne);
  let peage = 0;
  for (const { m, i } of brutes) {
    if (m.toll) peage += m.length * 1000;
    const el = (k: keyof NonNullable<MVal['sign']>) => m.sign?.[k]?.map((e) => e.text) ?? [];
    manoeuvres.push({
      type: m.type, texte: m.instruction, rues: m.begin_street_names?.length ? m.begin_street_names : m.street_names ?? [], s: cumul[Math.min(i, cumul.length - 1)], longueur: m.length * 1000, temps: m.time, peage: !!m.toll,
      alerte: m.verbal_transition_alert_instruction, avant: m.verbal_pre_transition_instruction ?? m.instruction, apres: m.verbal_post_transition_instruction,
      sortie: el('exit_number_elements')[0], vers: [...el('exit_branch_elements'), ...el('exit_toward_elements'), ...el('exit_name_elements')].slice(0, 3).join(', ') || undefined, rondPoint: m.roundabout_exit_count, voies: m.lanes?.some((v) => v.active || v.valid) ? m.lanes.map((v) => ({ sens: v.directions, suivre: v.active ?? v.valid ?? 0 })) : undefined,
    });
  }
  return { ligne, cumul, manoeuvres, longueur: cumul.at(-1) ?? 0, temps: r.trip.summary.time, peage, etapes: etapes.map((i) => cumul[i]), formes };
}

export async function calculer(points: Point[], o: Options = {}, signal?: AbortSignal): Promise<Route> {
  const demande = {
    locations: points.map((p, i) => ({ lat: +p.lat.toFixed(6), lon: +p.lon.toFixed(6), type: 'break', ...(i === 0 && o.cap !== undefined ? { heading: Math.round(o.cap), heading_tolerance: 60 } : {}) })),
    costing: 'auto', costing_options: { auto: { use_tolls: o.sansPeage ? 0 : 0.5 } }, units: 'kilometers', language: 'fr-FR', turn_lanes: true,
  };
  return aTour(async () => {
    let rep: Response;
    const delai = AbortSignal.timeout(25_000);
    try { rep = await fetch(`${SERVEUR}/route?json=${encodeURIComponent(JSON.stringify(demande))}`, { signal: ensemble(signal, delai) }); }
    catch (e) { if (signal?.aborted) throw e; throw new ErreurRoute('Le service d’itinéraire ne répond pas. Vérifie ta connexion, puis réessaie.'); }
    if (!rep.ok) throw new ErreurRoute(rep.status === 400 ? 'Aucune route trouvée entre ces deux endroits.' : rep.status === 429 ? 'Le service d’itinéraire est très demandé. Réessaie dans une minute.' : 'Le service d’itinéraire est en panne. Réessaie un peu plus tard.');
    return lireRoute(await rep.json() as RVal);
  }, signal);
}

export interface Detour { m: number; s: number }
/**
 * Le service compte plusieurs minutes d'accès pour une aire posée au bord de l'autoroute, alors que la distance en plus est juste.
 * On borne donc le temps : 90 secondes pour entrer et sortir, puis environ 20 km/h sur les mètres ajoutés.
 */
export const corriger = (m: number, s: number): Detour => ({ m: Math.max(0, m), s: Math.max(0, Math.min(s, 90 + Math.max(0, m) / 6)) });
/** Ce que coûte le passage par chacun des lieux, entre deux points de la route : une seule demande pour tous. */
export async function detours(de: Point & { cap?: number }, a: Point & { cap?: number }, lieux: Point[], o: Options, signal?: AbortSignal): Promise<(Detour | null)[] | null> {
  const p = (x: Point & { cap?: number }) => ({ lat: +x.lat.toFixed(6), lon: +x.lon.toFixed(6), ...(x.cap !== undefined ? { heading: Math.round(x.cap) % 360, heading_tolerance: 45 } : {}) });
  const demande = { sources: [p(de), ...lieux.map(p)], targets: [...lieux.map(p), p(a)], costing: 'auto', costing_options: { auto: { use_tolls: o.sansPeage ? 0 : 0.5 } }, units: 'kilometers' };
  return aTour(async () => {
    const delai = AbortSignal.timeout(20_000), rep = await fetch(`${SERVEUR}/sources_to_targets?json=${encodeURIComponent(JSON.stringify(demande))}`, { signal: ensemble(signal, delai) });
    if (!rep.ok) return null;
    const g = ((await rep.json()) as { sources_to_targets: { distance: number | null; time: number | null }[][] }).sources_to_targets, n = lieux.length, direct = g[0][n];
    if (direct.time === null || direct.distance === null) return null;
    return lieux.map((_, i) => { const x = g[0][i], y = g[i + 1][n]; return x.time === null || y.time === null ? null : corriger((x.distance! + y.distance! - direct.distance!) * 1000, x.time + y.time - direct.time!); });
  }, signal);
}

export interface Limite { s: number; kmh: number }
/** Limitations de vitesse le long de la route, quand OpenStreetMap les connaît (0 = inconnue). */
export async function limitations(r: Route, signal?: AbortSignal): Promise<Limite[]> {
  const out: Limite[] = [];
  for (const { trace, debut } of r.formes) {
    const corps = { encoded_polyline: trace, costing: 'auto', shape_match: 'edge_walk', filters: { attributes: ['edge.speed_limit', 'edge.begin_shape_index'], action: 'include' } };
    // Envoyé en « text/plain » : le navigateur n'a pas besoin de demander l'autorisation avant.
    const rep = await aTour(() => fetch(`${SERVEUR}/trace_attributes`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify(corps), signal }), signal);
    if (!rep.ok) continue;
    for (const e of ((await rep.json()) as { edges: { speed_limit?: number; begin_shape_index: number }[] }).edges) {
      const kmh = e.speed_limit && e.speed_limit >= 5 && e.speed_limit <= 130 ? e.speed_limit : 0, s = r.cumul[Math.min(r.cumul.length - 1, debut + e.begin_shape_index)];
      if (out.at(-1)?.kmh !== kmh) out.push({ s, kmh });
    }
  }
  return out;
}
export function limiteA(l: Limite[], s: number): number {
  let a = 0, b = l.length;
  while (a < b) { const m = (a + b) >> 1; if (l[m].s <= s) a = m + 1; else b = m; }
  return a ? l[a - 1].kmh : 0;
}
export interface Troncon { kmh: number; /** Mètres jusqu'au bout du tronçon. */ reste: number }
/** La route sur laquelle on roule, d'après les dernières positions, et sa limitation (0 = inconnue). */
export async function tronconIci(points: Point[]): Promise<Troncon | null> {
  const corps = { shape: points.map((p) => ({ lat: +p.lat.toFixed(6), lon: +p.lon.toFixed(6) })), costing: 'auto', shape_match: 'map_snap', units: 'kilometers', filters: { attributes: ['edge.speed_limit', 'edge.length', 'matched.edge_index', 'matched.distance_along_edge', 'matched.type'], action: 'include' } };
  const rep = await aTour(() => fetch(`${SERVEUR}/trace_attributes`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify(corps), signal: AbortSignal.timeout(8000) }));
  // 400 : aucune route ici (parking, chemin privé). Ce n'est pas une panne.
  if (rep.status === 400) return null;
  if (!rep.ok) throw new Error(`Limitation : ${rep.status}`);
  return lireTroncon(await rep.json() as RTroncon);
}
export interface RTroncon { edges?: { speed_limit?: number; length: number; source_percent_along?: number; target_percent_along?: number }[]; matched_points?: { type: string; edge_index?: number; distance_along_edge?: number }[] }
export function lireTroncon(j: RTroncon): Troncon | null {
  const m = j.matched_points?.at(-1), e = m && m.type !== 'unmatched' && m.edge_index !== undefined ? j.edges?.[m.edge_index] : undefined;
  if (!e) return null;
  // La longueur rendue est celle de la partie parcourue : on en déduit le tronçon entier.
  const part = (e.target_percent_along ?? 1) - (e.source_percent_along ?? 0), entier = part > 0.005 ? (e.length * 1000) / part : e.length * 1000;
  return { kmh: e.speed_limit && e.speed_limit >= 5 && e.speed_limit <= 130 ? e.speed_limit : 0, reste: Math.max(0, entier * (1 - (m!.distance_along_edge ?? 1))) };
}
/** Détours pour des lieux rangés le long d'une route. Un tronçon trop long pour le serveur est recoupé en deux. */
export async function detoursLeLong<T extends Point & { s: number }>(r: Route, lieux: T[], marge: number, o: Options, signal?: AbortSignal): Promise<{ lieu: T; d: Detour }[]> {
  const file = [lieux], out: { lieu: T; d: Detour }[] = [];
  for (let n = 0; n < 8 && file.length; n++) {
    const g = file.shift()!; if (!g.length) continue;
    const d = await detours(auMetre(r.ligne, r.cumul, Math.max(0, g[0].s - marge)), auMetre(r.ligne, r.cumul, Math.min(r.longueur, g.at(-1)!.s + marge)), g, o, signal);
    if (d) d.forEach((x, i) => { if (x) out.push({ lieu: g[i], d: x }); }); else if (g.length > 1) file.unshift(g.slice(0, g.length >> 1), g.slice(g.length >> 1));
  }
  return out;
}
