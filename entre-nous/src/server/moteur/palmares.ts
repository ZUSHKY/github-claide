/** Remise de prix de fin de soirée, à partir des seuls totaux agrégés. */
import type { Palmares, Prix } from '../../shared/protocol.ts';
import { classer } from '../../shared/classement.ts';
import { FUITE } from '../../shared/config.ts';
import { nVoix, pluriel } from '../../shared/texte.ts';
import type { Stats } from './etat.ts';

const PRIX: [categorie: string, titre: string][] = [
  ['Bourré, mais responsable de ses actes', 'Le pilier de comptoir'],
  ['Tout le monde a un prix', 'Le vendu de l’année'],
  ['Les petits secrets inavouables', 'Le coffre-fort du groupe'],
  ['Les vrais potes… ou presque', 'Le Judas de service'],
  ['Les red flags ambulants', 'Le red flag d’or'],
  ['Les vérités qui peuvent piquer', 'La vérité qui pique'],
  ['Après minuit, on assume', 'L’oiseau de nuit'],
  ['Les performances et les dossiers', 'Le dossier national'],
  [FUITE.nom, 'La star des fuites'],
  ['Là, on commence à jouer dangereusement', 'Le danger public'],
  ['Le dernier round — Bonne année quand même', 'Le problème du groupe'],
];

export const statsVides = (): Stats => ({ voix: {}, parCategorie: {}, couronnes: {}, unanimites: {}, sniper: {}, miroir: {}, questions: 0 });
export const ajoute = (r: Record<string, number>, id: string, n = 1) => { r[id] = (r[id] ?? 0) + n; };

export function remise(s: Stats, joueurs: Set<string>): Palmares {
  const reste = (r: Record<string, number>) => Object.entries(r).filter(([id]) => joueurs.has(id));
  const meilleur = (r: Record<string, number>) => classer(reste(r))[0];
  const prix: Prix[] = [];
  const donne = (cle: string, titre: string, motif: string, r: Record<string, number>, valeur: (n: number) => string) => {
    const m = meilleur(r);
    if (m) prix.push({ cle, titre, motif, ids: m.ids, valeur: valeur(m.voix) });
  };
  PRIX.forEach(([cat, titre], i) => donne(`cat${i}`, titre, cat, s.parCategorie[cat] ?? {}, (n) => `${nVoix(n)} dans la catégorie`));
  donne('unanime', 'La cible facile', 'Tout le groupe a voté pareil', s.unanimites, (n) => pluriel(n, 'unanimité'));
  donne('sniper', 'L’œil du sniper', 'A deviné le verdict avant tout le monde', s.sniper, (n) => pluriel(n, 'tir réussi', 'tirs réussis'));
  donne('miroir', 'La lucidité incarnée', 'Connaît sa réputation au vote près', s.miroir, (n) => pluriel(n, 'prédiction exacte', 'prédictions exactes'));
  const classement = classer(reste(s.voix));
  return { classement, prix, questions: s.questions, voix: classement.reduce((t, p) => t + p.voix * p.ids.length, 0), couronnes: Object.fromEntries(reste(s.couronnes)) };
}
