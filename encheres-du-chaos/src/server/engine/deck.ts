import { type CategoryId, type Difficulty } from '../../shared/config.ts';
import { needsVoice, validationOf, type Challenge } from '../../shared/challenge.ts';
import { CHALLENGES } from '../../shared/challenges/index.ts';
import type { Settings } from '../../shared/protocol.ts';
import { pick, type Rng } from './rng.ts';

export const kindKey = (c: Challenge): string => ('game' in c.body ? c.body.game : c.body.kind);

interface Ask {
  settings: Settings; customs: Challenge[]; used: string[]; seen: string[];
  recentCategories: string[]; recentKinds: string[];
  players: number; round: number; totalRounds: number; rng: Rng;
  difficulty?: Difficulty; noMystery?: boolean; exclude?: (c: Challenge) => boolean;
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
  // À deux, l'unique votant est aussi le rival : on privilégie les défis jugés par le serveur.
  if (a.players <= 2 && a.rng() < 0.7) narrow((c) => validationOf(c.body) === 'auto');
  narrow((c) => !a.recentCategories.slice(-3).includes(c.category));
  narrow((c) => ['oral', 'quiz'].includes(kindKey(c)) || !a.recentKinds.slice(-5).includes(kindKey(c)));

  const categories = [...new Set(pool.map((c) => c.category))] as CategoryId[];
  const cat = pick(a.rng, categories);
  const inCat = pool.filter((c) => c.category === cat);
  const p = a.round / a.totalRounds;
  const weights = p < 0.34 ? [5, 3, 1] : p < 0.7 ? [3, 5, 2] : [1, 4, 5];
  const total = inCat.reduce((s, c) => s + weights[c.difficulty - 1]!, 0);
  let r = a.rng() * total;
  for (const c of inCat) { r -= weights[c.difficulty - 1]!; if (r <= 0) return c; }
  return inCat.at(-1)!;
}
