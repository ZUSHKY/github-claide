/* Menu minceur à deux — l'appli. Les données du plan viennent de data.js (RECETTES, COURSES, COLLATIONS, JOURNEE). */
'use strict';
{
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const eur = (v) => v.toFixed(2).replace('.', ',') + ' €';
const un = (v, d = 1) => (Math.round(v * 10 ** d) / 10 ** d).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi'];
const JSEM = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

/* Dates locales (jamais toISOString) */
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const lire = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const lundiDe = (d) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const ajoute = (d, n) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; };
const ecart = (a, b) => Math.round((lire(b) - lire(a)) / 864e5);
const court = (s) => { const d = lire(s); return `${d.getDate()} ${MOIS[d.getMonth()]}`; };

/* Stockage sur ce téléphone */
const LS = {
  get(k, def) { try { const v = localStorage.getItem(k); return v === null ? def : JSON.parse(v); } catch { return def; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage indisponible */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* idem */ } },
};

let foyer = LS.get('mm-foyer', null);
let E = LS.get('mm-etat', null);
let file = LS.get('mm-file', []);
let vue = LS.get('mm-vue', 'Aujourdhui');
let mode = LS.get('mm-mode', 'kg');
let semChoix = null;
let coursesDecal = null;
let saisieP = 'a';
let edition = null;
let dernier = '';

/* ---------- Serveur ---------- */
async function empreinte(code) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('menu-minceur:' + code.normalize('NFC').trim()));
  return [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
async function api(h, chemin = '', corps) {
  const r = await fetch('/api/foyer/' + h + chemin, corps
    ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps) }
    : { cache: 'no-store' });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(d.erreur || 'http'); e.status = r.status; throw e; }
  return d;
}

const trier = (l) => l.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.cree - b.cree));
function appliquer(e, a) {
  if (a.t === 'coche') { if (a.on) e.coches[a.id] = 1; else delete e.coches[a.id]; }
  else if (a.t === 'decocher') { for (const k of Object.keys(e.coches)) if (k.startsWith(a.prefixe)) delete e.coches[k]; }
  else if (a.t === 'pesee') {
    const i = e.pesees.findIndex((p) => p.id === a.id);
    const p = { id: a.id, p: a.p, date: a.date, kg: a.kg, taille: a.taille, note: a.note, cree: i >= 0 ? e.pesees[i].cree : Date.now() };
    if (i >= 0) e.pesees[i] = p; else e.pesees.push(p);
    trier(e.pesees);
  } else if (a.t === 'supprimer') e.pesees = e.pesees.filter((p) => p.id !== a.id);
  else if (a.t === 'profil') { const p = e.profils.find((x) => x.id === a.id); if (p) Object.assign(p, { nom: a.nom || p.nom, depart: a.depart, objectif: a.objectif }); }
  else if (a.t === 'debut') e.debut = a.date;
  else if (a.t === 'produit') { e.produits ??= {}; if (a.item) e.produits[a.ean] = { item: a.item, nom: a.nom, kcal100: a.kcal100, le: Date.now() }; else delete e.produits[a.ean]; }
}
/** L'état affiché : celui du serveur, plus les changements pas encore envoyés. */
function etat() { const c = structuredClone(E); for (const a of file) appliquer(c, a); return c; }

function agir(a) { file.push(a); LS.set('mm-file', file); rendre(); void vider(); }
let envoi = false;
async function vider() {
  if (envoi || !foyer) return;
  envoi = true;
  try {
    while (file.length) {
      try { E = await api(foyer, '/action', file[0]); }
      catch (err) {
        if (err.status === 400) { toast("Un changement n'a pas pu être enregistré."); }
        else if (err.status === 404) { deconnecter("Ce foyer n'existe plus sur le serveur."); return; }
        else throw err;
      }
      file.shift();
      LS.set('mm-file', file); LS.set('mm-etat', E);
    }
    enLigne(true);
  } catch { enLigne(false); }
  finally { envoi = false; rendre(); }
}
async function synchro() {
  if (!foyer || envoi || document.hidden) return;
  if (file.length) return vider();
  try { E = await api(foyer); LS.set('mm-etat', E); enLigne(true); rendre(); }
  catch (err) { if (err.status === 404) deconnecter("Ce foyer n'existe plus sur le serveur."); else enLigne(false); }
}
function enLigne(ok) { $('horsLigne').hidden = ok; }

let tt = 0;
function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2600); }

