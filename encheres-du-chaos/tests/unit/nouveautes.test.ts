import { describe, expect, it } from 'vitest';
import { ORAL, Table } from './table.ts';
import { RULES } from '../../src/shared/config.ts';
import { decode } from '../../src/server/wire.ts';
import type { PowerId } from '../../src/shared/config.ts';

const table = (cards: Record<string, PowerId[]> = {}, names = ['A', 'B', 'C']) => {
  const t = new Table().auction(names, ORAL);
  for (const n of names) t.p(n).powers = cards[n] ?? [];
  return t;
};
const play = (t: Table, n: string, power: PowerId, target?: string) => t.say(n, { t: 'power', power, ...(target ? { target: t.id(target) } : {}) });

describe('nouvelles cartes', () => {
  it('vol : 100 pièces au plus, jamais pendant les enchères', () => {
    const t = table({ A: ['vol', 'vol'] });
    play(t, 'A', 'vol', 'B');
    expect(t.p('B').balance).toBe(1000);
    t.bid('C', 100).until('ready'); t.p('B').balance = 60;
    play(t, 'A', 'vol', 'B');
    expect([t.p('A').balance, t.p('B').balance, t.p('A').powers.length]).toEqual([1060, 0, 1]);
  });
  it('miroir : renvoie vol, blocage et sabotage, puis disparaît', () => {
    const t = table({ A: ['blocage', 'vol', 'sabotage'], B: ['miroir', 'miroir', 'miroir'] });
    play(t, 'A', 'blocage', 'B');
    expect(t.g.auction!.blocked).toEqual({ [t.id('A')]: expect.any(Number) });
    t.bid('B', 100).until('ready');
    play(t, 'A', 'vol', 'B');
    expect([t.p('A').balance, t.p('B').balance]).toEqual([900, 1000]);
    play(t, 'A', 'sabotage');
    expect(t.g.bonusMs).toBe(30_000 * RULES.sabotageRate);
    expect([t.p('A').powers, t.p('B').powers]).toEqual([[], []]);
    expect(play(t, 'B', 'miroir').p('B').powers).toEqual([]);
  });
  it('sabotage : un quart du temps en moins, au moins cinq secondes restantes, une seule fois', () => {
    const t = table({ A: ['sabotage'], C: ['sabotage'] });
    t.bid('B', 100).until('ready').say('B', { t: 'go' }).wait(3400 + 21_000);
    play(t, 'A', 'sabotage');
    expect(t.s.phaseEndsAt! - t.now).toBe(5000);
    play(t, 'C', 'sabotage');
    expect(t.p('C').powers).toEqual(['sabotage']);
  });
  it('moitié-moitié : raye deux mauvaises réponses, jamais la bonne', () => {
    const body = { kind: 'quiz' as const, need: 1, questions: [{ q: 'Q', good: 'bonne', bad: ['x', 'y', 'z'] }] };
    const t = new Table().auction(['A', 'B', 'C'], { body });
    t.p('B').powers = ['moitie'];
    t.bid('B', 100).until('ready').say('B', { t: 'go' }).wait(3600);
    play(t, 'B', 'moitie');
    const d = t.view('B').game!.session!.data;
    if (d.game !== 'quiz') throw new Error();
    expect(d.out).toHaveLength(2);
    expect(d.out.map((i) => d.choices[i])).not.toContain('bonne');
    t.say('B', { t: 'input', d: { game: 'quiz', idx: 0, choice: d.out[0]! } });
    expect(t.g.sessions[t.id('B')]!.done).toBe(false);
    t.say('B', { t: 'input', d: { game: 'quiz', idx: 0, choice: d.choices.indexOf('bonne') } }).until('result');
    expect(t.g.result!.outcome).toBe('success');
  });
  it('pactole : récompense +50 %, une fois', () => {
    const t = table({ A: ['pactole'], B: ['pactole'] });
    play(t, 'A', 'pactole'); play(t, 'B', 'pactole');
    expect([t.g.reward, t.p('B').powers.length]).toEqual([600, 1]);
  });
});

