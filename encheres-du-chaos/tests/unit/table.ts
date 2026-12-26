import { newRoom, Room } from '../../src/server/engine/room.ts';
import { seeded } from '../../src/server/engine/rng.ts';
import type { C2S, RoomView, S2C } from '../../src/shared/protocol.ts';
import type { RoomState } from '../../src/server/engine/state.ts';
import type { Challenge } from '../../src/shared/challenge.ts';

/** Une table de jeu avec horloge et hasard contrôlés. */
export class Table {
  now = 1_000_000;
  inbox = new Map<string, S2C[]>();
  closed = new Set<string>();
  room: Room;
  rng: () => number;
  constructor(seed = 1, state?: RoomState) {
    this.rng = seeded(seed);
    this.room = this.build(state ?? newRoom('TEST2', this.now));
  }
  private build(s: RoomState): Room {
    return new Room(s, {
      now: () => this.now, rng: this.rng,
      send: (id, m) => { const l = this.inbox.get(id) ?? []; l.push(JSON.parse(JSON.stringify(m)) as S2C); this.inbox.set(id, l); },
      close: (id) => { this.closed.add(id); }, changed: () => {}, photo: () => {},
    });
  }
  /** Simule un redémarrage du serveur : seul l'état sauvegardé survit. */
  reboot(): void { this.room = this.build(JSON.parse(JSON.stringify(this.room.s)) as RoomState); this.room.restore([]); }
  token = (n: string) => `jeton-secret-de-${n}`.padEnd(24, '-');
  join(n: string, conn = n) { this.room.connect(conn, { t: 'hello', role: 'player', token: this.token(n), name: n }); return this; }
  leave(n: string) { this.room.disconnect(n); return this; }
  say(n: string, m: C2S) { this.room.message(n, m); return this; }
  wait(ms: number) {
    const end = this.now + ms;
    for (;;) {
      const at = this.room.nextDeadline();
      if (at === null || at > end) break;
      this.now = Math.max(this.now, at); this.room.tick();
    }
    this.now = end; this.room.tick();
    return this;
  }
  view(n: string): RoomView { return (this.inbox.get(n) ?? []).filter((m) => m.t === 'state').at(-1)!.s; }
  errors(n: string): string[] { return (this.inbox.get(n) ?? []).filter((m) => m.t === 'error').map((m) => m.msg); }
  id(n: string): string { return this.room.s.players.find((p) => p.token === this.token(n))!.id; }
  p(n: string) { return this.room.s.players.find((p) => p.token === this.token(n))!; }
  get s() { return this.room.s; }
  get g() { return this.room.s.game!; }
  /** Avance jusqu'à une étape donnée. */
  until(phase: RoomState['phase'], max = 400) {
    for (let i = 0; i < max && this.s.phase !== phase; i++) this.wait(500);
    if (this.s.phase !== phase) throw new Error(`Étape ${phase} jamais atteinte (${this.s.phase})`);
    return this;
  }
  /** Lance une partie et amène la table aux enchères sur un défi choisi. */
  auction(names: string[], c: Partial<Challenge> & Pick<Challenge, 'body'>) {
    for (const n of names) this.join(n);
    this.say(names[0]!, { t: 'settings', patch: { events: false } }).say(names[0]!, { t: 'start' });
    return this.next(c);
  }
  next(c: Partial<Challenge> & Pick<Challenge, 'body'>) {
    this.until('reveal');
    this.g.challenge = { id: 'x', category: 'culture', title: 'T', brief: 'B', difficulty: 2, seconds: 30, reward: 400, minPlayers: 2, ...c };
    this.g.reward = this.g.baseReward = this.g.challenge.reward;
    return this.until('auction');
  }
  /** Assez d'étoiles pour que la limite de risque n'entre pas en jeu. */
  riches() { for (const p of this.s.players) p.balance = 9000; return this; }
  bid(n: string, cran: number) { return this.say(n, { t: 'bid', round: this.g.round, cran }); }
}
export const ORAL = { body: { kind: 'oral' as const, instructions: 'Fais un truc' } };