/* ---------- Semaines A / B ---------- */
function semaine(d) {
  const l = lundiDe(d);
  const n = Math.round((l - lire(E.debut)) / (7 * 864e5));
  return { lundi: l, lettre: ((n % 2) + 2) % 2 === 0 ? 'A' : 'B' };
}
const noms = (e) => [e.profils[0].nom, e.profils[1].nom];
const kcal = (e, r) => { const [a, b] = noms(e); return `${esc(a)} ${r.k[0]} · ${esc(b)} ${r.k[1]} kcal`; };
const titre = (r) => esc(r.n) + (r.p ? '<span class="tag">Plaisir</span>' : '');
/* Icônes au trait (Chiche Studio) */
const ICONES = {
  horloge: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  personne: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c0-4.2 3.4-6.5 7.5-6.5s7.5 2.3 7.5 6.5"/>',
  alerte: '<path d="M12 3.8 2.8 19.8h18.4z"/><path d="M12 10v4.4M12 17.2v.1"/>',
  codebarres: '<path d="M4 5v14M7.5 5v14M10 5v14M13.5 5v14M16 5v14M20 5v14"/>',
};
const ico = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[n]}</svg>`;
const POIS = '<svg class="pois" viewBox="0 0 48 48" aria-hidden="true"><path d="M27.5 6.5c-2 0-3.6 1-4.6 2.6C13.6 9.6 6.5 16.6 6.5 25.5 6.5 35 14.4 42 24 42s17.5-7 17.5-16.5c0-8.3-5.6-15.1-13.1-16.6.2-.8.2-1.6-.9-2.4z"/><path d="M22.9 9.1c3.6 3.6 5.2 9.6 3.6 15.8M29.2 12c3 4 4.1 9.6 2.6 14.8"/></svg>';
/** Photo du plat, ou le pois chiche tant que la photo n'existe pas. */
/* « recette à droite » venait de la mise en page de la première page : dans l'appli, la recette est plus bas. */
const texteCollation = (t) => t.replace('recette à droite', 'recette plus bas');
const photoCollation = (k) => `<span class="photo">${POIS}<img src="/photos/collation-${k + 1}.webp" alt="" loading="lazy" decoding="async" onerror="this.remove()"></span>`;
const photo = (w, j, cls = '') => `<span class="photo ${cls}">${POIS}<img src="/photos/recette-${w}-${j}.webp" alt="" loading="lazy" decoding="async" onerror="this.remove()"></span>`;
const carte = (e, w, j, etiquette, grand) => {
  const r = RECETTES[w][j], [a, b] = noms(e);
  if (grand) return `<button type="button" class="repas grand" data-r="${w}-${j}">${photo(w, j)}<span class="repas-corps"><small>${esc(etiquette)}</small><strong>${titre(r)}</strong><span class="duree">${ico('horloge')}${r.t} min</span></span><span class="duo"><span><em>${ico('personne')}${esc(a)}</em><b>${r.k[0]} kcal</b></span><span><em>${ico('personne')}${esc(b)}</em><b>${r.k[1]} kcal</b></span></span></button>`;
  return `<button type="button" class="repas carte-jour" data-r="${w}-${j}" aria-label="${esc(etiquette)} : ${esc(r.n)}${r.p ? ', repas plaisir' : ''}, ${r.t} minutes">${photo(w, j, 'avec-pastilles').replace('</span>', `<span class="moment">${esc(etiquette)}</span>${r.p ? '<span class="plaisir">Plaisir</span>' : ''}</span>`)}<span class="repas-corps"><strong>${esc(r.n)}</strong><span class="duree petite">${ico('horloge')}${r.t} min</span></span></button>`;
};
const indice = (w, jour, moment) => RECETTES[w].findIndex((r) => r.d === jour && r.s === moment);

/* ---------- Vues ---------- */
const VUES = {
  Aujourdhui: { titre: "Aujourd'hui", c: 'bleu' }, Semaine: { titre: 'Semaine', c: 'corail' }, Courses: { titre: 'Courses', c: 'bleu' }, Suivi: { titre: 'Suivi', c: 'corail' },
};

/* Couleurs de la charte pour les barres de la journée (texte blanc lisible sur chacune) */
const COULEUR_PART = { '10 h': '#0F2A99', Midi: '#244CFF', Soir: '#D33F25', Dessert: '#0F2A99', 'Marge plaisir': '#5d6070', Marge: '#5d6070' };

/** Le repas suivant et la collation de 10 h, côte à côte sous le grand repas. */
function suite(e, etiquette, w, j) {
  const k = Math.floor(lire(iso(new Date())) / 864e5) % COLLATIONS.length, c = COLLATIONS[k], r = RECETTES[w][j];
  return `<div class="paire" style="margin-top:14px"><button type="button" class="repas" data-r="${w}-${j}">${photo(w, j)}<span class="repas-corps"><small>${esc(etiquette)} · ${r.t} min</small><strong>${titre(r)}</strong><span class="kc">${kcal(e, r)}</span></span></button><div class="mini-carte">${photoCollation(k)}<small>Collation de 10 h pour ${esc(noms(e)[1])}</small><b>${esc(c[0])}</b><span class="kc">${esc(texteCollation(c[1]))}</span></div></div>`;
}

function vueAujourdhui(e) {
  const now = new Date(), dow = (now.getDay() + 6) % 7, s = semaine(now);
  $('sousTitre').textContent = `Semaine ${s.lettre} · ${JSEM[now.getDay()]} ${court(iso(now))}`;
  let h = '';
  const depart = lire(E.debut);
  if (lundiDe(now) < depart) {
    $('sousTitre').textContent = `${JSEM[now.getDay()][0].toUpperCase() + JSEM[now.getDay()].slice(1)} ${court(iso(now))} · départ le ${court(E.debut)}`;
    h += `<div class="libre avec-mascotte"><img class="mascotte" src="/mascotte/mascotte-salut.webp" alt="" width="84" height="84"><h3>Votre plan démarre le lundi ${court(E.debut)}</h3><p>Pensez à faire les courses de la semaine A avant : elles sont prêtes dans l'onglet Courses. La date se change dans les réglages.</p></div>`;
    h += `<h2>Premier repas</h2>${carte(e, 'A', indice('A', 'Lundi', 'Midi'), `Semaine A · Lundi ${court(E.debut)} midi`, true)}${suite(e, 'Lundi soir', 'A', indice('A', 'Lundi', 'Soir'))}`;
  } else if (dow <= 4) {
    const jour = JOURS[dow], midi = indice(s.lettre, jour, 'Midi'), soir = indice(s.lettre, jour, 'Soir');
    if (now.getHours() < 15) {
      h += `<h2>Ce midi</h2>${carte(e, s.lettre, midi, `Semaine ${s.lettre} · ${jour} midi`, true)}${suite(e, 'Ce soir', s.lettre, soir)}`;
    } else {
      const lendemain = dow === 4 ? ajoute(now, 3) : ajoute(now, 1), s2 = semaine(lendemain), j2 = JOURS[(lendemain.getDay() + 6) % 7];
      h += `<h2>Ce soir</h2>${carte(e, s.lettre, soir, `Semaine ${s.lettre} · ${jour} soir`, true)}${suite(e, dow === 4 ? 'Lundi midi' : 'Demain midi', s2.lettre, indice(s2.lettre, j2, 'Midi'))}`;
    }
  } else {
    const lundi = ajoute(now, 7 - dow), s2 = semaine(lundi);
    h += `<div class="libre avec-mascotte"><img class="mascotte" src="/mascotte/mascotte-weekend.webp" alt="" width="84" height="84"><h3>Week-end libre</h3><p>Gardez un vrai repas plaisir, et pour le reste, composez l'assiette à moitié de légumes, un quart de protéines et un quart de féculents.</p></div>`;
    h += `<h2>Lundi midi</h2>${carte(e, s2.lettre, indice(s2.lettre, 'Lundi', 'Midi'), `Semaine ${s2.lettre} · Lundi midi`, true)}${suite(e, 'Lundi soir', s2.lettre, indice(s2.lettre, 'Lundi', 'Soir'))}`;
    h += `<p class="petit">Les courses de la semaine ${s2.lettre} sont prêtes dans l'onglet Courses.</p>`;
  }
  h += `<h2>À savoir</h2>`;
  h += `<details class="info"><summary>Toutes les collations de 10 h</summary><ul class="collations">${COLLATIONS.map((x, i) => `<li>${photoCollation(i)}<span><b>${esc(x[0])}</b><span class="kc">${esc(texteCollation(x[1]))}</span></span></li>`).join('')}</ul><p class="note">Faciles à emporter dans la voiture entre deux patients. Variez selon l'envie.</p></details>`;
  h += `<details class="info"><summary>Energy balls du dimanche</summary><p>12 boules d'environ 85 kcal chacune, 10 minutes de préparation. Elles se gardent 7 jours au frigo.</p><table><tbody><tr><td>Flocons d'avoine</td><td>100 g</td></tr><tr><td>Beurre de cacahuète</td><td>60 g</td></tr><tr><td>Miel</td><td>2 c.s.</td></tr><tr><td>Chocolat noir 70 %, haché</td><td>30 g</td></tr><tr><td>Lait</td><td>2 c.s.</td></tr></tbody></table><p class="note">Tout mélanger à la main, former 12 boules, et laisser 1 h au frigo.</p></details>`;
  h += `<details class="info"><summary>Le dessert du soir, pour les deux</summary><ul><li>Skyr ou fromage blanc, avec 1 c.c. de miel ou des fruits rouges surgelés</li><li>2 carrés de chocolat noir, ou une banane</li><li>Une pomme au four à la cannelle, 3 min au micro-ondes</li></ul><p class="note">Environ 200 kcal pour ${esc(noms(e)[0])} et 150 kcal pour ${esc(noms(e)[1])}. Il est compté dans la journée : ne le sautez pas.</p></details>`;
  h += `<details class="info"><summary>Où passent les calories dans une journée</summary><div class="bars">${JOURNEE.map(([, parts], i) => { const tot = parts.reduce((a, p) => a + p[1], 0); return `<div><span><b>${esc(noms(e)[i])}</b><br>≈ ${tot.toLocaleString('fr-FR')} kcal</span><div class="bar" role="img" aria-label="${esc(parts.map((p) => p[0] + ' ' + p[1]).join(', '))} kcal">${parts.map((p) => `<i style="width:${p[1] / 2400 * 100}%;background:${COULEUR_PART[p[0]] ?? '#5d6070'}">${esc(p[0])} ${p[1]}</i>`).join('')}</div></div>`; }).join('')}</div><p class="note">La marge est là pour se faire plaisir : un goûter après la kettlebell (par exemple banane et tartine de beurre de cacahuète), une bière, un apéro. Elle compte dans le total, pas en plus.</p></details>`;
  h += `<details class="info"><summary>Pourquoi ces chiffres</summary><ul><li><b>Toi</b> (kettlebell tous les jours) : tu dépenses environ 3 000 kcal. À 2 200–2 300, tu devrais perdre autour de 0,7 kg par semaine.</li><li><b>Elle</b> (infirmière libérale, beaucoup debout) : elle dépense environ 2 200 kcal. À 1 700, elle devrait perdre autour de 0,5 kg par semaine.</li><li>Sa portion fait environ 75 % de la tienne. Dans chaque recette, la deuxième colonne le fait pour vous.</li><li>Des protéines à chaque repas (poulet, bœuf 5 %, œufs, thon, skyr) pour garder les muscles et tenir jusqu'au repas suivant.</li></ul></details>`;
  h += `<details class="info"><summary>Pour que ça tienne</summary><ul><li><b>Dimanche, 45 min optionnelles</b> : energy balls, œufs durs (pour le mardi en A, le jeudi et le vendredi en B), salade lavée, carottes râpées, sauce skyr-ail-ciboulette pour 3 jours, et les lentilles en semaine B.</li><li><b>Le week-end reste libre.</b> Gardez un vrai repas plaisir, et pour le reste, composez l'assiette à moitié de légumes, un quart de protéines et un quart de féculents.</li><li>Pesez-vous une fois par semaine, le même jour, à jeun. Regardez la tendance sur 3 ou 4 semaines, pas le chiffre d'un jour.</li><li>Si la faim est forte, rajoutez d'abord des légumes, puis 20 à 30 g de féculents au repas concerné.</li></ul></details>`;
  h += `<p class="note">Les calories et les prix sont des estimations. Ce plan ne remplace pas l'avis d'un médecin ou d'une diététicienne en cas de question de santé.</p>`;
  $('vAujourdhui').innerHTML = h;
}

