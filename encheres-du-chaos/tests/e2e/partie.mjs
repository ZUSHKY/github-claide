/**
 * Partie complète jouée par de vrais navigateurs, un par joueur, en touchant l'écran comme un humain.
 *   BASE=https://mon-url node tests/e2e/partie.mjs      (sinon : lance le serveur Node local)
 *   JOUEURS=4  SHOTS=dossier  TV=1
 */
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
let pw;
try { pw = await import('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const { chromium, devices } = pw.default ?? pw;

const MANCHES = Number(process.env.MANCHES ?? 8);
const N = Number(process.env.JOUEURS ?? 4), SHOTS = process.env.SHOTS, TV = process.env.TV !== '0';
let base = process.env.BASE, serveur;
if (!base) {
  base = 'http://localhost:8799';
  serveur = spawn(process.execPath, ['dist/server/node.js'], { env: { ...process.env, PORT: '8799', CADENCE: process.env.CADENCE ?? '0.5', DATA_DIR: `/tmp/edc-e2e-${process.pid}` }, stdio: 'inherit' });
  await new Promise((r) => setTimeout(r, 900));
}
const EQUIPES = Number(process.env.EQUIPES ?? 0), PHOTO = new URL('../../public/og.jpg', import.meta.url).pathname;
const erreurs = [];
const ok = (c, m) => { console.log(`${c ? '  ok ' : ' RATÉ'} ${m}`); if (!c) erreurs.push(m); };
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const browser = await chromium.launch(process.env.BASE?.startsWith('https') && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {});
const surveiller = (p, nom) => { p.on('pageerror', (e) => { erreurs.push(`${nom} : ${e.message}`); console.log('ERREUR JS', nom, e.message); }); p.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|ERR_INTERNET|Failed to load/.test(m.text())) { erreurs.push(`${nom} : ${m.text()}`); console.log('CONSOLE', nom, m.text().slice(0, 300)); } }); };

