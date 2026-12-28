/**
 * Règles de tirage, séparées des textes (questions.json).
 *  - cinq manches égales, sans remise ; seules les cartes choisies sortent de la pioche ;
 *  - les catégories alternent dès que c'est possible ;
 *  - 41 et 42 forment un duo : la 42 n'est jamais proposée seule ;
 *  - 89 n'est jouable que dans les trois dernières questions, 100 est toujours la toute dernière.
 */
import QUESTIONS from '../questions.json';
import type { Format } from '../../shared/config.ts';
import { melange, type Hasard } from './hasard.ts';

export interface Question { id: number; categorie: string; texte: string }
export const questions = QUESTIONS as Question[];
const parId = new Map(questions.map((q) => [q.id, q]));
export const question = (id: number) => parId.get(id)!;

const suite = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
export const LOTS: readonly (readonly number[])[] = [
  [...suite(31, 40), ...suite(71, 80)],
  [...suite(1, 10), ...suite(41, 50)],
  [...suite(21, 30), ...suite(51, 60)],
  [...suite(11, 20), ...suite(61, 70)],
  suite(81, 100),
];
export const DUO = [41, 42] as const, TARDIVE = 89, DERNIERE = 100;

/** Intensité de 1 à 5, affichée au dos des cartes. Une ligne par dizaine d'identifiants. */
const INTENSITES = ['4344422542', '4544355334', '5334224344', '2232222321', '4532222113', '3354332323', '4334353543', '1232333322', '4555545445', '4332223331'].join('');
export const intensite = (id: number) => Number(INTENSITES[id - 1]);

export interface Pioche {
  parManche: number;
  manche: number;
  /** Questions déjà jouées ou passées dans la manche en cours. */
  faites: number;
  restantes: number[][];
  derniereCategorie: string | null;
}
export const nouvellePioche = (format: Format): Pioche => ({ parManche: format / 5, manche: 0, faites: 0, restantes: LOTS.map((l) => [...l]), derniereCategorie: null });
export const placesRestantes = (p: Pioche) => p.parManche - p.faites;

/** Toutes les cartes que l'on a le droit de jouer maintenant. Jamais vide tant qu'il reste une place. */
export function legales(p: Pioche): number[] {
  const places = placesRestantes(p);
  if (places <= 0) return [];
  const possibles = p.restantes[p.manche]!.filter((id) => {
    if (id === DUO[1]) return false;
    if (id === DUO[0]) return places >= 2;
    if (id === TARDIVE) return places <= 3;
    if (id === DERNIERE) return places === 1;
    return true;
  });
  if (possibles.includes(DERNIERE)) return [DERNIERE];
  const autres = possibles.filter((id) => question(id).categorie !== p.derniereCategorie);
  return autres.length ? autres : possibles;
}

/** Jusqu'à trois cartes à proposer. Celles que le groupe n'a pas encore vues (parties précédentes) passent devant. */
export function proposer(p: Pioche, h: Hasard, dejaVues: readonly number[] = []): number[] {
  const l = melange(h, legales(p)), vues = new Set(dejaVues);
  return [...l.filter((id) => !vues.has(id)), ...l.filter((id) => vues.has(id))].slice(0, 3);
}

/** Sort une carte de la pioche et occupe sa place. La 41 emporte la 42, dont la place est prise par `prendreSuite`. */
export function prendre(p: Pioche, id: number): void {
  if (!legales(p).includes(id)) throw new Error('Carte interdite');
  const lot = p.restantes[p.manche]!;
  p.restantes[p.manche] = lot.filter((x) => x !== id && !(id === DUO[0] && x === DUO[1]));
  p.derniereCategorie = question(id).categorie;
  p.faites++;
}
export const prendreSuite = (p: Pioche) => { p.faites++; };
