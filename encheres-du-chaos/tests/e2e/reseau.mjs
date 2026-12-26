/** Test réseau à 16 joueurs, au niveau du protocole.  BASE=http://… node tests/e2e/reseau.mjs   (≈ 40 s) */
const base = process.env.BASE ?? 'http://localhost:8787';
let rates = 0;
const ok = (c, m) => { console.log(`${c ? '  ok ' : ' RATÉ'} ${m}`); if (!c) rates++; };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const { code } = await (await fetch(`${base}/api/rooms`, { method: 'POST' })).json();
class J {
  constructor(nom, token = `${nom}-${crypto.randomUUID()}`) { this.nom = nom; this.token = token; this.erreurs = []; this.bye = null; this.s = null; }
  async entrer(role = 'player') {
    this.ws = new WebSocket(`${base.replace('http', 'ws')}/ws/${code}`);
    this.ws.onmessage = (e) => { if (e.data === 'pong') { this.pong = true; return; } const m = JSON.parse(e.data); if (m.t === 'state') this.s = m.s; else if (m.t === 'error') this.erreurs.push(m.msg); else if (m.t === 'bye') this.bye = m.reason; else if (m.t === 'welcome') this.id = m.id; };
    await new Promise((r, x) => { this.ws.onopen = r; this.ws.onerror = () => x(new Error('connexion refusée')); });
    this.dit({ t: 'hello', role, token: this.token, name: this.nom });
    return this;
  }
  dit(m) { this.ws.send(typeof m === 'string' ? m : JSON.stringify(m)); }
  async phase(p, max = 40_000) { const t = Date.now(); while (this.s?.phase !== p) { if (Date.now() - t > max) throw new Error(`${this.nom} : étape ${p} jamais atteinte (${this.s?.phase})`); await pause(20); } }
}
const l = await Promise.all(Array.from({ length: 16 }, (_, i) => new J(`Joueur ${i + 1}`).entrer()));
await pause(700);
ok(l.every((j) => j.s?.players.length === 16), '16 joueurs, tous se voient');
const intrus = await new J('Dix-septième').entrer(); await pause(300);
ok(intrus.bye === 'full', 'le 17e est refusé');
const perdu = new J('Perdu'); perdu.ws = null;
l[3].dit('ping'); l[3].dit('n’importe quoi'); l[3].dit({ t: 'bid', round: 1, mise: 5 }); await pause(200);
ok(l[3].pong, 'battement de cœur'); ok(l[3].ws.readyState === 1, 'un message absurde ne coupe rien');
const hote = l.find((j) => j.s.hostId === j.id);
hote.dit({ t: 'settings', patch: { events: false } });
l.find((j) => j !== hote).dit({ t: 'start' }); await pause(200);
ok(hote.s.phase === 'lobby', 'seul l’hôte peut lancer');
hote.dit({ t: 'start' });
await hote.phase('intro');
hote.dit({ t: 'skip' }); await hote.phase('reveal'); hote.dit({ t: 'skip' });
await Promise.all(l.map((j) => j.phase('auction')));
// Toute la table se lance avec la même mise, au même instant.
l.forEach((j) => { j.erreurs = []; j.dit({ t: 'bid', round: 1, mise: 100 }); });
await pause(700);
const a = l[0].s.game.auction;
ok(a.history.length === 1 && a.current === 100, `16 surenchères identiques simultanées : une seule acceptée (${a.history.length})`);
ok(l.filter((j) => j.erreurs.length === 1).length === 15, '15 joueurs prévenus que c’est trop tard');
ok(new Set(l.map((j) => j.s.game.auction.leaderId)).size === 1, 'tout le monde voit le même meneur');
ok(Object.values(a.essais).filter((n) => n === 2).length === 1 && Object.values(a.essais).filter((n) => n === 3).length === 15, 'seul l’essai accepté est décompté');
l.forEach((j, i) => j.dit({ t: 'bid', round: 1, mise: 150 + (i % 3) * 50 }));
l[0].dit({ t: 'bid', round: 1, mise: 5000 });
await pause(700);
const h = l[0].s.game.auction.history.map((x) => x.mise);
ok(h.every((x, i) => i === 0 || x > h[i - 1]), `surenchères en rafale : toujours croissantes (${h.join(', ')})`);
ok(Math.max(...h) === 250, 'la plus grosse mise mène, miser plus que ses pièces est refusé');
// Actualisation de la page : même jeton, nouvelle connexion.
const x = l[5], id = x.id; const neuf = await new J('autre nom', x.token).entrer(); await pause(500);
ok(neuf.id === id && neuf.s.players.length === 16 && x.bye === 'replaced', 'actualisation : même place, pas de doublon');
l[5] = neuf;
// L'hôte disparaît.
const suivant = l.find((j) => j !== hote); hote.ws.close(); const t0 = Date.now();
await pause(1000); ok(suivant.s.hostId === hote.id, 'l’hôte garde son rôle pendant une courte coupure');
while (suivant.s.hostId === hote.id && Date.now() - t0 < 26_000) await pause(100);
ok(suivant.s.hostId !== hote.id, `rôle d’hôte transféré après ${Math.round((Date.now() - t0) / 1000)} s`);
const g = suivant.s.game; const gagnant = suivant.s.players.find((p) => p.id === g.performerId);
ok(suivant.s.phase !== 'auction' && (!gagnant || gagnant.balance === 500 || g.result), 'miser ne coûte rien tant que le défi n’est pas joué');
ok(suivant.s.players.filter((p) => p.id !== g.performerId).every((p) => p.balance === 500), 'les autres n’ont rien perdu');
const retour = await new J('x', hote.token).entrer(); await pause(400);
ok(retour.id === hote.id && retour.s.players.length === 16, 'l’ancien hôte retrouve sa place');
[...l, retour, intrus].forEach((j) => j.ws.close());
console.log(rates ? `${rates} échec(s)` : 'Tout est bon.');
process.exit(rates ? 1 : 0);
