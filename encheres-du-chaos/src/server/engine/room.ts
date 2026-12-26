/**
 * Une salle. Seule source de vérité : tout ce qui touche aux points, aux chronomètres et aux résultats passe par ici.
 * Le moteur ne connaît ni le réseau ni l'horloge : l'hébergeur (Node ou Cloudflare) les lui fournit via `Io`.
 */
import {
  AVATARS, CATEGORY_IDS, EVENT_IDS, FORMATS, PHASE_MS, REACTIONS, RULES, DIFFICULTY, POWERS, isFormat,
  type AvatarId, type CategoryId, type Difficulty, type EventId, type PowerId,
} from '../../shared/config.ts';
import { AUDACE, departAt, miTemps, exigence, lossOf, pointsAt, viseMax } from '../../shared/audace.ts';
import { isDuel, validationOf, type Challenge } from '../../shared/challenge.ts';
import { CHALLENGES } from '../../shared/challenges/index.ts';
import { PROTOCOLE } from '../../shared/protocol.ts';
import type {
  C2S, ChallengeView, Fx, GameView, LiveView, Outcome, Payout, Phase, ResultView, Role, RoomView, S2C, Settings, StrokeMsg,
} from '../../shared/protocol.ts';
import { MISSION_IDS, MISSIONS, missionNeed, missionText, TARGETED, type MissionId } from '../../shared/missions.ts';
import { cleanName, cleanText, coins, matches, normalize, distance } from '../../shared/text.ts';
import { drawChallenge, kindKey } from './deck.ts';
import { answerOf, applyInput, compare, createSession, finalize, isSuccess, scoreLabel, specOf, viewOf, type GameSpec } from './games.ts';
import { drawPower, POWER_EFFECTS } from './powers.ts';
import { int, pick, shuffle, uid, type Rng } from './rng.ts';
import { emptyStats, type Auction, type Game, type Player, type RoomState } from './state.ts';

export interface Io {
  now(): number;
  rng: Rng;
  send(conn: string, m: S2C): void;
  close(conn: string): void;
  /** Appelé après chaque changement. `save` : l'état mérite d'être sauvegardé. */
  changed(save: boolean): void;
  /** Range (ou efface) un selfie, à part de l'état : il est lourd et change rarement. */
  photo(playerId: string, data: string | null): void;
}
export interface Conn { id: string; role: Role; token: string; playerId: string | null }

const LIVE_EVERY_MS = 250;
const NEEDS_HOST = new Set(['settings', 'customAdd', 'customDel', 'start', 'kick', 'host', 'pause', 'skip', 'end', 'again', 'shuffle', 'photoDel']);
const DEFAULTS: Settings = { format: 'rapide', categories: [...CATEGORY_IDS], voice: 'ensemble', powers: true, events: true, missions: true, mode: 'solo', teams: 2 };

export function newRoom(code: string, now: number, format?: unknown): RoomState {
  return {
    v: 2, code, createdAt: now, updatedAt: now, hostId: null, hostLostAt: null, players: [], banned: [],
    settings: { ...DEFAULTS, categories: [...CATEGORY_IDS], format: isFormat(format) ? format : 'rapide' },
    customs: [], customAuthor: null, seen: [],
    phase: 'lobby', phaseStartedAt: now, phaseEndsAt: null, frozenAt: null, game: null, gamesPlayed: 0,
  };
}

export class Room {
  conns = new Map<string, Conn>();
  private strokes: StrokeMsg[] = [];
  private liveAt: number | null = null;
  private lastReact = new Map<string, number>();
  private reading = new Set<string>();

  constructor(public s: RoomState, private io: Io, public photos = new Map<string, string>()) {
    // Une salle ouverte avant une mise à jour du jeu reçoit les réglages apparus depuis.
    s.settings = { ...DEFAULTS, ...s.settings };
    if (s.v !== 2) {
      s.v = 2; s.game = null;
      if (s.phase !== 'lobby') Object.assign(s, { phase: 'lobby', phaseEndsAt: null, frozenAt: null });
      for (const p of s.players) Object.assign(p, { balance: RULES.startPoints, stats: emptyStats(), ready: false, mission: null, powers: [] });
    }
    for (const p of s.players) { p.team ??= null; p.photo ??= 0; p.mission ??= null; }
  }
  get rng(): Rng { return this.io.rng; }

  // ─────────────────────────────── Connexions ───────────────────────────────

  /** Remet en place des connexions qui ont survécu à une mise en veille du serveur. */
  restore(conns: Conn[]): void {
    for (const c of conns) this.conns.set(c.id, c);
    if (this.s.game && this.s.phase !== 'podium' && !this.anyoneOnline() && this.s.frozenAt === null) {
      this.s.frozenAt = Math.min(this.io.now(), Math.max(this.s.updatedAt, this.s.phaseStartedAt));
    }
  }

  connect(connId: string, m: Extract<C2S, { t: 'hello' }>): Conn | null {
    const now = this.io.now();
    const refuse = (reason: Extract<S2C, { t: 'bye' }>['reason']) => { this.io.send(connId, { t: 'bye', reason }); this.io.close(connId); return null; };
    const token = String(m.token ?? '');
    if (token.length < 16 || token.length > 80) return refuse('gone');
    if (this.s.banned.includes(token)) return refuse('kicked');
    const role: Role = m.role === 'screen' || m.role === 'spectator' ? m.role : 'player';

    if (role !== 'player') {
      if ([...this.conns.values()].filter((c) => c.role !== 'player').length >= RULES.maxSpectators) return refuse('full');
      this.replaceOlder(token, role);
      const conn: Conn = { id: connId, role, token, playerId: null };
      this.conns.set(connId, conn);
      this.io.send(connId, { t: 'welcome', id: connId, role, protocole: PROTOCOLE });
      this.sendPhotos(connId); this.sendStrokes(connId);
      this.push(false);
      return conn;
    }

    let p = this.s.players.find((x) => x.token === token);
    if (!p || p.left) {
      if (this.active().length >= RULES.maxPlayers) return refuse('full');
      const name = this.freeName(cleanName(m.name) || 'Joueur', p?.id);
      const avatar = this.freeAvatar(m.avatar, p?.id);
      if (p) Object.assign(p, { left: false, name, avatar, ready: false });
      else {
        p = {
          id: uid(this.io.rng), token, name, avatar, joinedAt: now, ready: false, balance: RULES.startPoints,
          powers: [], stats: emptyStats(), left: false, team: null, photo: 0, mission: null,
        };
        if (this.s.game) {
          // Un retardataire entre avec le score le plus bas de la table.
          p.balance = Math.min(RULES.startPoints, ...this.active().map((x) => x.balance));
        }
        this.s.players.push(p);
      }
      if (this.s.settings.mode === 'equipes') {
        p.team = this.smallestTeam(p);
        const mate = this.mates(p).find((x) => x !== p);
        if (this.s.game && mate) p.balance = mate.balance;
      }
      if (this.s.game && this.inGame() && !p.mission) this.dealMission(p);
      this.fx({ k: 'join', name });
    }
    this.replaceOlder(token, 'player');
    const conn: Conn = { id: connId, role: 'player', token, playerId: p.id };
    this.conns.set(connId, conn);
    this.unfreeze(now);
    if (!this.s.hostId || !this.player(this.s.hostId)) this.s.hostId = p.id;
    if (this.s.hostId === p.id) this.s.hostLostAt = null;
    else this.checkHost(now);
    this.io.send(connId, { t: 'welcome', id: p.id, role: 'player', protocole: PROTOCOLE });
    this.sendPhotos(connId); this.sendStrokes(connId);
    this.push();
    return conn;
  }

  /** Un même appareil n'occupe jamais deux places : l'ancienne connexion est fermée. */
  private replaceOlder(token: string, role: Role): void {
    for (const c of [...this.conns.values()]) {
      if (c.token === token && c.role === role) {
        this.conns.delete(c.id);
        this.io.send(c.id, { t: 'bye', reason: 'replaced' });
        this.io.close(c.id);
      }
    }
  }

  disconnect(connId: string): void {
    const c = this.conns.get(connId);
    if (!c) return;
    this.conns.delete(connId);
    if (c.playerId && !this.online(c.playerId)) this.reading.delete(c.playerId);
    const now = this.io.now();
    if (c.playerId && c.playerId === this.s.hostId && !this.online(c.playerId)) this.s.hostLostAt = now;
    if (this.inGame() && !this.anyoneOnline() && this.s.frozenAt === null) this.s.frozenAt = now;
    else if (c.playerId) this.recheck();
    this.push();
  }

