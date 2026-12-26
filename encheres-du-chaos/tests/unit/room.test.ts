import { describe, expect, it } from 'vitest';
import { newRoom } from '../../src/server/engine/room.ts';
import { ORAL, Table } from './table.ts';
import { FORMATS, RULES } from '../../src/shared/config.ts';
import { coins } from '../../src/shared/text.ts';
import { PROTOCOLE } from '../../src/shared/protocol.ts';
import { AUDACE, departAt, exigence, pointsAt } from '../../src/shared/audace.ts';
import { CHALLENGES } from '../../src/shared/challenges/index.ts';
import { drawChallenge } from '../../src/server/engine/deck.ts';
import { createSession } from '../../src/server/engine/games.ts';
import { seeded } from '../../src/server/engine/rng.ts';

describe('salon', () => {
  it('donne une place par appareil et des pseudos uniques', () => {
    const t = new Table().join('Léa').join('Léa', 'Léa-onglet2');
    expect(t.s.players).toHaveLength(1);
    expect(t.closed.has('Léa')).toBe(true);
    t.room.connect('c', { t: 'hello', role: 'player', token: 'x'.repeat(20), name: 'léa' });
    expect(t.s.players[1]!.name).toBe('léa 2');
  });
  it('crée la salle avec le nombre de manches choisi', () => {
    expect(newRoom('AAAAA', 0, 'eclair').settings.format).toBe('eclair');
    expect(newRoom('AAAAA', 0, 'toString').settings.format).toBe('rapide');
    expect(Object.values(FORMATS).map((f) => f.rounds)).toEqual([4, 8, 12, 16]);
  });
  it('annonce la version du dialogue, pour que les pages dépassées se rechargent', () => {
    const t = new Table().join('A');
    expect(t.inbox.get('A')!.find((m) => m.t === 'welcome')).toMatchObject({ protocole: PROTOCOLE });
  });
  it('refuse le 17e joueur', () => {
    const t = new Table();
    for (let i = 0; i < 17; i++) t.join(`J${i}`);
    expect(t.s.players).toHaveLength(16);
    expect(t.inbox.get('J16')).toEqual([{ t: 'bye', reason: 'full' }]);
    expect(new Set(t.s.players.map((p) => p.avatar)).size).toBe(16);
  });
  it('réserve les réglages à l’hôte et exige deux joueurs', () => {
    const t = new Table().join('A');
    t.say('A', { t: 'start' });
    expect(t.s.phase).toBe('lobby');
    t.join('B').say('B', { t: 'start' }).say('B', { t: 'settings', patch: { format: 'longue' } });
    expect(t.s.phase).toBe('lobby');
    expect(t.s.settings.format).toBe('rapide');
    t.say('A', { t: 'start' });
    expect(t.s.phase).toBe('intro');
  });
  it('transfère l’hôte après une déconnexion prolongée, pas avant', () => {
    const t = new Table().join('A').join('B');
    t.leave('A').wait(RULES.hostGraceMs - 1000);
    expect(t.s.hostId).toBe(t.id('A'));
    t.wait(2000);
    expect(t.s.hostId).toBe(t.id('B'));
  });
  it('montre qui lit les règles, jusqu’à ce qu’il soit prêt', () => {
    const t = new Table().join('A').join('B').say('B', { t: 'reading', v: true });
    const b = () => t.view('A').players.find((p) => p.name === 'B')!;
    expect([b().reading, b().ready]).toEqual([true, false]);
    t.say('B', { t: 'ready', v: true });
    expect([b().reading, b().ready]).toEqual([false, true]);
  });
  it('l’introduction attend que chacun ait lu sa mission, 14 secondes au plus', () => {
    const t = new Table().join('A').join('B').say('A', { t: 'start' }).say('A', { t: 'ready', v: true }).wait(5000);
    expect(t.s.phase).toBe('intro');
    t.say('B', { t: 'ready', v: true }).wait(700);
    expect(t.s.phase).toBe('reveal');
    const u = new Table().join('A').join('B').say('A', { t: 'start' }).wait(14_100);
    expect(u.s.phase).toBe('reveal');
  });
  it('un joueur exclu ne peut pas revenir', () => {
    const t = new Table().join('A').join('B');
    t.say('A', { t: 'kick', id: t.id('B') }).join('B', 'B2');
    expect(t.s.players).toHaveLength(1);
  });
});

