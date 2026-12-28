/** Calcul d'itinéraire avec Valhalla (serveur public de FOSSGIS, données OpenStreetMap). */
import { cumuler, decoder, type Point } from './geo.ts';

const SERVEUR = 'https://valhalla1.openstreetmap.de';
export interface Lieu extends Point { nom: string; detail?: string }
export interface Manoeuvre {
  type: number; texte: string; rues: string[]; s: number; longueur: number; temps: number; peage: boolean;
  alerte?: string; avant?: string; apres?: string; sortie?: string; vers?: string; rondPoint?: number;
}
export interface Route {
  ligne: Point[]; cumul: number[]; manoeuvres: Manoeuvre[]; longueur: number; temps: number; peage: number; etapes: number[];
}
interface Options { sansPeage?: boolean; cap?: number }
interface MVal {
  type: number; instruction: string; street_names?: string[]; begin_street_names?: string[]; length: number; time: number; begin_shape_index: number; toll?: boolean;
  verbal_transition_alert_instruction?: string; verbal_pre_transition_instruction?: string; verbal_post_transition_instruction?: string; roundabout_exit_count?: number;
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
  const ligne: Point[] = [], manoeuvres: Manoeuvre[] = [], etapes: number[] = [];
  const brutes: { m: MVal; i: number }[] = [];
  for (const leg of r.trip.legs) {
    const pts = decoder(leg.shape), base = ligne.length ? ligne.length - 1 : 0;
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
      sortie: el('exit_number_elements')[0], vers: [...el('exit_branch_elements'), ...el('exit_toward_elements'), ...el('exit_name_elements')].slice(0, 3).join(', ') || undefined, rondPoint: m.roundabout_exit_count,
    });
  }
  return { ligne, cumul, manoeuvres, longueur: cumul.at(-1) ?? 0, temps: r.trip.summary.time, peage, etapes: etapes.map((i) => cumul[i]) };
}

export async function calculer(points: Point[], o: Options = {}, signal?: AbortSignal): Promise<Route> {
  const demande = {
    locations: points.map((p, i) => ({ lat: +p.lat.toFixed(6), lon: +p.lon.toFixed(6), type: 'break', ...(i === 0 && o.cap !== undefined ? { heading: Math.round(o.cap), heading_tolerance: 60 } : {}) })),
    costing: 'auto', costing_options: { auto: { use_tolls: o.sansPeage ? 0 : 0.5 } }, units: 'kilometers', language: 'fr-FR',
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
/** Ce que coûte le passage par chacun des lieux, entre deux points de la route : une seule demande pour tous. */
export async function detours(de: Point & { cap?: number }, a: Point & { cap?: number }, lieux: Point[], o: Options, signal?: AbortSignal): Promise<(Detour | null)[] | null> {
  const p = (x: Point & { cap?: number }) => ({ lat: +x.lat.toFixed(6), lon: +x.lon.toFixed(6), ...(x.cap !== undefined ? { heading: Math.round(x.cap) % 360, heading_tolerance: 45 } : {}) });
  const demande = { sources: [p(de), ...lieux.map(p)], targets: [...lieux.map(p), p(a)], costing: 'auto', costing_options: { auto: { use_tolls: o.sansPeage ? 0 : 0.5 } }, units: 'kilometers' };
  return aTour(async () => {
    const delai = AbortSignal.timeout(20_000), rep = await fetch(`${SERVEUR}/sources_to_targets?json=${encodeURIComponent(JSON.stringify(demande))}`, { signal: ensemble(signal, delai) });
    if (!rep.ok) return null;
    const g = ((await rep.json()) as { sources_to_targets: { distance: number | null; time: number | null }[][] }).sources_to_targets, n = lieux.length, direct = g[0][n];
    if (direct.time === null || direct.distance === null) return null;
    return lieux.map((_, i) => { const x = g[0][i], y = g[i + 1][n]; return x.time === null || y.time === null ? null : { m: (x.distance! + y.distance! - direct.distance!) * 1000, s: x.time + y.time - direct.time! }; });
  }, signal);
}
