/** Missions secrètes. Le serveur suit la progression ; le texte est partagé pour l'affichage. */
export const MISSIONS = {
  reussi: { reward: 250, text: 'Réussis un défi.' },
  rate: { reward: 200, text: 'Rate un défi, exprès ou non. Personne ne doit s’en douter.' },
  ouvre: { reward: 250, text: 'Sois le premier à miser pendant # manches.' },
  tapis: { reward: 300, text: 'Fais tapis : mise tout ce que tu possèdes, une fois.' },
  sursaut: { reward: 250, text: 'Mise pendant les 3 dernières secondes d’une enchère.' },
  silence: { reward: 200, text: 'N’enchéris pas pendant # manches de suite.' },
  cartes: { reward: 250, text: 'Joue # cartes bonus.' },
  bluff: { reward: 350, text: 'Mise 400 ou plus sur un défi, sans le remporter.' },
  petitprix: { reward: 300, text: 'Remporte un défi à 25 pièces près de sa mise minimale.' },
  souffle: { reward: 300, text: 'Remporte une enchère où @ a aussi misé.' },
  pousse: { reward: 350, text: 'Enchéris contre @ et laisse-lui le défi à 300 ou plus.' },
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
