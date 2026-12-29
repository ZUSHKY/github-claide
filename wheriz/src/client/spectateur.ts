/** « Suis-moi », côté proche : une page qui regarde, sans compte, sans position demandée, sans rien installer. */
import type { SuiviS2C, VueSuivi } from '../shared/protocole.ts';
import type { Vuecarte } from './carte.ts';
import { attente, bouton, logo, mascotte, progression, vide } from './composants.ts';
import { garder, h } from './dom.ts';
import { duree, heure, ilYA, km } from './format.ts';
import { decoder, type Point } from './geo.ts';
import { Prise } from './prise.ts';

export function regarder(code: string, carte: Vuecarte, feuille: HTMLElement, decouvrir: () => void): { recentrer(): void } {
  let v: VueSuivi | null = null, decalage = 0, trace: Point[] = [], cadre = false, coupe = false, complet = false, affiche = '';
  const G = { heure: h('b'), reste: h('span'), etat: h('p.direct') };
  let avance = progression(1);
  const prise = new Prise(`/ws/s/${code}`, {
    ouverte: () => { coupe = false; prise.envoyer({ t: 'voir' }); },
    recu: (m) => {
      const x = m as SuiviS2C;
      if (x.t === 'fin') { complet = true; prise.fermer(); rendre(); return; }
      if (x.t !== 'suivi') return;
      v = x.v; decalage = v.maintenant - Date.now();
      if (v.trace !== undefined) { trace = v.trace ? decoder(v.trace, 5) : []; carte.tracer(trace); }
      dessiner(); rendre();
    },
    perdue: () => { coupe = true; rendre(); },
  });
  const cadrer = () => { const e = v?.etat; if (e) carte.cadrer([e, e.but], feuille.offsetHeight, 110); };
  function dessiner() {
    const e = v?.etat ?? null;
    carte.but(e ? [{ nom: e.ville || 'Arrivée', p: e.but, arret: false }] : []);
    carte.convoi(e ? [{ id: 'elle', nom: v!.nom, couleur: e.couleur, enLigne: v!.enLigne, vu: v!.vu, pos: { lat: e.lat, lon: e.lon, cap: e.cap, vitesse: null, reste: null, arrivee: null } }] : [], [], '');
    if (!e) { cadre = false; return; }
    // La carte resserre d'elle-même à mesure que la voiture approche, sauf si on l'a déplacée.
    if (!cadre) { cadre = true; carte.suivre = false; setTimeout(cadrer, 60); }
  }
  function rendre() {
    const e = v?.etat, cle = complet ? 'complet' : !v ? 'attente' : v.fini ?? (e ? `route${v.nom}${e.ville}${e.simule}${e.couleur}` : v.nom ? 'avant' : 'inconnu');
    if (e && v && !v.fini) {
      const age = Date.now() + decalage - v.vu, frais = v.enLigne && !coupe && age < 30_000;
      G.heure.textContent = heure(e.arrivee); G.reste.textContent = `dans ${duree(Math.max(0, (e.arrivee - Date.now() - decalage) / 1000))} · ${km(e.reste)}`;
      avance.maj(e.fait / Math.max(1, e.fait + e.reste));
      G.etat.className = `direct${frais ? '' : ' pause'}`; G.etat.textContent = coupe ? 'Connexion en cours…' : frais ? 'En direct' : `Dernière position ${ilYA(age)}`;
    }
    if (cle === affiche) return;
    affiche = cle;
    if (e) { avance = progression(e.couleur); avance.maj(e.fait / Math.max(1, e.fait + e.reste)); }
    feuille.className = `feuille entree${cle === 'arrive' ? ' arrivee' : ''}`;
    const invite = bouton('secondaire', 'Découvrir WHERIZ', decouvrir, { id: 'decouvrir' }), nom = v?.nom || 'Ton proche';
    feuille.replaceChildren(...garder(...(cle === 'attente' ? [attente('Connexion au trajet')]
      : cle === 'complet' ? [vide('desole', 'Trop de monde regarde', 'Ce trajet est déjà suivi par trente personnes.'), invite]
      : cle === 'arrive' ? [mascotte('bravo', 150), h('h2', `${nom} est à destination !`), h('p.note', 'Le direct est terminé et sa position est effacée.'), invite]
      : cle === 'arrete' ? [vide('pause', 'Le direct est terminé', `${nom} a arrêté de partager son trajet.`), invite]
      : cle === 'avant' ? [vide('route', `${nom} n’est pas encore en route`, 'Garde cette page ouverte : la carte s’animera au départ.'), invite]
      : cle === 'inconnu' ? [vide('cherche', 'Rien à suivre pour l’instant', 'Ce trajet est terminé, ou n’a pas encore commencé.'), invite]
      : [h('div.salut.enseigne-suivi', h('h1', `${nom} arrive${e!.ville ? ` à ${e!.ville}` : ''}`), mascotte('route', 132)), h('div.tube.bilan.heure-geante', h('div', G.heure, G.reste)), avance.el, G.etat, e!.simule && h('p.note', 'C’est une simulation, pas un vrai trajet.'), h('div.pied-suivi', logo(104), invite)])));
  }
  rendre(); setInterval(rendre, 5000);
  return { recentrer: cadrer };
}
