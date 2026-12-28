/** Hébergement Node.js : la page et les convois sur un seul port (développement et essais). */
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { WebSocketServer, type WebSocket } from 'ws';
import { Convoi, Debit, decode, Diffuseur, enFile, origineOk, type Salle } from './convoi.ts';
import { Suivi } from './suivi.ts';
import { estCode, estCodeSuivi } from '../shared/protocole.ts';

const PORT = Number(process.env.PORT ?? 8787);
const CLIENT = resolve(process.env.CLIENT_DIR ?? join(fileURLToPath(new URL('.', import.meta.url)), '../client'));
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

interface Vivant { salle: Salle; prises: Map<string, WebSocket>; diffuseur: Diffuseur }
const convois = new Map<string, Vivant>();
function ouvrir(code: string, suivi: boolean): Vivant {
  const prises = new Map<string, WebSocket>();
  const o = {
    maintenant: Date.now,
    envoyer: (id: string, m: unknown) => { const ws = prises.get(id); if (ws?.readyState === 1) ws.send(JSON.stringify(m)); },
    fermer: (id: string) => { const ws = prises.get(id); prises.delete(id); ws?.close(4000); },
  };
  const salle: Salle = suivi ? new Suivi(code, o) : new Convoi(o), v = { salle, prises, diffuseur: new Diffuseur(salle) };
  convois.set(suivi ? `s/${code}` : code, v);
  return v;
}

const serveur = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  if (url.pathname === '/healthz') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end('{"ok":true}'); }
  let chemin: string;
  try { chemin = decodeURIComponent(url.pathname); } catch { res.writeHead(400); return res.end(); }
  let f = join(CLIENT, normalize(chemin));
  if (!f.startsWith(CLIENT + sep) || !existsSync(f) || !statSync(f).isFile()) {
    if (extname(chemin)) { res.writeHead(404); return res.end(); }
    f = join(CLIENT, 'index.html');
  }
  res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream', 'x-content-type-options': 'nosniff', 'cache-control': 'no-cache' });
  res.end(req.method === 'HEAD' ? undefined : readFileSync(f));
});
const wss = new WebSocketServer({ noServer: true, maxPayload: 8192 });
serveur.on('upgrade', (req, prise, tete) => {
  const m = new URL(req.url ?? '/', 'http://x').pathname.match(/^\/ws\/(s\/)?([^/]+)$/);
  if (!m || !(m[1] ? estCodeSuivi : estCode)(m[2]!) || !origineOk(req.headers.origin, req.headers.host)) { prise.destroy(); return; }
  wss.handleUpgrade(req, prise, tete, (ws) => {
    const cle = (m[1] ?? '') + m[2]!, v = convois.get(cle) ?? ouvrir(m[2]!, !!m[1]), file = enFile(), id = randomUUID(), debit = new Debit();
    let vu = Date.now();
    v.prises.set(id, ws);
    const coeur = setInterval(() => { if (Date.now() - vu > 20_000) ws.terminate(); else if (v.salle.menage()) v.diffuseur.demander(); }, 10_000);
    ws.on('message', (d) => {
      vu = Date.now();
      const x = d.toString();
      if (x === 'ping') { ws.send('pong'); return; }
      const msg = debit.ok(vu) ? decode(x) : null;
      if (msg) file(async () => { if (v.prises.has(id) && await v.salle.recevoir(id, msg as never)) v.diffuseur.demander(); });
    });
    ws.on('error', () => ws.terminate());
    ws.on('close', () => {
      clearInterval(coeur); v.prises.delete(id);
      if (v.salle.couper(id)) v.diffuseur.demander();
      if (v.salle.vide) setTimeout(() => { if (v.salle.vide && convois.get(cle) === v) convois.delete(cle); }, 30_000).unref();
    });
  });
});
serveur.listen(PORT, () => console.log(`WHERIZ : http://localhost:${PORT}`));
for (const s of ['SIGTERM', 'SIGINT'] as const) process.on(s, () => process.exit(0));
