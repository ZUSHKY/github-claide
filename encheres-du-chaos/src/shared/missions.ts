/** Missions secrètes. Le serveur suit la progression ; le texte est partagé pour l'affichage. */
export const MISSIONS = {
  reussi: { reward: 150, text: 'Réussis un défi.' },
  rate: { reward: 150, text: 'Rate un défi, exprès ou non. Personne ne doit s’en douter.' },
  ouvre: { reward: 150, text: 'Sois le premier à te lancer pendant # manches.' },
  saut: { reward: 150, text: 'Surenchéris de 200 pièces ou plus d’un seul coup.' },
  sursaut: { reward: 200, text: 'Surenchéris pendant les 3 dernières secondes.' },
  silence: { reward: 150, text: 'Ne surenchéris pas pendant # manches de suite.' },
  cartes: { reward: 150, text: 'Joue # cartes bonus.' },
  bluff: { reward: 250, text: 'Surenchéris au moins 2 fois sur un défi, sans le remporter.' },
  sage: { reward: 200, text: 'Remporte un défi avec une mise de 100 ou moins.' },
  souffle: { reward: 200, text: 'Remporte un défi que @ voulait aussi.' },
  pousse: { reward: 250, text: 'Surenchéris contre @ et laisse-lui le défi à 300 pièces ou plus.' },
} as const;
export type MissionId = keyof typeof MISSIONS;
export const MISSION_IDS = Object.keys(MISSIONS) as MissionId[];
/** Missions qui visent un joueur précis. */
export const TARGETED: readonly MissionId[] = ['souffle', 'pousse'];

export function missionNeed(id: MissionId, rounds: number): number {
  if (id === 'ouvre') return rounds <= 4 ? 1 : rounds <= 8 ? 2 : 3;
  if (id === 'silence') return rounds <= 4 ? 2 : 3;
  return id === 'cartes' ? 2 : 1;
}
export const missionText = (id: MissionId, need: number, target: string): string =>
  MISSIONS[id].text.replace('pendant # manches.', need > 1 ? `pendant ${need} manches.` : 'pendant une manche.').replace('#', String(need)).replace('@', target);
