import '@fontsource-variable/overpass/wght.css';
import './style.css';
import { Vuecarte, initiales } from './carte.ts';
import { CARBURANTS, plein, type Carburant, type Resultat, type Station, type Vehicule } from './carburant.ts';
import { garder, h, svg } from './dom.ts';
import { duree, euros, heure, ilYA, km, prixLitre } from './format.ts';
import { distance, projeter, type Point } from './geo.ts';
import { Guide, estArrivee, type Avancee, type Fix } from './guidage.ts';
import { fleche, ic, marque } from './icones.ts';
import { calculer, ErreurRoute, type Lieu, type Manoeuvre, type Route } from './itineraire.ts';
import { chercher } from './lieux.ts';
import { Liaison } from './liaison.ts';
import { memoire } from './memoire.ts';
import { Position } from './position.ts';
import { basculer, dire, estMuet, eveiller, taire } from './voix.ts';
import { estCode, joli, normaliser, nouveauCode, PHRASES, SIGNAUX, type Endroit, type Membre, type Phrase, type TypeSignal, type Vue } from '../shared/protocole.ts';
import qrcode from 'qrcode-generator';

// ─────────── État ───────────
type Choix = 'rapide' | 'gratuit';
let mode: 'accueil' | 'apercu' | 'guidage' | 'arrivee' = 'accueil';
let depart: Lieu | null = null;
let dest: Lieu | null = null;
let arrets: Lieu[] = [];
let choix: Choix = 'rapide';
let routes: Partial<Record<Choix, Route>> = {};
let calcul: { etat: 'repos' | 'cours' | 'erreur'; msg?: string } = { etat: 'repos' };
let guide: Guide | null = null;
let avancee: Avancee | null = null;
let essence: { etat: 'repos' | 'cours' | 'ok' | 'erreur'; r?: Resultat; verifie?: boolean } = { etat: 'repos' };
let annule = new AbortController(), annuleEssence = new AbortController();
let voiture: Vehicule = memoire.voiture() ?? { carburant: 'gazole', conso: 6.5, litres: 40, autonomie: null, detourMax: 10 };
let voitureReglee = memoire.voiture() !== null;

const app = document.getElementById('app')!;
const panneau = h('div.panneau', { hidden: true }), feuille = h('section.feuille', { 'aria-label': 'Trajet' }), flottants = h('div.flottants'), bulles = h('div.bulles', { role: 'status', 'aria-live': 'polite' });
app.append(panneau, flottants, bulles, feuille);

const carte = new Vuecarte({
  lache: () => boutons(),
  appui: (p) => { if (mode === 'accueil' || mode === 'apercu') void choisir({ ...p, nom: 'Point sur la carte', detail: `${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}` }); },
  panne: () => bulle('Le fond de carte ne charge pas. L’itinéraire et le guidage marchent quand même.'),
});
const position = new Position(surPosition, (refus) => { if (refus) { if (mode === 'accueil') rendre(); else if (mode === 'apercu' && !depart) rendre(); } });
const liaison = new Liaison({ vue: surVue, phrase: surPhrase, fin: surFin, etat: () => { boutons(); rafraichirConvoi(); } }, () => dest && enEndroit(dest));
const enEndroit = (l: Lieu): Endroit => ({ nom: l.nom.slice(0, 80), lat: l.lat, lon: l.lon });
const origine = (): Point | null => depart ?? position.dernier;
const route = (): Route | null => routes[choix] ?? null;

// ─────────── Bulles d'information ───────────
function bulle(texte: string, action?: { nom: string; faire: () => void }, ms = action ? 15_000 : 5000) {
  const b = h('div.bulle', h('p', texte), action && h('button', { type: 'button', onclick: () => { b.remove(); action.faire(); } }, action.nom), h('button.croix', { type: 'button', 'aria-label': 'Fermer', onclick: () => b.remove() }, ic('fermer')));
  while (bulles.children.length > (mode === 'guidage' ? 0 : 1)) bulles.firstChild!.remove();
  bulles.append(b); setTimeout(() => b.remove(), ms);
}
// ─────────── Fenêtres ───────────
function fenetre(titre: string, contenu: Node[], o: { classe?: string; ferme?: () => void } = {}): HTMLDialogElement {
  const d = h<'dialog'>(`dialog.fenetre${o.classe ? `.${o.classe}` : ''}`, { 'aria-label': titre }, h('header', h('h2', titre), h('button.rond', { type: 'button', 'aria-label': 'Fermer', onclick: () => d.close() }, ic('fermer'))), h('div.corps', contenu));
  d.addEventListener('close', () => { d.remove(); o.ferme?.(); });
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  app.append(d); d.showModal();
  return d;
}