  private online(id: string): boolean { for (const c of this.conns.values()) if (c.playerId === id) return true; return false; }
  private anyoneOnline(): boolean { for (const c of this.conns.values()) if (c.playerId) return true; return false; }
  private inGame(): boolean { return this.s.game !== null && this.s.phase !== 'podium' && this.s.phase !== 'lobby'; }

  /** Reprend une partie figée en décalant tous les chronomètres de la durée d'absence. */
  private unfreeze(now: number): void {
    const { s } = this;
    if (s.frozenAt === null) return;
    const d = Math.max(0, now - s.frozenAt);
    s.frozenAt = null;
    s.phaseStartedAt += d;
    if (s.phaseEndsAt !== null) s.phaseEndsAt += d;
    const g = s.game;
    if (!g) return;
    for (const x of Object.values(g.sessions)) {
      x.startsAt += d; x.endsAt += d;
      if (x.data.game === 'reflex') x.data.goAt += d;
    }
    if (g.auction) for (const k of Object.keys(g.auction.blocked)) g.auction.blocked[k]! += d;
  }

  private checkHost(now: number): void {
    const { s } = this;
    if (s.hostLostAt === null || now < s.hostLostAt + RULES.hostGraceMs) return;
    const next = this.active().find((p) => this.online(p.id));
    if (next) this.setHost(next.id);
  }
  private setHost(id: string): void {
    this.s.hostId = id; this.s.hostLostAt = null;
    this.fx({ k: 'host', id });
  }

  // ─────────────────────────────── Joueurs ───────────────────────────────

  /** Ce qu'on peut savoir d'une salle avant d'y entrer. */
  summary() { return { ok: true, phase: this.s.phase, avatars: this.active().map((p) => p.avatar) }; }

  player(id: string | null | undefined): Player | null { return this.s.players.find((p) => p.id === id && !p.left) ?? null; }
  active(): Player[] { return this.s.players.filter((p) => !p.left); }
  private present(): Player[] { return this.active().filter((p) => this.online(p.id)); }

  // ─────────────────────────────── Équipes ───────────────────────────────

  private get teamMode(): boolean { return this.s.settings.mode === 'equipes'; }
  /** Les coéquipiers, soi compris. En solo : soi seul. */
  mates(p: Player): Player[] { return this.teamMode && p.team !== null ? this.active().filter((x) => x.team === p.team) : [p]; }
  sameTeam(a: Player, b: Player): boolean { return a === b || (this.teamMode && a.team !== null && a.team === b.team); }
  /** Tout mouvement de points passe par ici : une équipe partage un seul score. */
  credit(p: Player, delta: number): void {
    const v = Math.max(0, p.balance + delta);
    p.balance = v;
    for (const m of this.mates(p)) m.balance = v;
  }
  /** Les camps en présence : une équipe, ou un joueur seul. */
  private sidesOf(list: Player[]): Player[][] {
    const out: Player[][] = [];
    for (const p of list) { const t = out.find((x) => this.sameTeam(x[0]!, p)); if (t) t.push(p); else out.push([p]); }
    return out;
  }
  private smallestTeam(except?: Player): number {
    const n = Array.from({ length: this.s.settings.teams }, (_, t) => this.active().filter((p) => p !== except && p.team === t).length);
    return n.indexOf(Math.min(...n));
  }
  private fillTeams(all = false): void {
    for (const p of this.active()) if (all || p.team === null || p.team >= this.s.settings.teams) p.team = null;
    for (const p of all ? shuffle(this.io.rng, this.active()) : this.active()) if (p.team === null) p.team = this.smallestTeam(p);
  }
  private foes(p: Player): Player[] { return this.present().filter((x) => !this.sameTeam(x, p)); }

  // ─────────────────────────────── Missions secrètes ───────────────────────────────

  private dealMission(p: Player): void {
    const { settings, game } = this.s;
    if (!settings.missions || !game) { p.mission = null; return; }
    const foes = this.active().filter((x) => !this.sameTeam(x, p));
    const taken = new Set(this.active().filter((x) => x !== p).map((x) => x.mission?.id));
    const ok = MISSION_IDS.filter((m) => (m !== 'cartes' || settings.powers) && (!TARGETED.includes(m) || foes.length > 0));
    const free = ok.filter((m) => !taken.has(m));
    const id: MissionId = pick(this.io.rng, free.length ? free : ok);
    p.mission = { id, target: TARGETED.includes(id) ? pick(this.io.rng, foes).id : null, n: 0, need: missionNeed(id, game.totalRounds), done: false };
  }
  private note(p: Player | null | undefined, id: MissionId): void {
    const m = p?.mission;
    if (!m || m.done || m.id !== id) return;
    if (++m.n >= m.need) m.done = true;
  }
  private missionView(p: Player) {
    const m = p.mission;
    return m && { text: missionText(m.id, m.need, this.s.players.find((x) => x.id === m.target)?.name ?? 'un rival'), reward: MISSIONS[m.id].reward, done: m.done };
  }
  /** Fin de manche : fait avancer les missions qui dépendent de l'enchère et du résultat. */
  private noteRound(g: Game, outcome: Outcome): void {
    const a = g.auction;
    if (!a || outcome === 'cancelled') return;
    const tries = (id: string) => a.history.filter((b) => b.id === id).length;
    const winner = this.player(g.performerId);
    for (const p of this.active()) {
      const m = p.mission, mine = tries(p.id);
      if (m?.id === 'silence' && !m.done && a.eligible.includes(p.id)) { if (mine) m.n = 0; else this.note(p, 'silence'); }
      if (!winner || !mine || p === winner) continue;
      if (mine >= 2) this.note(p, 'bluff');
      if (m?.target === winner.id && g.cran >= 4) this.note(p, 'pousse');
    }
    if (!winner) return;
    this.note(winner, outcome === 'success' ? 'reussi' : 'rate');
    if (g.cran <= this.depart(g) + 1) this.note(winner, 'sage');
    if (winner.mission?.target && tries(winner.mission.target)) this.note(winner, 'souffle');
  }

  // ─────────────────────────────── Selfies ───────────────────────────────

  private setPhoto(p: Player, d: unknown): string | void {
    if (d === null) { if (!p.photo) return; this.photos.delete(p.id); p.photo = 0; }
    else {
      if (typeof d !== 'string' || d.length > RULES.maxPhotoChars || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(d)) return 'Cette photo n’a pas pu être envoyée.';
      this.photos.set(p.id, d); p.photo++;
    }
    const data = this.photos.get(p.id) ?? null;
    this.io.photo(p.id, data);
    for (const c of this.conns.values()) this.io.send(c.id, { t: 'photo', id: p.id, d: data });
    this.push();
  }
  private sendPhotos(connId: string): void { for (const [id, d] of this.photos) if (this.player(id)) this.io.send(connId, { t: 'photo', id, d }); }

  private freeName(name: string, self?: string): string {
    const taken = new Set(this.active().filter((p) => p.id !== self).map((p) => p.name.toLowerCase()));
    if (!taken.has(name.toLowerCase())) return name;
    for (let i = 2; ; i++) { const n = `${name.slice(0, 11)} ${i}`; if (!taken.has(n.toLowerCase())) return n; }
  }
  private freeAvatar(want: AvatarId | undefined, self?: string): AvatarId {
    const taken = new Set(this.active().filter((p) => p.id !== self).map((p) => p.avatar));
    if (want && AVATARS.includes(want) && !taken.has(want)) return want;
    return pick(this.io.rng, AVATARS.filter((a) => !taken.has(a)).concat(taken.size >= AVATARS.length ? [AVATARS[0]] : []));
  }

  /** Rang de chacun ; les ex æquo partagent leur place. */
  ranks(): Record<string, number> {
    const list = this.sidesOf(this.active()).sort((a, b) => b[0]!.balance - a[0]!.balance);
    const out: Record<string, number> = {};
    let rank = 1;
    list.forEach((side, i) => {
      if (i > 0 && list[i - 1]![0]!.balance !== side[0]!.balance) rank = i + 1;
      for (const p of side) out[p.id] = rank;
    });
    return out;
  }

