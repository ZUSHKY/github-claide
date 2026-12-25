/** Mise en forme et comparaison de textes, partagées entre serveur et client. */
export const coins = (n: number): string => Math.round(n).toLocaleString('fr-FR').replace(/\u202f/g, '\u00a0');

export function normalize(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim()
    .replace(/^(le|la|les|l|un|une|des|du|de la)\s+(?=\S)/, '');
}

export function distance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 3) return 9;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length]!;
}

/** Accepte les accents oubliés, les articles, et une petite faute de frappe dans les mots assez longs. */
export function matches(given: string, answers: string[]): boolean {
  const g = normalize(given);
  if (!g) return false;
  return answers.some((a) => {
    const n = normalize(a);
    if (g === n || g.replace(/ /g, '') === n.replace(/ /g, '')) return true;
    // Un chiffre faux n'est pas une faute de frappe.
    if (/\d/.test(n)) return false;
    return distance(g, n) <= (n.length >= 9 ? 2 : n.length >= 5 ? 1 : 0);
  });
}

export function cleanName(s: unknown): string {
  return String(s ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14);
}
export function cleanText(s: unknown, max: number): string {
  return String(s ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

/** Codes de salle sans caractères ambigus (ni 0/O, ni 1/I/L). */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 5;
export function makeCode(random: () => number): string {
  let s = '';
  for (let i = 0; i < CODE_LENGTH; i++) s += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)];
  return s;
}
export function normalizeCode(s: string): string {
  return s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH);
}
export const isCode = (s: string) => s.length === CODE_LENGTH && [...s].every((c) => CODE_ALPHABET.includes(c));