function vueSemaine(e) {
  const now = new Date(), s = semaine(now), w = semChoix ?? s.lettre, dow = (now.getDay() + 6) % 7;
  $('sousTitre').textContent = 'Du lundi au vendredi, midi et soir';
  let h = `<div class="seg" role="group" aria-label="Choisir la semaine">${['A', 'B'].map((x) => `<button type="button" class="deux-lignes" data-sem="${x}" aria-pressed="${x === w}">Semaine ${x}${x === s.lettre ? '<small>En cours</small>' : ''}</button>`).join('')}</div>`;
  h += JOURS.map((jour, k) => `<div class="jour${w === s.lettre && k === dow ? ' auj' : ''}"><h3>${jour}${w === s.lettre && k === dow ? " · aujourd'hui" : ''}</h3><div class="paire">${carte(e, w, indice(w, jour, 'Midi'), 'Midi')}${carte(e, w, indice(w, jour, 'Soir'), 'Soir')}</div></div>`).join('');
  h += `<p class="note">Toque un plat pour voir sa recette. Les calories sont des estimations pour les portions indiquées.</p>`;
  $('vSemaine').innerHTML = h;
}

/** La semaine affichée dans l'onglet Courses : cette semaine, ou la suivante le week-end et juste avant le départ. */
function semaineCourses() {
  const now = new Date(), dow = (now.getDay() + 6) % 7, avant = Math.round((lire(E.debut) - lundiDe(now)) / (7 * 864e5));
  const decal = coursesDecal ?? (avant === 1 ? 1 : dow >= 5 ? 1 : 0);
  const lundi = ajoute(lundiDe(now), 7 * decal);
  return { decal, lundi, lettre: semaine(lundi).lettre, cle: iso(lundi) + '|' };
}
/** Les articles cochables de la semaine affichée et du placard, avec leur identifiant de coche. */
function articlesCourses() {
  const { lettre, cle } = semaineCourses(), out = [];
  COURSES[lettre].forEach(([g, items], gi) => items.forEach((it, ii) => out.push({ nom: it[0], qte: it[1], rayon: g, id: `${cle}${lettre}-${gi}-${ii}`, placard: false })));
  COURSES.P.forEach(([g, items], gi) => items.forEach((it, ii) => out.push({ nom: it[0], qte: it[1], rayon: g, id: `P|${gi}-${ii}`, placard: true })));
  return out;
}

