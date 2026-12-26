/**
 * Mini-jeux. Le serveur fabrique le contenu, juge chaque action et compte les points ;
 * le téléphone n'envoie que des gestes, jamais un score.
 * Chaque session est un objet JSON simple, donc sauvegardable telle quelle.
 */
import { GAME_LEVELS, type Difficulty, type GameId, type LevelledGame } from '../../shared/config.ts';
import type { ChallengeBody, QuizQuestion } from '../../shared/challenge.ts';
import type { GameInput, SessionData, SessionView } from '../../shared/protocol.ts';
import { cleanText, coins, matches } from '../../shared/text.ts';
import { int, pick, shuffle, type Rng } from './rng.ts';

interface Q { q: string; choices: string[]; correct: number; out?: number[] }
type Data =
  | { game: 'quiz'; qs: Q[]; idx: number; last: { idx: number; picked: number } | null }
  | { game: 'text'; question: string; answers: string[]; wrong: string[]; ok: boolean }
  | { game: 'estimate'; question: string; unit: string; answer: number; tol: number; given: number | null }
  | { game: 'order'; question: string; items: string[]; right: number[]; given: number[] | null }
  | { game: 'targets'; list: { id: number; x: number; y: number; at: number; ttl: number; bad: boolean }[]; hits: number[] }
  | { game: 'reflex'; round: number; rounds: number; goAt: number; results: number[] }
  | { game: 'sequence'; level: number; seq: number[]; input: number; lives: number; show: number; best: number }
  | { game: 'calc'; n: number; text: string; answer: number; lastOk: boolean | null; level: Difficulty }
  | { game: 'taps'; count: number }
  | { game: 'pairs'; cols: number; deck: number[]; found: number[]; open: number[]; moves: number };

export interface Session {
  game: GameId; startsAt: number; endsAt: number; score: number; goal: number;
  done: boolean; finishedAt: number | null; data: Data;
}

export const TEXT_TRIES = 3;
const REFLEX_PENALTY = 1000;
const REFLEX_MIN = 90;
const MAX_TAPS_PER_SECOND = 22;

/** Contenu commun à tous les joueurs d'un duel ou d'un battle : même questions, mêmes cibles. */
export type GameSpec =
  | { game: 'quiz'; questions: QuizQuestion[]; need: number }
  | Extract<ChallengeBody, { kind: 'text' | 'estimate' | 'order' }>
  | { game: LevelledGame; level: Difficulty };

export function specOf(body: ChallengeBody): GameSpec | null {
  switch (body.kind) {
    case 'quiz': return { game: 'quiz', questions: body.questions, need: body.need };
    case 'text': case 'estimate': case 'order': return body;
    case 'game': case 'duelGame': return { game: body.game, level: body.level };
    default: return null;
  }
}

const base = (game: GameId, goal: number, startsAt: number, ms: number, data: Data): Session =>
  ({ game, startsAt, endsAt: startsAt + ms, score: 0, goal, done: false, finishedAt: null, data });

export function createSession(spec: GameSpec, startsAt: number, ms: number, rng: Rng, goal?: number): Session {
  const s = freshSession(spec, startsAt, ms, rng);
  if (goal !== undefined) s.goal = goal;
  return s;
}