  private removePlayer(p: Player, ban: boolean): void {
    const { s } = this;
    if (ban) s.banned.push(p.token);
    this.fx({ k: 'left', name: p.name });
    for (const c of [...this.conns.values()]) {
      if (c.playerId === p.id) { this.conns.delete(c.id); this.io.send(c.id, { t: 'bye', reason: ban ? 'kicked' : 'left' }); this.io.close(c.id); }
    }
    if (p.photo) { this.photos.delete(p.id); this.io.photo(p.id, null); p.photo = 0; }
    if (s.phase === 'lobby') s.players = s.players.filter((x) => x !== p);
    else p.left = true;
    // Une mission qui visait ce joueur devient impossible : on en donne une autre.
    if (this.inGame()) for (const x of this.active()) if (x.mission?.target === p.id && !x.mission.done) this.dealMission(x);
    if (s.hostId === p.id) {
      const next = this.present()[0] ?? this.active()[0];
      if (next) this.setHost(next.id); else s.hostId = null;
    }
    const g = s.game;
    if (g && this.inGame()) {
      if (g.auction && s.phase === 'auction') {
        g.auction.history = g.auction.history.filter((b) => b.id !== p.id);
        const best = this.bestBid(g.auction);
        g.auction.current = best?.cran ?? -1; g.auction.leaderId = best?.id ?? null;
      }
      if ((g.performerId === p.id || g.opponentId === p.id) && ['ready', 'challenge', 'vote', 'judge', 'hammer'].includes(s.phase)) {
        this.settle('cancelled', { note: `${p.name} a quitté la partie : aucun point perdu.` });
      } else this.recheck();
    }
  }

  // ─────────────────────────────── Messages ───────────────────────────────

  message(connId: string, m: C2S): void {
    const now = this.io.now();
    if (m.t === 'sync') { this.io.send(connId, { t: 'sync', c: Number(m.c) || 0, now }); return; }
    const conn = this.conns.get(connId);
    if (!conn || m.t === 'hello') return;
    this.tick();
    if (m.t === 'react') { this.react(conn, m.r, now); return; }
    const p = this.player(conn.playerId);
    if (!p) return;
    if (NEEDS_HOST.has(m.t) && this.s.hostId !== p.id) { this.error(connId, 'Seul l’hôte peut faire ça.'); return; }

    const refusal = this.handle(p, m, now);
    if (typeof refusal === 'string') this.error(connId, refusal);
  }

  private error(connId: string, msg: string): void { this.io.send(connId, { t: 'error', msg }); }

  private react(c: Conn, r: string, now: number): void {
    if (!REACTIONS.includes(r as never) || now - (this.lastReact.get(c.id) ?? 0) < 250) return;
    this.lastReact.set(c.id, now);
    this.fx({ k: 'react', id: c.playerId ?? '', r: r as never });
  }

  /** Renvoie un message d'erreur à afficher au joueur, ou rien. */
  private handle(p: Player, m: C2S, now: number): string | void {
    const { s } = this;
    const g = s.game;
    switch (m.t) {
      case 'leave': this.removePlayer(p, false); return this.push();
      case 'profile': {
        if (s.phase !== 'lobby') return 'Le profil se change dans le salon.';
        if (m.name !== undefined) p.name = this.freeName(cleanName(m.name) || p.name, p.id);
        if (m.avatar !== undefined) p.avatar = this.freeAvatar(m.avatar, p.id);
        return this.push();
      }
      case 'photo': return this.setPhoto(p, m.d);
      case 'photoDel': { const t = this.player(m.id); return t ? this.setPhoto(t, null) : undefined; }
      case 'team': {
        if (s.phase !== 'lobby' || !this.teamMode) return;
        const t = m.id && s.hostId === p.id ? this.player(m.id) : p;
        if (!t || !Number.isInteger(m.team) || m.team < 0 || m.team >= s.settings.teams) return;
        t.team = m.team;
        return this.push();
      }
      case 'shuffle': if (s.phase === 'lobby' && this.teamMode) { this.fillTeams(true); this.push(); } return;
      case 'reading': if (s.phase === 'lobby' && this.reading.has(p.id) !== (m.v === true)) { if (m.v) this.reading.add(p.id); else this.reading.delete(p.id); this.push(false); } return;
      case 'ready':
        if (s.phase === 'lobby') { p.ready = m.v === true; this.reading.delete(p.id); this.push(); }
        // Pendant l'introduction : « j'ai lu ma mission ». Quand tout le monde l'a dit, on n'attend plus.
        else if (s.phase === 'intro' && !p.ready) { p.ready = true; this.recheck(); this.push(); }
        return;
      case 'settings': return this.changeSettings(m.patch);
      case 'customAdd': return this.addCustom(p, m);
      case 'customDel': s.customs = s.customs.filter((c) => c.id !== m.id); return this.push();
      case 'start': return this.start();
      case 'kick': { const t = this.player(m.id); if (t && t !== p) { this.removePlayer(t, true); this.push(); } return; }
      case 'host': { const t = this.player(m.id); if (t && this.online(t.id)) { this.setHost(t.id); this.push(); } return; }
      case 'pause': return this.pause(m.v === true);
      case 'skip': return this.skip();
      case 'end': if (g && this.inGame()) { if (s.phase === 'missions') this.toPodium(); else this.finish(); this.push(); } return;
      case 'again': return this.again();
      case 'bid': return this.bid(p, m.round, m.cran, now);
      case 'pass': return this.pass(p, m.round);
      case 'power': return this.playPower(p, m.power, m.target, now);
      case 'opponent': {
        if (!g || s.phase !== 'ready' || g.performerId !== p.id || !g.challenge || !isDuel(g.challenge.body)) return;
        const t = this.player(m.id);
        if (!t || this.sameTeam(t, p) || !this.online(t.id)) return 'Choisis un adversaire connecté.';
        g.opponentId = t.id;
        return this.push();
      }
      case 'go': {
        if (!g || s.phase !== 'ready' || g.performerId !== p.id) return;
        if (isDuel(g.challenge!.body) && !g.opponentId) return 'Choisis d’abord ton adversaire.';
        this.toChallenge(); return this.push();
      }
      case 'finish': {
        if (!g || s.phase !== 'challenge' || g.performerId !== p.id || validationOf(g.challenge!.body) !== 'vote' || now < s.phaseStartedAt + 3000) return;
        this.endChallenge(); return this.push();
      }
      case 'input': {
        const x = g?.sessions[p.id];
        if (!g || !x || s.phase !== 'challenge' || !m.d) return;
        if (!applyInput(x, m.d, now, this.io.rng, RULES.challengeGraceMs)) return;
        this.sendTo(p.id, { t: 'session', s: viewOf(x) });
        if (Object.values(g.sessions).every((y) => y.done)) { this.shorten(now + 1300); this.push(); }
        else if (m.d.game === 'taps' || m.d.game === 'targets' || m.d.game === 'sequence' || m.d.game === 'pairs') this.pushSoon(now);
        else this.push(false);
        return;
      }
      case 'guess': return this.guess(p, m.text, now);
      case 'stroke': case 'clear': return this.draw(p, m, now);
      case 'choose': {
        if (!g || s.phase !== 'challenge' || g.challenge?.body.kind !== 'consensus' || now < s.phaseStartedAt) return;
        if (!this.player(m.id) || g.choices[p.id]) return;
        g.choices[p.id] = m.id;
        this.recheck(); return this.push();
      }
      case 'vote': {
        if (!g || s.phase !== 'vote' || typeof m.ok !== 'boolean') return;
        if (p.id === g.performerId || p.id === g.opponentId) return 'Tu ne peux pas voter pour ton propre défi.';
        if (p.id in g.votes) return 'Ton vote est déjà enregistré.';
        g.votes[p.id] = m.ok; p.stats.votes++;
        this.recheck(); return this.push();
      }
      case 'judge': {
        if (!g || s.phase !== 'judge' || g.judgeId !== p.id || typeof m.ok !== 'boolean') return;
        this.settle(m.ok ? 'success' : 'fail', { note: `Égalité des votes : ${p.name} a tranché.` });
        return this.push();
      }
    }
  }

  // ─────────────────────────────── Salon ───────────────────────────────

  private changeSettings(patch: Partial<Settings>): string | void {
    const { s } = this;
    if (s.phase !== 'lobby') return 'La configuration se change dans le salon.';
    const o = s.settings, x = patch ?? {};
    if (isFormat(x.format)) o.format = x.format;
    if (x.voice && ['ensemble', 'appel', 'muet'].includes(x.voice)) o.voice = x.voice;
    if (typeof x.powers === 'boolean') o.powers = x.powers;
    if (typeof x.events === 'boolean') o.events = x.events;
    if (typeof x.missions === 'boolean') o.missions = x.missions;
    if (x.teams === 2 || x.teams === 3 || x.teams === 4) o.teams = x.teams;
    if (x.mode === 'solo' || x.mode === 'equipes') o.mode = x.mode;
    if (o.mode === 'equipes') this.fillTeams(); else for (const p of this.active()) p.team = null;
    if (Array.isArray(x.categories)) {
      const c = CATEGORY_IDS.filter((k) => x.categories!.includes(k));
      if (!c.length) return 'Garde au moins une catégorie.';
      o.categories = c;
    }
    this.push();
  }

