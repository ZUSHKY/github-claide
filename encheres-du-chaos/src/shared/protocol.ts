import type { AvatarId, CategoryId, Difficulty, EventId, FormatId, GameId, PowerId, ReactionId } from './config.ts';
import type { ChallengeBody, Validation } from './challenge.ts';

export type Phase =
  | 'lobby' | 'intro' | 'cap' | 'event' | 'reveal' | 'auction' | 'hammer' | 'ready'
  | 'challenge' | 'vote' | 'judge' | 'result' | 'ranks' | 'missions' | 'podium';

export type Role = 'player' | 'spectator' | 'screen';

/** Comment les joueurs s'entendent. `muet` retire les défis oraux. */
export type VoiceMode = 'ensemble' | 'appel' | 'muet';

export interface Settings {
  format: FormatId;
  categories: CategoryId[];
  voice: VoiceMode;
  powers: boolean;
  events: boolean;
  missions: boolean;
  mode: 'solo' | 'equipes';
  /** Nombre d'équipes, de 2 à 4. */
  teams: number;
}

export interface PlayerStats {
  bids: number; maxCran: number; won: number; success: number; fail: number;
  passes: number; powers: number; biggestGain: number; votes: number;
}

export interface PlayerView {
  id: string; name: string; avatar: AvatarId; connected: boolean; ready: boolean;
  balance: number; cards: number; isHost: boolean; rank: number;
  /** En train de parcourir les règles, dans le salon. */
  reading: boolean;
  team: number | null;
  /** Numéro de version du selfie, 0 si le joueur garde son personnage. */
  photo: number;
}

export interface ChallengeView {
  id: string; category: CategoryId; title: string; brief: string; difficulty: Difficulty | null;
  seconds: number | null; reward: number; baseReward: number;
  /** Cran d'audace atteint, -1 si personne ne s'est encore lancé. */
  cran: number;
  /** Cran auquel les enchères démarrent : il monte dans la seconde moitié de la partie. */
  depart: number;
  /** Points et exigence à chaque cran, de 0 au maximum. Exigence inconnue pour un défi mystère. */
  crans: { points: number; texte: string | null }[];
  kind: ChallengeBody['kind'] | null; validation: Validation | null;
  /** Contenu caché (défi mystère). */
  hidden: boolean;
  /** Le joueur a joué la carte Espion : lui seul voit ce contenu. */
  spied: boolean;
  /** Consigne complète, une fois révélée. */
  instructions?: string;
  duel: boolean; author?: string;
}

export interface BidView { id: string; cran: number; at: number }

export interface AuctionView {
  blind: boolean;
  /** Cran de tête, -1 si personne. */
  current: number; leaderId: string | null;
  /** Mon choix à l'aveugle : le seul visible. */
  mine: number | null;
  /** Essais restants de chacun pour cette manche. */
  essais: Record<string, number>;
  history: BidView[];
  /** À l'aveugle : qui a misé, sans le cran. */
  bidders: string[];
  passed: string[];
  eligible: string[];
  extendedMs: number;
  blocked: Record<string, number>;
}

/** Vue d'une session de mini-jeu. Les solutions n'y figurent jamais avant d'être jouées. */
export interface SessionView {
  game: GameId; startsAt: number; endsAt: number; score: number; goal: number;
  done: boolean; success: boolean;
  data: SessionData;
}
export type SessionData =
  | { game: 'quiz'; idx: number; total: number; need: number; q: string; choices: string[]; out: number[]; last: { idx: number; q: string; choices: string[]; picked: number; correct: number } | null }
  | { game: 'text'; question: string; tries: number; maxTries: number; wrong: string[] }
  | { game: 'estimate'; question: string; unit: string; given: number | null }
  | { game: 'order'; question: string; items: string[]; given: number[] | null }
  | { game: 'targets'; list: { id: number; x: number; y: number; at: number; ttl: number; bad: boolean }[]; hits: number[] }
  | { game: 'reflex'; round: number; rounds: number; goAt: number; results: number[]; limit: number }
  | { game: 'sequence'; level: number; seq: number[]; input: number; lives: number; show: number }
  | { game: 'calc'; n: number; text: string; lastOk: boolean | null }
  | { game: 'taps'; count: number }
  | { game: 'pairs'; cols: number; cards: (number | null)[]; found: number[]; open: number[]; moves: number };

export type GameInput =
  | { game: 'quiz'; idx: number; choice: number }
  | { game: 'text'; text: string }
  | { game: 'estimate'; value: number }
  | { game: 'order'; order: number[] }
  | { game: 'targets'; id: number }
  | { game: 'reflex'; round: number; ms: number; early?: boolean }
  | { game: 'sequence'; show: number; pos: number; color: number }
  | { game: 'calc'; n: number; value: number }
  | { game: 'taps'; count: number }
  | { game: 'pairs'; i: number };

export interface LiveView { id: string; score: number; goal: number; label: string; done: boolean }