// ─────────── Recherche ───────────
function ouvrirRecherche(titre: string, choisi: (l: Lieu) => void) {
  const liste = h('ul.lieux'), etat = h('p.note'); let ctrl = new AbortController(), minuteur: number | undefined;
  const montrer = (l: Lieu[], icone: 'horloge' | 'drapeau') => liste.replaceChildren(...l.map((x) => h('li', h('button', { type: 'button', onclick: () => { d.close(); choisi(x); } }, ic(icone), h('span', h('b', x.nom), x.detail && h('small', x.detail))))));
  const champ = h<'input'>('input#recherche', { type: 'search', placeholder: 'Ville, adresse, lieu…', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'search', 'aria-label': titre, oninput: () => {
    clearTimeout(minuteur); ctrl.abort(); ctrl = new AbortController();
    const q = champ.value.trim(), s = ctrl.signal;
    if (q.length < 3) { vide(); return; }
    minuteur = window.setTimeout(async () => {
      try { const l = await chercher(q, position.dernier, s); if (s.aborted) return; montrer(l, 'drapeau'); etat.textContent = l.length ? '' : `Rien trouvé pour « ${q} ». Essaie avec la ville.`; }
      catch { if (!s.aborted) { liste.replaceChildren(); etat.textContent = 'La recherche ne répond pas. Vérifie ta connexion, puis réessaie.'; } }
    }, 280);
  } });
  const vide = () => { const r = memoire.recents(); montrer(r, 'horloge'); etat.replaceChildren(r.length ? h('button.lien', { type: 'button', onclick: () => { memoire.oublierRecents(); vide(); } }, 'Effacer les lieux récents') : 'Tu peux aussi rester appuyé sur la carte pour choisir un point.'); };
  const d = fenetre(titre, [h('label.champ', ic('loupe'), champ), liste, etat], { classe: 'haute' });
  vide(); champ.focus();
}

// ─────────── Itinéraire ───────────
async function choisir(l: Lieu) {
  if (l.nom !== 'Point sur la carte') memoire.retenir(l);
  dest = l; arrets = []; choix = 'rapide'; mode = 'apercu';
  await tracer();
}
async function tracer() {
  annule.abort(); annule = new AbortController(); annuleEssence.abort(); const s = annule.signal;
  routes = {}; essence = { etat: 'repos' }; montrerStations();
  const o = origine();
  if (!dest) return;
  if (!o) { calcul = { etat: 'repos' }; position.demarrer(); carte.tracer([]); marquer(); carte.aller(dest, 11); rendre(); return; }
  calcul = { etat: 'cours' }; rendre(); marquer();
  try {
    const pts = [o, ...arrets, dest];
    routes.rapide = await calculer(pts, {}, s);
    calcul = { etat: 'repos' }; dessiner(); rendre(); cadrer();
    if (routes.rapide.peage > 500) {
      const g = await calculer(pts, { sansPeage: true }, s).catch(() => null);
      if (s.aborted) return;
      if (g && g.peage < routes.rapide.peage - 500) { routes.gratuit = g; dessiner(); rendre(); }
    }
  } catch (e) { if (s.aborted) return; calcul = { etat: 'erreur', msg: e instanceof ErreurRoute ? e.message : 'Impossible de calculer cet itinéraire. Réessaie.' }; if (!(e instanceof ErreurRoute)) console.error(e); rendre(); }
}
function dessiner() { const autre = routes[choix === 'rapide' ? 'gratuit' : 'rapide']; carte.tracer(route()?.ligne ?? [], mode === 'apercu' ? autre?.ligne : []); }
function marquer() { carte.but([...(dest ? [{ nom: dest.nom, p: dest, arret: false }] : []), ...arrets.map((a) => ({ nom: a.nom, p: a, arret: true }))]); }
const cadrer = () => { const r = route(); if (r) requestAnimationFrame(() => carte.cadrer(r.ligne, feuille.offsetHeight)); };
function fermerApercu() {
  annule.abort(); annuleEssence.abort(); mode = 'accueil'; dest = null; depart = null; arrets = []; routes = {}; calcul = { etat: 'repos' }; essence = { etat: 'repos' };
  carte.tracer([]); marquer(); montrerStations(); rendre();
}

