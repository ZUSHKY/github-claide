import { describe, expect, it } from 'vitest';
import { FORMATS, type Format } from '../../src/shared/config.ts';
import { entier, graine } from '../../src/server/moteur/hasard.ts';
import { legales, LOTS, nouvellePioche, placesRestantes, prendre, prendreSuite, proposer, question, questions, intensite } from '../../src/server/moteur/pioche.ts';

/** Une partie entière de tirages, en choisissant au hasard parmi les cartes proposées. */
function partie(format: Format, seed: number) {
  const h = graine(seed), p = nouvellePioche(format), sorties: number[] = [];
  for (let m = 0; m < 5; m++) {
    p.manche = m; p.faites = 0;
    while (placesRestantes(p) > 0) {
      const cartes = proposer(p, h);
      expect(cartes.length).toBeGreaterThan(0);
      expect(cartes.length).toBeLessThanOrEqual(3);
      expect(new Set(cartes).size).toBe(cartes.length);
      expect(cartes).not.toContain(42);
      const id = cartes[entier(h, cartes.length)]!;
      prendre(p, id); sorties.push(id);
      if (id === 41) { prendreSuite(p); sorties.push(42); }
    }
    expect(p.faites).toBe(format / 5);
  }
  return sorties;
}

describe('les 100 questions', () => {
  it('sont complètes et rangées dans la bonne manche', () => {
    expect(questions.map((q) => q.id)).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
    expect(new Set(questions.map((q) => q.texte)).size).toBe(100);
    expect(new Set(questions.map((q) => q.categorie)).size).toBe(10);
    expect(LOTS.flat().sort((a, b) => a - b)).toEqual(questions.map((q) => q.id));
    for (const l of LOTS) { expect(l).toHaveLength(20); expect(new Set(l.map((id) => question(id).categorie)).size).toBe(2); }
    for (const q of questions) expect(intensite(q.id)).toSatisfy((n: number) => n >= 1 && n <= 5);
  });
});

describe('le tirage', () => {
  for (const format of FORMATS) {
    it(`tient sur ${format} questions, 400 parties`, () => {
      let duos = 0, tardives = 0;
      for (let s = 0; s < 400; s++) {
        const l = partie(format, s * 7 + format);
        expect(l).toHaveLength(format);
        expect(new Set(l).size).toBe(format);
        l.forEach((id, i) => expect(LOTS[Math.floor(i / (format / 5))]).toContain(id));
        expect(l.at(-1)).toBe(100);
        expect(l.includes(41)).toBe(l.includes(42));
        if (l.includes(41)) { duos++; expect(l.indexOf(42)).toBe(l.indexOf(41) + 1); }
        if (l.includes(89)) { tardives++; expect(l.indexOf(89)).toBeGreaterThanOrEqual(format - 3); }
        if (format === 100) expect([...l].sort((a, b) => a - b)).toEqual(questions.map((q) => q.id));
      }
      expect(duos).toBeGreaterThan(0); expect(tardives).toBeGreaterThan(0);
    });
  }
  it('alterne les catégories dès que possible', () => {
    for (let s = 0; s < 100; s++) {
      const h = graine(s), p = nouvellePioche(50);
      for (let m = 0; m < 5; m++) {
        p.manche = m; p.faites = 0;
        while (placesRestantes(p) > 0) {
          const avant = p.derniereCategorie, id = proposer(p, h)[0]!;
          if (question(id).categorie === avant) expect(legales(p).every((x) => question(x).categorie === avant)).toBe(true);
          prendre(p, id); if (id === 41) prendreSuite(p);
        }
      }
    }
  });
  it('ne propose la 41 que s’il reste deux places, et rend les cartes refusées', () => {
    const p = nouvellePioche(15); p.manche = 1; p.faites = 2;
    expect(legales(p)).not.toContain(41);
    p.faites = 1; expect(legales(p)).toContain(41);
    const [a, b] = proposer(p, graine(3)); prendre(p, a!);
    expect(p.restantes[1]).toContain(b); expect(p.restantes[1]).not.toContain(a);
  });
  it('propose d’abord ce que le groupe n’a pas encore vu', () => {
    const p = nouvellePioche(15), vues = LOTS[0]!.slice(0, 19);
    expect(proposer(p, graine(1), vues)[0]).toBe(80);
  });
});
