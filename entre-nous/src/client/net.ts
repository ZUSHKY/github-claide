/** Lien avec le serveur : une seule connexion, reprise automatique, horloge calée sur celle du serveur. */
import { useSyncExternalStore } from 'react';
import type { Reaction } from '../shared/config.ts';
import { PROTOCOLE, type C2S, type Fin, type S2C, type Vue } from '../shared/protocol.ts';
import { majForcee } from './maj.ts';
import { place } from './memoire.ts';

export interface Etat { statut: 'repos' | 'connexion' | 'en-ligne' | 'perdu'; vue: Vue | null; fin: Fin | null; base: string }

class Net {
  private ws: WebSocket | null = null;
  private abonnes = new Set<() => void>();
  private etat: Etat = { statut: 'repos', vue: null, fin: null, base: location.origin };
  private bonjour: Extract<C2S, { t: 'bonjour' }> | null = null;
  private code = '';
  private essais = 0;
  private relance: number | undefined;
  private coeur: number | undefined;
  private entendu = 0;
  private decalage = 0;
  private meilleur = Infinity;
  surReaction = new Set<(de: string, r: Reaction) => void>();
  surErreur = new Set<(m: string) => void>();

  abonner = (f: () => void) => { this.abonnes.add(f); return () => { this.abonnes.delete(f); }; };
  lire = () => this.etat;
  private mettre(p: Partial<Etat>) { this.etat = { ...this.etat, ...p }; this.abonnes.forEach((f) => f()); }
  /** L'heure du serveur, à quelques millisecondes près. */
  maintenant = () => Date.now() + this.decalage;

  ouvrir(code: string, role: 'joueur' | 'tv', jeton: string, nom?: string, avatar?: number) {
    this.fermer();
    this.code = code;
    this.bonjour = { t: 'bonjour', role, jeton, ...(nom ? { nom } : {}), ...(avatar !== undefined ? { avatar } : {}) };
    this.mettre({ statut: 'connexion', vue: null, fin: null });
    this.appeler();
  }
  fermer() {
    clearTimeout(this.relance); clearInterval(this.coeur);
    const ws = this.ws; this.ws = null; this.bonjour = null; this.essais = 0;
    ws?.close();
    this.mettre({ statut: 'repos', vue: null, fin: null });
  }
  private appeler() {
    clearTimeout(this.relance); clearInterval(this.coeur);
    this.ws?.close();
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/${this.code}`);
    this.ws = ws; this.entendu = Date.now();
    // Une tentative qui traîne (réseau mobile qui bascule) est abandonnée au profit d'une neuve.
    const lente = window.setTimeout(() => { if (ws === this.ws && ws.readyState === WebSocket.CONNECTING) ws.close(); }, 7000);
    ws.onopen = () => {
      clearTimeout(lente);
      if (ws !== this.ws || !this.bonjour) return;
      ws.send(JSON.stringify(this.bonjour));
      this.meilleur = Infinity;
      for (const d of [0, 300, 900, 2000]) setTimeout(() => { if (ws === this.ws) this.envoyer({ t: 'sync', c: Date.now() }); }, d);
      this.coeur = window.setInterval(() => {
        if (Date.now() - this.entendu > 14_000) { this.perdue(ws); return; }
        if (ws.readyState === WebSocket.OPEN) ws.send('ping');
      }, 5000);
    };
    ws.onmessage = (e) => {
      if (ws !== this.ws) return;
      this.entendu = Date.now();
      if (e.data !== 'pong') this.recevoir(JSON.parse(e.data as string) as S2C);
    };
    ws.onclose = () => { clearTimeout(lente); this.perdue(ws); };
  }
  private perdue(ws: WebSocket) {
    if (ws !== this.ws) return;
    this.ws = null; clearInterval(this.coeur);
    try { ws.close(); } catch { /* déjà fermée */ }
    if (!this.bonjour || this.etat.fin) return;
    this.mettre({ statut: 'perdu' });
    this.essais++;
    this.relance = window.setTimeout(() => this.appeler(), Math.min(5000, 300 * 1.7 ** Math.min(this.essais, 7)));
  }
  /** Retour au premier plan : iOS coupe les connexions en arrière-plan sans toujours prévenir. */
  reveiller = () => {
    if (!this.bonjour || this.etat.fin) return;
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) { this.essais = 0; this.appeler(); return; }
    const ws = this.ws, a = Date.now();
    ws.send('ping');
    setTimeout(() => { if (ws === this.ws && this.entendu < a) this.perdue(ws); }, 1800);
    this.envoyer({ t: 'sync', c: Date.now() });
  };
  private recevoir(m: S2C) {
    switch (m.t) {
      case 'bienvenue':
        this.essais = 0;
        if (this.bonjour && m.role === 'joueur') place.ecrire(this.code, this.bonjour.jeton);
        if (m.protocole !== PROTOCOLE) { majForcee(m.protocole); break; }
        this.mettre({ base: m.base || location.origin });
        break;
      case 'vue':
        if (this.meilleur === Infinity) this.decalage = m.v.maintenant - Date.now();
        this.mettre({ statut: 'en-ligne', vue: m.v });
        break;
      case 'sync': {
        const rtt = Date.now() - m.c;
        if (rtt >= 0 && rtt <= this.meilleur * 1.1) { this.meilleur = Math.min(rtt, this.meilleur); this.decalage = m.maintenant + rtt / 2 - Date.now(); }
        break;
      }
      case 'reaction': this.surReaction.forEach((f) => f(m.de, m.r)); break;
      case 'erreur': this.surErreur.forEach((f) => f(m.msg)); break;
      case 'fin': {
        if (['exclu', 'introuvable', 'quitte', 'inconnu', 'lancee'].includes(m.raison)) place.oublier(this.code);
        const ws = this.ws; this.ws = null; clearInterval(this.coeur);
        this.mettre({ fin: m.raison, statut: 'repos', vue: null });
        ws?.close();
      }
    }
  }
  envoyer = (m: C2S): boolean => {
    if (this.ws?.readyState === WebSocket.OPEN) { this.ws.send(JSON.stringify(m)); return true; }
    if (m.t !== 'sync') this.surErreur.forEach((f) => f('Connexion perdue, on te reconnecte…'));
    return false;
  };
}
export const net = new Net();
export const useNet = () => useSyncExternalStore(net.abonner, net.lire);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') net.reveiller(); });
window.addEventListener('online', net.reveiller);
window.addEventListener('pageshow', (e) => { if (e.persisted) net.reveiller(); });