function vueCourses(e) {
  const now = new Date(), { decal, lundi, cle } = semaineCourses(), s = semaine(lundi), ven = ajoute(lundi, 4);
  $('sousTitre').textContent = `Semaine ${s.lettre} · du ${court(iso(lundi))} au ${court(iso(ven))}`;
  const l0 = semaine(lundiDe(now)).lettre, l1 = semaine(ajoute(lundiDe(now), 7)).lettre;
  let h = `<div class="seg" role="group" aria-label="Choisir la semaine"><button type="button" data-dec="0" aria-pressed="${decal === 0}">Cette semaine · ${l0}</button><button type="button" data-dec="1" aria-pressed="${decal === 1}">Prochaine · ${l1}</button></div>`;
  let tout = 0, reste = 0;
  const liste = (groupes, prefixe) => groupes.map(([g, items], gi) => `<div class="rayon"><h3>${esc(g)}</h3>${items.map((it, ii) => {
    const id = `${prefixe}${gi}-${ii}`, on = !!e.coches[id], p = it[2] || 0;
    tout += p; if (!on) reste += p;
    return `<label class="it"><input type="checkbox" data-coche="${esc(id)}"${on ? ' checked' : ''}><span>${esc(it[0])}${it[1] ? ` <em>· ${esc(it[1])}</em>` : ''}</span>${p ? `<b>${eur(p)}</b>` : ''}</label>`;
  }).join('')}</div>`).join('');
  const corps = liste(COURSES[s.lettre], cle + s.lettre + '-');
  h += `<div class="total"><div><b>${eur(reste)}</b><span class="petit">reste à acheter sur environ ${eur(tout)}</span></div><button type="button" class="btn" data-decocher="${esc(cle)}">Tout décocher</button></div>`;
  h += `<button type="button" class="gros scanbtn" id="btnScan">${ico('codebarres')}Scanner mes articles</button>`;
  h += corps;
  h += `<p class="note">Prix estimés pour un grand Leclerc (marque Repère ou Eco+), ils peuvent varier de quelques euros. Les pommes de terre, les pâtes, le cheddar, le parmesan et les pains burger de la semaine A servent aussi en semaine B : congèle les 2 pains burger restants.</p>`;
  h += `<h2>Le placard de départ</h2><p class="petit">Acheté une fois, environ 30 € au départ, puis quelques euros de temps en temps pour renouveler. Décoche ce qui manque.</p>`;
  h += liste(COURSES.P, 'P|');
  h += `<button type="button" class="btn" data-decocher="P|">Tout décocher dans le placard</button>`;
  $('vCourses').innerHTML = h;
}

/* --- Suivi --- */
function statistiques(e, prof) {
  const pes = e.pesees.filter((p) => p.p === prof.id);
  const depart = prof.depart ?? pes[0]?.kg ?? null, der = pes[pes.length - 1];
  const st = { pes, depart, actuel: der?.kg ?? null, perdu: null, pct: null, rythme: null, reste: null };
  if (der && depart) { st.perdu = depart - der.kg; st.pct = st.perdu / depart * 100; }
  if (der && pes.length > 1) {
    const limite = iso(ajoute(lire(der.date), -28));
    const ref = [...pes].reverse().find((p) => p.date <= limite) ?? pes[0], j = ecart(ref.date, der.date);
    if (j >= 6) st.rythme = (ref.kg - der.kg) / j * 7;
  }
  if (der && prof.objectif) st.reste = der.kg - prof.objectif;
  return st;
}
const signe = (v, u) => (v > 0.04 ? '−' : v < -0.04 ? '+' : '') + un(Math.abs(v)) + u;

