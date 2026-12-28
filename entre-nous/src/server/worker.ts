/** Hébergement Cloudflare : un salon = un Durable Object, unique au monde, avec son propre stockage. */
import { DurableObject } from 'cloudflare:workers';
import { baseFixe, cadencer, codeAuHasard, Compteur, Debit, decode, MESSAGES, PING, PONG } from './fil.ts';
import type { Etat } from './moteur/etat.ts';
import { hasardCrypto } from './moteur/hasard.ts';
import { nouvelEtat, Salon, type Connexion } from './moteur/salon.ts';
import { REGLES } from '../shared/config.ts';
import { estCode } from '../shared/texte.ts';

interface Env { SALONS: DurableObjectNamespace<SalonDO>; PORTIERS: DurableObjectNamespace<Portier>; ASSETS: Fetcher; PUBLIC_BASE_URL?: string; CADENCE?: string }
interface Attache { id: string; base: string; cx: Connexion | null }

export class SalonDO extends DurableObject<Env> {
  private salon: Salon | null = null;
  private prises = new Map<string, WebSocket>();
  private debits = new Map<string, Debit>();
  private reveil: ReturnType<typeof setTimeout> | null = null;
  private alarmeA = 0;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    cadencer(Number(env.CADENCE ?? 1));
    // Répond aux battements de cœur sans réveiller le salon.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
    void ctx.blockConcurrencyWhile(async () => {
      const e = await ctx.storage.get<Etat>('etat');
      if (!e) return;
      this.ouvrir(e);
      const vivantes: [string, Connexion][] = [];
      for (const ws of ctx.getWebSockets()) {
        const a = ws.deserializeAttachment() as Attache | null;
        if (!a) continue;
        this.prises.set(a.id, ws);
        if (a.cx) vivantes.push([a.id, a.cx]);
      }
      this.salon!.restaurer(vivantes);
      this.armer();
    });
  }

  private ouvrir(e: Etat): void {
    this.salon = new Salon(e, {
      maintenant: Date.now, hasard: hasardCrypto,
      envoyer: (id, m) => { try { this.prises.get(id)?.send(JSON.stringify(m)); } catch { /* connexion déjà fermée */ } },
      fermer: (id) => { const ws = this.prises.get(id); this.prises.delete(id); try { ws?.close(4000); } catch { /* idem */ } },
      change: () => { void this.ctx.storage.put('etat', this.salon!.e); this.armer(); },
    });
  }

  /** Minuteur précis en mémoire, doublé d'une alarme durable si le salon est évincé entre-temps. */
  private armer(): void {
    if (this.reveil) clearTimeout(this.reveil);
    this.reveil = null;
    const a = this.salon?.prochain() ?? null;
    if (a !== null) this.reveil = setTimeout(() => this.sonner(), Math.max(0, a - Date.now()) + 2);
    const alarme = a !== null ? a + 3000 : Date.now() + REGLES.oubliMs;
    // Une alarme déjà posée un peu plus tôt suffit : inutile d'écrire à chaque vote.
    if (this.alarmeA > Date.now() && this.alarmeA <= alarme && alarme - this.alarmeA < (a !== null ? 30_000 : 1800_000)) return;
    this.alarmeA = alarme;
    void this.ctx.storage.setAlarm(alarme);
  }
  private sonner(): void { this.reveil = null; this.salon?.battre(); this.armer(); }

  override async alarm(): Promise<void> {
    this.alarmeA = 0;
    const s = this.salon;
    if (!s) return;
    const age = Date.now() - s.e.majLe, prises = this.ctx.getWebSockets();
    if (age >= (prises.length ? 3 : 1) * REGLES.oubliMs - 60_000) {
      if (this.reveil) clearTimeout(this.reveil);
      this.salon = null;
      for (const ws of prises) { try { ws.send(JSON.stringify({ t: 'fin', raison: 'introuvable' })); ws.close(4004); } catch { /* déjà fermée */ } }
      await this.ctx.storage.deleteAll();
      return;
    }
    this.sonner();
  }

  async creer(code: string, jeton: string, format: string | null): Promise<boolean> {
    if (this.salon) return false;
    this.ouvrir(nouvelEtat(code, jeton, Date.now(), format));
    await this.ctx.storage.put('etat', this.salon!.e);
    this.armer();
    return true;
  }
  resume() { return this.salon?.resume() ?? null; }

  override async fetch(req: Request): Promise<Response> {
    const { 0: client, 1: prise } = new WebSocketPair();
    const id = crypto.randomUUID();
    this.ctx.acceptWebSocket(prise);
    prise.serializeAttachment({ id, base: req.headers.get('x-base') ?? '', cx: null } satisfies Attache);
    this.prises.set(id, prise);
    return new Response(null, { status: 101, webSocket: client });
  }
  override webSocketMessage(ws: WebSocket, brut: string | ArrayBuffer): void {
    const a = ws.deserializeAttachment() as Attache | null;
    if (!a || !this.salon) return;
    let d = this.debits.get(a.id);
    if (!d) this.debits.set(a.id, (d = new Debit()));
    if (!d.ok(Date.now())) return;
    const m = decode(brut);
    if (!m) return;
    // Le journal ne garde que l'erreur, jamais le message : il pourrait contenir un vote.
    try {
      if (m.t === 'bonjour') {
        const cx = this.salon.connecter(a.id, m, a.base);
        if (cx) ws.serializeAttachment({ ...a, cx } satisfies Attache);
      } else this.salon.recevoir(a.id, m);
    } catch (e) { console.error('Action refusée :', e instanceof Error ? e.stack : 'erreur'); }
  }
  override webSocketClose(ws: WebSocket): void { this.lacher(ws); }
  override webSocketError(ws: WebSocket): void { this.lacher(ws); }
  private lacher(ws: WebSocket): void {
    const a = ws.deserializeAttachment() as Attache | null;
    if (!a) return;
    this.prises.delete(a.id); this.debits.delete(a.id);
    this.salon?.deconnecter(a.id);
  }
}