  private addCustom(p: Player, m: Extract<C2S, { t: 'customAdd' }>): string | void {
    const { s } = this;
    if (s.phase !== 'lobby') return 'Les défis s’ajoutent dans le salon.';
    if (s.customs.length >= 40) return '40 défis maison au maximum.';
    const title = cleanText(m.title, 40), text = cleanText(m.text, 240);
    if (title.length < 2 || text.length < 5) return 'Donne un titre et une consigne à ton défi.';
    const difficulty = ([1, 2, 3].includes(m.difficulty) ? m.difficulty : 1) as Difficulty;
    const category: CategoryId = CATEGORY_IDS.includes(m.category) && m.category !== 'mystere' ? m.category : 'amis';
    s.customs.push({
      id: `maison-${uid(this.io.rng, 6)}`, category, title, brief: text, difficulty,
      seconds: Math.min(180, Math.max(15, Math.round(Number(m.seconds) || 60))),
      reward: DIFFICULTY[difficulty].reward, minPlayers: 2,
      body: { kind: 'oral', instructions: text }, author: p.name,
    });
    this.push();
  }

  private start(): string | void {
    const { s } = this;
    if (s.phase !== 'lobby') return;
    if (this.present().length < RULES.minPlayers) return `Il faut au moins ${RULES.minPlayers} joueurs connectés.`;
    if (this.teamMode) {
      this.fillTeams();
      if (this.sidesOf(this.present()).length < 2) return 'Il faut au moins deux équipes avec un joueur connecté.';
    }
    this.reading.clear();
    // Les places vides ne bloquent pas la partie : un absent pourra revenir et retrouver la sienne.
    const totalRounds = FORMATS[s.settings.format].rounds;
    for (const p of this.active()) {
      Object.assign(p, { balance: RULES.startPoints, powers: [], stats: emptyStats(), ready: false });
      if (s.settings.powers) for (let i = 0; i < RULES.startingPowers; i++) p.powers.push(drawPower(this, this.io.rng));
    }
    s.game = {
      round: 0, totalRounds, used: [], recentCategories: [], recentKinds: [],
      eventBag: [], nextEventRound: int(this.io.rng, RULES.eventEveryMin, RULES.eventEveryMax),
      previousRanks: {}, pauseAsked: false, paused: false, awards: null, missions: null, ...blankRound(),
    };
    for (const p of this.active()) p.mission = null;
    for (const p of this.active()) this.dealMission(p);
    this.enter('intro', PHASE_MS.intro);
    this.push();
  }

  private again(): void {
    const { s } = this;
    if (s.phase !== 'podium') return;
    s.players = s.players.filter((p) => !p.left);
    for (const p of s.players) Object.assign(p, { ready: false, balance: RULES.startPoints, powers: [], mission: null });
    if (this.teamMode) this.fillTeams();
    s.game = null;
    this.enter('lobby', null);
    this.push();
  }

  // ─────────────────────────────── Déroulé ───────────────────────────────

  private enter(phase: Phase, ms: number | null, from = this.io.now()): void {
    this.s.phase = phase; this.s.phaseStartedAt = from; this.s.phaseEndsAt = ms === null ? null : from + ms;
  }
  private shorten(at: number): void { if (this.s.phaseEndsAt === null || at < this.s.phaseEndsAt) this.s.phaseEndsAt = at; }

  /** Prochain instant où `tick` doit être appelé. */
  nextDeadline(): number | null {
    const { s } = this;
    const d: number[] = [];
    if (this.liveAt !== null) d.push(this.liveAt);
    if (s.frozenAt === null && s.phaseEndsAt !== null) d.push(s.phaseEndsAt + (s.phase === 'challenge' ? RULES.challengeGraceMs : 0));
    if (s.hostLostAt !== null && this.present().length) d.push(s.hostLostAt + RULES.hostGraceMs);
    return d.length ? Math.min(...d) : null;
  }

  tick(): void {
    const now = this.io.now();
    const { s } = this;
    let changed = false;
    if (s.hostLostAt !== null) { const before = s.hostId; this.checkHost(now); changed = before !== s.hostId; }
    for (let i = 0; i < 20 && s.frozenAt === null && s.phaseEndsAt !== null; i++) {
      if (now < s.phaseEndsAt + (s.phase === 'challenge' ? RULES.challengeGraceMs : 0)) break;
      this.advance(); changed = true;
    }
    if (changed) this.push();
    else if (this.liveAt !== null && now >= this.liveAt) this.push(false);
  }

  /** L'étape en cours est terminée : passe à la suivante. */
  private advance(): void {
    const g = this.s.game;
    if (!g) { this.s.phaseEndsAt = null; return; }
    switch (this.s.phase) {
      case 'intro': return this.beginRound();
      case 'cap': return this.toReveal();
      case 'event': return g.event === 'battle' ? this.startBattle() : this.toReveal();
      case 'reveal': return this.toAuction();
      case 'auction': return this.toHammer();
      case 'hammer': return g.performerId ? this.toReady() : this.afterRound(true);
      case 'ready': {
        if (!this.online(g.performerId!)) return this.settle('cancelled', { note: 'Le gagnant est introuvable : aucun point perdu.' });
        return this.toChallenge();
      }
      case 'challenge': return this.endChallenge();
      case 'vote': return this.closeVote();
      case 'judge': return this.settle('cancelled', { note: 'Égalité non tranchée : aucun point perdu.' });
      case 'result': return this.afterRound(false);
      case 'ranks': {
        if (g.pauseAsked || g.paused) { g.paused = true; g.pauseAsked = false; this.s.phaseEndsAt = null; return; }
        return this.beginRound();
      }
      case 'missions': return this.toPodium();
      default: this.s.phaseEndsAt = null;
    }
  }

  private afterRound(passed: boolean): void {
    const g = this.s.game!;
    if (g.round >= g.totalRounds) return this.finish();
    if (passed && !g.pauseAsked) return this.beginRound();
    this.enter('ranks', PHASE_MS.ranks);
  }

  private pause(v: boolean): void {
    const g = this.s.game;
    if (!g || !this.inGame()) return;
    if (v) {
      if (this.s.phase === 'ranks') { g.paused = true; this.s.phaseEndsAt = null; } else g.pauseAsked = true;
    } else {
      g.pauseAsked = false;
      if (g.paused) { g.paused = false; this.beginRound(); }
    }
    this.push();
  }

  private skip(): string | void {
    const { s } = this;
    if (!this.inGame()) return;
    if (['ready', 'challenge', 'vote', 'judge'].includes(s.phase)) {
      this.settle('cancelled', { note: s.game!.event === 'battle' ? 'L’hôte a passé le battle royale.' : 'L’hôte a passé ce défi : aucun point perdu.' });
    } else if (s.phase === 'auction') return 'Laisse les enchères se terminer.';
    else if (s.game!.paused) return this.pause(false);
    else this.advance();
    this.push();
  }

  private beginRound(): void {
    const g = this.s.game!;
    Object.assign(g, blankRound());
    g.round++; g.paused = false;
    g.previousRanks = this.ranks();
    this.strokes = [];
    g.event = this.drawEvent(g);
    if (g.event !== 'battle') this.setChallenge(g, this.draw_(g, g.event === 'jackpot' ? { difficulty: 3, noMystery: true } : {}));
    if (g.event === 'bonus') for (const side of this.sidesOf(this.active())) this.credit(side[0]!, RULES.bonusPoints);
    if (this.tournant(g)) this.enter('cap', PHASE_MS.cap);
    else if (g.event) this.enter('event', PHASE_MS.event);
    else this.toReveal();
  }

  /** Cran de départ des enchères de cette manche. */
  private depart(g: Game): number { return departAt(g.round, g.totalRounds); }
  /** Première manche de la seconde moitié : on annonce que ça se corse. */
  private tournant(g: Game): boolean { return g.round === miTemps(g.totalRounds) + 1; }