function freshSession(spec: GameSpec, startsAt: number, ms: number, rng: Rng): Session {
  if ('kind' in spec) {
    if (spec.kind === 'text') return base('text', 1, startsAt, ms, { game: 'text', question: spec.question, answers: spec.answers, wrong: [], ok: false });
    if (spec.kind === 'estimate') return base('estimate', 1, startsAt, ms, { game: 'estimate', question: spec.question, unit: spec.unit, answer: spec.answer, tol: spec.tolerance, given: null });
    let order = shuffle(rng, spec.items.map((_, i) => i));
    if (order.every((v, i) => v === i)) order = order.reverse();
    // `right[k]` = position affichée de l'élément qui doit être k-ième.
    return base('order', 1, startsAt, ms, {
      game: 'order', question: spec.question, items: order.map((i) => spec.items[i]!), right: spec.items.map((_, k) => order.indexOf(k)), given: null });
  }
  if (spec.game === 'quiz') {
    const qs = shuffle(rng, spec.questions).map((x): Q => {
      const choices = shuffle(rng, [x.good, ...x.bad]);
      return { q: x.q, choices, correct: choices.indexOf(x.good) };
    });
    return base('quiz', spec.need, startsAt, ms, { game: 'quiz', qs, idx: 0, last: null });
  }
  const { game, level } = spec;
  switch (game) {
    case 'targets': {
      const L = GAME_LEVELS.targets[level];
      const list: Extract<Data, { game: 'targets' }>['list'] = [];
      // Vingt secondes de rab : la carte Temps bonus peut prolonger la partie.
      let pieges = 0;
      for (let at = 300, id = 0; at < ms + 20_000; at += L.everyMs * (0.85 + rng() * 0.3), id++) {
        let x = 0, y = 0;
        for (let k = 0; k < 12; k++) {
          x = 0.1 + rng() * 0.8; y = 0.1 + rng() * 0.8;
          if (list.slice(-3).every((o) => Math.hypot(o.x - x, o.y - y) > 0.26)) break;
        }
        // Jamais plus de bombes que prévu : même au cran maximal, l'objectif reste atteignable.
        const bad = id > 1 && pieges < id * L.bad && rng() < L.bad * 1.8;
        if (bad) pieges++;
        list.push({ id, x: +x.toFixed(3), y: +y.toFixed(3), at: Math.round(at), ttl: L.ttlMs, bad });
      }
      return base('targets', L.goal, startsAt, ms, { game: 'targets', list, hits: [] });
    }
    case 'reflex': {
      const L = GAME_LEVELS.reflex[level];
      return base('reflex', L.goal, startsAt, ms, { game: 'reflex', round: 0, rounds: L.rounds, goAt: startsAt + int(rng, 1500, 3800), results: [] });
    }
    case 'sequence': {
      const L = GAME_LEVELS.sequence[level];
      return base('sequence', L.goal, startsAt, ms, { game: 'sequence', level: L.start, seq: makeSeq(rng, L.start), input: 0, lives: L.lives, show: 0, best: L.start - 1 });
    }
    case 'calc': {
      const L = GAME_LEVELS.calc[level];
      return base('calc', L.goal, startsAt, ms, { game: 'calc', n: 0, ...problem(rng, level), lastOk: null, level });
    }
    case 'taps': return base('taps', GAME_LEVELS.taps[level].goal, startsAt, ms, { game: 'taps', count: 0 });
    case 'pairs': {
      const goal = GAME_LEVELS.pairs[level].goal;
      const symbols = shuffle(rng, Array.from({ length: 12 }, (_, i) => i)).slice(0, goal);
      return base('pairs', goal, startsAt, ms, { game: 'pairs', cols: 4, deck: shuffle(rng, [...symbols, ...symbols]), found: [], open: [], moves: 0 });
    }
  }
}

function makeSeq(rng: Rng, n: number): number[] {
  const s: number[] = [];
  while (s.length < n) { const c = int(rng, 0, 3); if (s.length > 1 && s.at(-1) === c && s.at(-2) === c) continue; s.push(c); }
  return s;
}

function problem(rng: Rng, level: Difficulty): { text: string; answer: number } {
  const op = level === 1 ? pick(rng, ['+', '-', '+']) : pick(rng, ['+', '-', '×', '×']);
  if (op === '×') {
    const a = int(rng, 3, level === 2 ? 9 : 12), b = int(rng, 3, level === 2 ? 9 : 15);
    return { text: `${a} × ${b}`, answer: a * b };
  }
  const max = level === 1 ? 20 : level === 2 ? 60 : 120;
  const a = int(rng, 3, max), b = int(rng, 2, max);
  if (op === '+') return { text: `${a} + ${b}`, answer: a + b };
  const [hi, lo] = a >= b ? [a, b] : [b, a];
  return { text: `${hi} − ${lo}`, answer: hi - lo };
}

const finish = (s: Session, now: number) => { s.done = true; s.finishedAt = now; };

