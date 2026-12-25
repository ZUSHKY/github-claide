import { DIFFICULTY, GAME_LEVELS, type CategoryId, type Difficulty } from '../config.ts';
import type { Challenge, ChallengeBody, QuizQuestion } from '../challenge.ts';

interface Extra { seconds?: number; reward?: number; minBid?: number; minPlayers?: number }

function defaultSeconds(body: ChallengeBody): number {
  switch (body.kind) {
    case 'quiz': return body.questions.length === 1 ? 20 : body.questions.length * 13;
    case 'text': return 35;
    case 'estimate': return 30;
    case 'order': return 40;
    case 'game': case 'duelGame': return GAME_LEVELS[body.game][body.level].seconds;
    case 'drawGuess': return 75;
    case 'drawFree': return 60;
    case 'consensus': return 30;
    default: return 60;
  }
}

/** Espaces insécables à la française, pour qu'un « ? » ou un « : » ne parte jamais seul à la ligne. */
const typo = (s: string) => s.replace(/ ([:;!?»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
function typoDeep<T>(v: T): T {
  if (typeof v === 'string') return typo(v) as T;
  if (Array.isArray(v)) return v.map(typoDeep) as T;
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typoDeep(x)])) as T;
  return v;
}

function defaultMinPlayers(body: ChallengeBody): number {
  return body.kind === 'consensus' || body.kind === 'duelOral' || body.kind === 'drawGuess' ? 3 : 2;
}

/** Fabrique un défi : récompense, mise minimale et durée viennent de la difficulté sauf précision contraire. */
export function defi(
  id: string, category: CategoryId, difficulty: Difficulty, title: string, brief: string, body: ChallengeBody, extra: Extra = {},
): Challenge {
  return {
    id, category, difficulty, title: typo(title), brief: typo(brief), body: typoDeep(body),
    seconds: extra.seconds ?? defaultSeconds(body),
    reward: extra.reward ?? DIFFICULTY[difficulty].reward,
    minBid: extra.minBid ?? DIFFICULTY[difficulty].minBid,
    minPlayers: extra.minPlayers ?? defaultMinPlayers(body),
  };
}

/** Question à choix multiples : la première réponse est la bonne, le serveur mélange. */
export const qcm = (q: string, good: string, ...bad: string[]): QuizQuestion => ({ q, good, bad });
export const quiz = (need: number, ...questions: QuizQuestion[]): ChallengeBody => ({ kind: 'quiz', need, questions });
export const oral = (instructions: string): ChallengeBody => ({ kind: 'oral', instructions });