  private drawEvent(g: Game): EventId | null {
    // L'annonce de mi-partie se suffit : l'événement prévu attend la manche suivante.
    if (this.tournant(g) || !this.s.settings.events || g.round < g.nextEventRound) return null;
    g.nextEventRound = g.round + int(this.io.rng, RULES.eventEveryMin, RULES.eventEveryMax);
    const n = this.sidesOf(this.active()).length;
    const ok = (e: EventId) => e !== 'interdit' || n >= 3 || (this.teamMode && n >= 2);
    let i = g.eventBag.findIndex(ok);
    if (i < 0) { g.eventBag = shuffle(this.io.rng, EVENT_IDS); i = g.eventBag.findIndex(ok); }
    return g.eventBag.splice(i, 1)[0]!;
  }

  private draw_(g: Game, more: { difficulty?: Difficulty; noMystery?: boolean; exclude?: (c: Challenge) => boolean }): Challenge {
    return drawChallenge({
      settings: this.s.settings, customs: this.s.customs, used: g.used, seen: this.s.seen,
      recentCategories: g.recentCategories, recentKinds: g.recentKinds,
      players: Math.max(this.present().length, 2), round: g.round, totalRounds: g.totalRounds, rng: this.io.rng, ...more,
    });
  }

  private setChallenge(g: Game, c: Challenge): void {
    g.challenge = c;
    g.used.push(c.id);
    this.s.seen = [...this.s.seen.filter((x) => x !== c.id), c.id].slice(-120);
    g.recentCategories.push(c.category); g.recentKinds.push(kindKey(c));
    g.baseReward = g.event === 'jackpot' ? RULES.jackpotReward : c.reward;
    g.reward = g.event === 'inflation' ? g.baseReward * 2 : g.baseReward;
  }

  private toReveal(): void {
    this.enter('reveal', this.s.game!.challenge!.category === 'mystere' ? PHASE_MS.revealMystery : PHASE_MS.reveal);
  }

  // ─────────────────────────────── Enchères ───────────────────────────────

  private toAuction(): void {
    const g = this.s.game!;
    g.auction = {
      blind: g.event === 'aveugle', current: -1, leaderId: null, history: [], passed: [], used: {},
      eligible: this.eligible(g), extendedMs: 0, blocked: {}, blockedOnce: [],
    };
    this.enter('auction', RULES.auctionMs);
    this.recheck();
  }

  private eligible(g: Game): string[] {
    const all = this.active();
    if (g.event !== 'interdit') return all.map((p) => p.id);
    const ranks = this.ranks();
    const sides = this.sidesOf(all).sort((a, b) => ranks[b[0]!.id]! - ranks[a[0]!.id]!);
    const last = Math.min(3, Math.max(1, Math.floor(sides.length / 2)));
    const limit = ranks[sides[last - 1]![0]!.id]!;
    return all.filter((p) => ranks[p.id]! >= limit).map((p) => p.id);
  }

  private bestBid(a: Auction): { id: string; cran: number } | null {
    // Le premier arrivé garde l'avantage à audace égale.
    return a.history.reduce<{ id: string; cran: number } | null>((m, b) => (!m || b.cran > m.cran ? b : m), null);
  }

  private bid(p: Player, round: number, cran: number, now: number): string | void {
    const { s } = this;
    const g = s.game, a = g?.auction;
    if (!g || !a || s.phase !== 'auction' || g.round !== round) return 'Trop tard, les enchères sont closes.';
    if (!a.eligible.includes(p.id)) return 'Tu ne peux pas enchérir pendant cette manche.';
    if (a.passed.includes(p.id)) return 'Tu as déjà passé.';
    if ((a.blocked[p.id] ?? 0) > now) return 'Tu es bloqué !';
    if (typeof cran !== 'number' || !Number.isInteger(cran) || cran < 0 || cran > AUDACE.max) return 'Surenchère invalide.';
    const depart = this.depart(g);
    if (cran < depart) return `Les enchères démarrent au cran ${depart}.`;
    // La règle d'or, à découvert comme à l'aveugle : trois mises par personne et par manche.
    if ((a.used[p.id] ?? 0) >= AUDACE.essais) return `Tu as utilisé tes ${AUDACE.essais} mises pour cette manche.`;
    if (!this.peutViser(g, p, cran)) return `Pas assez d’étoiles : tu peux viser ${coins(viseMax(p.balance))} points au maximum.`;
    if (a.blind) {
      const avant = a.history.findIndex((b) => b.id === p.id);
      if (a.history[avant]?.cran === cran) return 'C’est déjà ton choix secret.';
      // Changer d'avis remplace le choix scellé, et coûte une mise.
      if (avant >= 0) a.history.splice(avant, 1);
    } else {
      if (a.leaderId === p.id) return 'Tu es déjà en tête.';
      const leader = this.player(a.leaderId);
      if (leader && this.sameTeam(leader, p)) return 'Ton équipe est déjà en tête.';
      if (cran <= a.current) return 'Quelqu’un a été plus rapide : l’audace est montée.';
      // Avant la première surenchère, on peut prendre le défi tel quel (cran de départ) ou monter de 1 ou 2.
      if (cran - (a.current < 0 ? depart - 1 : a.current) > Math.max(...AUDACE.pas)) return `Une mise monte de ${Math.max(...AUDACE.pas)} crans au maximum.`;
    }
    if (!a.history.length && !a.blind) this.note(p, 'ouvre');
    if (!a.blind && a.current >= 0 && cran - a.current >= 3) this.note(p, 'saut');
    if (s.phaseEndsAt! - now <= RULES.snipeWindowMs) this.note(p, 'sursaut');
    a.history.push({ id: p.id, cran, at: now });
    a.used[p.id] = (a.used[p.id] ?? 0) + 1;
    p.stats.bids++; p.stats.maxCran = Math.max(p.stats.maxCran, cran);
    if (!a.blind) {
      a.current = cran; a.leaderId = p.id;
      if (s.phaseEndsAt! - now <= RULES.snipeWindowMs) this.extendAuction(now + RULES.snipeAddMs);
      this.fx({ k: 'bid', id: p.id, cran });
    }
    this.recheck();
    this.push();
  }

  /** Repousse la fin des enchères, sans jamais dépasser le plafond de prolongation. */
  extendAuction(until: number): void {
    const { s } = this;
    const a = s.game!.auction!;
    const add = Math.min(until - s.phaseEndsAt!, RULES.maxExtensionMs - a.extendedMs);
    if (add <= 0) return;
    s.phaseEndsAt! += add; a.extendedMs += add;
    this.fx({ k: 'extend', ms: add });
  }

  private pass(p: Player, round: number): string | void {
    const g = this.s.game, a = g?.auction;
    if (!g || !a || this.s.phase !== 'auction' || g.round !== round || a.passed.includes(p.id) || !a.eligible.includes(p.id)) return;
    if (!a.blind && a.leaderId === p.id) return 'Tu es en tête : impossible de passer.';
    if (a.blind && a.history.some((b) => b.id === p.id)) return 'Ton choix secret est déjà scellé.';
    a.passed.push(p.id); p.stats.passes++;
    this.recheck();
    this.push();
  }

  /** Assez d'étoiles pour ce cran ? Le cran de départ, lui, est ouvert à tous. */
  private peutViser(g: Game, p: Player, cran: number): boolean {
    return cran <= this.depart(g) || pointsAt(g.reward, cran) <= viseMax(p.balance);
  }

  /** Quelqu'un peut-il encore changer l'issue de l'enchère ? */
  private auctionOver(g: Game): boolean {
    const a = g.auction!;
    if (!a.blind && a.current >= AUDACE.max) return true;
    const leader = this.player(a.leaderId);
    return !this.present().some((p) =>
      a.eligible.includes(p.id) && !a.passed.includes(p.id)
      && (a.blind ? !a.history.some((b) => b.id === p.id) : !(leader && this.sameTeam(leader, p)) && (a.used[p.id] ?? 0) < AUDACE.essais
        && this.peutViser(g, p, a.current < 0 ? this.depart(g) : a.current + 1)));
  }

  private toHammer(): void {
    const g = this.s.game!, a = g.auction!;
    const best = this.bestBid(a);
    const winner = this.player(best?.id);
    this.enter('hammer', PHASE_MS.hammer);
    if (!best || !winner) { this.pay('passed', {}); return; }
    a.current = best.cran; a.leaderId = winner.id;
    g.performerId = winner.id; g.cran = best.cran;
    winner.stats.won++;
  }

  // ─────────────────────────────── Pouvoirs ───────────────────────────────

