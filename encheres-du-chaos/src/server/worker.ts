/** Hébergement Cloudflare : une salle = un Durable Object, toujours unique dans le monde, avec son propre stockage. */
import { DurableObject } from 'cloudflare:workers';
import { newRoom, Room, type Conn } from './engine/room.ts';
import { cryptoRng } from './engine/rng.ts';
import type { RoomState } from './engine/state.ts';
import { decode, PING, PONG, Throttle } from './wire.ts';
import { RULES } from '../shared/config.ts';
import { isCode, makeCode, normalizeCode } from '../shared/text.ts';

interface Env { SALLES: DurableObjectNamespace<Salle>; ASSETS: Fetcher }
interface Attachment { id: string; conn: Conn | null }

export class Salle extends DurableObject<Env> {
  private room: Room | null = null;
  private sockets = new Map<string, WebSocket>();
  private throttles = new Map<string, Throttle>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private alarmAt = 0;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Répond aux battements de cœur sans réveiller la salle.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
    ctx.blockConcurrencyWhile(async () => {
      const s = await ctx.storage.get<RoomState>('state');
      if (!s) return;
      const album = await ctx.storage.list<string>({ prefix: 'photo:' });
      this.open(s, new Map([...album].map(([k, v]) => [k.slice(6), v])));
      const conns: Conn[] = [];
      for (const ws of ctx.getWebSockets()) {
        const a = ws.deserializeAttachment() as Attachment | null;
        if (!a) continue;
        this.sockets.set(a.id, ws);
        if (a.conn) conns.push(a.conn);
      }
      this.room!.restore(conns);
      this.arm();
    });
  }

  private open(s: RoomState, photos = new Map<string, string>()): void {
    this.room = new Room(s, {
      now: Date.now, rng: cryptoRng,
      send: (id, m) => { try { this.sockets.get(id)?.send(JSON.stringify(m)); } catch { /* connexion déjà fermée */ } },
      close: (id) => { const ws = this.sockets.get(id); this.sockets.delete(id); try { ws?.close(4000); } catch { /* idem */ } },
      photo: (id, d) => { void (d === null ? this.ctx.storage.delete(`photo:${id}`) : this.ctx.storage.put(`photo:${id}`, d)); },
      changed: (save) => { if (save) void this.ctx.storage.put('state', this.room!.s); this.arm(); },
    }, photos);
  }

  /** Minuteur précis en mémoire, doublé d'une alarme durable si la salle est évincée entre-temps. */
  private arm(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const at = this.room?.nextDeadline() ?? null;
    if (at !== null) this.timer = setTimeout(() => this.fire(), Math.max(0, at - Date.now()) + 2);
    const alarm = at !== null ? at + 3000 : Date.now() + RULES.roomTtlMs;
    // Une alarme déjà posée un peu plus tôt suffit : inutile de réécrire à chaque enchère.
    if (this.alarmAt > Date.now() && this.alarmAt <= alarm && alarm - this.alarmAt < (at !== null ? 30_000 : 3_600_000)) return;
    this.alarmAt = alarm;
    void this.ctx.storage.setAlarm(alarm);
  }
  private fire(): void { this.timer = null; this.room?.tick(); this.arm(); }

  async alarm(): Promise<void> {
    this.alarmAt = 0;
    const r = this.room;
    if (!r) return;
    if (!this.ctx.getWebSockets().length && Date.now() - r.s.updatedAt >= RULES.roomTtlMs - 60_000) {
      if (this.timer) clearTimeout(this.timer);
      this.room = null;
      await this.ctx.storage.deleteAll();
      return;
    }
    this.fire();
  }

  async create(code: string, format: string | null): Promise<boolean> {
    if (this.room) return false;
    this.open(newRoom(code, Date.now(), format));
    await this.ctx.storage.put('state', this.room!.s);
    this.arm();
    return true;
  }
  summary() { return this.room?.summary() ?? null; }

  override async fetch(): Promise<Response> {
    const { 0: client, 1: server } = new WebSocketPair();
    if (!this.room) {
      server.accept();
      server.send(JSON.stringify({ t: 'bye', reason: 'gone' }));
      server.close(4004);
      return new Response(null, { status: 101, webSocket: client });
    }
    const id = crypto.randomUUID();
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ id, conn: null } satisfies Attachment);
    this.sockets.set(id, server);
    return new Response(null, { status: 101, webSocket: client });
  }

  override webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): void {
    const a = ws.deserializeAttachment() as Attachment | null;
    if (!a || !this.room) return;
    let t = this.throttles.get(a.id);
    if (!t) this.throttles.set(a.id, (t = new Throttle()));
    if (!t.ok(Date.now())) return;
    const m = decode(raw);
    if (!m) return;
    try {
      if (m.t === 'hello') {
        const conn = this.room.connect(a.id, m);
        if (conn) ws.serializeAttachment({ id: a.id, conn } satisfies Attachment);
      } else this.room.message(a.id, m);
    } catch (e) { console.error(e); }
  }
  override webSocketClose(ws: WebSocket): void { this.drop(ws); }
  override webSocketError(ws: WebSocket): void { this.drop(ws); }
  private drop(ws: WebSocket): void {
    const a = ws.deserializeAttachment() as Attachment | null;
    if (!a) return;
    this.sockets.delete(a.id); this.throttles.delete(a.id);
    this.room?.disconnect(a.id);
  }
}

const json = (status: number, body: unknown) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

export default {
  async fetch(req, env): Promise<Response> {
    const url = new URL(req.url);
    const salle = (code: string) => env.SALLES.get(env.SALLES.idFromName(code));
    if (url.pathname === '/healthz') return json(200, { ok: true });
    if (url.pathname === '/api/rooms' && req.method === 'POST') {
      for (let i = 0; i < 6; i++) {
        const code = makeCode(cryptoRng);
        if (await salle(code).create(code, url.searchParams.get('format'))) return json(201, { code });
      }
      return json(503, { error: 'Impossible de créer une salle, réessaie.' });
    }
    const api = url.pathname.match(/^\/api\/rooms\/([^/]+)$/);
    if (api) {
      const code = normalizeCode(api[1]!);
      const summary = isCode(code) ? await salle(code).summary() : null;
      return summary ? json(200, summary) : json(404, { error: 'Salle introuvable.' });
    }
    const ws = url.pathname.match(/^\/ws\/([^/]+)$/);
    if (ws) {
      const code = normalizeCode(ws[1]!);
      if (req.headers.get('upgrade') !== 'websocket') return json(426, { error: 'WebSocket attendu.' });
      if (!isCode(code)) return json(404, { error: 'Salle introuvable.' });
      return salle(code).fetch(req);
    }
    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;
