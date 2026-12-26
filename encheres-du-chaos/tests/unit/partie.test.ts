import { expect, it, describe } from 'vitest';
import { Table } from './table.ts';
import { CHALLENGES } from '../../src/shared/challenges/index.ts';
import { AVATARS, CATEGORY_IDS, type FormatId } from '../../src/shared/config.ts';
import { departAt } from '../../src/shared/audace.ts';
import type { C2S, GameInput } from '../../src/shared/protocol.ts';
import { matches } from '../../src/shared/text.ts';

/** Joue des parties entières avec des joueurs aléatoires, déconnexions et messages absurdes compris. */
function play(seed: number, n: number, format: FormatId, rough: boolean, teams = 0) {
  const t = new Table(seed);
  const names = Array.from({ length: n }, (_, i) => `J${i}`);
  names.forEach((x) => t.join(x));
  t.say('J0', { t: 'settings', patch: { format, ...(teams ? { mode: 'equipes' as const, teams } : {}) } }).say('J0', { t: 'start' });
  const seen = { events: new Set<string>(), kinds: new Set<string>(), outcomes: new Set<string>(), used: [] as string[] };
  const r = t.rng;
  for (let i = 0; i < 60_000 && t.s.phase !== 'podium'; i++) {
    const g = t.g, name = names[Math.floor(r() * n)]!, me = t.p(name);
    const off = !t.room.conns.has(name);
    if (off) { if (r() < 0.3) t.join(name); }
    else if (rough && r() < 0.004) t.leave(name);
    else {
      const x = g.sessions[me.id];
      const any = t.id(names[Math.floor(r() * n)]!);
      const acts: C2S[] = [];
      if (t.s.phase === 'auction') acts.push(r() < 0.3 ? { t: 'pass', round: g.round } : { t: 'bid', round: g.round, cran: g.auction!.blind ? Math.floor(r() * 9) : Math.max(g.auction!.current + 1, departAt(g.round, g.totalRounds)) + Math.floor(r() * 3) });
      if (t.s.phase === 'ready') acts.push({ t: 'opponent', id: any }, { t: 'go' });
      if (t.s.phase === 'vote') acts.push({ t: 'vote', ok: r() < 0.6 });
      if (t.s.phase === 'judge') acts.push({ t: 'judge', ok: true });
      if (t.s.phase === 'challenge') {
        if (x) acts.push({ t: 'input', d: move(x, r) });
        acts.push({ t: 'choose', id: any }, { t: 'guess', text: r() < 0.1 ? g.word ?? 'x' : 'patate' });
      }
      if (me.powers.length && r() < 0.08) acts.push({ t: 'power', power: me.powers[Math.floor(r() * me.powers.length)]!, target: any });
      if (rough && r() < 0.02) acts.push({ t: 'input', d: { game: 'quiz' } as never }, { t: 'bid' } as never, { t: 'power', power: 'toString' } as never, { t: 'stroke' } as never, { t: 'inconnu' } as never);
      for (const a of acts) t.say(name, a);
    }
    if (g.event) seen.events.add(g.event);
    if (g.challenge) seen.kinds.add(g.challenge.body.kind);
    if (g.result) seen.outcomes.add(g.result.outcome);
    for (const p of t.s.players) { expect(p.balance).toBeGreaterThanOrEqual(0); expect(Number.isInteger(p.balance)).toBe(true); expect(p.powers.length).toBeLessThanOrEqual(3); }
    if (teams) for (const p of t.s.players) for (const q of t.s.players) if (!p.left && !q.left && p.team === q.team) expect(p.balance).toBe(q.balance);
    t.wait(Math.floor(r() * 700));
  }
  expect(t.s.phase).toBe('podium');
  expect(t.g.round).toBe(t.g.totalRounds);
  expect(new Set(t.g.used).size).toBe(t.g.used.length);
  return { t, seen };
}
function move(x: { data: any }, r: () => number): GameInput {
  const d = x.data;
  switch (d.game) {
    case 'quiz': return { game: 'quiz', idx: d.idx, choice: Math.floor(r() * 4) };
    case 'text': return { game: 'text', text: r() < 0.5 ? d.answers[0] : 'non' };
    case 'estimate': return { game: 'estimate', value: d.answer * (0.8 + r() * 0.4) };
    case 'order': return { game: 'order', order: r() < 0.6 ? d.right : d.items.map((_: unknown, i: number) => i) };
    case 'targets': return { game: 'targets', id: Math.floor(r() * d.list.length) };
    case 'reflex': return { game: 'reflex', round: d.round, ms: 300 + r() * 200 };
    case 'sequence': return { game: 'sequence', show: d.show, pos: d.input, color: r() < 0.95 ? d.seq[d.input] : 0 };
    case 'calc': return { game: 'calc', n: d.n, value: d.answer };
    case 'taps': return { game: 'taps', count: d.count + 9 };
    default: return { game: 'pairs', i: Math.floor(r() * d.deck.length) };
  }
}