  private playPower(p: Player, power: PowerId, targetId: string | undefined, now: number): string | void {
    const g = this.s.game;
    if (!g || !this.inGame() || !Object.hasOwn(POWERS, power)) return;
    const i = p.powers.indexOf(power);
    if (i < 0) return 'Tu n’as plus cette carte.';
    const ctx = { room: this as Room, g, p, target: this.player(targetId), now };
    const no = POWER_EFFECTS[power].refuse(ctx);
    if (no) return no;
    const effect = POWER_EFFECTS[power];
    p.powers.splice(i, 1); p.stats.powers++; this.note(p, 'cartes');
    const victim = effect.victim?.(ctx) ?? null;
    const mirror = victim ? victim.powers.indexOf('miroir') : -1;
    if (victim && mirror >= 0) {
      victim.powers.splice(mirror, 1); victim.stats.powers++; this.note(victim, 'cartes');
      if (effect.mirrored) effect.mirrored(ctx); else effect.apply({ ...ctx, p: victim, target: p });
    } else effect.apply(ctx);
    this.fx({ k: 'power', id: p.id, power, ...(victim ? { target: victim.id } : {}), ...(mirror >= 0 ? { mirror: true } : {}) });
    this.push();
  }

  /** Durée du défi au cran atteint. */
  seconds(g: Game): number { return exigence(g.challenge!, g.cran).seconds; }

  addTime(ms: number): void {
    const { s } = this, g = s.game!;
    // Un défi en cours garde toujours au moins cinq secondes.
    if (s.phase === 'challenge' && ms < 0) ms = Math.min(0, Math.max(ms, 5000 - (s.phaseEndsAt! - this.io.now())));
    g.bonusMs += ms;
    if (s.phase !== 'challenge') return;
    s.phaseEndsAt! += ms;
    for (const x of Object.values(g.sessions)) x.endsAt += ms;
  }

  swapChallenge(): void {
    const g = this.s.game!, old = g.challenge!;
    const reward = { reward: g.reward, baseReward: g.baseReward };
    this.setChallenge(g, this.draw_(g, { difficulty: old.difficulty, exclude: (c) => c.id === old.id }));
    Object.assign(g, reward);
    g.opponentId = null;
    this.toReady();
  }

  private giveCard(p: Player, cards: ResultView['cards']): void {
    if (!this.s.settings.powers || p.powers.length >= RULES.maxHand) return;
    const power = drawPower(this, this.io.rng);
    p.powers.push(power); cards.push({ id: p.id, power });
  }

  // ─────────────────────────────── Défi ───────────────────────────────

  private toReady(): void {
    const g = this.s.game!;
    if (isDuel(g.challenge!.body)) {
      const foes = this.foes(this.player(g.performerId)!);
      if (foes.length === 1) g.opponentId = foes[0]!.id;
    }
    this.enter('ready', PHASE_MS.ready);
  }

  private toChallenge(): void {
    const g = this.s.game!, c = g.challenge!;
    if (isDuel(c.body) && !this.player(g.opponentId)) {
      const foes = this.foes(this.player(g.performerId)!);
      if (!foes.length) return this.settle('cancelled', { note: 'Aucun adversaire disponible : aucun point perdu.' });
      g.opponentId = pick(this.io.rng, foes).id;
    }
    const start = this.io.now() + RULES.countdownMs;
    const voulu = exigence(c, g.cran);
    const ms = Math.max(3000, voulu.seconds * 1000 + g.bonusMs);
    const spec = specOf(c.body);
    if (spec) this.openSessions(g, spec, start, ms, [g.performerId!, ...(g.opponentId ? [g.opponentId] : [])], voulu.goal);
    if (c.body.kind === 'drawGuess') g.word = pick(this.io.rng, c.body.words);
    this.enter('challenge', ms, start);
  }

  private openSessions(g: Game, spec: GameSpec, start: number, ms: number, ids: string[], goal?: number): void {
    const first = createSession(spec, start, ms, this.io.rng, goal);
    for (const id of ids) g.sessions[id] = structuredClone(first);
  }

  private startBattle(): void {
    const g = this.s.game!, { rng } = this.io;
    const everyone = this.present().map((p) => p.id);
    if (everyone.length < 2) return this.afterRound(false);
    const options = (['targets', 'calc', 'taps', 'pairs', 'sequence', 'reflex', 'quiz'] as const).filter((x) => !g.recentKinds.slice(-3).includes(x));
    const game = pick(rng, options);
    g.recentKinds.push(game);
    let spec: GameSpec, ms: number;
    if (game === 'quiz') {
      const quizzes = CHALLENGES.filter((c) => c.body.kind === 'quiz' && !g.used.includes(c.id) && (!this.depart(g) || c.difficulty > 1));
      const picked = shuffle(rng, quizzes.length >= 5 ? quizzes : CHALLENGES.filter((c) => c.body.kind === 'quiz')).slice(0, 5);
      // Ces quiz ne ressortiront pas dans la partie : leurs questions viennent d'être vues.
      g.used.push(...picked.map((c) => c.id));
      spec = { game, need: 5, questions: picked.map((c) => pick(rng, c.body.kind === 'quiz' ? c.body.questions : [])) };
      ms = 60_000;
    } else {
      const level = game === 'sequence' || this.depart(g) ? 3 : 2;
      spec = { game, level }; ms = { targets: 20, calc: 30, taps: 10, pairs: 45, sequence: 60, reflex: 40 }[game] * 1000;
    }
    const start = this.io.now() + RULES.countdownMs;
    this.openSessions(g, spec, start, ms, everyone);
    this.enter('challenge', ms, start);
  }

  private endChallenge(): void {
    const g = this.s.game!;
    for (const x of Object.values(g.sessions)) finalize(x);
    if (g.event === 'battle') return this.settle('battle');
    const body = g.challenge!.body;
    const mine = g.sessions[g.performerId!];
    if (mine) {
      const theirs = g.opponentId ? g.sessions[g.opponentId] : null;
      if (theirs) {
        const c = compare(mine, theirs);
        return c === 0 ? this.settle('cancelled', { note: 'Égalité parfaite : aucun point perdu.' }) : this.settle(c < 0 ? 'success' : 'fail');
      }
      return this.settle(isSuccess(mine) ? 'success' : 'fail', { answer: answerOf(mine) });
    }
    if (body.kind === 'drawGuess') {
      const hit = g.guesses.find((x) => x.ok);
      return this.settle(hit ? 'success' : 'fail', { answer: g.word, ...(hit ? { note: `Trouvé par ${this.player(hit.id)?.name ?? 'un joueur'}` } : {}) });
    }
    if (body.kind === 'consensus') {
      const mineChoice = g.choices[g.performerId!];
      const tally: Record<string, number> = {};
      for (const [id, c] of Object.entries(g.choices)) if (id !== g.performerId) tally[c] = (tally[c] ?? 0) + 1;
      const top = Math.max(0, ...Object.values(tally));
      if (!top) return this.settle('cancelled', { note: 'Personne n’a répondu : aucun point perdu.' });
      const names = Object.keys(tally).filter((k) => tally[k] === top).map((k) => this.player(k)?.name ?? '?');
      return this.settle(mineChoice && tally[mineChoice] === top ? 'success' : 'fail', { answer: `Choix du groupe : ${names.join(' et ')} (${top} voix)` });
    }
    this.toVote();
  }

  private voters(g: Game): Player[] { return this.present().filter((p) => p.id !== g.performerId && p.id !== g.opponentId); }

  private toVote(): void {
    const g = this.s.game!;
    if (!this.voters(g).length) return this.settle('cancelled', { note: 'Personne pour juger : aucun point perdu.' });
    this.enter('vote', PHASE_MS.vote);
  }

  private tally(g: Game): { yes: number; no: number } {
    const v = Object.values(g.votes);
    return { yes: v.filter(Boolean).length, no: v.filter((x) => !x).length };
  }

  private closeVote(): void {
    const g = this.s.game!;
    const { yes, no } = this.tally(g);
    if (yes !== no) return this.settle(yes > no ? 'success' : 'fail');
    const eligible = this.voters(g);
    const judge = eligible.find((p) => p.id === this.s.hostId) ?? eligible[0];
    if (!judge) return this.settle('cancelled', { note: 'Personne pour trancher : aucun point perdu.' });
    g.judgeId = judge.id;
    this.enter('judge', PHASE_MS.judge);
  }

