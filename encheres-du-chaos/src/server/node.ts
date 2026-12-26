/** Hébergement Node.js : fichiers du jeu, API des salles et WebSocket sur un seul port. */
import { createServer, type ServerResponse } from 'node:http';
import { mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { extname, join, normalize as normalizePath, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { WebSocketServer, type WebSocket } from 'ws';
import { newRoom, Room } from './engine/room.ts';
import { cryptoRng } from './engine/rng.ts';
import type { RoomState } from './engine/state.ts';
import { decode, PING, PONG, Throttle } from './wire.ts';
import { PHASE_MS, RULES } from '../shared/config.ts';
import { isCode, makeCode, normalizeCode } from '../shared/text.ts';

const PORT = Number(process.env.PORT ?? 8787);
const HERE = fileURLToPath(new URL('.', import.meta.url));
const CLIENT = resolve(process.env.CLIENT_DIR ?? join(HERE, '../client'));
const DATA = resolve(process.env.DATA_DIR ?? 'data/rooms');
mkdirSync(DATA, { recursive: true });
// Pour les tests : raccourcit les étapes d'animation (CADENCE=0.3), sans toucher aux enchères ni aux défis.
const cadence = Number(process.env.CADENCE ?? 1);
if (cadence > 0 && cadence < 1) for (const k of ['intro', 'cap', 'event', 'reveal', 'revealMystery', 'hammer', 'result', 'ranks'] as const) (PHASE_MS as Record<string, number>)[k]! *= cadence;

interface Live { room: Room; sockets: Map<string, WebSocket>; timer: NodeJS.Timeout | null; saving: NodeJS.Timeout | null; photosDirty: boolean }
const rooms = new Map<string, Live>();

function save(code: string, live: Live): void {
  live.saving = null;
  if (!rooms.has(code)) return;
  // Écriture puis renommage : un arrêt brutal ne laisse jamais un fichier à moitié écrit.
  const file = join(DATA, `${code}.json`);
  if (live.photosDirty) { live.photosDirty = false; writeFileSync(join(DATA, `${code}.photos`), JSON.stringify([...live.room.photos])); }
  writeFileSync(`${file}.tmp`, JSON.stringify(live.room.s));
  renameSync(`${file}.tmp`, file);
}

function open(state: RoomState): Live {
  const code = state.code;
  const sockets = new Map<string, WebSocket>();
  const live: Live = { room: null as never, sockets, timer: null, saving: null, photosDirty: false };
  const arm = () => {
    if (live.timer) clearTimeout(live.timer);
    const at = live.room.nextDeadline();
    live.timer = at === null ? null : setTimeout(() => { live.timer = null; live.room.tick(); arm(); }, Math.max(0, at - Date.now()) + 2);
  };
  const album = join(DATA, `${code}.photos`);
  let photos = new Map<string, string>();
  try { if (existsSync(album)) photos = new Map(JSON.parse(readFileSync(album, 'utf8')) as [string, string][]); } catch { /* selfies illisibles : on s'en passe */ }
  live.room = new Room(state, {
    photo: () => { live.photosDirty = true; },
    now: Date.now, rng: cryptoRng,
    send: (id, m) => { const ws = sockets.get(id); if (ws?.readyState === 1) ws.send(JSON.stringify(m)); },
    close: (id) => { const ws = sockets.get(id); sockets.delete(id); ws?.close(4000); },
    changed: (hard) => { arm(); if (hard && !live.saving) live.saving = setTimeout(() => save(code, live), 400); },
  }, photos);
  live.room.restore([]);
  rooms.set(code, live);
  return live;
}

for (const f of readdirSync(DATA)) {
  if (!f.endsWith('.json')) continue;
  try { open(JSON.parse(readFileSync(join(DATA, f), 'utf8')) as RoomState); } catch (e) { console.error(`Salle illisible : ${f}`, e); }
}

function sweep(): void {
  for (const [code, l] of rooms) {
    if (l.sockets.size || Date.now() - l.room.s.updatedAt < RULES.roomTtlMs) continue;
    if (l.timer) clearTimeout(l.timer);
    if (l.saving) clearTimeout(l.saving);
    rooms.delete(code);
    rmSync(join(DATA, `${code}.json`), { force: true });
    rmSync(join(DATA, `${code}.photos`), { force: true });
  }
}
setInterval(sweep, 10 * 60_000).unref();

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.mp3': 'audio/mpeg',
};
const json = (res: ServerResponse, status: number, body: unknown) => { res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };

const created = new Map<string, number[]>();
const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  if (url.pathname === '/healthz') return json(res, 200, { ok: true, rooms: rooms.size });
  if (url.pathname === '/api/rooms' && req.method === 'POST') {
    const ip = String(req.headers['x-forwarded-for'] ?? req.socket.remoteAddress).split(',')[0]!;
    const recent = (created.get(ip) ?? []).filter((t) => Date.now() - t < 60_000);
    if (recent.length >= 20) return json(res, 429, { error: 'Trop de salles créées, réessaie dans une minute.' });
    created.set(ip, [...recent, Date.now()]);
    let code = makeCode(cryptoRng);
    while (rooms.has(code)) code = makeCode(cryptoRng);
    save(code, open(newRoom(code, Date.now(), url.searchParams.get('format'))));
    return json(res, 201, { code });
  }
  const api = url.pathname.match(/^\/api\/rooms\/([^/]+)$/);
  if (api) {
    const l = rooms.get(normalizeCode(api[1]!));
    return l ? json(res, 200, l.room.summary()) : json(res, 404, { error: 'Salle introuvable.' });
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'Méthode non permise.' });
  let file = join(CLIENT, normalizePath(decodeURIComponent(url.pathname)));
  if (!file.startsWith(CLIENT) || !existsSync(file) || !statSync(file).isFile()) {
    if (extname(url.pathname)) { res.writeHead(404); return res.end(); }
    file = join(CLIENT, 'index.html');
    if (!existsSync(file)) { res.writeHead(503); return res.end('Client non construit : lancer « npm run build ».'); }
  }
  res.writeHead(200, {
    'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
    'cache-control': /^\/(assets|sons)\//.test(url.pathname) ? 'public, max-age=31536000, immutable' : 'no-cache',
  });
  res.end(req.method === 'HEAD' ? undefined : readFileSync(file));
});

