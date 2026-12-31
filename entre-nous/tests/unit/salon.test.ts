import { describe, expect, it } from 'vitest';
import { ETAPES, REGLES } from '../../src/shared/config.ts';
import { classer, podium } from '../../src/shared/classement.ts';
import { questions } from '../../src/server/moteur/pioche.ts';
import { brut, de, liste, pourcent } from '../../src/shared/texte.ts';
import { HUIT, Table } from './table.ts';

const rangs = (v: number[]) => classer(v.map((n, i) => [`${i}`, n] as const)).flatMap((p) => p.ids.map(() => p.rang));
/** Force la carte retournée, pour tester un cas précis. */
const force = (t: Table, id: number) => { t.jusque('choix'); t.e.tour!.choix = [id]; if (id === 41 || id === 42) t.e.pioche.manche = 1; if (id > 80) t.e.pioche.manche = 4; if (id === 100) t.e.pioche.faites = t.e.pioche.parManche - 1; t.e.pioche.derniereCategorie = null; t.dit(t.lecteur, { t: 'choisir', tour: t.tour(), i: 0 }); };

describe('classement', () => {
  it('utilise les rangs de compétition', () => {
    expect(rangs([5, 2, 1])).toEqual([1, 2, 3]);
    expect(rangs([3, 3, 2])).toEqual([1, 1, 3]);
    expect(rangs([4, 2, 2])).toEqual([1, 2, 2]);
    expect(rangs([8, 0, 0])).toEqual([1]);
    expect(rangs([0, 0])).toEqual([]);
    expect(podium(classer([['a', 1], ['b', 1], ['c', 1], ['d', 1]]))).toHaveLength(1);
  });
  it('écrit le français correctement', () => {
    expect(pourcent(5, 8)).toBe('62,5 %'); expect(pourcent(8, 8)).toBe('100 %'); expect(pourcent(1, 3)).toBe('33,3 %');
    expect(liste(['Ylona', 'Hugo', 'Manon'])).toBe('Ylona, Hugo et Manon');
    expect(de('Ylona')).toBe('d’Ylona'); expect(de('Théo')).toBe('de Théo');
    expect(brut('  <b>Qui</b>\n\u0007 boit ?\u202e ', 160)).toBe('<b>Qui</b> boit ?');
  });
});

describe('salon', () => {
  it('exige trois joueurs, distingue les homonymes, refuse les retardataires et le dix-septième', () => {
    const t = new Table(['Théo', 'théo']);
    expect(t.vue(0).joueurs.map((j) => j.nom)).toEqual(['Théo', 'théo 2']);
    t.dit(0, { t: 'lancer' }); expect(t.e.phase).toBe('salon');
    for (let i = 2; i < 16; i++) t.entre(i, 'Un prénom vraiment très long');
    expect(t.e.joueurs).toHaveLength(16);
    expect(new Set(t.e.joueurs.map((j) => j.nom)).size).toBe(16); expect(new Set(t.e.joueurs.map((j) => j.avatar)).size).toBe(16);
    expect(Math.max(...t.e.joueurs.map((j) => j.nom.length))).toBeLessThanOrEqual(REGLES.nomMax);
    expect(t.entre(16, 'Trop')).toBeNull(); expect(t.recu.get('c16')!.at(-1)).toEqual({ t: 'fin', raison: 'complet' });
    t.dit(1, { t: 'lancer' }); expect(t.e.phase).toBe('salon');
    t.dit(0, { t: 'lancer' }); expect(t.e.phase).toBe('manche');
    t.dit(5, { t: 'quitter' });
    expect(t.entre(17, 'Tard')).toBeNull(); expect(t.recu.get('c17')!.at(-1)).toEqual({ t: 'fin', raison: 'lancee' });
  });
  it('laisse l’hôte exclure, sans retour possible, et réserve les réglages', () => {
    const t = new Table(HUIT);
    t.dit(1, { t: 'exclure', id: t.id(2) }); expect(t.e.joueurs).toHaveLength(8);
    t.dit(1, { t: 'reglages', r: { format: 15 } }); expect(t.e.reglages.format).toBe(50);
    t.dit(0, { t: 'exclure', id: t.id(2) }); expect(t.e.joueurs).toHaveLength(7);
    expect(t.entre(2, 'Hugo', 'c2b')).toBeNull(); expect(t.recu.get('c2b')!.at(-1)).toEqual({ t: 'fin', raison: 'exclu' });
    t.dit(0, { t: 'reglages', r: { format: 7 as never, duree: 20 } }); expect(t.e.reglages).toMatchObject({ format: 50, duree: 20 });
  });
});