describe('équipes', () => {
  const duo = () => {
    const t = new Table(); ['A', 'B', 'C', 'D'].forEach((n) => t.join(n));
    t.say('A', { t: 'settings', patch: { mode: 'equipes', events: false } });
    ['A', 'B', 'C', 'D'].forEach((n, i) => t.say(n, { t: 'team', team: i < 2 ? 0 : 1 }));
    t.say('A', { t: 'start' });
    t.s.players.forEach((p) => { p.powers = []; });
    return t.next(ORAL);
  };
  it('répartit les joueurs et refuse une seule équipe', () => {
    const t = new Table(); ['A', 'B', 'C'].forEach((n) => t.join(n));
    t.say('A', { t: 'settings', patch: { mode: 'equipes' } });
    expect(t.s.players.map((p) => p.team)).toEqual([0, 1, 0]);
    ['A', 'B', 'C'].forEach((n) => t.say(n, { t: 'team', team: 0 }));
    t.say('A', { t: 'start' });
    expect(t.s.phase).toBe('lobby');
    t.say('A', { t: 'shuffle' }).say('A', { t: 'start' });
    expect(t.s.phase).toBe('intro');
  });
  it('partage une cagnotte : un seul débit, un seul gain, un seul engagement par équipe', () => {
    const t = duo();
    t.bid('A', 200).bid('B', 300);
    expect(t.errors('B')).toEqual(['Ton équipe est déjà en tête.']);
    t.bid('C', 400).bid('B', 500).bid('D', 600).until('ready');
    const purse = () => ['A', 'B', 'C', 'D'].map((n) => t.p(n).balance);
    expect(purse()).toEqual([1000, 1000, 400, 400]);
    t.say('D', { t: 'go' }).until('vote').say('A', { t: 'vote', ok: true }).say('B', { t: 'vote', ok: true }).say('C', { t: 'vote', ok: true }).until('result');
    expect(purse()).toEqual([925, 925, 1475, 1475]);
    expect(t.view('A').players.map((p) => p.rank)).toEqual([2, 2, 1, 1]);
  });
  it('interdit de viser un coéquipier', () => {
    const t = duo(); t.p('A').powers = ['blocage'];
    play(t, 'A', 'blocage', 'B');
    expect(t.p('A').powers).toEqual(['blocage']);
  });
  it('au dessin, seuls les coéquipiers devinent', () => {
    const t = new Table(); ['A', 'B', 'C', 'D'].forEach((n) => t.join(n));
    t.say('A', { t: 'settings', patch: { mode: 'equipes', events: false } }).say('A', { t: 'start' });
    t.next({ body: { kind: 'drawGuess', words: ['girafe'] } });
    t.bid('A', 100).until('ready').say('A', { t: 'go' }).wait(3600).say('B', { t: 'guess', text: 'girafe' });
    expect(t.g.guesses).toHaveLength(0);
    t.say('C', { t: 'guess', text: 'girafe' }).until('result');
    expect(t.g.result!.outcome).toBe('success');
  });
  it('un retardataire rejoint la plus petite équipe et sa cagnotte', () => {
    const t = duo(); t.say('D', { t: 'leave' }); t.s.players.filter((p) => p.team === 1).forEach((p) => { p.balance = 640; });
    t.join('E');
    expect([t.p('E').team, t.p('E').balance]).toEqual([1, 640]);
  });
});

describe('missions secrètes', () => {
  it('restent secrètes, puis rapportent à la fin', () => {
    const t = table();
    t.p('A').mission = { id: 'tapis', target: null, n: 0, need: 1, done: false };
    t.p('B').mission = { id: 'pousse', target: t.id('A'), n: 0, need: 1, done: false };
    t.p('C').mission = { id: 'reussi', target: null, n: 0, need: 1, done: false };
    t.bid('B', 300).bid('A', 1000).until('ready');
    expect(t.view('A').you!.mission).toMatchObject({ done: true, reward: 300 });
    expect(JSON.stringify(t.view('B'))).not.toContain('Fais tapis');
    t.say('A', { t: 'go' }).until('vote').say('B', { t: 'vote', ok: true }).say('C', { t: 'vote', ok: true }).until('result');
    const before = ['A', 'B', 'C'].map((n) => t.p(n).balance);
    t.say('A', { t: 'end' });
    expect(t.s.phase).toBe('missions');
    expect(['A', 'B', 'C'].map((n, i) => t.p(n).balance - before[i]!)).toEqual([300, 350, 0]);
    t.wait(13_000);
    expect(t.s.phase).toBe('podium');
    expect(t.view('C').game!.missions).toHaveLength(3);
  });
  it('se désactivent', () => {
    const t = new Table().join('A').join('B');
    t.say('A', { t: 'settings', patch: { missions: false } }).say('A', { t: 'start' }).say('A', { t: 'end' });
    expect(t.s.phase).toBe('podium');
  });
});

describe('selfies', () => {
  const ok = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
  it('circulent à part de l’état et s’effacent', () => {
    const t = new Table().join('A').join('B').say('A', { t: 'photo', d: ok });
    expect(t.inbox.get('B')!.some((m) => m.t === 'photo' && m.d === ok)).toBe(true);
    expect(JSON.stringify(t.view('B'))).not.toContain('base64');
    t.join('C');
    expect(t.inbox.get('C')!.some((m) => m.t === 'photo')).toBe(true);
    t.say('B', { t: 'photoDel', id: t.id('A') });
    expect(t.p('A').photo).toBe(1);
    t.say('A', { t: 'photoDel', id: t.id('A') });
    expect([t.p('A').photo, t.room.photos.size]).toEqual([0, 0]);
  });
  it('refuse tout ce qui n’est pas un petit JPEG', () => {
    const t = new Table().join('A');
    for (const d of ['data:image/svg+xml;base64,PHN2Zz4=', `${ok}"><script>`, 'https://exemple.fr/x.jpg', `data:image/jpeg;base64,${'A'.repeat(25_000)}`, 42]) t.say('A', { t: 'photo', d: d as string });
    expect(t.p('A').photo).toBe(0);
    expect(decode(JSON.stringify({ t: 'photo', d: 'x'.repeat(20_000) }))).not.toBeNull();
    expect(decode(JSON.stringify({ t: 'guess', text: 'x'.repeat(20_000) }))).toBeNull();
  });
});
