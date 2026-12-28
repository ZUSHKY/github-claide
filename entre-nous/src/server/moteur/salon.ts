/**
 * Un salon de jeu. Classe pure : ni réseau ni horloge propres, tout passe par `Monde`.
 * Le serveur est la seule source de vérité ; chaque connexion reçoit sa propre vue, sans les secrets des autres.
 */
import { BONUS_PREDICTION_S, DUREES, ETAPES, FORMATS, FUITE, MANCHES, NB_AVATARS, REACTIONS, REGLES, dureeRevelation, type Surprise } from '../../shared/config.ts';
import { classer, podium } from '../../shared/classement.ts';
import type { C2S, Fin, MoiVue, Phase, Reglages, ResumeSalon, S2C, Vue } from '../../shared/protocol.ts';
import { PROTOCOLE } from '../../shared/protocol.ts';
import { brut } from '../../shared/texte.ts';
import type { Etat, Joueur, Tour } from './etat.ts';
import { entier, melange, type Hasard } from './hasard.ts';
import { ajoute, remise, statsVides } from './palmares.ts';
import { DERNIERE, DUO, intensite, legales, nouvellePioche, placesRestantes, prendre, prendreSuite, proposer, question } from './pioche.ts';

export interface Monde {
  maintenant(): number;
  hasard: Hasard;
  envoyer(connexion: string, m: S2C): void;
  fermer(connexion: string): void;
  /** Appelé après chaque changement : à l'hébergeur de ranger l'état et de régler son réveil. */
  change(): void;
}
export interface Connexion { role: 'joueur' | 'tv'; joueurId: string | null; base: string }

export function nouvelEtat(code: string, jetonCreateur: string, maintenant: number, format?: unknown): Etat {
  const f = FORMATS.find((x) => x === Number(format)) ?? 50;
  return {
    v: 1, code, majLe: maintenant, jetonCreateur, hoteId: '', phase: 'salon', echeance: null, duree: 0, pause: null,
    reglages: { format: f, duree: 15, surprises: true, balance: false, dossiers: false },
    joueurs: [], exclus: [], ordre: [], curseur: -1, lecteurId: null, pioche: nouvellePioche(f), fuites: [], fuitesFaites: 0, enFuite: false,
    tour: null, numTour: 0, avantSurprise: 0, derniereSurprise: null, stats: statsVides(), palmares: null, etape: 0, dejaVues: [],
  };
}

export class Salon {
  private cx = new Map<string, Connexion>();
  private derniereReaction = new Map<string, number>();
  constructor(readonly e: Etat, private m: Monde) {}

  // ─────────── Connexions ───────────

  /** Après un réveil du serveur : seules ces connexions existent encore. */
  restaurer(vivantes: [string, Connexion][]): void {
    this.cx = new Map(vivantes);
    const la = new Set(vivantes.map(([, c]) => c.joueurId));
    for (const j of this.e.joueurs) if (j.connecte && !la.has(j.id)) { j.connecte = false; j.absentDepuis = this.m.maintenant(); }
  }

