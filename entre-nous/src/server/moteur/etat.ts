/** L'état complet d'un salon. Du JSON simple : il peut être rangé tel quel dans le stockage de Cloudflare. */
import type { Surprise } from '../../shared/config.ts';
import type { Palmares, Phase, QuestionVue, Reglages, ResultatVue } from '../../shared/protocol.ts';
import type { Pioche } from './pioche.ts';

export interface Joueur {
  id: string;
  /** Jeton privé de reconnexion. Ne sort jamais du serveur. */
  jeton: string;
  nom: string;
  avatar: number;
  connecte: boolean;
  /** Connecté, ou décroché depuis moins de quelques secondes. */
  present: boolean;
  absentDepuis: number;
  joker: boolean;
  consent: boolean;
  parti: boolean;
  dossiers: string[];
}
/** Statistiques agrégées, sans aucun lien votant-candidat. */
export interface Stats {
  voix: Record<string, number>;
  parCategorie: Record<string, Record<string, number>>;
  couronnes: Record<string, number>;
  unanimites: Record<string, number>;
  sniper: Record<string, number>;
  miroir: Record<string, number>;
  questions: number;
}
export interface Bulletin { pour: string | null; prediction: string | number | null }
export interface Tour {
  id: string;
  /** Identifiants des cartes proposées ; vide dès qu'une carte est retournée. */
  choix: number[];
  /** null pour une « fuite de dossier ». */
  questionId: number | null;
  carte: QuestionVue | null;
  surprise: Surprise | null;
  avocatId: string | null;
  /** Bulletins secrets : effacés au dépouillement. */
  bulletins: Record<string, Bulletin>;
  ouvert: boolean;
  resultat: ResultatVue | null;
  publics: { de: string; pour: string | null }[] | null;
  prediction: { sniper: boolean | null; lucides: string[] } | null;
}
export interface Etat {
  v: 1;
  code: string;
  majLe: number;
  jetonCreateur: string;
  hoteId: string;
  phase: Phase;
  echeance: number | null;
  duree: number;
  pause: { reste: number | null; auto: boolean } | null;
  reglages: Reglages;
  joueurs: Joueur[];
  exclus: string[];
  ordre: string[];
  curseur: number;
  lecteurId: string | null;
  pioche: Pioche;
  fuites: string[];
  fuitesFaites: number;
  enFuite: boolean;
  tour: Tour | null;
  numTour: number;
  /** Questions restantes avant la prochaine règle surprise. */
  avantSurprise: number;
  derniereSurprise: Surprise | null;
  stats: Stats;
  palmares: Palmares | null;
  etape: number;
  dejaVues: number[];
  /** Connexion de la télé qui joue la musique. */
  tvMusique?: string | null;
}
