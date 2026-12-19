// Classement en ligne entre amis : un nom choisi une seule fois, le meilleur score de chacun et le masque porté.
// Firebase est appelé directement (API REST) : connexion anonyme du téléphone, puis base Firestore.
// Hors connexion, le jeu continue normalement et le score est envoyé plus tard.
import { FIREBASE } from './config.js';

const PARAMS = new URLSearchParams(location.search);
// index.html?emu=1 : utilise les émulateurs Firebase locaux (tests).
const EMU = PARAMS.has('emu');
const CFG = EMU ? { apiKey: 'demo', projectId: 'demo-kora' } : FIREBASE;
const AUTH = EMU ? 'http://127.0.0.1:9099/identitytoolkit.googleapis.com' : 'https://identitytoolkit.googleapis.com';
const TOKEN = EMU ? 'http://127.0.0.1:9099/securetoken.googleapis.com' : 'https://securetoken.googleapis.com';
const DB = `${EMU ? 'http://127.0.0.1:8080' : 'https://firestore.googleapis.com'}/v1/projects/${CFG.projectId}/databases/(default)/documents`;
const DOC = `projects/${CFG.projectId}/databases/(default)/documents`;
const KEY = 'kora.lb';

export const NAME_MIN = 3, NAME_MAX = 16;