  /** Renvoie la connexion acceptée, ou null si elle a été refusée. */
  connecter(id: string, msg: Extract<C2S, { t: 'bonjour' }>, base: string): Connexion | null {
    const e = this.e, refuse = (raison: Fin) => { this.m.envoyer(id, { t: 'fin', raison }); this.m.fermer(id); return null; };
    if (this.cx.has(id)) return null;
    if (msg.role === 'tv') {
      if ([...this.cx.values()].filter((c) => c.role === 'tv').length >= REGLES.tvMax) return refuse('complet');
      return this.accepter(id, { role: 'tv', joueurId: null, base });
    }
    const jeton = typeof msg.jeton === 'string' ? msg.jeton : '';
    if (!/^[0-9a-f]{32,64}$/.test(jeton)) return refuse('inconnu');
    if (e.exclus.includes(jeton)) return refuse('exclu');
    let j = this.actifs().find((x) => x.jeton === jeton);
    if (!j) {
      const nom = brut(msg.nom, REGLES.nomMax);
      if (e.phase !== 'salon') return refuse('lancee');
      if (this.actifs().length >= REGLES.joueursMax) return refuse('complet');
      if (!nom) return refuse('inconnu');
      j = { id: this.nouvelId(), jeton, nom: this.nomLibre(nom), avatar: this.avatarLibre(msg.avatar), connecte: true, present: true, absentDepuis: 0, joker: true, consent: false, parti: false, dossiers: [] };
      e.joueurs.push(j);
    }
    // Une seule fenêtre par joueur : la plus récente gagne.
    for (const [autre, c] of this.cx) if (c.joueurId === j.id) { this.cx.delete(autre); this.m.envoyer(autre, { t: 'fin', raison: 'ailleurs' }); this.m.fermer(autre); }
    j.connecte = j.present = true;
    const hote = this.joueur(e.hoteId);
    // Le créateur est l'hôte ; parti envoyer l'invitation, il retrouve son rôle tant que la partie n'a pas commencé.
    if (!hote || (e.phase === 'salon' && jeton === e.jetonCreateur)) e.hoteId = j.id;
    const c = this.accepter(id, { role: 'joueur', joueurId: j.id, base });
    if (e.pause?.auto) this.reprendre();
    this.diffuser();
    return c;
  }
  private accepter(id: string, c: Connexion): Connexion {
    this.cx.set(id, c);
    this.m.envoyer(id, { t: 'bienvenue', protocole: PROTOCOLE, role: c.role, base: c.base });
    this.m.envoyer(id, { t: 'vue', v: this.vue(c.joueurId) });
    return c;
  }
  deconnecter(id: string): void {
    const c = this.cx.get(id);
    if (!c) return;
    this.cx.delete(id);
    const j = c.joueurId ? this.joueur(c.joueurId) : undefined;
    if (!j) return;
    j.connecte = false; j.absentDepuis = this.m.maintenant();
    this.diffuser();
  }

  // ─────────── Messages ───────────

  recevoir(id: string, msg: C2S): void {
    const c = this.cx.get(id);
    if (!c) return;
    if (msg.t === 'sync') { this.m.envoyer(id, { t: 'sync', c: Number(msg.c) || 0, maintenant: this.m.maintenant() }); return; }
    const j = c.joueurId ? this.joueur(c.joueurId) : undefined;
    // Un écran TV regarde, et rien d'autre.
    if (!j) return;
    // L'heure du serveur fait foi : une échéance dépassée est traitée avant le message qui arrive.
    this.battre();
    const erreur = this.agir(j, msg);
    if (typeof erreur === 'string') this.m.envoyer(id, { t: 'erreur', msg: erreur });
  }

