const nb = (d: number) => new Intl.NumberFormat('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const n0 = nb(0), n1 = nb(1), n2 = nb(2), n3 = nb(3);
export const euros = (v: number) => `${n2.format(v)} €`;
export const prixLitre = (v: number) => `${n3.format(v)} €`;
/** Distance affichée, arrondie comme on la lirait sur un panneau. */
export function km(m: number): string {
  if (m < 950) return `${n0.format(m < 100 ? Math.round(m / 10) * 10 : Math.round(m / 50) * 50)} m`;
  return `${(m < 9950 ? n1 : n0).format(m / 1000)} km`;
}
export function duree(s: number): string {
  const min = Math.max(1, Math.round(s / 60)), h = Math.floor(min / 60);
  return h ? `${h} h ${String(min % 60).padStart(2, '0')}` : `${min} min`;
}
export const heure = (t: number) => new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(t);
export function ilYA(ms: number): string {
  const min = Math.round(ms / 60_000);
  if (min < 1) return 'à l’instant';
  if (min < 60) return `il y a ${min}\u00a0min`;
  const h = Math.round(min / 60);
  return h < 48 ? `il y a ${h}\u00a0h` : `il y a ${Math.round(h / 24)}\u00a0j`;
}
/** Distance dite à voix haute. */
export function kmDits(m: number): string {
  if (m < 950) { const a = m < 100 ? Math.max(20, Math.round(m / 10) * 10) : Math.round(m / 50) * 50; return `${a} mètres`; }
  const k = Math.round(m / 100) / 10;
  if (k > 1.9) { const e = Math.round(k); return `${e} kilomètres`; }
  return k <= 1 ? '1 kilomètre' : `${String(k).replace('.', ' virgule ')} kilomètre`;
}
