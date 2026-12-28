/** Lien avec le convoi : reprise automatique après une coupure. */
import type { C2S, Endroit, Fin, Phrase, S2C, Vue } from '../shared/protocole.ts';
import { memoire } from './memoire.ts';
interface Suites { vue(v: Vue, avant: Vue | null): void; phrase(de: string, k: Phrase): void; fin(r: Fin): void; etat(): void }
export class Liaison {
  code: string | null = null;
  vue: Vue | null = null;
  enLigne = false;
  private ws: WebSocket | null = null;
  private jeton = '';
  private mode: 'cree' | 'lien' | 'code' | 'retour' = 'retour';
  private essais = 0;
  private relance: number | undefined;
  private coeur: number | undefined;
  private entendu = 0;
  constructor(private o: Suites, private destination: () => Endroit | null) {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') this.reveiller(); });
    window.addEventListener('online', () => this.reveiller());
  }
  rejoindre(code: string, mode: 'cree' | 'lien' | 'code' | 'retour', jeton?: string) {
    this.lacher(); this.code = code; this.mode = mode; this.jeton = jeton ?? memoire.garderSeance(code); this.appeler();
  }
  private appeler() {
    clearTimeout(this.relance); clearInterval(this.coeur);
    const ancien = this.ws; this.ws = null; ancien?.close();
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/${this.code}`);
    this.ws = ws; this.entendu = Date.now();
    const lente = window.setTimeout(() => { if (ws === this.ws && ws.readyState === WebSocket.CONNECTING) ws.close(); }, 8000);
    ws.onopen = () => {
      clearTimeout(lente); if (ws !== this.ws) return;
      this.envoyer({ t: 'salut', jeton: this.jeton, ...memoire.profil(), mode: this.mode, destination: this.vue?.destination ?? (this.mode === 'cree' ? this.destination() : null) });
      this.coeur = window.setInterval(() => { if (Date.now() - this.entendu > 16_000) this.perdue(ws); else if (ws.readyState === WebSocket.OPEN) ws.send('ping'); }, 6000);
    };
    ws.onmessage = (e) => {
      if (ws !== this.ws) return;
      this.entendu = Date.now();
      if (e.data === 'pong') return;
      const m = JSON.parse(e.data as string) as S2C;
      if (m.t === 'vue') { const avant = this.vue; this.vue = m.v; this.enLigne = true; this.essais = 0; this.mode = 'retour'; this.o.vue(m.v, avant); }
      else if (m.t === 'phrase') this.o.phrase(m.de, m.k);
      else { this.lacher(); memoire.garderSeance(null); this.o.fin(m.raison); }
    };
    ws.onclose = () => { clearTimeout(lente); this.perdue(ws); };
  }
  private perdue(ws: WebSocket) {
    if (ws !== this.ws) return;
    this.ws = null; clearInterval(this.coeur); try { ws.close(); } catch { /* déjà fermée */ }
    this.enLigne = false; this.essais++; this.o.etat();
    this.relance = window.setTimeout(() => this.appeler(), Math.min(8000, 400 * 1.8 ** Math.min(this.essais, 7)));
  }
  private reveiller() { if (this.code && (!this.ws || this.ws.readyState > 1 || Date.now() - this.entendu > 12_000)) { this.essais = 0; this.appeler(); } }
  envoyer(m: C2S): boolean { if (this.ws?.readyState !== WebSocket.OPEN) return false; this.ws.send(JSON.stringify(m)); return true; }
  quitter() { this.envoyer({ t: 'quitte' }); this.lacher(); memoire.garderSeance(null); }
  private lacher() { clearTimeout(this.relance); clearInterval(this.coeur); const ws = this.ws; this.ws = null; this.code = null; this.vue = null; this.enLigne = false; if (ws) setTimeout(() => ws.close(), 150); }
}