describe('un tour', () => {
  it('se joue comme dans l’histoire de Théo : 5, 2, 1', () => {
    const t = new Table(HUIT); t.dit(0, { t: 'lancer' });
    t.ouvre();
    expect(t.e.phase).toBe('vote');
    t.votent([3, 3, 3, 2, 3, 2, 1, 3]);
    expect(t.e.phase).toBe('decompte'); expect(t.vue(1).tour!.resultat).toBeNull();
    t.jusque('revelation');
    for (const qui of [0, 3, 7]) expect(t.vue(qui).tour!.resultat).toEqual({ exprimes: 8, blancs: 0, unanimite: false, marches: [{ rang: 1, voix: 5, ids: [t.id(3)] }, { rang: 2, voix: 2, ids: [t.id(2)] }, { rang: 3, voix: 1, ids: [t.id(1)] }] });
    const l = t.lecteur;
    t.passe(); expect(t.e.phase).toBe('revelation');
    t.jusque('defense'); t.avance(ETAPES.defense + 60_000); expect(t.e.phase).toBe('defense');
    const tour = t.tour(); t.dit(l, { t: 'passerMain', tour }); t.dit(l, { t: 'passerMain', tour }); t.dit(0, { t: 'passerMain', tour });
    expect(t.e.phase).toBe('choix'); expect(t.e.numTour).toBe(2); expect(t.lecteur).not.toBe(l);
  });
  it('gère 3/3/2, 4/2/2, l’unanimité, les abstentions et le vide', () => {
    const joue = (v: (number | null)[]) => { const t = new Table(HUIT); t.dit(0, { t: 'lancer' }); t.ouvre(); t.votent(v); if (t.e.phase === 'vote') t.avance(20_000); t.jusque('defense'); return t.vue(0).tour!.resultat!; };
    expect(joue([1, 1, 1, 2, 2, 2, 3, 3]).marches.map((p) => [p.rang, p.voix, p.ids.length])).toEqual([[1, 3, 2], [3, 2, 1]]);
    expect(joue([1, 1, 1, 1, 2, 2, 3, 3]).marches.map((p) => [p.rang, p.voix, p.ids.length])).toEqual([[1, 4, 1], [2, 2, 2]]);
    expect(joue([1, 1, 1, 1, 1, 1, 1, 1])).toMatchObject({ unanimite: true, exprimes: 8 });
    expect(joue([1, 1, 1, 1, 1, 1, 1, null])).toMatchObject({ unanimite: false, exprimes: 7, blancs: 1 });
    expect(joue([1, 1, 1])).toMatchObject({ unanimite: false, exprimes: 3, blancs: 5 });
    expect(joue(HUIT.map(() => null))).toEqual({ marches: [], exprimes: 0, blancs: 8, unanimite: false });
  });
  it('verrouille le premier vote et refuse les votes tardifs', () => {
    const t = new Table(HUIT); t.dit(0, { t: 'lancer' }); t.ouvre();
    t.dit(1, { t: 'voter', tour: t.tour(), pour: t.id(1) }); t.dit(1, { t: 'voter', tour: t.tour(), pour: t.id(2) });
    expect(t.vue(1).moi!.vote).toEqual({ pour: t.id(1) }); expect(t.vue(2).tour!.votes).toEqual({ faits: 1, attendus: 8 });
    t.t += 15_001; t.dit(2, { t: 'voter', tour: t.tour(), pour: t.id(2) });
    expect(t.recu.get('c2')!.at(-1)).toMatchObject({ t: 'erreur' });
    t.jusque('defense'); expect(t.vue(0).tour!.resultat!.exprimes).toBe(1);
    t.dit(3, { t: 'voter', tour: t.tour(), pour: t.id(2) }); expect(t.vue(0).tour!.resultat!.exprimes).toBe(1);
  });
  it('fait tourner la parole équitablement', () => {
    const t = new Table(HUIT, { format: 50 }); t.dit(0, { t: 'lancer' });
    const n = new Map<number, number>();
    for (let k = 0; k < 16; k++) { t.ouvre(); n.set(t.lecteur, (n.get(t.lecteur) ?? 0) + 1); while (t.e.tour?.carte?.duo) { t.votent(HUIT.map(() => 0)); t.jusque('defense'); t.passe(); if (t.e.tour?.carte?.duo !== 2) break; t.ouvre(); } if (t.e.phase === 'vote') { t.votent(HUIT.map(() => 0)); t.jusque('defense'); t.passe(); } }
    expect([...n.values()].reduce((a, b) => a + b)).toBeGreaterThanOrEqual(15);
    expect(Math.max(...n.values()) - Math.min(...n.values())).toBeLessThanOrEqual(1);
  });
});

