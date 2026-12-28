import { describe, expect, it } from 'vitest';
import { newRoom } from '../../src/server/engine/room.ts';
import { ORAL, Table } from './table.ts';
import { FORMATS, RULES } from '../../src/shared/config.ts';
import { PROTOCOLE } from '../../src/shared/protocol.ts';
import { CHALLENGES } from '../../src/shared/challenges/index.ts';
import { drawChallenge } from '../../src/server/engine/deck.ts';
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

describe('mises', () => {
  const joue = (ok: boolean, b: number, reward = 200) => {
    const t = new Table().auction(['A', 'B', 'C'], { ...ORAL, reward }).riches();
    t.bid('A', 50).bid('B', b).until('ready');
    t.say('B', { t: 'go' }).until('vote').say('A', { t: 'vote', ok }).say('C', { t: 'vote', ok }).until('result');
    return ['A', 'B', 'C'].map((n) => t.p(n).balance - 9000);
  };
  it('réussi : la récompense, quelle que soit la mise ; raté : la moitié de la mise ; les autres rien', () => {
    expect(joue(true, 900, 250)).toEqual([0, 250, 0]);
    expect(joue(false, 900, 250)).toEqual([0, -450, 0]);
  });
  it('durées demandées : symboles 30 s, points communs 60 s, quiz de 3 questions 25 s', () => {
    const de = (f: (c: (typeof CHALLENGES)[number]) => boolean) => [...new Set(CHALLENGES.filter(f).map((c) => c.seconds))];
    expect(de((c) => 'game' in c.body && c.body.game === 'pairs')).toEqual([30]);
    expect(de((c) => c.id === 'amis-12')).toEqual([60]);
    expect(de((c) => c.body.kind === 'quiz' && c.category !== 'logique')).toEqual([25]);
    expect(CHALLENGES.some((c) => c.seconds === 39)).toBe(false);
  });
  it('la mise ne change jamais le temps, l’objectif ni la consigne d’un défi', () => {
    for (const id of ['cinema-02', 'rapide-06', 'rapide-02', 'rapide-04', 'memoire-02', 'logique-02', 'humour-04']) {
      const c = CHALLENGES.find((x) => x.id === id)!;
      const mesure = (mise: number, round: number) => {
        const t = new Table().auction(['A', 'B', 'C'], c).riches(); t.g.round = round;
        t.bid('B', mise); const v = t.view('B').game!.challenge!;
        t.until('ready').say('B', { t: 'go' }).until('challenge');
        const x = t.view('B').game!.session;
        return [v.seconds, v.brief, t.s.phaseEndsAt! - t.s.phaseStartedAt, x?.goal ?? null];
      };
      const petite = mesure(50, 1);
      expect(petite[2], id).toBe(c.seconds * 1000);
      expect(mesure(9000, 1), id).toEqual(petite);
      expect(mesure(9000, 8), id).toEqual(petite);
    }
  });
  it('on mise ce qu’on veut, mais jamais plus que ses pièces', () => {
    const t = new Table().auction(['A', 'B', 'C'], ORAL);
    t.p('B').balance = 800;
    expect(t.view('A').game!.auction!.current).toBe(0);
    t.bid('A', 137).bid('B', 2000).bid('B', 801);
    expect(t.errors('B')).toEqual(Array(2).fill('Pas assez de pièces : tu peux miser 800 au maximum.'));
    t.bid('B', 800);
    expect([t.g.auction!.current, t.g.auction!.leaderId]).toEqual([800, t.id('B')]);
    expect(t.view('B').game!.auction!.essais[t.id('B')]).toBe(2);
  });
  it('même ruiné, on peut miser 50 ; et on ne descend jamais sous zéro', () => {
    const t = new Table().auction(['A', 'B', 'C'], ORAL);
    t.p('B').balance = 0; t.bid('B', 60).bid('B', 50).until('ready');
    expect(t.view('B').game!.stakes).toEqual({ win: 400, lose: 0 });
    t.say('B', { t: 'go' }).until('vote').say('A', { t: 'vote', ok: false }).say('C', { t: 'vote', ok: false }).until('result');
    expect(t.p('B').balance).toBe(0);
  });
  it('trois mises par manche, rechargées à la suivante', () => {
    const t = new Table().auction(['A', 'B', 'C'], ORAL);
    t.bid('A', 50).bid('B', 100).bid('A', 150).bid('B', 200).bid('A', 250).bid('B', 300).bid('A', 350);
    expect(t.view('A').game!.auction!.essais).toEqual({ [t.id('A')]: 0, [t.id('B')]: 0, [t.id('C')]: 3 });
    expect(t.g.auction!.current).toBe(300);
    expect(t.errors('A')).toEqual(['Tu as utilisé tes 3 mises pour cette manche.']);
    t.until('ready').say('B', { t: 'go' }).until('vote').say('A', { t: 'vote', ok: true }).say('C', { t: 'vote', ok: true }).until('ranks').until('auction');
    expect(Object.values(t.view('A').game!.auction!.essais)).toEqual([3, 3, 3]);
  });
  it('quitter puis revenir ne redonne pas de mises', () => {
    const t = new Table().auction(['A', 'B', 'C'], ORAL);
    t.bid('A', 50).bid('B', 100).bid('A', 150).bid('B', 200).bid('A', 250).bid('B', 300);
    t.leave('A').wait(300).join('A').bid('A', 350);
    t.reboot(); t.join('A').join('B').join('C').bid('A', 350);
    expect(t.g.auction!.current).toBe(300);
    t.say('A', { t: 'leave' }).join('A', 'A2'); t.room.message('A2', { t: 'bid', round: 1, mise: 350 });
    expect(t.g.auction!.current).toBeLessThan(350);
    expect(t.g.auction!.used[t.id('A')]).toBe(3);
  });
  it('à l’aveugle aussi : trois mises, la dernière remplace les autres, et rien ne fuite', () => {
    const t = new Table().auction(['A', 'B', 'C'], ORAL);
    t.g.auction!.blind = true;
    t.bid('A', 100).bid('A', 100).bid('A', 501).bid('A', 400).bid('A', 250).bid('A', 450);
    expect(t.errors('A')).toHaveLength(3);
    expect(t.view('A').game!.auction!.mine).toBe(250);
    const c = t.view('C').game!.auction!;
    expect([c.current, c.leaderId, c.history, c.mine]).toEqual([0, null, [], null]);
    t.bid('B', 300).say('C', { t: 'pass', round: 1 }).until('hammer');
    expect([t.g.performerId, t.g.mise]).toEqual([t.id('B'), 300]);
  });
  it('à mise égale, le premier reçu gagne et le second garde sa mise', () => {
    const t = new Table().auction(['A', 'B', 'C'], ORAL);
    t.bid('B', 100).bid('C', 100);
    expect(t.g.auction!.leaderId).toBe(t.id('B'));
    expect(t.errors('C')).toHaveLength(1);
    expect(t.g.auction!.used[t.id('C')] ?? 0).toBe(0);
  });
  it('refuse les montants absurdes et les autres manches', () => {
    const t = new Table().auction(['A', 'B'], ORAL);
    t.bid('A', -100).bid('A', 0).bid('A', 49).bid('A', 60.5).bid('A', NaN).bid('A', Infinity).say('A', { t: 'bid', round: 9, mise: 100 }).say('A', { t: 'bid', round: 1, mise: '100' as never });
    expect(t.g.auction!.history).toHaveLength(0);
    expect(t.errors('A')).toHaveLength(8);
  });
  it('s’arrête net quand plus personne ne peut suivre', () => {
    const t = new Table().auction(['A', 'B', 'C'], ORAL);
    t.bid('A', 500).wait(1200);
    expect([t.s.phase, t.g.mise]).toEqual(['hammer', 500]);
  });
  it('prolonge dans les 3 dernières secondes, sans dépasser 15 secondes au total', () => {
    const noms = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'], t = new Table().auction(noms, ORAL).riches();
    const planned = t.s.phaseEndsAt!;
    t.bid('A', 50);
    expect(t.s.phaseEndsAt).toBe(planned);
    for (let i = 1; i < 8 && t.s.phase === 'auction'; i++) { t.wait(Math.max(0, t.s.phaseEndsAt! - t.now - 500)); t.bid(noms[i]!, 50 + i * 50); }
    t.wait(4000);
    expect(t.g.auction!.extendedMs).toBeLessThanOrEqual(RULES.maxExtensionMs);
    expect(t.g.auction!.extendedMs).toBeGreaterThan(10_000);
    expect(t.s.phase).toBe('hammer');
  });
  it('sans mise, le défi est passé ; annulé, il ne coûte rien', () => {
    const t = new Table().auction(['A', 'B'], ORAL);
    t.wait(RULES.auctionMs + 100);
    expect(t.g.result!.outcome).toBe('passed');
    const u = new Table().auction(['A', 'B', 'C'], ORAL);
    u.bid('A', 100).bid('B', 300).until('ready').say('A', { t: 'skip' });
    expect([...t.s.players, ...u.s.players].every((p) => p.balance === 500)).toBe(true);
  });
  it('à la moitié : une annonce, sans événement par-dessus', () => {
    const t = new Table().auction(['A', 'B', 'C'], ORAL);
    t.g.round = t.g.totalRounds / 2; t.until('cap');
    expect(t.g.event).toBeNull();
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
  it('une partie en cours avec l’ancien système continue, avec les mêmes scores', () => {
    for (const etape of ['auction', 'ready', 'challenge', 'result', 'ranks'] as const) {
      const t = new Table().auction(['A', 'B', 'C'], ORAL);
      t.bid('A', 100).bid('B', 200);
      if (etape !== 'auction') t.until('ready');
      if (['challenge', 'result', 'ranks'].includes(etape)) t.say('B', { t: 'go' }).until('challenge');
      if (['result', 'ranks'].includes(etape)) t.until('vote').say('A', { t: 'vote', ok: true }).say('C', { t: 'vote', ok: true }).until(etape);
      const vieux = JSON.parse(JSON.stringify(t.s)); vieux.v = 2; vieux.players[0].balance = 1234;
      delete vieux.game.mise; vieux.game.cran = 2; vieux.game.auction.current = 2; for (const b of vieux.game.auction.history) { delete b.mise; b.cran = 2; }
      if (vieux.game.result) { delete vieux.game.result.mise; delete vieux.game.result.reward; }
      for (const p of vieux.players) { delete p.stats.maxMise; p.stats.maxCran = 2; }
      const u = new Table(3, vieux); u.now = t.now;
      u.join('A').join('B').join('C');
      expect([u.s.phase, u.p('A').balance], etape).toEqual([etape, 1234]);
      if (etape !== 'auction') u.until('ranks').until('auction');
      u.bid('A', 50);
      expect(u.g.auction!.current).toBe(50);
      expect(u.s.players.every((p) => Number.isInteger(p.balance) && Number.isInteger(p.stats.maxMise))).toBe(true);
    }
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
    return t.bid('B', 50).until('ready').say('B', { t: 'go' }).until('vote');
  };
  it('ignore les doubles votes et le vote du joueur sur lui-même', () => {
    const t = played();
    t.say('B', { t: 'vote', ok: true }).say('A', { t: 'vote', ok: false }).say('A', { t: 'vote', ok: true });
    expect(t.g.votes).toEqual({ [t.id('A')]: false });
    expect(JSON.stringify(t.view('C').game!.vote)).not.toContain('false');
    t.say('C', { t: 'vote', ok: false }).until('result');
    expect(t.p('B').balance).toBe(475);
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
    t.bid('A', 50).until('ready').say('A', { t: 'go' }).until('vote');
    t.say('B', { t: 'vote', ok: true }).say('C', { t: 'vote', ok: false }).until('judge');
    expect(t.g.judgeId).toBe(t.id('B'));
  });
});

describe('déconnexions', () => {
  it('rend son identité, son score et ses cartes à un joueur qui revient', () => {
    const t = new Table().auction(['A', 'B'], ORAL);
    const cards = [...t.p('B').powers];
    t.p('B').balance = 700; t.bid('B', 50).until('ready').leave('B').wait(3000).join('B', 'B-retour');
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
    t.bid('B', 50).until('ready').leave('B').until('result');
    expect(t.p('B').balance).toBe(500);
  });
});

describe('pouvoirs', () => {
  const won = (...powers: string[]) => {
    const t = new Table().auction(['A', 'B', 'C'], ORAL);
    t.p('B').powers = powers as never;
    return t.bid('B', 50).until('ready');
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
    expect(b.p('B').balance).toBe(450);
    const c = won('double'); c.p('B').balance = 30; c.say('B', { t: 'power', power: 'double' }); vote(c, false);
    expect(c.p('B').balance).toBe(0);
  });
  it('blocage : trois secondes sans pouvoir enchérir', () => {
    const t = new Table().auction(['A', 'B', 'C'], ORAL);
    t.p('A').powers = ['blocage']; t.p('B').powers = [];
    t.say('A', { t: 'power', power: 'blocage', target: t.id('B') }).bid('B', 50);
    expect(t.g.auction!.history).toHaveLength(0);
    t.wait(3100).bid('B', 50);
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
  it('changement de programme : même difficulté, autre défi, même mise', () => {
    const t = won('change');
    t.say('B', { t: 'power', power: 'change' });
    expect(t.g.challenge!.title).not.toBe('T');
    expect(t.g.challenge!.difficulty).toBe(2);
    expect([t.g.mise, t.g.reward, t.s.phase]).toEqual([50, 400, 'ready']);
  });
  it('temps bonus : dix secondes de plus', () => {
    const t = won('temps');
    t.say('B', { t: 'go' }).say('B', { t: 'power', power: 'temps' });
    expect(t.s.phaseEndsAt! - t.s.phaseStartedAt).toBe(40_000);
  });
});