export type Outcome = 'success' | 'fail' | 'cancelled' | 'passed' | 'battle';
export interface Payout { id: string; delta: number; reason: string }
export interface ResultView {
  outcome: Outcome; performerId: string | null; opponentId: string | null;
  cran: number; /** Points visés. */ points: number; /** Points gagnés ou perdus par le candidat. */ net: number;
  answer: string | null; note: string | null;
  votes: { yes: number; no: number } | null;
  payouts: Payout[];
  cards: { id: string; power: PowerId }[];
  scores: LiveView[] | null;
}

export interface StrokeMsg { c: number; w: number; n: boolean; p: number[] }

export interface GameView {
  round: number; totalRounds: number;
  event: EventId | null;
  challenge: ChallengeView | null;
  auction: AuctionView | null;
  performerId: string | null; opponentId: string | null; cran: number;
  insured: boolean; doubled: boolean; bonusMs: number;
  /** Ce que le candidat gagne ou perd selon le résultat. */
  stakes: { win: number; lose: number } | null;
  session: SessionView | null;
  watch: SessionView | null;
  live: LiveView[];
  vote: { voters: string[]; done: string[]; mine: boolean | null } | null;
  judgeId: string | null;
  consensus: { question: string; done: string[]; mine: string | null } | null;
  draw: { word: string | null; guesses: { id: string; text: string; ok: boolean }[]; hint: string; canGuess: boolean } | null;
  result: ResultView | null;
  /** Classement avant la manche, pour l'animer. */
  previousRanks: Record<string, number>;
  pauseAsked: boolean; paused: boolean;
  awards: { id: string; title: string; text: string }[] | null;
  /** Révélées à la fin seulement. */
  missions: { id: string; text: string; reward: number; done: boolean }[] | null;
}

export interface CustomView { id: string; title: string; text: string; category: CategoryId; difficulty: Difficulty; seconds: number }

export interface RoomView {
  code: string; now: number;
  phase: Phase; phaseStartedAt: number; phaseEndsAt: number | null;
  hostId: string | null;
  you: { id: string; role: Role; powers: PowerId[]; mission: { text: string; reward: number; done: boolean } | null } | null;
  players: PlayerView[];
  spectators: number; screens: number;
  settings: Settings;
  customs: CustomView[];
  game: GameView | null;
  gamesPlayed: number;
}

export type Fx =
  | { k: 'bid'; id: string; cran: number }
  | { k: 'power'; id: string; power: PowerId; target?: string; mirror?: boolean }
  | { k: 'react'; id: string; r: ReactionId }
  | { k: 'extend'; ms: number }
  | { k: 'guess'; id: string; ok: boolean }
  | { k: 'join'; name: string } | { k: 'left'; name: string }
  | { k: 'host'; id: string };

export type C2S =
  | { t: 'hello'; role: Role; token: string; name?: string; avatar?: AvatarId }
  | { t: 'sync'; c: number }
  | { t: 'profile'; name?: string; avatar?: AvatarId }
  | { t: 'ready'; v: boolean }
  | { t: 'reading'; v: boolean }
  | { t: 'settings'; patch: Partial<Settings> }
  | { t: 'customAdd'; title: string; text: string; category: CategoryId; difficulty: Difficulty; seconds: number }
  | { t: 'customDel'; id: string }
  | { t: 'start' } | { t: 'kick'; id: string } | { t: 'host'; id: string }
  | { t: 'pause'; v: boolean } | { t: 'skip' } | { t: 'end' } | { t: 'again' } | { t: 'leave' }
  | { t: 'bid'; round: number; cran: number }
  | { t: 'pass'; round: number }
  | { t: 'power'; power: PowerId; target?: string }
  | { t: 'opponent'; id: string }
  | { t: 'go' } | { t: 'finish' }
  | { t: 'input'; d: GameInput }
  | { t: 'guess'; text: string }
  | { t: 'stroke'; s: StrokeMsg } | { t: 'clear' }
  | { t: 'choose'; id: string }
  | { t: 'vote'; ok: boolean }
  | { t: 'judge'; ok: boolean }
  | { t: 'react'; r: ReactionId }
  | { t: 'team'; team: number; id?: string } | { t: 'shuffle' }
  | { t: 'photo'; d: string | null } | { t: 'photoDel'; id: string };

export type S2C =
  | { t: 'welcome'; id: string; role: Role; protocole: number }
  | { t: 'state'; s: RoomView }
  | { t: 'session'; s: SessionView }
  | { t: 'sync'; c: number; now: number }
  | { t: 'fx'; fx: Fx }
  | { t: 'stroke'; s: StrokeMsg } | { t: 'strokes'; all: StrokeMsg[] } | { t: 'clear' }
  | { t: 'photo'; id: string; d: string | null }
  | { t: 'error'; msg: string }
  | { t: 'bye'; reason: 'kicked' | 'replaced' | 'full' | 'gone' | 'left' };

/**
 * À augmenter dès qu'un message change de forme ou qu'une règle change de sens.
 * Une page restée ouverte avec un autre numéro se recharge aussitôt, même en pleine partie, et retrouve sa place.
 */
export const PROTOCOLE = 4;

export const MAX_MESSAGE_BYTES = 8_192;
/** Seul un selfie peut dépasser la taille ordinaire. */
export const MAX_PHOTO_MESSAGE = 26_000;
