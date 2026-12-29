import './style.css';
import './theme.ts';
import { Vuecarte } from './carte.ts';
import { autour, CARBURANTS, peageEstime, peageEuros, plein, prixMoyen, type Carburant, type Resultat, type Station, type Vehicule } from './carburant.ts';
import { attente, auto, bouton, bulle, compter, perles, progression, fenetre, logo, mascotte, poignee, puces, rond, tuile, vibrer, vide, zoneBulles, chargerMascottes, type Fenetre, type Humeur } from './composants.ts';
import { ranger, type Rang } from './cortege.ts';
import { garder, h, svg } from './dom.ts';
import { duree, euros, heure, ilYA, km, kmDits, prixLitre } from './format.ts';
import { distance, projeter, type Point } from './geo.ts';
import { Guide, estArrivee, type Avancee, type Fix } from './guidage.ts';
import { fleche, flecheVoie, gros, ic, picto, type Dessin, type Icone } from './icones.ts';
import { calculer, ErreurRoute, limitations, limiteA, tronconIci, type Lieu, type Limite, type Manoeuvre, type Route } from './itineraire.ts';
import { LimiteLibre } from './limite-libre.ts';
import { chercher, presDeMoi, type Pres } from './lieux.ts';
import { gainPlein, partFrais, peageJusqua, prevoirPlein, totalEconomies, totalFrais, type Frais, type PleinPrevu } from './frais.ts';
import { Journal, villeDe } from './journal.ts';
import { Liaison } from './liaison.ts';
import { memoire } from './memoire.ts';
import { Meneur } from './meneur.ts';
import { ecrireLien, lireTrajet, partager as partagerLien } from './partage.ts';
import { Position } from './position.ts';
import { dessiner as dessinerSouvenir, HAUTEUR, LARGEUR, lirePhoto, preparer, type Place, type Reglages, type Voyage } from './souvenir.ts';
import { chercherPauses, tempsA, type Moment } from './pauses.ts';
import { regarder } from './spectateur.ts';
import { appliquer, surTheme, type Apparence } from './theme.ts';
import { basculer, dire, estMuet, eveiller, taire } from './voix.ts';
import { ATOUTS, SERVICES, estCode, estCodeSuivi, joli, normaliser, nouveauCode, PHRASES, SIGNAUX, type Endroit, type Membre, type OptionPause, type Phrase, type Service, type TypeSignal, type Vote, type Vue } from '../shared/protocole.ts';
import qrcode from 'qrcode-generator';

// ─────────── État ───────────
type Choix = 'rapide' | 'gratuit';
let mode: 'accueil' | 'apercu' | 'guidage' | 'arrivee' | 'spectateur' = 'accueil';
let depart: Lieu | null = null;
let dest: Lieu | null = null;
let arrets: Lieu[] = [];
let choix: Choix = 'rapide';
let routes: Partial<Record<Choix, Route>> = {};
let calcul: { etat: 'repos' | 'cours' | 'erreur'; msg?: string } = { etat: 'repos' };
let guide: Guide | null = null;
let avancee: Avancee | null = null;
let limites: Limite[] = [];
let essence: { etat: 'repos' | 'cours' | 'ok' | 'erreur'; r?: Resultat } = { etat: 'repos' };
let annule = new AbortController(), annuleEssence = new AbortController();
let voiture: Vehicule = memoire.voiture() ?? { carburant: 'gazole', conso: 6.5, litres: 40, autonomie: null, detourMax: 10 };
let voitureReglee = memoire.voiture() !== null;
let prixLitreMoyen: number | null = null;
let deplie = false;
let accueilOuvert = true;
/** Le trajet dont les perles et le prix ont déjà été animés. */ let presente: Route | null = null;
/** Choisi pour chaque trajet : sans lui, le partage des frais n'apparaît nulle part. */
let enGroupe = false;
let spectacle: { recentrer(): void } | null = null;

const app = document.getElementById('app')!;
const haut = h('div.haut'), panneau = h('div.panneau', { hidden: true }), feuille = h('section.feuille', { 'aria-label': 'Trajet' }), flottants = h('div.flottants');
app.append(haut, panneau, flottants, zoneBulles, feuille);

const carte = new Vuecarte({
  lache: () => boutons(),
  appui: (p) => { if (mode === 'accueil' || mode === 'apercu') { vibrer(); void choisir({ ...p, nom: 'Point sur la carte', detail: `${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}` }); } },
  panne: () => bulle('Le fond de carte ne charge pas. L’itinéraire et le guidage marchent quand même.', { mascotte: 'desole' }),
});
const position = new Position(surPosition, (refus) => { if (refus && (mode === 'accueil' || (mode === 'apercu' && !depart))) rendre(); });
const liaison = new Liaison({ vue: surVue, phrase: surPhrase, fin: surFin, etat: () => { boutons(); rafraichirConvoi(); } }, () => dest && enEndroit(dest));
const meneur = new Meneur(() => memoire.profil().nom, () => { if (mode === 'guidage' || mode === 'apercu') rendre(); });
const enEndroit = (l: Lieu): Endroit => ({ nom: l.nom.slice(0, 80), lat: l.lat, lon: l.lon });
const origine = (): Point | null => depart ?? position.dernier;
const route = (): Route | null => routes[choix] ?? null;
surTheme(() => { if (document.body.dataset.mode) boutons(); });

// ─────────── Recherche ───────────
function ouvrirRecherche(titre: string, choisi: (l: Lieu) => void, maPosition?: () => void) {
  const liste = h('ul.lieux'), etat = h('div'), titreListe = h('h3', { hidden: true }); let ctrl = new AbortController(), minuteur: number | undefined;
  const ligne = (dessin: Dessin, nom: string, detail: string | undefined, clic: () => void) => h('li', h('button', { type: 'button', onclick: () => { f.fermer(); clic(); } }, gros(dessin), h('span', h('b', nom), detail && h('small', detail))));
  const recommencer = () => { clearTimeout(minuteur); ctrl.abort(); ctrl = new AbortController(); return ctrl.signal; };
  const montrer = (t: string, l: Node[]) => { titreListe.textContent = t; titreListe.hidden = !t || !l.length; liste.replaceChildren(...l); };
  const panne = () => { montrer('', []); etat.replaceChildren(vide('desole', 'Pas de réponse', 'Vérifie ta connexion, puis réessaie.')); };
  const champ = h<'input'>('input#recherche', { type: 'search', placeholder: 'Ville, adresse, lieu…', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'search', 'aria-label': titre, oninput: () => {
    const s = recommencer(), q = champ.value.trim();
    if (q.length < 3) { repos(); return; }
    minuteur = window.setTimeout(async () => {
      try {
        const l = await chercher(q, position.dernier, s); if (s.aborted) return;
        montrer('', l.map((x) => ligne(x.genre ?? 'repere', x.nom, x.detail, () => choisi(x)))); etat.replaceChildren(...(l.length ? [] : [vide('cherche', 'Rien trouvé', `Aucun lieu pour « ${q} ». Essaie avec le nom de la ville.`)]));
      } catch { if (!s.aborted) panne(); }
    }, 280);
  } });
  const autourDeMoi = async (k: Pres, nom: string) => {
    const ici = position.dernier; if (!ici) { position.demarrer(); etat.replaceChildren(attente('J’attends ta position, puis touche à nouveau')); return; }
    const s = recommencer(); champ.value = ''; montrer('', []); etat.replaceChildren(attente('Je regarde autour de toi'));
    try { const l = await presDeMoi(k, ici, s); if (s.aborted) return; montrer(`${nom} près de toi`, l.map((x) => ligne(k, x.nom, [km(x.metres), x.detail?.split(', ').at(-1)].filter(Boolean).join(', '), () => choisi(x)))); etat.replaceChildren(...(l.length ? [] : [vide('cherche', 'Rien à proximité', 'Aucun résultat à moins de 40 km.')])); } catch { if (!s.aborted) panne(); }
  };
  const raccourci = (dessin: Dessin, nom: string, clic: () => void) => h('button', { type: 'button', onclick: clic }, gros(dessin), h('span', nom));
  const repos = () => {
    const r = memoire.recents(), m = (['maison', 'travail'] as const).map((k) => [k, memoire.repere(k)] as const).filter((x) => x[1]);
    montrer(r.length || m.length ? 'Tes lieux' : '', garder(maPosition && ligne('cible', 'Ma position', undefined, maPosition), ...m.map(([k, l]) => ligne(k, k === 'maison' ? 'Maison' : 'Travail', l!.nom, () => choisi(l!))), ...r.map((x) => ligne(x.genre ?? 'horloge', x.nom, x.detail, () => choisi(x)))));
    etat.replaceChildren(r.length ? bouton('lien', 'Effacer les lieux récents', () => { memoire.oublierRecents(); repos(); }) : vide('cherche', 'Où est-ce qu’on va ?', 'Écris une adresse, ou reste appuyé sur la carte pour choisir un point.'));
  };
  const f = fenetre(titre, [h('label.champ.tube', ic('loupe'), champ), h('div.reperes', mode === 'accueil' && !maPosition && raccourci('pompe', 'Station', () => { f.fermer(); ouvrirPlein(); }), raccourci('parking', 'Parking', () => void autourDeMoi('parking', 'Parkings')), raccourci('gare', 'Gare', () => void autourDeMoi('gare', 'Gares')), raccourci('hopital', 'Hôpital', () => void autourDeMoi('hopital', 'Hôpitaux'))), titreListe, liste, etat], { classe: 'haute' });
  repos(); champ.focus();
}

// ─────────── Itinéraire ───────────
async function choisir(l: Lieu, o: { arrets?: Lieu[]; depart?: Lieu | null; choix?: Choix } = {}) {
  if (l.nom !== 'Point sur la carte') memoire.retenir(l);
  dest = l; arrets = o.arrets ?? []; if (o.depart !== undefined) depart = o.depart; choix = o.choix ?? 'rapide'; mode = 'apercu'; enGroupe = false; deplie = false; quitterLibre();
  await tracer();
}
async function tracer() {
  annule.abort(); annule = new AbortController(); annuleEssence.abort(); const s = annule.signal;
  routes = {}; essence = { etat: 'repos' }; montrerStations();
  const o = origine(), voulu = choix;
  if (!dest) return;
  if (!o) { calcul = { etat: 'repos' }; position.demarrer(); carte.tracer([]); marquer(); carte.aller(dest, 11); rendre(); return; }
  calcul = { etat: 'cours' }; carte.tracer([]); rendre(); marquer();
  if (voitureReglee) void prixMoyen(voiture.carburant).then((p) => { if (p !== prixLitreMoyen) { prixLitreMoyen = p; if (mode === 'apercu') rendre(); } });
  try {
    const pts = [o, ...arrets, dest];
    choix = 'rapide'; routes.rapide = await calculer(pts, {}, s);
    calcul = { etat: 'repos' }; dessiner(); rendre(); cadrer();
    if (routes.rapide.peage > 500) {
      const g = await calculer(pts, { sansPeage: true }, s).catch(() => null);
      if (s.aborted) return;
      if (g && g.peage < routes.rapide.peage - 500) { routes.gratuit = g; if (voulu === 'gratuit') choix = 'gratuit'; dessiner(); rendre(); cadrer(); }
    }
  } catch (e) { if (s.aborted) return; calcul = { etat: 'erreur', msg: e instanceof ErreurRoute ? e.message : 'Impossible de calculer cet itinéraire. Réessaie.' }; if (!(e instanceof ErreurRoute)) console.error(e); rendre(); }
}
function dessiner() { const autre = routes[choix === 'rapide' ? 'gratuit' : 'rapide']; carte.tracer(route()?.ligne ?? [], mode === 'apercu' ? autre?.ligne : [], mode === 'apercu'); }
function marquer() { carte.but([...(dest ? [{ nom: dest.nom, p: dest, arret: false }] : []), ...arrets.map((a) => ({ nom: a.nom, p: a, arret: true }))]); }
const cadrer = () => { const r = route(); if (r) requestAnimationFrame(() => carte.cadrer(r.ligne, feuille.offsetHeight)); };
function fermerApercu() {
  annule.abort(); annuleEssence.abort(); mode = 'accueil'; dest = null; depart = null; arrets = []; routes = {}; calcul = { etat: 'repos' }; essence = { etat: 'repos' }; deplie = false; accueilOuvert = true;
  carte.tracer([]); marquer(); montrerStations(); meneur.finir(false); rendre();
}
/** Ce que coûte un trajet : péage estimé et, si la voiture est réglée, carburant au prix moyen du jour. */
function couts(r: Route): { peage: number; carburant: number | null } {
  return { peage: peageEstime(r), carburant: voitureReglee && prixLitreMoyen ? Math.round((r.longueur / 100_000) * voiture.conso * prixLitreMoyen) : null };
}
async function partagerTrajet() {
  if (!dest) return;
  const r = guide?.route ?? route(), a = avancee, url = `${location.origin}/${ecrireLien({ dest, arrets, depart, sansPeage: choix === 'gratuit' })}`;
  const c = r ? couts(r) : null;
  const t = a && mode === 'guidage' ? `Je vais à ${dest.nom} avec WHERIZ, arrivée vers ${heure(Date.now() + a.resteS * 1000)}.` : `${depart ? `${depart.nom} → ` : ''}${dest.nom} avec WHERIZ${r ? ` : ${duree(r.temps)}, ${km(r.longueur)}${c!.peage ? `, environ ${c!.peage} € de péage` : ', sans péage'}${c!.carburant ? ` et ${c!.carburant} € de carburant` : ''}` : ''}.`;
  if (await partagerLien('Mon trajet WHERIZ', t, url) === 'copie') bulle('Trajet copié. Colle-le dans un message.');
}

