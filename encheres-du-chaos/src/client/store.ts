/** Mémoire de l'appareil. Tout fonctionne aussi quand le navigateur refuse le stockage (navigation privée). */
import type { AvatarId } from '../shared/config.ts';
import type { Role } from '../shared/protocol.ts';

const memory = new Map<string, string>();
function read<T>(k: string): T | null {
  try { const v = localStorage.getItem(k) ?? memory.get(k); return v ? (JSON.parse(v) as T) : null; } catch { const v = memory.get(k); return v ? (JSON.parse(v) as T) : null; }
}
function write(k: string, v: unknown): void {
  const s = JSON.stringify(v); memory.set(k, s);
  try { localStorage.setItem(k, s); } catch { /* stockage indisponible */ }
}
function drop(k: string): void { memory.delete(k); try { localStorage.removeItem(k); } catch { /* idem */ } }

export interface Profil { name: string; avatar: AvatarId; photo?: string | null }
export const profil = { get: () => read<Profil>('edc:profil'), set: (p: Profil) => write('edc:profil', p) };

/** La place dans une salle : c'est ce jeton qui permet de retrouver son score après une coupure. */
export interface Place { token: string; role: Role; at: number }
export const place = {
  get: (code: string) => read<Place>(`edc:place:${code}`),
  set: (code: string, p: Place) => { write(`edc:place:${code}`, p); write('edc:derniere', { code, at: p.at }); },
  drop: (code: string) => { drop(`edc:place:${code}`); drop('edc:derniere'); },
  last: () => { const l = read<{ code: string; at: number }>('edc:derniere'); return l && Date.now() - l.at < 6 * 3600_000 ? l.code : null; },
};
/** Version des règles déjà lues sur cet appareil. À augmenter quand elles changent vraiment : tout le monde les reverra une fois. */
const REGLES = 1;
export const reglesLues = { get: () => read<number>('edc:regles') === REGLES, set: () => write('edc:regles', REGLES) };

export interface PrefSon { volume: number; muet: boolean; musique: boolean | null }
export const prefSon = { get: () => read<PrefSon>('edc:son') ?? { volume: 0.7, muet: false, musique: null }, set: (p: PrefSon) => write('edc:son', p) };

export interface Maison { title: string; text: string; category: string; difficulty: number; seconds: number }
export const maison = { get: () => read<Maison[]>('edc:maison') ?? [], set: (l: Maison[]) => write('edc:maison', l.slice(-40)) };

export function newToken(): string {
  return [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join('');
}