describe('surenchères d’audace', () => {
  const joue = (ok: boolean, crans: [string, number][] = [['B', 2]]) => {
    const t = new Table().auction(['A', 'B', 'C'], { ...ORAL, reward: 200, seconds: 45 });
    for (const [n, c] of crans) t.bid(n, c);
    t.until('ready').say('B', { t: 'go' }).until('vote').say('A', { t: 'vote', ok }).say('C', { t: 'vote', ok }).until('result');
    return t;
  };
  it('chaque cran ajoute un quart des points et retire du temps', () => {
    expect([0, 1, 2, 3, 8].map((n) => pointsAt(200, n))).toEqual([200, 250, 300, 350, 600]);
    const c = { seconds: 48, body: ORAL.body };
    expect([0, 1, 4, 8].map((n) => exigence(c, n).seconds)).toEqual([48, 45, 36, 24]);
    const jeu = (game: 'taps' | 'reflex' | 'sequence' | 'targets') => exigence({ seconds: 10, body: { kind: 'game', game, level: 2 } }, 8);
    expect(jeu('taps')).toMatchObject({ seconds: 10, goal: 96, texte: '96 taps' });
    expect(jeu('reflex').goal).toBe(300);
    expect(jeu('sequence').goal).toBe(10);
  });
  it('aucun défi ne devient impossible : objectif maximal jouable et temps d’au moins la moitié', () => {
    for (const d of CHALLENGES) for (let n = 0; n <= AUDACE.max; n++) {
      const e = exigence(d, n);
      if (d.body.kind === 'game') {
        if (d.body.game === 'taps') expect(e.goal! / e.seconds).toBeLessThan(13);
        if (d.body.game === 'targets') {
          const s = createSession({ game: 'targets', level: d.body.level }, 0, e.seconds * 1000, seeded(n + 5), e.goal);
          const ok = s.data.game === 'targets' ? s.data.list.filter((x) => !x.bad && x.at < e.seconds * 1000).length : 0;
          expect(ok, d.id).toBeGreaterThanOrEqual(s.goal);
        }
      } else expect(e.seconds, d.id).toBeGreaterThanOrEqual(Math.floor(d.seconds / 2));
    }
  });
  it('réussi : on marque les points du cran ; raté : on en perd la moitié ; les autres rien', () => {
    const bon = joue(true, [['A', 0], ['B', 2]]);
    expect(['A', 'B', 'C'].map((n) => bon.p(n).balance)).toEqual([500, 800, 500]);
    expect(bon.g.result!).toMatchObject({ cran: 2, points: 300, net: 300 });
    const mauvais = joue(false, [['A', 0], ['B', 2]]);
    expect(['A', 'B', 'C'].map((n) => mauvais.p(n).balance)).toEqual([500, 350, 500]);
  });
  it('jamais sous zéro, et zéro point n’empêche jamais de surenchérir', () => {
    const t = new Table().auction(['A', 'B', 'C'], ORAL);
    t.p('B').balance = 0;
    t.bid('A', 0).bid('B', 1).until('ready');
    expect(t.g.performerId).toBe(t.id('B'));
    expect(t.view('B').game!.stakes).toEqual({ win: 500, lose: 0 });
    t.say('B', { t: 'go' }).until('vote').say('A', { t: 'vote', ok: false }).say('C', { t: 'vote', ok: false }).until('result');
    expect(t.p('B').balance).toBe(0);
  });
  it('on ne risque jamais plus que ses étoiles : avec 800, on vise 1 600 au plus', () => {
    const t = new Table().auction(['A', 'B', 'C'], { ...ORAL, reward: 800 });
    t.p('B').balance = 800; t.p('A').balance = 5000;
    t.bid('A', 2).bid('B', 5);
    expect(t.errors('B')).toEqual([`Pas assez d’étoiles : tu peux viser ${coins(1600)} points au maximum.`]);
    t.bid('B', 4);
    expect(t.g.auction!.leaderId).toBe(t.id('B'));
    t.until('ready');
    expect(t.view('B').game!.stakes).toEqual({ win: 1600, lose: 800 });
    t.say('B', { t: 'go' }).until('vote').say('A', { t: 'vote', ok: false }).say('C', { t: 'vote', ok: false }).until('result');
    expect(t.p('B').balance).toBe(0);
  });
  it('sans une étoile : 500 points restent permis, et le départ est toujours ouvert', () => {
    const t = new Table().auction(['A', 'B', 'C'], { ...ORAL, reward: 400 });
    t.p('A').balance = 5000; t.p('B').balance = 0;
    t.bid('A', 0).bid('B', 2).bid('B', 1);
    expect([t.g.auction!.current, t.g.auction!.leaderId]).toEqual([1, t.id('B')]);
    const u = new Table().auction(['A', 'B'], { ...ORAL, reward: 1600 });
    u.p('B').balance = 0; u.bid('B', 0);
    expect(u.g.auction!.leaderId).toBe(u.id('B'));
  });
  it('à l’aveugle, la limite tient aussi ; et l’enchère se ferme quand plus personne ne peut suivre', () => {
    const t = new Table().auction(['A', 'B', 'C'], ORAL);
    t.g.auction!.blind = true; t.bid('A', 8).bid('A', 6);
    expect(t.view('A').game!.auction!.mine).toBe(6);
    const u = new Table().auction(['A', 'B', 'C'], ORAL);
    u.p('A').balance = 5000; u.p('B').balance = u.p('C').balance = 0;
    u.bid('A', 1).wait(1200);
    expect(u.s.phase).toBe('hammer');
  });
  it('trois mises par manche, rechargés à la suivante', () => {
    const t = new Table().auction(['A', 'B'], ORAL);
    t.bid('A', 0).bid('B', 1).bid('A', 2).bid('B', 3).bid('A', 4).bid('B', 5);
    expect(t.view('A').game!.auction!.essais).toEqual({ [t.id('A')]: 0, [t.id('B')]: 0 });
    t.bid('A', 6);
    expect(t.g.auction!.current).toBe(5);
    expect(t.errors('A')).toEqual(['Tu as utilisé tes 3 mises pour cette manche.']);
    t.until('ready').say('B', { t: 'go' }).until('vote').say('A', { t: 'vote', ok: true }).until('ranks').until('auction');
    expect(Object.values(t.view('A').game!.auction!.essais)).toEqual([3, 3]);
  });
  it('quitter puis revenir ne redonne pas de mises', () => {
    const t = new Table().auction(['A', 'B', 'C'], ORAL);
    t.bid('A', 0).bid('B', 1).bid('A', 2).bid('B', 3).bid('A', 4).bid('B', 5);
    t.leave('A').wait(300).join('A').bid('A', 6);
    t.reboot(); t.join('A').join('B').join('C').bid('A', 6);
    expect(t.g.auction!.current).toBe(5);
    t.say('A', { t: 'leave' }).join('A', 'A2'); t.room.message('A2', { t: 'bid', round: 1, cran: 6 });
    expect(t.g.auction!.current).toBeLessThan(6);
    expect(t.g.auction!.used[t.id('A')]).toBe(3);
  });
  it('à l’aveugle aussi : trois mises, la dernière remplace les autres', () => {
    const t = new Table().auction(['A', 'B', 'C'], ORAL);
    t.riches(); t.g.auction!.blind = true;
    t.bid('A', 2).bid('A', 2).bid('A', 7).bid('A', 4).bid('A', 8);
    expect(t.errors('A')).toEqual(['C’est déjà ton choix secret.', 'Tu as utilisé tes 3 mises pour cette manche.']);
    expect(t.view('A').game!.auction!.mine).toBe(4);
    t.bid('B', 5).say('C', { t: 'pass', round: 1 }).until('hammer');
    expect([t.g.performerId, t.g.cran]).toEqual([t.id('B'), 5]);
  });
  it('se corse à partir de la moitié, dans tous les formats', () => {
    const l = (n: number) => Array.from({ length: n }, (_, i) => departAt(i + 1, n));
    expect(l(4)).toEqual([0, 0, 1, 3]);
    expect(l(8)).toEqual([0, 0, 0, 0, 1, 1, 2, 3]);
    expect(l(12)).toEqual([0, 0, 0, 0, 0, 0, 1, 1, 1, 2, 2, 3]);
    expect(l(16)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 3]);
  });
  it('en seconde moitié : une annonce, un départ plus haut, et toujours trois mises', () => {
    const t = new Table().auction(['A', 'B', 'C'], ORAL);
    t.g.round = t.g.totalRounds / 2; t.until('cap');
    expect(t.g.event).toBeNull();
    t.g.round = t.g.totalRounds; t.next(ORAL);
    expect(t.view('A').game!.challenge!).toMatchObject({ depart: 3, cran: -1 });
    t.bid('A', 0).bid('A', 2).bid('A', 6);
    expect(t.g.auction!.history).toHaveLength(0);
    t.bid('A', 3).bid('B', 4).bid('A', 5);
    expect(t.view('A').game!.auction!.essais[t.id('A')]).toBe(1);
    expect(t.g.auction!.current).toBe(5);
  });
  it('tire des défis de plus en plus durs : jamais « Chaos » avant la moitié, jamais « Facile » après', () => {
    const settings = new Table().join('A').s.settings, rng = seeded(5);
    const moyenne = (round: number) => {
      const l = Array.from({ length: 150 }, () => drawChallenge({ settings, customs: [], used: [], seen: [], recentCategories: [], recentKinds: [], players: 5, round, totalRounds: 12, rng }).difficulty);
      expect(l.includes(round <= 6 ? 3 : 1), `manche ${round}`).toBe(false);
      return l.reduce<number>((a, b) => a + b, 0) / l.length;
    };
    const [a, b, c, d] = [moyenne(1), moyenne(6), moyenne(7), moyenne(12)] as [number, number, number, number];
    expect(a).toBeLessThan(b); expect(b).toBeLessThan(c); expect(c).toBeLessThan(d);
  });
  it('à audace égale, le premier reçu gagne et le second est refusé', () => {
    const t = new Table().auction(['A', 'B', 'C'], ORAL);
    t.bid('B', 1).bid('C', 1);
    expect(t.g.auction!.leaderId).toBe(t.id('B'));
    expect(t.errors('C')).toHaveLength(1);
    expect(t.g.auction!.used[t.id('C')] ?? 0).toBe(0);
  });
  it('refuse les crans absurdes, les sauts de plus de 3 et les autres manches', () => {
    const t = new Table().auction(['A', 'B'], ORAL);
    t.bid('A', 3).bid('A', -1).bid('A', 9).bid('A', 0.5).bid('A', NaN).say('A', { t: 'bid', round: 9, cran: 0 }).say('A', { t: 'bid', round: 1, cran: '1' as never });
    expect(t.g.auction!.history).toHaveLength(0);
    expect(t.errors('A')).toHaveLength(7);
    t.bid('A', 2).bid('B', 6).bid('B', 5);
    expect(t.g.auction!.current).toBe(5);
  });
  it('s’arrête net au cran maximal', () => {
    const t = new Table().auction(['A', 'B'], ORAL);
    t.riches().bid('A', 2).bid('B', 5).bid('A', 8).wait(1200);
    expect(t.s.phase).toBe('hammer');
    expect(t.g.cran).toBe(8);
  });
  it('prolonge dans les 3 dernières secondes, sans dépasser 15 secondes au total', () => {
    const t = new Table(); const noms = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
    t.auction(noms, ORAL);
    t.riches();
    const planned = t.s.phaseEndsAt!;
    t.bid('A', 0);
    expect(t.s.phaseEndsAt).toBe(planned);
    for (let i = 1; i < 8 && t.s.phase === 'auction'; i++) { t.wait(Math.max(0, t.s.phaseEndsAt! - t.now - 500)); t.bid(noms[i]!, i); }
    t.wait(4000);
    expect(t.g.auction!.extendedMs).toBeLessThanOrEqual(RULES.maxExtensionMs);
    expect(t.g.auction!.extendedMs).toBeGreaterThan(10_000);
    expect(t.s.phase).toBe('hammer');
  });
  it('sans surenchère, le défi est passé et personne ne perd rien', () => {
    const t = new Table().auction(['A', 'B'], ORAL);
    t.wait(RULES.auctionMs + 100);
    expect(t.g.result!.outcome).toBe('passed');
    t.wait(5000);
    expect(t.g.round).toBe(2);
    expect(t.s.players.map((p) => p.balance)).toEqual([500, 500]);
  });
  it('un défi annulé ne coûte rien', () => {
    const t = new Table().auction(['A', 'B', 'C'], ORAL);
    t.bid('A', 1).bid('B', 3).until('ready').say('A', { t: 'skip' });
    expect(t.s.players.map((p) => p.balance)).toEqual([500, 500, 500]);
  });
  it('à l’aveugle, le choix des autres n’arrive jamais sur mon téléphone', () => {
    const t = new Table().auction(['A', 'B', 'C'], ORAL);
    t.riches(); t.g.auction!.blind = true;
    t.bid('A', 5).bid('B', 7);
    const a = t.view('C').game!.auction!;
    expect([a.current, a.leaderId, a.history, a.mine]).toEqual([-1, null, [], null]);
    expect(t.view('C').game!.challenge!.cran).toBe(-1);
    expect(t.view('A').game!.auction!.mine).toBe(5);
    t.say('C', { t: 'pass', round: 1 }).until('hammer');
    expect([t.g.performerId, t.g.cran]).toEqual([t.id('B'), 7]);
  });
  it('une partie commencée avec les anciennes règles revient proprement au salon', () => {
    const t = new Table().auction(['A', 'B'], ORAL);
    const vieux = JSON.parse(JSON.stringify(t.s)); vieux.v = 1; vieux.players[0].balance = 2350;
    const u = new Table(3, vieux);
    expect([u.s.phase, u.s.game, u.s.players[0]!.balance]).toEqual(['lobby', null, 500]);
    u.join('A').join('B').say('A', { t: 'start' });
    expect(u.s.phase).toBe('intro');
  });
});

