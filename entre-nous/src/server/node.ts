/** Hébergement Node.js : fichiers du jeu, API et WebSocket sur un seul port. Les salons vivent en mémoire. */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { WebSocketServer, type WebSocket } from 'ws';
import { baseFixe, cadencer, codeAuHasard, Compteur, Debit, decode, MESSAGES, PING, PONG } from './fil.ts';
import { hasardCrypto } from './moteur/hasard.ts';
import { nouvelEtat, Salon } from './moteur/salon.ts';
import { REGLES } from '../shared/config.ts';
import { estCode } from '../shared/texte.ts';

const PORT = Number(process.env.PORT ?? 8787);
const CLIENT = resolve(process.env.CLIENT_DIR ?? join(fileURLToPath(new URL('.', import.meta.url)), '../client'));
const BASE = baseFixe(process.env.PUBLIC_BASE_URL);
const PROXYS = Math.max(1, Number(process.env.PROXYS ?? 1) || 1);
cadencer(Number(process.env.CADENCE ?? 1));

interface Vivant { salon: Salon; prises: Map<string, WebSocket>; reveil: NodeJS.Timeout | null }
const salons = new Map<string, Vivant>();

function ouvrir(code: string, jeton: string, format: unknown): void {
  const prises = new Map<string, WebSocket>();
  const v: Vivant = { salon: null as never, prises, reveil: null };
  const armer = () => {
    if (v.reveil) clearTimeout(v.reveil);
    const a = v.salon.prochain();
    v.reveil = a === null ? null : setTimeout(() => { v.reveil = null; v.salon.battre(); armer(); }, Math.max(0, a - Date.now()) + 2);
  };
  v.salon = new Salon(nouvelEtat(code, jeton, Date.now(), format), {
    maintenant: Date.now, hasard: hasardCrypto, change: armer,
    envoyer: (id, m) => { const ws = prises.get(id); if (ws?.readyState === 1) ws.send(JSON.stringify(m)); },
    fermer: (id) => { const ws = prises.get(id); prises.delete(id); ws?.close(4000); },
  });
  salons.set(code, v);
}
setInterval(() => {
  const t = Date.now();
  for (const [code, v] of salons) {
    // Sans personne : oublié au bout de quelques heures. Une page restée ouverte ne garde pas un code indéfiniment non plus.
    const age = t - v.salon.e.majLe;
    if (age < REGLES.oubliMs || (v.prises.size && age < REGLES.oubliMs * 3)) continue;
    if (v.reveil) clearTimeout(v.reveil);
    for (const ws of v.prises.values()) { ws.send(JSON.stringify({ t: 'fin', raison: 'introuvable' })); ws.close(4004); }
    salons.delete(code);
  }
  for (const m of [rates, crees]) for (const [ip, c] of m) if (c.vide(t)) m.delete(ip);
}, 60_000).unref();

// ─────────── Limites par adresse ───────────
const rates = new Map<string, Compteur>(), crees = new Map<string, Compteur>();
const compteur = (m: Map<string, Compteur>, ip: string) => { let c = m.get(ip); if (!c) m.set(ip, (c = new Compteur())); return c; };
/** Derrière un hébergeur, chaque proxy ajoute une adresse à droite : celles de gauche sont falsifiables. PROXYS = nombre de proxys devant le jeu (1 par défaut). */
const adresse = (req: IncomingMessage) => String(req.headers['x-forwarded-for'] ?? '').split(',').at(-PROXYS)?.trim() || String(req.socket.remoteAddress);

// ─────────── Adresse à mettre dans les invitations ───────────
const reseauLocal = () => Object.values(networkInterfaces()).flat().find((i) => i && i.family === 'IPv4' && !i.internal)?.address;
function basePour(req: IncomingMessage): string {
  if (BASE) return BASE;
  const hote = String(req.headers.host ?? `localhost:${PORT}`), proto = String(req.headers['x-forwarded-proto'] ?? 'http').split(',')[0];
  // « localhost » ne mène nulle part depuis le téléphone d'un ami : on donne l'adresse de la machine sur le Wi-Fi.
  const ip = /^(localhost|127\.|\[::1\])/.test(hote) ? reseauLocal() : null;
  return `${proto}://${ip ? hote.replace(/^(localhost|127[\d.]+|\[::1\])/, ip) : hote}`;
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.webmanifest': 'application/manifest+json', '.json': 'application/json',
};
const json = (res: ServerResponse, statut: number, corps: unknown) => { res.writeHead(statut, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(corps)); };

