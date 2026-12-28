/** Deux vrais navigateurs, un vrai serveur de convoi, de faux services : tout le parcours. */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { brancher, compteur } from './faux.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const PORT = 8799, BASE = process.env.BASE ?? `http://localhost:${PORT}`, CAP = 'tests/e2e/captures'; mkdirSync(CAP, { recursive: true });
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = 0; const erreurs = [];
const verifie = (v, q) => { if (!v) throw new Error(`✗ ${q}`); ok++; console.log(`  ✓ ${q}`); };
const srv = process.env.BASE ? null : spawn(process.execPath, ['dist/server/node.js'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'inherit' });
for (let i = 0; i < 50; i++) { try { if ((await fetch(`${BASE}/healthz`)).ok) break; } catch { await dormir(100); } }
const nav = await chromium.launch();
let enPanne = false;
async function telephone(nom, o = {}) {
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'fr-FR', timezoneId: 'Europe/Paris', geolocation: { latitude: 48.8566, longitude: 2.3522, accuracy: 10 }, permissions: ['geolocation'], serviceWorkers: 'block', ...o });
  ctx.setDefaultTimeout(9000); await brancher(ctx, { panneRoute: () => enPanne });
  await ctx.addInitScript(() => { window.dits = []; if (window.speechSynthesis) window.speechSynthesis.speak = (u) => window.dits.push(u.text); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => erreurs.push(`${nom}: ${e.message}`)); p.on('console', (m) => { if (m.type() === 'error' && !/503/.test(m.text())) erreurs.push(`${nom}: ${m.text()}`); });
  return p;
}
const photo = (p, n) => p.screenshot({ path: `${CAP}/${n}.png` });
const vers = async (p, q) => { await p.click('#ou'); await p.fill('#recherche', q); await p.click(`.fenetre .lieux button:has-text("${q}")`); await p.waitForSelector('.choix'); };
/** Rien ne doit dépasser de l'écran sur le côté. */
const deborde = (p) => p.evaluate(() => [...document.querySelectorAll('#app *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest('svg'); }).map((e) => e.className || e.tagName).slice(0, 5));
async function convoi() {
  const a = await telephone('Alex');
  await a.goto(BASE); await a.waitForSelector('#ou'); await dormir(900); await photo(a, '01-accueil');
  await a.click('#ou'); await a.fill('#recherche', 'Lyon'); await a.waitForSelector('.fenetre .lieux button'); await photo(a, '02-recherche'); await a.click('.fenetre .lieux button:has-text("Rhône")');
  await a.waitForSelector('.choix'); await a.waitForFunction(() => document.querySelectorAll('.choix').length === 2);
  verifie(true, 'deux itinéraires : le plus rapide et sans péage'); await dormir(900); await photo(a, '03-apercu');
  await a.click('#trouver-plein'); await a.waitForSelector('.fenetre .puces'); await photo(a, '04-voiture'); await a.click('.puces button:has-text("SP95-E10")'); await a.click('.fenetre .principal');
  await a.waitForSelector('.stations .top', { timeout: 20000 });
  const st = await a.locator('.essence').innerText(); verifie(/moins que/.test(st) && !/Trop Loin/i.test(st), 'une meilleure station avec l’économie, sans celles hors de la route'); await a.locator('.stations').scrollIntoViewIfNeeded(); await photo(a, '05-plein');
  const deja = compteur.demandes.length; await a.click('.stations .top button'); await a.waitForSelector('.etape'); await a.waitForSelector('.choix'); verifie(compteur.demandes.slice(deja).some((d) => d.locations.length === 3), 'l’arrêt est ajouté à l’itinéraire');

  // Convoi
  await a.click('.rond[aria-label=Convoi]'); await a.click('#creer-convoi'); await a.fill('#prenom', 'Alex'); await a.click('#valider-nom');
  const code = (await a.textContent('#code-convoi')).trim(); await a.waitForSelector('.membres li'); await photo(a, '06-convoi-seul');
  const b = await telephone('Samia', { geolocation: { latitude: 48.70, longitude: 2.50, accuracy: 10 }, colorScheme: 'dark' });
  await b.goto(`${BASE}/#c=${code}`); await b.fill('#prenom', 'Samia'); await photo(b, '07-prenom-nuit'); await b.click('#valider-nom');
  await b.waitForFunction(() => document.querySelectorAll('.membres li').length === 2); await a.waitForFunction(() => document.querySelectorAll('.membres li').length === 2);
  verifie(true, 'Samia rejoint par le lien'); await b.waitForSelector('.proposition'); verifie((await b.innerText('.proposition')).includes('Lyon'), 'Samia voit la destination du convoi'); await photo(b, '08-convoi-nuit');
  await b.click('.proposition button'); await b.waitForSelector('.choix'); await b.waitForSelector('.copain'); verifie(await b.locator('.copain').count() === 1, 'Alex apparaît sur la carte de Samia');
  await a.click('.phrases button:has-text("pause")'); await b.waitForSelector('.bulle:has-text("On fait une pause")'); await b.click('.bulle button:has-text("Ça marche")'); await a.waitForSelector('.bulle:has-text("Ça marche")'); verifie(true, 'proposition de pause et réponse');

  // Guidage simulé
  await dormir(1500); await a.click('#simuler'); await a.waitForSelector('.panneau:not([hidden])'); await dormir(2500); await photo(a, '09-guidage');
  verifie((await a.evaluate(() => window.dits)).some((t) => t.includes('Conduisez vers le sud')), 'la voix donne le départ');
  const reste1 = await a.innerText('.bilan'); await a.click('#vitesse-sim'); verifie((await a.innerText('#vitesse-sim')).includes('×20'), 'la simulation accélère'); await dormir(9000);
  verifie(reste1 !== await a.innerText('.bilan'), 'le trajet avance'); verifie(await a.locator('.cartouche').count() > 0, 'les cartouches de route s’affichent'); await photo(a, '10-guidage-route'); verifie(!(await deborde(a)).length, `rien ne dépasse (${await deborde(a)})`);
  await b.click('#simuler'); await b.waitForSelector('.panneau:not([hidden])');
  await a.click('.rond[aria-label=Signaler]'); await photo(a, '11-signaler'); await a.click('.signaler button:has-text("Danger")'); await b.waitForSelector('.bulle:has-text("Danger signalé par Alex")'); verifie(await b.locator('.signal').count() === 1, 'le danger signalé arrive chez Samia'); await dormir(800); await photo(b, '12-guidage-nuit');
  verifie((await b.evaluate(() => window.dits)).some((t) => t.includes('Danger signalé')), 'et il est dit à voix haute');
  await a.click('.rond[aria-label=Convoi]'); await dormir(800); verifie(/devant|derrière|à \d/.test(await a.innerText('.membres')), 'on sait qui est devant'); await photo(a, '13-membres'); await a.click('.fenetre header button');
  await a.click('#station'); await a.waitForSelector('.fenetre .essence'); await a.click('#trouver-plein'); await a.waitForSelector('.stations .top, .essence .note:not(.attente)', { timeout: 20000 }); verifie(true, 'recherche de station en roulant'); await a.click('.fenetre header button');

  // Coupure de réseau, puis retour
  await b.context().setOffline(true); await b.evaluate(() => 0); await dormir(300);
  await b.reload().catch(() => 0); await b.context().setOffline(false); await b.goto(BASE); await b.waitForSelector('#convoi:has-text("Convoi (2)")'); verifie(true, 'Samia retrouve son convoi après une coupure');
  await b.click('#convoi'); await b.click('#quitter-convoi'); await a.waitForFunction(() => !document.querySelector('.copain')); verifie(true, 'quitter efface la position chez les autres');
  await a.click('#arreter'); await a.waitForSelector('.choix'); verifie(true, 'arrêter ramène à l’aperçu');

}
async function seul() {
  // Vrai GPS : déviation puis arrivée
  const c = await telephone('Chris', { viewport: { width: 320, height: 568 } }); await c.goto(BASE); await vers(c, 'Melun'); await dormir(1500); await photo(c, '14-petit-ecran'); verifie(!(await deborde(c)).length, `petit écran : rien ne dépasse (${await deborde(c)})`);
  await c.click('#demarrer'); await c.waitForSelector('.panneau:not([hidden])'); await photo(c, '15-guidage-petit'); const pres = () => compteur.demandes.filter((d) => Math.abs(d.locations[0].lon - 2.3) < 1e-6).length;
  for (let i = 0; i < 8; i++) { await c.context().setGeolocation({ latitude: 48.85 - i * 0.0004, longitude: 2.30, accuracy: 8 }); await dormir(1000); }
  verifie(pres() > 0, 'hors itinéraire : la route est recalculée');
  await c.context().setGeolocation({ latitude: 48.5406, longitude: 2.6608, accuracy: 8 }); await c.waitForSelector('#fini'); verifie(true, 'arrivée détectée'); await photo(c, '16-arrivee'); await c.click('#fini'); await c.waitForSelector('#ou');
  enPanne = true; await c.click('.lieux button'); await c.waitForSelector('.avis'); verifie((await c.innerText('.avis')).includes('panne'), 'panne du service : message clair'); enPanne = false; await c.click('button:has-text("Réessayer")'); await c.waitForSelector('.choix'); verifie(true, 'et on peut réessayer');

}
async function sansGps() {
  // Sans GPS, faux code, grand écran
  const d = await telephone('Dom', { permissions: [], geolocation: undefined, viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false }); await d.goto(BASE);
  await d.click('#convoi'); await d.fill('#code', 'ABCD-2345'); await d.click('.rejoindre button'); await d.fill('#prenom', 'Dom'); await d.click('#valider-nom'); await d.waitForSelector('.avis:has-text("Aucun convoi")'); verifie(true, 'code inconnu refusé'); await d.click('.fenetre header button');
  await d.click('#ou'); await d.fill('#recherche', 'Lyon'); await d.click('.fenetre .lieux button:has-text("Rhône")'); await d.click('#depart'); await d.fill('#recherche', 'Melun'); await d.click('.fenetre .lieux button:has-text("Melun")'); await d.waitForSelector('.choix'); verifie(!await d.locator('#demarrer').count(), 'sans GPS : trajet préparé et simulable'); await dormir(1200); await photo(d, '17-ordinateur');
}
try {
  // Les trois parcours sont indépendants : ils se jouent en même temps.
  await Promise.all([convoi(), seul(), sansGps()]);
  verifie(!erreurs.length, `aucune erreur dans les pages ${erreurs.join(' | ')}`);
  console.log(`\n${ok} vérifications réussies.`);
} catch (e) { console.error(e.message, erreurs); for (const [i, x] of nav.contexts().entries()) await x.pages()[0]?.screenshot({ path: `${CAP}/echec-${i}.png` }).catch(() => 0); process.exitCode = 1; } finally { await nav.close(); srv?.kill(); }