describe('votes', () => {
  const played = () => {
    const t = new Table().auction(['A', 'B', 'C'], ORAL);
    return t.bid('B', 0).until('ready').say('B', { t: 'go' }).until('vote');
  };
  it('ignore les doubles votes et le vote du joueur sur lui-même', () => {
    const t = played();
    t.say('B', { t: 'vote', ok: true }).say('A', { t: 'vote', ok: false }).say('A', { t: 'vote', ok: true });
    expect(t.g.votes).toEqual({ [t.id('A')]: false });
    expect(JSON.stringify(t.view('C').game!.vote)).not.toContain('false');
    t.say('C', { t: 'vote', ok: false }).until('result');
    expect(t.p('B').balance).toBe(300);
  });
  it('en cas d’égalité l’hôte tranche', () => {
    const t = played();
    t.say('A', { t: 'vote', ok: true }).say('C', { t: 'vote', ok: false }).until('judge');
    expect(t.g.judgeId).toBe(t.id('A'));
    t.say('C', { t: 'judge', ok: false }).say('A', { t: 'judge', ok: true });
    expect(t.g.result!.outcome).toBe('success');
  });
  it('l’hôte ne tranche jamais son propre défi', () => {
    const t = new Table().auction(['A', 'B', 'C'], ORAL);
    t.bid('A', 0).until('ready').say('A', { t: 'go' }).until('vote');
    t.say('B', { t: 'vote', ok: true }).say('C', { t: 'vote', ok: false }).until('judge');
    expect(t.g.judgeId).toBe(t.id('B'));
  });
});