  /** Renvoie un message d'erreur à montrer, ou rien. Un doublon ou une action hors sujet est ignoré en silence. */
  private agir(j: Joueur, msg: C2S): string | void {
    const e = this.e, hote = j.id === e.hoteId, lecteur = j.id === e.lecteurId, tour = e.tour;
    const reserve = 'Seul l’hôte peut faire ça.';
    switch (msg.t) {
      case 'quitter': this.retirer(j, 'quitte'); return;
      case 'reagir': {
        if (!tour || msg.tour !== tour.id || e.phase !== 'defense' || !tour.resultat?.marches.length || !Object.hasOwn(REACTIONS, msg.r)) return;
        const t = this.m.maintenant();
        if (t - (this.derniereReaction.get(j.id) ?? -Infinity) < REGLES.reactionMs) return;
        this.derniereReaction.set(j.id, t);
        for (const cid of this.cx.keys()) this.m.envoyer(cid, { t: 'reaction', de: j.id, r: msg.r });
        return;
      }
      case 'consent':
        j.consent = msg.oui === true;
        // Un accord retiré avant la clôture rend le vote secret, pour de bon.
        if (!j.consent && tour?.surprise === 'balance' && !tour.resultat) { tour.surprise = null; if (e.phase === 'surprise') this.ouvrirVote(); }
        return this.diffuser();
      case 'exclure': {
        if (!hote) return reserve;
        const cible = this.joueur(msg.id);
        if (!cible || cible.id === j.id) return;
        e.exclus.push(cible.jeton);
        return this.retirer(cible, 'exclu');
      }
      case 'pause':
        if (!hote) return reserve;
        if (e.phase === 'salon' || e.phase === 'ceremonie') return;
        if (msg.oui && !e.pause) this.suspendre(false);
        else if (!msg.oui && e.pause) this.reprendre();
        return this.diffuser();
      case 'terminer':
        if (!hote) return reserve;
        if (e.phase === 'salon' || e.phase === 'ceremonie') return;
        e.pause = null;
        this.ceremonie();
        return this.diffuser();
    }
    if (e.pause) return 'La partie est en pause.';

    switch (msg.t) {
      // ── Salon
      case 'profil': {
        if (e.phase !== 'salon') return;
        const nom = msg.nom === undefined ? '' : brut(msg.nom, REGLES.nomMax);
        if (nom && nom !== j.nom) j.nom = this.nomLibre(nom, j.id);
        if (msg.avatar !== undefined) j.avatar = this.avatarLibre(msg.avatar, j.id);
        return this.diffuser();
      }
      case 'reglages': {
        if (!hote) return reserve;
        if (e.phase !== 'salon' || !msg.r || typeof msg.r !== 'object') return;
        const r: Partial<Reglages> = msg.r, g = e.reglages;
        g.format = FORMATS.find((x) => x === r.format) ?? g.format;
        g.duree = DUREES.find((x) => x === r.duree) ?? g.duree;
        for (const k of ['surprises', 'balance', 'dossiers'] as const) if (typeof r[k] === 'boolean') g[k] = r[k];
        return this.diffuser();
      }
      case 'dossiers':
        if (e.phase !== 'salon' || !e.reglages.dossiers || !Array.isArray(msg.textes)) return;
        j.dossiers = msg.textes.map((t) => brut(t, REGLES.dossierLong)).filter(Boolean).slice(0, REGLES.dossiersMax);
        return this.diffuser();
      case 'lancer':
        if (!hote) return reserve;
        if (e.phase !== 'salon') return;
        if (this.actifs().filter((x) => x.present).length < REGLES.joueursMin) return `Il faut être au moins ${REGLES.joueursMin} pour jouer.`;
        this.lancer();
        return this.diffuser();

      // ── Tour. Chaque action porte l'identifiant du tour : un double clic ou un message en retard n'a aucun effet.
      case 'choisir': {
        if (!tour || msg.tour !== tour.id || e.phase !== 'choix' || !lecteur) return;
        const qid = tour.choix[msg.i];
        if (e.enFuite) this.retournerFuite(tour);
        else if (qid !== undefined) { prendre(e.pioche, qid); this.retourner(tour, qid); }
        else return;
        return this.diffuser();
      }
      case 'ouvrirVote':
        if (!tour || msg.tour !== tour.id || e.phase !== 'lecture' || !lecteur) return;
        this.annoncer(tour);
        return this.diffuser();
      case 'voter': {
        if (!tour) return;
        if (msg.tour !== tour.id || e.phase !== 'vote') return 'Trop tard, les votes sont clos.';
        if (tour.bulletins[j.id]) return;
        const pour = msg.pour === null ? null : this.joueur(msg.pour)?.id;
        if (pour === undefined) return 'Cette personne a quitté la partie.';
        let prediction: string | number | null = null;
        if (tour.surprise === 'sniper' && lecteur && typeof msg.prediction === 'string') prediction = this.joueur(msg.prediction)?.id ?? null;
        if (tour.surprise === 'miroir' && Number.isInteger(msg.prediction)) prediction = Math.max(0, Math.min(REGLES.joueursMax, msg.prediction as number));
        tour.bulletins[j.id] = { pour, prediction };
        if (this.toutLeMondeAVote(tour)) this.clore(tour);
        return this.diffuser();
      }
      case 'joker':
        if (!tour || msg.tour !== tour.id || !(e.phase === 'lecture' || e.phase === 'surprise' || e.phase === 'vote')) return;
        if (!j.joker) return 'Ton joker est déjà utilisé.';
        j.joker = false;
        this.classerSansSuite(tour);
        return this.diffuser();
      case 'passerMain':
        if (!tour || msg.tour !== tour.id || e.phase !== 'defense' || !(lecteur || hote)) return;
        this.suivant();
        return this.diffuser();
      case 'relever':
        if (!hote) return reserve;
        if (!tour || msg.tour !== tour.id || !(e.phase === 'choix' || e.phase === 'lecture')) return;
        this.changerLecteur();
        return this.diffuser();
      case 'abreger':
        if (!hote) return reserve;
        if (!e.enFuite) return;
        e.fuites = e.fuites.slice(0, e.fuitesFaites);
        if (e.phase === 'choix' || e.phase === 'manche') this.suivant();
        return this.diffuser();

      // ── Cérémonie
      case 'etape':
        if (!hote) return reserve;
        if (e.phase !== 'ceremonie' || msg.n !== e.etape + 1 || e.etape > e.palmares!.prix.length) return;
        e.etape++;
        return this.diffuser();
      case 'rejouer':
        if (!hote) return reserve;
        if (e.phase !== 'ceremonie') return;
        this.rejouer();
        return this.diffuser();
    }
  }

