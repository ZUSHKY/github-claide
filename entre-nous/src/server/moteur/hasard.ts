/** Le hasard du jeu : fourni par le serveur, remplaçable par une suite connue dans les tests. */
export type Hasard = () => number;
export const hasardCrypto: Hasard = () => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;
export const entier = (h: Hasard, n: number) => Math.floor(h() * n);
export function melange<T>(h: Hasard, l: readonly T[]): T[] {
  const r = [...l];
  for (let i = r.length - 1; i > 0; i--) { const j = entier(h, i + 1); [r[i], r[j]] = [r[j]!, r[i]!]; }
  return r;
}
export function graine(s: number): Hasard {
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
}