// ─────────── Plein intelligent ───────────
function reglerVoiture(ensuite?: () => void) {
  const v = { ...voiture };
  const nombre = (nom: string, unite: string, cle: 'conso' | 'litres' | 'autonomie', min: number, max: number, aide?: string) => h('label.reglage', h('span', nom, aide && h('small', aide)), h('span.saisie', h('input', { type: 'text', inputmode: 'decimal', value: v[cle] === null ? '' : String(v[cle]).replace('.', ','), placeholder: cle === 'autonomie' ? 'plein' : '', oninput: (e: Event) => { const t = (e.target as HTMLInputElement).value.replace(',', '.').trim(), n = Number(t); if (cle === 'autonomie' && !t) v.autonomie = null; else if (t && n >= min && n <= max) v[cle] = n; } }), unite));
  const puces = h('div.puces', { role: 'group', 'aria-label': 'Carburant' }), detours = h('div.puces', { role: 'group', 'aria-label': 'Détour maximum' });
  const peindre = () => {
    puces.replaceChildren(...(Object.keys(CARBURANTS) as Carburant[]).map((c) => h('button', { type: 'button', 'aria-pressed': String(v.carburant === c), onclick: () => { v.carburant = c; peindre(); } }, CARBURANTS[c])));
    detours.replaceChildren(...[5, 10, 20].map((n) => h('button', { type: 'button', 'aria-pressed': String(v.detourMax === n), onclick: () => { v.detourMax = n; peindre(); } }, `${n} min`)));
  };
  peindre();
  const d = fenetre('Ma voiture', [h('h3', 'Carburant'), puces, nombre('À mettre dans le réservoir', 'litres', 'litres', 5, 150), nombre('Consommation', 'L / 100 km', 'conso', 2, 30), nombre('Autonomie restante', 'km', 'autonomie', 10, 1500, 'Pour ne proposer que des stations atteignables'), h('h3', 'Détour maximum'), detours,
    h('button.principal', { type: 'button', onclick: () => { voiture = v; voitureReglee = true; memoire.garderVoiture({ ...v, autonomie: null }); d.close(); ensuite?.(); } }, ensuite ? 'Trouver la meilleure station' : 'Enregistrer')]);
}
async function chercherPlein(r: Route, sansPeage: boolean) {
  annuleEssence.abort(); annuleEssence = new AbortController(); const s = annuleEssence.signal;
  essence = { etat: 'cours' }; rendreEssence();
  try {
    const x = await plein(r, voiture, { signal: s, sansPeage, suivi: (p) => { if (!s.aborted) { essence = { etat: 'cours', r: p }; montrerStations(); rendreEssence(); } } });
    if (s.aborted) return;
    essence = { etat: 'ok', r: x, verifie: true };
  } catch (e) { if (s.aborted) return; console.error(e); essence = { etat: 'erreur' }; }
  montrerStations(); rendreEssence();
}
function montrerStations() {
  const l = essence.r?.stations ?? [];
  carte.stations(arrets.length || mode === 'guidage' && !dialogueStations ? [] : l.map((s, i) => ({ id: s.id, p: s, prix: prixLitre(s.prix), meilleure: i === 0 && essence.etat === 'ok', clic: () => carte.aller(s, 14) })));
}
const lieuStation = (s: Station): Lieu => ({ nom: s.autoroute ? `Station autoroute, ${s.ville}` : `Station, ${s.ville}`, detail: s.adresse, lat: s.lat, lon: s.lon });
function economie(r: Resultat): string | null {
  const s = r.stations[0]; if (!s) return null;
  const auto = r.autoroute !== null && !s.autoroute ? r.autoroute * voiture.litres - s.cout : 0, moy = r.moyenne * voiture.litres - s.cout;
  return auto > 1 ? `${euros(auto)} de moins que sur l’autoroute, détour compris` : moy > 0.5 ? `${euros(moy)} de moins que la moyenne sur ta route, détour compris` : null;
}
let zoneEssence = h('div'), dialogueStations = false;
function rendreEssence() { zoneEssence.replaceChildren(...contenuEssence()); }
function contenuEssence(): Node[] {
  const lancer = () => { const r = mode === 'guidage' ? resteRoute() : route(); if (r) void chercherPlein(r, choix === 'gratuit'); };
  const demarrer = () => (voitureReglee ? lancer() : reglerVoiture(lancer));
  const resume = h('button.lien', { type: 'button', onclick: () => reglerVoiture(essence.etat === 'repos' ? undefined : lancer) }, `${CARBURANTS[voiture.carburant]}, ${voiture.litres} L`);
  const tete = h('div.titre-section', h('h3', 'Plein intelligent'), voitureReglee && resume);
  if (essence.etat === 'repos') return [tete, h('button.secondaire', { type: 'button', id: 'trouver-plein', onclick: demarrer }, ic('pompe'), 'Trouver le plein le moins cher')];
  if (essence.etat === 'erreur') return [tete, h('p.note', 'Les prix officiels ne répondent pas pour le moment.'), h('button.secondaire', { type: 'button', onclick: lancer }, 'Réessayer')];
  const r = essence.r, l = r?.stations ?? [], eco = essence.etat === 'ok' && r ? economie(r) : null;
  if (essence.etat === 'ok' && !l.length) return [tete, h('p.note', r!.nombre ? `Aucune des ${r!.nombre} stations de ta route ne respecte tes réglages (détour, autonomie).` : `Aucune station avec ${CARBURANTS[voiture.carburant]} trouvée sur ta route.`), h('button.secondaire', { type: 'button', onclick: () => reglerVoiture(lancer) }, 'Changer mes réglages')];
  return garder(tete,
    essence.etat === 'cours' && h('p.note.attente', r ? `${r.nombre} stations sur ta route. Vérification des détours…` : 'Lecture des prix officiels…'),
    eco && h('p.economie', eco),
    h('ol.stations', l.map((s, i) => h('li', { class: i === 0 && essence.etat === 'ok' ? 'top' : '' },
      h('div.prix', h('b', prixLitre(s.prix)), h('small', `${euros(s.cout)} le plein`)),
      h('div.ou', h('b', s.ville), h('small', `à ${km(s.s)}, ${s.reel ? (s.detourS < 45 ? 'sans détour' : `+${duree(s.detourS)}`) : 'détour à vérifier'}${s.autoroute ? ', sur l’autoroute' : ''}`), h('small', `${s.adresse}, prix ${ilYA(Date.now() - s.maj)}`)),
      h('button', { type: 'button', disabled: essence.etat !== 'ok', 'aria-label': `S’arrêter à ${s.ville}`, onclick: () => ajouterArret(lieuStation(s)) }, 'Y passer')))),
  );
}
function ajouterArret(l: Lieu) {
  arrets = [l]; document.querySelectorAll('dialog').forEach((d) => d.close());
  if (mode === 'guidage') { void recalculer('Arrêt ajouté'); marquer(); } else void tracer();
  if (liaison.code && liaison.vue && liaison.vue.membres.length > 1) bulle('Arrêt ajouté à ton trajet.', { nom: 'Le proposer au convoi', faire: () => { liaison.envoyer({ t: 'arret', e: enEndroit(l) }); bulle('Arrêt proposé au convoi.'); } });
}
/** Le bout de route qui reste à faire, pour chercher une station en roulant. */
function resteRoute(): Route | null {
  const r = guide?.route, a = avancee; if (!r || !a) return null;
  const i = Math.max(1, r.cumul.findIndex((c) => c > a.s)), ligne = [{ lat: a.lat, lon: a.lon }, ...r.ligne.slice(i)], cumul = [0, ...r.cumul.slice(i).map((c) => c - a.s)];
  return { ...r, ligne, cumul, longueur: a.reste, temps: a.resteS, etapes: [], manoeuvres: r.manoeuvres.filter((m) => m.s >= a.s) };
}

