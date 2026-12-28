/** Une connexion au serveur qui se rétablit toute seule, y compris quand l'iPhone sort de veille. */
export class Prise {
  private ws: WebSocket | null = null;
  private essais = 0;
  private relance: number | undefined;
  private coeur: number | undefined;
  private entendu = 0;
  private finie = false;
  constructor(private chemin: string, private o: { ouverte(): void; recu(m: unknown): void; perdue(): void }) {
    document.addEventListener('visibilitychange', this.reveiller); window.addEventListener('online', this.reveiller);
    this.appeler();
  }
  private reveiller = () => { if (document.visibilityState === 'visible' && (!this.ws || this.ws.readyState > 1 || Date.now() - this.entendu > 12_000)) { this.essais = 0; this.appeler(); } };
  private appeler() {
    if (this.finie) return;
    clearTimeout(this.relance); clearInterval(this.coeur);
    const ancien = this.ws; this.ws = null; ancien?.close();
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${this.chemin}`);
    this.ws = ws; this.entendu = Date.now();
    const lente = window.setTimeout(() => { if (ws === this.ws && ws.readyState === WebSocket.CONNECTING) ws.close(); }, 8000);
    ws.onopen = () => {
      clearTimeout(lente); if (ws !== this.ws) return;
      this.o.ouverte();
      this.coeur = window.setInterval(() => { if (Date.now() - this.entendu > 16_000) this.perdre(ws); else if (ws.readyState === WebSocket.OPEN) ws.send('ping'); }, 6000);
    };
    ws.onmessage = (e) => { if (ws !== this.ws) return; this.entendu = Date.now(); this.essais = 0; if (e.data !== 'pong') this.o.recu(JSON.parse(e.data as string)); };
    ws.onclose = () => { clearTimeout(lente); this.perdre(ws); };
  }
  private perdre(ws: WebSocket) {
    if (ws !== this.ws) return;
    this.ws = null; clearInterval(this.coeur); try { ws.close(); } catch { /* déjà fermée */ }
    if (this.finie) return;
    this.o.perdue(); this.essais++;
    this.relance = window.setTimeout(() => this.appeler(), Math.min(8000, 400 * 1.8 ** Math.min(this.essais, 7)));
  }
  get ouverte() { return this.ws?.readyState === WebSocket.OPEN; }
  envoyer(m: unknown): boolean { if (!this.ouverte) return false; this.ws!.send(JSON.stringify(m)); return true; }
  fermer() { this.finie = true; clearTimeout(this.relance); clearInterval(this.coeur); document.removeEventListener('visibilitychange', this.reveiller); window.removeEventListener('online', this.reveiller); const ws = this.ws; setTimeout(() => ws?.close(), 200); }
}
