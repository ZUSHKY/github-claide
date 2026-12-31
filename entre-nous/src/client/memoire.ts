/** Mémoire de l'appareil. Tout fonctionne aussi quand le navigateur refuse le stockage (navigation privée). */
const secours = new Map<string, string>();
function lire<T>(k: string): T | null {
  let v: string | null | undefined;
  try { v = localStorage.getItem(k); } catch { /* stockage indisponible */ }
  v ??= secours.get(k);
  try { return v ? (JSON.parse(v) as T) : null; } catch { return null; }
}
function ecrire(k: string, v: unknown): void {
  const s = JSON.stringify(v); secours.set(k, s);
  try { localStorage.setItem(k, s); } catch { /* idem */ }
}
function oublier(k: string): void { secours.delete(k); try { localStorage.removeItem(k); } catch { /* idem */ } }

export interface Profil { nom: string; avatar: number }
export const profil = { lire: () => lire<Profil>('ren:profil'), ecrire: (p: Profil) => ecrire('ren:profil', p) };
/** La place dans un salon : ce jeton privé permet de retrouver son avatar et son vote après une coupure. */
export const place = {
  lire: (code: string) => { const p = lire<{ jeton: string; le: number }>(`ren:place:${code}`); return p && Date.now() - p.le < 12 * 3600_000 ? p.jeton : null; },
  ecrire: (code: string, jeton: string) => { ecrire(`ren:place:${code}`, { jeton, le: Date.now() }); ecrire('ren:derniere', { code, le: Date.now() }); },
  oublier: (code: string) => { oublier(`ren:place:${code}`); if (lire<{ code: string }>('ren:derniere')?.code === code) oublier('ren:derniere'); },
  derniere: () => { const d = lire<{ code: string; le: number }>('ren:derniere'); return d && Date.now() - d.le < 4 * 3600_000 ? d.code : null; },
};
export const muet = { lire: () => lire<boolean>('ren:muet') === true, ecrire: (m: boolean) => ecrire('ren:muet', m) };
/** Musique de fond sur cet appareil : oui, non, ou rien tant que la personne n'a pas choisi. */
export const musique = { lire: () => lire<boolean>('ren:musique'), ecrire: (m: boolean) => ecrire('ren:musique', m) };
export const nouveauJeton = () => [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join('');