  // ─────────── Le temps ───────────

  /** Prochain moment où `battre` aura quelque chose à faire. */
  prochain(): number | null {
    const e = this.e, l: number[] = [];
    if (e.echeance !== null && !e.pause) l.push(e.echeance);
    for (const j of this.actifs()) if (!j.connecte && j.present) l.push(j.absentDepuis + REGLES.graceMs);
    const lec = this.lecteurARelever(), hote = this.hoteARemplacer();
    if (lec) l.push(lec.absentDepuis + REGLES.releveMs);
    if (hote) l.push(hote.absentDepuis + this.delaiHote());
    return l.length ? Math.min(...l) : null;
  }
  private delaiHote = () => (this.e.phase === 'salon' ? REGLES.transfertSalonMs : REGLES.transfertMs);
  private quelquun = (sauf: string) => this.actifs().some((x) => x.connecte && x.id !== sauf);
  private lecteurARelever(): Joueur | null {
    const e = this.e, j = e.lecteurId ? this.joueur(e.lecteurId) : undefined;
    return j && !j.connecte && !e.pause && (e.phase === 'choix' || e.phase === 'lecture') && this.quelquun(j.id) ? j : null;
  }
  private hoteARemplacer(): Joueur | null {
    const j = this.joueur(this.e.hoteId);
    return j && !j.connecte && this.quelquun(j.id) ? j : null;
  }

  /** Applique tout ce qui est arrivé à échéance. Sans effet s'il n'y a rien à faire. */
  battre(): void {
    const e = this.e, t = this.m.maintenant();
    let bouge = false;
    for (const j of this.actifs()) if (!j.connecte && j.present && t >= j.absentDepuis + REGLES.graceMs) { j.present = false; bouge = true; }
    if (bouge && e.phase !== 'salon' && e.phase !== 'ceremonie' && !e.pause && !this.actifs().some((j) => j.present)) this.suspendre(true);
    const hote = this.hoteARemplacer();
    if (hote && t >= hote.absentDepuis + this.delaiHote()) { e.hoteId = this.actifs().find((j) => j.connecte)!.id; bouge = true; }
    const lec = this.lecteurARelever();
    if (lec && t >= lec.absentDepuis + REGLES.releveMs) { this.changerLecteur(); bouge = true; }
    if (bouge && e.phase === 'vote' && !e.pause && e.tour && this.toutLeMondeAVote(e.tour)) this.clore(e.tour);
    if (e.echeance !== null && !e.pause && t >= e.echeance) { this.echoir(); bouge = true; }
    if (bouge) this.diffuser();
  }
  private echoir(): void {
    const e = this.e, tour = e.tour;
    switch (e.phase) {
      case 'manche': return this.nouveauTour();
      case 'surprise': return this.ouvrirVote();
      case 'vote': return this.clore(tour!);
      case 'decompte': return this.aller('revelation', dureeRevelation(podium(tour!.resultat!.marches).length));
      case 'revelation': return this.aller('defense', tour!.resultat!.marches.length ? ETAPES.defense : null);
      // Le podium reste affiché jusqu'à « Passer la main ».
      case 'defense': e.echeance = null; return;
      case 'passee': return this.suivant();
      default: e.echeance = null;
    }
  }
  private aller(phase: Phase, ms: number | null): void {
    this.e.phase = phase;
    this.e.duree = ms ?? 0;
    this.e.echeance = ms === null ? null : this.m.maintenant() + ms;
  }
  private suspendre(auto: boolean): void {
    const e = this.e;
    e.pause = { reste: e.echeance === null ? null : Math.max(0, e.echeance - this.m.maintenant()), auto };
    e.echeance = null;
  }
  private reprendre(): void {
    const e = this.e, p = e.pause;
    e.pause = null;
    if (p?.reste != null) {
      const reste = e.phase === 'vote' ? Math.max(p.reste, 5_000) : p.reste;
      e.echeance = this.m.maintenant() + reste;
      e.duree = Math.max(e.duree, reste);
    }
    if (e.phase === 'vote' && e.tour && this.toutLeMondeAVote(e.tour)) this.clore(e.tour);
  }