describe('le duo 41-42', () => {
  it('garde le même lecteur, compte deux questions et une prise de parole', () => {
    const t = new Table(HUIT); t.dit(0, { t: 'lancer' }); force(t, 41);
    const l = t.lecteur, avant = t.vue(0).progression.fait;
    t.ouvre(); t.votent(HUIT.map(() => 1)); t.jusque('defense'); t.passe();
    expect(t.e.phase).toBe('lecture'); expect(t.lecteur).toBe(l); expect(t.vue(l).moi!.carte!.numero).toBe(42);
    expect(t.vue(0).progression.fait).toBe(avant + 1);
    t.ouvre(); t.votent(HUIT.map(() => 2)); t.jusque('defense'); t.passe();
    expect(t.e.phase).toBe('choix'); expect(t.lecteur).not.toBe(l);
  });
  it('passe la 42 avec la 41, mais pas l’inverse', () => {
    const t = new Table(HUIT); t.dit(0, { t: 'lancer' }); force(t, 41);
    const f = t.e.pioche.faites; t.ouvre();
    t.dit(4, { t: 'joker', tour: t.tour() }); expect(t.e.phase).toBe('passee'); expect(t.e.pioche.faites).toBe(f + 1);
    t.jusque('choix'); expect(t.e.pioche.restantes[1]).not.toContain(42); expect(t.e.stats.questions).toBe(0);
  });
});

describe('le joker', () => {
  it('annule tout sans dire qui, une fois par personne', () => {
    const t = new Table(HUIT); t.tv(); t.dit(0, { t: 'lancer' }); t.ouvre();
    t.votent([1, 1, 1]); t.dit(5, { t: 'joker', tour: t.tour() });
    expect(t.e.phase).toBe('passee'); expect(t.e.tour!.bulletins).toEqual({}); expect(t.e.stats.voix).toEqual({});
    expect(t.vue(5).moi!.joker).toBe(false); expect(t.vue(0).moi!.joker).toBe(true);
    for (const qui of [0, 'tv'] as const) { const v = t.vue(qui); expect(JSON.stringify({ ...v, moi: null })).not.toMatch(/joker/i); }
    t.jusque('choix'); t.ouvre(); t.dit(5, { t: 'joker', tour: t.tour() }); expect(t.e.phase).toBe('vote');
  });
  it('fonctionne sur la toute dernière carte', () => {
    const t = new Table(HUIT); t.dit(0, { t: 'lancer' }); force(t, 100);
    t.dit(t.lecteur, { t: 'joker', tour: t.tour() }); t.jusque('ceremonie'); expect(t.vue(0).palmares!.classement).toEqual([]);
  });
});

