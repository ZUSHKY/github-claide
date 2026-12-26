/** Toutes les règles chiffrées du jeu. Modifier ici suffit : serveur et client lisent les mêmes valeurs. */

export const RULES = {
  minPlayers: 2,
  maxPlayers: 16,
  maxSpectators: 30,
  /** Points de départ : de quoi avoir déjà quelque chose à perdre à la première manche. */
  startPoints: 500,
  maxHand: 3,
  startingPowers: 2,
  /** Une carte pour tout le monde toutes les N manches. */
  cardEveryRounds: 3,

  /** Enchères */
  auctionMs: 20_000,
  snipeWindowMs: 3_000,
  snipeAddMs: 3_000,
  maxExtensionMs: 15_000,

  /** Pouvoirs */
  timeBonusMs: 10_000,
  blockMs: 3_000,
  stealPoints: 100,
  sabotageRate: 0.25,
  bonanzaRate: 0.5,

  /** Prime à celui qui devine un dessin */
  guessBounty: 50,
  /** Prime à l'adversaire qui remporte un duel */
  duelBounty: 100,

  /** Événements */
  bonusPoints: 200,
  jackpotReward: 800,
  eventEveryMin: 3,
  eventEveryMax: 4,

  /** Déconnexions */
  hostGraceMs: 20_000,
  roomTtlMs: 12 * 60 * 60 * 1000,

  /** Entrées réseau */
  challengeGraceMs: 500,
  maxPhotoChars: 24_000,
  countdownMs: 3_400,
} as const;

/** Durée des étapes, en millisecondes. */
export const PHASE_MS = {
  intro: 14_000,
  event: 5_500,
  reveal: 6_500,
  revealMystery: 9_000,
  hammer: 4_800,
  ready: 25_000,
  vote: 25_000,
  judge: 25_000,
  result: 7_500,
  ranks: 6_000,
  missions: 12_000,
} as const;

/** Durée annoncée : environ 2 min 30 par manche, le temps de rire et de discuter. */
export const FORMATS = {
  eclair: { label: 'Éclair', rounds: 4, about: '≈ 10 min' },
  rapide: { label: 'Rapide', rounds: 8, about: '≈ 20 min' },
  classique: { label: 'Classique', rounds: 12, about: '≈ 30 min' },
  longue: { label: 'Longue', rounds: 16, about: '≈ 40 min' },
} as const;
export const isFormat = (x: unknown): x is keyof typeof FORMATS => typeof x === 'string' && Object.hasOwn(FORMATS, x);
export type FormatId = keyof typeof FORMATS;

export type Difficulty = 1 | 2 | 3;

/** Points de base, avant les crans d'audace. */
export const DIFFICULTY: Record<Difficulty, { label: string; reward: number }> = {
  1: { label: 'Facile', reward: 200 },
  2: { label: 'Corsé', reward: 300 },
  3: { label: 'Chaos', reward: 400 },
};

export const CATEGORIES = {
  culture: { label: 'Culture générale', color: 'violet' },
  gaming: { label: 'Gaming', color: 'orange' },
  cinema: { label: 'Cinéma et séries', color: 'or' },
  musique: { label: 'Musique', color: 'violet' },
  geo: { label: 'Géographie', color: 'orange' },
  sport: { label: 'Sport', color: 'or' },
  estimation: { label: 'Estimation', color: 'violet' },
  rapidite: { label: 'Rapidité', color: 'orange' },
  memoire: { label: 'Mémoire', color: 'or' },
  logique: { label: 'Logique', color: 'violet' },
  dessin: { label: 'Dessin', color: 'orange' },
  humour: { label: 'Humour et impro', color: 'or' },
  amis: { label: 'Entre amis', color: 'violet' },
  mystere: { label: 'Mystère', color: 'nuit' },
  duel: { label: 'Duel', color: 'orange' },
} as const;
export type CategoryId = keyof typeof CATEGORIES;
export const CATEGORY_IDS = Object.keys(CATEGORIES) as CategoryId[];

/** Les cartes bonus. Pour en ajouter une : l'ajouter ici, puis son effet dans server/engine/powers.ts et son dessin dans client/art/icons.tsx. */
export const POWERS = {
  assurance: {
    label: 'Assurance',
    text: 'Si tu rates ton défi, tu ne perds aucun point.',
    when: 'Après avoir remporté un défi, avant de te lancer.',
  },
  temps: {
    label: 'Temps bonus',
    text: 'Ajoute 10 secondes à ton défi.',
    when: 'Avant ou pendant ton défi.',
  },
  double: {
    label: 'Double ou rien',
    text: 'Double les points de ton défi… gagnés ou perdus.',
    when: 'Après avoir remporté un défi, avant de te lancer.',
  },
  change: {
    label: 'Changement de programme',
    text: 'Remplace ton défi par un autre de même difficulté.',
    when: 'Après avoir remporté un défi, avant de te lancer.',
  },
  espion: {
    label: 'Espion',
    text: 'Révèle à toi seul le contenu d’un défi mystère.',
    when: 'Quand un défi mystère est présenté ou mis aux enchères.',
  },
  blocage: {
    label: 'Blocage',
    text: 'Empêche un adversaire de surenchérir pendant 3 secondes.',
    when: 'Pendant les enchères, une fois par adversaire et par manche.',
  },
  vol: {
    label: 'Vol à la tire',
    text: 'Prends 100 points à un adversaire.',
    when: 'Quand un défi est présenté, pendant la préparation ou le classement.',
  },
  sabotage: {
    label: 'Sabotage',
    text: 'Retire un quart de son temps au candidat.',
    when: 'Pendant la préparation ou le défi d’un adversaire. Impossible pendant un duel.',
  },
  miroir: {
    label: 'Miroir',
    text: 'Renvoie à l’expéditeur le prochain blocage, vol ou sabotage qui te vise.',
    when: 'Garde-la en main : elle se déclenche toute seule.',
  },
  moitie: {
    label: 'Moitié-moitié',
    text: 'Élimine deux mauvaises réponses de la question en cours.',
    when: 'Pendant ton quiz.',
  },
  pactole: {
    label: 'Pactole',
    text: 'Gonfle les points du défi de 50 %, quel que soit le gagnant.',
    when: 'Quand un défi est présenté ou mis aux enchères.',
  },
} as const;
export type PowerId = keyof typeof POWERS;
export const POWER_IDS = Object.keys(POWERS) as PowerId[];

