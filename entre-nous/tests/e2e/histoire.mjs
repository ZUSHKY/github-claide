/** L'histoire du cahier des charges : huit téléphones séparés, une TV, tous les cas de verdict, le secret du vote, les coupures. */
import { createRequire } from 'node:module';
import { navigateur, bilan, dormir, serveur, Table, TAILLES, verifie } from './outils.mjs';
const require = createRequire(import.meta.url), jsQR = require('jsqr'), { PNG } = require('pngjs');
const HUIT = ['Théo', 'Manon', 'Hugo', 'Ylona', 'Inès', 'Jean-Christophe', 'Zoé', 'Maximilien'];
const s = await serveur({ port: 8801, env: { CADENCE: '0.35' } }), nav = await navigateur(), t = new Table(nav, s.base, process.argv[2]);
const chacun = (f) => Promise.all(t.j.map(f));
/** Joue un tour entier jusqu'au verdict. votes[i] : prénom choisi par le joueur i, null pour s'abstenir. */
async function tour(votes, capture) {
  await t.attend('choix'); const l = await t.lecteur();
  await l.locator('.main .carte').first().click(); await l.click('#ouvrir-vote'); await chacun((p) => t.attend('vote', p));
  await Promise.all(votes.map((v, i) => t.vote(t.j[i], v)));
  await chacun((p) => t.attend('defense', p)); await dormir(1300);
  if (capture) { await t.capture(t.j[1], `v-${capture}`); await t.j[2].evaluate(() => scrollTo(0, 0)); await t.capture(t.j[2], `v-${capture}-haut`); if (t.ecran) await t.capture(t.ecran, `v-${capture}-tv`); }
  const duo = await l.locator('#passer').allTextContents();
  return { l, suite: async () => { await l.click('#passer'); await t.j[0].waitForFunction(() => document.querySelector('main').dataset.phase !== 'defense'); if (duo.join().includes('Question suivante')) { await t.attend('lecture'); await l.click('#ouvrir-vote'); await chacun((p) => t.attend('vote', p)); await chacun((p) => p.click('#abstention')); await t.attend('defense'); await l.click('#passer'); } } };
}
const verdict = async (p) => (await p.textContent('#verdict')).replace(/\s+/g, ' ');
const marches = (p) => p.$$eval('.marche', (l) => l.map((m) => [Number(m.dataset.rang), m.querySelector('.bloc span').textContent, [...m.querySelectorAll('.nom')].map((n) => n.textContent)]));
try {
  const hote = await t.cree('Théo', TAILLES.moyen, 50);
  verifie(/^\d{4}$/.test(t.code), `code à 4 chiffres (${t.code})`);
  // Le QR code, tel qu'un téléphone le voit à l'écran.
  await hote.click('#ouvrir-qr'); await dormir(400);
  const img = PNG.sync.read(await hote.locator('dialog .qr').screenshot()), lu = jsQR(new Uint8ClampedArray(img.data), img.width, img.height);
  verifie(lu?.data.endsWith(`/j/${t.code}`) && !/localhost|127\.0/.test(lu.data) && !/hote|jeton|token/i.test(lu.data), `QR décodé : ${lu?.data}`);
  await hote.click('[aria-label=Fermer]');
  const parQr = await t.telephone('Manon', TAILLES.petit); const cible = new URL(lu.data);
  let direct = true; try { await parQr.goto(lu.data); } catch { direct = false; await parQr.goto(s.base + cible.pathname); }
  await parQr.waitForSelector('#prenom'); verifie(true, `le lien du QR ouvre le choix du prénom${direct ? '' : ' (via l’adresse de test)'}`);
  if (new URL(parQr.url()).host !== new URL(s.base).host) await parQr.goto(s.base + cible.pathname);
  await parQr.fill('#prenom', 'Manon'); await parQr.click('#valider'); await parQr.waitForSelector('#code-salon');
  await t.rejoignent(HUIT.slice(2), [TAILLES.grand, TAILLES.petit, TAILLES.moyen]);
  await hote.waitForFunction(() => document.querySelectorAll('.suspects .nom').length === 8); verifie(true, 'huit téléphones indépendants dans le salon, mis à jour en direct');
  const tv = await t.tv();
  await hote.locator('.interrupteur[aria-checked=true]').first().click(); // pas de règle surprise ici
  const intrus = await t.telephone('Intrus'); t.j.pop();
  await intrus.goto(`${s.base}/j`); await intrus.fill('#code', t.code === '0000' ? '0001' : '0000'); await intrus.waitForSelector('.erreur:not(:empty)'); verifie((await intrus.textContent('.erreur')).includes('Aucun salon'), 'code inconnu refusé clairement');
  await hote.dblclick('#lancer');
  await t.attend('choix'); const l = await t.lecteur(), autres = t.j.filter((p) => p !== l);
  await dormir(300); verifie(await l.locator('.carte').count() === 3 && !(await l.textContent('main')).includes('Qui parmi'), 'le lecteur a trois cartes, sans leur texte');
  await l.locator('.carte').first().click(); await l.waitForSelector('#ouvrir-vote');
  const q = (await l.textContent('.lecture .question p')).replaceAll('\u00a0', ' '); await dormir(400);
  verifie([...autres, tv].every((p) => !p.recu.join('').includes(q.slice(0, 40))) && (await autres[0].textContent('main')).includes('te lit un dossier'), 'la question n’est envoyée qu’au lecteur');
  await l.dblclick('#ouvrir-vote'); await chacun((p) => t.attend('vote', p)); await t.attend('vote', tv);
  verifie((await tv.textContent('.question p')).replaceAll('\u00a0', ' ') === q && await tv.locator('.portrait-vote, button.bouton').count() === 0, 'question sur tous les écrans, aucun bouton de vote sur la TV');

  // 5 / 2 / 1, avec un téléphone rafraîchi en plein vote.
  for (const p of [...t.j, tv]) p.recu.length = 0;
  await t.vote(t.j[4], 'Ylona'); await t.j[4].waitForSelector('text=Ton vote est enregistré');
  await t.j[4].reload(); await t.j[4].waitForSelector('text=Ton vote est enregistré'); verifie(true, 'après rafraîchissement : même place, vote toujours verrouillé');
  await t.j[0].locator('.portrait-vote').nth(1).click(); // change d'avis avant de valider
  const V = ['Ylona', 'Ylona', 'Ylona', 'Hugo', null, 'Hugo', 'Manon', 'Ylona'];
  await Promise.all(V.map((v, i) => v && t.vote(t.j[i], v)));
  await chacun((p) => t.attend('defense', p)); await dormir(1300);
  if (t.dossier) { await t.capture(t.j[3], 'v-521-gagnante'); await t.capture(tv, 'v-521-tv'); }
  const ids = Object.fromEntries(JSON.parse(tv.recu.at(-1)).v.joueurs.map((j) => [j.nom, j.id]));
  for (const p of [...t.j, tv]) verifie(JSON.stringify(await marches(p)) === JSON.stringify([[1, '5 voix', ['Ylona']], [2, '2 voix', ['Hugo']], [3, '1 voix', ['Manon']]]), `podium 5/2/1 sur l’écran de ${p.nomJoueur}`);
  verifie(await t.j[0].locator('main button:has-text("Menteur"), main button:has-text("dossier !")').count() === 0, 'aucun bouton de réaction sous le verdict');
  verifie(await verdict(t.j[3]) === 'C’est toi ! Une gorgée !' && await verdict(t.j[0]) === 'Ylona, une gorgée !' && await verdict(tv) === 'Ylona, une gorgée !', 'verdict personnel pour Ylona, général pour les autres');
  verifie((await t.j[0].textContent('.score')).replace(/\s/g, ' ') === '5 voix sur 8 · 62,5 %', '« 5 voix sur 8 · 62,5 % »');
  const x = await t.j[0].$$eval('.marche', (l) => l.map((m) => [m.dataset.rang, m.getBoundingClientRect().x, m.querySelector('.bloc').getBoundingClientRect().height])); const [un, deux, trois] = ['1', '2', '3'].map((r) => x.find((m) => m[0] === r));
  verifie(deux[1] < un[1] && un[1] < trois[1] && un[2] > deux[2] && deux[2] > trois[2], 'deuxième à gauche, premier au centre et plus haut, troisième à droite');
  // Confidentialité, trame par trame.
  for (const [i, p] of [...t.j, tv].entries()) for (const brut of p.recu) {
    const m = JSON.parse(brut); if (m.t !== 'vue') continue;
    const { moi, ...public_ } = m.v; if (p === tv && moi) throw new Error('La TV reçoit un profil');
    if (moi && moi.id !== ids[p.nomJoueur]) throw new Error('Profil d’un autre'); if (moi?.vote && moi.vote.pour !== ids[i === 4 ? 'Ylona' : V[i]]) throw new Error('Bulletin d’un autre');
    if (['vote', 'decompte'].includes(m.v.phase) && m.v.tour.resultat) throw new Error('Résultat partiel'); if (m.v.tour?.bulletins || /jeton|"pour"|"prediction":[^n]/.test(JSON.stringify(public_))) throw new Error('Secret dans la partie publique');
  }
  verifie(true, 'aucune trame réseau ne contient le bulletin d’un autre, un jeton ou un résultat anticipé');
  await l.dblclick('#passer'); await t.attend('choix'); const l2 = await t.lecteur(); verifie(l2 !== l, `la main passe de ${l.nomJoueur} à ${l2.nomJoueur}`);

  let r = await tour(['Manon', 'Manon', 'Manon', 'Hugo', 'Hugo', 'Hugo', 'Zoé', 'Zoé'], '332'); let m = await marches(t.j[4]);
  verifie(m.length === 2 && m[0][0] === 1 && m[0][2].length === 2 && m[1][0] === 3 && /une gorgée chacun/i.test(await verdict(t.j[4])) && await verdict(t.j[1]) === 'C’est toi ! Une gorgée !', '3/3/2 : rangs 1, 1, 3 et une gorgée chacun');
  for (const p of [...t.j, tv]) { const y = await p.$$eval('.rang1 .photo', (l) => l.map((x) => Math.round(x.getBoundingClientRect().top))); if (Math.abs(y[0] - y[1]) > 2) throw new Error(`Premiers ex æquo empilés chez ${p.nomJoueur}`); } verifie(true, 'les deux premiers sont côte à côte sur tous les écrans'); await r.suite();
  r = await tour(['Jean-Christophe', 'Jean-Christophe', 'Jean-Christophe', 'Jean-Christophe', 'Hugo', 'Hugo', 'Zoé', 'Zoé'], '422'); m = await marches(t.j[4]); verifie(m.length === 2 && m[1][0] === 2 && m[1][2].length === 2, '4/2/2 : rangs 1, 2, 2'); await r.suite();
  r = await tour(HUIT.map(() => 'Maximilien'), 'unanime'); verifie(await t.j[0].locator('.unanime').count() === 1 && (await marches(t.j[0])).length === 1, 'unanimité annoncée, places sans voix masquées'); await r.suite();
  r = await tour(['Théo', 'Théo', 'Manon', 'Manon', 'Hugo', 'Hugo', 'Ylona', 'Ylona'], '2222'); verifie(await t.j[0].locator('.podium.grille .rang1 .laureat').count() === 4, 'quatre premiers ex æquo : grille lisible'); await r.suite();
  r = await tour(HUIT.map(() => null), 'vide'); verifie((await t.j[0].textContent('.sentence')).includes('Personne ne boit'), 'que des abstentions : affaire classée'); await r.suite();
  r = await tour(['Manon', 'Manon', null, null, 'Hugo', null, null, null]); verifie((await t.j[0].textContent('.score')).replace(/\s/g, ' ') === '2 voix sur 3 · 66,7 %', 'les abstentions ne comptent pas dans les suffrages'); await r.suite();

  // Joker, retour arrière, coupure du lecteur, pause.
  await t.attend('choix'); let lec = await t.lecteur(); await lec.locator('.carte').first().click(); await lec.click('#ouvrir-vote'); await t.attend('vote', t.j[6]);
  await t.j[6].click('.joker'); await t.j[6].click('#joker-oui'); await t.attend('passee'); verifie(!(await t.j[0].textContent('main')).includes('Zoé') && await t.j[0].locator('.podium').count() === 0, 'joker : question passée, sans nom ni podium');
  await t.attend('choix'); lec = await t.lecteur(); const temoin = t.j.find((p) => p !== lec && p !== hote);
  await temoin.goto(s.base); await temoin.click('text=Reprendre la partie'); await temoin.waitForSelector('main[data-phase=choix]'); verifie(true, 'retour à l’accueil puis « Reprendre la partie »');
  await intrus.goto(`${s.base}/j/${t.code}`); await intrus.waitForSelector('text=Audience en cours'); verifie(true, 'arrivée en retard refusée, avec la vue spectateur proposée');
  if (lec !== hote) { await hote.click('#menu'); await hote.click('#pause'); await temoin.waitForSelector('.voile'); await hote.click('#reprendre'); await temoin.waitForSelector('.voile', { state: 'detached' }); verifie(true, 'pause et reprise'); }
  await lec.context().setOffline(true); await lec.goto('about:blank').catch(() => {});
  const releve = await (async () => { const reste = t.j.filter((p) => p !== lec); for (let i = 0; i < 200; i++) { for (const p of reste) if (await p.locator('.main .carte').count()) return p; await dormir(100); } })();
  verifie(releve, `lecteur déconnecté : ${releve?.nomJoueur} prend la relève`);
  verifie(t.erreurs.length === 0, `aucune erreur dans les navigateurs ${t.erreurs.join(' | ')}`); bilan();
} catch (e) { console.error(e.message); for (const p of t.j.slice(0, 3)) console.error(p.nomJoueur, await p.getAttribute('main', 'data-phase').catch(() => '?')); process.exitCode = 1; } finally { await nav.close(); s.stop(); }