// ─────────── Guidage ───────────
let arretsFaits = 0, dernierRecalcul = 0, recalcule = false, dernierEnvoi = 0;
function demarrer(simule: boolean) {
  const r = route(); if (!r) return;
  annule.abort(); annuleEssence.abort(); essence = { etat: 'repos' };
  mode = 'guidage'; guide = new Guide(r); avancee = null; arretsFaits = 0; dernierRecalcul = 0;
  dessiner(); montrerStations(); carte.suivre = true; void eveiller(true);
  if (simule) position.simuler(r); else { position.demarrer(); if (position.dernier) surPosition(position.dernier); }
  rendre();
}
function arreter() {
  guide = null; avancee = null; position.arreterSimulation(); taire(); void eveiller(false); carte.suivre = false;
  panneau.hidden = true; partager(true);
}
async function recalculer(msg = 'Nouvel itinéraire') {
  const f = position.dernier; if (!f || !dest || recalcule || !guide) return;
  recalcule = true; dernierRecalcul = Date.now();
  try {
    const g = guide, r = await calculer([f, ...arrets, dest], { sansPeage: choix === 'gratuit', cap: f.cap !== null && (f.vitesse ?? 0) > 3 ? f.cap : undefined });
    if (guide !== g) return;
    routes = { [choix]: r }; guide = new Guide(r); arretsFaits = 0; dessiner(); marquer(); bulle(msg);
    if (position.simulation) position.simuler(r, position.simulation.facteur); else surPosition(position.dernier ?? f);
  } catch { bulle('Pas de réseau : je recalcule dès que possible.'); } finally { recalcule = false; }
}
function surPosition(f: Fix) {
  if (mode === 'guidage' && guide) {
    const a = (avancee = guide.avancer(f));
    const net = !a.horsRoute && a.ecart < 40;
    carte.placer(net ? { ...f, lat: a.lat, lon: a.lon } : f, { guidage: true, cap: net ? a.cap : f.cap, bas: feuille.offsetHeight + 20, duree: position.simulation ? 500 : 1000 });
    if (a.dire) dire(a.dire);
    if (arrets.length && a.etapesFaites > arretsFaits && a.etapesFaites <= arrets.length) { arretsFaits = a.etapesFaites; bulle(`Tu es à ton arrêt : ${arrets[arretsFaits - 1].nom}.`); }
    // Une fois l'arrêt atteint, un recalcul ne doit pas y ramener.
    if (a.horsRoute && Date.now() - dernierRecalcul > 10_000 && !position.simulation) { if (arretsFaits) { arrets = arrets.slice(arretsFaits); arretsFaits = 0; } void recalculer(); }
    majGuidage(a, f);
    if (a.arrive) { arreter(); mode = 'arrivee'; if (liaison.code) liaison.envoyer({ t: 'phrase', k: 'arrive' }); rendre(); boutons(); }
  } else {
    const premiere = !carte.suivre && mode === 'accueil' && !dejaCentre;
    if (premiere) { dejaCentre = true; carte.aller(f, 13); }
    carte.placer(f, { guidage: false, cap: f.cap, bas: feuille.offsetHeight, duree: 800 });
    if (mode === 'apercu' && !depart && !route() && calcul.etat === 'repos') void tracer();
    if (premiere) rendre();
  }
  partager();
}
/** Envoie ma position au convoi, au plus toutes les 2,5 secondes. */
function partager(tout = false) {
  const f = position.dernier;
  if (!f || !liaison.enLigne || (!tout && Date.now() - dernierEnvoi < 2500)) return;
  dernierEnvoi = Date.now();
  liaison.envoyer({ t: 'pos', pos: { lat: f.lat, lon: f.lon, cap: avancee?.cap ?? f.cap, vitesse: f.vitesse, reste: avancee?.reste ?? null, arrivee: avancee ? Date.now() + avancee.resteS * 1000 : null } });
}
// À l'arrêt, le téléphone ne signale plus de nouvelle position : on la renvoie quand même.
setInterval(() => { if (Date.now() - dernierEnvoi > 9000) partager(); }, 3000);
let dejaCentre = false;