describe('confidentialité', () => {
  it('ne laisse sortir ni question, ni bulletin, ni jeton vers qui n’y a pas droit', () => {
    const t = new Table(HUIT, { dossiers: true }); t.tv();
    t.dit(6, { t: 'dossiers', textes: ['Qui a cassé le vase ?'] });
    expect(JSON.stringify(t.recu.get('c1'))).not.toContain('vase'); expect(t.vue(1).nbDossiers).toBe(1);
    t.dit(0, { t: 'lancer' }); t.jusque('choix');
    const l = t.lecteur, autres = [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => i !== l);
    expect(t.vue(l).moi!.choix!.length).toBe(3); expect(JSON.stringify(t.vue(l).moi!.choix)).not.toMatch(/Qui parmi/);
    t.dit(l, { t: 'choisir', tour: t.tour(), i: 0 });
    const texte = t.vue(l).moi!.carte!.texte;
    for (const qui of [...autres, 'tv']) { const tout = JSON.stringify(t.recu.get(typeof qui === 'number' ? `c${qui}` : qui)); expect(tout).not.toContain(JSON.stringify(texte).slice(1, -1)); expect(questions.some((q) => tout.includes(q.texte))).toBe(false); }
    t.dit(l, { t: 'ouvrirVote', tour: t.tour() });
    for (const r of t.recu.values()) r.length = 0;
    t.votent([3, 3, 3, 2, 3, 2, 1, 3]); t.jusque('defense');
    for (const [cx, msgs] of t.recu) {
      const tout = JSON.stringify(msgs);
      expect(tout).not.toMatch(/a{20}/); // aucun jeton
      expect(tout).not.toContain('prediction":{"pour'); expect(tout).not.toContain('"bulletins":[');
      for (const m of msgs) if (m.t === 'vue') {
        // Seul son propre bulletin apparaît, et aucun résultat avant la révélation.
        if (cx === 'tv') expect(m.v.moi).toBeNull(); else expect(m.v.moi!.id).toBe(t.id(Number(cx.slice(1))));
        if (['vote', 'decompte'].includes(m.v.phase)) expect(m.v.tour!.resultat).toBeNull();
      }
    }
    expect(t.e.tour!.bulletins).toEqual({}); // et le serveur lui-même a oublié
  });
  it('la TV ne peut rien faire et ne compte pas', () => {
    const t = new Table(['A', 'B']); t.tv(); t.dit(0, { t: 'lancer' }); expect(t.e.phase).toBe('salon');
    t.entre(2, 'C'); t.dit('tv', { t: 'lancer' }); expect(t.e.phase).toBe('salon');
    t.dit(0, { t: 'lancer' }); t.ouvre(); t.dit('tv', { t: 'voter', tour: t.tour(), pour: t.id(0) }); expect(t.vue('tv').tour!.votes).toEqual({ faits: 0, attendus: 3 });
  });
});

describe('musique', () => {
  it('passe du téléphone de l’hôte à la télé, et revient si la télé s’éteint', () => {
    const t = new Table(['A', 'B', 'C']); t.tv(); expect(t.vue(0).musiqueTv).toBe(false);
    t.dit(1, { t: 'musique', oui: true }); expect(t.vue(0).musiqueTv).toBe(false);
    t.dit('tv', { t: 'musique', oui: true }); expect(t.vue(0).musiqueTv).toBe(true);
    t.tv('tv2'); t.dit('tv2', { t: 'musique', oui: false }); expect(t.vue(0).musiqueTv).toBe(true);
    t.s.deconnecter('tv'); expect(t.vue(0).musiqueTv).toBe(false);
    t.dit('tv2', { t: 'musique', oui: true }); t.dit('tv2', { t: 'musique', oui: false }); expect(t.vue(0).musiqueTv).toBe(false);
  });
});

