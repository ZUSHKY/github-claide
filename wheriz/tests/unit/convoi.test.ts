import { describe, expect, it } from 'vitest';
import { Convoi, Debit, decode, origineOk } from '../../src/server/convoi.ts';
import { cumuler } from '../../src/client/geo.ts';
import { estCode, nouveauCode, OUBLI_MS, type C2S, type S2C, type Vue } from '../../src/shared/protocole.ts';

const J = (n: number) => String(n).padStart(32, '0');
function table() {
  let t = 1_000_000; const recu = new Map<string, S2C[]>(), fermes: string[] = [];
  const c = new Convoi({ maintenant: () => t, envoyer: (id, m) => { recu.set(id, [...(recu.get(id) ?? []), m]); }, fermer: (id) => { fermes.push(id); } });
  const salut = (n: number, mode: 'cree' | 'lien' | 'code' | 'retour' = 'lien', x: object = {}) => c.recevoir(`c${n}`, { t: 'salut', jeton: J(n), nom: `P${n}`, couleur: 0, mode, destination: null, ...x });
  const vue = (n: number): Vue => { c.diffuser(); return (recu.get(`c${n}`)!.filter((m) => m.t === 'vue').at(-1) as { v: Vue }).v; };
  return { c, recu, fermes, salut, vue, passe: (ms: number) => { t += ms; } };
}
const pos = { lat: 48, lon: 2, cap: 90, vitesse: 30, reste: 1000, arrivee: null };

describe('convoi', () => {
  it('partage positions, destination et arrêt, sans jamais révéler les jetons', () => {
    const { c, salut, vue } = table();
    salut(1, 'cree', { destination: { nom: 'Lyon', lat: 45.7, lon: 4.8 } }); salut(2);
    c.recevoir('c1', { t: 'pos', pos }); c.recevoir('c2', { t: 'arret', e: { nom: 'Station', lat: 47, lon: 3 } });
    const v = vue(2);
    expect(v.membres.map((m) => m.nom)).toEqual(['P1', 'P2']); expect(v.membres[0].pos?.lat).toBe(48);
    expect(v.destination?.nom).toBe('Lyon'); expect(v.arret?.nom).toBe('Station'); expect(JSON.stringify(v)).not.toContain(J(1));
  });
  it('donne une couleur différente à chacun', () => { const { salut, vue } = table(); salut(1); salut(2); salut(3); expect(new Set(vue(1).membres.map((m) => m.couleur)).size).toBe(3); });
  it('refuse un code tapé qui ne correspond à rien, et le treizième', () => {
    const a = table(); a.salut(1, 'code'); expect(a.recu.get('c1')![0]).toEqual({ t: 'fin', raison: 'introuvable' });
    const b = table(); for (let i = 1; i <= 13; i++) b.salut(i); expect(b.recu.get('c13')![0]).toEqual({ t: 'fin', raison: 'complet' });
  });
  it('garde dix minutes celui qui passe dans un tunnel, puis l’efface', () => {
    const { c, salut, vue, passe } = table(); salut(1); salut(2); c.recevoir('c2', { t: 'pos', pos }); c.couper('c2');
    expect(vue(1).membres[1].enLigne).toBe(false); passe(OUBLI_MS + 1); c.menage(); expect(vue(1).membres).toHaveLength(1);
  });
  it('efface tout de suite celui qui quitte', () => { const { c, salut, vue, fermes } = table(); salut(1); salut(2); c.recevoir('c2', { t: 'pos', pos }); c.recevoir('c2', { t: 'quitte' }); expect(vue(1).membres).toHaveLength(1); expect(fermes).toContain('c2'); });
  it('reprend sa place après une coupure', () => { const { c, salut, vue } = table(); salut(1); salut(2); const id = vue(2).moi; c.couper('c2'); salut(2, 'retour'); expect(vue(2).moi).toBe(id); expect(vue(1).membres).toHaveLength(2); });
  it('ignore les données absurdes', () => {
    const { c, salut, vue } = table(); salut(1);
    c.recevoir('c1', { t: 'pos', pos: { ...pos, lat: 1000 } } as C2S); expect(vue(1).membres[0].pos).toBeNull();
    expect(c.recevoir('c1', { t: 'phrase', k: 'constructor' } as never)).toBe(false); expect(c.recevoir('c1', { t: 'signal', k: 'toString', lat: 1, lon: 1 } as never)).toBe(false);
    expect(decode('{')).toBeNull(); expect(decode('null')).toBeNull(); expect(decode('x'.repeat(5000))).toBeNull();
  });
  it('limite le débit', () => { const d = new Debit(); let n = 0; for (let i = 0; i < 100; i++) if (d.ok(1000)) n++; expect(n).toBe(20); expect(d.ok(2000)).toBe(true); });
  it('vérifie codes et origine', () => { for (let i = 0; i < 50; i++) expect(estCode(nouveauCode())).toBe(true); expect(estCode('ABC')).toBe(false); expect(origineOk('https://ailleurs.fr', 'wheriz.fr')).toBe(false); expect(origineOk('https://wheriz.fr', 'wheriz.fr')).toBe(true); expect(cumuler([])).toEqual([0]); });
});