/** « A 7 » → cartouche rouge, « D 906 » → jaune, « E 15 » → vert : les couleurs des panneaux français. */
const REF = /^([ANDEMC])\s?(\d+[A-Za-z]*)$/;
function rues(l: string[]): Node[] {
  return l.slice(0, 3).map((r) => { const m = r.match(REF); return m ? h(`span.cartouche.${m[1]}`, `${m[1]} ${m[2]}`) : h('span.rue', r); });
}
const G = { fleche: h('div.p-fleche'), dans: h('b.p-dans'), noms: h('div.p-noms'), vers: h('div.p-vers'), puis: h('div.p-puis'), arrivee: h('b'), duree: h('b'), reste: h('b'), vitesse: h('div.vitesse', h('b', '0'), h('small', 'km/h')) };
let derniereManoeuvre: Manoeuvre | null = null;
function majGuidage(a: Avancee, f: Fix) {
  const m = a.prochaine;
  if (panneau.hidden || derniereManoeuvre !== m) {
    derniereManoeuvre = m;
    const refs = m.rues.map((r) => r.match(REF)?.[1]), fond = estArrivee(m) ? 'bleu' : refs.includes('A') ? 'bleu' : refs.includes('N') ? 'vert' : 'blanc';
    panneau.className = `panneau ${fond}`; panneau.hidden = false;
    G.fleche.replaceChildren(fleche(m.type));
    if (m.type === 26 && m.rondPoint) G.fleche.append(h('span.sortie-rp', String(m.rondPoint)));
    G.noms.replaceChildren(...(m.sortie ? [h('span.sortie', `Sortie ${m.sortie}`)] : []), ...(estArrivee(m) ? [h('span.rue', a.reste - a.dans < 60 ? dest?.nom ?? 'Arrivée' : arrets[0]?.nom ?? 'Arrêt')] : m.rues.length ? rues(m.rues) : m.vers ? [] : [h('span.rue', m.texte)]));
    G.vers.textContent = (m.vers ?? '').split(', ').filter((v) => v && !m.rues.includes(v)).join(', ');
    panneau.replaceChildren(h('div.p-cadre', G.fleche, h('div.p-texte', G.dans, G.noms, G.vers)), G.puis);
  }
  G.dans.textContent = a.horsRoute ? 'Hors itinéraire' : km(a.dans);
  const n = a.suivante, vite = n && n.s - m.s < 400;
  G.puis.hidden = !vite; if (vite) G.puis.replaceChildren('puis', fleche(n.type));
  G.arrivee.textContent = heure(Date.now() + a.resteS * 1000); G.duree.textContent = duree(a.resteS); G.reste.textContent = km(a.reste);
  G.vitesse.firstElementChild!.textContent = String(Math.round((f.vitesse ?? 0) * 3.6));
}

