/** Recherche d'adresses et de lieux : Géoplateforme de l'IGN (France). */
import { distance, type Point } from './geo.ts';
import type { Lieu } from './itineraire.ts';

interface Trait { geometry: { coordinates: [number, number] }; properties: Record<string, unknown> }
const un = (v: unknown): string => (Array.isArray(v) ? String(v[0] ?? '') : v == null ? '' : String(v));

type Trouve = Lieu & { sorte: 'ville' | 'village' | 'lieu' };
function genreDe(p: Record<string, unknown>, g: string[], commune: boolean): Lieu['genre'] {
  if (commune || g.includes('lieu-dit habité') || g.includes('quartier')) return 'ville';
  if (p._type === 'address' || p.type === 'street' || p.type === 'housenumber' || p.type === 'locality') return 'rue';
  return g.includes('parking') ? 'parking' : g.some((x) => /^(gare|arrêt voyageurs|station de)/.test(x)) ? 'gare' : g.includes('hôpital') ? 'hopital' : undefined;
}
export function lireLieu(t: Trait): Trouve | null {
  const p = t.properties, [lon, lat] = t.geometry.coordinates;
  const nom = un(p.toponym) || un(p.name) || un(p.label), ville = un(p.city).replace(/ \d+er? Arrondissement$/, ''), cp = un(p.postcode);
  if (!nom || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const genres = Array.isArray(p.category) ? p.category.map(String) : [], commune = p.type === 'municipality' || genres.includes('commune');
  const genre = genres[0] && !commune ? genres[0].charAt(0).toUpperCase() + genres[0].slice(1) : '';
  const lieu = ville && ville !== nom ? `${cp} ${ville}`.trim() : [cp, un(p.context).split(', ').slice(1).join(', ')].filter(Boolean).join(', ');
  return { nom, detail: [genre, lieu].filter(Boolean).join(', '), lat, lon, genre: genreDe(p, genres, commune), sorte: commune ? 'ville' : genres.includes('lieu-dit habité') ? 'village' : 'lieu' };
}
/** L'IGN renvoie souvent le même endroit plusieurs fois (adresse, commune, lieu-dit) : on garde le plus parlant. */
export function ranger(l: Trouve[], q: string): Lieu[] {
  const simple = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
  const points = (x: Trouve) => (x.sorte === 'ville' && simple(x.nom) === simple(q) ? 4 : 0) + (x.sorte === 'ville' && x.detail ? 1 : 0) - (x.sorte === 'village' ? 2 : 0);
  const out: Trouve[] = [];
  for (const x of l.map((v, i) => ({ v, i })).sort((a, b) => points(b.v) - points(a.v) || a.i - b.i).map((y) => y.v))
    if (!out.some((y) => y.nom === x.nom && (y.detail === x.detail || distance(x, y) < (y.sorte === 'ville' && x.sorte !== 'lieu' ? 15_000 : 60)))) out.push(x);
  return out.slice(0, 7).map(({ sorte: _, ...x }) => x);
}
export async function chercher(q: string, pres: Point | null, signal: AbortSignal): Promise<Lieu[]> {
  const u = new URLSearchParams({ q, limit: '12', autocomplete: '1', index: 'address,poi' });
  if (pres) { u.set('lat', pres.lat.toFixed(2)); u.set('lon', pres.lon.toFixed(2)); }
  const r = await fetch(`https://data.geopf.fr/geocodage/search?${u}`, { signal });
  if (!r.ok) throw new Error(`Recherche : ${r.status}`);
  return ranger(((await r.json()) as { features: Trait[] }).features.map(lireLieu).filter((x): x is Trouve => !!x), q);
}

const PRES = { parking: { q: 'parking', categorie: /^parking$/, nom: 'Parking' }, gare: { q: 'gare', categorie: /^gare voyageurs/, nom: 'Gare' }, hopital: { q: 'hôpital', categorie: /^hôpital$/, nom: 'Hôpital' } } as const;
export type Pres = keyof typeof PRES;
/** Les plus proches d'abord, à moins de 40 km. */
export async function presDeMoi(k: Pres, ici: Point, signal: AbortSignal): Promise<(Lieu & { metres: number })[]> {
  const x = PRES[k], r = await fetch(`https://data.geopf.fr/geocodage/search?${new URLSearchParams({ q: x.q, limit: '30', index: 'poi', lat: ici.lat.toFixed(4), lon: ici.lon.toFixed(4) })}`, { signal });
  if (!r.ok) throw new Error(`Recherche : ${r.status}`);
  return ((await r.json()) as { features: Trait[] }).features.filter((t) => Array.isArray(t.properties.category) && t.properties.category.some((c) => x.categorie.test(String(c)))).map(lireLieu).filter((l): l is Trouve => !!l)
    .map(({ sorte: _, ...l }) => ({ ...l, nom: /^(Équipement|Zone d)/.test(l.nom) ? x.nom : l.nom, metres: distance(ici, l) })).filter((l) => l.metres < 40_000).sort((a, b) => a.metres - b.metres).slice(0, 8);
}