  /** Un joueur a agi, est parti ou s'est déconnecté : l'étape en cours peut-elle se terminer ? */
  private recheck(): void {
    const { s } = this, g = s.game, now = this.io.now();
    if (!g || s.frozenAt !== null) return;
    if (s.phase === 'intro' && this.present().every((p) => p.ready)) this.shorten(now + 600);
    if (s.phase === 'auction' && this.auctionOver(g)) this.shorten(now + 1100);
    else if (s.phase === 'vote') {
      const v = this.voters(g);
      if (!v.length || v.every((p) => p.id in g.votes)) this.shorten(now + 700);
    } else if (s.phase === 'judge' && !this.online(g.judgeId!)) this.closeVote();
    else if (s.phase === 'challenge' && g.challenge?.body.kind === 'consensus' && this.present().every((p) => g.choices[p.id])) this.shorten(now + 700);
  }

  /** En équipe, on dessine pour les siens ; si personne n'est là pour deviner, tout le monde peut. */
  private canGuess(g: Game, p: Player): boolean {
    const w = this.player(g.performerId);
    if (!w || w === p) return false;
    const mates = this.mates(w).filter((x) => x !== w && this.online(x.id));
    return !mates.length || mates.includes(p);
  }

  private guess(p: Player, raw: string, now: number): string | void {
    const { s } = this, g = s.game;
    if (!g || s.phase !== 'challenge' || g.challenge?.body.kind !== 'drawGuess' || p.id === g.performerId || now < s.phaseStartedAt) return;
    if (!this.canGuess(g, p)) return 'En équipe, seuls les coéquipiers du dessinateur devinent.';
    if (g.guesses.some((x) => x.ok)) return;
    const text = cleanText(raw, 40);
    if (!text) return;
    const ok = matches(text, [g.word!]);
    g.guesses.push({ id: p.id, text, ok });
    if (g.guesses.length > 60) g.guesses.shift();
    if (ok) { this.fx({ k: 'guess', id: p.id, ok }); this.shorten(now + 1200); this.push(); return; }
    this.push(false);
    if (distance(normalize(text), normalize(g.word!)) <= 2) return 'Tout près !';
  }

  private draw(p: Player, m: Extract<C2S, { t: 'stroke' | 'clear' }>, now: number): void {
    const { s } = this, g = s.game;
    if (!g || s.phase !== 'challenge' || p.id !== g.performerId || now < s.phaseStartedAt - 100) return;
    if (!['drawGuess', 'drawFree'].includes(g.challenge?.body.kind ?? '')) return;
    if (m.t === 'clear') { this.strokes = []; this.relay({ t: 'clear' }, p.id); return; }
    const x = m.s;
    if (!x || !Array.isArray(x.p) || x.p.length > 400 || this.strokes.length > 6000 || !x.p.every((v) => Number.isFinite(v))) return;
    const clean: StrokeMsg = { c: Math.min(5, Math.max(0, x.c | 0)), w: Math.min(3, Math.max(0, x.w | 0)), n: x.n === true, p: x.p.map((v) => Math.round(Math.min(1000, Math.max(0, v)))) };
    this.strokes.push(clean);
    this.relay({ t: 'stroke', s: clean }, p.id);
  }
  private relay(m: S2C, except: string): void { for (const c of this.conns.values()) if (c.playerId !== except) this.io.send(c.id, m); }
  private sendStrokes(connId: string): void { if (this.strokes.length) this.io.send(connId, { t: 'strokes', all: this.strokes }); }

  // ─────────────────────────────── Résultats ───────────────────────────────

  /** Points visés par le candidat, cartes et événements compris. */
  private points(g: Game): number { return pointsAt(g.reward, g.cran) * (g.doubled ? 2 : 1); }
  /** Ce que le candidat gagne ou perd, dans les deux cas. */
  private stakes(g: Game): { win: number; lose: number } {
    const win = this.points(g);
    return { win, lose: g.insured ? 0 : Math.min(lossOf(win), this.player(g.performerId)?.balance ?? 0) };
  }

  private settle(outcome: Outcome, more: { answer?: string | null; note?: string } = {}): void {
    if (this.s.game!.result) return;
    this.pay(outcome, more);
    this.enter('result', PHASE_MS.result);
  }

  /** Donne ou retire les points. `g.result` garantit qu'une manche n'est payée qu'une seule fois. */
  private pay(outcome: Outcome, more: { answer?: string | null; note?: string }): void {
    const { s } = this, g = s.game!;
    if (g.result) return;
    const p = s.players.find((x) => x.id === g.performerId) ?? null;
    const payouts: Payout[] = [];
    const cards: ResultView['cards'] = [];
    let net = 0;
    const give = (id: string, delta: number, reason: string) => {
      const x = s.players.find((y) => y.id === id);
      if (!x || !delta) return;
      this.credit(x, delta);
      payouts.push({ id, delta, reason });
    };

    if (outcome === 'success' && p) {
      net = this.stakes(g).win;
      give(p.id, net, 'Défi réussi');
      p.stats.success++; p.stats.biggestGain = Math.max(p.stats.biggestGain, net);
      const hit = g.guesses.find((x) => x.ok);
      const finder = this.player(hit?.id);
      if (hit && !(finder && this.sameTeam(finder, p))) give(hit.id, RULES.guessBounty, 'Mot trouvé');
      if (g.challenge!.difficulty === 3 || g.challenge!.category === 'mystere') this.giveCard(p, cards);
    } else if (outcome === 'fail' && p) {
      net = -this.stakes(g).lose;
      p.stats.fail++;
      give(p.id, net, 'Défi raté');
      if (g.opponentId) give(g.opponentId, RULES.duelBounty, 'Duel gagné');
    }

    let scores: LiveView[] | null = null;
    if (Object.keys(g.sessions).length > 1) {
      const order = Object.keys(g.sessions).filter((id) => this.player(id)).sort((a, b) => compare(g.sessions[a]!, g.sessions[b]!));
      scores = order.map((id) => this.live(id, g));
      if (outcome === 'battle') {
        // En équipe, seul le meilleur de chaque camp rapporte : les équipes inégales restent à armes égales.
        const sides = this.sidesOf(order.map((id) => this.player(id)!)).map((x) => x[0]!.id);
        const prizes = sides.length <= 3 ? [300, 150] : [300, 200, 100];
        let rank = 0;
        sides.forEach((id, i) => {
          if (i > 0 && compare(g.sessions[sides[i - 1]!]!, g.sessions[id]!) !== 0) rank = i;
          if (g.sessions[id]!.score <= 0) return;
          give(id, prizes[rank] ?? 50, rank === 0 ? 'Vainqueur du battle' : rank < prizes.length ? `${rank + 1}e place` : 'Participation');
          if (rank === 0) { const w = this.player(id); if (w) this.giveCard(w, cards); }
        });
      }
    }
    this.noteRound(g, outcome);
    if (g.round % RULES.cardEveryRounds === 0 && g.round < g.totalRounds && outcome !== 'passed') for (const x of this.active()) this.giveCard(x, cards);
    g.result = {
      outcome, performerId: g.performerId, opponentId: g.opponentId, cran: g.cran, points: g.cran >= 0 ? this.points(g) : 0, net,
      answer: more.answer ?? null, note: more.note ?? null,
      votes: Object.keys(g.votes).length ? this.tally(g) : null, payouts, cards, scores,
    };
  }

  /** Dernière manche jouée : on révèle les missions, puis vient le podium. */
  private finish(): void {
    const g = this.s.game!;
    const list = this.active().filter((p) => p.mission);
    if (!list.length) return this.toPodium();
    const smallest = Math.min(...this.sidesOf(this.active()).map((x) => x.length));
    g.missions = list.map((p) => {
      const v = this.missionView(p)!;
      // Dans une équipe plus nombreuse, chaque mission rapporte un peu moins.
      const reward = Math.round((v.reward * smallest) / this.mates(p).length / 5) * 5;
      if (v.done) this.credit(p, reward);
      return { id: p.id, text: v.text, reward, done: v.done };
    });
    this.enter('missions', PHASE_MS.missions);
  }

  private toPodium(): void {
    const g = this.s.game!;
    g.awards = this.awards();
    this.s.gamesPlayed++;
    this.enter('podium', null);
  }