describe('déconnexions', () => {
  it('rend son identité, son score et ses cartes à un joueur qui revient', () => {
    const t = new Table().auction(['A', 'B'], ORAL);
    const cards = [...t.p('B').powers];
    t.p('B').balance = 700; t.bid('B', 0).until('ready').leave('B').wait(3000).join('B', 'B-retour');
    expect(t.s.players).toHaveLength(2);
    expect(t.view('B-retour').you!.powers).toEqual(cards);
    expect(t.p('B').balance).toBe(700);
    expect(t.view('B-retour').phase).toBe('ready');
  });
  it('fige la partie quand tout le monde est parti, y compris après un redémarrage du serveur', () => {
    const t = new Table().auction(['A', 'B'], ORAL);
    t.wait(5000);
    const left = t.s.phaseEndsAt! - t.now;
    t.leave('A').leave('B').wait(3_600_000);
    t.reboot(); t.wait(60_000);
    t.join('A').join('B');
    expect(t.s.phase).toBe('auction');
    expect(t.s.phaseEndsAt! - t.now).toBe(left);
  });
  it('ne retire rien si le gagnant a disparu', () => {
    const t = new Table().auction(['A', 'B'], ORAL);
    t.bid('B', 0).until('ready').leave('B').until('result');
    expect(t.p('B').balance).toBe(500);
  });
});

