import type { AvatarId, EventId, PowerId } from '../../shared/config.ts';
import type { Challenge } from '../../shared/challenge.ts';
import type { BidView, Phase, PlayerStats, ResultView, Settings } from '../../shared/protocol.ts';
import type { MissionId } from '../../shared/missions.ts';
import type { Session } from './games.ts';

export interface Player {
  id: string; token: string; name: string; avatar: AvatarId; joinedAt: number;
  ready: boolean; balance: number; powers: PowerId[]; stats: PlayerStats;
  /** Parti volontairement ou exclu : ne compte plus, mais garde sa trace jusqu'à la fin de la partie. */
  left: boolean;
  team: number | null;
  photo: number;
  mission: Mission | null;
}

export interface Mission { id: MissionId; target: string | null; n: number; need: number; done: boolean }

export interface Auction {
  blind: boolean; current: number; leaderId: string | null;
  history: BidView[]; passed: string[]; eligible: string[];
  /** Essais dépensés par joueur. */
  used: Record<string, number>;
  extendedMs: number; blocked: Record<string, number>; blockedOnce: string[];
}

export interface Game {
  round: number; totalRounds: number;
  used: string[]; recentCategories: string[]; recentKinds: string[];
  eventBag: EventId[]; nextEventRound: number; event: EventId | null;
  challenge: Challenge | null; reward: number; baseReward: number;
  spies: string[];
  auction: Auction | null;
  performerId: string | null; opponentId: string | null;
  /** Mise qui a remporté le défi, 0 avant. */
  mise: number;
  insured: boolean; doubled: boolean; bonusMs: number; sabotaged: boolean; bonanza: boolean;
  sessions: Record<string, Session>;
  votes: Record<string, boolean>; judgeId: string | null;
  choices: Record<string, string>;
  word: string | null; guesses: { id: string; text: string; ok: boolean }[];
  result: ResultView | null;
  previousRanks: Record<string, number>;
  pauseAsked: boolean; paused: boolean;
  awards: { id: string; title: string; text: string }[] | null;
  missions: { id: string; text: string; reward: number; done: boolean }[] | null;
}

export interface RoomState {
  /** 3 : mises en pièces. Une partie en v2 (crans) est convertie sans être interrompue ; plus ancienne, elle revient au salon. */
  v: 1 | 2 | 3; code: string; createdAt: number; updatedAt: number;
  hostId: string | null; hostLostAt: number | null;
  players: Player[]; banned: string[];
  settings: Settings; customs: Challenge[]; customAuthor: string | null;
  /** Défis déjà vus par ce groupe, y compris lors des parties précédentes. */
  seen: string[];
  phase: Phase; phaseStartedAt: number; phaseEndsAt: number | null;
  /** Plus personne en ligne : la partie est figée depuis cet instant. */
  frozenAt: number | null;
  game: Game | null; gamesPlayed: number;
}

export const emptyStats = (): PlayerStats =>
  ({ bids: 0, maxMise: 0, won: 0, success: 0, fail: 0, passes: 0, powers: 0, biggestGain: 0, votes: 0 });