/** Un portier par adresse : il compte les codes erronés et les salons créés. Rien n'est conservé sur disque. */
export class Portier extends DurableObject<Env> {
  private rates = new Compteur(); private crees = new Compteur();
  bloque() { return this.rates.bloque(Date.now()); }
  rate() { this.rates.ajoute(Date.now()); }
  peutCreer() { const t = Date.now(); if (this.crees.bloque(t)) return false; this.crees.ajoute(t); return true; }
}

const json = (statut: number, corps: unknown) => Response.json(corps, { status: statut, headers: { 'cache-control': 'no-store' } });
/** Un refus doit passer par le WebSocket : le navigateur ne sait pas lire autre chose. */
function refus(raison: 'introuvable' | 'bloque'): Response {
  const { 0: client, 1: prise } = new WebSocketPair();
  prise.accept();
  prise.send(JSON.stringify({ t: 'fin', raison }));
  prise.close(4004);
  return new Response(null, { status: 101, webSocket: client });
}

export default {
  async fetch(req, env): Promise<Response> {
    const url = new URL(req.url);
    const salon = (code: string) => env.SALONS.get(env.SALONS.idFromName(code));
    const portier = () => env.PORTIERS.get(env.PORTIERS.idFromName(req.headers.get('cf-connecting-ip') ?? 'local'));
    if (url.pathname === '/healthz') return json(200, { ok: true });
    if (url.pathname === '/api/salons' && req.method === 'POST') {
      const jeton = req.headers.get('x-jeton') ?? '';
      if (!/^[0-9a-f]{32,64}$/.test(jeton)) return json(400, { erreur: MESSAGES.plein });
      if (!(await portier().peutCreer())) return json(429, { erreur: MESSAGES.plein });
      for (let i = 0; i < 12; i++) {
        const code = codeAuHasard(hasardCrypto);
        if (await salon(code).creer(code, jeton, url.searchParams.get('format'))) return json(201, { code });
      }
      return json(503, { erreur: MESSAGES.plein });
    }
    const api = url.pathname.match(/^\/api\/salons\/([^/]+)$/), ws = url.pathname.match(/^\/ws\/([^/]+)$/);
    if (api || ws) {
      const code = (api ?? ws)![1]!, p = portier();
      if (ws && req.headers.get('upgrade') !== 'websocket') return json(426, { erreur: 'WebSocket attendu.' });
      if (await p.bloque()) return ws ? refus('bloque') : json(429, { erreur: MESSAGES.bloque });
      const resume = estCode(code) ? await salon(code).resume() : null;
      if (!resume) { await p.rate(); return ws ? refus('introuvable') : json(404, { erreur: MESSAGES.introuvable }); }
      if (api) return json(200, resume);
      const h = new Headers(req.headers);
      h.set('x-base', baseFixe(env.PUBLIC_BASE_URL) ?? url.origin);
      return salon(code).fetch(new Request(req, { headers: h }));
    }
    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;