describe('téléphones capricieux', () => {
  it('rend sa place et son vote après un rafraîchissement', () => {
    const t = new Table(HUIT); t.dit(0, { t: 'lancer' }); t.ouvre();
    t.dit(4, { t: 'voter', tour: t.tour(), pour: t.id(2) }); const av = t.vue(4).joueurs.find((j) => j.id === t.id(4))!.avatar;
    t.s.deconnecter('c4'); t.avance(3000); t.entre(4, undefined, 'c4b');
    expect(t.vue('c4b').moi!.vote).toEqual({ pour: t.id(2) }); expect(t.vue('c4b').joueurs.find((j) => j.id === t.id(4))!.avatar).toBe(av); expect(t.e.joueurs).toHaveLength(8);
  });
  it('n’attend pas un absent pour clore, mais compte son vote s’il a voté', () => {
    const t = new Table(HUIT); t.dit(0, { t: 'lancer' }); t.ouvre();
    t.dit(7, { t: 'voter', tour: t.tour(), pour: t.id(1) }); t.s.deconnecter('c7'); t.s.deconnecter('c6');
    t.votent([1, 1, 1, 1, 1, 1]); expect(t.e.phase).toBe('vote');
    t.avance(REGLES.graceMs + 10); expect(['decompte', 'revelation']).toContain(t.e.phase); t.jusque('defense'); expect(t.vue(0).tour!.resultat).toMatchObject({ exprimes: 7, unanimite: true });
  });
  it('relève un lecteur absent avec la même carte, puis remplace l’hôte', () => {
    const t = new Table(HUIT); t.dit(0, { t: 'lancer' }); t.jusque('choix'); const l = t.lecteur;
    t.dit(l, { t: 'choisir', tour: t.tour(), i: 0 }); const carte = t.vue(l).moi!.carte;
    t.s.deconnecter(`c${l}`); t.avance(REGLES.releveMs + 10);
    expect(t.lecteur).not.toBe(l); expect(t.vue(t.lecteur).moi!.carte).toEqual(carte);
    if (l !== 0) t.s.deconnecter('c0');
    t.avance(REGLES.transfertMs + 10); expect(t.e.hoteId).not.toBe(t.id(0));
  });
  it('laisse l’hôte du salon partir envoyer l’invitation', () => {
    const t = new Table(HUIT); t.s.deconnecter('c0'); t.avance(60_000); expect(t.e.hoteId).toBe(t.id(0));
    t.avance(REGLES.transfertSalonMs); expect(t.e.hoteId).not.toBe(t.id(0)); t.entre(0, undefined, 'c0b'); expect(t.e.hoteId).toBe(t.id(0));
  });
  it('fige la partie si tout le monde disparaît, et ne dépouille qu’une fois après une pause', () => {
    const t = new Table(['A', 'B', 'C']); t.dit(0, { t: 'lancer' }); t.ouvre(); t.dit(0, { t: 'voter', tour: t.tour(), pour: t.id(1) });
    t.dit(1, { t: 'pause', oui: true }); expect(t.e.pause).toBeNull();
    t.dit(0, { t: 'pause', oui: true }); t.avance(3600_000); expect(t.e.phase).toBe('vote');
    t.dit(1, { t: 'voter', tour: t.tour(), pour: t.id(1) }); expect(t.vue(0).tour!.votes!.faits).toBe(1);
    t.dit(0, { t: 'pause', oui: false }); t.dit(0, { t: 'pause', oui: false });
    for (const c of ['c0', 'c1', 'c2']) t.s.deconnecter(c);
    t.avance(3600_000); expect(t.e.pause).toMatchObject({ auto: true }); expect(t.e.phase).toBe('vote');
    t.entre(1, undefined, 'x1'); t.entre(2, undefined, 'x2'); t.entre(0, undefined, 'x0'); expect(t.e.pause).toBeNull();
    t.dit('x1', { t: 'voter', tour: t.tour(), pour: t.id(1) }); t.dit('x2', { t: 'voter', tour: t.tour(), pour: t.id(1) });
    t.jusque('defense'); expect(t.e.stats).toMatchObject({ questions: 1, voix: { [t.id(1)]: 3 } });
  });
  it('fait revoter ceux qui avaient choisi un joueur parti', () => {
    const t = new Table(HUIT); t.dit(0, { t: 'lancer' }); t.ouvre(); t.votent([5, 5, 1]); t.dit(5, { t: 'quitter' });
    expect(t.vue(0).moi!.vote).toBeNull(); expect(t.vue(2).moi!.vote).not.toBeNull(); expect(t.vue(0).tour!.votes).toEqual({ faits: 1, attendus: 7 });
  });
  it('deux onglets du même joueur : le dernier gagne', () => {
    const t = new Table(['A', 'B', 'C']); t.entre(1, undefined, 'c1b'); expect(t.recu.get('c1')!.at(-1)).toEqual({ t: 'fin', raison: 'ailleurs' }); t.s.deconnecter('c1'); expect(t.e.joueurs[1]!.connecte).toBe(true);
  });
});