describe('pouvoirs', () => {
  const won = (...powers: string[]) => {
    const t = new Table().auction(['A', 'B', 'C'], ORAL);
    t.p('B').powers = powers as never;
    return t.bid('B', 0).until('ready');
  };
  const vote = (t: Table, ok: boolean) => t.say('B', { t: 'go' }).until('vote').say('A', { t: 'vote', ok }).say('C', { t: 'vote', ok }).until('result');
  it('assurance : aucun point perdu', () => {
    const t = won('assurance');
    t.say('B', { t: 'power', power: 'assurance' }).say('B', { t: 'power', power: 'assurance' });
    expect(t.p('B').powers).toEqual([]);
    vote(t, false);
    expect(t.p('B').balance).toBe(500);
  });
  it('double ou rien : double le gain, ou la perte sans passer sous zéro', () => {
    const a = won('double'); a.say('B', { t: 'power', power: 'double' }); vote(a, true);
    expect(a.p('B').balance).toBe(500 + 800);
    const b = won('double'); b.say('B', { t: 'power', power: 'double' }); vote(b, false);
    expect(b.p('B').balance).toBe(100);
    const c = won('double'); c.p('B').balance = 120; c.say('B', { t: 'power', power: 'double' }); vote(c, false);
    expect(c.p('B').balance).toBe(0);
  });
  it('blocage : trois secondes sans pouvoir enchérir', () => {
    const t = new Table().auction(['A', 'B', 'C'], ORAL);
    t.p('A').powers = ['blocage']; t.p('B').powers = [];
    t.say('A', { t: 'power', power: 'blocage', target: t.id('B') }).bid('B', 0);
    expect(t.g.auction!.history).toHaveLength(0);
    t.wait(3100).bid('B', 0);
    expect(t.g.auction!.leaderId).toBe(t.id('B'));
  });
  it('espion : seul l’espion voit le défi mystère', () => {
    const t = new Table().auction(['A', 'B'], { ...ORAL, category: 'mystere', title: 'SECRET' });
    t.p('A').powers = ['espion'];
    expect(t.view('A').game!.challenge!.hidden).toBe(true);
    t.say('A', { t: 'power', power: 'espion' });
    expect(t.view('A').game!.challenge!.title).toBe('SECRET');
    expect(JSON.stringify(t.view('B'))).not.toMatch(/SECRET|Fais un truc/);
  });
  it('changement de programme : même difficulté, autre défi, même cran', () => {
    const t = won('change');
    t.say('B', { t: 'power', power: 'change' });
    expect(t.g.challenge!.title).not.toBe('T');
    expect(t.g.challenge!.difficulty).toBe(2);
    expect([t.g.cran, t.g.reward, t.s.phase]).toEqual([0, 400, 'ready']);
  });
  it('temps bonus : dix secondes de plus', () => {
    const t = won('temps');
    t.say('B', { t: 'go' }).say('B', { t: 'power', power: 'temps' });
    expect(t.s.phaseEndsAt! - t.s.phaseStartedAt).toBe(40_000);
  });
});