// Nom propre : espaces réduits, lettres (accents compris), chiffres, espace, tiret, tiret bas, apostrophe.
export function cleanName(raw) {
  return (raw || '').normalize('NFC').replace(/\s+/g, ' ').trim();
}
export function nameError(name) {
  if ([...name].length < NAME_MIN) return `Au moins ${NAME_MIN} caractères.`;
  if ([...name].length > NAME_MAX) return `${NAME_MAX} caractères au maximum.`;
  if (!/^[\p{L}\p{N} _'’-]+$/u.test(name)) return 'Lettres, chiffres, espaces et tirets seulement.';
  return '';
}

const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };

class Leaderboard {
  constructor() {
    this.enabled = !!CFG.apiKey && !!CFG.projectId;
    this.s = load();            // { uid, refresh, name, sent, skin }
    this.idToken = null; this.expires = 0;
    this.list = null;           // dernier classement lu
  }

  get name() { return this.s.name || ''; }
  get hasName() { return !!this.s.name; }
  _save() { try { localStorage.setItem(KEY, JSON.stringify(this.s)); } catch { /* stockage indisponible */ } }

  async _fetch(url, opts = {}, timeout = 8000) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeout);
    try { return await fetch(url, { ...opts, signal: ctl.signal }); }
    finally { clearTimeout(t); }
  }

  // Jeton de connexion anonyme (créé au premier usage, renouvelé toutes les heures).
  async _token() {
    if (this.idToken && Date.now() < this.expires) return this.idToken;
    let r, j;
    if (this.s.refresh) {
      r = await this._fetch(`${TOKEN}/v1/token?key=${CFG.apiKey}`, {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(this.s.refresh)}`,
      });
      j = await r.json();
      if (!r.ok) throw new Error(j.error?.message || 'auth');
      this.idToken = j.id_token; this.s.refresh = j.refresh_token; this.s.uid = j.user_id;
      this.expires = Date.now() + (+j.expires_in - 120) * 1000;
    } else {
      r = await this._fetch(`${AUTH}/v1/accounts:signUp?key=${CFG.apiKey}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ returnSecureToken: true }),
      });
      j = await r.json();
      if (!r.ok) throw new Error(j.error?.message || 'auth');
      this.idToken = j.idToken; this.s.refresh = j.refreshToken; this.s.uid = j.localId;
      this.expires = Date.now() + (+j.expiresIn - 120) * 1000;
    }
    this._save();
    return this.idToken;
  }

  // Réserve le nom et crée la fiche du joueur, en une seule opération.
  // Renvoie '' si c'est fait, sinon un message d'erreur à afficher.
  async register(raw, best, skin) {
    if (!this.enabled) return 'Classement indisponible.';
    const name = cleanName(raw), err = nameError(name);
    if (err) return err;
    try {
      const token = await this._token();
      // Le serveur garantit qu'un nom exact n'appartient qu'à un joueur ; on refuse aussi ici
      // les variantes de casse (« hiro » si « Hiro » existe).
      const players = await this.fetch();
      if (!players) throw new Error('réseau');
      const low = name.toLowerCase();
      if (players.some((p) => p.uid !== this.s.uid && p.name.toLowerCase() === low)) return 'Ce nom est déjà pris.';
      const id = name;
      const now = new Date().toISOString();
      const r = await this._fetch(`${DB}:commit`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ writes: [
          { update: { name: `${DOC}/names/${id}`, fields: { uid: { stringValue: this.s.uid } } }, currentDocument: { exists: false } },
          { update: { name: `${DOC}/players/${this.s.uid}`, fields: {
            name: { stringValue: name }, best: { integerValue: String(Math.floor(best)) },
            skin: { stringValue: skin }, updated: { timestampValue: now },
          } }, currentDocument: { exists: false } },
        ] }),
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        const st = j.error?.status || j[0]?.error?.status;
        return st === 'FAILED_PRECONDITION' || st === 'ALREADY_EXISTS' || st === 'PERMISSION_DENIED' ? 'Ce nom est déjà pris.' : 'Le classement ne répond pas. Réessaie.';
      }
      Object.assign(this.s, { name, sent: Math.floor(best), skin });
      this._save();
      return '';
    } catch {
      return 'Pas de connexion. Réessaie dans un instant.';
    }
  }

  // Envoie le meilleur score et le masque porté s'ils ont changé. Silencieux en cas d'échec (réessayé plus tard).
  async submit(best, skin) {
    if (!this.enabled || !this.hasName) return false;
    best = Math.floor(best);
    if (best <= (this.s.sent ?? -1) && skin === this.s.skin) return true;
    if (this._busy) return this._busy;
    this._busy = (async () => {
      try {
        const token = await this._token();
        const nb = Math.max(best, this.s.sent || 0);
        const mask = ['best', 'skin', 'updated'].map((f) => `updateMask.fieldPaths=${f}`).join('&');
        const r = await this._fetch(`${DB}/players/${this.s.uid}?${mask}`, {
          method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ fields: {
            best: { integerValue: String(nb) }, skin: { stringValue: skin }, updated: { timestampValue: new Date().toISOString() },
          } }),
        });
        if (!r.ok) return false;
        this.s.sent = nb; this.s.skin = skin; this._save();
        return true;
      } catch { return false; } finally { this._busy = null; }
    })();
    return this._busy;
  }

  // Classement complet (meilleurs scores d'abord). Renvoie null hors connexion.
  async fetch() {
    if (!this.enabled) return null;
    try {
      const r = await this._fetch(`${DB}:runQuery`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ structuredQuery: {
          from: [{ collectionId: 'players' }],
          orderBy: [{ field: { fieldPath: 'best' }, direction: 'DESCENDING' }],
          limit: 300,
        } }),
      });
      if (!r.ok) return null;
      const rows = await r.json();
      this.list = rows.filter((x) => x.document).map((x) => {
        const f = x.document.fields;
        return { uid: x.document.name.split('/').pop(), name: f.name?.stringValue || '?', best: +(f.best?.integerValue || 0), skin: f.skin?.stringValue || 'kora' };
      });
      return this.list;
    } catch { return null; }
  }

  // ---------- Défi du jour ----------
  // Une fiche par joueur et par jour (daily/AAAA-MM-JJ_uid) ; le score du jour ne peut que monter.
  async submitDaily(date, score, skin) {
    if (!this.enabled || !this.hasName) return false;
    score = Math.floor(score);
    this.s.daily = this.s.daily?.date === date ? this.s.daily : { date, sent: -1 };
    if (score <= this.s.daily.sent) return true;
    try {
      const token = await this._token();
      const r = await this._fetch(`${DB}/daily/${date}_${this.s.uid}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ fields: {
          date: { stringValue: date }, uid: { stringValue: this.s.uid }, name: { stringValue: this.s.name },
          score: { integerValue: String(score) }, skin: { stringValue: skin }, updated: { timestampValue: new Date().toISOString() },
        } }),
      });
      if (!r.ok) return false;
      this.s.daily.sent = score; this._save();
      return true;
    } catch { return false; }
  }

  // Classement du jour (meilleurs scores d'abord). null hors connexion ; 'off' si les règles ne sont pas encore publiées.
  async fetchDaily(date) {
    if (!this.enabled) return null;
    try {
      const r = await this._fetch(`${DB}:runQuery`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ structuredQuery: {
          from: [{ collectionId: 'daily' }],
          where: { fieldFilter: { field: { fieldPath: 'date' }, op: 'EQUAL', value: { stringValue: date } } },
          limit: 300,
        } }),
      });
      if (r.status === 403) return 'off';
      if (!r.ok) return null;
      const rows = await r.json();
      return rows.filter((x) => x.document).map((x) => {
        const f = x.document.fields;
        return { uid: f.uid?.stringValue || '', name: f.name?.stringValue || '?', best: +(f.score?.integerValue || 0), skin: f.skin?.stringValue || 'kora' };
      }).sort((a, b) => b.best - a.best);
    } catch { return null; }
  }

  // Rang du joueur dans la dernière liste lue : { rank, total } ou null.
  myRank(list = this.list) {
    if (!list || !this.s.uid) return null;
    const i = list.findIndex((p) => p.uid === this.s.uid);
    return i < 0 ? null : { rank: i + 1, total: list.length };
  }
}

export const leaderboard = new Leaderboard();