describe('variantes', () => {
  /** Joue `n` tours et note les règles surprises. */
  const joue = (t: Table, n: number, voteur: (i: number) => number = () => 0) => {
    const vus: { q: number; s: string | null }[] = [];
    while (vus.length < n && t.e.phase !== 'ceremonie') {
      t.ouvre(); vus.push({ q: t.e.tour!.questionId ?? 0, s: t.e.tour!.surprise });
      t.votent(HUIT.map((_, i) => voteur(i))); t.jusque('defense'); t.passe(); if (t.e.phase === 'manche') t.jusque('choix');
    }
    return vus;
  };
  it('tombent toutes les 5 à 7 questions, jamais sur le duo ni la dernière', () => {
    for (let s = 1; s < 25; s++) {
      const t = new Table(HUIT, { surprises: true, format: 100 }, s); t.dit(0, { t: 'lancer' });
      const vus = joue(t, 100); let der = -1;
      expect(vus).toHaveLength(100);
      vus.forEach((v, i) => { if (!v.s) return; expect([41, 42, 100]).not.toContain(v.q); expect(v.s).not.toBe('balance'); const ecart = i - der; expect(ecart).toBeGreaterThanOrEqual(5); expect(ecart).toBeLessThanOrEqual(9); der = i; });
      expect(der).toBeGreaterThan(80);
    }
  });
  const surprise = (t: Table, s: string) => { t.jusque('choix'); t.dit(t.lecteur, { t: 'choisir', tour: t.tour(), i: 0 }); t.e.avantSurprise = 0; t.e.derniereSurprise = null; const h = (t.s as unknown as { m: { hasard: () => number } }).m, v = h.hasard; const n = t.e.reglages.balance && t.e.joueurs.every((j) => j.consent) ? 4 : 3; h.hasard = () => (['sniper', 'miroir', 'avocat', 'balance'].indexOf(s) + 0.5) / n; t.dit(t.lecteur, { t: 'ouvrirVote', tour: t.tour() }); h.hasard = v; expect(t.e.tour!.surprise).toBe(s); };
  it('sniper et miroir : la prédiction reste secrète, seule son issue sort', () => {
    const t = new Table(HUIT, { surprises: true }); t.dit(0, { t: 'lancer' }); surprise(t, 'sniper'); t.jusque('vote'); const l = t.lecteur;
    HUIT.forEach((_, i) => t.dit(i, { t: 'voter', tour: t.tour(), pour: t.id(3), prediction: t.id(3) })); t.jusque('defense');
    expect(t.vue('c1').tour!.prediction).toEqual({ sniper: true, lucides: [] }); expect(t.e.stats.sniper).toEqual({ [t.id(l)]: 1 });
    const u = new Table(HUIT, { surprises: true }); u.dit(0, { t: 'lancer' }); surprise(u, 'miroir'); u.jusque('vote');
    HUIT.forEach((_, i) => u.dit(i, { t: 'voter', tour: u.tour(), pour: u.id(3), prediction: i === 3 ? 8 : i })); u.jusque('defense');
    expect(u.vue(0).tour!.prediction!.lucides.sort()).toEqual([u.id(0), u.id(3)].sort());
  });
  it('la balance exige l’accord de tous, et un retrait rend le vote secret', () => {
    const t = new Table(HUIT, { surprises: true, balance: true }); HUIT.forEach((_, i) => t.dit(i, { t: 'consent', oui: true })); t.dit(0, { t: 'lancer' });
    surprise(t, 'balance'); t.jusque('vote'); t.votent(HUIT.map(() => 2)); t.jusque('defense'); expect(t.vue(0).tour!.bulletins).toHaveLength(8);
    t.passe(); surprise(t, 'balance'); t.jusque('vote'); t.votent([1, 1]); t.dit(4, { t: 'consent', oui: false }); expect(t.vue(1).tour!.surprise).toBeNull();
    t.votent(HUIT.map(() => 2)); t.jusque('defense'); expect(t.vue(0).tour!.bulletins).toBeNull();
  });
  it('fuite de dossier : jouée avant la dernière manche, hors quota, sans auteur', () => {
    const t = new Table(HUIT, { dossiers: true, format: 15 }); t.dit(1, { t: 'dossiers', textes: ['Un ?', ' ', 'Deux ?', 'Trois ?', 'Quatre ?'] }); t.dit(2, { t: 'dossiers', textes: ['x'.repeat(400)] });
    expect(t.vue(1).moi!.dossiers).toEqual(['Un ?', 'Deux ?', 'Trois ?']); expect(t.e.joueurs[2]!.dossiers[0]).toHaveLength(160);
    t.dit(0, { t: 'lancer' }); expect(t.e.joueurs.every((j) => !j.dossiers.length)).toBe(true);
    const vus = joue(t, 99); expect(vus).toHaveLength(19); expect(vus.slice(12, 16).every((v) => v.q === 0)).toBe(true); expect(vus.at(-1)!.q).toBe(100);
    expect(t.vue(0).palmares!.prix.map((p) => p.titre)).toContain('La star des fuites');
  });
});

