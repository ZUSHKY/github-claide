/** Recherche d'adresses et de lieux : Géoplateforme de l'IGN (France). */
import { distance, type Point } from './geo.ts';
import type { Lieu } from './itineraire.ts';

interface Trait { geometry: { coordinates: [number, number] }; properties: Record<string, unknown> }
const un = (v: unknown): string => (Array.isArray(v) ? String(v[0] ?? '') : v == null ? '' : String(v));

type Trouve = Lieu & { sorte: 'ville' | 'village' | 'lieu' };
export function lireLieu(t: Trait): Trouve | null {
  const p = t.properties, [lon, lat] = t.geometry.coordinates;
  const nom = un(p.toponym) || un(p.name) || un(p.label), ville = un(p.city).replace(/ \d+er? Arrondissement$/, ''), cp = un(p.postcode);
  if (!nom || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const genres = Array.isArray(p.category) ? p.category.map(String) : [], commune = p.type === 'municipality' || genres.includes('commune');
  const genre = genres[0] && !commune ? genres[0].charAt(0).toUpperCase() + genres[0].slice(1) : '';
  const lieu = ville && ville !== nom ? `${cp} ${ville}`.trim() : [cp, un(p.context).split(', ').slice(1).join(', ')].filter(Boolean).join(', ');
  return { nom, detail: [genre, lieu].filter(Boolean).join(', '), lat, lon, sorte: commune ? 'ville' : genres.includes('lieu-dit habité') ? 'village' : 'lieu' };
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