  // ─────────── Déroulé ───────────

  private lancer(): void {
    const e = this.e, h = this.m.hasard;
    e.joueurs = this.actifs();
    e.pioche = nouvellePioche(e.reglages.format);
    e.ordre = melange(h, e.joueurs.map((j) => j.id));
    e.curseur = -1; e.lecteurId = null; e.tour = null; e.etape = 0; e.palmares = null; e.enFuite = false; e.fuitesFaites = 0;
    e.stats = statsVides();
    // À partir d'ici, plus rien ne relie un dossier à son auteur.
    e.fuites = e.reglages.dossiers ? melange(h, e.joueurs.flatMap((j) => j.dossiers)) : [];
    for (const j of e.joueurs) { j.joker = true; j.dossiers = []; }
    e.avantSurprise = 5 + entier(h, 3); e.derniereSurprise = null;
    this.aller('manche', ETAPES.manche);
  }

  private nouveauTour(): void {
    const e = this.e;
    e.numTour++;
    this.lecteurSuivant();
    e.tour = {
      id: `${e.numTour}-${entier(this.m.hasard, 1e9).toString(36)}`, choix: e.enFuite ? [] : proposer(e.pioche, this.m.hasard, e.dejaVues), questionId: null, carte: null,
      surprise: null, avocatId: null, bulletins: {}, ouvert: false, resultat: null, publics: null, prediction: null,
    };
    this.aller('choix', null);
  }
  /** La parole tourne dans l'ordre tiré au sort au début ; les absents sautent leur tour. */
  private lecteurSuivant(): void {
    const e = this.e, n = e.ordre.length;
    const la = (exigeant: boolean) => {
      for (let k = 1; k <= n; k++) {
        const i = (e.curseur + k) % n, j = this.joueur(e.ordre[i]!);
        if (j && (!exigeant || j.present)) { e.curseur = i; e.lecteurId = j.id; return true; }
      }
      return false;
    };
    if (!la(true)) la(false);
  }
  /** Quelqu'un d'autre prend la suite : il reçoit les mêmes cartes, ou la carte déjà retournée. */
  private changerLecteur(): void { this.lecteurSuivant(); }

  private retourner(tour: Tour, id: number, duo: 1 | 2 | null = id === DUO[0] ? 1 : null): void {
    const q = question(id);
    tour.questionId = id; tour.choix = [];
    tour.carte = { numero: id, texte: q.texte, categorie: q.categorie, intensite: intensite(id), duo };
    this.e.dejaVues = [...this.e.dejaVues.filter((x) => x !== id), id];
    this.aller('lecture', null);
  }
  private retournerFuite(tour: Tour): void {
    const e = this.e;
    tour.carte = { numero: null, texte: e.fuites[e.fuitesFaites]!, categorie: FUITE.nom, intensite: 5, duo: null };
    e.fuitesFaites++;
    this.aller('lecture', null);
  }