const serveur = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://x'), t = Date.now(), ip = adresse(req);
  if (url.pathname === '/healthz') return json(res, 200, { ok: true, salons: salons.size });
  if (url.pathname === '/api/salons' && req.method === 'POST') {
    const c = compteur(crees, ip);
    if (c.bloque(t) || salons.size > 5000) return json(res, 429, { erreur: MESSAGES.plein });
    const jeton = String(req.headers['x-jeton'] ?? '');
    if (!/^[0-9a-f]{32,64}$/.test(jeton)) return json(res, 400, { erreur: MESSAGES.plein });
    c.ajoute(t);
    let code: string;
    do code = codeAuHasard(hasardCrypto); while (salons.has(code));
    ouvrir(code, jeton, url.searchParams.get('format'));
    return json(res, 201, { code });
  }
  const api = url.pathname.match(/^\/api\/salons\/([^/]+)$/);
  if (api) {
    const c = compteur(rates, ip);
    if (c.bloque(t)) return json(res, 429, { erreur: MESSAGES.bloque });
    const v = salons.get(api[1]!);
    if (v) return json(res, 200, v.salon.resume());
    c.ajoute(t);
    return json(res, 404, { erreur: MESSAGES.introuvable });
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { erreur: 'Méthode non permise.' });
  let chemin: string;
  try { chemin = decodeURIComponent(url.pathname); } catch { return json(res, 400, { erreur: 'Adresse illisible.' }); }
  let fichier = join(CLIENT, normalize(chemin));
  if (!fichier.startsWith(CLIENT + sep) || !existsSync(fichier) || !statSync(fichier).isFile()) {
    if (extname(chemin)) { res.writeHead(404); return res.end(); }
    fichier = join(CLIENT, 'index.html');
    if (!existsSync(fichier)) { res.writeHead(503); return res.end('Client non construit : lancer « npm run build ».'); }
  }
  res.writeHead(200, {
    'content-type': TYPES[extname(fichier)] ?? 'application/octet-stream', 'x-content-type-options': 'nosniff',
    'cache-control': url.pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
  });
  res.end(req.method === 'HEAD' ? undefined : readFileSync(fichier));
});

const wss = new WebSocketServer({ noServer: true, maxPayload: 8192 });
serveur.on('upgrade', (req, prise, tete) => {
  const m = new URL(req.url ?? '/', 'http://x').pathname.match(/^\/ws\/([^/]+)$/);
  if (!m) { prise.destroy(); return; }
  wss.handleUpgrade(req, prise, tete, (ws) => {
    const code = m[1]!, c = compteur(rates, adresse(req)), bloque = c.bloque(Date.now());
    const v = !bloque && estCode(code) ? salons.get(code) : undefined;
    if (!v) { if (!bloque) c.ajoute(Date.now()); ws.send(JSON.stringify({ t: 'fin', raison: bloque ? 'bloque' : 'introuvable' })); ws.close(4004); return; }
    const id = randomUUID(), debit = new Debit(), base = basePour(req);
    let vivant = true;
    v.prises.set(id, ws);
    ws.on('message', (donnees) => {
      vivant = true;
      const texte = donnees.toString();
      if (texte === PING) { ws.send(PONG); return; }
      if (!debit.ok(Date.now())) return;
      const msg = decode(texte);
      if (!msg) return;
      // Le journal ne garde que l'erreur, jamais le message : il pourrait contenir un vote.
      try { if (msg.t === 'bonjour') v.salon.connecter(id, msg, base); else v.salon.recevoir(id, msg); } catch (e) { console.error('Action refusée :', e instanceof Error ? e.stack : 'erreur'); }
    });
    // Un téléphone qui disparaît sans prévenir est détecté en 25 secondes au plus.
    const coeur = setInterval(() => { if (!vivant) ws.terminate(); vivant = false; }, 12_500);
    ws.on('close', () => { clearInterval(coeur); v.prises.delete(id); v.salon.deconnecter(id); });
    ws.on('error', () => ws.terminate());
  });
});

serveur.listen(PORT, () => {
  const ip = reseauLocal();
  console.log(`Ça reste entre nous\n  Sur cette machine : http://localhost:${PORT}${ip ? `\n  Téléphones du même Wi-Fi : http://${ip}:${PORT}` : ''}${BASE ? `\n  Invitations : ${BASE}` : ''}`);
});
for (const s of ['SIGTERM', 'SIGINT'] as const) process.on(s, () => process.exit(0));
