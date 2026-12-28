/** Ce que le téléphone retient, et lui seul. */
import type { Lieu } from './itineraire.ts';
import type { Vehicule } from './carburant.ts';
function lire<T>(k: string, d: T): T { try { const v = localStorage.getItem(`wheriz:${k}`); return v ? { v: JSON.parse(v) as T }.v : d; } catch { return d; } }
function ecrire(k: string, v: unknown) { try { if (v === null) localStorage.removeItem(`wheriz:${k}`); else localStorage.setItem(`wheriz:${k}`, JSON.stringify(v)); } catch { /* navigation privée : tant pis */ } }
const jeton = () => [...crypto.getRandomValues(new Uint8Array(16))].map((o) => o.toString(16).padStart(2, '0')).join('');
export interface Seance { code: string; jeton: string }
export const memoire = {
  recents: () => lire<Lieu[]>('recents', []),
  retenir(l: Lieu) { ecrire('recents', [l, ...memoire.recents().filter((x) => x.nom !== l.nom || x.detail !== l.detail)].slice(0, 6)); },
  oublierRecents() { ecrire('recents', null); },
  voiture: (): Vehicule | null => lire<Vehicule | null>('voiture', null),
  garderVoiture(v: Vehicule) { ecrire('voiture', v); },
  profil: () => lire<{ nom: string; couleur: number }>('profil', { nom: '', couleur: 0 }),
  garderProfil(p: { nom: string; couleur: number }) { ecrire('profil', p); },
  apparence: () => lire<'auto' | 'jour' | 'nuit'>('apparence', 'auto'), garderApparence(a: 'auto' | 'jour' | 'nuit') { ecrire('apparence', a); },
  repere: (k: 'maison' | 'travail') => lire<Lieu | null>(k, null), garderRepere(k: 'maison' | 'travail', l: Lieu | null) { ecrire(k, l); },
  accueilli: () => lire('accueilli', false), accueillir() { ecrire('accueilli', true); },
  muet: () => lire('muet', false), garderMuet(m: boolean) { ecrire('muet', m); },
  seance: () => lire<Seance | null>('convoi', null),
  garderSeance(code: string | null): string { const j = jeton(); ecrire('convoi', code ? { code, jeton: j } : null); return j; },
};
