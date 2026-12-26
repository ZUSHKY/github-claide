/**
 * Les surenchères d'audace. Pas d'argent : chaque cran rend le défi plus dur et lui ajoute des points.
 * Serveur et client utilisent les mêmes calculs.
 */
import { GAME_LEVELS } from './config.ts';
import type { Challenge } from './challenge.ts';

export const AUDACE = {
  /** Cran maximal : l'enchère s'arrête net quand il est atteint. */
  max: 8,
  /** Surenchères par joueur et par manche. */
  essais: 3,
  /** Un essai peut monter de 1, 2 ou 3 crans d'un coup. */
  pas: [1, 2, 3] as const,
  /** Chaque cran ajoute un quart des points de base… */
  points: 0.25,
  /** … et retire un seizième du temps : moitié moins au dernier cran. */
  temps: 0.0625,
  /** Un échec coûte la moitié des points visés, sans descendre sous zéro. */
  echec: 0.5,
  /** Même sans une étoile, on peut toujours viser autant qu'au départ : personne n'est jamais hors jeu. */
  viseMin: 500,
} as const;

/** Dernière manche tranquille : ensuite, tout se corse. */
export const miTemps = (total: number): number => Math.floor(total / 2);

/**
 * Cran auquel démarrent les enchères : 0 dans la première moitié, puis 1, 2 et enfin 3.
 * Le défi est donc plus dur avant même la première surenchère, et rapporte d'autant plus.
 */
export function departAt(round: number, total: number): number {
  const mi = miTemps(total);
  return round <= mi ? 0 : Math.max(1, Math.floor((3 * (round - mi)) / (total - mi)));
}

const a5 = (n: number) => Math.round(n / 5) * 5;
export const pointsAt = (base: number, cran: number): number => a5(base * (1 + AUDACE.points * Math.max(0, cran)));
export const lossOf = (points: number): number => a5(points * AUDACE.echec);

/** On ne risque jamais plus que ses étoiles : comme un échec coûte la moitié, on vise au plus le double de son score. */
export const viseMax = (balance: number): number => Math.max(AUDACE.viseMin, balance / AUDACE.echec);

export interface Exigence { seconds: number; goal?: number; texte: string }

/** Ce qu'il faut faire à un cran donné : moins de temps le plus souvent, un objectif plus haut quand c'est plus parlant. */
export function exigence(c: Pick<Challenge, 'seconds' | 'body'>, cran: number): Exigence {
  const n = Math.max(0, cran), b = c.body;
  const temps = (mini = 0.5) => { const seconds = Math.max(5, Math.round(c.seconds * Math.max(mini, 1 - AUDACE.temps * n))); return { seconds, texte: `en ${seconds} s` }; };
  if (b.kind === 'duelGame') return { seconds: c.seconds, texte: 'en duel' };
  if (b.kind !== 'game') return temps();
  const goal = GAME_LEVELS[b.game][b.level].goal;
  switch (b.game) {
    case 'taps': { const g = Math.round(goal * (1 + 0.06 * n)); return { seconds: c.seconds, goal: g, texte: `${g} taps` }; }
    case 'targets': { const g = Math.round(goal * (1 + 0.03 * n)); return { seconds: c.seconds, goal: g, texte: `${g} cibles` }; }
    case 'reflex': { const g = a5(goal * (1 - 0.035 * n)); return { seconds: c.seconds, goal: g, texte: `sous ${g} ms` }; }
    case 'sequence': { const g = goal + Math.floor(n / 2); return { seconds: c.seconds + n * 2, goal: g, texte: `suite de ${g}` }; }
    // Moins de deux secondes par calcul ou par paire ne serait plus de l'audace.
    case 'calc': case 'pairs': return temps(0.65);
  }
}
