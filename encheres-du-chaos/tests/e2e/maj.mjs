/** Mise à jour automatique : une page dépassée se recharge et retrouve sa place.  (après npm run build, ≈ 20 s) */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
let pw; try { pw = await import('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const { chromium } = pw.default ?? pw;
const base = 'http://localhost:8798';
const serveur = spawn(process.execPath, ['dist/server/node.js'], { env: { ...process.env, PORT: '8798', DATA_DIR: `/tmp/edc-maj-${process.pid}`, CADENCE: '0.3' }, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 900));
let rates = 0;
const ok = (c, m) => { console.log(`${c ? '  ok ' : ' RATÉ'} ${m}`); if (!c) rates++; };
const b = await chromium.launch();
const entrer = async (nom, code) => {
  const c = await b.newContext({ viewport: { width: 390, height: 700 } });
  await c.addInitScript(() => localStorage.setItem('edc:regles', '5'));
  const p = await c.newPage(); let n = 0;
  p.on('load', () => { n++; });
  p.chargements = () => n;
  await p.goto(`${base}/s/${code}`);
  await p.getByLabel('Ton pseudo').fill(nom);
  await p.getByRole('button', { name: 'Entrer' }).click();
  await p.locator('.salon').waitFor();
  return p;
};
const { code } = await (await fetch(`${base}/api/rooms`, { method: 'POST' })).json();
const [a, z] = [await entrer('Léa', code), await entrer('Malik', code)];

// 1. Au salon : une nouvelle version vient d'être publiée.
let neuve = true;
await z.route('**/version.json', (r) => (neuve ? r.fulfill({ json: { version: 'nouvelle' } }) : r.continue()));
const avant = z.chargements();
await z.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
await z.waitForTimeout(1200); neuve = false;
await z.locator('.salon').waitFor();
ok(z.chargements() > avant, 'au salon, la page dépassée se recharge seule');
ok(z.chargements() - avant <= 3, `sans tourner en boucle (${z.chargements() - avant} rechargement(s))`);
ok(await a.locator('.salon-joueurs li:not(.vide)').count() === 2, 'elle retrouve sa place, sans doublon');

// 2. Pendant une fenêtre ouverte ou une saisie : on ne coupe pas la personne.
await z.evaluate(() => sessionStorage.clear());
neuve = true; const pendant = z.chargements();
await z.getByRole('button', { name: 'Comment on joue ?' }).click();
await z.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await z.waitForTimeout(700);
ok(z.chargements() === pendant, 'pas de rechargement pendant la lecture des règles');
neuve = false; await z.getByRole('button', { name: 'Fermer' }).click();

// 3. En pleine partie : le serveur change de langue.
await z.getByRole('button', { name: 'Je suis prêt' }).click();
await a.getByRole('button', { name: /^Lancer/ }).click();
if (await a.getByRole('button', { name: 'Lancer quand même' }).isVisible().catch(() => false)) await a.getByRole('button', { name: 'Lancer quand même' }).click();
await z.locator('.phase-auction').waitFor({ timeout: 20_000 });
const score = await z.locator('.hud .solde b').textContent();
let menteur = true;
await z.routeWebSocket(/\/ws\//, (ws) => { const s = ws.connectToServer(); s.onMessage((m) => ws.send(menteur && String(m).includes('"welcome"') ? String(m).replace(/"protocole":\d+/, '"protocole":99') : m)); ws.onMessage((m) => s.send(m)); });
const enJeu = z.chargements();
await z.reload(); await z.waitForTimeout(500); menteur = false;
await z.locator('.partie').waitFor({ timeout: 10_000 });
ok(z.chargements() - enJeu >= 2, 'en partie, une page qui ne parle plus la même langue se recharge');
await z.waitForTimeout(600);
ok((await z.locator('.hud .solde b').textContent()) === score, `et reprend la partie avec ses ${score} pièces`);
ok(await a.locator('.rail li').count() === 2 || await a.locator('.partie').isVisible(), 'l’autre joueur n’est pas dérangé');
await b.close(); serveur.kill();
console.log(rates ? `${rates} échec(s)` : 'Tout est bon.');
process.exit(rates ? 1 : 0);
