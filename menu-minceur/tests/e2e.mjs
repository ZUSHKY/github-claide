/**
 * Test de bout en bout : deux « téléphones » sur le même foyer.
 * Lancer d'abord « npm run dev » (port 8787), puis : node tests/e2e.mjs [url] [dossier de captures]
 */
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const URL = process.argv[2] || 'http://localhost:8787/', CAP = process.argv[3];
const code = 'test-' + Math.random().toString(36).slice(2, 10);
const b = await chromium.launch();
const tel = () => b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1, locale: 'fr-FR' });
const c1 = await tel(), c2 = await tel();
const p1 = await c1.newPage(), p2 = await c2.newPage();
const erreurs = [];
for (const p of [p1, p2]) p.on('pageerror', (e) => erreurs.push(e.message));
const cap = async (p, n) => { if (CAP) await p.screenshot({ path: `${CAP}/${n}.png`, fullPage: false }); };

// Téléphone 1 : création
await p1.goto(URL);
await p1.fill('#cNomA', 'Alex'); await p1.fill('#cNomB', 'Sam');
await p1.fill('#cCode', code); await p1.fill('#cCode2', code);
await p1.click('#fCreer button[type=submit]');
await p1.waitForSelector('#appli:not([hidden])');
assert.match(await p1.textContent('#vAujourdhui'), /Collation de 10 h pour Sam/);
await cap(p1, '1-aujourdhui');

// Code déjà pris
const c3 = await tel(), p3 = await c3.newPage();
await p3.goto(URL); await p3.fill('#cCode', code); await p3.fill('#cCode2', code);
await p3.click('#fCreer button[type=submit]');
await p3.waitForFunction(() => document.getElementById('eCreer').textContent.includes('déjà utilisé'));
// Mauvais code pour rejoindre
await p3.click('#ongRejoindre'); await p3.fill('#rCode', 'mauvais-code-123'); await p3.click('#fRejoindre button[type=submit]');
await p3.waitForFunction(() => document.getElementById('eRejoindre').textContent.includes('Code inconnu'));

// Téléphone 2 : rejoindre
await p2.goto(URL);
await p2.click('#ongRejoindre'); await p2.fill('#rCode', code); await p2.click('#fRejoindre button[type=submit]');
await p2.waitForSelector('#appli:not([hidden])');

// Recette
await p1.click('.onglets [data-vue=Semaine]');
await p1.click('[data-sem=A]');
await p1.click('#vSemaine button[data-r="A-0"]');
assert.match(await p1.textContent('#dRecette'), /Patate douce farcie chili-cheddar/);
assert.match(await p1.textContent('#dRecette thead'), /Alex.*Sam/);
await cap(p1, '2-recette');
await p1.click('#dRecette [data-fermer]');
await cap(p1, '3-semaine');

// Courses partagées
await p1.click('.onglets [data-vue=Courses]');
const premier = p1.locator('#vCourses input[data-coche]').first();
const id = await premier.getAttribute('data-coche');
await premier.check();
await p1.waitForFunction(() => !JSON.parse(localStorage.getItem('mm-file') || '[]').length);
await p2.click('.onglets [data-vue=Courses]');
await p2.evaluate(() => dispatchEvent(new Event('visibilitychange')));
await p2.reload(); await p2.click('.onglets [data-vue=Courses]');
await p2.waitForFunction((i) => document.querySelector(`[data-coche="${i}"]`)?.checked, id);
await cap(p2, '4-courses');

// Pesées des deux côtés
await p1.click('.onglets [data-vue=Suivi]');
const peser = async (p, qui, date, kg) => {
  await p.click(`[data-qui=${qui}]`); await p.fill('#pDate', date); await p.fill('#pKg', kg); await p.click('#pOk');
  await p.waitForFunction(() => !JSON.parse(localStorage.getItem('mm-file') || '[]').length);
};
await peser(p1, 'a', '2026-12-07', '92,2'); await peser(p1, 'a', '2026-12-14', '91,1'); await peser(p1, 'a', '2026-12-21', '90,6'); await peser(p1, 'a', '2026-12-28', '89,8');
await p2.click('.onglets [data-vue=Suivi]');
await peser(p2, 'b', '2026-12-07', '72,4'); await peser(p2, 'b', '2026-12-14', '71,9'); await peser(p2, 'b', '2026-12-28', '71,1');
await p1.reload(); await p1.waitForFunction(() => document.querySelectorAll('#sListe .lp').length === 7);
assert.equal(await p1.locator('#sGraphe polyline[stroke-width="3"]').count(), 2);
assert.match(await p1.textContent('#sProfils'), /89,8 kg/);
assert.match(await p1.textContent('#sProfils'), /−2,4 kg/);
// Réglages : objectif
await p1.click('#btnReglages'); await p1.fill('#gaObj', '85'); await p1.fill('#gbObj', '65'); await p1.click('#fReglages button[type=submit]');
await p1.waitForFunction(() => !JSON.parse(localStorage.getItem('mm-file') || '[]').length);
await p1.click('[data-mode=pct]');
await cap(p1, '5-suivi-pct');
await p1.click('[data-mode=kg]');
await cap(p1, '6-suivi-kg');
// Modifier puis supprimer
await p1.locator('[data-modif]').first().click();
await p1.fill('#pKg', '89,5'); await p1.click('#pOk');
await p1.waitForFunction(() => !JSON.parse(localStorage.getItem('mm-file') || '[]').length);
assert.match(await p1.textContent('#sListe'), /89,5 kg/);
p1.once('dialog', (d) => d.accept());
await p1.locator('[data-suppr]').first().click();
await p1.waitForFunction(() => document.querySelectorAll('#sListe .lp').length === 6);
// Hors ligne : la pesée part au retour du réseau
await c2.setOffline(true);
await p2.reload().catch(() => {});
await p2.click('.onglets [data-vue=Suivi]').catch(() => {});
await peser(p2, 'b', '2027-01-01', '70,8').catch(() => {});
await c2.setOffline(false);
await p2.evaluate(() => dispatchEvent(new Event('online')));
await p2.waitForFunction(() => !JSON.parse(localStorage.getItem('mm-file') || '[]').length, null, { timeout: 15000 });
await p1.reload(); await p1.waitForFunction(() => document.querySelectorAll('#sListe .lp').length === 7);
assert.deepEqual(erreurs, []);
console.log('Tout est bon ✔');
await b.close();
