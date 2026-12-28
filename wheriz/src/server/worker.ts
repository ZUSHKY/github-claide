/** Hébergement Cloudflare : un convoi (ou un « Suis-moi ») = un Durable Object. Aucun stockage : quand tout le monde est parti, il ne reste rien. */
import { DurableObject } from 'cloudflare:workers';
import { Convoi, Debit, decode, Diffuseur, enFile, origineOk, type Salle } from './convoi.ts';
import { Suivi } from './suivi.ts';
import { estCode, estCodeSuivi } from '../shared/protocole.ts';

interface Env { CONVOIS: DurableObjectNamespace<ConvoiDO>; ASSETS: Fetcher }

export class ConvoiDO extends DurableObject<Env> {
  private prises = new Map<string, WebSocket>();
  private salle: Salle | null = null;
  private diffuseur: Diffuseur | null = null;
  private ouvrir(suivi: string | null): { salle: Salle; diffuseur: Diffuseur } {
    const o = {
      maintenant: Date.now,
      envoyer: (id: string, m: unknown) => { try { this.prises.get(id)?.send(JSON.stringify(m)); } catch { /* déjà fermée */ } },
      fermer: (id: string) => { const ws = this.prises.get(id); this.prises.delete(id); try { ws?.close(4000); } catch { /* idem */ } },
    };
    const salle = (this.salle ??= suivi ? new Suivi(suivi, o) : new Convoi(o));
    return { salle, diffuseur: (this.diffuseur ??= new Diffuseur(salle)) };
  }

  override async fetch(req: Request): Promise<Response> {
    const { salle, diffuseur } = this.ouvrir(new URL(req.url).pathname.match(/^\/ws\/s\/([^/]+)$/)?.[1] ?? null), file = enFile();
    const { 0: client, 1: ws } = new WebSocketPair();
    const id = crypto.randomUUID(), debit = new Debit();
    let vu = Date.now();
    ws.accept(); this.prises.set(id, ws);
    // Un téléphone qui disparaît sans prévenir est marqué hors ligne en 30 secondes au plus.
    const coeur = setInterval(() => { if (Date.now() - vu > 20_000) finir(); else if (salle.menage()) diffuseur.demander(); }, 10_000);
    const finir = () => { clearInterval(coeur); this.prises.delete(id); try { ws.close(); } catch { /* déjà fermée */ } if (salle.couper(id)) diffuseur.demander(); };
    ws.addEventListener('message', (e) => {
      vu = Date.now();
      if (e.data === 'ping') { ws.send('pong'); return; }
      const m = debit.ok(vu) ? decode(e.data) : null;
      if (m) file(async () => { if (this.prises.has(id) && await salle.recevoir(id, m as never)) diffuseur.demander(); });
    });
    ws.addEventListener('close', finir); ws.addEventListener('error', finir);
    return new Response(null, { status: 101, webSocket: client });
  }
}

export default {
  async fetch(req, env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/healthz') return Response.json({ ok: true });
    const m = url.pathname.match(/^\/ws\/(s\/)?([^/]+)$/);
    if (!m) return env.ASSETS.fetch(req);
    if (req.headers.get('upgrade') !== 'websocket') return new Response('WebSocket attendu.', { status: 426 });
    if (!(m[1] ? estCodeSuivi : estCode)(m[2]!) || !origineOk(req.headers.get('origin'), url.host)) return new Response(null, { status: 403 });
    return env.CONVOIS.get(env.CONVOIS.idFromName((m[1] ?? '') + m[2]!)).fetch(req);
  },
} satisfies ExportedHandler<Env>;
