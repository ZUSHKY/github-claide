/** Un convoi : tout reste en mémoire, rien n'est écrit sur disque ni dans un journal. */
import { ATOUTS, COULEURS, MAX, OUBLI_MS, PHRASES, SERVICES, SIGNAL_MS, SIGNAUX, VOTE_MS, type C2S, type Endroit, type Fin, type Membre, type OptionPause, type Phrase, type Pos, type S2C, type Signal, type TypeSignal, type Vote } from '../shared/protocole.ts';

export const nombre = (v: unknown, a: number, b: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b;
export const ouNul = (v: unknown, a: number, b: number) => (nombre(v, a, b) ? v : null);
// eslint-disable-next-line no-control-regex
export const texte = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, max) : '');
function endroit(v: unknown): Endroit | null {
  const e = v as Endroit | null;
  if (!e || typeof e !== 'object' || !nombre(e.lat, -90, 90) || !nombre(e.lon, -180, 180)) return null;
  return { nom: texte(e.nom, 80) || 'Point sur la carte', lat: e.lat, lon: e.lon };
}
function position(v: unknown): Pos | null {
  const p = v as Pos | null;
  if (!p || typeof p !== 'object' || !nombre(p.lat, -90, 90) || !nombre(p.lon, -180, 180)) return null;
  return { lat: p.lat, lon: p.lon, cap: ouNul(p.cap, 0, 360), vitesse: ouNul(p.vitesse, 0, 120), reste: ouNul(p.reste, 0, 2e7), arrivee: ouNul(p.arrivee, 0, 1e14) };
}
function option(v: unknown): OptionPause | null {
  const o = v as OptionPause | null, e = endroit(v);
  if (!o || !e || !Array.isArray(o.services) || !Object.hasOwn(ATOUTS, o.atout) || !nombre(o.detour, 0, 7200)) return null;
  return { ...e, atout: o.atout, services: [...new Set(o.services)].filter((s) => typeof s === 'string' && Object.hasOwn(SERVICES, s)), detour: o.detour, prix: ouNul(o.prix, 0.2, 9), carburant: texte(o.carburant, 12) };
}
/** Texte reçu → message, ou null s'il est illisible. */
export function decode(brut: unknown): C2S | null {
  if (typeof brut !== 'string' || brut.length > 8192) return null;
  try { const m = JSON.parse(brut) as C2S; return m && typeof m === 'object' && typeof m.t === 'string' ? m : null; } catch { return null; }
}
/** Au plus 4 messages par seconde en moyenne, 20 d'affilée. */
export class Debit {
  private j = 20; private t = 0;
  ok(t: number): boolean { this.j = Math.min(20, this.j + ((t - (this.t || t)) / 1000) * 4); this.t = t; if (this.j < 1) return false; this.j--; return true; }
}

interface Interne extends Membre { jeton: string; cx: string | null }
export interface Sortie { envoyer(cx: string, m: S2C): void; fermer(cx: string): void; maintenant(): number }

export class Convoi {
  private membres: Interne[] = [];
  private destination: Endroit | null = null;
  private arret: (Endroit & { de: string }) | null = null;
  private signaux: Signal[] = [];
  private vote: Vote | null = null;
  private n = 0;
  constructor(private o: Sortie) {}