/** Applique un geste. Renvoie vrai si la session a changé. */
export function applyInput(s: Session, input: GameInput, now: number, rng: Rng, graceMs: number): boolean {
  const d = s.data;
  if (s.done || now < s.startsAt - 60 || now > s.endsAt + graceMs || input.game !== d.game) return false;
  switch (input.game) {
    case 'quiz': {
      if (d.game !== 'quiz' || input.idx !== d.idx) return false;
      const q = d.qs[d.idx];
      if (!q || !Number.isInteger(input.choice) || input.choice < 0 || input.choice >= q.choices.length || q.out?.includes(input.choice)) return false;
      if (input.choice === q.correct) s.score++;
      d.last = { idx: d.idx, picked: input.choice };
      d.idx++;
      if (d.idx >= d.qs.length) finish(s, now);
      return true;
    }
    case 'text': {
      if (d.game !== 'text') return false;
      const text = cleanText(input.text, 60);
      if (!text) return false;
      if (matches(text, d.answers)) { d.ok = true; s.score = 1; finish(s, now); }
      else { d.wrong.push(text); if (d.wrong.length >= TEXT_TRIES) finish(s, now); }
      return true;
    }
    case 'estimate': {
      if (d.game !== 'estimate' || typeof input.value !== 'number' || !Number.isFinite(input.value)) return false;
      d.given = input.value;
      s.score = Math.abs(input.value - d.answer) <= Math.abs(d.answer) * d.tol / 100 + 1e-9 ? 1 : 0;
      finish(s, now);
      return true;
    }
    case 'order': {
      if (d.game !== 'order' || !Array.isArray(input.order) || input.order.length !== d.items.length) return false;
      if (new Set(input.order).size !== d.items.length || input.order.some((i) => !Number.isInteger(i) || i < 0 || i >= d.items.length)) return false;
      d.given = [...input.order];
      s.score = d.right.every((v, i) => v === input.order[i]) ? 1 : 0;
      finish(s, now);
      return true;
    }
    case 'targets': {
      if (d.game !== 'targets' || d.hits.includes(input.id)) return false;
      const t = d.list[input.id];
      const el = now - s.startsAt;
      if (!t || el < t.at - 80 || el > t.at + t.ttl + graceMs) return false;
      d.hits.push(t.id);
      s.score = Math.max(0, s.score + (t.bad ? -2 : 1));
      return true;
    }
    case 'reflex': {
      if (d.game !== 'reflex' || input.round !== d.round) return false;
      let ms: number;
      const elapsed = now - d.goAt;
      if (input.early) { if (elapsed > graceMs) return false; ms = REFLEX_PENALTY; }
      else {
        const claimed = Number(input.ms);
        if (!Number.isFinite(claimed) || elapsed < 0) return false;
        // Le téléphone mesure, le serveur borne : ni plus vite qu'un humain, ni beaucoup plus vite que le délai observé.
        ms = Math.round(Math.min(REFLEX_PENALTY, Math.max(REFLEX_MIN, claimed, elapsed - 900)));
        if (claimed > elapsed + 250) ms = Math.min(ms, Math.max(REFLEX_MIN, Math.round(elapsed)));
      }
      d.results.push(ms);
      const avg = Math.round(d.results.reduce((a, b) => a + b, 0) / d.results.length);
      s.score = Math.max(0, 1000 - avg);
      d.round++;
      if (d.round >= d.rounds) finish(s, now);
      else d.goAt = now + int(rng, 1900, 4200);
      return true;
    }
    case 'sequence': {
      if (d.game !== 'sequence' || input.show !== d.show || input.pos !== d.input) return false;
      if (input.color === d.seq[d.input]) {
        d.input++;
        if (d.input >= d.seq.length) {
          d.best = d.seq.length; s.score = d.best;
          if (d.best >= s.goal) { finish(s, now); return true; }
          d.level++; d.seq = makeSeq(rng, d.level); d.input = 0; d.show++;
        }
      } else {
        d.lives--;
        if (d.lives <= 0) finish(s, now);
        else { d.seq = makeSeq(rng, d.level); d.input = 0; d.show++; }
      }
      return true;
    }
    case 'calc': {
      if (d.game !== 'calc' || input.n !== d.n) return false;
      d.lastOk = Number(input.value) === d.answer;
      if (d.lastOk) s.score++;
      let next = problem(rng, d.level);
      if (next.text === d.text) next = problem(rng, d.level);
      Object.assign(d, next); d.n++;
      return true;
    }
    case 'taps': {
      if (d.game !== 'taps' || !Number.isInteger(input.count) || input.count <= 0) return false;
      const ceiling = Math.ceil(((Math.min(now, s.endsAt) - s.startsAt) / 1000) * MAX_TAPS_PER_SECOND) + 2;
      d.count = Math.min(ceiling, Math.max(d.count, input.count));
      s.score = d.count;
      return true;
    }
    case 'pairs': {
      if (d.game !== 'pairs' || !Number.isInteger(input.i) || input.i < 0 || input.i >= d.deck.length || d.found.includes(input.i)) return false;
      if (d.open.length === 2) d.open = [];
      if (d.open.includes(input.i)) return false;
      d.open.push(input.i);
      if (d.open.length === 2) {
        d.moves++;
        if (d.deck[d.open[0]!] === d.deck[d.open[1]!]) { d.found.push(...d.open); d.open = []; s.score++; if (s.score >= s.goal) finish(s, now); }
      }
      return true;
    }
  }
}