  /** Une règle surprise toutes les 5 à 7 questions, jamais sur le duo ni sur la dernière question. */
  private annoncer(tour: Tour): void {
    const e = this.e, id = tour.questionId;
    if (e.reglages.surprises && id !== null) {
      e.avantSurprise--;
      if (e.avantSurprise <= 0 && id !== DERNIERE && !(DUO as readonly number[]).includes(id)) {
        const types: Surprise[] = ['sniper', 'miroir', 'avocat'];
        if (e.reglages.balance && this.actifs().every((j) => j.consent)) types.push('balance');
        const possibles = types.filter((s) => s !== e.derniereSurprise);
        tour.surprise = e.derniereSurprise = possibles[entier(this.m.hasard, possibles.length)]!;
        if (tour.surprise === 'avocat') { const la = this.actifs().filter((j) => j.present); tour.avocatId = la[entier(this.m.hasard, la.length)]?.id ?? null; }
        e.avantSurprise = 5 + entier(this.m.hasard, 3);
        return this.aller('surprise', ETAPES.surprise);
      }
    }
    this.ouvrirVote();
  }
  private ouvrirVote(): void {
    const e = this.e, tour = e.tour!;
    tour.ouvert = true;
    const plus = tour.surprise === 'sniper' || tour.surprise === 'miroir' ? BONUS_PREDICTION_S : 0;
    this.aller('vote', (e.reglages.duree + plus) * 1000);
  }
  private attendus(tour: Tour): Joueur[] { return this.actifs().filter((j) => j.present || tour.bulletins[j.id]); }
  private toutLeMondeAVote(tour: Tour): boolean {
    const l = this.attendus(tour);
    return l.length > 0 && l.every((j) => tour.bulletins[j.id]);
  }

  /** Dépouillement. Une seule fois par tour ; les bulletins secrets sont détruits aussitôt. */
  private clore(tour: Tour): void {
    const e = this.e, s = e.stats;
    if (tour.resultat) return;
    const attendus = this.attendus(tour).length, urne = Object.entries(tour.bulletins);
    const voix = new Map<string, number>();
    for (const [, b] of urne) if (b.pour) voix.set(b.pour, (voix.get(b.pour) ?? 0) + 1);
    const marches = classer(voix), exprimes = [...voix.values()].reduce((a, b) => a + b, 0), blancs = Math.max(0, attendus - exprimes);
    const premiers = marches[0]?.ids ?? [];
    const unanimite = exprimes >= 2 && blancs === 0 && marches[0]!.voix === exprimes;
    tour.resultat = { marches, exprimes, blancs, unanimite };

    if (tour.surprise === 'sniper') {
      const tir = e.lecteurId ? tour.bulletins[e.lecteurId]?.prediction : null;
      const vu = typeof tir === 'string' ? premiers.includes(tir) : null;
      tour.prediction = { sniper: vu, lucides: [] };
      if (vu && e.lecteurId) ajoute(s.sniper, e.lecteurId);
    }
    if (tour.surprise === 'miroir') {
      const lucides = exprimes ? urne.filter(([id, b]) => b.prediction === (voix.get(id) ?? 0)).map(([id]) => id) : [];
      tour.prediction = { sniper: null, lucides };
      for (const id of lucides) ajoute(s.miroir, id);
    }
    if (tour.surprise === 'balance') tour.publics = urne.map(([de, b]) => ({ de, pour: b.pour }));
    tour.bulletins = {};

    s.questions++;
    const cat = (s.parCategorie[tour.carte!.categorie] ??= {});
    for (const [id, n] of voix) { ajoute(s.voix, id, n); ajoute(cat, id, n); }
    for (const id of premiers) ajoute(s.couronnes, id);
    if (unanimite) ajoute(s.unanimites, premiers[0]!);
    this.aller('decompte', ETAPES.decompte);
  }

