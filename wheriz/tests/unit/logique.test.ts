import { describe, expect, it } from 'vitest';
import { alleger, auMetre, boites, decoder, distance, encoder as encoder5, projeter, type Point } from '../../src/client/geo.ts';
import { Guide, type Fix } from '../../src/client/guidage.ts';
import { classer, espacer, lireStation, peageEstime, tronconner, type Vehicule } from '../../src/client/carburant.ts';
import { limiteA, lireRoute, lireTroncon, type Route, type Troncon } from '../../src/client/itineraire.ts';
import { lireLieu, ranger } from '../../src/client/lieux.ts';
import { ecrireLien, lireTrajet } from '../../src/client/partage.ts';
import { gainPlein, partFrais, peageJusqua, prevoirPlein, totalEconomies, totalFrais, type Frais } from '../../src/client/frais.ts';
import { ranger as rangerCortege } from '../../src/client/cortege.ts';
import { LimiteLibre } from '../../src/client/limite-libre.ts';
import { cadrerTrace, Journal, kilometres, villeDe } from '../../src/client/journal.ts';
import { duree, km, kmDits } from '../../src/client/format.ts';

export function encoder(l: Point[]): string {
  let out = '', a = 0, b = 0;
  const e = (v: number) => { let x = v < 0 ? ~(v << 1) : v << 1, r = ''; while (x >= 32) { r += String.fromCharCode((32 | (x & 31)) + 63); x >>= 5; } return r + String.fromCharCode(x + 63); };
  for (const p of l) { const la = Math.round(p.lat * 1e6), lo = Math.round(p.lon * 1e6); out += e(la - a) + e(lo - b); a = la; b = lo; }
  return out;
}
/** Une route droite vers le nord de 10 km, puis 5 km vers l'est. */
const nord = Array.from({ length: 101 }, (_, i) => ({ lat: 45 + i * 0.0009, lon: 4 }));
const ligne = [...nord, ...Array.from({ length: 50 }, (_, i) => ({ lat: 45.09, lon: 4 + (i + 1) * 0.00127 }))];
const brute = (pts = ligne) => ({ trip: { summary: { length: 15, time: 900 }, legs: [{ shape: encoder(pts), maneuvers: [
  { type: 1, instruction: 'Conduisez vers le nord.', verbal_pre_transition_instruction: 'Conduisez vers le nord sur A 7.', length: 10, time: 400, begin_shape_index: 0, toll: true },
  { type: 10, instruction: 'Tournez à droite sur D 3.', verbal_transition_alert_instruction: 'Tournez à droite sur D 3.', verbal_pre_transition_instruction: 'Tournez à droite sur D 3.', verbal_post_transition_instruction: 'Continuez pendant 5 kilomètres.', length: 5, time: 500, begin_shape_index: 100 },
  { type: 4, instruction: 'Vous êtes arrivé.', length: 0, time: 0, begin_shape_index: pts.length - 1 }] }] } });
const route: Route = lireRoute(brute());
const fix = (s: number, t: number, x: Partial<Fix> = {}): Fix => ({ ...auMetre(route.ligne, route.cumul, s), vitesse: 25, precision: 8, t, ...x });
const V: Vehicule = { carburant: 'gazole', conso: 6, litres: 40, autonomie: null, detourMax: 10 };

