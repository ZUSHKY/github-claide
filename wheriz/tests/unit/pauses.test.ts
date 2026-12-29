import { describe, expect, it } from 'vitest';
import { Convoi } from '../../src/server/convoi.ts';
import { choisirTrois, lireServices, metreA, nomAire, tempsA, type Candidate } from '../../src/client/pauses.ts';
import { corriger, type Route } from '../../src/client/itineraire.ts';
import { VOTE_MS, type C2S, type OptionPause, type S2C, type Vue } from '../../src/shared/protocole.ts';

const o = (nom: string): OptionPause => ({ nom, lat: 47, lon: 3, atout: 'rapide', services: ['toilettes'], detour: 120, prix: 1.8, carburant: 'Gazole' });
function scene(n: number) {
  let t = 1_000_000; const recu = new Map<string, S2C[]>(), c = new Convoi({ maintenant: () => t, envoyer: (id, m) => { recu.set(id, [...(recu.get(id) ?? []), m]); }, fermer: () => undefined });
  for (let i = 1; i <= n; i++) c.recevoir(`c${i}`, { t: 'salut', jeton: String(i).padStart(32, '0'), nom: `P${i}`, couleur: 0, mode: 'lien', destination: null });
  const vue = (i = 1): Vue => { c.diffuser(); return (recu.get(`c${i}`)!.filter((m) => m.t === 'vue').at(-1) as { v: Vue }).v; };
  const dire = (i: number, m: C2S) => c.recevoir(`c${i}`, m);
  return { c, vue, dire, passe: (ms: number) => { t += ms; } };
}
describe('vote', () => {
  it('retient la majorité dès que tout le monde a répondu', () => { const s = scene(3); s.dire(1, { t: 'vote-ouvrir', options: [o('A'), o('B'), o('C')] }); s.dire(1, { t: 'vote', i: 0 }); s.dire(2, { t: 'vote', i: 1 }); expect(s.vue().vote!.resultat).toBeNull(); s.dire(3, { t: 'vote', i: 1 }); expect(s.vue().vote!.resultat).toBe(1); expect(s.dire(3, { t: 'vote', i: 0 })).toBe(false); });
  it('à égalité, suit la personne qui propose', () => { const s = scene(2); s.dire(1, { t: 'vote-ouvrir', options: [o('A'), o('B'), o('C')] }); s.dire(2, { t: 'vote', i: 0 }); s.dire(1, { t: 'vote', i: 2 }); expect(s.vue().vote!.resultat).toBe(2); });
  it('permet de changer d’avis et de passer son tour', () => { const s = scene(3); s.dire(1, { t: 'vote-ouvrir', options: [o('A'), o('B')] }); s.dire(1, { t: 'vote', i: 0 }); s.dire(1, { t: 'vote', i: 1 }); s.dire(2, { t: 'vote', i: -1 }); s.dire(3, { t: 'vote', i: -1 }); expect(s.vue().vote!.resultat).toBe(1); });
  it('se clôt tout seul au bout de deux minutes', () => { const s = scene(2); s.dire(1, { t: 'vote-ouvrir', options: [o('A'), o('B')] }); s.dire(1, { t: 'vote', i: 1 }); s.passe(VOTE_MS - 1); expect(s.c.menage()).toBe(false); s.passe(2); expect(s.c.menage()).toBe(true); expect(s.vue().vote!.resultat).toBe(1); });
  it('n’attend pas une voiture hors ligne', () => { const s = scene(2); s.dire(1, { t: 'vote-ouvrir', options: [o('A'), o('B')] }); s.dire(1, { t: 'vote', i: 0 }); s.c.couper('c2'); expect(s.vue().vote!.resultat).toBe(0); });
  it('seule la personne qui propose peut clore, et un seul vote à la fois', () => { const s = scene(3); s.dire(1, { t: 'vote-ouvrir', options: [o('A'), o('B')] }); const id = s.vue().vote!.id; s.dire(2, { t: 'vote-ouvrir', options: [o('X'), o('Y')] }); expect(s.vue().vote!.id).toBe(id); s.dire(2, { t: 'vote-fermer' }); expect(s.vue().vote!.resultat).toBeNull(); s.dire(1, { t: 'vote-fermer' }); expect(s.vue().vote!.resultat).toBe(-1); s.dire(2, { t: 'vote-ouvrir', options: [o('X'), o('Y')] }); expect(s.vue().vote!.id).not.toBe(id); });
  it('refuse les propositions absurdes', () => { const s = scene(1); for (const l of [[], [o('A')], [o('A'), { ...o('B'), lat: 900 }], [o('A'), { ...o('B'), atout: 'constructor' }], 'x']) s.dire(1, { t: 'vote-ouvrir', options: l } as never); expect(s.vue().vote).toBeNull(); s.dire(1, { t: 'vote-ouvrir', options: [o('A'), { ...o('B'), services: ['toString', 'manger'] }] } as never); expect(s.vue().vote!.options[1].services).toEqual(['manger']); expect(s.dire(1, { t: 'vote', i: 7 })).toBe(false); });
});
describe('choix des pauses', () => {
  const c = (id: string, x: Partial<Candidate>): Candidate => ({ id, nom: id, lat: 47, lon: 3, autoroute: true, services: ['toilettes', 'manger'], s: 0, ecart: 0, prix: 2, detour: 60, ...x });
  it('propose trois arrêts différents, chacun avec son atout', () => { const l = choisirTrois([c('loin', { detour: 400 }), c('direct', { detour: 5 }), c('complet', { services: ['toilettes', 'manger', 'enfants', 'boutique'] }), c('pas-cher', { prix: 1.7, detour: 300 })], [], 'Gazole'); expect(l.map((x) => [x.nom, x.atout])).toEqual([['direct', 'rapide'], ['complet', 'complete'], ['pas-cher', 'prix']]); });
  it('respecte d’abord les besoins', () => { const l = choisirTrois([c('sans', { detour: 0, services: ['toilettes'] }), c('avec', { detour: 200 })], ['manger'], 'Gazole'); expect(l[0].nom).toBe('avec'); expect(l).toHaveLength(2); });
  it('rend les noms officiels lisibles', () => {
    expect(nomAire('AUTOROUTE A7, AIRE DE SAULCE', 'Saulce')).toBe('Aire de Saulce'); expect(nomAire('AIRE DE REBUTY A55', 'Le Rove')).toBe('Aire de Rebuty'); expect(nomAire('A6 AIRE DES LOCHERES', 'x')).toBe('Aire des Locheres'); expect(nomAire('Aire de La Chaponne Autoroutea6', 'x')).toBe('Aire de La Chaponne');
    expect(nomAire('AUTOROUTE A 20', 'SAINT-SULPICE-LES-FEUILLES')).toMatch(/^Station, Saint-Sulpice/); expect(nomAire('Aire de Nauze Vert, RN 20', 'x')).toBe('Aire de Nauze Vert');
  });
  it('ne croit pas aux quatorze minutes pour une aire au bord de la route', () => { expect(corriger(606, 848).s).toBeCloseTo(191, 0); expect(corriger(53, 542).s).toBeLessThan(100); expect(corriger(13_729, 724).s).toBe(724); expect(corriger(-20, -3)).toEqual({ m: 0, s: 0 }); expect(nomAire('AIRE DE NEMOURS OUEST', 'x', true)).toBe('Aire de Nemours Ouest'); expect(nomAire('AUTOROUTE A 6', 'BLIGNY', true)).toBe('Aire d’autoroute, Bligny'); });
  it('traduit les services', () => { expect(lireServices(['Toilettes publiques', 'Restauration à emporter', 'Restauration sur place', 'Espace bébé', 'Laverie'])).toEqual(['toilettes', 'manger', 'enfants']); expect(lireServices(null)).toEqual([]); });
  it('passe du temps à la distance et retour', () => { const r = { longueur: 3000, manoeuvres: [{ s: 0, longueur: 1000, temps: 100 }, { s: 1000, longueur: 2000, temps: 100 }, { s: 3000, longueur: 0, temps: 0 }] } as Route; expect(metreA(r, 50)).toBe(500); expect(metreA(r, 150)).toBe(2000); expect(metreA(r, 999)).toBe(3000); expect(tempsA(r, 2000)).toBe(150); });
});