// ─────────── Convoi ───────────
let dialogueConvoi: HTMLDialogElement | null = null;
function rafraichirConvoi() { if (dialogueConvoi) dialogueConvoi.querySelector('.corps')!.replaceChildren(...contenuConvoi()); }
function ouvrirConvoi() { dialogueConvoi = fenetre('Convoi', contenuConvoi(), { classe: 'haute', ferme: () => { dialogueConvoi = null; } }); }
const lienConvoi = (code: string) => `${location.origin}/#c=${code}`;
function rejoindre(code: string, m: 'cree' | 'lien' | 'code') {
  const entrer = () => { liaison.rejoindre(code, m); position.demarrer(); boutons(); rafraichirConvoi(); if (!dialogueConvoi) ouvrirConvoi(); };
  if (memoire.profil().nom) entrer(); else demanderNom(entrer);
}
function demanderNom(ensuite: () => void) {
  const p = memoire.profil(); let couleur = p.couleur;
  const choixCouleur = h('div.couleurs', { role: 'group', 'aria-label': 'Couleur' });
  const peindre = () => choixCouleur.replaceChildren(...Array.from({ length: 8 }, (_, i) => h(`button.c${i}`, { type: 'button', 'aria-label': `Couleur ${i + 1}`, 'aria-pressed': String(i === couleur), onclick: () => { couleur = i; peindre(); } })));
  peindre();
  const champ = h<'input'>('input#prenom', { type: 'text', maxlength: 16, value: p.nom, autocomplete: 'given-name', placeholder: 'Ton prénom', 'aria-label': 'Ton prénom' });
  const d = fenetre('Ta voiture dans le convoi', [h('label.champ', champ), choixCouleur, h('p.note', 'Ta position ne sera visible que par les membres du convoi. Elle s’efface dès que tu le quittes.'), h('button.principal', { type: 'button', id: 'valider-nom', onclick: () => { const nom = champ.value.trim(); if (!nom) { champ.focus(); return; } memoire.garderProfil({ nom, couleur }); d.close(); ensuite(); } }, 'Continuer')]);
  champ.focus();
}
function contenuConvoi(): Node[] {
  const code = liaison.code;
  if (!code) {
    const champ = h<'input'>('input#code', { type: 'text', placeholder: 'Code du convoi', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', maxlength: 11, 'aria-label': 'Code du convoi' });
    return [h('p', 'Voyez-vous sur la carte, choisissez une pause commune et prévenez-vous d’un danger.'),
      h('button.principal', { type: 'button', id: 'creer-convoi', onclick: () => rejoindre(nouveauCode(), 'cree') }, 'Créer un convoi'),
      h('form.rejoindre', { onsubmit: (e: Event) => { e.preventDefault(); const c = normaliser(champ.value); if (estCode(c)) rejoindre(c, 'code'); else bulleFenetre('Le code fait 8 caractères, par exemple KZT4-8MPQ.'); } }, h('label.champ', champ), h('button.secondaire', { type: 'submit' }, 'Rejoindre'))];
  }
  const v = liaison.vue, partager = async () => {
    const x = { title: 'Convoi WHERIZ', text: 'Rejoins mon convoi sur WHERIZ :', url: lienConvoi(code) };
    try { if (navigator.share) await navigator.share(x); else { await navigator.clipboard.writeText(x.url); bulleFenetre('Lien copié.'); } } catch { /* partage annulé */ }
  };
  const qr = () => { const q = qrcode(0, 'M'); q.addData(lienConvoi(code)); q.make(); const n = q.getModuleCount(); let p = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) p += `M${x} ${y}h1v1h-1z`; return svg(`<path fill="#fff" d="M-3-3h${n + 6}v${n + 6}h-${n + 6}z"/><path fill="#0f1b33" d="${p}"/>`, `-3 -3 ${n + 6} ${n + 6}`, 'qr'); };
  const seul = (v?.membres.length ?? 1) < 2;
  return garder(
    h('div.code', h('span', h('small', 'Code'), h('b#code-convoi', joli(code))), h('button.principal', { type: 'button', onclick: () => void partager() }, ic('partager'), 'Inviter')),
    seul && qr(),
    !liaison.enLigne && h('p.note.attente', 'Connexion au convoi…'),
    v && h('ul.membres', v.membres.map((m) => ligneMembre(m, v))),
    v?.destination && (!dest || distance(dest, v.destination) > 200) && h('div.proposition', h('span', h('small', 'Destination du convoi'), h('b', v.destination.nom)), h('button.secondaire', { type: 'button', onclick: () => { dialogueConvoi?.close(); if (mode === 'guidage') arreter(); void choisir({ ...v.destination! }); } }, 'Y aller')),
    v && dest && (!v.destination || distance(dest, v.destination) > 200) && h('button.secondaire', { type: 'button', onclick: () => { liaison.envoyer({ t: 'destination', e: enEndroit(dest!) }); } }, `Emmener le convoi à ${dest.nom}`),
    v && !seul && h('h3', 'Prévenir le convoi'),
    v && !seul && h('div.phrases', (Object.keys(PHRASES) as Phrase[]).filter((k) => k !== 'arrive').map((k) => h('button', { type: 'button', onclick: () => { if (liaison.envoyer({ t: 'phrase', k })) { dialogueConvoi?.close(); bulle(`Envoyé : ${PHRASES[k]}`); } } }, PHRASES[k]))),
    h('p.note', 'Ta position n’est visible que par ce convoi.'),
    h('button.lien.rouge', { type: 'button', id: 'quitter-convoi', onclick: () => { liaison.quitter(); carte.convoi([], [], ''); if (mode === 'accueil') rendre(); boutons(); rafraichirConvoi(); if (location.hash) history.replaceState(null, '', location.pathname); } }, 'Quitter le convoi et effacer ma position'),
  );
}
const bulleFenetre = (t: string) => { const c = dialogueConvoi?.querySelector('.corps'); c?.querySelector('.avis')?.remove(); c?.prepend(h('p.avis', { role: 'alert' }, t)); };
function ligneMembre(m: Membre, v: Vue): HTMLElement {
  const moi = m.id === v.moi, ici = position.dernier; let ou = 'position pas encore reçue';
  if (moi) ou = 'toi';
  else if (m.pos && ici) {
    const r = guide?.route, p = r && avancee ? projeter(m.pos, r.ligne, r.cumul) : null;
    // Même route que moi : on dit qui est devant ou derrière. Sinon, la distance à vol d'oiseau.
    ou = p && p.ecart < 300 ? (Math.abs(p.s - avancee!.s) < 150 ? 'juste à côté' : `${km(Math.abs(p.s - avancee!.s))} ${p.s > avancee!.s ? 'devant' : 'derrière'}`) : `à ${km(distance(ici, m.pos))}`;
  }
  if (!m.enLigne) ou = `hors ligne ${ilYA(v.maintenant - m.vu)}`;
  return h('li', { class: m.enLigne ? '' : 'loin' }, h(`span.pastille.c${m.couleur}`, initiales(m.nom)), h('span', h('b', m.nom), h('small', ou)), !moi && m.enLigne && m.pos?.arrivee && h('span.eta', heure(m.pos.arrivee)));
}
function surVue(v: Vue, avant: Vue | null) {
  carte.convoi(v.membres, v.signaux, v.moi);
  if (!avant || !v.membres.find((m) => m.id === v.moi)?.pos && Date.now() - dernierEnvoi > 1500) partager(true);
  const nom = (id: string) => v.membres.find((m) => m.id === id)?.nom ?? 'Quelqu’un';
  if (avant) {
    for (const m of v.membres) if (m.id !== v.moi && !avant.membres.some((x) => x.id === m.id)) bulle(`${m.nom} a rejoint le convoi.`);
    for (const s of v.signaux) if (s.de !== v.moi && !avant.signaux.some((x) => x.id === s.id)) {
      const r = guide?.route, p = r && avancee ? projeter(s, r.ligne, r.cumul) : null, devant = p && p.ecart < 200 && p.s > avancee!.s ? p.s - avancee!.s : null;
      const t = `${SIGNAUX[s.k]} signalé par ${nom(s.de)}${devant ? `, dans ${km(devant)}` : ''}.`; bulle(t); if (mode === 'guidage') dire(t);
    }
  }
  if (v.destination && v.destination.nom + v.destination.lat !== (avant?.destination ? avant.destination.nom + avant.destination.lat : '') && (!dest || distance(dest, v.destination) > 200) && !dialogueConvoi)
    bulle(`Le convoi va à ${v.destination.nom}.`, { nom: 'Y aller', faire: () => { if (mode === 'guidage') arreter(); void choisir({ ...v.destination! }); } });
  if (v.arret && v.arret.de !== v.moi && (v.arret.lat !== avant?.arret?.lat || v.arret.lon !== avant?.arret?.lon)) {
    const a = v.arret, t = `${nom(a.de)} propose une pause : ${a.nom}.`;
    if (mode === 'guidage') dire(t);
    bulle(t, dest ? { nom: 'Ajouter', faire: () => { arrets = [{ ...a }]; if (mode === 'guidage') { marquer(); void recalculer('Pause ajoutée'); } else void tracer(); } } : { nom: 'Y aller', faire: () => void choisir({ ...a }) });
  }
  if (mode === 'accueil' && v.membres.length !== avant?.membres.length) rendre();
  boutons(); rafraichirConvoi();
}
function surPhrase(de: string, k: Phrase) {
  const n = liaison.vue?.membres.find((m) => m.id === de)?.nom ?? 'Quelqu’un', t = `${n} : ${PHRASES[k]}`;
  bulle(t, k === 'pause' || k === 'attends' ? { nom: PHRASES.ok, faire: () => liaison.envoyer({ t: 'phrase', k: 'ok' }) } : undefined, 12_000);
  if (mode === 'guidage') dire(t.replace(' : ', ' dit : '));
}
function surFin(r: 'introuvable' | 'complet' | 'ailleurs') {
  carte.convoi([], [], ''); if (mode === 'accueil') rendre(); boutons(); rafraichirConvoi();
  const t = r === 'introuvable' ? 'Aucun convoi en cours avec ce code. Vérifie-le avec la personne qui t’a invité.' : r === 'complet' ? 'Ce convoi est complet (12 voitures).' : 'Ce convoi est ouvert sur un autre écran.';
  if (dialogueConvoi) bulleFenetre(t); else bulle(t);
}
function signaler() {
  const f = position.dernier; if (!f) { bulle('J’attends ta position GPS.'); return; }
  const ici = { lat: f.lat, lon: f.lon };
  const d = fenetre('Signaler au convoi', [h('div.signaler', (Object.keys(SIGNAUX) as TypeSignal[]).map((k) => h('button', { type: 'button', onclick: () => { d.close(); bulle(liaison.envoyer({ t: 'signal', k, ...ici }) ? `${SIGNAUX[k]} signalé au convoi.` : 'Convoi hors ligne : signalement non envoyé.'); } }, SIGNAUX[k])))]);
}

// ─────────── Affichage ───────────
function boutons() {
  const rond = (n: Parameters<typeof ic>[0], nom: string, f: () => void, classe = '') => h(`button.rond${classe}`, { type: 'button', 'aria-label': nom, onclick: f }, ic(n));
  const n = liaison.vue?.membres.filter((m) => m.enLigne).length ?? 0;
  const convoi = rond('convoi', 'Convoi', ouvrirConvoi, liaison.code ? '.actif' : ''); if (n > 1) convoi.append(h('span.badge', String(n)));
  const recentrer = mode === 'guidage' ? !carte.suivre : mode === 'accueil';
  flottants.replaceChildren(...garder(
    mode === 'guidage' && G.vitesse,
    h('div.pile', liaison.code && mode === 'guidage' && rond('alerte', 'Signaler', signaler), mode !== 'accueil' && convoi,
      mode === 'guidage' && rond(estMuet() ? 'muet' : 'son', estMuet() ? 'Remettre la voix' : 'Couper la voix', () => { basculer(); boutons(); }),
      recentrer && rond('cible', 'Recentrer sur ma position', () => { if (position.dernier) { if (mode === 'guidage') { carte.suivre = true; boutons(); surPosition(position.dernier); } else carte.aller(position.dernier); } else { position.demarrer(); if (position.refusee) bulle('La position est bloquée. Sur iPhone : Réglages, Confidentialité, Service de localisation, Safari.'); } }, mode === 'guidage' ? '.grand' : '')),
  ));
}
function carteChoix(c: Choix, r: Route): HTMLElement {
  const autre = routes[c === 'rapide' ? 'gratuit' : 'rapide'], ecart = autre ? r.temps - autre.temps : 0;
  const conso = (r.longueur / 100_000) * voiture.conso;
  return h('button.choix', { type: 'button', 'aria-pressed': String(choix === c), onclick: () => { if (choix === c) return; choix = c; annuleEssence.abort(); essence = { etat: 'repos' }; montrerStations(); dessiner(); rendre(); cadrer(); } },
    h('small', c === 'gratuit' ? 'Sans péage' : routes.gratuit ? 'Le plus rapide' : 'Itinéraire'), h('b', duree(r.temps)), h('span', km(r.longueur)),
    h('small', c === 'gratuit' && ecart > 60 ? `+${duree(ecart)}, ` : '', r.peage > 500 ? `${km(r.peage)} à péage` : 'aucun péage'), voitureReglee && h('small', `environ ${Math.round(conso)} L`));
}
function rendre() {
  document.body.dataset.mode = mode;
  if (mode === 'accueil') {
    const r = memoire.recents().slice(0, 3), vc = liaison.vue;
    feuille.replaceChildren(h('div.enseigne', marque(), h('h1', 'WHERIZ')),
      h('button.recherche', { type: 'button', id: 'ou', onclick: () => ouvrirRecherche('On va où ?', (l) => void choisir(l)) }, ic('loupe'), 'On va où ?'),
      ...(r.length ? [h('ul.lieux', r.map((x) => h('li', h('button', { type: 'button', onclick: () => void choisir(x) }, ic('horloge'), h('span', h('b', x.nom), x.detail && h('small', x.detail))))))] : []),
      h('div.duo', h('button.secondaire', { type: 'button', id: 'convoi', onclick: ouvrirConvoi }, ic('convoi'), liaison.code ? `Convoi (${vc?.membres.length ?? 1})` : 'Convoi'), h('button.secondaire', { type: 'button', onclick: () => reglerVoiture() }, ic('voiture'), 'Ma voiture')),
      position.refusee && h('p.note', 'Sans ta position, tu peux quand même préparer un trajet et le simuler.') || '');
  } else if (mode === 'apercu') {
    const o = origine(), rt = route();
    zoneEssence = h('div.essence', contenuEssence());
    feuille.replaceChildren(...garder(
      h('div.entete', h('div', h('h2', dest!.nom), h('button.lien', { type: 'button', id: 'depart', onclick: () => ouvrirRecherche('Point de départ', (l) => { depart = l; void tracer(); }) }, depart ? `Depuis ${depart.nom}` : o ? 'Depuis ma position' : 'Choisir un point de départ')), h('button.rond', { type: 'button', 'aria-label': 'Annuler ce trajet', onclick: fermerApercu }, ic('fermer'))),
      arrets.length > 0 && h('div.etape', ic('pompe'), h('span', h('small', 'Arrêt'), h('b', arrets[0].nom)), h('button.lien', { type: 'button', onclick: () => { arrets = []; void tracer(); } }, 'Retirer')),
      !o && calcul.etat === 'repos' && h('p.note.attente', position.refusee ? 'Position bloquée : choisis un point de départ.' : 'Recherche de ta position…'),
      calcul.etat === 'cours' && h('p.note.attente', 'Calcul de l’itinéraire…'),
      calcul.etat === 'erreur' && h('div', h('p.avis', { role: 'alert' }, calcul.msg!), h('button.secondaire', { type: 'button', onclick: () => void tracer() }, 'Réessayer')),
      rt && h('div.choix-liste', (['rapide', 'gratuit'] as const).filter((c) => routes[c]).map((c) => carteChoix(c, routes[c]!))),
      rt && !arrets.length && zoneEssence,
      rt && h('div.duo.partir', h('button.secondaire', { type: 'button', id: 'simuler', onclick: () => demarrer(true) }, 'Simuler'), !depart && h('button.principal', { type: 'button', id: 'demarrer', onclick: () => demarrer(false) }, 'Démarrer')),
      rt && depart && h('p.note', 'Pour être guidé en vrai, pars de ta position.'),
    ));
  } else if (mode === 'guidage') {
    const sim = position.simulation;
    feuille.replaceChildren(...[
      h('div.bilan', h('div', G.arrivee, h('small', 'arrivée')), h('div', G.duree, h('small', 'restant')), h('div', G.reste, h('small', 'distance'))),
      h('div.duo', h('button.secondaire', { type: 'button', id: 'station', onclick: () => { dialogueStations = true; essence = { etat: 'repos' }; zoneEssence = h('div.essence', contenuEssence()); fenetre('Faire le plein', [zoneEssence], { ferme: () => { dialogueStations = false; annuleEssence.abort(); montrerStations(); } }); } }, ic('pompe'), 'Plein'),
        h('button.secondaire', { type: 'button', id: 'vitesse-sim', hidden: !sim, onclick: (e: Event) => { const s = position.simulation; if (!s) return; s.facteur = s.facteur === 1 ? 5 : s.facteur === 5 ? 20 : s.facteur === 20 ? 60 : 1; (e.currentTarget as HTMLElement).textContent = `Simulation ×${s.facteur}`; } }, `Simulation ×${sim?.facteur ?? 5}`),
        h('button.arret', { type: 'button', id: 'arreter', onclick: () => { arreter(); mode = 'apercu'; carte.placer(position.dernier, { guidage: false, cap: null, bas: 0, duree: 0 }); dessiner(); rendre(); cadrer(); } }, 'Arrêter')),
    ]);
  } else {
    feuille.replaceChildren(h('div.entete', h('div', h('h2', 'Tu es arrivé'), h('p', dest?.nom ?? ''))), h('button.principal', { type: 'button', id: 'fini', onclick: () => { fermerApercu(); boutons(); } }, 'Terminer'));
  }
  boutons();
}

// ─────────── Démarrage ───────────
function lireLien() {
  const c = normaliser(location.hash.match(/^#c=([^&]+)/)?.[1] ?? '');
  if (!estCode(c)) return false;
  history.replaceState(null, '', location.pathname);
  const s = memoire.seance();
  if (s?.code === c) liaison.rejoindre(c, 'retour', s.jeton); else rejoindre(c, 'lien');
  return true;
}
rendre();
if (!lireLien()) { const s = memoire.seance(); if (s) liaison.rejoindre(s.code, 'retour', s.jeton); }
window.addEventListener('hashchange', lireLien);
// Si la position a déjà été autorisée, on la prend tout de suite ; sinon on attend que la personne en ait besoin.
void navigator.permissions?.query({ name: 'geolocation' }).then((p) => { if (p.state === 'granted') position.demarrer(); }).catch(() => undefined);
// Les boutons flottants restent posés juste au-dessus de la feuille, quelle que soit sa hauteur.
new ResizeObserver(() => app.style.setProperty('--bas', `${feuille.offsetHeight}px`)).observe(feuille);