  get vide(): boolean { return !this.membres.some((m) => m.cx); }
  /** Efface ceux qui ont disparu depuis dix minutes et les signalements périmés. Vrai si quelque chose a changé. */
  menage(): boolean {
    const t = this.o.maintenant(), a = this.membres.length + this.signaux.length;
    this.membres = this.membres.filter((m) => m.cx || t - m.vu < OUBLI_MS);
    this.signaux = this.signaux.filter((s) => t - s.t < SIGNAL_MS);
    const clos = this.depouiller();
    if (this.vote?.resultat != null && t - this.vote.fin > SIGNAL_MS) this.vote = null;
    return clos || a !== this.membres.length + this.signaux.length;
  }
  /** Clôt le vote à l'échéance, ou dès que toutes les voitures en ligne ont répondu. */
  private depouiller(force = false): boolean {
    const v = this.vote; if (!v || v.resultat !== null) return false;
    const tous = this.membres.filter((m) => m.cx).every((m) => m.id in v.voix);
    if (!force && !tous && this.o.maintenant() < v.fin) return false;
    const n = v.options.map((_, i) => Object.values(v.voix).filter((x) => x === i).length), max = Math.max(...n), auteur = v.voix[v.de];
    // Égalité : le choix de la personne qui a lancé le vote l'emporte, sinon l'ordre des propositions.
    v.resultat = max === 0 ? -1 : auteur >= 0 && n[auteur] === max ? auteur : n.indexOf(max);
    v.fin = Math.min(v.fin, this.o.maintenant());
    return true;
  }
  /** Vrai si la vue doit être renvoyée à tout le monde. */
  recevoir(cx: string, m: C2S): boolean {
    if (m.t === 'salut') return this.saluer(cx, m);
    const moi = this.membres.find((x) => x.cx === cx), t = this.o.maintenant();
    if (!moi) return false;
    moi.vu = t;
    const clos = this.depouiller();
    switch (m.t) {
      case 'pos': moi.pos = position(m.pos); return true;
      case 'phrase':
        if (Object.hasOwn(PHRASES, m.k)) for (const x of this.membres) if (x.cx && x !== moi) this.o.envoyer(x.cx, { t: 'phrase', de: moi.id, k: m.k as Phrase });
        return clos;
      case 'signal':
        if (!Object.hasOwn(SIGNAUX, m.k) || !nombre(m.lat, -90, 90) || !nombre(m.lon, -180, 180)) return false;
        this.signaux = [...this.signaux, { id: ++this.n, k: m.k as TypeSignal, lat: m.lat, lon: m.lon, de: moi.id, t }].slice(-30);
        return true;
      case 'destination': { const e = endroit(m.e); if (e) this.destination = e; return !!e; }
      case 'arret': { const e = endroit(m.e); this.arret = e ? { ...e, de: moi.id } : null; return true; }
      case 'vote-ouvrir': {
        const l = Array.isArray(m.options) && m.options.length <= 3 ? m.options.map(option).filter((x): x is OptionPause => !!x) : [];
        if (l.length < 2 || (this.vote && this.vote.resultat === null)) return clos;
        this.vote = { id: ++this.n, de: moi.id, options: l, voix: {}, fin: t + VOTE_MS, resultat: null };
        return true;
      }
      case 'vote': {
        const v = this.vote; if (!v || v.resultat !== null || !Number.isInteger(m.i) || m.i < -1 || m.i >= v.options.length) return clos;
        v.voix = { ...v.voix, [moi.id]: m.i }; this.depouiller(); return true;
      }
      case 'vote-fermer': return this.vote?.de === moi.id ? this.depouiller(true) || clos : clos;
      case 'quitte': this.membres = this.membres.filter((x) => x !== moi); this.signaux = this.signaux.filter((s) => s.de !== moi.id); if (this.vote?.resultat === null) delete this.vote.voix[moi.id]; this.depouiller(); this.o.fermer(cx); return true;
      default: return false;
    }
  }
  private saluer(cx: string, m: Extract<C2S, { t: 'salut' }>): boolean {
    this.menage();
    if (typeof m.jeton !== 'string' || !/^[0-9a-f]{32}$/.test(m.jeton)) return this.refuser(cx, 'introuvable');
    if (this.membres.some((x) => x.cx === cx)) return false;
    let moi = this.membres.find((x) => x.jeton === m.jeton);
    if (!moi) {
      if (m.mode === 'code' && !this.membres.length) return this.refuser(cx, 'introuvable');
      if (this.membres.length >= MAX) return this.refuser(cx, 'complet');
      moi = { id: `m${++this.n}`, jeton: m.jeton, cx: null, nom: '', couleur: 0, enLigne: true, vu: 0, pos: null };
      this.membres.push(moi);
    } else if (moi.cx) { const ancien = moi.cx; moi.cx = null; this.refuser(ancien, 'ailleurs'); }
    const prises = new Set(this.membres.filter((x) => x !== moi).map((x) => x.couleur));
    let c = nombre(m.couleur, 0, COULEURS - 1) ? Math.floor(m.couleur) : 0;
    // Deux voitures de la même couleur seraient impossibles à distinguer sur la carte.
    for (let i = 0; i < COULEURS && prises.has(c); i++) c = (c + 1) % COULEURS;
    Object.assign(moi, { cx, nom: texte(m.nom, 16) || 'Voiture', couleur: c, vu: this.o.maintenant() });
    this.destination ??= endroit(m.destination);
    return true;
  }
  private refuser(cx: string, raison: Fin): boolean { this.o.envoyer(cx, { t: 'fin', raison }); this.o.fermer(cx); return false; }
  couper(cx: string): boolean {
    const m = this.membres.find((x) => x.cx === cx);
    if (!m) return false;
    m.cx = null; m.vu = this.o.maintenant();
    if (!this.vide) this.depouiller();
    return true;
  }
  diffuser(): void {
    const membres: Membre[] = this.membres.map(({ id, nom, couleur, vu, pos, cx }) => ({ id, nom, couleur, vu, pos, enLigne: !!cx }));
    for (const m of this.membres) if (m.cx) this.o.envoyer(m.cx, { t: 'vue', v: { vote: this.vote, moi: m.id, maintenant: this.o.maintenant(), membres, destination: this.destination, arret: this.arret, signaux: this.signaux } });
  }
}

/** Regroupe les envois : au plus une vue toutes les 700 ms, même quand douze voitures bougent. */
export class Diffuseur {
  private prevu: ReturnType<typeof setTimeout> | null = null;
  private dernier = 0;
  constructor(private c: { diffuser(): void }) {}
  demander(): void { this.prevu ??= setTimeout(() => { this.prevu = null; this.dernier = Date.now(); this.c.diffuser(); }, Math.max(0, this.dernier + 700 - Date.now())); }
  arreter(): void { if (this.prevu) clearTimeout(this.prevu); this.prevu = null; }
}
/** Seules les pages de WHERIZ peuvent ouvrir une connexion depuis un navigateur. */
export function origineOk(origine: string | null | undefined, hote: string | null | undefined): boolean {
  if (!origine) return true;
  try { return new URL(origine).host === hote || new URL(origine).hostname === 'localhost'; } catch { return false; }
}
/** Ce qu'il faut à un hébergeur pour faire vivre un convoi ou un suivi. */
export interface Salle { readonly vide: boolean; recevoir(cx: string, m: never): boolean | Promise<boolean>; couper(cx: string): boolean; menage(): boolean; diffuser(): void }
/** Traite les messages d'une connexion un par un, dans l'ordre, même quand l'un d'eux demande une vérification. */
export function enFile(): (f: () => void | Promise<void>) => void {
  let file: Promise<void> = Promise.resolve();
  return (f) => { file = file.then(f).catch((e: unknown) => console.error('Message refusé :', e instanceof Error ? e.message : 'erreur')); };
}
