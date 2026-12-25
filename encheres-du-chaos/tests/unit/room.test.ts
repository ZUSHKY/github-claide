import { describe, expect, it } from 'vitest';
import { newRoom } from '../../src/server/engine/room.ts';
import { ORAL, Table } from './table.ts';
import { FORMATS, RULES } from '../../src/shared/config.ts';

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

describe('enchères', () => {
  it('réussite : mise rendue, récompense, et 15 % des mises battues', () => {
    const t = new Table().auction(['A', 'B', 'C'], ORAL);
    t.bid('A', 100).bid('B', 250).say('A', { t: 'pass', round: 1 }).say('C', { t: 'pass', round: 1 }).until('ready');
    expect(t.p('B').balance).toBe(750);
    expect(t.p('A').balance).toBe(1000);
    t.say('B', { t: 'go' }).until('vote').say('A', { t: 'vote', ok: true }).say('C', { t: 'vote', ok: true }).until('result');
    expect(t.p('B').balance).toBe(1415);
    expect(t.g.result!).toMatchObject({ net: 415, pot: 15 });
    expect([t.p('A').balance, t.p('C').balance]).toEqual([985, 1000]);
  });
  it('miser 900 pour une récompense de 250 rapporte toujours en cas de réussite', () => {
    const play = (ok: boolean) => {
      const t = new Table().auction(['A', 'B', 'C'], { ...ORAL, reward: 250 });
      t.bid('A', 400).bid('B', 500).bid('A', 850).bid('B', 900).until('ready');
      expect(t.view('B').game!.stakes).toEqual({ win: 380, lose: 900 });
      expect([t.view('A').game!.side, t.view('C').game!.side]).toEqual([130, 0]);
      t.say('B', { t: 'go' }).until('vote').say('A', { t: 'vote', ok }).say('C', { t: 'vote', ok }).until('result');
      return ['A', 'B', 'C'].map((n) => t.p(n).balance);
    };
    expect(play(true)).toEqual([870, 1380, 1000]);
    expect(play(false)).toEqual([1130, 100, 1000]);
  });
  it('un défi annulé ne coûte rien à personne', () => {
    const t = new Table().auction(['A', 'B', 'C'], ORAL);
    t.bid('A', 300).bid('B', 600).until('ready').say('A', { t: 'skip' });
    expect(t.s.players.map((p) => p.balance)).toEqual([1000, 1000, 1000]);
  });
  it('à montant égal, le premier reçu gagne et le second est refusé', () => {
    const t = new Table().auction(['A', 'B', 'C'], ORAL);
    t.bid('B', 200).bid('C', 200);
    expect(t.g.auction!.leaderId).toBe(t.id('B'));
    expect(t.errors('C')).toHaveLength(1);
  });
  it('refuse les mises au-dessus du solde, sous le minimum, négatives, décimales ou d’une autre manche', () => {
    const t = new Table().auction(['A', 'B'], ORAL);
    t.bid('A', 1001).bid('A', 49).bid('A', -50).bid('A', 60.5).bid('A', NaN).say('A', { t: 'bid', round: 9, amount: 100 }).say('A', { t: 'bid', round: 1, amount: '500' as never });
    expect(t.g.auction!.history).toHaveLength(0);
    expect(t.errors('A')).toHaveLength(7);
    t.bid('A', 1000);
    expect(t.g.auction!.current).toBe(1000);
  });
  it('prolonge dans les 3 dernières secondes, sans dépasser 15 secondes au total', () => {
    const t = new Table().auction(['A', 'B'], ORAL);
    const planned = t.s.phaseEndsAt!;
    let amount = 50;
    t.bid('A', amount);
    expect(t.s.phaseEndsAt).toBe(planned);
    for (let i = 0; i < 40 && t.s.phase === 'auction'; i++) {
      t.wait(Math.max(0, t.s.phaseEndsAt! - t.now - 500));
      t.bid(i % 2 ? 'A' : 'B', (amount += 10));
    }
    t.wait(1000);
    expect(t.g.auction!.extendedMs).toBe(RULES.maxExtensionMs);
    expect(t.s.phaseStartedAt).toBeLessThanOrEqual(planned + RULES.maxExtensionMs + 5);
    expect(t.s.phase).toBe('hammer');
  });
  it('sans enchère, le défi est passé et personne ne perd rien', () => {
    const t = new Table().auction(['A', 'B'], ORAL);
    t.wait(RULES.auctionMs + 100);
    expect(t.s.phase).toBe('hammer');
    expect(t.g.result!.outcome).toBe('passed');
    t.wait(5000);
    expect(t.g.round).toBe(2);
    expect(t.s.players.map((p) => p.balance)).toEqual([1000, 1000]);
  });
  it('à l’aveugle, les montants adverses n’arrivent jamais sur les autres téléphones', () => {
    const t = new Table();
    t.auction(['A', 'B', 'C'], ORAL);
    t.g.auction!.blind = true;
    t.bid('A', 321).bid('B', 654).bid('A', 999);
    expect(JSON.stringify(t.view('C').game)).not.toMatch(/321|654/);
    expect(t.view('A').game!.auction!.mine).toBe(321);
    t.say('C', { t: 'pass', round: 1 }).until('hammer');
    expect(t.g.performerId).toBe(t.id('B'));
  });
});