function suiviSquelette() {
  $('vSuivi').innerHTML = `
  <div class="profils" id="sProfils"></div>
  <h2>Votre progression</h2>
  <div class="seg" role="group" aria-label="Unité du graphique">
    <button type="button" data-mode="kg">kg</button><button type="button" data-mode="perdu">kg perdus</button><button type="button" data-mode="pct">% perdu</button>
  </div>
  <div class="graphe"><svg id="sGraphe" role="img" aria-label="Graphique des pesées"></svg><div class="legende" id="sLegende"></div></div>
  <h2 id="sFormTitre">Nouvelle pesée</h2>
  <form id="fPesee" class="carte form" autocomplete="off" style="scroll-margin-top:20px">
    <div class="choixP" id="sChoixP" role="group" aria-label="Pour qui"></div>
    <div class="deux"><label>Date<input id="pDate" type="date" required></label><label>Poids (kg)<input id="pKg" inputmode="decimal" required placeholder="ex. 98,4"></label></div>
    <div class="deux"><label>Tour de taille (cm)<input id="pTaille" inputmode="decimal" placeholder="facultatif"></label><label>Note<input id="pNote" maxlength="200" placeholder="facultatif"></label></div>
    <p class="erreur" id="ePesee" role="alert"></p>
    <button class="gros" type="submit" id="pOk">Enregistrer la pesée</button><button class="btn lien" type="button" id="pAnnuler" hidden>Annuler la modification</button>
  </form>
  <h2>Historique</h2>
  <div class="pesees" id="sListe"></div>
  <p class="note">Pesez-vous une fois par semaine, le même jour, à jeun. La ligne en pointillés est la tendance sur les 3 dernières pesées.</p>`;
  $('pDate').value = iso(new Date());
  new ResizeObserver(() => dessiner()).observe($('sGraphe'));
}

function vueSuivi(e) {
  $('sousTitre').textContent = 'Vos pesées, semaine après semaine';
  if (!$('fPesee')) suiviSquelette();
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode));
  $('sProfils').innerHTML = e.profils.map((p, i) => {
    const st = statistiques(e, p);
    return `<div class="profil" style="--c:var(--p${p.id}f)"><div class="profil-haut"><h3>${ico('personne')}${esc(p.nom)}</h3><div class="grosChiffre">${st.actuel ? un(st.actuel) + ' <small>kg</small>' : '—'}</div></div><dl>
      <dt>Départ</dt><dd>${st.depart ? un(st.depart) + ' kg' : '—'}</dd>
      <dt>Perdu</dt><dd>${st.perdu !== null ? signe(st.perdu, ' kg') + ` · ${un(Math.abs(st.pct))} %` : '—'}</dd>
      <dt>Rythme sur 4 semaines</dt><dd>${st.rythme !== null ? signe(st.rythme, ' kg') + ' / semaine' : '—'}</dd>
      <dt>Objectif</dt><dd>${p.objectif ? un(p.objectif) + ' kg' + (st.reste !== null ? (st.reste > 0 ? ` · encore ${un(st.reste)}` : ' · atteint') : '') : '—'}</dd>
    </dl></div>`;
  }).join('');
  $('sChoixP').innerHTML = e.profils.map((p) => `<button type="button" data-qui="${p.id}" style="--c:var(--p${p.id}f)" aria-pressed="${p.id === saisieP}">${esc(p.nom)}</button>`).join('');
  const liste = [...e.pesees].reverse();
  $('sListe').innerHTML = liste.length ? liste.map((x) => {
    const p = e.profils.find((q) => q.id === x.p);
    return `<div class="lp" style="--c:var(--p${x.p})"><span class="pt"></span><div><b>${un(x.kg)} kg</b> · ${esc(p?.nom)}<small>${JSEM[lire(x.date).getDay()]} ${court(x.date)} ${lire(x.date).getFullYear()}${x.taille ? ' · ' + un(x.taille, 0) + ' cm' : ''}${x.note ? ' · ' + esc(x.note) : ''}</small></div><div class="ligne-btn" style="margin:0"><button type="button" class="mini" data-modif="${esc(x.id)}">Modifier</button><button type="button" class="mini" data-suppr="${esc(x.id)}" aria-label="Supprimer">✕</button></div></div>`;
  }).join('') : '<p class="petit">Pas encore de pesée.</p>';
  dessiner();
}

