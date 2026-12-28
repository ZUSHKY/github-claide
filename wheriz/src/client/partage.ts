/** Partager un trajet : tout tient dans le lien, rien n'est enregistré sur un serveur. */
import type { Lieu } from './itineraire.ts';
export interface Trajet { dest: Lieu; arrets: Lieu[]; depart: Lieu | null; sansPeage: boolean }
type Court = [number, number, string];
const court = (l: Lieu): Court => [+l.lat.toFixed(5), +l.lon.toFixed(5), l.nom.slice(0, 60)];
function long(c: unknown): Lieu | null {
  if (!Array.isArray(c)) return null;
  const [lat, lon, nom] = c as Court;
  if (typeof lat !== 'number' || typeof lon !== 'number' || !(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180)) return null;
  // eslint-disable-next-line no-control-regex
  return { lat, lon, nom: (typeof nom === 'string' ? nom.replace(/[\u0000-\u001f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, 60) : '') || 'Point sur la carte' };
}
export function ecrireLien(t: Trajet): string {
  const o = [t.sansPeage ? 1 : 0, court(t.dest), t.arrets.map(court), t.depart ? court(t.depart) : 0], b = new TextEncoder().encode(JSON.stringify(o));
  return `#t=${btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
}
export function lireTrajet(hash: string): Trajet | null {
  const m = hash.match(/^#t=([\w-]{8,2000})$/);
  if (!m) return null;
  try {
    const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))) as unknown[];
    const dest = long(o[1]);
    if (!dest || !Array.isArray(o[2])) return null;
    return { dest, arrets: o[2].slice(0, 3).map(long).filter((x): x is Lieu => !!x), depart: long(o[3]), sansPeage: o[0] === 1 };
  } catch { return null; }
}
/** Ouvre le menu de partage du téléphone, ou copie le texte. Rend « copie » si le menu n'existe pas. */
export async function partager(titre: string, texte: string, url: string): Promise<'partage' | 'copie' | 'rien'> {
  try { if (navigator.share) { await navigator.share({ title: titre, text: texte, url }); return 'partage'; } await navigator.clipboard.writeText(`${texte}\n${url}`); return 'copie'; } catch { return 'rien'; }
}