describe('votes', () => {
  const played = () => {
    const t = new Table().auction(['A', 'B', 'C'], ORAL);
    return t.bid('B', 100).until('ready').say('B', { t: 'go' }).until('vote');
  };
  it('ignore les doubles votes et le vote du joueur sur lui-même', () => {
    const t = played();
    t.say('B', { t: 'vote', ok: true }).say('A', { t: 'vote', ok: false }).say('A', { t: 'vote', ok: true });
    expect(t.g.votes).toEqual({ [t.id('A')]: false });
    expect(JSON.stringify(t.view('C').game!.vote)).not.toContain('false');
    t.say('C', { t: 'vote', ok: false }).until('result');
    expect(t.p('B').balance).toBe(900);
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
    t.bid('A', 100).until('ready').say('A', { t: 'go' }).until('vote');
    t.say('B', { t: 'vote', ok: true }).say('C', { t: 'vote', ok: false }).until('judge');
    expect(t.g.judgeId).toBe(t.id('B'));
  });
});

describe('déconnexions', () => {
  it('rend son identité, son solde et ses cartes à un joueur qui revient', () => {
    const t = new Table().auction(['A', 'B'], ORAL);
    const cards = [...t.p('B').powers];
    t.bid('B', 300).until('ready').leave('B').wait(3000).join('B', 'B-retour');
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
  it('rend la mise si le gagnant a disparu', () => {
    const t = new Table().auction(['A', 'B'], ORAL);
    t.bid('B', 300).until('ready').leave('B').until('result');
    expect(t.p('B').balance).toBe(1000);
  });
});

describe('pouvoirs', () => {
  const won = (...powers: string[]) => {
    const t = new Table().auction(['A', 'B', 'C'], ORAL);
    t.p('B').powers = powers as never;
    return t.bid('B', 200).until('ready');
  };
  const vote = (t: Table, ok: boolean) => t.say('B', { t: 'go' }).until('vote').say('A', { t: 'vote', ok }).say('C', { t: 'vote', ok }).until('result');
  it('assurance : rembourse la moitié, une seule fois', () => {
    const t = won('assurance');
    t.say('B', { t: 'power', power: 'assurance' }).say('B', { t: 'power', power: 'assurance' });
    expect(t.p('B').powers).toEqual([]);
    vote(t, false);
    expect(t.p('B').balance).toBe(900);
  });
  it('double ou rien : double le gain, ou la perte dans la limite du solde', () => {
    const a = won('double'); a.say('B', { t: 'power', power: 'double' }); vote(a, true);
    expect(a.p('B').balance).toBe(1000 + 800);
    const b = won('double'); b.p('B').balance = 120; b.say('B', { t: 'power', power: 'double' }); vote(b, false);
    expect(b.g.result!.payouts[0]!.delta).toBe(-120);
    expect(b.p('B').balance).toBe(RULES.rescueFloor);
  });
  it('blocage : trois secondes sans pouvoir enchérir', () => {
    const t = new Table().auction(['A', 'B', 'C'], ORAL);
    t.p('A').powers = ['blocage']; t.p('B').powers = [];
    t.say('A', { t: 'power', power: 'blocage', target: t.id('B') }).bid('B', 100);
    expect(t.g.auction!.history).toHaveLength(0);
    t.wait(3100).bid('B', 100);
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
    expect([t.g.bid, t.g.reward, t.s.phase]).toEqual([200, 400, 'ready']);
  });
  it('temps bonus : dix secondes de plus', () => {
    const t = won('temps');
    t.say('B', { t: 'go' }).say('B', { t: 'power', power: 'temps' });
    expect(t.s.phaseEndsAt! - t.s.phaseStartedAt).toBe(40_000);
  });
});
