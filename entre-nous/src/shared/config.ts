/** Réglages chiffrés du jeu, communs au serveur et aux téléphones. Aucun texte de question ici : elles restent côté serveur. */
export const FORMATS = [15, 30, 50, 100] as const;
export type Format = (typeof FORMATS)[number];
export const DUREES = [10, 15, 20, 30, 45] as const;

export const REGLES = {
  joueursMin: 3,
  joueursMax: 16,
  nomMax: 16,
  dossiersMax: 3,
  dossierLong: 160,
  tvMax: 6,
  /** Un téléphone qui décroche compte encore comme présent pendant ce délai (tunnel, bascule Wi-Fi/4G). */
  graceMs: 6_000,
  /** Lecteur absent : quelqu'un d'autre reprend la carte. */
  releveMs: 15_000,
  /** Hôte absent : le rôle passe à quelqu'un d'autre. Plus long au salon, où l'hôte sort pour envoyer l'invitation. */
  transfertMs: 45_000,
  transfertSalonMs: 180_000,
  /** Un salon sans activité est effacé. */
  oubliMs: 4 * 3600_000,
  /** Codes erronés tolérés par adresse avant blocage. */
  essaisMax: 25,
  essaisFenetreMs: 10 * 60_000,
  reactionMs: 1_200,
} as const;

/** Durées des étapes animées, en millisecondes. */
export const ETAPES = {
  manche: 4_200,
  surprise: 5_500,
  decompte: 3_000,
  marche: 1_500,
  avantPodium: 700,
  apresPodium: 1_900,
  classee: 2_600,
  passee: 3_600,
  defense: 20_000,
};
/** Durée complète de la révélation, selon le nombre de marches à dévoiler. */
export const dureeRevelation = (marches: number) => (marches === 0 ? ETAPES.classee : ETAPES.avantPodium + marches * ETAPES.marche + ETAPES.apresPodium);

export const MANCHES = [
  { nom: 'L’échauffement', mot: 'On commence doucement. Enfin, presque.' },
  { nom: 'Les langues se délient', mot: 'Les verres se vident, les dossiers aussi.' },
  { nom: 'Les masques tombent', mot: 'C’est maintenant qu’on se regarde de travers.' },
  { nom: 'Interdit aux fragiles', mot: 'Âmes sensibles, il reste des chips à la cuisine.' },
  { nom: 'Fin d’amitié', mot: 'Merci d’avoir été amis jusqu’ici.' },
] as const;
export const FUITE = { nom: 'Fuite de dossier', mot: 'Vos propres questions. Et personne ne saura de qui.' } as const;

export type Surprise = 'sniper' | 'miroir' | 'avocat' | 'balance';
export const SURPRISES: Record<Surprise, { nom: string; regle: string }> = {
  sniper: { nom: 'Le sniper', regle: 'Après son vote, le lecteur prédit en secret qui va finir premier.' },
  miroir: { nom: 'Le miroir', regle: 'Après ton vote, prédis combien de voix tu vas recevoir.' },
  avocat: { nom: 'L’avocat du diable', regle: 'Une personne est commise d’office pour défendre le verdict.' },
  balance: { nom: 'La balance', regle: 'VOTE PUBLIC. Vous avez tous dit oui : cette fois, on verra qui a voté pour qui.' },
};
/** Temps ajouté au vote quand il faut aussi faire une prédiction. */
export const BONUS_PREDICTION_S = 10;

export type Reaction = 'menteur' | 'tient' | 'dossier';
export const REACTIONS: Record<Reaction, string> = { menteur: 'Menteur !', tient: 'Ça se tient…', dossier: 'J’ai un dossier !' };

export const NB_AVATARS = 16;
export const REGLE_GORGEE = 'La personne qui reçoit le plus de voix boit UNE gorgée de ce qu’elle veut. Une seule, quel que soit le score. Eau et softs bienvenus, et chacun peut passer.';