describe('géométrie', () => {
  it('décode ce qui a été encodé', () => { const d = decoder(encoder(ligne)); expect(d).toHaveLength(ligne.length); expect(d[120].lon).toBeCloseTo(ligne[120].lon, 5); });
  it('mesure des distances justes', () => { expect(distance({ lat: 48.8566, lon: 2.3522 }, { lat: 45.764, lon: 4.8357 }) / 1000).toBeCloseTo(391.5, 0); });
  it('projette un point sur la route', () => { const p = projeter({ lat: 45.045, lon: 4.001 }, route.ligne, route.cumul); expect(p.s).toBeCloseTo(5004, -1); expect(p.ecart).toBeCloseTo(78.6, 0); expect(p.cap).toBeCloseTo(0, 1); });
  it('couvre toute la route de boîtes', () => {
    const b = boites(route.ligne, route.cumul, 3000, 500);
    expect(b.length).toBeGreaterThan(4);
    for (const p of route.ligne) expect(b.some(([s, o, n, e]) => p.lat >= s && p.lat <= n && p.lon >= o && p.lon <= e)).toBe(true);
  });
});
describe('tracé partagé', () => {
  it('allège une longue route sans perdre sa forme', () => {
    const l = Array.from({ length: 20_000 }, (_, i) => ({ lat: 45 + i * 0.0002, lon: 4 + Math.sin(i / 700) * 0.2 })), a = alleger(l), c = a.reduce<number[]>((t, p, i) => [...t, i ? t[i - 1] + distance(a[i - 1], p) : 0], []);
    expect(a.length).toBeLessThanOrEqual(300); expect(a[0]).toBe(l[0]); expect(a.at(-1)).toBe(l.at(-1)); for (let i = 0; i < l.length; i += 997) expect(projeter(l[i], a, c).ecart).toBeLessThan(400);
    expect(encoder5(a).length).toBeLessThan(6000); expect(decoder(encoder5(a), 5)[50].lat).toBeCloseTo(a[50].lat, 4);
  });
});
describe('itinéraire', () => {
  it('compte les kilomètres à péage', () => { expect(route.peage).toBe(10_000); expect(route.longueur).toBeCloseTo(15_000, -2); });
  it('enchaîne deux étapes', () => {
    const b = brute(), r = lireRoute({ trip: { ...b.trip, legs: [{ ...b.trip.legs[0] }, { shape: encoder([...ligne].reverse()), maneuvers: [{ type: 1, instruction: 'Repartez.', length: 15, time: 900, begin_shape_index: 0 }, { type: 4, instruction: 'Fin.', length: 0, time: 0, begin_shape_index: ligne.length - 1 }] }] } });
    expect(r.etapes).toHaveLength(2); expect(r.etapes[1] / r.etapes[0]).toBeCloseTo(2, 1); expect(r.manoeuvres.at(-1)!.s).toBeCloseTo(r.longueur, 0);
  });
});
describe('guidage', () => {
  it('annonce le virage de loin, de près, puis la suite', () => {
    const g = new Guide(route), dits: string[] = [];
    for (let s = 0, t = 0; s < 12_000; s += 25, t += 1000) { const a = g.avancer(fix(s, t)); if (a.dire) dits.push(a.dire); }
    expect(dits).toEqual(['Conduisez vers le nord sur A 7.', 'Dans 600 mètres, tournez à droite sur D 3.', 'Tournez à droite sur D 3.', 'Continuez pendant 5 kilomètres.']);
  });
  it('calcule le temps restant', () => { const a = new Guide(route).avancer(fix(5000, 0)); expect(a.resteS).toBeCloseTo(700, -1); expect(a.prochaine.type).toBe(10); });
  it('remarque une sortie de route, pas un simple écart du GPS', () => {
    const g = new Guide(route); g.avancer(fix(1000, 0));
    expect(g.avancer({ ...fix(1100, 1000), lon: 4.003 }).horsRoute).toBe(false);
    for (let i = 2; i < 5; i++) g.avancer({ ...fix(1100, i * 1000), lon: 4.003 });
    expect(g.avancer({ ...fix(1100, 6000), lon: 4.003 }).horsRoute).toBe(true);
    expect(g.avancer(fix(1200, 7000)).horsRoute).toBe(false);
  });
  it('reconnaît l’arrivée', () => { const g = new Guide(route); g.avancer(fix(route.longueur - 100, 0)); expect(g.avancer(fix(route.longueur - 10, 1000)).arrive).toBe(true); });
});
describe('plein intelligent', () => {
  const t = Date.parse('2026-12-28T12:00:00Z');
  const st = (id: number, prix: number, lon: number, lat = 45.05, maj = '2026-12-28T08:00:00+00:00') => lireStation({ id, geom: { lat, lon }, pop: 'R', adresse: "ROUTE DE L'ISLE", ville: 'SAINT-REMY SUR AVRE', gazole_prix: prix, gazole_maj: maj }, V, route, t);
  it('écarte les stations trop loin, sans prix ou aux prix périmés', () => { expect(st(1, 1.6, 4.06)).toBeNull(); expect(st(1, 0, 4)).toBeNull(); expect(st(1, 1.6, 4, 45.05, '2026-12-10T08:00:00+00:00')).toBeNull(); });
  it('compte le carburant du détour', () => { const s = st(1, 1.6, 4.02)!; expect(s.cout).toBeGreaterThan(64); expect(s.cout).toBeLessThan(64.6); expect(s.ville).toBe('Saint-Remy sur Avre'); expect(s.adresse).toBe("Route de L'Isle"); });
  it('préfère le moins cher au total, dans la limite de l’autonomie', () => {
    const l = [st(1, 1.70, 4)!, st(2, 1.60, 4.01)!, st(3, 1.50, 4.0, 45.089)!];
    expect(classer(l, V).map((s) => s.id)).toEqual(['3', '2', '1']);
    expect(classer(l, { ...V, autonomie: 9 }).map((s) => s.id)).toEqual(['2', '1']);
  });
});
describe('choix des stations', () => {
  const s = (id: string, km: number, cout: number) => ({ id, s: km * 1000, cout }) as never as Parameters<typeof espacer>[0][number];
  it('propose des stations réparties sur le trajet', () => { expect(espacer([s('a', 455, 70), s('b', 457, 71), s('c', 200, 72), s('d', 210, 73), s('e', 90, 74)]).map((x) => x.id)).toEqual(['a', 'c', 'e']); expect(espacer([s('a', 5, 70), s('b', 6, 71)])).toHaveLength(2); });
  it('limite le nombre de demandes', () => { const g = tronconner(Array.from({ length: 900 }, (_, i) => s(`${i}`, i, 70 + (i % 7))), 900_000); expect(g.length).toBeLessThanOrEqual(7); expect(g.every((x) => x.length <= 9 && x.at(-1)!.s - x[0].s <= 60_000)).toBe(true); });
});
describe('formats', () => {
  it('écrit et dit les distances', () => { expect(km(234)).toBe('250 m'); expect(km(1230)).toBe('1,2 km'); expect(km(23_400)).toBe('23 km'); expect(kmDits(1500)).toBe('1 virgule 5 kilomètre'); expect(kmDits(612)).toBe('600 mètres'); expect(duree(3900)).toBe('1 h 05'); });
});
describe('recherche', () => {
  it('garde un seul Lyon, le plus parlant, en tête', () => {
    const f = (c: [number, number], properties: object) => lireLieu({ geometry: { coordinates: c }, properties: properties as Record<string, unknown> })!;
    const l = ranger([
      f([4.824, 45.767], { name: ['Lyon'], toponym: 'Lyon', category: ['administratif', 'commune'] }),
      f([4.835, 45.758], { label: 'Lyon', name: 'Lyon', type: 'municipality', postcode: '69001', city: 'Lyon', context: '69, Rhône, Auvergne-Rhône-Alpes' }),
      f([4.829, 45.763], { name: ['Lyon'], toponym: 'Lyon', category: ['lieu-dit habité'], city: ['Lyon'] }),
      f([1.538, 43.403], { name: ['Lyon'], toponym: 'Lyon', category: ['lieu-dit habité'], postcode: ['31560'], city: ['Saint-Léon'] }),
      f([2.373, 48.845], { name: ['Gare de Lyon'], toponym: 'Gare de Lyon', category: ['station de métro'], postcode: ['75012'], city: ['Paris 12e Arrondissement', 'Paris'] })], 'lyon');
    expect(l.map((x) => `${x.nom} | ${x.detail}`)).toEqual(['Lyon | 69001, Rhône, Auvergne-Rhône-Alpes', 'Gare de Lyon | Station de métro, 75012 Paris', 'Lyon | Lieu-dit habité, 31560 Saint-Léon']);
  });
});
describe('partage', () => {
  const t = { dest: { nom: 'Évry — « ça » 🚗', lat: 48.62345, lon: 2.4444 }, arrets: [{ nom: 'Station', lat: 48.1, lon: 2.1 }], depart: null, sansPeage: true };
  it('retrouve le trajet envoyé', () => { expect(lireTrajet(ecrireLien(t))).toEqual(t); });
  it('refuse les liens abîmés ou absurdes', () => { for (const x of ['', '#t=', '#t=abcdefghijk', '#c=ABCD2345', `#t=${btoa(JSON.stringify([0, [900, 2, 'x'], [], 0]))}`, `#t=${btoa('[0,null,[],0]')}`]) expect(lireTrajet(x.replace(/=+$/, ''))).toBeNull(); });
});
describe('coûts et limites', () => {
  it('estime le péage à moins de 7 % des tarifs publiés en 2026', () => { for (const [k, e] of [[412, 41.28], [688, 69.44], [552, 60.9], [269, 28.17]]) expect(Math.abs(peageEstime({ peage: k * 1000 } as Route) - e) / e).toBeLessThan(0.07); expect(peageEstime({ peage: 0 } as Route)).toBe(0); });
  it('retrouve la limitation en cours', () => { const l = [{ s: 0, kmh: 50 }, { s: 900, kmh: 0 }, { s: 2000, kmh: 130 }]; expect([0, 899, 900, 5000].map((s) => limiteA(l, s))).toEqual([50, 50, 0, 130]); expect(limiteA([], 10)).toBe(0); });
});
describe('carte souvenir', () => {
  const rouler = (l: Fix[]) => { const g = new Guide(route), j = new Journal(0); for (const f of l) j.noter(route, g.avancer(f), f); return j; };
  it('mesure le chemin parcouru, même avec peu de positions', () => {
    const j = rouler([0, 2000, 6000, 11_000, 14_990].map((s, i) => fix(s, i * 1000)));
    expect(j.metres).toBeCloseTo(14_990, -2); expect(j.trace.length).toBeGreaterThan(140);
  });
  it('ne compte pas les tremblements du GPS à l’arrêt', () => { const j = rouler(Array.from({ length: 60 }, (_, i) => ({ ...fix(3000, i * 1000), lon: 4.002 + (i % 2) * 0.00005, vitesse: 0 }))); expect(j.metres).toBeLessThan(30); });
  it('garde les détours hors de la route prévue', () => { const j = rouler([0, 1, 2, 3, 4, 5, 6].map((i) => ({ lat: 45.01 + i * 0.001, lon: 4.005, vitesse: 20, cap: 0, precision: 8, t: i * 1000 }))); expect(j.metres).toBeCloseTo(667, -1); });
  it('met le tracé à l’échelle sans le déformer', () => { const p = cadrerTrace(route.ligne, 600, 400), xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); expect(Math.min(...xs, ...ys)).toBeGreaterThanOrEqual(-0.01); expect(Math.max(...ys)).toBeCloseTo(400, 1); expect(Math.max(...xs)).toBeLessThanOrEqual(600.01); expect((Math.max(...ys) - Math.min(...ys)) / (Math.max(...xs) - Math.min(...xs))).toBeCloseTo(2, 1); expect(p[0][1]).toBeGreaterThan(p.at(-1)![1]); });
  it('n’affiche jamais une adresse', () => {
    expect(villeDe({ nom: '12 Rue de Lyon', detail: '75012 Paris' })).toBe('Paris'); expect(villeDe({ nom: 'Gare', detail: 'Station de métro, 75012 Paris' })).toBe('Paris'); expect(villeDe({ nom: 'Lyon', detail: '69001, Rhône, Auvergne-Rhône-Alpes' })).toBe('Lyon');
    expect(villeDe({ nom: 'Point sur la carte', detail: '48.1, 2.3' })).toBe(''); expect(villeDe({ nom: '3 rue sans ville' })).toBe(''); expect(kilometres(462_300)).toBe('462'); expect(kilometres(4230)).toBe('4,2');
  });
});
describe('limitation sans destination', () => {
  const attendre = () => new Promise((r) => setTimeout(r, 0));
  async function rouler(l: Fix[], rep: (n: number) => Troncon | null | Error) {
    let n = 0; const vues: number[] = [], x = new LimiteLibre(async () => { const r = rep(n++); if (r instanceof Error) throw r; return r; }, () => undefined);
    for (const f of l) { x.noter(f); await attendre(); vues.push(x.kmh); }
    return { x, n: () => n, vues };
  }
  const droit = (n: number, pas = 25) => Array.from({ length: n }, (_, i) => ({ ...fix(100 + i * pas, i * 1000), cap: 0 }));
  it('n’interroge qu’en changeant de tronçon', async () => { const r = await rouler(droit(60), () => ({ kmh: 90, reste: 2000 })); expect(r.n()).toBe(1); expect(r.x.kmh).toBe(90); });
  it('suit les changements, sans dépasser une demande toutes les cinq secondes', async () => { const r = await rouler(droit(60), (n) => ({ kmh: n % 2 ? 80 : 50, reste: 30 })); expect(r.n()).toBeGreaterThan(5); expect(r.n()).toBeLessThanOrEqual(12); expect(new Set(r.vues)).toContain(80); });
  it('redemande après un virage', async () => { const l = droit(10), v = Array.from({ length: 10 }, (_, i) => ({ ...l[9], lon: l[9].lon + (i + 1) * 0.0003, cap: 90, t: (10 + i) * 1000 })); expect((await rouler([...l, ...v], () => ({ kmh: 50, reste: 5000 }))).n()).toBe(2); });
  it('n’affiche rien plutôt qu’une valeur périmée', async () => { const r = await rouler(droit(30), (n) => (n ? new Error('réseau') : { kmh: 50, reste: 40 })); expect(r.vues.at(-1)).toBe(0); expect(r.n()).toBeLessThanOrEqual(3); });
  it('ne demande rien à l’arrêt', async () => { expect((await rouler(Array.from({ length: 40 }, (_, i) => fix(500, i * 1000)), () => ({ kmh: 50, reste: 9 }))).n()).toBe(0); });
  it('lit la vraie forme des réponses', () => {
    const t = lireTroncon({ edges: [{ speed_limit: 70, length: 0.138, source_percent_along: 0.005, target_percent_along: 0.13 }], matched_points: [{ type: 'matched', edge_index: 0, distance_along_edge: 0.130678 }] })!;
    expect(t.kmh).toBe(70); expect(t.reste).toBeCloseTo(960, -1); expect(lireTroncon({ edges: [], matched_points: [{ type: 'unmatched' }] })).toBeNull(); expect(lireTroncon({ edges: [{ length: 0.1 }], matched_points: [{ type: 'matched', edge_index: 0, distance_along_edge: 1 }] })!.kmh).toBe(0);
  });
});
describe('frais et économies', () => {
  const f = (x: Partial<Frais>): Frais => ({ peage: 43, carburant: 59, autres: 0, personnes: 4, retour: false, ...x });
  it('partage sans jamais dépasser le coût réel', () => {
    expect(totalFrais(f({}))).toBe(102); expect(partFrais(f({}))).toBe(25.5); expect(partFrais(f({ personnes: 3, peage: 10, carburant: 0 }))).toBe(3.33);
    expect(totalFrais(f({ retour: true, autres: 12.4 }))).toBe(216.4); expect(partFrais(f({ peage: 0.1, carburant: 0.2, personnes: 1 }))).toBe(0.3);
    for (let n = 1; n < 10; n++) expect(partFrais(f({ personnes: n })) * n).toBeLessThanOrEqual(102.0001);
  });
  it('compte les kilomètres à péage déjà faits', () => { expect(peageJusqua(route, 0)).toBe(0); expect(peageJusqua(route, 4000)).toBeCloseTo(4000, 0); expect(peageJusqua(route, 14_000)).toBeCloseTo(10_000, 0); });
  const st = (prix: number, cout: number, autoroute = false) => ({ ville: 'Beaune', prix, cout, autoroute }) as never as Parameters<typeof prevoirPlein>[0];
  const r = (moyenne: number, autoroute: number | null) => ({ stations: [], moyenne, autoroute, nombre: 9 });
  it('compare à l’autoroute, sinon à la moyenne, détour déduit', () => {
    const a = prevoirPlein(st(1.6, 64.5), r(1.7, 1.9), V, 0)!; expect(a.quoi).toBe('autoroute'); expect(gainPlein(a)).toBeCloseTo(11.5, 2); expect(gainPlein(a, 20)).toBeCloseTo(5.5, 2);
    expect(prevoirPlein(st(1.6, 64), r(1.7, null), V, 0)!.quoi).toBe('moyenne'); expect(prevoirPlein(st(1.9, 76, true), r(1.7, 1.9), V, 0)).toBeNull(); expect(prevoirPlein(st(1.7, 68), r(1.7, null), V, 0)).toBeNull();
  });
  it('additionne par année', () => { const l = [{ t: Date.parse('2026-03-01'), type: 'plein' as const, lieu: '', euros: 8.6 }, { t: Date.parse('2025-03-01'), type: 'peage' as const, lieu: '', euros: 40 }, { t: Date.parse('2026-05-01'), type: 'plein' as const, lieu: '', euros: 0.1 }]; expect(totalEconomies(l, 2026)).toBe(8.7); expect(totalEconomies(l)).toBe(48.7); });
});
describe('cortège', () => {
  const l = ['moi', 'tete', 'loin', 'perdu'].map((id) => ({ id })), s: Record<string, number | null> = { moi: 5000, tete: 6200, loin: 1000, perdu: null };
  it('range les voitures de la tête à la queue', () => { const r = rangerCortege(l, 'moi', (m) => s[m.id]); expect(r.route.map((x) => [x.m.id, x.ecart, x.avance])).toEqual([['tete', null, 1200], ['moi', 1200, 0], ['loin', 4000, -4000]]); expect(r.ailleurs.map((m) => m.id)).toEqual(['perdu']); });
  it('sans route, personne n’est classé', () => { const r = rangerCortege(l, 'moi', () => null); expect(r.route).toEqual([]); expect(r.ailleurs).toHaveLength(4); });
});