const profils = ['iPhone 14', 'Pixel 7', 'iPhone SE', 'Galaxy S9+', 'iPhone 13 Pro Max', 'Pixel 5'];
const noms = ['Léa', 'Malik', 'Zoé', 'Tom', 'Inès', 'Hugo', 'Nina', 'Sam', 'Jo', 'Eva', 'Max', 'Lou', 'Ali', 'Mia', 'Noé', 'Kim'];
const joueurs = [];
let code;
for (let i = 0; i < N; i++) {
  const { defaultBrowserType, ...d } = devices[profils[i % profils.length]];
  const contexte = await browser.newContext({ ...d, ...(SHOTS ? {} : { deviceScaleFactor: 1 }), locale: 'fr-FR', ignoreHTTPSErrors: true });
  const page = await contexte.newPage();
  surveiller(page, noms[i]);
  if (i === 0) {
    await page.goto(base);
    if (SHOTS) { await page.waitForTimeout(1300); await page.screenshot({ path: `${SHOTS}/00-accueil.png` }); }
    await page.getByRole('button', { name: 'Créer une salle' }).click();
    if (SHOTS) { await page.waitForTimeout(600); await page.screenshot({ path: `${SHOTS}/00-manches.png` }); }
    await page.getByRole('button', { name: `${MANCHES} manches` }).click();
    await page.waitForURL(/\/s\//); code = page.url().split('/').pop();
  } else await page.goto(`${base}/s/${code}`);
  page.on('requestfailed', (r) => console.log('REQUÊTE', noms[i], r.url(), r.failure()?.errorText));
  await page.getByLabel('Ton pseudo').waitFor({ timeout: 15_000 }).catch(async (e) => { console.log(`${noms[i]} bloqué sur ${page.url()} : ${(await page.locator('body').innerText()).slice(0, 200)}`); throw e; });
  await page.getByLabel('Ton pseudo').fill(noms[i]);
  if (i === 1) {
    // Une vraie photo, prise en largeur : le jeu doit la recadrer et la réduire.
    await page.getByLabel('Prendre un selfie').setInputFiles(PHOTO);
    await page.locator('.moi .selfie img').waitFor();
  }
  if (SHOTS && i === 1) await page.screenshot({ path: `${SHOTS}/01-entree.png` });
  await page.getByRole('button', { name: 'Entrer' }).click();
  await page.locator('.salon').waitFor();
  joueurs.push({ page, contexte, nom: noms[i] });
}
console.log(`Salle ${code} sur ${base}`);
const hote = joueurs[0].page;
await hote.locator(`.salon-joueurs li:not(.vide) >> nth=${N - 1}`).waitFor();
ok(await hote.locator('.salon-joueurs li:not(.vide)').count() === N, `${N} joueurs visibles dans le salon de l’hôte`);
let tv;
if (TV) { const c = await browser.newContext({ viewport: { width: 1920, height: 1080 }, ignoreHTTPSErrors: true }); tv = await c.newPage(); surveiller(tv, 'TV'); await tv.goto(`${base}/tv/${code}`); await tv.locator('.salon-tv li').first().waitFor(); await tv.waitForTimeout(900); if (SHOTS) await tv.screenshot({ path: `${SHOTS}/02-tv-salon.png` }); }
await hote.locator('.salon-joueurs .selfie img').first().waitFor({ timeout: 5000 }).then(() => ok(true, 'le selfie arrive chez les autres'), () => ok(false, 'le selfie arrive chez les autres'));
if (EQUIPES) {
  await hote.getByRole('button', { name: 'Réglages' }).click();
  await hote.getByRole('button', { name: `${EQUIPES} équipes` }).click();
  await hote.getByRole('button', { name: 'C’est réglé' }).click();
  await joueurs[1].page.locator('.equipe').first().waitFor();
  ok(await joueurs[1].page.locator('.equipe').count() === EQUIPES, `${EQUIPES} équipes affichées`);
}
/** Parcourt les règles carte par carte, comme à la première partie. */
const lireRegles = async (p, fin) => { for (let i = 0; i < 12 && !(await p.getByRole('button', { name: fin }).isVisible()); i++) { await p.locator('.tuto').getByRole('button', { name: 'Suivant' }).click(); await p.waitForTimeout(60); } await p.getByRole('button', { name: fin }).click(); };
for (const [k, j] of joueurs.slice(1).entries()) {
  await j.page.getByRole('button', { name: 'Je suis prêt' }).click();
  await j.page.locator('.tuto').waitFor();
  if (k === 0) ok(await hote.getByText('Lit les règles').first().waitFor({ timeout: 4000 }).then(() => true, () => false), 'l’hôte voit qui lit les règles');
  await lireRegles(j.page, 'J’ai compris, je suis prêt !');
}
await hote.locator('.salon-joueurs .pret').nth(N - 1).waitFor({ timeout: 5000 }).then(() => ok(true, 'tout le monde est prêt après les règles'), () => ok(false, 'tout le monde est prêt après les règles'));
if (SHOTS) { await hote.waitForTimeout(500); await hote.screenshot({ path: `${SHOTS}/03-salon.png` }); await hote.getByRole('button', { name: 'Réglages' }).click(); await hote.waitForTimeout(500); await hote.screenshot({ path: `${SHOTS}/04-reglages.png` }); await hote.getByRole('button', { name: 'C’est réglé' }).click(); }
await hote.getByRole('button', { name: 'Lancer la partie' }).click();
await lireRegles(hote, 'J’ai compris, on y va !');

/** Un tour de jeu pour un joueur : regarde l'écran et touche quelque chose de sensé. */
async function agir(j) {
  const p = j.page;
  await p.evaluate(({ hasard }) => {
    const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)].filter((e) => !e.disabled);
    const tap = (e) => { if (!e) return; const r = e.getBoundingClientRect(), o = { bubbles: true, cancelable: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, pointerId: 1, isPrimary: true }; e.dispatchEvent(new PointerEvent('pointerdown', o)); e.dispatchEvent(new PointerEvent('pointerup', o)); e.click(); };
    const ecrire = (e, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, v); e.dispatchEvent(new Event('input', { bubbles: true })); e.form?.requestSubmit(); };
    const partie = $('.partie'); if (!partie) return;
    const phase = [...partie.classList].find((c) => c.startsWith('phase-'))?.slice(6);
    const any = (l) => l[Math.floor(Math.random() * l.length)];
    if (phase === 'intro' && hasard < 0.2) tap($('.intro .btn.grand'));
    if (phase === 'auction') {
      if ($('.cadran')) { tap($$('.sceller .btn')[0]); return; }
      if (hasard < 0.09) tap(any($$('.rapides .btn'))); else if (hasard > 0.95) tap($$('.secondaires .btn')[1]);
    } else if (phase === 'ready') { const a = any($$('.adversaires button')); if (a) tap(a); else if (hasard < 0.12) tap($$('.preparation .btn.grand')[0]); }
    else if (phase === 'vote' || phase === 'judge') { if (hasard < 0.35) tap(any($$('.urne'))); }
    else if (phase === 'challenge') {
      const jeu = $('.jeu.actif');
      if (jeu) {
        if ($('.jeu-calc')) { const t = $('.calcul')?.textContent.split('=')[0].replace('−', '-').replace('×', '*'); if (t && /^[\d\s+*-]+$/.test(t)) { const v = String(eval(t)); for (const c of [...v, 'Enter']) dispatchEvent(new KeyboardEvent('keydown', { key: c })); } }
        else if ($('.tape')) for (let i = 0; i < 3; i++) $('.tape').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: 200, clientY: 400 }));
        else if ($('.signal')) { if ($('.signal.go')) $('.signal').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); }
        else if ($('.arene')) $$('.cible:not(.piege)').forEach((c) => c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: 100, clientY: 300 })));
        else if ($('.paires')) any($$('.paires button:not(.face)'))?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
        else if ($('.simon')) { if (!$('.simon.montre')) any($$('.simon button'))?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); }
        else if ($('.ordre')) { const reste = $$('.ordre button:not(.range)'); tap(reste.length ? reste[0] : $('.jeu .btn.grand')); }
        else if ($('.saisie input')) { if (hasard < 0.15) ecrire($('.saisie input'), '1200'); }
        else if (hasard < 0.3) tap(any($$('.reponse')));
      } else if ($('.cibles-joueurs') && hasard < 0.3) tap(any($$('.cibles-joueurs button')));
      else if ($('.outils')) { const c = $('.ardoise canvas'), r = c.getBoundingClientRect(); c.setPointerCapture = () => {}; const o = (k) => ({ bubbles: true, cancelable: true, pointerId: 1, clientX: r.x + r.width * (0.5 + 0.35 * Math.cos(performance.now() / 300 + k)), clientY: r.y + r.height * (0.5 + 0.35 * Math.sin(performance.now() / 410 + k)) }); c.dispatchEvent(new PointerEvent('pointerdown', o(0))); for (let k = 1; k < 9; k++) c.dispatchEvent(new PointerEvent('pointermove', o(k / 6))); c.dispatchEvent(new PointerEvent('pointerup', o(1.6))); }
      else if ($('.defi.dessin .saisie input') && hasard < 0.06) ecrire($('.saisie input'), any(['chat', 'maison', 'licorne']));
      else if ($('.defi.oral .btn') && hasard < 0.05) tap($('.defi.oral .btn'));
    }
    if ($('.mini-carte.prete') && hasard > 0.4 && hasard < 0.43) { tap($('.mini-carte.prete')); setTimeout(() => { tap($('.modale .cibles-joueurs button') ?? $('.modale .btn.grand')); }, 250); }
    if (phase !== 'challenge' && hasard > 0.97) tap(any($$('.reactions button')));
  }, { hasard: Math.random() }).catch(() => {});
}

