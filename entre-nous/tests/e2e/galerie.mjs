/** Une capture de chaque écran, pour relire le graphisme. node tests/e2e/galerie.mjs [dossier] [nombre de joueurs] */
import { navigateur, dormir, NOMS, serveur, Table, TAILLES } from './outils.mjs';
const dossier = process.argv[2] ?? 'tests/e2e/captures', n = Number(process.argv[3] ?? 8);
const s = await serveur({ port: 8700 + n }), nav = await navigateur(), t = new Table(nav, s.base, dossier);
const T = [TAILLES.moyen, TAILLES.petit, TAILLES.grand];
try {
  const v = await t.telephone('visiteur'); await v.goto(s.base); await dormir(1300); await t.capture(v, '01-accueil');
  await v.setViewportSize(TAILLES.petit); await dormir(200); await t.capture(v, '01-accueil-320'); await v.click('text=Comment jouer'); await dormir(500); await t.capture(v, '02-regles'); t.j.pop();
  const hote = await t.cree(NOMS[0], T[0]); await dormir(600); await t.capture(hote, '04-salon-seul');
  await v.goto(`${s.base}/j/${t.code}`); await v.waitForSelector('#prenom'); await v.fill('#prenom', 'Ylona'); await dormir(300); await t.capture(v, '03-identite-320'); await v.goto(`${s.base}/j`); await dormir(300); await t.capture(v, '03-code-320');
  await t.rejoignent(NOMS.slice(1, n), [T[1], T[2], T[0]]);
  const tv = await t.tv();
  await dormir(700); await t.capture(hote, '05-salon'); await t.capture(t.j[1], '05-salon-320'); await t.capture(tv, 'tv-1-salon');
  await hote.screenshot({ path: `${dossier}/05-salon-entier.png`, fullPage: true });
  await hote.click('#ouvrir-qr'); await dormir(500); await t.capture(hote, '06-qr'); await hote.click('[aria-label=Fermer]');
  await hote.click('#lancer'); await dormir(1200); await t.capture(hote, '07-manche'); await t.capture(tv, 'tv-2-manche');
  await t.attend('choix'); const l = await t.lecteur(), autre = t.j.find((p) => p !== l); await dormir(900); await t.capture(l, '08-choix'); await t.capture(autre, '08-attente'); await t.capture(tv, 'tv-3-choix');
  await l.click('.carte >> nth=0'); await dormir(1000); await t.capture(l, '09-lecture'); await t.capture(autre, '09-ecoute');
  await l.click('#ouvrir-vote'); await t.attend('vote'); await dormir(400);
  await t.capture(t.j[0], '10-vote'); await t.capture(t.j[1], '10-vote-320'); await t.capture(tv, 'tv-4-vote');
  const cible = n > 8 ? NOMS.slice(1, 6) : ['Ylona', 'Ylona', 'Ylona', 'Hugo', 'Ylona', 'Hugo', 'Manon', 'Ylona'];
  await t.vote(t.j[0], cible[0]); await dormir(500); await t.capture(t.j[0], '11-a-vote');
  await t.j[1].locator('.portrait-vote').nth(3).click(); await dormir(200); await t.capture(t.j[1], '10-vote-choisi-320');
  await Promise.all(t.j.slice(1).map((p, i) => t.vote(p, cible[(i + 1) % cible.length])));
  await t.attend('decompte'); await dormir(500); await t.capture(t.j[0], '12-decompte'); await t.capture(tv, 'tv-5-decompte');
  await t.attend('revelation'); await dormir(1500); await t.capture(t.j[0], '13-podium-a'); await dormir(1500); await t.capture(t.j[0], '13-podium-b');
  await t.attend('defense'); await dormir(800);
  for (const [i, nom] of [[0, 'autre'], [3, 'gagnant'], [1, '320'], [2, '430']]) if (t.j[i]) await t.capture(t.j[i], `14-verdict-${nom}`);
  await t.capture(tv, 'tv-6-verdict'); await t.j[1].click('.reactions .menteur'); await t.j[2].click('.reactions .dossier'); await dormir(450); await t.capture(t.j[0], '15-reactions');
  await t.j[0].click('#menu'); await dormir(400); await t.capture(t.j[0], '16-menu'); await t.j[0].click('#pause'); await dormir(300); await t.capture(t.j[1], '17-pause'); await t.j[0].click('#reprendre');
  await t.j[0].click('#menu'); await t.j[0].click('text=Terminer la partie maintenant'); await t.j[0].click('.confirme >> text=Oui');
  await t.attend('ceremonie'); await dormir(6500); await t.capture(t.j[0], '18-general'); await t.capture(tv, 'tv-7-general');
  await t.j[0].click('#etape'); await dormir(1300); await t.capture(t.j[0], '19-prix'); await t.capture(tv, 'tv-8-prix');
  for (let i = 0; i < 20 && await t.j[0].locator('#etape').count(); i++) { await t.j[0].click('#etape'); await dormir(200); }
  await dormir(800); await t.capture(t.j[0], '20-bilan'); await t.capture(tv, 'tv-9-bilan');
  await t.j[3 % n].click('#souvenir'); await t.j[3 % n].waitForSelector('.souvenir[data-pret=true]'); await dormir(300); await t.capture(t.j[3 % n], '21-souvenir');
  const url = await t.j[3 % n].evaluate(() => document.querySelector('.souvenir').toDataURL('image/png')); (await import('node:fs')).writeFileSync(`${dossier}/21-souvenir-story.png`, Buffer.from(url.split(',')[1], 'base64'));
  console.log('Erreurs navigateur :', t.erreurs);
} finally { await nav.close(); s.stop(); }
