/** Une table de jeu simulée : horloge et hasard contrôlés, une boîte aux lettres par téléphone. */
import { graine } from '../../src/server/moteur/hasard.ts';
import { nouvelEtat, Salon } from '../../src/server/moteur/salon.ts';
import type { C2S, Reglages, S2C, Vue } from '../../src/shared/protocol.ts';

export const jeton = (n: number) => n.toString(16).padStart(48, 'a');
export class Table {
  t = 1_000_000;
  recu = new Map<string, S2C[]>();
  fermees = new Set<string>();
  s: Salon;
  constructor(noms: string[], reglages: Partial<Reglages> = {}, seed = 1) {
    this.s = new Salon(nouvelEtat('0427', jeton(0), this.t), {
      maintenant: () => this.t, hasard: graine(seed), change: () => {}, fermer: (id) => { this.fermees.add(id); },
      envoyer: (id, m) => { const l = this.recu.get(id) ?? []; l.push(structuredClone(m)); this.recu.set(id, l); },
    });
    noms.forEach((nom, i) => this.entre(i, nom));
    this.dit(0, { t: 'reglages', r: { surprises: false, ...reglages } });
  }
  /** c = numéro de joueur ; suffixe pour une nouvelle connexion du même joueur. */
  entre(i: number, nom?: string, cx = `c${i}`) { return this.s.connecter(cx, { t: 'bonjour', role: 'joueur', jeton: jeton(i), ...(nom ? { nom } : {}), avatar: i }, 'http://x'); }
  tv(cx = 'tv') { return this.s.connecter(cx, { t: 'bonjour', role: 'tv', jeton: '' }, 'http://x'); }
  dit(i: number | string, m: C2S) { this.s.recevoir(typeof i === 'number' ? `c${i}` : i, m); }
  vue(i: number | string): Vue { return (this.recu.get(typeof i === 'number' ? `c${i}` : i)!.filter((m) => m.t === 'vue').at(-1) as { v: Vue }).v; }
  avance(ms: number) { const fin = this.t + ms; for (;;) { const p = this.s.prochain(); if (p === null || p > fin) break; this.t = Math.max(this.t, p); this.s.battre(); } this.t = fin; this.s.battre(); }
  get e() { return this.s.e; }
  id = (i: number) => this.e.joueurs.find((j) => j.jeton === jeton(i))!.id;
  get lecteur() { const j = this.e.joueurs.find((x) => x.id === this.e.lecteurId)!; return Array.from({ length: 17 }, (_, i) => i).find((i) => jeton(i) === j.jeton)!; }
  tour() { return this.e.tour!.id; }
  jusque(phase: string) { for (let i = 0; i < 50 && this.e.phase !== phase; i++) { const p = this.s.prochain(); if (p === null) throw new Error(`Bloqué en ${this.e.phase}, attendu ${phase}`); this.avance(p - this.t); } }
  /** Le lecteur retourne une carte (la première, ou celle demandée) et ouvre le vote. */
  ouvre(i = 0) {
    if (this.e.phase === 'manche') this.jusque('choix');
    if (this.e.phase === 'choix') this.dit(this.lecteur, { t: 'choisir', tour: this.tour(), i });
    this.dit(this.lecteur, { t: 'ouvrirVote', tour: this.tour() });
    if (this.e.phase === 'surprise') this.jusque('vote');
  }
  /** votes[i] = numéro du joueur choisi par i, ou null. */
  votent(votes: (number | null)[]) { votes.forEach((v, i) => this.dit(i, { t: 'voter', tour: this.tour(), pour: v === null ? null : this.id(v) })); }
  passe() { this.dit(this.lecteur, { t: 'passerMain', tour: this.tour() }); }
}
export const HUIT = ['Théo', 'Manon', 'Hugo', 'Ylona', 'Inès', 'Karim', 'Zoé', 'Max'];
