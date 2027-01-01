/**
 * Test du scanner : vraie lecture d'un code-barres par une caméra simulée, saisie manuelle, choix d'article, mémoire du foyer.
 * Les fiches Open Food Facts sont simulées pour que le test ne dépende pas du réseau.
 * Lancer d'abord « npm run dev », puis : node tests/scan-e2e.mjs [url] [dossier de captures]   (Playwright, ffmpeg et Pillow requis)
 */
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const URL = process.argv[2] || 'http://localhost:8787/', CAP = process.argv[3];
const video = join(tmpdir(), 'poids-chiche-ean.y4m');
const CAMERA = execFileSync('python3', [new globalThis.URL('../scripts/code-barres-test.py', import.meta.url).pathname, '376000000001', video]).toString().trim();
const FICHES = {
  [CAMERA]: { trouve: true, nom: 'Steak haché pur bœuf 15% MG', generique: '', marque: 'Marque test', quantite: '2 x 125 g', kcal100: 215, prot100: 18, nutriscore: 'd', categories: 'ground beef' },
  '3560070000007': { trouve: true, nom: 'Skyr nature', generique: '', marque: 'Marque test', quantite: '1 kg', kcal100: 60, prot100: 11, nutriscore: 'a', categories: 'skyrs' },
  '3560070000014': { trouve: false },
};
const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${video}`] });
const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1, locale: 'fr-FR', permissions: ['camera'], serviceWorkers: 'block' }); // sinon les réponses simulées ne s'appliquent pas
const p = await c.newPage();
const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
await p.route('**/api/produit/*', (r) => { const code = r.request().url().split('/').pop(); r.fulfill({ json: FICHES[code] ?? { ean: code, trouve: false } }); });
const cap = async (n) => { if (CAP) await p.screenshot({ path: `${CAP}/${n}.png` }); };
const code = 'scan-' + Math.random().toString(36).slice(2, 10);
await p.goto(URL);
await p.fill('#cCode', code); await p.fill('#cCode2', code); await p.click('#fCreer button[type=submit]');
await p.waitForSelector('#appli:not([hidden])');
await p.click('.onglets [data-vue=Courses]');
await p.click('#btnScan');

// 1. La caméra lit le code-barres : steak haché à 15 % → coché et alerte calories.
await p.waitForSelector('#scanRes .coche', { timeout: 20000 });
assert.match(await p.textContent('#scanRes'), /Bœuf haché 5 %/);
assert.match(await p.textContent('#scanRes .verdict.ko'), /215 kcal/);
await cap('scan-1-alerte');
await p.click('[data-scan=suivant]');

// 2. Saisie manuelle : skyr → coché, dans le plan, reprise automatique.
await p.fill('#scanCode', '3560070000007'); await p.click('#fScanCode button');
await p.waitForSelector('#scanRes .verdict.ok');
assert.match(await p.textContent('#scanRes .coche'), /Skyr nature/);
await cap('scan-2-ok');
await p.waitForFunction(() => document.getElementById('scanRes').textContent === '', null, { timeout: 5000 });
assert.match(await p.textContent('#scanProgres'), /^2 sur \d+ articles/);

// 3. Produit inconnu : on choisit l'article, l'appli s'en souvient.
await p.fill('#scanCode', '3560070000014'); await p.click('#fScanCode button');
await p.waitForSelector('[data-scan-select]');
await cap('scan-3-choix');
await p.selectOption('[data-scan-select]', 'Feta');
await p.waitForSelector('#scanRes .coche');
await p.click('[data-scan=suivant]');
await p.fill('#scanCode', '3560070000014'); await p.click('#fScanCode button');
await p.waitForSelector('#scanRes .coche.deja');
assert.match(await p.textContent('#scanRes .coche'), /Feta/);

// 4. « Ce n'est pas ça » décoche et propose un choix.
await p.click('#scanFermer');
await p.waitForFunction(() => !JSON.parse(localStorage.getItem('mm-file') || '[]').length);
const coches = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('mm-etat')).coches).length);
assert.equal(coches, 3);
const produits = await p.evaluate(() => JSON.parse(localStorage.getItem('mm-etat')).produits);
assert.equal(produits['3560070000014'].item, 'Feta');
await cap('scan-4-liste');
assert.deepEqual(erreurs, []);
console.log('Scanner : tout est bon ✔');
await b.close();
