/**
 * Les mises. On mise autant de pièces qu'on veut, dans la limite de ce qu'on a.
 * La mise ne change jamais le défi : son temps, son objectif et ses questions restent les mêmes.
 * Serveur et client utilisent les mêmes calculs.
 */
export const MISES = {
  /** Mises par joueur et par manche. */
  essais: 3,
  /** Mise minimale, permise même à qui n'a presque plus rien : personne n'est jamais hors jeu. */
  min: 50,
  /** Écart minimal entre deux mises. */
  pas: 10,
  /** Relances proposées d'un geste. */
  rapides: [50, 100, 200] as const,
  /** On gagne ou on perd la moitié de sa mise, sans descendre sous zéro. */
  part: 0.5,
} as const;

/** Mise la plus haute permise avec ce score. */
export const miseMax = (balance: number): number => Math.max(MISES.min, balance);
/** Plus petite mise qui passe devant la mise de tête (0 si personne n'a misé). */
export const miseMin = (current: number): number => (current ? current + MISES.pas : MISES.min);
export const perteDe = (mise: number): number => Math.round((mise * MISES.part) / 5) * 5;
/** Réussi : la moitié de sa mise, plus la récompense du défi. */
export const gainDe = (mise: number, reward: number): number => perteDe(mise) + reward;

/** Dernière manche tranquille : ensuite, les défis se corsent. */
export const miTemps = (total: number): number => Math.floor(total / 2);
/** 0 dans la première moitié, puis 1, 2 et 3 : règle la couleur du décor. */
export function chaleurAt(round: number, total: number): number {
  const mi = miTemps(total);
  return round <= mi ? 0 : Math.max(1, Math.floor((3 * (round - mi)) / (total - mi)));
}
