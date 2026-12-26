import { type CategoryId, type Difficulty } from '../../shared/config.ts';
import { needsVoice, validationOf, type Challenge } from '../../shared/challenge.ts';
import { CHALLENGES } from '../../shared/challenges/index.ts';
import type { Settings } from '../../shared/protocol.ts';
import { miTemps } from '../../shared/audace.ts';
import { pick, type Rng } from './rng.ts';

export const kindKey = (c: Challenge): string => ('game' in c.body ? c.body.game : c.body.kind);

interface Ask {
  settings: Settings; customs: Challenge[]; used: string[]; seen: string[];
  recentCategories: string[]; recentKinds: string[];
  players: number; round: number; totalRounds: number; rng: Rng;
  difficulty?: Difficulty; noMystery?: boolean; exclude?: (c: Challenge) => boolean;
}

/** Chances de chaque difficulté (Facile, Corsé, Chaos). Rien de « Chaos » avant la moitié, plus rien de « Facile » après. */
export function poids(round: number, total: number): [number, number, number] {
  const mi = miTemps(total);
  if (round <= mi) return round / mi <= 0.5 ? [6, 3, 0] : [3, 5, 0];
  const q = (round - mi) / (total - mi);
  return q <= 0.34 ? [0, 5, 2] : q <= 0.7 ? [0, 4, 4] : [0, 1, 5];
}

/** Tire un défi : jamais deux fois le même dans une partie, varié en catégories, de plus en plus corsé. */
export function drawChallenge(a: Ask): Challenge {
  const playable = (c: Challenge) =>
    c.minPlayers <= a.players && !(a.settings.voice === 'muet' && needsVoice(c.body))
    && !(a.noMystery && c.category === 'mystere') && !(a.exclude?.(c))
    && (a.difficulty === undefined || c.difficulty === a.difficulty);
  const fresh = (c: Challenge) => !a.used.includes(c.id);

  const customs = a.customs.filter((c) => playable(c) && fresh(c));
  const left = a.totalRounds - a.round + 1;
  if (customs.length && a.rng() < Math.max(0.3, customs.length / left)) return pick(a.rng, customs);

  const inCategory = (c: Challenge) => a.settings.categories.includes(c.category);
  const all = CHALLENGES.filter(playable);
  let pool = all.filter((c) => inCategory(c) && fresh(c));
  const unseen = pool.filter((c) => !a.seen.includes(c.id));
  if (unseen.length) pool = unseen;
  // Catégories épuisées : on élargit plutôt que de reposer le même défi.
  if (!pool.length) pool = all.filter(fresh);
  if (!pool.length) pool = CHALLENGES.filter((c) => fresh(c) && c.minPlayers <= a.players && !needsVoice(c.body));
  if (!pool.length) pool = all.length ? all : CHALLENGES;

  const narrow = (f: (c: Challenge) => boolean) => { const n = pool.filter(f); if (n.length) pool = n; };
  const weights = poids(a.round, a.totalRounds), poidsDe = (c: Challenge) => weights[c.difficulty - 1]!;
  narrow((c) => poidsDe(c) > 0);
  // À deux, l'unique votant est aussi le rival : on privilégie les défis jugés par le serveur.
  if (a.players <= 2 && a.rng() < 0.7) narrow((c) => validationOf(c.body) === 'auto');
  narrow((c) => !a.recentCategories.slice(-3).includes(c.category));
  narrow((c) => ['oral', 'quiz'].includes(kindKey(c)) || !a.recentKinds.slice(-5).includes(kindKey(c)));

  const categories = [...new Set(pool.map((c) => c.category))] as CategoryId[];
  const cat = pick(a.rng, categories);
  const inCat = pool.filter((c) => c.category === cat);
  const total = inCat.reduce((s, c) => s + poidsDe(c), 0);
  // Difficulté imposée, ou réserve épuisée : au hasard parmi ce qui reste.
  if (!total) return pick(a.rng, inCat);
  let r = a.rng() * total;
  for (const c of inCat) { r -= poidsDe(c); if (poidsDe(c) && r <= 0) return c; }
  return inCat.at(-1)!;
}
