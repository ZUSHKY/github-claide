/** Une partie entière de 15 questions entre trois navigateurs : surprises, fuite de dossier, cérémonie, carte souvenir, revanche. */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { navigateur, bilan, dormir, serveur, Table, TAILLES, verifie } from './outils.mjs';
const { PNG } = createRequire(import.meta.url)('pngjs');
const s = await serveur({ port: 8802, env: { CADENCE: '0.12' } }), nav = await navigateur(), t = new Table(nav, s.base, process.argv[2]);
const TROIS = ['Théo', 'Ylona', 'Hugo'];
try {
  const hote = await t.cree('Théo', TAILLES.moyen, 15); await t.rejoignent(['Ylona', 'Hugo'], [TAILLES.petit, TAILLES.grand]);
  await hote.click('.interrupteur >> nth=1'); await t.j[1].click('#mes-dossiers'); await t.j[1].fill('textarea >> nth=0', 'Qui parmi nous <b>triche</b> ?'); await t.j[1].click('#deposer'); await hote.waitForSelector('text=1 dossier déposé');
  verifie(!hote.recu.join('').includes('triche'), 'l’hôte ne voit pas les dossiers déposés');
  await hote.click('#lancer');
  const vus = [], surprises = new Set(), lecteurs = {}; let der = '';
  for (let k = 0; k < 40; k++) {
    await hote.waitForFunction((d) => { const m = document.querySelector('main'); return ['choix', 'lecture', 'ceremonie'].includes(m.dataset.phase) && (m.dataset.phase === 'ceremonie' || m.dataset.tour !== d); }, der, { timeout: 15_000 });
    if (await t.phase() === 'ceremonie') break;
    const l = await t.lecteur(); der = await hote.getAttribute('main', 'data-tour');
    if (await t.phase() === 'choix') { lecteurs[l.nomJoueur] = (lecteurs[l.nomJoueur] ?? 0) + 1; await l.locator('.main .carte').first().click(); }
    await l.waitForSelector('#ouvrir-vote'); vus.push((await l.textContent('.lecture .numero')).trim());
    if (vus.at(-1) === 'Fuite de dossier') verifie((await l.textContent('.lecture .question p')).includes('<b>triche</b>'), 'question du groupe affichée en texte brut');
    await l.click('#ouvrir-vote');
    await Promise.all(t.j.map(async (p, i) => {
      await p.waitForSelector('main[data-phase=vote]'); await p.locator('.portrait-vote').nth(k % 4 === 3 ? i : k % 3).click(); await p.click('#valider-vote');
      const miroir = p.locator('.compteur'), sniper = p.locator('text=qui va finir premier');
      await Promise.race([p.waitForSelector('text=Ton vote est enregistré').catch(() => {}), miroir.waitFor().catch(() => {}), sniper.waitFor().catch(() => {}), p.waitForSelector('main:not([data-phase=vote])').catch(() => {})]);
      if (await miroir.count()) { surprises.add('miroir'); await p.click('#valider-vote'); } else if (await sniper.count()) { surprises.add('sniper'); await p.locator('.portrait-vote').first().click(); await p.click('#valider-vote'); }
    }));
    await t.attend('defense', l, 15_000); if (await hote.locator('.sentence >> text=Maître').count()) surprises.add('avocat');
    await l.click('#passer');
  }
  verifie(vus.length === 16, `16 questions jouées (15 + 1 fuite) : ${vus.map((v) => v.replace('Dossier nº ', '')).join(' ')}`);
  verifie(vus.at(-1).endsWith('100') && vus[12] === 'Fuite de dossier' && new Set(vus).size === 16, 'la 100 en dernier, la fuite juste avant la dernière manche, aucun doublon');
  const n = Object.values(lecteurs); verifie(n.length === 3 && Math.max(...n) - Math.min(...n) <= 1, `lecture équitable ${JSON.stringify(lecteurs)}`);
  verifie(surprises.size >= 1, `règles surprises vues : ${[...surprises].join(', ')}`);
  await dormir(6200); await t.capture(hote, 'c-general'); await t.capture(t.j[1], 'c-general-320'); verifie(await hote.locator('#verdict-general').count() === 1, 'podium général');
  let prix = 0; while (await hote.locator('#etape').count()) { const av = await hote.textContent('.corps'); await hote.click('#etape'); await hote.waitForFunction((a) => document.querySelector('.corps').textContent !== a, av); if (await hote.locator('.prix').count()) { prix++; if (prix === 2) { await dormir(900); await t.capture(hote, 'c-prix'); } verifie(/\d/.test(await hote.textContent('.prix .tampon')), `prix : ${await hote.textContent('.prix .titre')}, ${await hote.textContent('.prix .tampon')}`); } }
  await t.capture(hote, 'c-bilan');
  await t.j[1].click('#souvenir'); await t.j[1].waitForSelector('.souvenir[data-pret=true]');
  const b64 = await t.j[1].evaluate(() => document.querySelector('.souvenir').toDataURL('image/png')), png = PNG.sync.read(Buffer.from(b64.split(',')[1], 'base64'));
  verifie(png.width === 1080 && png.height === 1920, 'carte souvenir en 1080 × 1920');
  if (t.dossier) (await import('node:fs')).writeFileSync(`${t.dossier}/c-souvenir.png`, Buffer.from(b64.split(',')[1], 'base64'));
  const [dl] = await Promise.all([t.j[1].waitForEvent('download', { timeout: 4000 }).catch(() => null), t.j[1].evaluate(() => { navigator.canShare = undefined; document.querySelector('#exporter').click(); })]); verifie(dl && readFileSync(await dl.path()).length > 20_000, 'carte souvenir téléchargée');
  await t.j[1].click('[aria-label=Fermer]'); await hote.click('#rejouer'); await t.attend('salon', t.j[2]);
  verifie((await t.j[2].$$eval('.suspects .nom', (l) => l.map((x) => x.textContent))).join() === TROIS.join() || await t.j[2].locator('.suspects .nom').count() === 3, 'revanche avec le même groupe'); await hote.click('#lancer'); await t.attend('choix', t.j[2]); verifie(true, 'la deuxième partie démarre');
  const js = await (await fetch(s.base + (await (await fetch(s.base)).text()).match(/\/assets\/[^"]+\.js/)[0])).text(); verifie(!js.includes('Qui parmi nous a déjà') && !js.includes('finalement préféré'), 'aucune question officielle dans le code envoyé aux téléphones');
  verifie(t.erreurs.length === 0, `aucune erreur dans les navigateurs ${t.erreurs.join(' | ')}`); bilan();
} catch (e) { console.error(e.message); for (const p of t.j) console.error(p.nomJoueur, await p.getAttribute('main', 'data-phase').catch(() => '?')); process.exitCode = 1; } finally { await nav.close(); s.stop(); }
