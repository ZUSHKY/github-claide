/** Galerie : une capture de chaque situation, sans serveur.  node tests/e2e/galerie.mjs <dossier> [filtre]   (après npm run build) */
import { buildSync } from 'esbuild';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';
let pw; try { pw = await import('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const { chromium } = pw.default ?? pw;
const dossier = process.argv[2], filtre = new RegExp(process.argv[3] ?? '.');
const CLIENT = process.env.CLIENT_DIR ?? 'dist/client';
mkdirSync(dossier, { recursive: true });
buildSync({ entryPoints: ['tests/e2e/etats.ts'], bundle: true, platform: 'node', format: 'esm', outfile: join(dossier, 'etats.mjs') });
execFileSync(process.execPath, [join(dossier, 'etats.mjs'), join(dossier, 'etats.json')], { stdio: 'inherit' });
const etats = JSON.parse(readFileSync(join(dossier, 'etats.json'), 'utf8')).filter((e) => filtre.test(e.nom));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2', '.png': 'image/png' };
const srv = createServer((q, r) => { const u = q.url.split('?')[0]; let f = join(CLIENT, u); if (!extname(u) || !existsSync(f)) f = join(CLIENT, 'index.html'); r.writeHead(200, { 'content-type': types[extname(f)] ?? 'text/plain' }); r.end(readFileSync(f)); }).listen(0);
const base = `http://localhost:${srv.address().port}`;
const b = await chromium.launch();
const ecrans = [['a', 0, { width: 390, height: 664 }], ['b', 1, { width: 360, height: 740 }], ['p', 0, { width: 320, height: 568 }], ['tv', 2, { width: 1280, height: 720 }]];
const PROTOCOLE = Number(/PROTOCOLE = (\d+)/.exec(readFileSync('src/shared/protocol.ts', 'utf8'))[1]);
const soucis = [];
await Promise.all(ecrans.map(async ([suffixe, i, viewport]) => {
  const ctx = await b.newContext({ viewport, hasTouch: suffixe !== 'tv', isMobile: suffixe !== 'tv' });
  await ctx.addInitScript(() => { localStorage.setItem('edc:place:TEST2', JSON.stringify({ token: 'x'.repeat(30), role: 'player', at: Date.now() })); window.WebSocket = class { static OPEN = 1; static CONNECTING = 0; readyState = 1; constructor() { window.__ws = this; } send() {} close() {} }; });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => soucis.push(`${suffixe} ${e.message}`));
  for (const e of etats) {
    const vue = { ...e.vues[i], protocole: PROTOCOLE };
    await p.goto(`${base}/${suffixe === 'tv' ? 'tv' : 's'}/TEST2`);
    await p.waitForFunction(() => window.__ws?.onmessage);
    await p.evaluate((s) => { const w = window.__ws; w.onopen(); const dit = (m) => w.onmessage({ data: JSON.stringify(m) }); dit({ t: 'welcome', id: s.you.id, role: s.you.role, protocole: s.protocole }); for (const [k, j] of s.players.entries()) if (j.photo) { const cv = document.createElement('canvas'); cv.width = cv.height = 176; const c = cv.getContext('2d'); c.fillStyle = ['#c9a27e', '#7a5236', '#e0b796', '#a57450'][k % 4]; c.fillRect(0, 0, 176, 176); c.fillStyle = '#26324a'; c.fillRect(0, 130, 176, 46); c.fillStyle = ['#f0c9a4', '#a4734c', '#f7d9c0', '#c98f62'][k % 4]; c.beginPath(); c.ellipse(88, 84, 46, 58, 0, 0, 7); c.fill(); c.fillStyle = '#2b1a10'; c.fillRect(66, 74, 10, 8); c.fillRect(100, 74, 10, 8); c.fillRect(72, 112, 32, 5); c.beginPath(); c.ellipse(88, 40, 50, 26, 0, 0, 7); c.fill(); dit({ t: 'photo', id: j.id, d: cv.toDataURL('image/jpeg', .8) }); }
      dit({ t: 'state', s }); if (s.game?.challenge?.kind?.startsWith('draw')) dit({ t: 'strokes', all: Array.from({ length: 3 }, (_, k) => ({ c: k, w: 1, n: true, p: Array.from({ length: 60 }, (_, j) => Math.round(500 + (120 + k * 90) * (j % 2 ? Math.sin(j / 9) : Math.cos(j / 9)))) })) }); }, vue);
    await p.waitForTimeout(350);
    // Saute à la fin des animations d'entrée au lieu de les attendre.
    await p.evaluate(() => document.getAnimations().forEach((a) => { if (Number.isFinite(a.effect?.getComputedTiming().endTime) && !a.effect.target?.closest?.('.cible, .rebours, .flash-pouvoir')) a.finish(); }));
    await p.waitForTimeout(120);
    const deborde = await p.evaluate(() => { const s = document.querySelector('.scene'), d = document.documentElement; return { x: d.scrollWidth - d.clientWidth, y: s && !s.querySelector('.evenement') ? s.scrollHeight - s.clientHeight : 0 }; });
    if (deborde.x > 1 || deborde.y > 2) soucis.push(`${e.nom}-${suffixe} déborde x${deborde.x} y${deborde.y}`);
    await p.screenshot({ path: `${dossier}/${e.nom}-${suffixe}.png` });
  }
}));
await b.close(); srv.close();
console.log(`${etats.length} situations × ${ecrans.length} écrans.`, soucis.length ? `\n${soucis.sort().join('\n')}` : 'Aucun débordement.');