  /** Joker : ni podium ni gorgée, les bulletins sont détruits, la carte compte comme passée. Personne ne sait qui l'a joué. */
  private classerSansSuite(tour: Tour): void {
    tour.bulletins = {}; tour.surprise = null; tour.avocatId = null;
    // La 41 passée emporte la 42.
    if (tour.carte?.duo === 1) { prendreSuite(this.e.pioche); tour.carte = { ...tour.carte, duo: null }; }
    this.aller('passee', ETAPES.passee);
  }

  private suivant(): void {
    const e = this.e, tour = e.tour, p = e.pioche;
    if (tour?.carte?.duo === 1) {
      // Le même lecteur enchaîne avec la 42 : une seule prise de parole pour deux questions.
      prendreSuite(p);
      e.numTour++;
      e.tour = { ...tour, id: `${e.numTour}-${entier(this.m.hasard, 1e9).toString(36)}`, surprise: null, avocatId: null, bulletins: {}, ouvert: false, resultat: null, publics: null, prediction: null };
      this.retourner(e.tour, DUO[1], 2);
      return;
    }
    if (e.enFuite) {
      if (e.fuitesFaites < e.fuites.length) return this.nouveauTour();
      e.enFuite = false;
      return this.mancheSuivante();
    }
    if (placesRestantes(p) > 0 && legales(p).length) return this.nouveauTour();
    if (p.manche >= MANCHES.length - 1) return this.ceremonie();
    // Les questions du groupe passent juste avant la dernière manche.
    if (p.manche === MANCHES.length - 2 && e.fuitesFaites < e.fuites.length) { e.enFuite = true; e.tour = null; e.lecteurId = null; return this.aller('manche', ETAPES.manche); }
    this.mancheSuivante();
  }
  private mancheSuivante(): void {
    const e = this.e;
    e.pioche.manche++; e.pioche.faites = 0; e.tour = null; e.lecteurId = null;
    this.aller('manche', ETAPES.manche);
  }
  private ceremonie(): void {
    const e = this.e;
    e.tour = null; e.lecteurId = null; e.enFuite = false; e.etape = 0;
    e.palmares = remise(e.stats, new Set(this.actifs().map((j) => j.id)));
    this.aller('ceremonie', null);
  }
  private rejouer(): void {
    const e = this.e;
    e.joueurs = this.actifs();
    e.tour = null; e.palmares = null; e.etape = 0; e.stats = statsVides(); e.fuites = []; e.fuitesFaites = 0;
    e.pioche = nouvellePioche(e.reglages.format);
    this.aller('salon', null);
  }

  private retirer(j: Joueur, raison: 'exclu' | 'quitte'): void {
    const e = this.e;
    j.parti = true; j.connecte = j.present = false; j.dossiers = [];
    for (const [id, c] of this.cx) if (c.joueurId === j.id) { this.cx.delete(id); this.m.envoyer(id, { t: 'fin', raison }); this.m.fermer(id); }
    const reste = this.actifs();
    if (e.hoteId === j.id) e.hoteId = (reste.find((x) => x.connecte) ?? reste[0])?.id ?? '';
    if (e.phase === 'salon') { e.joueurs = reste; return this.diffuser(); }
    if (e.phase === 'ceremonie') return this.diffuser();
    if (reste.length < 2) { e.pause = null; this.ceremonie(); return this.diffuser(); }
    if (e.lecteurId === j.id && (e.phase === 'choix' || e.phase === 'lecture')) this.changerLecteur();
    if (e.phase === 'vote' && e.tour) {
      delete e.tour.bulletins[j.id];
      // Ceux qui avaient choisi la personne partie peuvent revoter.
      for (const [id, b] of Object.entries(e.tour.bulletins)) if (b.pour === j.id) delete e.tour.bulletins[id];
      if (!e.pause && this.toutLeMondeAVote(e.tour)) this.clore(e.tour);
    }
    this.diffuser();
  }

  // ─────────── Vues ───────────

