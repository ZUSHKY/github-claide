/** Musique de fond : un seul appareil la joue, la télé prend le relais, chacun garde la main, la boucle tourne. */
import { bilan, dormir, navigateur, serveur, Table, TAILLES, verifie } from './outils.mjs';
const s = await serveur({ port: 8804 }), nav = await navigateur(), t = new Table(nav, s.base);
/** Note les lectures en boucle démarrées et arrêtées par la page. */
const espion = () => {
  window.boucles = new Set(); const P = AudioBufferSourceNode.prototype, { start, stop } = P;
  P.start = function (...a) { if (this.loop) { window.boucles.add(this); window.derniere = this; } return start.apply(this, a); };
  P.stop = function (...a) { window.boucles.delete(this); return stop.apply(this, a); };
};
const joue = (p) => p.evaluate(() => window.boucles.size);
const devient = (p, n, quoi) => p.waitForFunction((x) => window.boucles.size === x, n, { timeout: 8000 }).then(() => verifie(true, quoi), () => verifie(false, quoi));
const tel = t.telephone.bind(t); t.telephone = async (...a) => { const p = await tel(...a); await p.addInitScript(espion); p.mp3 = 0; p.on('request', (r) => { if (/musique.*\.mp3/.test(r.url())) p.mp3++; }); return p; };
try {
  const hote = await t.cree('Théo', TAILLES.moyen, 15); await devient(hote, 1, 'le téléphone de l’hôte joue la musique');
  const b = await hote.evaluate(() => { const d = window.derniere; return [d.loopStart, d.loopEnd, d.buffer.duration, d.buffer.numberOfChannels]; }); verifie(b[0] === 9 && b[1] === 153.4 && b[2] > b[1] + 0.5, `boucle de ${b[0]} à ${b[1]} s sur ${b[2].toFixed(1)} s`);
  await t.rejoignent(['Ylona', 'Hugo']); const [, y, h] = t.j; await dormir(1200);
  verifie(await joue(y) === 0 && await joue(h) === 0 && y.mp3 === 0 && h.mp3 === 0, 'les autres téléphones se taisent et ne téléchargent rien');
  await y.click('#menu'); await y.click('.interrupteur:has-text("Musique de fond")'); await devient(y, 1, 'un joueur peut l’activer chez lui'); await y.click('.interrupteur:has-text("Musique de fond")'); await devient(y, 0, 'et la couper'); await y.click('[aria-label=Fermer]');
  const tv = await t.tv(); await tv.waitForSelector('.touche-son'); await dormir(500); verifie(await joue(hote) === 1, 'une télé encore muette ne coupe pas l’hôte');
  await tv.click('.touche-son'); await devient(tv, 1, 'un clic sur la télé lance la musique'); await devient(hote, 0, 'le téléphone de l’hôte se tait aussitôt'); verifie(await tv.locator('.touche-son').count() === 0, 'le bouton de la télé disparaît');
  await hote.click('#lancer'); await t.attend('choix'); await dormir(400); verifie(await joue(tv) === 1 && await joue(hote) === 0, 'la musique continue pendant la partie, sans doublon');
  await tv.click('[aria-label="Couper le son"]'); await devient(hote, 1, 'télé coupée : l’hôte reprend'); await tv.click('[aria-label="Activer le son"]'); await devient(hote, 0, 'télé rallumée : l’hôte se tait');
  await tv.close(); await devient(hote, 1, 'télé débranchée : l’hôte reprend'); await hote.click('.jeu [aria-label="Couper le son"]'); await devient(hote, 0, 'le bouton du haut coupe tout'); await hote.click('.jeu [aria-label="Activer le son"]'); await devient(hote, 1, 'et remet tout');
  verifie(hote.mp3 === 1, 'fichier téléchargé une seule fois'); verifie(!t.erreurs.length, `aucune erreur ${t.erreurs}`); bilan();
} catch (e) { console.error(e.message); process.exitCode = 1; } finally { await nav.close(); s.stop(); }
