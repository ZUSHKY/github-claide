/** Messages échangés entre les téléphones et le serveur. À chaque changement incompatible, augmenter PROTOCOLE. */
import type { Format, Surprise } from './config.ts';
import type { Place } from './classement.ts';
export const PROTOCOLE = 1;

export type Phase = 'salon' | 'manche' | 'choix' | 'lecture' | 'surprise' | 'vote' | 'decompte' | 'revelation' | 'defense' | 'passee' | 'ceremonie';
export interface Reglages { format: Format; duree: number; surprises: boolean; balance: boolean; dossiers: boolean }

export interface JoueurVue { id: string; nom: string; avatar: number; connecte: boolean }
export interface QuestionVue { numero: number | null; texte: string; categorie: string; intensite: number; /** 1 ou 2 quand la question fait partie du duo. */ duo: 1 | 2 | null }
export interface ResultatVue { marches: Place[]; exprimes: number; blancs: number; unanimite: boolean }
export interface TourVue {
  id: string;
  question: QuestionVue | null;
  surprise: Surprise | null;
  avocatId: string | null;
  votes: { faits: number; attendus: number } | null;
  resultat: ResultatVue | null;
  /** « La balance » seulement, après un consentement unanime : qui a voté pour qui. */
  bulletins: { de: string; pour: string | null }[] | null;
  /** Issue de la prédiction : le lecteur a-t-il vu juste, ou qui connaissait son nombre exact de voix. */
  prediction: { sniper: boolean | null; lucides: string[] } | null;
}
export interface MoiVue {
  id: string;
  hote: boolean;
  lecteur: boolean;
  joker: boolean;
  consent: boolean;
  dossiers: string[];
  /** Le lecteur seulement : cartes face cachée, sans leur texte. */
  choix: { categorie: string; intensite: number }[] | null;
  /** Le lecteur seulement, pendant la lecture. */
  carte: QuestionVue | null;
  /** Mon bulletin déjà validé pour ce tour. */
  vote: { pour: string | null } | null;
}
export interface Prix { cle: string; titre: string; motif: string; ids: string[]; valeur: string }
export interface Palmares { classement: Place[]; prix: Prix[]; questions: number; voix: number; couronnes: Record<string, number> }
export interface Vue {
  code: string;
  maintenant: number;
  phase: Phase;
  echeance: number | null;
  duree: number;
  pause: 'hote' | 'auto' | null;
  hoteId: string;
  reglages: Reglages;
  joueurs: JoueurVue[];
  consentements: number;
  nbDossiers: number;
  /** 0 à 4, ou null pendant « Fuite de dossier ». */
  manche: number | null;
  progression: { fait: number; total: number; fuite: { fait: number; total: number } | null };
  lecteurId: string | null;
  tour: TourVue | null;
  /** La télé joue la musique : le téléphone de l'hôte n'a plus à le faire. */
  musiqueTv?: boolean;
  palmares: Palmares | null;
  etape: number;
  moi: MoiVue | null;
}

export type C2S =
  | { t: 'bonjour'; role: 'joueur' | 'tv'; jeton: string; nom?: string; avatar?: number }
  | { t: 'sync'; c: number }
  | { t: 'reglages'; r: Partial<Reglages> }
  | { t: 'exclure'; id: string }
  | { t: 'quitter' }
  | { t: 'profil'; nom?: string; avatar?: number }
  | { t: 'consent'; oui: boolean }
  | { t: 'dossiers'; textes: string[] }
  | { t: 'lancer' }
  | { t: 'choisir'; tour: string; i: number }
  | { t: 'ouvrirVote'; tour: string }
  | { t: 'voter'; tour: string; pour: string | null; prediction?: string | number | null }
  | { t: 'joker'; tour: string }
  | { t: 'passerMain'; tour: string }
  | { t: 'relever'; tour: string }
  | { t: 'pause'; oui: boolean }
  | { t: 'abreger' }
  | { t: 'terminer' }
  | { t: 'etape'; n: number }
  | { t: 'rejouer' }
  /** Écran TV seulement : il fait entendre la musique, ou s'arrête. */
  | { t: 'musique'; oui: boolean };

export type Fin = 'inconnu' | 'introuvable' | 'complet' | 'lancee' | 'exclu' | 'quitte' | 'ailleurs' | 'bloque';
export type S2C =
  | { t: 'bienvenue'; protocole: number; role: 'joueur' | 'tv'; base: string }
  | { t: 'vue'; v: Vue }
  | { t: 'sync'; c: number; maintenant: number }
  | { t: 'erreur'; msg: string }
  | { t: 'fin'; raison: Fin };

export interface ResumeSalon { code: string; ouvert: boolean; joueurs: number; complet: boolean; pris: number[] }
