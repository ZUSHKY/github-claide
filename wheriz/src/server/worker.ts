/** Hébergement Cloudflare : un convoi = un Durable Object. Aucun stockage : quand tout le monde est parti, il ne reste rien. */
import { DurableObject } from 'cloudflare:workers';
import { Convoi, Debit, decode, Diffuseur, origineOk } from './convoi.ts';
import { estCode } from '../shared/protocole.ts';

interface Env { CONVOIS: DurableObjectNamespace<ConvoiDO>; ASSETS: Fetcher }

export class ConvoiDO extends DurableObject<Env> {
  private prises = new Map<string, WebSocket>();
  private convoi = new Convoi({
    maintenant: Date.now,
    envoyer: (id, m) => { try { this.prises.get(id)?.send(JSON.stringify(m)); } catch { /* déjà fermée */ } },
    fermer: (id) => { const ws = this.prises.get(id); this.prises.delete(id); try { ws?.close(4000); } catch { /* idem */ } },
  });
  private diffuseur = new Diffuseur(this.convoi);

  override async fetch(): Promise<Response> {
    const { 0: client, 1: ws } = new WebSocketPair();
    const id = crypto.randomUUID(), debit = new Debit();
    let vu = Date.now();
    ws.accept(); this.prises.set(id, ws);
    // Un téléphone qui disparaît sans prévenir est marqué hors ligne en 30 secondes au plus.
    const coeur = setInterval(() => { if (Date.now() - vu > 20_000) finir(); else if (this.convoi.menage()) this.diffuseur.demander(); }, 10_000);
    const finir = () => { clearInterval(coeur); this.prises.delete(id); try { ws.close(); } catch { /* déjà fermée */ } if (this.convoi.couper(id)) this.diffuseur.demander(); };
    ws.addEventListener('message', (e) => {
      vu = Date.now();
      if (e.data === 'ping') { ws.send('pong'); return; }
      const m = debit.ok(vu) ? decode(e.data) : null;
      if (m && this.convoi.recevoir(id, m)) this.diffuseur.demander();
    });
    ws.addEventListener('close', finir); ws.addEventListener('error', finir);
    return new Response(null, { status: 101, webSocket: client });
  }
}

export default {
  async fetch(req, env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/healthz') return Response.json({ ok: true });
    const m = url.pathname.match(/^\/ws\/([^/]+)$/);
    if (!m) return env.ASSETS.fetch(req);
    if (req.headers.get('upgrade') !== 'websocket') return new Response('WebSocket attendu.', { status: 426 });
    if (!estCode(m[1]!) || !origineOk(req.headers.get('origin'), url.host)) return new Response(null, { status: 403 });
    return env.CONVOIS.get(env.CONVOIS.idFromName(m[1]!)).fetch(req);
  },
} satisfies ExportedHandler<Env>;