  private awards(): NonNullable<Game['awards']> {
    const out: NonNullable<Game['awards']> = [];
    const best = (title: string, value: (p: Player) => number, text: (n: number) => string) => {
      const list = this.active().map((p) => ({ p, n: value(p) })).sort((a, b) => b.n - a.n);
      const top = list[0];
      if (top && top.n > 0 && (list.length < 2 || list[1]!.n < top.n)) out.push({ id: top.p.id, title, text: text(top.n) });
    };
    const s = (n: number) => (n > 1 ? 's' : '');
    best('Le casse-cou', (p) => p.stats.maxCran, (n) => `Une surenchère au cran ${n}`);
    best('La machine', (p) => p.stats.success, (n) => `${n} défi${s(n)} réussi${s(n)}`);
    best('Le coup du siècle', (p) => p.stats.biggestGain, (n) => `+${n} points en une manche`);
    best('Le plus courageux', (p) => p.stats.fail, (n) => `${n} défi${s(n)} raté${s(n)}, tête haute`);
    best('Le bluffeur', (p) => p.stats.bids - p.stats.won * 2, () => 'A poussé les autres à la folie sans s’y coller');
    best('Le prudent', (p) => p.stats.passes, (n) => `A passé ${n} fois`);
    best('Le tricheur légal', (p) => p.stats.powers, (n) => `${n} carte${s(n)} jouée${s(n)}`);
    return out.slice(0, 5);
  }

  // ─────────────────────────────── Envois ───────────────────────────────

  private fx(fx: Fx): void { for (const c of this.conns.values()) this.io.send(c.id, { t: 'fx', fx }); }
  private sendTo(playerId: string, m: S2C): void { for (const c of this.conns.values()) if (c.playerId === playerId) this.io.send(c.id, m); }

  /** Envoie à chacun sa propre vue de la partie, sans rien de secret. */
  push(save = true): void {
    this.liveAt = null;
    const now = this.io.now();
    if (save) this.s.updatedAt = now;
    const shared = this.sharedView(now);
    for (const c of this.conns.values()) this.io.send(c.id, { t: 'state', s: this.viewFor(c, shared) });
    this.io.changed(save);
  }
  /** Pour les gestes très fréquents : au plus un envoi général tous les 250 ms. */
  private pushSoon(now: number): void {
    if (this.liveAt === null) { this.liveAt = now + LIVE_EVERY_MS; this.io.changed(false); }
  }

  private sharedView(now: number): Omit<RoomView, 'you' | 'game'> {
    const { s } = this;
    const ranks = this.ranks();
    const roles = [...this.conns.values()].map((c) => c.role);
    return {
      code: s.code, now, phase: s.phase, phaseStartedAt: s.phaseStartedAt, phaseEndsAt: s.phaseEndsAt, hostId: s.hostId,
      players: this.active().map((p) => ({
        id: p.id, name: p.name, avatar: p.avatar, connected: this.online(p.id), ready: p.ready || (s.phase === 'lobby' && p.id === s.hostId), reading: this.reading.has(p.id),
        balance: p.balance, cards: p.powers.length, isHost: p.id === s.hostId, rank: ranks[p.id]!, team: p.team, photo: p.photo,
      })),
      spectators: roles.filter((r) => r === 'spectator').length, screens: roles.filter((r) => r === 'screen').length,
      settings: s.settings,
      customs: s.phase === 'lobby' ? s.customs.map((c) => ({ id: c.id, title: c.title, text: c.brief, category: c.category, difficulty: c.difficulty, seconds: c.seconds })) : [],
      gamesPlayed: s.gamesPlayed,
    };
  }

  private viewFor(c: Conn, shared: Omit<RoomView, 'you' | 'game'>): RoomView {
    const p = this.player(c.playerId);
    return { ...shared, you: { id: c.playerId ?? c.id, role: c.role, powers: p?.powers ?? [], mission: p && this.inGame() ? this.missionView(p) : null }, game: this.gameView(p?.id ?? null) };
  }

  private live(id: string, g: Game): LiveView {
    const x = g.sessions[id]!;
    return { id, score: x.score, goal: x.goal, label: scoreLabel(x), done: x.done };
  }

  private gameView(me: string | null): GameView | null {
    const { s } = this, g = s.game;
    if (!g) return null;
    const a = g.auction;
    const drawing = g.challenge?.body.kind === 'drawGuess' && s.phase === 'challenge';
    const mine = me ? g.sessions[me] : undefined;
    const watched = !mine && !g.opponentId && g.performerId ? g.sessions[g.performerId] : undefined;
    const showSessions = s.phase === 'challenge';
    return {
      round: g.round, totalRounds: g.totalRounds, event: g.event,
      challenge: this.challengeView(g, me),
      auction: a && {
        blind: a.blind,
        current: a.blind && s.phase === 'auction' ? -1 : a.current,
        leaderId: a.blind && s.phase === 'auction' ? null : a.leaderId,
        mine: a.blind ? a.history.find((b) => b.id === me)?.cran ?? null : null,
        essais: Object.fromEntries(a.eligible.map((id) => [id, AUDACE.essais - (a.used[id] ?? 0)])),
        history: a.blind && s.phase === 'auction' ? [] : a.history.slice(-12),
        bidders: [...new Set(a.history.map((b) => b.id))],
        passed: a.passed, eligible: a.eligible, extendedMs: a.extendedMs, blocked: a.blocked,
      },
      performerId: g.performerId, opponentId: g.opponentId, cran: g.cran,
      insured: g.insured, doubled: g.doubled, bonusMs: g.bonusMs,
      stakes: g.performerId && !g.result ? this.stakes(g) : null,
      session: showSessions && mine ? viewOf(mine) : null,
      watch: showSessions && watched ? viewOf(watched) : null,
      live: showSessions ? Object.keys(g.sessions).map((id) => this.live(id, g)) : [],
      vote: s.phase === 'vote' || s.phase === 'judge' ? { voters: this.voters(g).map((p) => p.id), done: Object.keys(g.votes), mine: me && me in g.votes ? g.votes[me]! : null } : null,
      judgeId: s.phase === 'judge' ? g.judgeId : null,
      consensus: s.phase === 'challenge' && g.challenge?.body.kind === 'consensus'
        ? { question: g.challenge.body.question, done: Object.keys(g.choices), mine: me ? g.choices[me] ?? null : null } : null,
      draw: drawing ? { word: me === g.performerId ? g.word : null, guesses: g.guesses.slice(-8), hint: g.word!.replace(/[\p{L}\p{N}]/gu, '_'), canGuess: !!me && this.canGuess(g, this.player(me)!) } : null,
      result: g.result, previousRanks: g.previousRanks,
      pauseAsked: g.pauseAsked, paused: g.paused, awards: g.awards, missions: g.missions ?? null,
    };
  }

  private challengeView(g: Game, me: string | null): ChallengeView | null {
    const c = g.challenge;
    if (!c) return null;
    const { phase } = this.s;
    const secret = c.category === 'mystere' && ['cap', 'event', 'reveal', 'auction'].includes(phase);
    const spied = secret && me !== null && g.spies.includes(me);
    const a = g.auction, montre = !(a?.blind && phase === 'auction');
    const cran = g.cran >= 0 ? g.cran : montre ? a?.current ?? -1 : -1;
    const depart = this.depart(g);
    const shared = {
      id: `${g.round}-${g.used.length}`, category: c.category, reward: g.reward, baseReward: g.baseReward, spied, cran, depart,
      crans: Array.from({ length: AUDACE.max + 1 }, (_, n) => ({ points: pointsAt(g.reward, n), texte: secret && !spied ? null : exigence(c, n).texte })),
    };
    if (secret && !spied) {
      return { ...shared, title: 'Défi mystère', brief: 'Personne ne sait ce qui t’attend. Lance-toi à tes risques et périls.', difficulty: null, seconds: null, kind: null, validation: null, hidden: true, duel: false };
    }
    const instructions = 'instructions' in c.body ? c.body.instructions : undefined;
    return {
      ...shared, title: c.title, brief: c.brief, difficulty: c.difficulty, seconds: exigence(c, Math.max(cran, depart)).seconds, kind: c.body.kind,
      validation: validationOf(c.body), hidden: false, duel: isDuel(c.body),
      ...(instructions ? { instructions } : {}), ...(c.author ? { author: c.author } : {}),
    };
  }
}

function blankRound() {
  return {
    event: null, challenge: null, reward: 0, baseReward: 0, spies: [], auction: null, performerId: null, opponentId: null, cran: -1,
    insured: false, doubled: false, bonusMs: 0, sabotaged: false, bonanza: false, sessions: {}, votes: {}, judgeId: null, choices: {}, word: null, guesses: [], result: null,
  } satisfies Partial<Game>;
}