// ─────────── Suis-moi ───────────
const lienSuivi = (code: string) => `${location.origin}/#s=${code}`;
function ouvrirPartage() {
  const f = fenetre('Partager', [h('ul.lieux', 
    h('li', h('button', { type: 'button', id: 'suis-moi', onclick: () => { f.fermer(); suisMoi(); } }, gros('direct'), h('span', h('b', 'Suis-moi en direct'), h('small.long', 'Tes proches voient ta voiture avancer et ton heure d’arrivée, jusqu’à ton arrivée.')))),
    h('li', h('button', { type: 'button', id: 'envoyer-trajet', onclick: () => { f.fermer(); void partagerTrajet(); } }, gros('partager'), h('span', h('b', 'Envoyer le trajet'), h('small.long', 'Pour faire la même route : durée, distance et prix.')))))]);
}
function suisMoi() {
  if (meneur.actif) { gererSuivi(); return; }
  if (!memoire.profil().nom) { demanderNom(suisMoi, 'Qui suit-on ?', 'Ton prénom s’affiche chez les proches qui ouvrent le lien.'); return; }
  void meneur.ouvrir().then(() => { if (mode === 'guidage' && guide) commencerDirect(); gererSuivi(); });
}
function gererSuivi() {
  if (!meneur.code) return;
  const url = lienSuivi(meneur.code), ville = villeDe(dest), a = avancee;
  const f = fenetre('Suis-moi en direct', [h('div.vide', mascotte('route', 140), h('h3', mode === 'guidage' ? 'Ton trajet est en direct' : 'Ton lien est prêt'), h('p.note', mode === 'guidage' ? 'Toute personne qui a le lien voit ta position. Le direct s’arrête à l’arrivée.' : 'Envoie-le maintenant : ta position ne partira que quand tu toucheras « Démarrer ».')),
    bouton('principal', 'Envoyer le lien', async () => { if (await partagerLien('Suis-moi sur WHERIZ', `Suis mon trajet${ville ? ` vers ${ville}` : ''} en direct${a ? `, arrivée vers ${heure(Date.now() + a.resteS * 1000)}` : ''} :`, url) === 'copie') f.avis('Lien copié. Colle-le dans un message.'); }, { id: 'envoyer-suivi', icone: 'partager' }),
    bouton('lien', 'Arrêter le direct', () => { meneur.finir(false); f.fermer(); bulle('Direct arrêté : ta position n’est plus visible.'); }, { id: 'arreter-suivi' })]);
}
/** Au départ du guidage, ou quand on active le direct en roulant : seul le chemin restant est montré. */
function commencerDirect() { const r = resteRoute() ?? guide?.route; if (r) meneur.tracer(r.ligne); publierDirect(); }
function publierDirect() {
  const f = position.dernier, a = avancee; if (!meneur.actif || !f || !a || !dest) return;
  meneur.publier({ lat: a.ecart < 40 ? a.lat : f.lat, lon: a.ecart < 40 ? a.lon : f.lon, cap: a.cap, ville: villeDe(dest), but: { lat: dest.lat, lon: dest.lon }, arrivee: Date.now() + a.resteS * 1000, reste: Math.max(0, a.reste), simule: !!position.simulation, couleur: maCouleur(), fait: Math.round(journal.metres) });
}