function valeur(st, kg) {
  if (mode === 'kg') return kg;
  if (!st.depart) return null;
  return mode === 'perdu' ? st.depart - kg : (st.depart - kg) / st.depart * 100;
}
function dessiner() {
  const svg = $('sGraphe');
  if (!svg || !E || vue !== 'Suivi') return;
  const e = etat(), W = svg.clientWidth || 320, H = 280, m = { g: 52, d: 14, h: 16, b: 28 };
  const series = e.profils.map((p) => {
    const st = statistiques(e, p);
    const pts = st.pes.map((x) => ({ t: lire(x.date).getTime(), v: valeur(st, x.kg) })).filter((q) => q.v !== null);
    const tend = pts.map((q, i) => { const f = pts.slice(Math.max(0, i - 2), i + 1); return { t: q.t, v: f.reduce((a, b) => a + b.v, 0) / f.length }; });
    const obj = p.objectif ? valeur(st, p.objectif) : null;
    return { p, pts, tend, obj };
  });
  $('sLegende').innerHTML = series.map((s) => `<span style="--c:var(--p${s.p.id})">${esc(s.p.nom)}</span>`).join('') + (series.some((s) => s.obj !== null) ? '<span class="petit">— — objectif</span>' : '');
  const tous = series.flatMap((s) => s.pts);
  if (!tous.length) { svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = `<image href="/mascotte/mascotte-balance.webp" x="${W / 2 - 60}" y="${H / 2 - 122}" width="120" height="120"/><text x="${W / 2}" y="${H / 2 + 24}" text-anchor="middle" fill="var(--soft)" font-size="15" font-weight="600">Ajoutez votre première pesée en dessous.</text>`; return; }
  let t0 = Math.min(...tous.map((q) => q.t)), t1 = Math.max(...tous.map((q) => q.t));
  if (t1 - t0 < 6 * 864e5) { t0 -= 3 * 864e5; t1 += 3 * 864e5; }
  const vs = [...tous.map((q) => q.v), ...series.map((s) => s.obj).filter((v) => v !== null)];
  if (mode !== 'kg') vs.push(0);
  let v0 = Math.min(...vs), v1 = Math.max(...vs);
  const marge = Math.max((v1 - v0) * 0.08, mode === 'pct' ? 0.5 : 1);
  v0 -= marge; v1 += marge;
  const x = (t) => m.g + (t - t0) / (t1 - t0) * (W - m.g - m.d);
  const y = (v) => m.h + (v1 - v) / (v1 - v0) * (H - m.h - m.b);
  const pas = [0.5, 1, 2, 5, 10, 20, 25, 50].find((p) => (v1 - v0) / p <= 5) ?? 100;
  let g = '';
  for (let v = Math.ceil(v0 / pas) * pas; v <= v1; v += pas) {
    g += `<line x1="${m.g}" x2="${W - m.d}" y1="${y(v)}" y2="${y(v)}" stroke="var(--gris)"/><text x="${m.g - 6}" y="${y(v) + 4}" text-anchor="end" font-size="12" fill="var(--soft)">${un(v, pas < 1 ? 1 : 0)}${mode === 'pct' ? ' %' : ''}</text>`;
  }
  g += `<text transform="translate(14 ${(m.h + H - m.b) / 2}) rotate(-90)" text-anchor="middle" font-size="12" fill="var(--soft)">${mode === 'kg' ? 'Poids (kg)' : mode === 'perdu' ? 'Kilos perdus' : '% perdu'}</text>`;
  const dates = [t0, (t0 + t1) / 2, t1];
  dates.forEach((t, i) => { const d = new Date(t); g += `<text x="${x(t)}" y="${H - 8}" text-anchor="${['start', 'middle', 'end'][i]}" font-size="12" fill="var(--soft)">${d.getDate()} ${MOIS[d.getMonth()]}</text>`; });
  const etiq = [], etiqObj = [];
  for (const s of series) {
    const c = `var(--p${s.p.id})`;
    if (s.obj !== null) {
      g += `<line x1="${m.g}" x2="${W - m.d}" y1="${y(s.obj)}" y2="${y(s.obj)}" stroke="${c}" stroke-dasharray="7 5" stroke-width="1.6"/>`;
      let oy = y(s.obj) - 6;
      if (etiqObj.some((v) => Math.abs(v - oy) < 15)) oy = y(s.obj) + 16;
      etiqObj.push(oy);
      g += `<text x="${W - m.d}" y="${oy}" text-anchor="end" font-size="12" font-weight="600" fill="var(--p${s.p.id}T)">Objectif ${esc(s.p.nom)}${mode === 'kg' ? ` (${un(s.p.objectif, 0)} kg)` : ''}</text>`;
    }
    if (s.tend.length > 2) g += `<polyline fill="none" stroke="${c}" stroke-width="2" stroke-dasharray="2 4" opacity=".6" points="${s.tend.map((q) => `${x(q.t)},${y(q.v)}`).join(' ')}"/>`;
    if (s.pts.length > 1) g += `<polyline fill="none" stroke="${c}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" points="${s.pts.map((q) => `${x(q.t)},${y(q.v)}`).join(' ')}"/>`;
    g += s.pts.map((q) => `<circle cx="${x(q.t)}" cy="${y(q.v)}" r="5" fill="${c}" stroke="var(--blanc)" stroke-width="2"/>`).join('');
    const d = s.pts[s.pts.length - 1];
    if (d) {
      let ty = y(d.v) - 9;
      const autre = etiq.find((v) => Math.abs(v - ty) < 16);
      if (autre !== undefined) ty = ty > autre ? autre + 20 : autre - 20;
      if (ty < 12) ty = y(d.v) + 20;
      etiq.push(ty);
      g += `<text x="${Math.min(x(d.t) - 6, W - m.d - 4)}" y="${ty}" text-anchor="end" font-size="14" font-weight="700" fill="var(--p${s.p.id}T)">${un(d.v)}${mode === 'pct' ? ' %' : ''}</text>`;
    }
  }
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = g;
}

function remplirPesee(p) {
  edition = p?.id ?? null;
  saisieP = p?.p ?? saisieP;
  $('pDate').value = p?.date ?? iso(new Date());
  $('pKg').value = p ? String(p.kg).replace('.', ',') : '';
  $('pTaille').value = p?.taille ? String(p.taille).replace('.', ',') : '';
  $('pNote').value = p?.note ?? '';
  $('pAnnuler').hidden = !p;
  $('sFormTitre').textContent = p ? 'Modifier la pesée' : 'Nouvelle pesée';
  $('ePesee').textContent = '';
  dernier = ''; rendre();
}
const decimal = (v) => { const s = String(v).trim().replace(',', '.'); return s === '' ? null : Number(s); };