const debut = Date.now(), vues = new Map();
let derniere = '', coupe = false, manches = 0;
const etapes = new Set();
for (;;) {
  if (Date.now() - debut > 25 * 60_000) { ok(false, 'partie terminée en moins de 25 minutes'); break; }
  await Promise.all(joueurs.map(agir));
  const e = await hote.evaluate(() => { const p = document.querySelector('.partie'); return p ? { phase: [...p.classList].find((c) => c.startsWith('phase-'))?.slice(6), manche: document.querySelector('.manche b')?.textContent ?? '0', jeu: document.querySelector('.jeu')?.classList[1] ?? document.querySelector('.defi')?.className ?? '', defi: document.querySelector('.carte-defi h3')?.textContent ?? '' } : null; });
  if (!e) continue;
  manches = Math.max(manches, Number(e.manche)); etapes.add(e.phase);
  const cle = `${e.manche}-${e.phase}`;
  if (cle !== derniere) {
    derniere = cle;
    console.log(`${String(Math.round((Date.now() - debut) / 1000)).padStart(4)} s  manche ${e.manche}  ${e.phase}  ${e.defi}`);
    if (SHOTS) { const type = `${e.phase}`; const n = vues.get(type) ?? 0; if (n < Number(process.env.PAR_ETAPE ?? 2)) { vues.set(type, n + 1); const c = cle; setTimeout(async () => { for (const [i, j] of joueurs.slice(0, 3).entries()) await j.page.screenshot({ path: `${SHOTS}/${type}-${n}-j${i}.png` }).catch(() => {}); await tv?.screenshot({ path: `${SHOTS}/${type}-${n}-tv.png` }).catch(() => {}); }, { hammer: 1300, ranks: 1600, result: 1300, challenge: 6500, auction: 3000, podium: 3500 }[e.phase] ?? 1000); } }
  }
  // En pleine partie : un joueur actualise sa page, puis un autre perd le réseau dix secondes.
  if (!coupe && e.phase === 'auction' && manches >= 2) {
    coupe = true;
    const a = joueurs[1], avant = await a.page.locator('.hud .solde b').textContent();
    await a.page.reload(); await a.page.locator('.partie').waitFor({ timeout: 8000 });
    await a.page.waitForTimeout(1500);
    ok((await a.page.locator('.hud .solde b').textContent()) === avant || derniere !== cle, `après actualisation, ${a.nom} retrouve ses ${avant} points`);
    ok(await hote.locator('.rail li').count() === N, 'aucun joueur en double après l’actualisation');
    const b = joueurs[N - 1];
    await b.contexte.setOffline(true); setTimeout(() => void b.contexte.setOffline(false), 10_000);
  }
  if (e.phase === 'podium') break;
  await new Promise((r) => setTimeout(r, 90));
}
await hote.waitForTimeout(4000);
ok(manches === MANCHES, `${MANCHES} manches jouées (${manches})`);
for (const x of ['missions', 'cap', 'reveal', 'auction', 'hammer', 'challenge', 'result', 'ranks', 'podium']) ok(etapes.has(x), `étape ${x} vue`);
const podiums = await Promise.all(joueurs.map((j) => j.page.locator('.podium h1').textContent({ timeout: 5000 }).catch(() => 'absent')));
ok(new Set(podiums).size === 1, `même podium sur tous les téléphones : « ${podiums[0]} »`);
await hote.getByRole('button', { name: 'Rejouer ensemble' }).click();
await joueurs[1].page.locator('.salon').waitFor({ timeout: 5000 });
await hote.locator('.salon').waitFor({ timeout: 5000 });
ok(await hote.locator('.salon-joueurs li:not(.vide)').count() === N, 'tout le monde est de retour au salon');
await hote.getByRole('button', { name: /^Lancer/ }).click();
const quandMeme = hote.getByRole('button', { name: 'Lancer quand même' });
if (await quandMeme.isVisible().catch(() => false)) await quandMeme.click();
await joueurs[N - 1].page.locator('.partie').waitFor({ timeout: 5000 });
ok(true, 'une deuxième partie démarre');
await browser.close(); serveur?.kill();
console.log(erreurs.length ? `\n${erreurs.length} problème(s) :\n- ${erreurs.join('\n- ')}` : '\nTout est bon.');
process.exit(erreurs.length ? 1 : 0);