describe('cérémonie', () => {
  it('remet les prix avec les vrais chiffres, puis permet de rejouer', () => {
    const t = new Table(HUIT, { format: 15 }); t.dit(0, { t: 'lancer' });
    for (let k = 0; k < 15; k++) { t.ouvre(); t.votent([1, 1, 1, 1, 2, 2, 3, null]); t.jusque('defense'); t.passe(); }
    t.jusque('ceremonie'); const p = t.vue(4).palmares!;
    expect(p.classement.map((c) => [c.rang, c.voix])).toEqual([[1, 60], [2, 30], [3, 15]]); expect(p.voix).toBe(105); expect(p.questions).toBe(15); expect(p.couronnes[t.id(1)]).toBe(15);
    expect(p.prix.every((x) => x.ids.length && /\d/.test(x.valeur))).toBe(true); expect(p.prix.map((x) => x.titre)).toContain('Le problème du groupe');
    t.dit(1, { t: 'etape', n: 1 }); expect(t.e.etape).toBe(0); t.dit(0, { t: 'etape', n: 1 }); t.dit(0, { t: 'etape', n: 1 }); expect(t.e.etape).toBe(1);
    t.dit(0, { t: 'rejouer' }); expect(t.e.phase).toBe('salon'); expect(t.e.joueurs).toHaveLength(8); t.dit(0, { t: 'lancer' }); t.ouvre(); expect(t.e.phase).toBe('vote');
  });
  it('peut être avancée par l’hôte à tout moment', () => { const t = new Table(HUIT); t.dit(0, { t: 'lancer' }); t.ouvre(); t.dit(1, { t: 'terminer' }); expect(t.e.phase).toBe('vote'); t.dit(0, { t: 'terminer' }); expect(t.e.phase).toBe('ceremonie'); });
});