const wss = new WebSocketServer({ noServer: true, maxPayload: 32_768 });
server.on('upgrade', (req, socket, head) => {
  const m = new URL(req.url ?? '/', 'http://x').pathname.match(/^\/ws\/([^/]+)$/);
  if (!m) { socket.destroy(); return; }
  wss.handleUpgrade(req, socket, head, (ws) => {
    const code = normalizeCode(m[1]!);
    const live = isCode(code) ? rooms.get(code) : undefined;
    if (!live) { ws.send(JSON.stringify({ t: 'bye', reason: 'gone' })); ws.close(4004); return; }
    const id = randomUUID(), throttle = new Throttle();
    let alive = true;
    live.sockets.set(id, ws);
    ws.on('message', (data) => {
      alive = true;
      const raw = data.toString();
      if (raw === PING) { ws.send(PONG); return; }
      if (!throttle.ok(Date.now())) return;
      const msg = decode(raw);
      if (!msg) return;
      try { if (msg.t === 'hello') live.room.connect(id, msg); else live.room.message(id, msg); }
      catch (e) { console.error(`[${code}]`, e); }
    });
    // Un téléphone qui disparaît sans fermer la connexion est détecté en 25 secondes au plus.
    const beat = setInterval(() => { if (!alive) ws.terminate(); alive = false; }, 12_500);
    ws.on('close', () => { clearInterval(beat); live.sockets.delete(id); live.room.disconnect(id); });
    ws.on('error', () => ws.terminate());
  });
});

server.listen(PORT, () => console.log(`Les Enchères du Chaos : http://localhost:${PORT}`));
function stop(): void { for (const [code, l] of rooms) save(code, l); process.exit(0); }
process.on('SIGTERM', stop); process.on('SIGINT', stop);