export const TEAMS = [
  { label: 'Les Gemmes', icon: 'gemme', color: 'violet' },
  { label: 'Les Étoiles', icon: 'etoile', color: 'or' },
  { label: 'Les Flammes', icon: 'feu', color: 'orange' },
  { label: 'Les Crânes', icon: 'crane', color: 'creme' },
] as const;

export const EVENTS = {
  inflation: { label: 'Points doublés', text: 'Cette manche rapporte deux fois plus… et coûte deux fois plus en cas d’échec.' },
  aveugle: { label: 'Enchères à l’aveugle', text: 'Chacun choisit son audace en secret, une seule fois. Le plus fou l’emporte.' },
  bonus: { label: 'Pluie de points', text: '200 points pour tout le monde !' },
  interdit: { label: 'Le défi interdit', text: 'Seuls les derniers du classement peuvent enchérir.' },
  jackpot: { label: 'Jackpot', text: 'Un défi exceptionnel, à partir de 800 points.' },
  battle: { label: 'Battle royale', text: 'Tout le monde joue en même temps. Pas d’enchères, que du chaos.' },
} as const;
export type EventId = keyof typeof EVENTS;
export const EVENT_IDS = Object.keys(EVENTS) as EventId[];

export const GAMES = {
  quiz: 'Questions',
  text: 'Réponse exacte',
  estimate: 'Estimation',
  order: 'Remise en ordre',
  targets: 'Chasse aux cibles',
  reflex: 'Réflexes',
  sequence: 'Séquence de couleurs',
  calc: 'Calcul mental',
  taps: 'Tape-tape',
  pairs: 'Paires de symboles',
} as const;
export type GameId = keyof typeof GAMES;

/** Réglage de difficulté des mini-jeux. `seconds` = durée, `goal` = score à atteindre. */
export const GAME_LEVELS = {
  targets: {
    1: { seconds: 20, goal: 13, everyMs: 900, ttlMs: 1600, bad: 0 },
    2: { seconds: 20, goal: 15, everyMs: 760, ttlMs: 1250, bad: 0.15 },
    3: { seconds: 20, goal: 17, everyMs: 620, ttlMs: 1000, bad: 0.22 },
  },
  reflex: {
    1: { seconds: 40, goal: 500, rounds: 4 },
    2: { seconds: 40, goal: 420, rounds: 4 },
    3: { seconds: 45, goal: 360, rounds: 5 },
  },
  sequence: {
    1: { seconds: 50, goal: 5, start: 3, lives: 2 },
    2: { seconds: 60, goal: 6, start: 3, lives: 2 },
    3: { seconds: 75, goal: 8, start: 4, lives: 2 },
  },
  calc: {
    1: { seconds: 30, goal: 6 },
    2: { seconds: 30, goal: 7 },
    3: { seconds: 40, goal: 8 },
  },
  taps: {
    1: { seconds: 10, goal: 50 },
    2: { seconds: 10, goal: 65 },
    3: { seconds: 10, goal: 80 },
  },
  pairs: {
    1: { seconds: 40, goal: 6 },
    2: { seconds: 45, goal: 8 },
    3: { seconds: 50, goal: 10 },
  },
} as const;
export type LevelledGame = keyof typeof GAME_LEVELS;

export const REACTIONS = ['rire', 'feu', 'choc', 'bravo', 'peur', 'tomate'] as const;
export type ReactionId = (typeof REACTIONS)[number];

export const AVATARS = [
  'bombe', 'tirelire', 'robot', 'fantome', 'cactus', 'pizza', 'chat', 'de',
  'crane', 'alien', 'champi', 'ananas', 'diablotin', 'canard', 'cyclope', 'renard',
] as const;
export type AvatarId = (typeof AVATARS)[number];
export const AVATAR_LABELS: Record<AvatarId, string> = {
  bombe: 'Bombinette', tirelire: 'Tire-lard', robot: 'Boulon', fantome: 'Boubou', cactus: 'Piquant',
  pizza: 'Margherita', chat: 'Griffu', de: 'Double-Six', crane: 'Os Court', alien: 'Zorglax',
  champi: 'Pied-Bleu', ananas: 'Colada', diablotin: 'Lucifrite', canard: 'Coin-Coin', cyclope: 'Monocle', renard: 'Filou',
};
