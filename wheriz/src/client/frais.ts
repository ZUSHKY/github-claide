/** Partage des frais et compteur d'économies : les calculs. */
import type { Station, Resultat, Vehicule } from './carburant.ts';
import type { Route } from './itineraire.ts';

export interface Frais { peage: number; carburant: number; autres: number; personnes: number; retour: boolean }
export const totalFrais = (f: Frais) => Math.round((f.peage + f.carburant) * (f.retour ? 2 : 1) * 100 + f.autres * 100) / 100;
/** Part de chacun, arrondie au centime inférieur : on ne demande jamais plus que le coût réel. */
export const partFrais = (f: Frais) => Math.floor(Math.round(totalFrais(f) * 100) / Math.max(1, f.personnes)) / 100;

/** Mètres à péage déjà parcourus sur une route, jusqu'à la distance s. */
export const peageJusqua = (r: Route, s: number) => r.manoeuvres.reduce((t, m) => t + (m.peage ? Math.max(0, Math.min(m.s + m.longueur, s) - m.s) : 0), 0);

/** Un plein conseillé par WHERIZ, en attente de confirmation. */
export interface PleinPrevu { ville: string; prix: number; /** Prix au litre auquel on compare. */ base: number; quoi: 'autoroute' | 'moyenne'; /** Carburant brûlé par le détour, en euros. */ detour: number; litres: number; t: number }
export interface Economie { t: number; type: 'plein' | 'peage'; lieu: string; euros: number }

export const gainPlein = (p: PleinPrevu, litres = p.litres) => Math.round(((p.base - p.prix) * litres - p.detour) * 100) / 100;
/** Compare une station au prix moyen de l'autoroute s'il y en a une, sinon à la moyenne du coin. Rien si le gain est négligeable. */
export function prevoirPlein(s: Station, r: Resultat, v: Vehicule, t: number): PleinPrevu | null {
  const commun = { ville: s.ville, prix: s.prix, detour: Math.max(0, s.cout - s.prix * v.litres), litres: v.litres, t };
  if (r.autoroute !== null && !s.autoroute) { const p: PleinPrevu = { ...commun, base: r.autoroute, quoi: 'autoroute' }; if (gainPlein(p) > 1) return p; }
  const p: PleinPrevu = { ...commun, base: r.moyenne, quoi: 'moyenne' };
  return gainPlein(p) > 0.5 ? p : null;
}
const somme = (l: Economie[]) => Math.round(l.reduce((t, e) => t + e.euros * 100, 0)) / 100;
export const totalEconomies = (l: Economie[], annee?: number) => somme(annee === undefined ? l : l.filter((e) => new Date(e.t).getFullYear() === annee));
