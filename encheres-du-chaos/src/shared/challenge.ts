import type { CategoryId, Difficulty, LevelledGame } from './config.ts';

export interface QuizQuestion { q: string; good: string; bad: string[] }

/** Le contenu d'un défi, selon son type. C'est lui qui décide de la validation (voir `validationOf`). */
export type ChallengeBody =
  | { kind: 'quiz'; questions: QuizQuestion[]; need: number }
  | { kind: 'text'; question: string; answers: string[] }
  | { kind: 'estimate'; question: string; answer: number; unit: string; tolerance: number }
  | { kind: 'order'; question: string; items: string[] }
  | { kind: 'game'; game: LevelledGame; level: Difficulty }
  | { kind: 'oral'; instructions: string }
  | { kind: 'drawGuess'; words: string[] }
  | { kind: 'drawFree'; instructions: string }
  | { kind: 'consensus'; question: string }
  | { kind: 'duelGame'; game: LevelledGame; level: Difficulty }
  | { kind: 'duelOral'; instructions: string };

export interface Challenge {
  /** Identifiant unique et stable. */
  id: string;
  category: CategoryId;
  title: string;
  /** Ce que tout le monde lit AVANT d'enchérir : ne jamais y mettre la question ou la réponse. */
  brief: string;
  difficulty: Difficulty;
  seconds: number;
  /** Pièces gagnées en cas de réussite, quelle que soit la mise. */
  reward: number;
  minPlayers: number;
  body: ChallengeBody;
  /** Pseudo de l'auteur pour un défi ajouté par l'hôte. */
  author?: string;
}

export type Validation = 'auto' | 'vote';
export function validationOf(body: ChallengeBody): Validation {
  return body.kind === 'oral' || body.kind === 'drawFree' || body.kind === 'duelOral' ? 'vote' : 'auto';
}
/** Vrai si les joueurs doivent pouvoir s'entendre. */
export function needsVoice(body: ChallengeBody): boolean {
  return body.kind === 'oral' || body.kind === 'duelOral';
}
export function isDuel(body: ChallengeBody): boolean {
  return body.kind === 'duelGame' || body.kind === 'duelOral';
}