// ─────────── Plein intelligent ───────────
function reglerVoiture(ensuite?: () => void) {
  const v = { ...voiture };
  const nombre = (nom: string, unite: string, cle: 'conso' | 'litres' | 'autonomie', min: number, max: number, aide?: string) => h('label.reglage', h('span', nom, aide && h('small', aide)), h('span.saisie', h('input', { type: 'text', inputmode: 'decimal', value: v[cle] === null ? '' : String(v[cle]).replace('.', ','), placeholder: cle === 'autonomie' ? 'plein' : '', oninput: (e: Event) => { const t = (e.target as HTMLInputElement).value.replace(',', '.').trim(), n = Number(t); if (cle === 'autonomie' && !t) v.autonomie = null; else if (t && n >= min && n <= max) v[cle] = n; } }), unite));
  const f = fenetre('Ma voiture', [h('h3', 'Carburant'), puces('Carburant', (Object.keys(CARBURANTS) as Carburant[]).map((c) => [c, CARBURANTS[c]]), () => v.carburant, (c) => { v.carburant = c; }),
    nombre('À mettre dans le réservoir', 'litres', 'litres', 5, 150), nombre('Consommation', 'L / 100 km', 'conso', 2, 30), nombre('Autonomie restante', 'km', 'autonomie', 10, 1500, 'Pour ne proposer que des stations atteignables'),
    h('h3', 'Détour maximum'), puces('Détour maximum', [5, 10, 20].map((n) => [n, `${n} min`]), () => v.detourMax, (n) => { v.detourMax = n; }),
    bouton('principal', ensuite ? 'Trouver la meilleure station' : 'Enregistrer', () => {
      voiture = v; voitureReglee = true; memoire.garderVoiture({ ...v, autonomie: null }); f.fermer();
      void prixMoyen(v.carburant).then((p) => { prixLitreMoyen = p; if (mode === 'apercu') rendre(); }); ensuite?.();
    })]);
}
async function chercherPlein(faire: (signal: AbortSignal, suivi: (x: Resultat) => void) => Promise<Resultat>) {
  annuleEssence.abort(); annuleEssence = new AbortController(); const s = annuleEssence.signal;
  essence = { etat: 'cours' }; vedette = 0; rendreEssence();
  try {
    const x = await faire(s, (p) => { if (!s.aborted) { essence = { etat: 'cours', r: p }; montrerStations(); rendreEssence(); } });
    if (s.aborted) return;
    essence = { etat: 'ok', r: x };
  } catch (e) { if (s.aborted) return; console.error(e); essence = { etat: 'erreur' }; }
  montrerStations(); rendreEssence();
}
let zoneEssence = h('div'), dialoguePlein: Fenetre | null = null;
/** La station mise en avant : la meilleure, ou celle qu'on a touchée. */
let vedette = 0;
function montrerStations() {
  const l = essence.r?.stations ?? [];
  carte.stations(arrets.length || mode !== 'apercu' && !dialoguePlein ? [] : l.map((s, i) => ({ id: s.id, p: s, prix: prixLitre(s.prix), meilleure: i === vedette && essence.etat === 'ok', clic: () => choisirStation(i) })));
}
const lieuStation = (s: Station): Lieu => ({ plein: (essence.r && prevoirPlein(s, essence.r, voiture, Date.now())) ?? undefined, nom: s.autoroute ? `Station autoroute, ${s.ville}` : `Station, ${s.ville}`, detail: s.adresse, lat: s.lat, lon: s.lon });
function choisirStation(i: number) { if (essence.etat !== 'ok' || i === vedette) return; vedette = i; vibrer(8); montrerStations(); rendreEssence(); }
/** Pendant la recherche, les stations prennent toute la place de l'aperçu ; on revient au trajet avec la croix. */
const vueStations = () => mode === 'apercu' && essence.etat !== 'repos';
let stationsAffichees = false;
function rendreEssence() { if (mode === 'apercu' && stationsAffichees !== vueStations()) rendre(); else zoneEssence.replaceChildren(...contenuEssence()); }
function fermerStations() { annuleEssence.abort(); essence = { etat: 'repos' }; montrerStations(); rendre(); cadrer(); }
function contenuEssence(): Node[] {
  const ici = mode === 'accueil';
  const lancer = () => {
    if (ici) { const p = position.dernier; if (p) void chercherPlein((s) => autour(p, voiture, s)); else { position.demarrer(); bulle('J’attends ta position pour chercher autour de toi.'); dialoguePlein?.fermer(); } return; }
    const r = mode === 'guidage' ? resteRoute() : route(); if (r) void chercherPlein((s, suivi) => plein(r, voiture, { signal: s, sansPeage: choix === 'gratuit', suivi }));
  };
  const tete = h('div.titre-section', h('h3', ici ? 'Autour de toi' : 'Sur ta route'), voitureReglee && bouton('lien', `${CARBURANTS[voiture.carburant]}, ${voiture.litres} L`, () => reglerVoiture(essence.etat === 'repos' ? undefined : lancer)));
  if (essence.etat === 'repos') return [h('button.ligne', { type: 'button', id: 'trouver-plein', onclick: () => (voitureReglee ? lancer() : reglerVoiture(lancer)) }, gros('pompe'), h('span', h('b', ici ? 'Trouver le plein le moins cher' : 'Un plein pas cher en route ?'), h('small', voitureReglee ? `${CARBURANTS[voiture.carburant]}, ${voiture.litres} L` : 'Prix officiels, détour compris')), ic('suite'))];
  if (essence.etat === 'erreur') return [tete, h('p.note', 'Les prix officiels ne répondent pas pour le moment.'), bouton('secondaire', 'Réessayer', lancer)];
  const r = essence.r, l = r?.stations ?? [];
  if (essence.etat === 'ok' && !l.length) return [tete, h('p.note', r!.nombre ? `Aucune des ${r!.nombre} stations de ta route ne respecte tes réglages (détour, autonomie).` : `Aucune station avec ${CARBURANTS[voiture.carburant]} trouvée ${ici ? 'à moins de 8 km' : 'sur ta route'}.`), bouton('secondaire', 'Changer mes réglages', () => reglerVoiture(lancer))];
  if (essence.etat === 'cours') return garder(tete, attente(r ? `${r.nombre} stations trouvées, vérification des détours` : 'Lecture des prix officiels'), h('div.vide', mascotte('cherche', 120)));
  const s = l[vedette] ?? l[0], p = prevoirPlein(s, r!, voiture, 0), rt = mode === 'guidage' ? resteRoute() : route();
  const ou = (x: Station) => (ici ? `à ${km(x.s)}, ${duree(x.detourS)} aller-retour` : `${x.s < 800 ? 'près du départ' : `dans ${km(x.s)}`}, ${x.reel ? (x.detourS < 45 ? 'sans détour' : `${duree(x.detourS)} de détour`) : 'détour à vérifier'}`);
  return garder(tete,
    h('div.stations', h('div.tube.top', h('div.gain', p ? [h('b', euros(gainPlein(p))), h('span', `économisés, comparé ${p.quoi === 'autoroute' ? 'à l’autoroute' : 'à la moyenne'}`)] : [h('b', prixLitre(s.prix)), h('span', 'le litre')]),
      h('div.fiche', h('b', s.ville), h('span', ou(s)), h('small', `${prixLitre(s.prix)} le litre, ${euros(s.cout)} le plein${s.autoroute ? ', sur l’autoroute' : ''}`), h('small', `${s.adresse}, prix ${ilYA(Date.now() - s.maj)}`)),
      bouton('principal', ici ? 'Y aller' : 'M’arrêter ici', () => { if (ici) { dialoguePlein?.fermer(); void choisir(lieuStation(s)); } else ajouterArret(lieuStation(s)); })),
    !ici && rt && l.length > 1 && perles(l.map((x, i) => ({ nom: x.ville, part: x.s / rt.longueur, vedette: i === l.indexOf(s) })), false),
    l.length > 1 && h('ul.autres', l.map((x, i) => ({ x, i })).filter((y) => y.x !== s).map(({ x, i }) => h('li', h('button', { type: 'button', 'aria-label': `Voir la station de ${x.ville}`, onclick: () => choisirStation(i) }, h('b', prixLitre(x.prix)), h('span', h('b', x.ville), h('small', ou(x))), h('span.ecart-prix', Math.abs(x.cout - s.cout) < .1 ? 'même prix' : x.cout >= s.cout ? `+${euros(x.cout - s.cout)}` : `−${euros(s.cout - x.cout)}`)))))));
}
function ouvrirPlein() {
  annuleEssence.abort(); essence = { etat: 'repos' };
  dialoguePlein = fenetre('Faire le plein', [zoneEssence = h('div.essence')], { ferme: () => { dialoguePlein = null; annuleEssence.abort(); essence = { etat: 'repos' }; montrerStations(); } });
  rendreEssence(); if (voitureReglee) zoneEssence.querySelector<HTMLElement>('#trouver-plein')?.click();
}
function ajouterArret(l: Lieu) {
  arrets = [l]; document.querySelectorAll('dialog').forEach((d) => d.close()); vibrer();
  if (mode === 'guidage') { void recalculer('Arrêt ajouté'); marquer(); } else void tracer();
  if (liaison.code && liaison.vue && liaison.vue.membres.length > 1) bulle('Arrêt ajouté à ton trajet.', { action: { nom: 'Proposer au convoi', faire: () => { liaison.envoyer({ t: 'arret', e: enEndroit(l) }); bulle('Arrêt proposé au convoi.'); } } });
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
  annule.abort(); annuleEssence.abort(); essence = { etat: 'repos' }; quitterLibre();
  mode = 'guidage'; guide = new Guide(r); avancee = null; deplie = false; chargerLimites(r); arretsFaits = 0; dernierRecalcul = 0; journal = new Journal(); gainRoute = economieRoute();
  zoneBulles.replaceChildren(); dessiner(); montrerStations(); carte.suivre = true; void eveiller(true);
  if (simule) position.simuler(r); else { position.demarrer(); if (position.dernier) surPosition(position.dernier); }
  if (meneur.actif) commencerDirect();
  rendre();
}
function arreter() {
  guide = null; avancee = null; limites = []; position.arreterSimulation(); taire(); void eveiller(false); carte.suivre = false;
  panneau.hidden = true; partager(true);
}
async function recalculer(msg = 'Nouvel itinéraire') {
  const f = position.dernier; if (!f || !dest || recalcule || !guide) return;
  recalcule = true; dernierRecalcul = Date.now();
  try {
    const g = guide, r = await calculer([f, ...arrets, dest], { sansPeage: choix === 'gratuit', cap: f.cap !== null && (f.vitesse ?? 0) > 3 ? f.cap : undefined });
    if (guide !== g) return;
    if (avancee) journal.peage += peageJusqua(g.route, avancee.s);
    routes = { [choix]: r }; guide = new Guide(r); meneur.tracer(r.ligne); chargerLimites(r); arretsFaits = 0; dessiner(); marquer(); bulle(msg);
    if (position.simulation) position.simuler(r, position.simulation.facteur); else surPosition(position.dernier ?? f);
  } catch { bulle('Pas de réseau : je recalcule dès que possible.'); } finally { recalcule = false; }
}
/** Les limitations arrivent après coup : le guidage n'attend jamais après elles. */
function chargerLimites(r: Route) {
  limites = []; excesDepuis = 0; limiteDite = '';
  limitations(r).then((l) => { if (guide?.route === r) limites = l; }).catch(() => undefined);
}
let excesDepuis = 0, limiteDite = '';
/** `zone` identifie la portion de route : un excès n'y est annoncé qu'une fois. */
function surveillerVitesse(f: Fix, max: number, zone: string, occupe = false) {
  const v = Math.round((f.vitesse ?? 0) * 3.6), trop = max > 0 && v > max + 4;
  G.vitesse.textContent = String(v); G.limite.hidden = !max; G.limite.textContent = String(max); G.limite.setAttribute('aria-label', `Limitation : ${max} km/h`);
  G.compteur.classList.toggle('trop', trop); G.unite.textContent = trop ? 'trop vite' : 'km/h';
  if (!trop) { excesDepuis = 0; return; }
  excesDepuis ||= Date.now();
  // Quatre secondes de dépassement avant de parler, pour ne pas devenir pénible.
  const cle = `${max}@${zone}`;
  if (Date.now() - excesDepuis > 4000 && limiteDite !== cle && !occupe && !position.simulation) { limiteDite = cle; dire(`Attention, limite à ${max}.`); }
}
/** Conduite sans destination : vitesse, limitation, carte qui suit et écran allumé. */
const libre = new LimiteLibre(tronconIci, () => { if (mode === 'accueil' && position.dernier) surveillerLibre(position.dernier); });
const surveillerLibre = (f: Fix) => surveillerVitesse(f, libre.kmh, `libre${libre.zone}`);
let enRoute = false, dernierRoulage = 0;
function quitterLibre() { enRoute = false; libre.oublier(); excesDepuis = 0; limiteDite = ''; carte.suivre = false; void eveiller(false); }
function conduireLibre(f: Fix) {
  if ((f.vitesse ?? 0) > 2) dernierRoulage = f.t;
  // Un feu rouge ou un bouchon n'arrête pas la conduite : il faut trois minutes sans bouger.
  const roule = f.t - dernierRoulage < 180_000;
  if (roule !== enRoute) {
    enRoute = roule; void eveiller(roule); carte.suivre = roule;
    if (!roule) libre.oublier();
    // En roulant, l'accueil s'efface devant la carte.
    accueilOuvert = !roule; rendre();
  }
  if (roule) libre.noter(f);
  surveillerLibre(f);
}
function surPosition(f: Fix) {
  if (mode === 'spectateur') return;
  appliquer(f);
  if (mode === 'guidage' && guide) {
    const a = (avancee = guide.avancer(f));
    const net = !a.horsRoute && a.ecart < 40;
    carte.placer(net ? { ...f, lat: a.lat, lon: a.lon } : f, { guidage: true, cap: net ? a.cap : f.cap, bas: feuille.offsetHeight + 20, duree: position.simulation ? 500 : 1000 });
    journal.noter(guide.route, a, f);
    if (a.dire) dire(a.dire);
    if (arrets.length && a.etapesFaites > arretsFaits && a.etapesFaites <= arrets.length) { arretsFaits = a.etapesFaites; const p = noterPlein(); bulle(`Tu es à ton arrêt : ${arrets[arretsFaits - 1].nom}.`, p ? { mascotte: 'pause', action: { nom: 'J’ai fait le plein', faire: confirmerPlein }, ms: 60_000 } : { mascotte: 'pause' }); }
    // Une fois l'arrêt atteint, un recalcul ne doit pas y ramener.
    if (a.horsRoute && Date.now() - dernierRecalcul > 10_000 && !position.simulation) { if (arretsFaits) { arrets = arrets.slice(arretsFaits); arretsFaits = 0; } void recalculer(); }
    publierDirect();
    majGuidage(a); surveillerVitesse(f, a.ecart < 40 ? limiteA(limites, a.s) : 0, String(limites.findLastIndex((l) => l.s <= a.s)), !!a.dire);
    if (a.arrive) arriver();
  } else {
    const premiere = mode === 'accueil' && !dejaCentre;
    if (premiere) { dejaCentre = true; carte.aller(f, 14); }
    carte.placer(f, { guidage: false, cap: f.cap, bas: feuille.offsetHeight, duree: 800 });
    if (mode === 'apercu' && !depart && !route() && calcul.etat === 'repos') void tracer();
    if (mode === 'accueil') conduireLibre(f);
    if (premiere) boutons();
  }
  partager();
}
let journal = new Journal(), voyage: Voyage | null = null;
/** Fige le trajet qui se termine, pour l'écran d'arrivée et la carte souvenir. */
function figer(): Voyage {
  const simule = !!position.simulation;
  return { trace: journal.trace, metres: journal.metres, peage: journal.peage + (guide && avancee ? peageJusqua(guide.route, avancee.s) : 0), ms: simule ? (guide?.route.temps ?? 0) * 1000 - (avancee?.resteS ?? 0) * 1000 : Date.now() - journal.depuis, ville: villeDe(dest), jour: Date.now(), voitures: liaison.vue?.membres.length ?? 1, simule, site: location.host };
}
let gainRoute = 0, gagne = 0;
/** Ce que fait gagner la route sans péage, carburant en plus compris. */
function economieRoute(): number {
  if (choix !== 'gratuit' || !routes.rapide || !routes.gratuit) return 0;
  const a = couts(routes.rapide), b = couts(routes.gratuit);
  return Math.max(0, a.peage + (a.carburant ?? 0) - b.peage - (b.carburant ?? 0));
}
/** Arrivé à une station conseillée : on demandera plus tard si le plein a été fait. */
function noterPlein(): PleinPrevu | null {
  const p = position.dernier; if (!p || position.simulation) return null;
  const l = [...arrets, ...(dest ? [dest] : [])].find((x) => x.plein && distance(x, p) < 300);
  if (!l) return null;
  const prevu = { ...l.plein!, t: Date.now() }; memoire.garderPlein(prevu); delete l.plein;
  return prevu;
}
function arriver() {
  voyage = figer(); noterPlein(); meneur.finir(true); arreter(); mode = 'arrivee'; vibrer(40);
  // Le péage évité ne compte que si on est vraiment arrivé sans en prendre.
  gagne = gainRoute >= 1 && voyage.peage < 500 ? gainRoute : 0;
  if (gagne && !voyage.simule) memoire.ajouterEconomie({ t: Date.now(), type: 'peage', lieu: voyage.ville, euros: gagne });
  if (liaison.code && !voyage.simule) liaison.envoyer({ t: 'phrase', k: 'arrive' });
  rendre();
}
/** On coupe souvent le guidage en cherchant une place, juste avant le but : c'est une arrivée aussi. */
function quitterGuidage() {
  if (avancee && avancee.reste < 500 && journal.metres > 500) { arriver(); return; }
  const v = figer(); noterPlein(); meneur.finir(false);
  arreter(); mode = 'apercu'; annuleEssence.abort(); essence = { etat: 'repos' }; carte.placer(position.dernier, { guidage: false, cap: null, bas: 0, duree: 0 }); dessiner(); rendre(); cadrer();
  if (v.metres > 2000) bulle(`${km(v.metres)} parcourus.`, { action: { nom: 'Carte souvenir', faire: () => { voyage = v; ouvrirSouvenir(); } } });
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

/** « A 7 » → cartouche rouge, « D 906 » → jaune, « E 15 » → vert : les couleurs des vrais panneaux français. */
const REF = /^([ANDEMC])\s?(\d+[A-Za-z]*)$/;
function rues(l: string[]): Node[] {
  return l.slice(0, 3).map((r) => { const m = r.match(REF); return m ? h(`span.cartouche.${m[1]}`, `${m[1]} ${m[2]}`) : h('span.rue', r); });
}
const G = (() => {
  const vitesse = h('b', '0'), unite = h('small', 'km/h'), limite = h('div.limite', { hidden: true, role: 'img' });
  return { fleche: h('div.p-fleche'), dans: h('b.p-dans'), noms: h('div.p-noms'), vers: h('div.p-vers'), voies: h('div.p-voies', { 'aria-hidden': 'true' }), puis: h('div.p-puis'), arrivee: h('b'), reste: h('span'), vitesse, unite, limite, compteur: h('div.compteur', h('div.vitesse', vitesse, unite), limite) };
})();
let derniereManoeuvre: Manoeuvre | null = null;
function majGuidage(a: Avancee) {
  const m = a.prochaine;
  if (panneau.hidden || derniereManoeuvre !== m) {
    derniereManoeuvre = m; panneau.hidden = false;
    G.fleche.replaceChildren(fleche(m.type));
    if (m.type === 26 && m.rondPoint) G.fleche.append(h('span.sortie-rp', String(m.rondPoint)));
    G.noms.replaceChildren(...(m.sortie ? [h('span.sortie', `Sortie ${m.sortie}`)] : []), ...(estArrivee(m) ? [h('span.rue', a.reste - a.dans < 60 ? dest?.nom ?? 'Arrivée' : arrets[0]?.nom ?? 'Arrêt')] : m.rues.length ? rues(m.rues) : m.vers ? [] : [h('span.rue', m.texte)]));
    G.vers.textContent = (m.vers ?? '').split(', ').filter((v) => v && !m.rues.includes(v)).join(', ');
    G.voies.replaceChildren(...(m.voies ?? []).slice(0, 7).map((v) => h(v.suivre ? 'span.oui' : 'span', flecheVoie(v.suivre || v.sens))));
    panneau.replaceChildren(h('div.p-cadre', G.fleche, h('div.p-texte', G.dans, G.noms, G.vers)), G.voies, G.puis);
  }
  G.dans.textContent = a.horsRoute ? 'Hors itinéraire' : km(a.dans);
  // Les voies n'aident qu'à l'approche : plus tôt, elles encombrent.
  G.voies.hidden = !m.voies || a.dans > 1500 || a.horsRoute;
  const n = a.suivante, vite = n && n.s - m.s < 400;
  G.puis.hidden = !vite; if (vite) G.puis.replaceChildren('puis', fleche(n.type));
  G.arrivee.textContent = heure(Date.now() + a.resteS * 1000); G.reste.textContent = `${duree(a.resteS)} · ${km(a.reste)}`;
}

// ─────────── Convoi ───────────
let dialogueConvoi: Fenetre | null = null;
function rafraichirConvoi() { dialogueConvoi?.remplir(...contenuConvoi()); }
function ouvrirConvoi() { dialogueConvoi = fenetre('Convoi', contenuConvoi(), { classe: 'haute', ferme: () => { dialogueConvoi = null; } }); }
const lienConvoi = (code: string) => `${location.origin}/#c=${code}`;
function rejoindre(code: string, m: 'cree' | 'lien' | 'code') {
  const entrer = () => { liaison.rejoindre(code, m); position.demarrer(); boutons(); rafraichirConvoi(); if (!dialogueConvoi) ouvrirConvoi(); };
  if (memoire.profil().nom) entrer(); else demanderNom(entrer);
}
function demanderNom(ensuite: () => void, titre = 'Ta voiture dans le convoi', note = 'Ta position ne sera visible que par les membres du convoi. Elle s’efface dès que tu le quittes.') {
  const p = { ...memoire.profil() };
  const valider = () => { p.nom = champ.value.trim(); if (!p.nom) { champ.focus(); return; } memoire.garderProfil(p); f.fermer(); rendre(); ensuite(); };
  const champ = h<'input'>('input#prenom', { type: 'text', maxlength: 16, value: p.nom, autocomplete: 'given-name', placeholder: 'Ton prénom', 'aria-label': 'Ton prénom', onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter') valider(); } });
  const f = fenetre(titre, [h('label.champ', ic('profil'), champ), choixCouleur(p), h('p.note', note), bouton('principal', 'Continuer', valider, { id: 'valider-nom' })]);
  champ.focus();
}
const TEINTES = ['framboise', 'orange', 'violette', 'bleue', 'verte', 'jaune', 'bordeaux', 'turquoise'];
/** La couleur de ma voiture : celle du convoi, qui évite les doublons, sinon la mienne. */
const maCouleur = () => liaison.vue?.membres.find((m) => m.id === liaison.vue!.moi)?.couleur ?? memoire.profil().couleur;
function choixCouleur(p: { couleur: number }, change?: () => void): HTMLElement {
  const g = h('div.couleurs', { role: 'group', 'aria-label': 'Couleur de ta voiture' });
  const peindre = () => g.replaceChildren(...Array.from({ length: 8 }, (_, i) => h('button', { type: 'button', 'aria-label': `Voiture ${TEINTES[i]}`, 'aria-pressed': String(i === p.couleur), onclick: () => { p.couleur = i; vibrer(8); peindre(); change?.(); } }, auto(i, 60))));
  peindre(); return g;
}
function contenuConvoi(): Node[] {
  const code = liaison.code;
  if (!code) {
    const champ = h<'input'>('input#code', { type: 'text', placeholder: 'Code du convoi', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', maxlength: 11, 'aria-label': 'Code du convoi' });
    return [h('div.vide', mascotte('route', 150), h('p.note', 'Voyez-vous sur la carte, choisissez une pause commune et prévenez-vous d’un danger.')),
      bouton('principal', 'Créer un convoi', () => rejoindre(nouveauCode(), 'cree'), { id: 'creer-convoi' }),
      h('form.rejoindre', { onsubmit: (e: Event) => { e.preventDefault(); const c = normaliser(champ.value); if (estCode(c)) rejoindre(c, 'code'); else dialogueConvoi?.avis('Le code fait 8 caractères, par exemple KZT4-8MPQ.'); } }, h('label.champ', champ), h('button.secondaire', { type: 'submit' }, 'Rejoindre'))];
  }
  const v = liaison.vue, partager = async () => {
    const x = { title: 'Convoi WHERIZ', text: 'Rejoins mon convoi sur WHERIZ :', url: lienConvoi(code) };
    try { if (navigator.share) await navigator.share(x); else { await navigator.clipboard.writeText(x.url); dialogueConvoi?.avis('Lien copié.'); } } catch { /* partage annulé */ }
  };
  const qr = () => { const q = qrcode(0, 'M'); q.addData(lienConvoi(code)); q.make(); const n = q.getModuleCount(); let p = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) p += `M${x} ${y}h1v1h-1z`; return svg(`<path fill="#fff" d="M-3-3h${n + 6}v${n + 6}h-${n + 6}z"/><path fill="#0f1b33" d="${p}"/>`, `-3 -3 ${n + 6} ${n + 6}`, 'qr'); };
  const seul = (v?.membres.length ?? 1) < 2;
  const invitation = h('div.code', h('span', h('small', 'Code du convoi'), h('b#code-convoi', joli(code))), bouton(seul ? 'principal' : 'secondaire', 'Inviter', () => void partager(), { icone: 'partager' }));
  return garder(
    seul && h('div.tube.invitation', qr(), h('b', 'Fais scanner ce code'), h('small', 'ou envoie le lien à tes proches')),
    seul && invitation,
    !liaison.enLigne && attente('Connexion au convoi'),
    v && cortege(v, seul),
    v?.destination && (!dest || distance(dest, v.destination) > 200) && h('div.proposition', h('span', h('small', 'Destination du convoi'), h('b', v.destination.nom)), bouton('principal', 'Y aller', () => { dialogueConvoi?.fermer(); if (mode === 'guidage') arreter(); void choisir({ ...v.destination! }); })),
    v && dest && (!v.destination || distance(dest, v.destination) > 200) && bouton('secondaire', `Emmener le convoi à ${dest.nom}`, () => { liaison.envoyer({ t: 'destination', e: enEndroit(dest!) }); }, { icone: 'repere' }),
    v && !seul && blocPause(v),
    v && !seul && h('h3', 'Prévenir le convoi'),
    v && !seul && h('div.phrases', (Object.keys(PHRASES) as Phrase[]).filter((k) => k !== 'arrive').map((k) => h('button', { type: 'button', onclick: () => { if (liaison.envoyer({ t: 'phrase', k })) { dialogueConvoi?.fermer(); bulle(`Envoyé : ${PHRASES[k]}`); } } }, gros(DESSIN_PHRASE[k]), h('span', PHRASES[k])))),
    !seul && invitation,
    h('p.note', 'Ta position n’est visible que par ce convoi.'),
    bouton('lien', 'Quitter le convoi et effacer ma position', () => { liaison.quitter(); carte.convoi([], [], ''); carte.peindre(maCouleur()); if (mode === 'accueil') rendre(); boutons(); rafraichirConvoi(); if (location.hash) history.replaceState(null, '', location.pathname); }, { id: 'quitter-convoi' }),
  );
}
const DESSIN_PHRASE: Record<Phrase, Parameters<typeof gros>[0]> = { pause: 'pause', essence: 'pompe', attends: 'horloge', perdu: 'perdu', ok: 'ok', arrive: 'ok' };
/** Les voitures dans l'ordre de la route, reliées par les perles du logo. */
function cortege(v: Vue, seul: boolean): HTMLElement {
  const x = maRoute(), { route: rangs, ailleurs } = ranger(v.membres, v.moi, (m) => {
    if (!x) return null;
    if (m.id === v.moi) return x.s;
    const p = m.pos && projeter(m.pos, x.r.ligne, x.r.cumul); return p && p.ecart < 300 ? p.s : null;
  });
  return h(seul ? 'div.cortege' : 'div.cortege.tube', h('ul.membres',
    rangs.map((r, i) => voitureDuConvoi(r.m, v, r, rangs.length > 1 && i === 0)),
    ailleurs.length > 0 && rangs.length > 0 && h('small.a-part', 'Pas encore sur ta route'),
    ailleurs.map((m) => voitureDuConvoi(m, v, null, false))));
}
function voitureDuConvoi(m: Membre, v: Vue, r: Rang<Membre> | null, tete: boolean): HTMLElement {
  const moi = m.id === v.moi, ici = position.dernier;
  const ou = !m.enLigne ? `hors ligne ${ilYA(v.maintenant - m.vu)}` : moi ? (tete ? 'toi, en tête' : 'toi') : r?.avance != null ? (Math.abs(r.avance) < 150 ? 'juste à côté' : `${tete ? 'en tête, ' : ''}${km(Math.abs(r.avance))} ${r.avance > 0 ? 'devant' : 'derrière'}`) : m.pos && ici ? `à ${km(distance(ici, m.pos))}` : 'position pas encore reçue';
  return h('li', { class: m.enLigne ? '' : 'loin' }, r?.ecart != null && h('span.ecart', { 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('small', r.ecart < 50 ? 'collées' : km(r.ecart))),
    auto(m.couleur, 58), h('span.qui', h('b', m.nom), h('small', ou)), !moi && m.enLigne && m.pos?.arrivee && h('span.eta', heure(m.pos.arrivee), h('small', 'arrivée')));
}
function surVue(v: Vue, avant: Vue | null) {
  carte.peindre(maCouleur());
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
    bulle(`Le convoi va à ${v.destination.nom}.`, { action: { nom: 'Y aller', faire: () => { if (mode === 'guidage') arreter(); void choisir({ ...v.destination! }); } } });
  if (v.arret && v.arret.de !== v.moi && (v.arret.lat !== avant?.arret?.lat || v.arret.lon !== avant?.arret?.lon)) {
    const a = v.arret, t = `${nom(a.de)} propose une pause : ${a.nom}.`;
    if (mode === 'guidage') dire(t);
    bulle(t, dest ? { mascotte: 'pause', action: { nom: 'Ajouter', faire: () => { arrets = [{ ...a }]; if (mode === 'guidage') { marquer(); void recalculer('Pause ajoutée'); } else void tracer(); } } } : { mascotte: 'pause', action: { nom: 'Y aller', faire: () => void choisir({ ...a }) } });
  }
  suivreVote(v, avant);
  if (mode === 'accueil' && v.membres.length !== avant?.membres.length) rendre();
  boutons(); rafraichirConvoi();
}
function surPhrase(de: string, k: Phrase) {
  const n = liaison.vue?.membres.find((m) => m.id === de)?.nom ?? 'Quelqu’un', t = `${n} : ${PHRASES[k]}`;
  const humeur = ({ pause: 'pause', attends: 'pause', perdu: 'cherche', arrive: 'bravo' } as Partial<Record<Phrase, Humeur>>)[k];
  bulle(t, k === 'pause' || k === 'attends' ? { mascotte: humeur, action: { nom: PHRASES.ok, faire: () => liaison.envoyer({ t: 'phrase', k: 'ok' }) }, ms: 12_000 } : { mascotte: humeur, ms: 12_000 });
  if (mode === 'guidage') dire(t.replace(' : ', ' dit : '));
}
function surFin(r: 'introuvable' | 'complet' | 'ailleurs') {
  carte.convoi([], [], ''); if (mode === 'accueil') rendre(); boutons(); rafraichirConvoi();
  const t = r === 'introuvable' ? 'Aucun convoi en cours avec ce code. Vérifie-le avec la personne qui t’a invité.' : r === 'complet' ? 'Ce convoi est complet (12 voitures).' : 'Ce convoi est ouvert sur un autre écran.';
  if (dialogueConvoi) dialogueConvoi.avis(t); else bulle(t);
}
function signaler() {
  if (!liaison.code) {
    const f = fenetre('Signaler', [h('div.vide', mascotte('coucou', 128), h('h3', 'Préviens ton convoi'), h('p.note', 'Pour l’instant, les signalements sont partagés avec les voitures de ton convoi. Crée-en un pour commencer.')), bouton('principal', 'Ouvrir le convoi', () => { f.fermer(); ouvrirConvoi(); }, { icone: 'convoi' })]);
    return;
  }
  const p = position.dernier; if (!p) { position.demarrer(); bulle('J’attends ta position GPS.'); return; }
  const ici = { lat: p.lat, lon: p.lon };
  const f = fenetre('Que se passe-t-il ?', [h('div.signaler-grille', (Object.keys(SIGNAUX) as TypeSignal[]).map((k) => h(`button.s-${k}`, { type: 'button', onclick: () => { f.fermer(); vibrer(25); if (liaison.envoyer({ t: 'signal', k, ...ici })) bulle(`Merci ! ${SIGNAUX[k]} signalé au convoi.`, { mascotte: 'merci' }); else bulle('Convoi hors ligne : signalement non envoyé.', { mascotte: 'desole' }); } }, h('i', picto(k)), SIGNAUX[k])))]);
}

// ─────────── Pause votée ───────────
/** La route que je suis (ou que je prépare) et ma place dessus. */
function maRoute(): { r: Route; s: number } | null { const r = mode === 'guidage' ? guide?.route : mode === 'apercu' ? route() : null; return r ? { r, s: mode === 'guidage' ? avancee?.s ?? 0 : 0 } : null; }
/** Où se trouve un arrêt pour MOI : chaque voiture du convoi lit sa propre distance. */
function situer(o: Point): { texte: string; m: number | null } {
  const x = maRoute(), p = x && projeter(o, x.r.ligne, x.r.cumul);
  if (x && p && p.ecart < 1600) { const m = p.s - x.s; return m > 0 ? { texte: `dans ${km(m)}, vers ${heure(Date.now() + (tempsA(x.r, p.s) - tempsA(x.r, x.s)) * 1000)}`, m } : { texte: 'déjà passé', m: null }; }
  return { texte: position.dernier ? `à ${km(distance(position.dernier, o))} de toi` : '', m: null };
}
const dejaPrevu = (o: Point) => arrets.some((a) => distance(a, o) < 200);
function ajouterPause(o: OptionPause, msg: string) {
  const x = maRoute(), l: Lieu = { nom: o.nom, lat: o.lat, lon: o.lon };
  if (!x) { void choisir(l); return; }
  if (arretsFaits) { arrets = arrets.slice(arretsFaits); arretsFaits = 0; }
  const s = (p: Point) => projeter(p, x.r.ligne, x.r.cumul).s;
  arrets = [...arrets.filter((a) => distance(a, o) > 200), l].sort((a, b) => s(a) - s(b));
  if (mode === 'guidage') { marquer(); void recalculer(msg); } else { void tracer(); bulle(msg, { mascotte: 'pause' }); }
}
function blocPause(v: Vue): HTMLElement | null {
  const x = v.vote, gagnant = x && x.resultat !== null && x.resultat >= 0 ? x.options[x.resultat] : null;
  if (x && x.resultat === null) return h('div.proposition', h('span', h('small', 'Vote en cours'), h('b', v.moi in x.voix ? 'Tu as répondu' : 'Où s’arrête-t-on ?')), bouton('principal', v.moi in x.voix ? 'Voir' : 'Voter', () => { dialogueConvoi?.fermer(); ouvrirVote(); }, { id: 'voter' }));
  const lancer = maRoute() ? bouton('secondaire', gagnant ? 'Choisir une autre pause' : 'Choisir une pause ensemble', () => { dialogueConvoi?.fermer(); preparerPause(); }, { id: 'pause-groupe', icone: 'pause' }) : h('p.note', 'Lance un trajet pour choisir une pause ensemble sur la route.');
  return h('div.pause-bloc', gagnant && h('div.proposition', h('span', h('small', 'Pause du groupe'), h('b', gagnant.nom), h('small', situer(gagnant).texte)), !dejaPrevu(gagnant) && bouton('principal', 'Ajouter', () => { dialogueConvoi?.fermer(); ajouterPause(gagnant, `Pause ajoutée : ${gagnant.nom}.`); })), lancer);
}
function preparerPause() {
  const voie = choix; let moment: Moment = 'bientot'; const besoins = new Set<Service>(); let ctrl: AbortController | null = null;
  const etat = h('div'), souhaits = h('div.puces', { role: 'group', 'aria-label': 'Ce qu’il vous faut' });
  const peindre = () => souhaits.replaceChildren(...(['manger', 'toilettes', 'enfants'] as const).map((k) => h('button', { type: 'button', 'aria-pressed': String(besoins.has(k)), onclick: () => { if (!besoins.delete(k)) besoins.add(k); peindre(); } }, gros(k), SERVICES[k])));
  const chercher = bouton('principal', 'Proposer trois arrêts', async () => {
    const x = maRoute(), v = liaison.vue; if (!x || !v) return;
    ctrl?.abort(); ctrl = new AbortController(); chercher.disabled = true; etat.replaceChildren(attente('Recherche des meilleurs arrêts'));
    // Personne ne doit faire demi-tour : on cherche devant la voiture la plus avancée.
    const devant = v.membres.reduce((max, m) => { if (m.id === v.moi || !m.enLigne || !m.pos) return max; const p = projeter(m.pos, x.r.ligne, x.r.cumul); return p.ecart < 300 ? Math.max(max, p.s) : max; }, x.s);
    try {
      const l = await chercherPauses(x.r, voiture, { depuis: x.s, devant, moment, besoins: [...besoins], sansPeage: voie === 'gratuit', signal: ctrl.signal });
      if (l.length < 2) { etat.replaceChildren(vide('cherche', l.length ? 'Un seul arrêt trouvé' : 'Aucun arrêt trouvé', l.length ? `Seulement ${l[0].nom}. Essaie un autre moment pour avoir le choix.` : 'Essaie un autre moment, ou demande moins de services.')); return; }
      if (liaison.envoyer({ t: 'vote-ouvrir', options: l })) f.fermer(); else etat.replaceChildren(h('p.avis', { role: 'alert' }, 'Convoi hors ligne. Réessaie dans un instant.'));
    } catch (e) { if (!ctrl.signal.aborted) { console.error(e); etat.replaceChildren(vide('desole', 'Pas de réponse', 'Les données des stations ne répondent pas. Réessaie dans un instant.')); } } finally { chercher.disabled = false; }
  }, { id: 'proposer-pause', icone: 'pause' });
  const f = fenetre('Pause du groupe', [h('div.vide', mascotte('pause', 120)), h('h3', 'Quand ?'), puces<Moment>('Quand', [['bientot', 'Bientôt'], ['demi', 'Dans 30 min'], ['heure', 'Dans 1 h']], () => moment, (m) => { moment = m; }),
    h('h3', 'Il vous faut'), souhaits, etat, chercher, h('p.note', 'Chacun vote depuis sa voiture. En roulant, laisse un passager répondre.')], { ferme: () => ctrl?.abort() });
  peindre();
}
let dialogueVote: Fenetre | null = null;
function ouvrirVote() { if (!liaison.vue?.vote || dialogueVote) return; dialogueVote = fenetre('Où s’arrête-t-on ?', contenuVote(), { ferme: () => { dialogueVote = null; } }); }
function contenuVote(): Node[] {
  const v = liaison.vue, x = v?.vote; if (!v || !x) return [vide('pause', 'Pas de vote en cours', 'Lance une pause depuis le convoi.')];
  const ouvert = x.resultat === null, mien = x.voix[v.moi], reste = Math.max(0, Math.round((x.fin - v.maintenant) / 1000)), enLigne = v.membres.filter((m) => m.enLigne).length;
  const voter = (i: number) => { vibrer(20); liaison.envoyer({ t: 'vote', i }); };
  return garder(
    ...x.options.map((o, i) => h('button.arret-propose', { type: 'button', disabled: !ouvert, 'aria-pressed': String(mien === i), 'data-gagnant': x.resultat === i ? 'oui' : undefined, onclick: () => voter(i) },
      h('span.haut-arret', h('b', o.nom), x.resultat === i ? h('span.retenu', 'Retenu') : h('span.atout', ATOUTS[o.atout])), h('span.ou-arret', situer(o).texte),
      h('span.services', o.services.map((k) => h('span', { role: 'img', 'aria-label': SERVICES[k], title: SERVICES[k] }, gros(k))), o.prix !== null && h('span.prix-arret', prixLitre(o.prix).replace(' ', '\u00a0'))),
      h('span.votants', v.membres.filter((m) => x.voix[m.id] === i).map((m) => h('span.votant', auto(m.couleur, 34), m.nom))))),
    x.resultat === -1 && h('p.note', 'Personne n’a choisi d’arrêt cette fois.'),
    ouvert && h('div.duo', h('button.secondaire', { type: 'button', id: 'je-passe', 'aria-pressed': String(mien === -1), onclick: () => voter(-1) }, mien === -1 ? 'Tu passes ton tour' : 'Je passe'), x.de === v.moi && bouton('secondaire', 'Clore le vote', () => { liaison.envoyer({ t: 'vote-fermer' }); }, { id: 'clore-vote' })),
    ouvert && h('p.note', `${Object.keys(x.voix).length} réponse${Object.keys(x.voix).length > 1 ? 's' : ''} sur ${enLigne}. Fin du vote dans ${reste < 60 ? `${reste} s` : `${Math.floor(reste / 60)} min ${String(reste % 60).padStart(2, '0')}`}.`));
}
function suivreVote(v: Vue, avant: Vue | null) {
  const x: Vote | null = v.vote, y = avant?.vote ?? null;
  if (x && x.resultat === null && x.id !== y?.id && avant) {
    if (x.de === v.moi) { ouvrirVote(); return; }
    const t = `${v.membres.find((m) => m.id === x.de)?.nom ?? 'Quelqu’un'} propose une pause.`;
    bulle(`${t} On vote ?`, { mascotte: 'pause', action: { nom: 'Voter', faire: ouvrirVote }, ms: Math.max(5000, x.fin - v.maintenant) });
    if (mode === 'guidage') dire(`${t} ${x.options.length} choix. Demande à un passager de voter.`);
  } else if (x && x.resultat !== null && y?.id === x.id && y.resultat === null) {
    dialogueVote?.fermer();
    const o = x.options[x.resultat];
    if (!o) { bulle('Vote terminé : personne n’a choisi d’arrêt.', { mascotte: 'pause' }); return; }
    const ou = situer(o); if (mode === 'guidage') dire(`Pause choisie : ${o.nom}${ou.m ? `, dans ${kmDits(ou.m)}` : ''}.`);
    // Voter, c'est accepter le résultat. Qui passe son tour, ou n'a pas répondu, décide ensuite.
    if ((x.voix[v.moi] ?? -1) >= 0 && maRoute()) ajouterPause(o, `Pause choisie : ${o.nom}. Ajoutée à ton trajet.`);
    else bulle(`Pause choisie : ${o.nom}.`, { mascotte: 'pause', action: { nom: maRoute() ? 'Ajouter' : 'Y aller', faire: () => ajouterPause(o, `Pause ajoutée : ${o.nom}.`) } });
  } else if (dialogueVote) dialogueVote.remplir(...contenuVote());
}

// ─────────── Profil ───────────
function definirRepere(k: 'maison' | 'travail', ensuite?: () => void) { ouvrirRecherche(k === 'maison' ? 'Où habites-tu ?' : 'Où travailles-tu ?', (l) => { memoire.garderRepere(k, l); rendre(); ensuite?.(); }); }
function ouvrirProfil() {
  const p = { ...memoire.profil() }, garderProfil = () => { memoire.garderProfil(p); rendre(); };
  const champ = h<'input'>('input#mon-prenom', { type: 'text', maxlength: 16, value: p.nom, autocomplete: 'given-name', placeholder: 'Ton prénom', 'aria-label': 'Ton prénom', onchange: () => { p.nom = champ.value.trim(); garderProfil(); } });
  const repere = (k: 'maison' | 'travail') => { const l = memoire.repere(k); return h('li', h('button', { type: 'button', onclick: () => { f.fermer(); definirRepere(k, ouvrirProfil); } }, gros(k), h('span', h('b', k === 'maison' ? 'Maison' : 'Travail'), h('small', l ? `${l.nom}${l.detail ? `, ${l.detail}` : ''}` : 'Ajouter une adresse')))); };
  let voix = estMuet() ? 'non' : 'oui';
  const f = fenetre('Mon profil', [
    h('div.identite', mascotte('coucou', 92), h('div', logo(150), h('small', 'Tes réglages restent sur ce téléphone.'))),
    h('label.champ', ic('profil'), champ), h('h3', 'Ta voiture'), choixCouleur(p, garderProfil),
    h('ul.lieux', repere('maison'), repere('travail'), h('li', h('button', { type: 'button', id: 'ma-voiture', onclick: () => { f.fermer(); reglerVoiture(); } }, gros('voiture'), h('span', h('b', 'Ma voiture'), h('small', voitureReglee ? `${CARBURANTS[voiture.carburant]}, ${String(voiture.conso).replace('.', ',')} L / 100 km` : 'Pour estimer le carburant et trouver le bon plein')))),
      h('li', h('button', { type: 'button', id: 'mes-economies', onclick: () => { f.fermer(); ouvrirEconomies(); } }, gros('tirelire'), h('span', h('b', 'Mes économies'), h('small', `${euros(totalEconomies(memoire.economies(), new Date().getFullYear()))} cette année`))))),
    h('h3', 'Apparence'), puces<Apparence>('Apparence', [['auto', 'Auto', 'auto'], ['jour', 'Jour', 'soleil'], ['nuit', 'Nuit', 'lune']], memoire.apparence, (a) => { memoire.garderApparence(a); appliquer(); }),
    h('p.note', 'En auto, la nuit s’allume au coucher du soleil, là où tu te trouves.'),
    h('h3', 'Voix du guidage'), puces('Voix du guidage', [['oui', 'Activée', 'son'], ['non', 'Coupée', 'muet']], () => voix, (v) => { if (v !== voix) basculer(); voix = v; }),
  ], { classe: 'haute' });
}
function bienvenue() {
  memoire.accueillir();
  const ligne = (i: Dessin, t: string, d: string) => h('li', h('i', gros(i)), h('span', h('b', t), h('small', d)));
  const f = fenetre('Bienvenue sur WHERIZ', [h('div.accueil', logo(280), mascotte('coucou', 150), h('h2', 'La route, mais ensemble'),
    h('ul', ligne('pompe', 'Le plein au meilleur prix', 'Prix officiels, vrai détour compris'), ligne('convoi', 'Roulez en convoi', 'Tout le monde sur la même carte'), ligne('peage', 'Le vrai coût du trajet', 'Temps, péage et carburant avant de partir')),
    bouton('principal', 'C’est parti', () => { f.fermer(); position.demarrer(); }, { id: 'cest-parti' }), h('p.note', 'WHERIZ va demander ta position pour te guider.'))], { classe: 'bienvenue' });
}

// ─────────── Affichage ───────────
function boutons() {
  if (mode === 'spectateur') { flottants.replaceChildren(h('div.pile', rond('cible', 'Recadrer le trajet', () => spectacle?.recentrer()))); return; }
  const n = liaison.vue?.membres.filter((m) => m.enLigne).length ?? 0;
  const convoi = rond('convoi', 'Convoi', ouvrirConvoi, { classe: liaison.code ? '.actif' : '' }); if (n > 1) convoi.append(h('span.badge', String(n)));
  const recentrer = mode === 'guidage' || (mode === 'accueil' && enRoute) ? !carte.suivre : mode === 'accueil', conduite = mode === 'guidage' || (mode === 'accueil' && enRoute);
  flottants.replaceChildren(...garder(
    conduite && G.compteur,
    h('div.pile',
      recentrer && rond('cible', 'Recentrer sur ma position', () => {
        if (!position.dernier) { position.demarrer(); if (position.refusee) bulle('La position est bloquée. Sur iPhone : Réglages, Confidentialité, Service de localisation, Safari.', { mascotte: 'desole' }); return; }
        if (mode === 'guidage' || enRoute) { carte.suivre = true; boutons(); surPosition(position.dernier); } else carte.aller(position.dernier);
      }, { classe: conduite ? '.recentrer' : '' }),
      mode !== 'accueil' && mode !== 'arrivee' && convoi,
      (mode === 'accueil' || mode === 'guidage') && rond('alerte', 'Signaler', signaler, { classe: '.signaler' })),
  ));
}
const choisirVoie = (c: Choix) => { if (choix === c) return; choix = c; annuleEssence.abort(); essence = { etat: 'repos' }; montrerStations(); dessiner(); rendre(); cadrer(); };
function carteChoix(c: Choix, r: Route, nouveau: boolean): HTMLElement {
  const x = couts(r), total = x.peage + (x.carburant ?? 0), prix = h('b.montant'), ecrire = (n: number) => (total ? `≈ ${n} €` : 'Gratuit');
  if (nouveau && total) compter(prix, total, ecrire); else prix.textContent = ecrire(total);
  return h('button.choix', { type: 'button', 'aria-pressed': String(choix === c), onclick: () => choisirVoie(c) },
    h('small', c === 'gratuit' ? 'Le moins cher' : routes.gratuit ? 'Le plus rapide' : 'Itinéraire'), h('b.temps', duree(r.temps)), h('span.total', prix, h('small', x.carburant !== null ? 'péage + carburant' : x.peage ? 'de péage' : 'aucun péage')));
}
/** Une seule phrase pour trancher entre les deux routes. */
function comparaison(): HTMLElement | null {
  const a = routes.rapide, b = routes.gratuit; if (!a || !b) return null;
  const x = couts(a), y = couts(b), gain = x.peage + (x.carburant ?? 0) - y.peage - (y.carburant ?? 0);
  return h('p.compare', gain > 0 ? `Sans péage : ${gain} € de moins, ${duree(b.temps - a.temps)} de plus.` : `Même prix : l’autoroute fait gagner ${duree(b.temps - a.temps)}.`);
}
function detailTrajet(r: Route): HTMLElement {
  const x = couts(r);
  return h('div.details',
    h('ul.postes', h('li', gros('peage'), h('span', 'Péage'), h('b', x.peage ? `≈ ${x.peage} €` : 'Aucun')), h('li', gros('pompe'), h('span', 'Carburant'), x.carburant !== null ? h('b', `≈ ${x.carburant} €`) : bouton('lien', 'Régler ma voiture', () => reglerVoiture()))),
    h('p.note', x.carburant !== null ? 'Péage estimé pour une voiture, carburant au prix moyen du jour.' : 'Péage estimé pour une voiture.'),
    h('div.discrets', !depart && h('button.discret', { type: 'button', id: 'simuler', onclick: () => demarrer(true) }, ic('lecture'), 'Simuler le trajet'),
      h('button.discret', { type: 'button', id: 'groupe', 'aria-pressed': String(enGroupe), onclick: () => { enGroupe = !enGroupe; vibrer(8); rendre(); } }, ic('groupe'), enGroupe ? 'En groupe' : 'Trajet en groupe'), enGroupe && h('button.discret.lie', { type: 'button', id: 'frais', onclick: () => ouvrirFrais(r.longueur, r.peage) }, ic('frais'), 'Partager les frais')));
}
let modeAffiche = '';
function rendre() {
  if (mode === 'spectateur') return;
  carte.peindre(maCouleur());
  document.body.dataset.mode = mode;
  // Le panneau ne glisse qu'en changeant d'écran, pas à chaque mise à jour.
  const entre = modeAffiche !== mode; modeAffiche = mode;
  feuille.className = `feuille${mode === 'arrivee' ? ' arrivee' : ''}${entre ? ' entree' : ''}`; if (entre) feuille.scrollTop = 0;
  haut.hidden = mode !== 'accueil';
  app.dataset.replie = String(mode === 'accueil' && !accueilOuvert);
  if (mode === 'accueil') rendreAccueil(); else if (mode === 'apercu') rendreApercu(); else if (mode === 'guidage') rendreGuidage(); else rendreArrivee();
  boutons();
}
function plier(o: boolean) { deplie = o; vibrer(8); rendre(); }
/** La mascotte vit au rythme de la journée. */
function moment(): { salut: string; humeur: Humeur } {
  const x = new Date().getHours();
  return x < 5 ? { salut: 'Bonsoir', humeur: 'pause' } : x < 11 ? { salut: 'Bonjour', humeur: 'pause' } : x < 18 ? { salut: 'Salut', humeur: 'coucou' } : { salut: 'Bonsoir', humeur: 'route' };
}
function rendreAccueil() {
  const p = memoire.profil(), r = memoire.recents(), n = liaison.vue?.membres.length ?? 0, eco = totalEconomies(memoire.economies(), new Date().getFullYear()), m = moment();
  const lieu = (icone: Icone, nom: string, clic: () => void, detail?: string) => h('button', { type: 'button', onclick: clic, title: detail }, gros(icone), h('span', nom));
  const raccourci = (k: 'maison' | 'travail') => { const l = memoire.repere(k); return lieu(k, k === 'maison' ? 'Maison' : 'Travail', () => (l ? void choisir(l) : definirRepere(k)), l?.nom); };
  haut.replaceChildren(logo(118), h('div.coin',
    ...garder(eco > 0 && h('button.pilule', { type: 'button', id: 'economies', 'aria-label': `Mes économies : ${euros(eco)}`, onclick: ouvrirEconomies }, gros('tirelire'), `${Math.floor(eco)} €`)),
    h('button.rond', { type: 'button', id: 'profil', 'aria-label': 'Mon profil', onclick: ouvrirProfil }, p.nom ? auto(p.couleur, 46) : ic('profil'))));
  const chercher = h('button.recherche.tube', { type: 'button', id: 'ou', onclick: () => ouvrirRecherche('On va où ?', (l) => void choisir(l)) }, ic('loupe'), accueilOuvert ? 'Ville, adresse, lieu…' : 'On va où ?');
  feuille.replaceChildren(...garder(
    poignee(() => accueilOuvert, (o) => { accueilOuvert = o; vibrer(8); rendre(); }),
    accueilOuvert && h('div.salut', h('h1', `${m.salut}${p.nom ? ` ${p.nom}` : ''},`, h('br'), 'on va où ?'), mascotte(m.humeur, 118)),
    chercher,
    accueilOuvert && h('div.reperes', raccourci('maison'), raccourci('travail'), ...r.map((x) => lieu('horloge', x.nom, () => void choisir(x), x.detail))),
    accueilOuvert && questionPlein(),
    accueilOuvert && h('div.tuiles', tuile('pompe', 'Plein pas cher', ouvrirPlein, { id: 'plein' }), tuile('convoi', liaison.code ? `Convoi (${n || 1})` : 'Convoi', ouvrirConvoi, { id: 'convoi' }), tuile('voiture', 'Ma voiture', () => reglerVoiture())),
    accueilOuvert && position.refusee && h('p.note', 'Sans ta position, tu peux quand même préparer un trajet et le simuler.'),
  ));
}
function rendreApercu() {
  stationsAffichees = vueStations();
  if (stationsAffichees) {
    zoneEssence = h('div.essence', contenuEssence());
    feuille.replaceChildren(h('div.vers', h('div', h('h2', 'Où faire le plein ?')), rond('fermer', 'Revenir au trajet', fermerStations)), zoneEssence);
    return;
  }
  const o = origine(), rt = route(), nouveau = !!rt && presente !== rt; if (rt) presente = rt;
  zoneEssence = h('div.essence', contenuEssence());
  const part = (a: Point) => (rt ? projeter(a, rt.ligne, rt.cumul).s / rt.longueur : .5);
  feuille.replaceChildren(...garder(
    h('div.vers', h('div', h('h2', dest!.nom), h('button.depuis', { type: 'button', id: 'depart', onclick: () => ouvrirRecherche('Point de départ', (l) => { depart = l; void tracer(); }, () => { depart = null; void tracer(); }) }, depart ? `depuis ${depart.nom}` : o ? 'depuis ma position' : 'choisir un départ'), rt && h('span.distance', km(rt.longueur))), rond('fermer', 'Annuler ce trajet', fermerApercu)),
    rt && perles(arrets.map((a) => ({ nom: a.nom, part: part(a) })), nouveau),
    ...arrets.map((a, i) => h('div.etape', h('i'), h('span', a.nom), bouton('lien', 'Retirer', () => { arrets = arrets.filter((_, j) => j !== i); void tracer(); }))),
    !o && calcul.etat === 'repos' && (position.refusee ? h('p.note', 'Position bloquée : choisis un point de départ.') : attente('Recherche de ta position')),
    calcul.etat === 'cours' && attente('Calcul de l’itinéraire'),
    calcul.etat === 'erreur' && h('div.vide', mascotte('desole', 110), h('p.avis', { role: 'alert' }, calcul.msg!), bouton('secondaire', 'Réessayer', () => void tracer())),
    rt && h('div.choix-liste', (['rapide', 'gratuit'] as const).filter((c) => routes[c]).map((c) => carteChoix(c, routes[c]!, nouveau))),
    rt && comparaison(),
    rt && !arrets.length && zoneEssence,
    rt && h('button.deplier', { type: 'button', id: 'plus', 'aria-expanded': String(deplie), onclick: () => plier(!deplie) }, deplie ? 'Moins de détails' : 'Détails et options', ic('chevron')),
    rt && deplie && detailTrajet(rt),
    rt && depart && h('p.note', 'Pour être guidé en vrai, pars de ta position.'),
    rt && h('div.duo.partir', rond(meneur.actif ? 'direct' : 'partager', 'Partager ce trajet', ouvrirPartage, { id: 'partager' }), depart ? bouton('principal', 'Simuler', () => demarrer(true), { id: 'simuler', icone: 'lecture' }) : bouton('principal', 'Démarrer', () => demarrer(false), { id: 'demarrer' })),
  ));
}
function rendreGuidage() {
  const sim = position.simulation;
  const plieur = rond('chevron', deplie ? 'Replier les options' : 'Plus d’options', () => plier(!deplie), { classe: '.plier', id: 'options' }); plieur.setAttribute('aria-expanded', String(deplie));
  feuille.replaceChildren(...garder(
    h('div.bilan', rond('fermer', 'Arrêter le guidage', quitterGuidage, { classe: '.quitter', id: 'arreter' }), h('div', G.arrivee, G.reste, meneur.actif && h('p.direct', meneur.proches ? `En direct pour ${meneur.proches} proche${meneur.proches > 1 ? 's' : ''}` : 'Direct actif')), plieur),
    deplie && h('div.tuiles', tuile('pompe', 'Plein', ouvrirPlein, { id: 'station' }), tuile('direct', 'Suis-moi', suisMoi, { id: 'direct', badge: meneur.proches ? String(meneur.proches) : undefined }), tuile(estMuet() ? 'muet' : 'son', estMuet() ? 'Voix coupée' : 'Voix', () => { basculer(); rendre(); }, { id: 'voix' }),
      sim && tuile('lecture', `Vitesse ×${sim.facteur}`, (e) => { const s = position.simulation; if (!s) return; s.facteur = s.facteur === 1 ? 5 : s.facteur === 5 ? 20 : s.facteur === 20 ? 60 : 1; (e.currentTarget as HTMLElement).lastElementChild!.textContent = `Vitesse ×${s.facteur}`; }, { id: 'vitesse-sim' })),
  ));
}
function rendreArrivee() {
  const v = voyage!, chemin = progression(maCouleur()), chiffre = (d: Dessin, fin: number, ecrire: (n: number) => string, nom: string) => { const b = h('b'); compter(b, fin, ecrire, 900); return h('li', gros(d), b, h('small', nom)); };
  feuille.replaceChildren(...garder(mascotte('bravo', 156), h('div', h('h1', 'Tu es arrivé !'), h('p.ou-arrivee', dest?.nom ?? '')), chemin.el,
    h('ul.bilan-trajet', chiffre('rue', v.metres, km, 'parcourus'), chiffre('horloge', Math.round(v.ms / 1000), duree, 'de route'),
      gagne > 0 ? chiffre('tirelire', gagne, (n) => `${n} €`, v.simule ? 'en vrai' : 'économisés') : v.voitures > 1 ? chiffre('convoi', v.voitures, String, 'voitures') : null),
    gagne > 0 && h('p.note', v.simule ? 'En vrai, tu aurais fait cette économie en évitant le péage.' : 'Une belle économie en évitant le péage !'), questionPlein(),
    bouton('principal', 'On immortalise ?', ouvrirSouvenir, { id: 'souvenir', icone: 'photo' }),
    h('div.duo', enGroupe && bouton('secondaire', 'Frais', () => ouvrirFrais(v.metres, v.peage), { id: 'frais', icone: 'frais' }), bouton('secondaire', 'Terminer', fermerApercu, { id: 'fini' }))));
  // La voiture finit le chemin sous tes yeux.
  chemin.maj(0); requestAnimationFrame(() => requestAnimationFrame(() => chemin.maj(1)));
}

// ─────────── Partage des frais ───────────
const montant = (t: string) => { const n = Number(t.replace(',', '.').replace(/[^\d.]/g, '')); return Number.isFinite(n) && n >= 0 && n < 100_000 ? Math.round(n * 100) / 100 : 0; };
const enTexte = (n: number) => (n ? String(n).replace('.', ',') : '');
function ouvrirFrais(metres: number, peage: number) {
  const x: Frais = { peage: peageEuros(peage), carburant: 0, autres: 0, personnes: memoire.personnes(), retour: false }; let touche = false;
  const champs = {} as Record<'peage' | 'carburant' | 'autres', HTMLInputElement>;
  const ligne = (cle: keyof typeof champs, nom: string, aide?: string) => h('label.reglage', h('span', nom, aide && h('small', aide)), h('span.saisie', (champs[cle] = h<'input'>(`input#frais-${cle}`, { type: 'text', inputmode: 'decimal', value: enTexte(x[cle]), placeholder: '0', oninput: () => { x[cle] = montant(champs[cle].value); touche = true; peindre(); } })), '€'));
  const part = h('b'), detail = h('small'), nombre = h('b', { 'aria-live': 'polite' });
  const changer = (d: number) => { x.personnes = Math.max(2, Math.min(9, x.personnes + d)); memoire.garderPersonnes(x.personnes); vibrer(8); peindre(); };
  const moins = rond('moins', 'Une personne de moins', () => changer(-1)), plusUn = rond('plus', 'Une personne de plus', () => changer(1));
  const peindre = () => { part.textContent = euros(partFrais(x)); detail.textContent = `chacun, sur ${euros(totalFrais(x))} au total`; nombre.textContent = String(x.personnes); moins.disabled = x.personnes <= 2; plusUn.disabled = x.personnes >= 9; envoyer.disabled = !totalFrais(x); };
  const envoyer = bouton('principal', 'Envoyer la demande', async () => {
    const ou = villeDe(dest), postes = garderTexte([x.peage && `péage ${euros(x.peage)}`, x.carburant && `carburant ${euros(x.carburant)}`]).join(', ');
    const t = `${ou ? `Trajet vers ${ou}` : 'Notre trajet'}${x.retour ? ', aller-retour' : ''} : ${postes}${x.retour && postes ? ' par trajet' : ''}${x.autres ? `${postes ? ', ' : ''}autres ${euros(x.autres)}` : ''}. Total ${euros(totalFrais(x))}${touche ? '' : ' (estimation)'}, soit ${euros(partFrais(x))} chacun à ${x.personnes}.`;
    if (await partagerLien('Partage des frais', t, `${location.origin}/`) === 'copie') f.avis('Message copié. Colle-le dans ta conversation.');
  }, { id: 'envoyer-frais', icone: 'partager' });
  const carbu = ligne('carburant', 'Carburant', voitureReglee ? 'Au prix moyen du jour' : 'À remplir, ou règle ta voiture dans ton profil');
  const f = fenetre('Partager les frais', [h('div.part', part, detail),
    h('div.reglage', h('span', 'Personnes à bord', h('small', 'Toi compris')), h('div.compte', moins, nombre, plusUn)),
    ligne('peage', 'Péage', x.peage ? 'Estimé, corrige avec le ticket' : undefined), carbu, ligne('autres', 'Parking et autres'),
    puces('Trajet', [['non', 'Aller simple'], ['oui', 'Aller-retour']], () => (x.retour ? 'oui' : 'non'), (r) => { x.retour = r === 'oui'; peindre(); }),
    h('p.note', 'Le conducteur paie sa part comme les autres : on partage les frais, on ne fait pas de bénéfice.'), h('div.pied', envoyer)]);
  peindre();
  if (voitureReglee) void prixMoyen(voiture.carburant).then((p) => { if (!p || champs.carburant.value) return; x.carburant = Math.round((metres / 100_000) * voiture.conso * p); champs.carburant.value = enTexte(x.carburant); peindre(); });
}
const garderTexte = (l: (string | 0)[]) => l.filter((x): x is string => !!x);

// ─────────── Économies ───────────
function questionPlein(): HTMLElement | null {
  const p = memoire.pleinPrevu();
  return p && h('div.proposition', { id: 'question-plein' }, ic('pompe'), h('span', h('small', `Station, ${p.ville}`), h('b', 'Tu as fait le plein ?')), bouton('principal', 'Répondre', confirmerPlein));
}
function confirmerPlein() {
  const p = memoire.pleinPrevu(); if (!p) return;
  let litres = p.litres; const gain = h('b'), detail = h('small', `par rapport au prix moyen ${p.quoi === 'autoroute' ? 'sur l’autoroute' : 'des stations comparées'}`);
  const peindre = () => { const g = gainPlein(p, litres); gain.textContent = euros(Math.max(0, g)); oui.disabled = g <= 0; };
  const finir = () => { memoire.garderPlein(null); f.fermer(); rendre(); };
  const champ = h<'input'>('input#litres', { type: 'text', inputmode: 'decimal', value: enTexte(p.litres), oninput: () => { litres = Math.min(150, montant(champ.value)); peindre(); } });
  const oui = bouton('principal', 'Ajouter à mes économies', () => { const g = gainPlein(p, litres); memoire.ajouterEconomie({ t: Date.now(), type: 'plein', lieu: p.ville, euros: g }); finir(); vibrer(30); bulle(`${euros(g)} de plus dans ta tirelire !`, { mascotte: 'tirelire' }); }, { id: 'ajouter-economie', icone: 'tirelire' });
  const f = fenetre('Ton plein', [h('div.part', gain, detail), h('label.reglage', h('span', 'Litres mis', h('small', `${p.ville}, ${prixLitre(p.prix)} le litre`)), h('span.saisie', champ, 'L')), oui, bouton('secondaire', 'Je n’ai pas fait le plein', finir, { id: 'pas-de-plein' })]);
  peindre();
}
const PALIERS = [10, 25, 50, 100, 200, 300, 500, 750, 1000, 1500, 2000, 5000];
/** Le prochain palier, et ce qu'il manque pour y arriver. */
function objectif(t: number): HTMLElement {
  const but = PALIERS.find((p) => p > t) ?? Math.ceil((t + 1) / 1000) * 1000, avant = PALIERS.filter((p) => p <= t).at(-1) ?? 0, chemin = progression(null);
  chemin.maj((t - avant) / (but - avant));
  return h('div.objectif', chemin.el, h('small', `Encore ${euros(but - t)} avant ${but} €`));
}
function ouvrirEconomies() {
  const f = fenetre('Mes économies', [], { classe: 'haute', ferme: () => { if (mode === 'accueil') rendre(); } });
  const peindre = () => {
    const l = memoire.economies(), an = new Date().getFullYear(), t = totalEconomies(l, an), tout = totalEconomies(l), jour = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' });
    f.remplir(...garder(
      h('div.tube.tirelire', mascotte('tirelire', 130), h('b', euros(t)), h('span', `économisés en ${an}`), objectif(t), tout > t && h('small', `${euros(tout)} depuis le début`)),
      !l.length && h('p.note', 'Choisis une station conseillée ou une route sans péage : à l’arrivée, l’économie s’ajoute ici.'),
      l.length > 0 && h('ul.membres', l.slice(0, 50).map((e) => h('li', gros(e.type === 'plein' ? 'pompe' : 'peage'), h('span', h('b', e.type === 'plein' ? `Plein${e.lieu ? ` à ${e.lieu}` : ''}` : `Péage évité${e.lieu ? `, ${e.lieu}` : ''}`), h('small', jour.format(e.t))), h('span.eta', `+${euros(e.euros)}`), rond('fermer', 'Retirer cette économie', () => { memoire.retirerEconomie(e.t); peindre(); })))),
      t > 0 && bouton('principal', 'Partager', async () => { if (await partagerLien('Mes économies WHERIZ', `J’ai économisé ${euros(t)} en ${an} sur la route avec WHERIZ.`, `${location.origin}/`) === 'copie') f.avis('Message copié.'); }, { icone: 'partager' }),
      h('p.note', 'Ce sont des estimations, par rapport au prix moyen de l’autoroute ou des stations comparées. Les simulations ne comptent pas, et tout reste sur ce téléphone.')));
  };
  peindre();
}

// ─────────── Carte souvenir ───────────
function ouvrirSouvenir() {
  const v = voyage; if (!v) return;
  const toile = h<'canvas'>('canvas.apercu-souvenir', { width: LARGEUR, height: HAUTEUR, role: 'img', 'aria-label': `Carte souvenir : ${km(v.metres)}` }), c = toile.getContext('2d')!;
  const r: Reglages = { titre: v.ville, place: 'milieu', photo: null, x: .5, y: .5 };
  let cadre: HTMLImageElement | null = null, fichier: File | null = null, prevu = 0, minuteur: number | undefined;
  const peut = (f: File) => { try { return !!navigator.canShare?.({ files: [f] }); } catch { return false; } };
  // L'image est prête avant l'appui : l'iPhone refuse le partage si on la fabrique trop tard.
  const fabriquer = () => toile.toBlob((b) => { if (!b) return; fichier = new File([b], 'wheriz-souvenir.jpg', { type: 'image/jpeg' }); const p = peut(fichier); envoyer.disabled = message.disabled = false; message.hidden = aide.hidden = !p; envoyer.lastElementChild!.textContent = p ? 'En story' : 'Enregistrer l’image'; }, 'image/jpeg', .92);
  const redessiner = () => { cancelAnimationFrame(prevu); prevu = requestAnimationFrame(() => { if (!cadre) return; dessinerSouvenir(c, cadre, v, r); envoyer.disabled = message.disabled = true; clearTimeout(minuteur); minuteur = window.setTimeout(fabriquer, 250); }); };
  const envoyer = bouton('principal', 'Partager', () => {
    if (!fichier) return;
    if (peut(fichier)) {
      // Instagram et Snapchat n'acceptent que l'image : le lien part dans le presse-papiers, prêt à coller dans un sticker.
      navigator.clipboard?.writeText(site).catch(() => undefined);
      navigator.share({ files: [fichier] }).catch(() => undefined); return;
    }
    const url = URL.createObjectURL(fichier), a = h<'a'>('a', { href: url, download: fichier.name }); a.click(); setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }, { id: 'partager-souvenir', icone: 'partager' });
  const site = `${location.origin}/`;
  const message = bouton('secondaire', 'Par message', () => { if (fichier) navigator.share({ files: [fichier], text: `${km(v.metres)} avec WHERIZ ! Viens rouler avec moi : ${site}` }).catch(() => undefined); }, { id: 'message-souvenir', icone: 'message' });
  envoyer.disabled = message.disabled = true; message.hidden = true;
  const aide = h('ul.conseils', { hidden: true }, h('li', h('b', 'Instagram ou Snapchat'), ' : touche « En story ». Le lien de WHERIZ est copié, il te reste à le coller dans le sticker « Lien » ou le trombone.'), h('li', h('b', 'WhatsApp ou SMS'), ' : touche « Par message », le lien part avec la photo.'), h('li', h('b', 'Garder la photo'), ' : choisis « Enregistrer l’image » dans le menu.'));
  const source = (id: string, nom: string, icone: Icone, appareil: boolean) => {
    const champ = h<'input'>(`input#${id}`, { type: 'file', accept: 'image/*', capture: appareil ? 'environment' : undefined, hidden: true, onchange: async () => {
      const p = champ.files?.[0]; champ.value = ''; if (!p) return;
      try { r.photo = await lirePhoto(p); r.x = r.y = .5; glisser.hidden = false; redessiner(); } catch { f.avis('Cette photo ne s’ouvre pas. Essaie avec une autre.'); }
    } });
    return h('div', champ, bouton('secondaire', nom, () => champ.click(), { icone }));
  };
  const glisser = h('p.note', { hidden: true }, 'Glisse la photo avec le doigt pour la recadrer.');
  let doigt: { x: number; y: number } | null = null;
  toile.addEventListener('pointerdown', (e) => { if (r.photo) { doigt = { x: e.clientX, y: e.clientY }; toile.setPointerCapture(e.pointerId); } });
  toile.addEventListener('pointermove', (e) => {
    if (!doigt || !r.photo) return;
    const k = LARGEUR / toile.clientWidth, z = Math.max(960 / r.photo.width, 1358 / r.photo.height), borne = (n: number) => Math.max(0, Math.min(1, n)), sx = r.photo.width * z - 960, sy = r.photo.height * z - 1358;
    if (sx > 1) r.x = borne(r.x - ((e.clientX - doigt.x) * k) / sx);
    if (sy > 1) r.y = borne(r.y - ((e.clientY - doigt.y) * k) / sy);
    doigt = { x: e.clientX, y: e.clientY }; redessiner();
  });
  for (const t of ['pointerup', 'pointercancel'] as const) toile.addEventListener(t, () => { doigt = null; });
  const titre = h<'input'>('input#titre-souvenir', { type: 'text', maxlength: 28, value: r.titre, placeholder: 'Un titre, par exemple « Week-end à Lyon »', 'aria-label': 'Titre de la carte', oninput: () => { r.titre = titre.value.trim(); redessiner(); } });
  const f = fenetre('Carte souvenir', [toile, glisser, h('div.duo', source('photo-prise', 'Photo', 'photo', true), source('photo-choisie', 'Galerie', 'galerie', false)),
    h('label.champ', ic('crayon'), titre), h('div.reglage', h('span', 'Tracé'), puces<Place>('Place du tracé', [['haut', 'Haut'], ['milieu', 'Milieu'], ['bas', 'Bas']], () => r.place, (p) => { r.place = p; redessiner(); })),
    aide, h('p.note', 'La carte est fabriquée sur ton téléphone : ni la photo ni ton tracé ne sont envoyés.'), h('div.pied.duo', message, envoyer)], { classe: 'haute', ferme: () => clearTimeout(minuteur) });
  preparer().then((i) => { cadre = i; redessiner(); }).catch(() => f.avis('Le cadre ne charge pas. Vérifie ta connexion, puis rouvre la carte.'));
}

// ─────────── Démarrage ───────────
function lireLien(): boolean {
  const suivi = normaliser(location.hash.match(/^#s=([^&]+)/)?.[1] ?? '');
  if (estCodeSuivi(suivi)) {
    if (mode === 'guidage') { history.replaceState(null, '', location.pathname); bulle('Termine ton trajet avant d’en suivre un autre.'); return true; }
    if (mode === 'spectateur' || document.body.dataset.mode && modeAffiche !== 'accueil') { location.reload(); return true; }
    mode = 'spectateur'; document.body.dataset.mode = mode; haut.hidden = true; haut.replaceChildren();
    spectacle = regarder(suivi, carte, feuille, () => { location.assign(location.pathname); }); boutons();
    return true;
  }
  const t = lireTrajet(location.hash);
  if (t) {
    history.replaceState(null, '', location.pathname); if (mode === 'guidage') { bulle(`On t’a envoyé un trajet vers ${t.dest.nom}.`, { action: { nom: 'Y aller', faire: () => { arreter(); void choisir(t.dest, { arrets: t.arrets, depart: t.depart, choix: t.sansPeage ? 'gratuit' : 'rapide' }); } } }); return true; }
    void choisir(t.dest, { arrets: t.arrets, depart: t.depart, choix: t.sansPeage ? 'gratuit' : 'rapide' }); return true;
  }
  const c = normaliser(location.hash.match(/^#c=([^&]+)/)?.[1] ?? '');
  if (!estCode(c)) return false;
  history.replaceState(null, '', location.pathname);
  const s = memoire.seance();
  if (s?.code === c) liaison.rejoindre(c, 'retour', s.jeton); else rejoindre(c, 'lien');
  return true;
}
rendre();
const parLien = lireLien();
if ((!parLien || dest) && !spectacle) { const s = memoire.seance(); if (s) liaison.rejoindre(s.code, 'retour', s.jeton); }
window.addEventListener('hashchange', lireLien);
// Si la position a déjà été autorisée, on la prend tout de suite ; sinon on attend que la personne en ait besoin.
void navigator.permissions?.query({ name: 'geolocation' }).then((p) => { if (p.state === 'granted' && !spectacle) position.demarrer(); }).catch(() => undefined);
// Les boutons flottants restent posés juste au-dessus de la feuille, quelle que soit sa hauteur.
const mesurer = () => { app.style.setProperty('--bas', `${feuille.offsetHeight}px`); carte.bas = feuille.offsetHeight; carte.gauche = feuille.offsetWidth < innerWidth * .8 ? feuille.offsetLeft + feuille.offsetWidth : 0; };
new ResizeObserver(mesurer).observe(feuille); window.addEventListener('resize', mesurer); mesurer();
window.addEventListener('offline', () => bulle('Plus de réseau. Le guidage en cours continue.', { mascotte: 'desole' }));
// L'écran de démarrage s'efface dès que la carte est prête, et jamais plus tard qu'une seconde et demie.
const ouvrir = () => { const d = document.getElementById('demarrage'); if (!d || d.classList.contains('fini')) return; d.classList.add('fini'); setTimeout(() => d.remove(), 300); if (!parLien && !memoire.accueilli()) bienvenue(); };
carte.m.once('load', ouvrir); setTimeout(ouvrir, 1500); setTimeout(chargerMascottes, 3000);
