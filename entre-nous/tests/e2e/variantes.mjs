/** Captures des états rares (règles surprises, vote public, duo, dernière carte), avec un faux serveur qui envoie des vues choisies. */
import { navigateur, dormir, serveur, Table, TAILLES, verifie, bilan } from './outils.mjs';
const s = await serveur({ port: 8803 }), nav = await navigateur(), dossier = process.argv[2] ?? 'tests/e2e/captures';
const J = ['Théo', 'Manon', 'Hugo', 'Ylona', 'Inès', 'Jean-Christophe', 'Zoé'].map((nom, i) => ({ id: `j${i}`, nom, avatar: i, connecte: i !== 5 }));
const q = (x = {}) => ({ numero: 41, texte: "Qui parmi nous coucherait avec l'ex d'un pote pour 1 000 € ?", categorie: 'Les vrais potes… ou presque', intensite: 4, duo: 1, ...x });
const vue = (phase, tour = {}, moi = {}, plus = {}) => ({ code: '0427', maintenant: Date.now(), phase, echeance: ['vote', 'surprise', 'defense'].includes(phase) ? Date.now() + 15000 : null, duree: 20000, pause: null, hoteId: 'j0', reglages: { format: 50, duree: 15, surprises: true, balance: true, dossiers: true }, joueurs: J, consentements: 5, nbDossiers: 3, manche: 1,
  progression: { fait: 14, total: 50, fuite: null }, lecteurId: 'j0', tour: phase === 'salon' ? null : { id: `t${Math.random()}`, question: null, surprise: null, avocatId: null, votes: null, resultat: null, bulletins: null, prediction: null, ...tour }, palmares: null, etape: 0,
  moi: { id: 'j0', hote: true, lecteur: true, joker: true, consent: true, dossiers: [], choix: null, carte: null, vote: null, ...moi }, ...plus });
const res = { exprimes: 7, blancs: 0, unanimite: false, marches: [{ rang: 1, voix: 4, ids: ['j3'] }, { rang: 2, voix: 2, ids: ['j2'] }, { rang: 3, voix: 1, ids: ['j5'] }] };
const votes = { faits: 3, attendus: 7 };
const ETATS = {
  'sniper-annonce': vue('surprise', { surprise: 'sniper' }), 'avocat-annonce': vue('surprise', { surprise: 'avocat', avocatId: 'j3' }), 'balance-annonce': vue('surprise', { surprise: 'balance' }),
  'miroir-vote': vue('vote', { surprise: 'miroir', votes, question: q({ duo: null }) }), 'balance-vote': vue('vote', { surprise: 'balance', votes, question: q({ duo: null }) }), 'sniper-vote': vue('vote', { surprise: 'sniper', votes, question: q({ duo: null }) }),
  'balance-verdict': vue('defense', { surprise: 'balance', question: q({ duo: null }), resultat: res, bulletins: J.map((j, i) => ({ de: j.id, pour: ['j3', 'j3', 'j2', 'j3', 'j3', 'j2', 'j5'][i] })) }), 'miroir-verdict': vue('defense', { surprise: 'miroir', question: q({ duo: null }), resultat: res, prediction: { sniper: null, lucides: ['j3', 'j1'] } }),
  'duo-suite': vue('lecture', {}, { carte: q({ numero: 42, texte: 'Qui parmi nous le ferait gratuitement ?', duo: 2 }) }), 'derniere-carte': vue('choix', {}, { choix: [{ categorie: 'Le dernier round — Bonne année quand même', intensite: 1 }] }), 'passee': vue('passee'), 'salon-options': vue('salon', {}, { hote: true }),
};
try {
  await Promise.all(Object.entries(ETATS).map(async ([nom, v], i) => {
    const t = new Table(nav, s.base, dossier), p = await t.telephone(nom, i % 2 ? TAILLES.petit : TAILLES.moyen, { reducedMotion: i % 3 === 0 ? 'reduce' : 'no-preference' });
    await p.routeWebSocket(/\/ws\//, (ws) => ws.onMessage((m) => { if (String(m).includes('bonjour')) { ws.send(JSON.stringify({ t: 'bienvenue', protocole: 1, role: 'joueur', base: 'https://exemple.fr' })); ws.send(JSON.stringify({ t: 'vue', v })); } }));
    await p.addInitScript(() => localStorage.setItem('ren:place:0427', JSON.stringify({ jeton: 'a'.repeat(48), le: Date.now() })));
    await p.goto(`${s.base}/j/0427`); await p.waitForSelector(`main[data-phase=${v.phase}]`);
    if (nom === 'miroir-vote' || nom === 'sniper-vote') { await p.locator('.portrait-vote').nth(2).click(); await p.click('#valider-vote'); }
    await dormir(1700); await p.screenshot({ path: `${dossier}/x-${nom}.png`, fullPage: nom === 'salon-options' });
    const large = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); verifie(large <= 0 && !t.erreurs.length, `${nom} : rien ne dépasse, aucune erreur ${t.erreurs}`);
  }));
  // Devinette de codes : bloquée au bout de 25 essais.
  let c = ''; for (let i = 0; i < 27; i++) c = (await fetch(`${s.base}/api/salons/${String(i).padStart(4, '0')}`)).status; verifie(c === 429, 'trop de codes erronés : adresse bloquée quelques minutes'); bilan();
} finally { await nav.close(); s.stop(); }
