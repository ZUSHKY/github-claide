import { describe, expect, it } from 'vitest';
import { Suivi } from '../../src/server/suivi.ts';
import { codeSuivi, estCodeSuivi, OUBLI_MS, type EtatSuivi, type SuiviS2C, type VueSuivi } from '../../src/shared/protocole.ts';
const J = 'a'.repeat(32), e: EtatSuivi = { lat: 48, lon: 2, cap: 10, ville: 'Lyon', but: { lat: 45.7, lon: 4.8 }, arrivee: 1e12, reste: 5000, simule: false, couleur: 3, fait: 1000 };
async function scene() {
  let t = 1000; const recu = new Map<string, SuiviS2C[]>(), fermes: string[] = [], code = await codeSuivi(J);
  const s = new Suivi(code, { maintenant: () => t, envoyer: (id, m) => { recu.set(id, [...(recu.get(id) ?? []), m]); }, fermer: (id) => { fermes.push(id); } });
  const vue = (id: string): VueSuivi => { s.diffuser(); return (recu.get(id)!.filter((m) => m.t === 'suivi').at(-1) as { v: VueSuivi }).v; };
  return { s, recu, fermes, vue, passe: (ms: number) => { t += ms; } };
}
describe('suis-moi', () => {
  it('donne un code stable, qui ne révèle pas le jeton', async () => { const c = await codeSuivi(J); expect(estCodeSuivi(c)).toBe(true); expect(await codeSuivi(J)).toBe(c); expect(await codeSuivi('b'.repeat(32))).not.toBe(c); });
  it('montre la position aux proches et compte les spectateurs', async () => {
    const { s, vue, recu } = await scene(); await s.recevoir('m', { t: 'meneur', jeton: J, nom: 'Léa' }); await s.recevoir('p', { t: 'voir' }); await s.recevoir('m', { t: 'trace', trace: 'abc' }); await s.recevoir('m', { t: 'etat', e });
    const v = vue('p'); expect(v.nom).toBe('Léa'); expect(v.etat?.ville).toBe('Lyon'); expect(v.etat?.couleur).toBe(3); expect(v.trace).toBe('abc'); expect(vue('p').trace).toBeUndefined(); expect(recu.get('m')!.at(-1)).toEqual({ t: 'spectateurs', n: 1 }); expect(JSON.stringify(recu.get('p'))).not.toContain(J);
  });
  it('un proche ne peut ni publier ni prendre la place', async () => {
    const { s, vue, fermes } = await scene(); await s.recevoir('m', { t: 'meneur', jeton: J, nom: 'Léa' }); await s.recevoir('m', { t: 'etat', e }); await s.recevoir('p', { t: 'voir' });
    expect(await s.recevoir('p', { t: 'etat', e: { ...e, lat: 1 } })).toBe(false); expect(await s.recevoir('p', { t: 'fini', arrive: true })).toBe(false); expect(vue('p').etat?.lat).toBe(48);
    expect(await s.recevoir('x', { t: 'meneur', jeton: 'b'.repeat(32), nom: 'Intrus' })).toBe(false); expect(fermes).toContain('x'); expect(vue('p').nom).toBe('Léa');
  });
  it('efface tout à l’arrivée', async () => { const { s, vue } = await scene(); await s.recevoir('m', { t: 'meneur', jeton: J, nom: 'Léa' }); await s.recevoir('p', { t: 'voir' }); await s.recevoir('m', { t: 'trace', trace: 'abc' }); await s.recevoir('m', { t: 'etat', e }); await s.recevoir('m', { t: 'fini', arrive: true }); const v = vue('p'); expect(v.fini).toBe('arrive'); expect(v.etat).toBeNull(); expect(v.trace).toBe(''); expect(await s.recevoir('m', { t: 'etat', e })).toBe(false); });
  it('garde la dernière position dix minutes dans un tunnel, puis l’efface', async () => { const { s, vue, passe } = await scene(); await s.recevoir('m', { t: 'meneur', jeton: J, nom: 'Léa' }); await s.recevoir('p', { t: 'voir' }); await s.recevoir('m', { t: 'etat', e }); s.couper('m'); expect(vue('p').enLigne).toBe(false); expect(vue('p').etat).not.toBeNull(); expect(s.menage()).toBe(false); passe(OUBLI_MS + 1); expect(s.menage()).toBe(true); expect(vue('p').etat).toBeNull(); });
  it('ignore les données absurdes', async () => { const { s } = await scene(); await s.recevoir('m', { t: 'meneur', jeton: J, nom: 'Léa' }); expect(await s.recevoir('m', { t: 'etat', e: { ...e, but: null } as never })).toBe(false); expect(await s.recevoir('m', { t: 'trace', trace: 'x'.repeat(7000) })).toBe(false); expect(await s.recevoir('m', { t: 'trace', trace: '<script>' })).toBe(false); });
});