  private actifs = () => this.e.joueurs.filter((j) => !j.parti);
  private joueur = (id: string) => this.e.joueurs.find((j) => j.id === id && !j.parti);
  private nouvelId(): string { let id: string; do id = `j${entier(this.m.hasard, 1e9).toString(36)}`; while (this.e.joueurs.some((j) => j.id === id)); return id; }
  private nomLibre(nom: string, moi = ''): string {
    const pris = new Set(this.actifs().filter((j) => j.id !== moi).map((j) => j.nom.toLocaleLowerCase('fr')));
    let n = nom;
    for (let i = 2; pris.has(n.toLocaleLowerCase('fr')); i++) n = `${[...nom].slice(0, REGLES.nomMax - 3).join('').trim()} ${i}`;
    return n;
  }
  private avatarLibre(voulu: unknown, moi = ''): number {
    const pris = new Set(this.actifs().filter((j) => j.id !== moi).map((j) => j.avatar));
    const libres = Array.from({ length: NB_AVATARS }, (_, i) => i).filter((i) => !pris.has(i));
    return libres.includes(voulu as number) ? (voulu as number) : libres[entier(this.m.hasard, libres.length)] ?? 0;
  }

  resume(): ResumeSalon {
    const l = this.actifs();
    return { code: this.e.code, ouvert: this.e.phase === 'salon', joueurs: l.length, complet: l.length >= REGLES.joueursMax, pris: l.map((j) => j.avatar) };
  }

  private diffuser(): void {
    this.e.majLe = this.m.maintenant();
    for (const [id, c] of this.cx) this.m.envoyer(id, { t: 'vue', v: this.vue(c.joueurId) });
    this.m.change();
  }

  /** Ce que cette personne a le droit de savoir, et rien de plus. `null` : l'écran TV. */
  vue(joueurId: string | null): Vue {
    const e = this.e, t = e.tour, j = joueurId ? this.joueur(joueurId) : undefined, actifs = this.actifs(), p = e.pioche;
    const lecteur = !!j && j.id === e.lecteurId;
    const publique = ['vote', 'decompte', 'revelation', 'defense'].includes(e.phase);
    const devoile = e.phase === 'revelation' || e.phase === 'defense';
    const moi: MoiVue | null = j ? {
      id: j.id, hote: j.id === e.hoteId, lecteur, joker: j.joker, consent: j.consent, dossiers: j.dossiers,
      choix: lecteur && e.phase === 'choix' && t ? (e.enFuite ? [{ categorie: FUITE.nom, intensite: 5 }] : t.choix.map((id) => ({ categorie: question(id).categorie, intensite: intensite(id) }))) : null,
      carte: lecteur && t && (e.phase === 'lecture' || e.phase === 'surprise') ? t.carte : null,
      vote: t?.bulletins[j.id] ? { pour: t.bulletins[j.id]!.pour } : null,
    } : null;
    return {
      code: e.code, maintenant: this.m.maintenant(), phase: e.phase, echeance: e.echeance, duree: e.duree, pause: e.pause ? (e.pause.auto ? 'auto' : 'hote') : null,
      hoteId: e.hoteId, reglages: e.reglages, joueurs: actifs.map(({ id, nom, avatar, connecte }) => ({ id, nom, avatar, connecte })),
      consentements: actifs.filter((x) => x.consent).length, nbDossiers: actifs.reduce((n, x) => n + x.dossiers.length, 0),
      manche: e.enFuite ? null : p.manche,
      progression: { fait: e.phase === 'salon' ? 0 : p.manche * p.parManche + p.faites, total: e.reglages.format, fuite: e.enFuite ? { fait: e.fuitesFaites, total: e.fuites.length } : null },
      lecteurId: e.lecteurId,
      tour: t ? {
        id: t.id, question: publique ? t.carte : null, surprise: t.surprise, avocatId: t.avocatId,
        votes: e.phase === 'vote' ? { faits: Object.keys(t.bulletins).length, attendus: this.attendus(t).length } : null,
        resultat: devoile ? t.resultat : null, bulletins: devoile ? t.publics : null, prediction: devoile ? t.prediction : null,
      } : null,
      palmares: e.palmares, etape: e.etape, moi,
    };
  }
}
