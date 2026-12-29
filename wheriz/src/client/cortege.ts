/** L'ordre des voitures sur la route : la plus avancée d'abord, avec l'écart qui la sépare de la suivante. */
export interface Rang<M> { m: M; /** Mètres jusqu'à la voiture juste devant ; null pour celle de tête. */ ecart: number | null; /** Par rapport à moi : positif si elle est devant. */ avance: number | null }
export function ranger<M extends { id: string }>(l: M[], moi: string, place: (m: M) => number | null): { route: Rang<M>[]; ailleurs: M[] } {
  const x = l.map((m) => ({ m, s: place(m) })), sur = x.filter((y): y is { m: M; s: number } => y.s !== null).sort((a, b) => b.s - a.s), mien = sur.find((y) => y.m.id === moi)?.s;
  return { route: sur.map((y, i) => ({ m: y.m, ecart: i ? sur[i - 1].s - y.s : null, avance: mien === undefined ? null : y.s - mien })), ailleurs: x.filter((y) => y.s === null).map((y) => y.m) };
}