it('va jusqu’au podium dans tous les formats, de 2 à 16 joueurs', () => {
  const events = new Set<string>(), kinds = new Set<string>(), outcomes = new Set<string>();
  for (const [seed, n, f] of [[9, 3, 'eclair'], [1, 2, 'rapide'], [2, 3, 'classique'], [3, 5, 'longue'], [4, 8, 'longue'], [5, 16, 'longue'], [6, 4, 'rapide'], [7, 6, 'longue'], [8, 10, 'longue'], [10, 7, 'longue'], [11, 5, 'longue']] as const) {
    for (const rough of [false, true]) {
      const { seen } = play(seed * 10 + Number(rough), n, f, rough);
      seen.events.forEach((e) => events.add(e)); seen.kinds.forEach((e) => kinds.add(e)); seen.outcomes.forEach((e) => outcomes.add(e));
    }
  }
  expect([...events].sort()).toEqual(['aveugle', 'battle', 'bonus', 'inflation', 'interdit', 'jackpot']);
  expect(kinds.size).toBe(11);
  expect(outcomes.has('success') && outcomes.has('fail') && outcomes.has('battle')).toBe(true);
}, 120_000);

it('tient aussi en équipes, avec un score toujours commun', () => {
  for (const [seed, n, teams] of [[1, 4, 2], [2, 5, 2], [3, 9, 3], [4, 16, 4], [5, 7, 4]] as const) for (const rough of [false, true]) play(seed * 100 + Number(rough), n, 'longue', rough, teams);
}, 120_000);

it('relance une partie avec le même groupe, sans reposer les mêmes défis', () => {
  const { t } = play(42, 4, 'rapide', false);
  const first = new Set(t.g.used);
  t.say('J0', { t: 'again' });
  expect(t.s.phase).toBe('lobby');
  t.say('J0', { t: 'start' }).until('auction');
  expect(t.s.players.every((p) => p.balance === 500 || t.g.event)).toBe(true);
  expect(first.has(t.g.used[0]!)).toBe(false);
});

describe('catalogue', () => {
  it('contient au moins 100 défis, identifiants uniques, toutes catégories servies', () => {
    expect(CHALLENGES.length).toBeGreaterThanOrEqual(100);
    expect(new Set(CHALLENGES.map((c) => c.id)).size).toBe(CHALLENGES.length);
    // Aucune question posée deux fois.
    const questions = CHALLENGES.flatMap((c) => (c.body.kind === 'quiz' ? c.body.questions.map((q) => q.q) : 'question' in c.body && c.body.kind !== 'order' ? [c.body.question] : []));
    expect(new Set(questions).size).toBe(questions.length);
    for (const k of CATEGORY_IDS) expect(CHALLENGES.filter((c) => c.category === k).length, k).toBeGreaterThanOrEqual(8);
    for (const c of CHALLENGES) {
      expect(c.reward).toBeGreaterThanOrEqual(200);
      if (c.body.kind === 'quiz') for (const q of c.body.questions) expect(new Set([q.good, ...q.bad]).size, q.q).toBe(4);
      if (c.body.kind === 'text') for (const a of c.body.answers) expect(matches(a, c.body.answers), a).toBe(true);
      expect(JSON.stringify(c)).not.toMatch(/alcool|shot|bière|vodka/i);
    }
  });
  it('tolère accents, articles et petites fautes', () => {
    expect(matches('la foret gump', ['Forrest Gump'])).toBe(true);
    expect(matches('ELEPHANT', ['éléphant'])).toBe(true);
    expect(matches('1997', ['1998'])).toBe(false);
    expect(matches('chien', ['chat'])).toBe(false);
    expect(matches('5 ans', ['3', '3 ans'])).toBe(false);
    expect(matches('3 ans', ['3', '3 ans'])).toBe(true);
    expect(matches('Reykjavic', ['Reykjavik'])).toBe(true);
  });
  it('16 avatars, un par joueur', () => expect(new Set(AVATARS).size).toBe(16));
});
