/** Rangs de compétition : 1, 1, 3 ou 1, 2, 2. Les places sans voix n'existent pas. */
export interface Place { rang: number; voix: number; ids: string[] }
export function classer(voix: Iterable<readonly [string, number]>): Place[] {
  const tries = [...voix].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  const places: Place[] = [];
  tries.forEach(([id, n], i) => {
    const der = places.at(-1);
    if (der?.voix === n) der.ids.push(id);
    else places.push({ rang: i + 1, voix: n, ids: [id] });
  });
  return places;
}
/** Les marches du podium : rangs 1 à 3, ex æquo compris. */
export const podium = (places: Place[]) => places.filter((p) => p.rang <= 3);
