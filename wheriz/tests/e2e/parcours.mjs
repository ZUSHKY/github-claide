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
  const { neuf, ...reste } = o; void neuf;
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'fr-FR', timezoneId: 'Europe/Paris', geolocation: { latitude: 48.8566, longitude: 2.3522, accuracy: 10 }, permissions: ['geolocation'], serviceWorkers: 'block', ...reste });
  ctx.setDefaultTimeout(9000); await brancher(ctx, { panneRoute: () => enPanne && nom === 'Chris' });
  if (!o.neuf) await ctx.addInitScript(() => { try { localStorage.setItem('wheriz:accueilli', 'true'); } catch { /* page d’erreur du navigateur */ } });
  await ctx.addInitScript(() => { window.dits = []; if (window.speechSynthesis) window.speechSynthesis.speak = (u) => window.dits.push(u.text); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => erreurs.push(`${nom}: ${e.message}`)); p.on('console', (m) => { if (m.type() === 'error' && !/503/.test(m.text())) erreurs.push(`${nom}: ${m.text()}`); });
  return p;
}
/** « Simuler » et le trajet en groupe sont rangés dans « Détails et options ». */
const plus = async (p) => { await p.waitForSelector('#plus'); if (await p.getAttribute('#plus', 'aria-expanded') === 'false') await p.click('#plus'); };
const simuler = async (p) => { await plus(p); await p.click('#simuler'); };
const photo = (p, n) => p.screenshot({ path: `${CAP}/${n}.png` });
const vers = async (p, q) => { await p.click('#ou'); await p.fill('#recherche', q); await p.click(`.fenetre .lieux button:has-text("${q}")`); await p.waitForSelector('.choix'); };
/** Rien ne doit dépasser de l'écran sur le côté. */
const deborde = (p) => p.evaluate(() => [...document.querySelectorAll('#app *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest('svg') && !e.closest('.reperes'); }).map((e) => e.className || e.tagName).slice(0, 5));
async function convoi() {
  const a = await telephone('Alex', { neuf: true });
  await a.goto(BASE); await a.waitForSelector('#cest-parti'); await dormir(600); await photo(a, '00-bienvenue'); await a.click('#cest-parti'); await dormir(900); await photo(a, '01-accueil');
  await a.click('#ou'); await a.fill('#recherche', 'Lyon'); await a.waitForSelector('.fenetre .lieux button'); await photo(a, '02-recherche'); await a.click('.fenetre .lieux button:has-text("Rhône")');
  await a.waitForSelector('.choix'); await a.waitForFunction(() => document.querySelectorAll('.choix').length === 2);
  await dormir(900); verifie(/≈ \d+ €/.test(await a.innerText('.choix')) && /Gratuit/.test(await a.innerText('.choix-liste')) && /de moins/.test(await a.innerText('.compare')), 'deux itinéraires avec le prix du péage, et leur comparaison'); await dormir(900); await photo(a, '03-apercu');
  await a.click('#trouver-plein'); await a.waitForSelector('.fenetre .puces'); await photo(a, '04-voiture'); await a.click('.puces button:has-text("SP95-E10")'); await a.click('.fenetre .principal');
  await a.waitForSelector('.stations .top', { timeout: 20000 });
  const st = await a.locator('.essence').innerText(); verifie(/économisés/.test(st) && !/Trop Loin/i.test(st), 'une meilleure station avec l’économie, sans celles hors de la route'); await a.locator('.stations').scrollIntoViewIfNeeded(); await dormir(400); await photo(a, '05-plein');
  const deja = compteur.demandes.length; verifie(!await a.locator('#demarrer').count(), 'les stations prennent toute la place'); const premiere = await a.innerText('.fiche b'); await a.click('.autres button'); verifie(premiere !== await a.innerText('.fiche b'), 'toucher une autre station la met en avant'); await a.click('[aria-label="Revenir au trajet"]'); await a.waitForSelector('#demarrer'); verifie(true, 'on revient au trajet'); await a.click('#trouver-plein'); await a.waitForSelector('.stations .top button', { timeout: 20000 }); await a.click('.stations .top button'); await a.waitForSelector('.etape'); await a.waitForSelector('.choix'); verifie(compteur.demandes.slice(deja).some((d) => d.locations.length === 3), 'l’arrêt est ajouté à l’itinéraire');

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
  await dormir(1500); await simuler(a); await a.waitForSelector('.panneau:not([hidden])'); await dormir(2500); await photo(a, '09-guidage');
  verifie((await a.evaluate(() => window.dits)).some((t) => t.includes('Conduisez vers le sud')), 'la voix donne le départ');
  const reste1 = await a.innerText('.bilan'); await a.click('#options'); await a.waitForSelector('#vitesse-sim'); await photo(a, '09b-options'); await a.click('#vitesse-sim'); verifie((await a.innerText('#vitesse-sim')).includes('×20'), 'la simulation accélère'); await dormir(9000);
  await a.click('#options'); verifie(reste1 !== await a.innerText('.bilan'), 'le trajet avance'); verifie(await a.locator('.moi.relief img[src*=arriere]').evaluate((i) => i.naturalWidth) > 0, 'en conduite, la voiture est vue de derrière'); verifie(await a.locator('.cartouche').count() > 0, 'les cartouches de route s’affichent'); await photo(a, '10-guidage-route'); verifie(!await a.evaluate(() => localStorage.getItem('wheriz:economies')), 'une simulation ne remplit pas la tirelire'); verifie(/^\d+$/.test(await a.innerText('.limite')), 'la limitation de vitesse s’affiche'); verifie(!(await deborde(a)).length, `rien ne dépasse (${await deborde(a)})`);
  await simuler(b); await b.waitForSelector('.panneau:not([hidden])');
  await a.click('.rond[aria-label=Signaler]'); await photo(a, '11-signaler'); await a.click('.signaler-grille button:has-text("Danger")'); await b.waitForSelector('.bulle:has-text("Danger signalé par Alex")'); verifie(await b.locator('.signal').count() === 1, 'le danger signalé arrive chez Samia'); await dormir(800); await photo(b, '12-guidage-nuit');
  verifie((await b.evaluate(() => window.dits)).some((t) => t.includes('Danger signalé')), 'et il est dit à voix haute');
  await a.click('.rond[aria-label=Convoi]'); await dormir(800); verifie(/devant|derrière|à \d/.test(await a.innerText('.membres')), 'on sait qui est devant'); await photo(a, '13-membres'); await a.click('.fenetre header button');
  await a.click('#options'); await a.click('#station'); await a.waitForSelector('.fenetre .essence'); await a.waitForSelector('.stations .top, .essence .note:not(.attente)', { timeout: 20000 }); verifie(true, 'recherche de station en roulant'); await a.click('.fenetre header button');

  // Coupure de réseau, puis retour
  await b.context().setOffline(true); await b.evaluate(() => 0); await dormir(300);
  await b.reload().catch(() => 0); await b.context().setOffline(false); await b.goto(BASE); await b.waitForSelector('#convoi:has-text("Convoi (2)")'); verifie(true, 'Samia retrouve son convoi après une coupure');
  await b.click('#convoi'); await b.click('#quitter-convoi'); await a.waitForFunction(() => !document.querySelector('.copain')); verifie(true, 'quitter efface la position chez les autres');
  await a.click('#arreter'); await a.waitForSelector('.choix'); verifie(await a.locator('.moi:not(.relief) img[src*=voiture]').count() === 1, 'arrêter ramène à l’aperçu, voiture vue du dessus');

}
async function seul() {
  // Vrai GPS : déviation puis arrivée
  const c = await telephone('Chris', { viewport: { width: 320, height: 568 } }); await c.goto(BASE); await vers(c, 'Melun'); await dormir(1500); await photo(c, '14-petit-ecran'); await c.click('#plus'); await dormir(300); await photo(c, '14b-details'); await c.click('#plus'); verifie(!(await deborde(c)).length, `petit écran : rien ne dépasse (${await deborde(c)})`);
  await c.click('#demarrer'); await c.waitForSelector('.panneau:not([hidden])'); await photo(c, '15-guidage-petit'); const pres = () => compteur.demandes.filter((d) => Math.abs(d.locations[0].lon - 2.3) < 1e-6).length;
  for (let i = 0; i < 8; i++) { await c.context().setGeolocation({ latitude: 48.85 - i * 0.0004, longitude: 2.30, accuracy: 8 }); await dormir(1000); }
  verifie(pres() > 0, 'hors itinéraire : la route est recalculée');
  await c.context().setGeolocation({ latitude: 48.5406, longitude: 2.6608, accuracy: 8 }); await c.waitForSelector('#fini'); verifie(true, 'arrivée détectée'); await photo(c, '16-arrivee'); verifie(!await c.locator('#frais').count(), 'arrivée seul : pas de frais');
  await c.click('#souvenir'); await c.waitForSelector('#partager-souvenir:not([disabled])'); await dormir(400); await photo(c, '21-souvenir'); verifie(!(await deborde(c)).length, 'carte souvenir à 320 px : rien ne dépasse'); verifie(await c.inputValue('#titre-souvenir') === 'Melun', 'la carte propose la ville, pas l’adresse');
  await c.setInputFiles('#photo-choisie', { name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from(await c.evaluate(() => { const t = document.createElement('canvas'); t.width = 1600; t.height = 900; const x = t.getContext('2d'); x.fillStyle = '#0000ff'; x.fillRect(0, 0, 1600, 900); return t.toDataURL().split(',')[1]; }), 'base64') });
  await c.waitForFunction(() => { const x = document.querySelector('.apercu-souvenir').getContext('2d').getImageData(100, 1300, 1, 1).data; return x[2] > 150 && x[0] < 60; }); verifie(true, 'la photo choisie remplit le cadre');
  await dormir(300); await c.waitForSelector('#partager-souvenir:not([disabled])'); const [tel] = await Promise.all([c.waitForEvent('download'), c.click('#partager-souvenir')]); verifie(tel.suggestedFilename() === 'wheriz-souvenir.jpg', 'l’image s’enregistre');
  await c.evaluate(() => { window.envois = []; navigator.canShare = () => true; navigator.share = async (x) => { window.envois.push({ f: x.files?.[0]?.type, t: x.text ?? null }); }; navigator.clipboard.writeText = async (t) => { window.copie = t; }; }); await c.click('.puces button:has-text("Haut")'); await c.waitForSelector('#message-souvenir:not([disabled])'); await photo(c, '22-souvenir-partage');
  await c.click('#partager-souvenir'); await c.click('#message-souvenir'); const [env, cop] = await c.evaluate(() => [window.envois, window.copie]);
  verifie(env[0].f === 'image/jpeg' && env[0].t === null && cop === `${BASE}/`, 'story : image seule, lien copié'); verifie(env[1].f === 'image/jpeg' && env[1].t.includes(BASE), 'message : image et lien ensemble'); verifie(!(await deborde(c)).length, 'boutons de partage à 320 px : rien ne dépasse'); await c.setInputFiles('#photo-choisie', { name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('rien') }); await c.waitForSelector('.avis:has-text("ne s’ouvre pas")'); verifie(true, 'photo illisible : message clair'); await c.click('.fenetre header button');
  await c.click('#fini'); await c.waitForSelector('#ou');
  enPanne = true; await c.click('.reperes button:has-text("Melun")'); await c.waitForSelector('.avis'); await dormir(400); await photo(c, '36-panne'); verifie((await c.innerText('.avis')).includes('panne'), 'panne du service : message clair'); enPanne = false; await c.click('button:has-text("Réessayer")'); await c.waitForSelector('.choix'); verifie(true, 'et on peut réessayer');

}
async function sansGps() {
  // Lien de partage, thème, repères, plein autour de moi
  const e = await telephone('Eva', { viewport: { width: 320, height: 568 } }); await e.goto(BASE);
  await e.click('.reperes button:has-text("Maison")'); await e.fill('#recherche', 'Melun'); await e.click('.fenetre .lieux button:has-text("Melun")'); await e.click('.reperes button:has-text("Maison")'); await e.waitForSelector('.choix'); verifie((await e.innerText('.vers h2')).includes('Melun'), 'le raccourci Maison lance le trajet');
  await e.evaluate(() => { navigator.share = async (x) => { window.partage = x; }; }); await e.click('#partager'); await e.click('#envoyer-trajet'); const lien = await e.evaluate(() => window.partage); verifie(/min.*km/.test(lien.text) && !/48[.,]85/.test(lien.text), `le partage donne durée et distance (${lien.text})`);
  const g = await telephone('Gus', { geolocation: { latitude: 48.7, longitude: 2.5, accuracy: 10 } }); await g.goto(lien.url); await g.waitForSelector('.choix'); verifie((await g.innerText('.vers')).includes('Melun') && (await g.innerText('#depart')).includes('ma position'), 'le lien ouvre le même trajet, sans révéler le départ');
  await e.click('.vers .rond'); await e.click('#profil'); await dormir(400); await photo(e, '18-profil'); await e.click('.puces button:has-text("Nuit")'); verifie(await e.evaluate(() => document.documentElement.dataset.theme) === 'nuit', 'le mode nuit se choisit à la main'); await photo(e, '19-profil-nuit'); verifie(!(await deborde(e)).length, `profil à 320 px : rien ne dépasse (${await deborde(e)})`); await e.click('.fenetre header button');
  await e.click('#ou'); await dormir(300); await photo(e, '50-recherche-vide'); await e.click('.fenetre .reperes button:has-text("Parking")'); await e.waitForSelector('.fenetre h3:has-text("Parkings près de toi")'); const pk = await e.locator('.fenetre .lieux b').allInnerTexts(); verifie(pk.join() === 'Parking Rivoli,Parking', `parkings du plus proche au plus loin : ${pk}`); await dormir(200); await photo(e, '51-parkings'); verifie(!(await deborde(e)).length, 'recherche à 320 px : rien ne dépasse'); await e.click('.fenetre header button');
  await e.click('#plein'); await e.click('#trouver-plein'); await e.click('.fenetre .principal'); await e.waitForSelector('.stations .top'); verifie((await e.innerText('.stations')).includes('Paris') && !(await e.innerText('.stations')).includes('Auxerre'), 'plein pas cher autour de moi'); await dormir(300); await photo(e, '20-autour');
}
async function sansDestination() {
  const l = await telephone('Lou', { geolocation: { latitude: 48.8, longitude: 2.3, accuracy: 8 } }); await l.goto(BASE); await l.waitForSelector('#ou'); await dormir(1800);
  verifie(!await l.locator('.compteur').count(), 'à l’arrêt : pas de compteur sur l’accueil');
  for (let i = 1; i <= 9; i++) { await l.context().setGeolocation({ latitude: 48.8 + i * 0.00018, longitude: 2.3, accuracy: 8 }); await dormir(1000); }
  await l.waitForSelector('.limite:not([hidden])'); verifie(await l.innerText('.limite') === '30' && Number(await l.innerText('.vitesse b')) > 40, 'sans destination : vitesse et limitation affichées'); verifie(await l.locator('.compteur.trop').count() === 1 && (await l.evaluate(() => window.dits)).some((t) => t.includes('limite à 30')), 'excès signalé et dit à voix haute'); verifie(compteur.ici === 1, `une seule demande sur le même tronçon (${compteur.ici})`); await photo(l, '23-sans-destination');
  await dormir(1500); verifie(await l.locator('.limite:not([hidden])').count() === 1, 'à un feu rouge, le compteur reste');
  await vers(l, 'Lyon'); verifie(!await l.locator('.compteur').count(), 'choisir une destination rend la main à l’aperçu');
}
async function argent() {
  const m = await telephone('Max', { viewport: { width: 320, height: 640 } }); await m.addInitScript(() => localStorage.setItem('wheriz:voiture', '{"carburant":"gazole","conso":6.5,"litres":40,"autonomie":null,"detourMax":20}'));
  await m.goto(BASE); verifie(!await m.locator('#economies').count(), 'pas de compteur tant qu’il n’y a rien'); await m.click('#ou'); await m.fill('#recherche', 'Lyon'); await m.click('.fenetre .lieux button:has-text("Rhône")'); await m.waitForFunction(() => document.querySelectorAll('.choix').length === 2);
  verifie(!await m.locator('#frais').count(), 'trajet seul : aucun partage de frais'); await photo(m, '23b-seul'); await plus(m); verifie(!await m.locator('#frais').count(), 'même déplié, rien sur les frais sans groupe'); await m.click('#groupe'); await m.waitForSelector('#frais'); await dormir(200); await photo(m, '23c-groupe'); verifie(!(await deborde(m)).length, 'option de groupe à 320 px : rien ne dépasse'); await m.click('#frais'); await m.waitForFunction(() => document.querySelector('#frais-carburant').value); await m.fill('#frais-peage', '41,30'); await m.fill('#frais-carburant', '58,70'); await m.fill('#frais-autres', '10'); await m.click('[aria-label="Une personne de plus"]'); await m.click('[aria-label="Une personne de plus"]');
  verifie((await m.innerText('.part b')).replace(/\s/g, ' ') === '27,50 €', `110 € à 4 : 27,50 € chacun (${await m.innerText('.part b')})`); await m.click('.puces button:has-text("Aller-retour")'); verifie((await m.innerText('.part b')).startsWith('52,50'), 'aller-retour : le parking ne compte qu’une fois'); await dormir(300); await photo(m, '24-frais'); verifie(!(await deborde(m)).length, 'frais à 320 px : rien ne dépasse');
  await m.evaluate(() => { navigator.share = async (x) => { window.partage = x; }; }); await m.click('#envoyer-frais'); const t = await m.evaluate(() => window.partage.text); verifie(/Trajet vers Lyon, aller-retour/.test(t) && /52,50.€ chacun à 4/.test(t), `message : ${t}`); await m.click('.fenetre header button');
  await m.click('#trouver-plein'); await m.waitForSelector('.stations .top button:not([disabled])', { timeout: 20000 }); await m.click('.stations .top button'); await m.waitForSelector('.etape'); await m.waitForFunction(() => document.querySelectorAll('.choix').length === 2); const arret = compteur.demandes.filter((d) => d.locations.length === 3 && d.costing_options.auto.use_tolls === 0).at(-1).locations[1]; await m.click('.choix >> nth=1');
  await m.click('#demarrer'); await m.waitForSelector('.panneau:not([hidden])'); await dormir(600); await m.context().setGeolocation({ latitude: arret.lat, longitude: arret.lon, accuracy: 8 }); await m.click('.bulle button:has-text("fait le plein")'); await m.fill('#litres', '30'); await photo(m, '25-plein'); const plein = await m.innerText('.part b'); await m.click('#ajouter-economie'); await m.waitForSelector('.bulle:has-text("tirelire")'); verifie(Number(plein.replace(',', '.').replace(/[^\d.]/g, '')) > 1, `plein confirmé : ${plein}`);
  await m.context().setGeolocation({ latitude: 45.764, longitude: 4.8357, accuracy: 8 }); await m.waitForSelector('#fini'); verifie(/€\s*économisés/.test(await m.innerText('.bilan-trajet')), 'péage évité annoncé à l’arrivée'); verifie(await m.locator('#frais').count() === 1, 'arrivée en groupe : frais proposés'); await dormir(2200); await photo(m, '26-arrivee-economies'); verifie(await m.locator('#fini').evaluate((b) => { const f = b.closest('.feuille'); f.scrollTo(0, 9999); return b.getBoundingClientRect().bottom <= innerHeight; }), 'arrivée : tous les boutons sont atteignables'); verifie(!(await deborde(m)).length, 'arrivée à 320 px : rien ne dépasse');
  await m.click('#fini'); await m.waitForSelector('#economies'); await dormir(500); await photo(m, '27-accueil-economies'); verifie(!(await deborde(m)).length, 'accueil avec compteur : rien ne dépasse'); await m.click('#economies'); verifie(await m.locator('.fenetre .membres li').count() === 2, 'deux économies dans la tirelire'); await dormir(400); await photo(m, '28-economies'); verifie(await m.locator('.tirelire .mascotte[data-humeur=tirelire]').evaluate((i) => i.naturalWidth) > 0, 'la mascotte à la tirelire s’affiche'); await m.click('[aria-label="Retirer cette économie"] >> nth=0'); verifie(await m.locator('.fenetre .membres li').count() === 1, 'une économie se retire');
}
async function suivi() {
  const n = await telephone('Nour'); await n.goto(BASE); await vers(n, 'Lyon'); await n.evaluate(() => { navigator.share = async (x) => { window.partage = x; }; });
  await n.click('#partager'); await dormir(300); await photo(n, '30-partager'); await n.click('#suis-moi'); await n.fill('#prenom', 'Nour'); await n.click('#valider-nom'); await n.click('#envoyer-suivi'); const lien = (await n.evaluate(() => window.partage)).url; verifie(/#s=[A-Z2-9]{12}$/.test(lien), 'lien de suivi prêt avant le départ'); await n.click('.fenetre header button');
  const v = await telephone('Papi', { neuf: true, permissions: [], geolocation: undefined }); await v.goto(lien); await v.waitForSelector('.vide:has-text("pas encore en route")'); verifie(!await v.locator('dialog, #ou').count(), 'le proche ne voit ni bienvenue ni menus'); await dormir(700); await photo(v, '31-avant');
  await simuler(n); await v.waitForSelector('.enseigne-suivi:has-text("Nour arrive à Lyon")'); await v.waitForSelector('.copain'); verifie(true, 'le proche voit la voiture et la destination'); await n.waitForSelector('.direct:has-text("En direct pour 1 proche")'); verifie(true, 'le conducteur sait qu’on le suit'); await dormir(900); await photo(v, '32-suivi'); await photo(n, '33-conducteur');
  const r1 = await v.innerText('.bilan'); await n.click('#options'); await n.click('#vitesse-sim'); await n.click('#vitesse-sim'); await dormir(5000); verifie(r1 !== await v.innerText('.bilan'), 'la distance restante descend en direct'); verifie(!(await deborde(v)).length, 'page du proche : rien ne dépasse');
  await n.click('#direct'); await n.click('#arreter-suivi'); await v.waitForSelector('.vide:has-text("Le direct est terminé")'); verifie(!await v.locator('.copain').count(), 'direct arrêté : la position disparaît'); await v.click('#decouvrir'); await v.waitForSelector('#cest-parti'); verifie(true, 'le proche peut découvrir WHERIZ');
}
async function vote() {
  const a = await telephone('Inès'), b = await telephone('Tom', { viewport: { width: 320, height: 640 } }), profil = (p, nom) => p.addInitScript((n) => { try { localStorage.setItem('wheriz:profil', JSON.stringify({ nom: n, couleur: n.length })); } catch { /* page d’erreur */ } }, nom); await profil(a, 'Inès'); await profil(b, 'Tom');
  await a.goto(BASE); await vers(a, 'Lyon'); await a.click('.rond[aria-label=Convoi]'); await a.click('#creer-convoi'); const code = (await a.textContent('#code-convoi')).trim(); await b.goto(`${BASE}/#c=${code}`); await b.click('.proposition button'); await b.waitForSelector('.choix'); await simuler(b); await b.waitForSelector('.panneau:not([hidden])');
  await a.click('#pause-groupe'); await a.click('.puces button:has-text("Restauration")'); await dormir(300); await photo(a, '40-preparer'); await a.click('#proposer-pause'); await a.waitForSelector('.arret-propose', { timeout: 15000 }); const l = await a.locator('.arret-propose b').allInnerTexts(); verifie(l.length === 3 && !l.some((x) => /Loin/.test(x)) && l.includes('Aire de Nemours'), `trois arrêts proposés : ${l.join(', ')}`);
  await b.waitForSelector('.bulle:has-text("Inès propose une pause")'); verifie((await b.evaluate(() => window.dits)).some((t) => t.includes('Demande à un passager')), 'la proposition est dite à voix haute'); await b.click('.bulle button:has-text("Voter")'); await b.waitForSelector('.arret-propose'); await b.click('.arret-propose:has-text("Nemours")'); await a.waitForSelector('.votants .votant'); await dormir(400); await photo(a, '41-vote'); await photo(b, '42-vote-petit'); verifie(!(await deborde(b)).length, `vote à 320 px : rien ne dépasse (${await deborde(b)})`);
  await a.click('.arret-propose:has-text("Nemours")'); await a.waitForSelector('.etape:has-text("Aire de Nemours")'); await b.waitForSelector('.epingle.halte'); verifie(true, 'l’arrêt gagnant s’ajoute aux deux trajets'); verifie((await b.evaluate(() => window.dits)).some((t) => t.includes('Pause choisie : Aire de Nemours')), 'et il est annoncé en conduite'); await dormir(900); await photo(a, '43-resultat'); await photo(b, '44-resultat-conduite');
  await a.click('.rond[aria-label=Convoi]'); await a.waitForSelector('.pause-bloc:has-text("Aire de Nemours")'); await dormir(300); await photo(a, '45-convoi-pause'); await a.click('#pause-groupe'); await a.click('#proposer-pause'); await a.waitForSelector('.arret-propose'); await b.waitForSelector('.bulle button:has-text("Voter")'); await b.click('.bulle button:has-text("Voter")'); await b.click('#je-passe'); await a.waitForSelector('.note:has-text("1 réponse sur 2")'); await a.click('#clore-vote'); await a.waitForSelector('.bulle:has-text("personne n’a choisi")'); verifie(true, 'passer son tour et clore le vote');
}
async function sansPosition() {
  // Sans GPS, faux code, grand écran
  const d = await telephone('Dom', { permissions: [], geolocation: undefined, viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false }); await d.goto(BASE);
  await d.click('#convoi'); await d.fill('#code', 'ABCD-2345'); await d.click('.rejoindre button'); await d.fill('#prenom', 'Dom'); await d.click('#valider-nom'); await d.waitForSelector('.avis:has-text("Aucun convoi")'); await photo(d, '34-convoi'); verifie(true, 'code inconnu refusé'); await d.click('.fenetre header button');
  await d.click('#ou'); await d.fill('#recherche', 'zzzzz'); await d.waitForSelector('.vide:has-text("Rien trouvé")'); await dormir(300); await photo(d, '35-rien'); await d.fill('#recherche', 'Lyon'); await d.click('.fenetre .lieux button:has-text("Rhône")'); await d.click('#depart'); await d.fill('#recherche', 'Melun'); await d.click('.fenetre .lieux button:has-text("Melun")'); await d.waitForSelector('.choix'); verifie(!await d.locator('#demarrer').count(), 'sans GPS : trajet préparé et simulable'); await dormir(1200); await photo(d, '17-ordinateur');
}
try {
  // Les huit parcours sont indépendants : ils se jouent en même temps.
  await Promise.all([convoi(), seul(), sansGps(), sansDestination(), argent(), suivi(), vote(), sansPosition()]);
  verifie(!erreurs.length, `aucune erreur dans les pages ${erreurs.join(' | ')}`);
  console.log(`\n${ok} vérifications réussies.`);
} catch (e) { console.error(e.message, e.stack?.split('\n').filter((l) => l.includes('parcours.mjs')).slice(0, 2).join(' '), erreurs); for (const [i, x] of nav.contexts().entries()) await x.pages()[0]?.screenshot({ path: `${CAP}/echec-${i}.png` }).catch(() => 0); process.exitCode = 1; } finally { await nav.close(); srv?.kill(); }