export function isSuccess(s: Session): boolean {
  if (s.data.game === 'reflex') return s.data.round >= s.data.rounds && 1000 - s.score <= s.goal;
  return s.score >= s.goal;
}
/** Carte Moitié-moitié : raye deux mauvaises réponses de la question en cours. */
export function halve(s: Session, rng: Rng): boolean {
  const d = s.data, q = d.game === 'quiz' && !s.done ? d.qs[d.idx] : undefined;
  if (!q || q.out || q.choices.length < 4) return false;
  q.out = shuffle(rng, q.choices.map((_, i) => i).filter((i) => i !== q.correct)).slice(0, 2);
  return true;
}

/** Fin du temps : les essais de réflexe jamais joués comptent comme ratés. */
export function finalize(s: Session): void {
  const d = s.data;
  if (d.game !== 'reflex' || s.done) return;
  while (d.results.length < d.rounds) d.results.push(REFLEX_PENALTY);
  d.round = d.rounds;
  s.score = Math.max(0, 1000 - Math.round(d.results.reduce((a, b) => a + b, 0) / d.results.length));
}

export function scoreLabel(s: Session): string {
  const d = s.data;
  switch (d.game) {
    case 'reflex': return d.results.length ? `${1000 - s.score} ms` : '— ms';
    case 'taps': return `${s.score} taps`;
    case 'sequence': return s.score ? `niveau ${s.score}` : 'niveau 0';
    case 'pairs': return `${s.score}/${s.goal} paires`;
    case 'quiz': return `${s.score}/${d.qs.length}`;
    case 'text': case 'estimate': case 'order': return s.done ? (s.score ? 'trouvé' : 'raté') : '…';
    default: return `${s.score} pts`;
  }
}

/** Compare deux joueurs : meilleur score, puis le plus rapide. Négatif si `a` est devant. */
export function compare(a: Session, b: Session): number {
  if (a.score !== b.score) return b.score - a.score;
  if (a.data.game === 'taps' || a.data.game === 'targets' || a.data.game === 'calc') return 0;
  return (a.finishedAt ?? Infinity) === (b.finishedAt ?? Infinity) ? 0 : (a.finishedAt ?? Infinity) - (b.finishedAt ?? Infinity);
}

/** La bonne réponse, révélée seulement au moment du résultat. */
export function answerOf(s: Session): string | null {
  const d = s.data;
  switch (d.game) {
    case 'text': return d.answers[0]!;
    case 'estimate': return `${d.unit ? coins(d.answer) + ' ' + d.unit : d.answer}${d.given !== null ? ` (réponse donnée : ${d.unit ? coins(d.given) : d.given})` : ''}`;
    case 'order': return d.right.map((i) => d.items[i]).join(' → ');
    case 'quiz': return d.qs.length === 1 ? d.qs[0]!.choices[d.qs[0]!.correct]! : null;
    default: return null;
  }
}

export function viewOf(s: Session): SessionView {
  return { game: s.game, startsAt: s.startsAt, endsAt: s.endsAt, score: s.score, goal: s.goal, done: s.done, success: isSuccess(s), data: dataView(s) };
}
function dataView(s: Session): SessionData {
  const d = s.data;
  switch (d.game) {
    case 'quiz': {
      const q = d.qs[Math.min(d.idx, d.qs.length - 1)]!;
      const l = d.last && d.qs[d.last.idx]!;
      return { game: 'quiz', idx: d.idx, total: d.qs.length, need: s.goal, q: q.q, choices: q.choices, out: d.idx < d.qs.length ? q.out ?? [] : [],
        last: l ? { idx: d.last!.idx, q: l.q, choices: l.choices, picked: d.last!.picked, correct: l.correct } : null };
    }
    case 'text': return { game: 'text', question: d.question, tries: d.wrong.length, maxTries: TEXT_TRIES, wrong: d.wrong };
    case 'estimate': return { game: 'estimate', question: d.question, unit: d.unit, given: d.given };
    case 'order': return { game: 'order', question: d.question, items: d.items, given: d.given };
    case 'targets': return { game: 'targets', list: d.list.filter((t) => t.at < s.endsAt - s.startsAt), hits: d.hits };
    case 'reflex': return { game: 'reflex', round: d.round, rounds: d.rounds, goAt: d.goAt, results: d.results, limit: s.goal };
    case 'sequence': return { game: 'sequence', level: d.level, seq: d.seq, input: d.input, lives: d.lives, show: d.show };
    case 'calc': return { game: 'calc', n: d.n, text: d.text, lastOk: d.lastOk };
    case 'taps': return { game: 'taps', count: d.count };
    case 'pairs': return { game: 'pairs', cols: d.cols, cards: d.deck.map((v, i) => (d.found.includes(i) || d.open.includes(i) ? v : null)), found: d.found, open: d.open, moves: d.moves };
  }
}