/* ---------- Recette ---------- */
function ouvrirRecette(cle) {
  const [w, j] = cle.split('-'), r = RECETTES[w][+j], e = etat(), [a, b] = noms(e);
  $('dRecetteCorps').innerHTML = `${photo(w, j, 'recette-photo')}<h2 id="dRecetteTitre" class="recette-titre">${titre(r)}</h2><p class="duree">${ico('horloge')}Semaine ${w} · ${r.d} ${r.s.toLowerCase()} · ${r.t} min</p><div class="duo"><span><em>${ico('personne')}${esc(a)}</em><b>${r.k[0]} kcal</b></span><span><em>${ico('personne')}${esc(b)}</em><b>${r.k[1]} kcal</b></span></div><h2 class="recette-h">Ingrédients</h2>
    <table class="ingredients"><thead><tr><th>Ingrédient</th><th>${esc(a)}</th><th>${esc(b)}</th></tr></thead><tbody>${r.i.map((x) => `<tr><td>${esc(x[0])}</td><td>${esc(x[1])}</td><td>${esc(x[2])}</td></tr>`).join('')}</tbody></table>
    <h2 class="recette-h">Préparation</h2><ol class="etapes">${r.e.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>${r.x ? `<p class="note">${esc(r.x)}</p>` : ''}
    <p class="note">Pour les œufs, le poisson et la viande, les poids sont crus.</p>`;
  $('dRecette').showModal();
  $('dRecette').scrollTop = 0;
}

/* ---------- Thème ---------- */
function appliquerTheme(choix) {
  const r = document.documentElement;
  if (choix === 'clair') r.dataset.theme = 'light'; else if (choix === 'sombre') r.dataset.theme = 'dark'; else delete r.dataset.theme;
  const sombre = choix === 'sombre' || (choix !== 'clair' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelectorAll('meta[name=theme-color]').forEach((m) => { m.content = sombre ? '#171717' : '#F7F7F7'; });
  document.querySelectorAll('[data-theme-choix]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.themeChoix === choix));
}
appliquerTheme(LS.get('mm-theme', 'auto'));
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => appliquerTheme(LS.get('mm-theme', 'auto')));

/* ---------- Réglages ---------- */
function ouvrirReglages() {
  const e = etat();
  $('reglProfils').innerHTML = e.profils.map((p) => `<fieldset class="carte form" style="border-top:6px solid var(--p${p.id}f)"><label>Prénom<input id="g${p.id}Nom" maxlength="30" value="${esc(p.nom)}"></label><label>Poids de départ (kg)<input id="g${p.id}Dep" inputmode="decimal" value="${p.depart ? String(p.depart).replace('.', ',') : ''}" placeholder="1re pesée"></label><label>Objectif (kg)<input id="g${p.id}Obj" inputmode="decimal" value="${p.objectif ? String(p.objectif).replace('.', ',') : ''}" placeholder="facultatif"></label></fieldset>`).join('');
  $('gDebut').value = e.debut;
  appliquerTheme(LS.get('mm-theme', 'auto'));
  $('eReglages').textContent = '';
  $('dReglages').showModal();
}

function deconnecter(message) {
  foyer = null; E = null; file = [];
  ['mm-foyer', 'mm-etat', 'mm-file'].forEach(LS.del);
  $('appli').hidden = true; $('accueil').hidden = false;
  if (message) { toast(message); }
}

/* ---------- Affichage ---------- */
function rendre() {
  if (!E || !foyer) return;
  const e = etat(), cle = JSON.stringify([vue, semChoix, coursesDecal, mode, saisieP, e, new Date().getHours() < 15, iso(new Date())]);
  if (cle === dernier) return;
  dernier = cle;
  $('titreVue').textContent = VUES[vue].titre;
  $('titrePage').dataset.c = VUES[vue].c;
  for (const v of Object.keys(VUES)) $('v' + v).hidden = v !== vue;
  document.querySelectorAll('.onglets button').forEach((b) => { if (b.dataset.vue === vue) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  ({ Aujourdhui: vueAujourdhui, Semaine: vueSemaine, Courses: vueCourses, Suivi: vueSuivi })[vue](e);
}
function montrerAppli() { $('accueil').hidden = true; $('appli').hidden = false; dernier = ''; rendre(); window.scrollTo(0, 0); }

/* ---------- Événements ---------- */
document.querySelector('.onglets').addEventListener('click', (ev) => {
  const b = ev.target.closest('button[data-vue]'); if (!b) return;
  vue = b.dataset.vue; LS.set('mm-vue', vue); semChoix = null; coursesDecal = null;
  window.scrollTo(0, 0); rendre();
});
document.addEventListener('click', (ev) => {
  const t = ev.target.closest('button'); if (!t) return;
  const d = t.dataset;
  if (d.r) ouvrirRecette(d.r);
  else if (d.sem) { semChoix = d.sem; rendre(); }
  else if (d.dec) { coursesDecal = +d.dec; rendre(); }
  else if (d.decocher) agir({ t: 'decocher', prefixe: d.decocher });
  else if (d.mode) { mode = d.mode; LS.set('mm-mode', mode); dernier = ''; rendre(); }
  else if (d.qui) { saisieP = d.qui; rendre(); }
  else if (d.modif) { const p = etat().pesees.find((x) => x.id === d.modif); if (p) { remplirPesee(p); $('fPesee').scrollIntoView({ block: 'center' }); } }
  else if (d.suppr) { const p = etat().pesees.find((x) => x.id === d.suppr); if (p && confirm(`Supprimer la pesée du ${court(p.date)} (${un(p.kg)} kg) ?`)) { agir({ t: 'supprimer', id: p.id }); if (edition === p.id) remplirPesee(null); toast('Pesée supprimée'); } }
  else if (d.themeChoix) { LS.set('mm-theme', d.themeChoix); appliquerTheme(d.themeChoix); dernier = ''; rendre(); }
  else if ('fermer' in d) t.closest('dialog').close();
});
document.addEventListener('change', (ev) => {
  const c = ev.target; if (!c.dataset?.coche) return;
  agir({ t: 'coche', id: c.dataset.coche, on: c.checked });
});
document.addEventListener('submit', (ev) => {
  if (ev.target.id !== 'fPesee') return;
  ev.preventDefault();
  const kg = decimal($('pKg').value), taille = decimal($('pTaille').value), date = $('pDate').value;
  if (!date) return void ($('ePesee').textContent = 'Choisis une date.');
  if (!(kg >= 30 && kg <= 300)) return void ($('ePesee').textContent = 'Le poids doit être entre 30 et 300 kg.');
  if (taille !== null && !(taille >= 40 && taille <= 250)) return void ($('ePesee').textContent = 'Le tour de taille doit être entre 40 et 250 cm.');
  const id = edition ?? 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  agir({ t: 'pesee', id, p: saisieP, date, kg: Math.round(kg * 10) / 10, taille: taille === null ? null : Math.round(taille * 10) / 10, note: $('pNote').value.trim().slice(0, 200) });
  toast(edition ? 'Pesée modifiée' : 'Pesée enregistrée');
  remplirPesee(null);
});
document.addEventListener('click', (ev) => { if (ev.target.id === 'pAnnuler') remplirPesee(null); });
document.querySelectorAll('dialog').forEach((dlg) => dlg.addEventListener('click', (ev) => { if (ev.target === dlg) dlg.close(); }));

$('btnReglages').addEventListener('click', ouvrirReglages);
$('fReglages').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const e = etat();
  for (const p of e.profils) {
    const nom = $(`g${p.id}Nom`).value.trim().slice(0, 30) || p.nom, depart = decimal($(`g${p.id}Dep`).value), objectif = decimal($(`g${p.id}Obj`).value);
    if ((depart !== null && !(depart >= 30 && depart <= 300)) || (objectif !== null && !(objectif >= 30 && objectif <= 300))) { $('eReglages').textContent = 'Les poids doivent être entre 30 et 300 kg.'; return; }
    if (nom !== p.nom || depart !== p.depart || objectif !== p.objectif) agir({ t: 'profil', id: p.id, nom, depart, objectif });
  }
  const v = $('gDebut').value;
  if (v) { const l = iso(lundiDe(lire(v))); if (l !== e.debut) agir({ t: 'debut', date: l }); }
  $('dReglages').close();
  toast('Réglages enregistrés');
});
$('btnExport').addEventListener('click', () => {
  const e = etat(), blob = new Blob([JSON.stringify({ exporteLe: new Date().toString(), profils: e.profils, debut: e.debut, pesees: e.pesees }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `menu-minceur-${iso(new Date())}.json`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
});
$('btnQuitter').addEventListener('click', () => {
  if (!confirm('Déconnecter ce téléphone ? Vos données restent sur le serveur : il suffira de retaper le code foyer.')) return;
  $('dReglages').close(); deconnecter();
});

/* Accueil */
function ongletAccueil(creer) {
  $('ongCreer').setAttribute('aria-pressed', creer); $('ongRejoindre').setAttribute('aria-pressed', !creer);
  $('fCreer').hidden = !creer; $('fRejoindre').hidden = creer;
}
$('ongCreer').addEventListener('click', () => ongletAccueil(true));
$('ongRejoindre').addEventListener('click', () => ongletAccueil(false));
{ const now = new Date(), dow = (now.getDay() + 6) % 7; $('cDebut').value = iso(dow >= 4 ? ajoute(lundiDe(now), 7) : lundiDe(now)); }
$('fCreer').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const code = $('cCode').value, err = $('eCreer');
  if (code.trim().length < 8) return void (err.textContent = 'Le code doit faire au moins 8 caractères.');
  if (code !== $('cCode2').value) return void (err.textContent = 'Les deux codes ne sont pas identiques.');
  err.textContent = '';
  const h = await empreinte(code), debut = iso(lundiDe(lire($('cDebut').value)));
  try {
    E = await api(h, '/creer', { noms: [$('cNomA').value, $('cNomB').value], debut });
    foyer = h; LS.set('mm-foyer', h); LS.set('mm-etat', E); file = []; LS.set('mm-file', file);
    vue = 'Aujourdhui'; montrerAppli(); toast('Foyer créé ! Connecte l’autre téléphone avec le même code.');
  } catch (e) {
    err.textContent = e.status === 409 ? 'Ce code est déjà utilisé par un foyer : choisis-en un autre, ou utilise « Rejoindre ».' : 'Impossible de joindre le serveur. Vérifie la connexion et réessaie.';
  }
});
$('fRejoindre').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const err = $('eRejoindre'); err.textContent = '';
  const h = await empreinte($('rCode').value);
  try {
    E = await api(h);
    foyer = h; LS.set('mm-foyer', h); LS.set('mm-etat', E); file = []; LS.set('mm-file', file);
    montrerAppli(); toast('Bienvenue dans le foyer !');
  } catch (e) {
    err.textContent = e.status === 404 ? 'Code inconnu. Vérifie-le, majuscules et espaces compris.' : 'Impossible de joindre le serveur. Vérifie la connexion et réessaie.';
  }
});

/* Ce dont le scanner (scan.js) a besoin */
window.PoidsChiche = { etat: () => etat(), agir, toast, articlesCourses, semaineCourses, esc, rendre: () => { dernier = ''; rendre(); } };

/* Démarrage */
if (foyer && E) { montrerAppli(); void synchro(); }
else { $('accueil').hidden = false; if (foyer) void synchro().then(() => E && montrerAppli()); }
setInterval(() => { void synchro(); }, 15_000);
setInterval(() => rendre(), 60_000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) void synchro(); });
addEventListener('online', () => void vider());
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
}
