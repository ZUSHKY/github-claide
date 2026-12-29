/** Composants communs à tous les écrans. */
import { garder, h } from './dom.ts';
import { gros, ic, type Icone } from './icones.ts';

const app = () => document.getElementById('app')!;
type Clic = (e: MouseEvent) => void;

/** Petite vibration quand le téléphone le permet (les iPhone l'ignorent dans Safari). */
export const vibrer = (ms = 12) => { try { navigator.vibrate?.(ms); } catch { /* sans importance */ } };

export const bouton = (style: 'principal' | 'secondaire' | 'lien', texte: string, onclick: Clic, o: { id?: string; icone?: Icone; type?: string; classe?: string } = {}) =>
  h<'button'>(`button.${style}${o.classe ?? ''}`, { type: o.type ?? 'button', id: o.id, onclick }, o.icone && ic(o.icone), h('span', texte));
export const rond = (icone: Icone, nom: string, onclick: Clic, o: { classe?: string; id?: string } = {}) => h<'button'>(`button.rond${o.classe ?? ''}`, { type: 'button', id: o.id, 'aria-label': nom, onclick }, icone === 'convoi' ? gros(icone) : ic(icone));
export const tuile = (icone: Icone, texte: string, onclick: Clic, o: { id?: string; badge?: string } = {}) => h<'button'>('button.tuile', { type: 'button', id: o.id, onclick }, h('i', gros(icone), o.badge && h('span.badge', o.badge)), h('span', texte));
export const attente = (texte: string) => h('p.note.attente', h('i', h('b'), h('b'), h('b')), texte);
export function puces<T extends string | number>(nom: string, l: [T, string, Icone?][], choisi: () => T, choisir: (v: T) => void): HTMLElement {
  const g = h('div.puces', { role: 'group', 'aria-label': nom });
  const peindre = () => g.replaceChildren(...l.map(([v, t, i]) => h('button', { type: 'button', 'aria-pressed': String(choisi() === v), onclick: () => { choisir(v); peindre(); } }, i && ic(i), t)));
  peindre();
  return g;
}

/**
 * La mascotte officielle. Chaque humeur a son dessin et son mouvement : pour ajouter une expression ou une tenue,
 * il suffit de déposer l'image dans public/marque et de changer la ligne correspondante.
 */
const HUMEURS = {
  coucou: { image: 'mascotte', ratio: 720 / 712, geste: 'coucou' }, merci: { image: 'mascotte', ratio: 720 / 712, geste: 'saut' },
  bravo: { image: 'mascotte-photo', ratio: 503 / 480, geste: 'saut' }, desole: { image: 'mascotte-desolee', ratio: 487 / 480, geste: 'calme' },
  cherche: { image: 'mascotte-loupe', ratio: 500 / 480, geste: 'coucou' }, route: { image: 'mascotte-volant', ratio: 387 / 480, geste: 'roule' },
  pause: { image: 'mascotte-pause', ratio: 603 / 480, geste: 'calme' }, tirelire: { image: 'mascotte-tirelire', ratio: 408 / 480, geste: 'saut' },
} as const;
export type Humeur = keyof typeof HUMEURS;
/** `taille` est la hauteur ; la largeur suit les proportions du dessin. */
export const mascotte = (humeur: Humeur, taille = 120) => h('img.mascotte', { src: `/marque/${HUMEURS[humeur].image}.webp`, alt: '', width: Math.round(taille * HUMEURS[humeur].ratio), height: taille, 'data-geste': HUMEURS[humeur].geste, 'data-humeur': humeur, draggable: 'false' });
/** Charge les dessins à l'avance : celui des erreurs sert justement quand le réseau est coupé. */
const gardees: HTMLImageElement[] = [];
export function chargerMascottes() { if (!gardees.length) for (const n of new Set(Object.values(HUMEURS).map((x) => x.image))) { const i = new Image(); i.src = `/marque/${n}.webp`; gardees.push(i); } }
/** La voiture de la mascotte, vue du dessus, dans l'une des huit couleurs du convoi. */
export const auto = (couleur: number, hauteur = 48, alt = '') => h('img.auto', { src: `/marque/voiture-${couleur}.webp`, alt, width: Math.round(hauteur * 236 / 324), height: hauteur, draggable: 'false' });
/** La même voiture vue de derrière et d'en haut, comme dans un jeu de course : pour la conduite. */
export const autoArriere = (couleur: number, hauteur = 70) => h('img.auto', { src: `/marque/arriere-${couleur}.webp`, alt: '', width: Math.round(hauteur * 278 / 316), height: hauteur, draggable: 'false' });
export const logo = (largeur = 240) => h('img.logo', { src: '/marque/logo.webp', alt: 'WHERIZ', width: largeur, height: Math.round(largeur * 372 / 960), draggable: 'false' });
/** Écran vide ou en erreur : la mascotte, une phrase, une action. */
export const vide = (humeur: Humeur, titre: string, texte: string, action?: Node) => h('div.vide', mascotte(humeur, 128), h('h3', titre), h('p.note', texte), action);

/**
 * Le chemin de perles du logo : du départ à l'arrivée, avec les arrêts à leur vraie place sur la route.
 * `anime` fait se poser les perles une à une.
 */
export function perles(arrets: { nom: string; part: number; vedette?: boolean }[], anime: boolean): HTMLElement {
  const n = 17, pris = new Map(arrets.map((a) => [Math.max(1, Math.min(n - 2, Math.round(a.part * (n - 1)))), !!a.vedette] as const).sort((a, b) => Number(a[1]) - Number(b[1])));
  return h(`div.perles${anime ? '.anime' : ''}`, { 'aria-hidden': 'true' }, Array.from({ length: n }, (_, i) => h(i === 0 ? 'i.debut' : i === n - 1 ? 'i.fin' : pris.has(i) ? (pris.get(i) ? 'i.halte.vedette' : 'i.halte') : 'i', { style: `--n:${i}` })));
}
/** La voiture qui avance sur les perles : celles déjà passées sont pleines, les autres attendent. */
export function progression(couleur: number | null): { el: HTMLElement; maj(part: number): void } {
  const n = 15, points = Array.from({ length: n }, (_, i) => h(i === 0 ? 'i.debut' : i === n - 1 ? 'i.fin' : 'i')), voiture = couleur === null ? null : auto(couleur, 46);
  const el = h('div.perles.avance', { role: 'img' }, points, voiture && h('span.roule', voiture));
  return { el, maj(part) { const p = Math.max(0, Math.min(1, part)); el.style.setProperty('--part', String(p)); el.setAttribute('aria-label', `${Math.round(p * 100)} % du chemin`); points.forEach((x, i) => x.classList.toggle('fait', i / (n - 1) <= p)); } };
}
const doux = matchMedia('(prefers-reduced-motion: reduce)');
/** Fait défiler un nombre jusqu'à sa valeur, une seule fois. */
export function compter(el: HTMLElement, fin: number, ecrire: (n: number) => string, ms = 600) {
  if (doux.matches || document.hidden) { el.textContent = ecrire(fin); return; }
  const t0 = performance.now(), pas = (t: number) => { const x = Math.min(1, Math.max(0, (t - t0) / ms)); el.textContent = ecrire(Math.round(fin * (1 - (1 - x) ** 3))); if (x < 1 && el.isConnected) requestAnimationFrame(pas); else el.textContent = ecrire(fin); };
  el.textContent = ecrire(0); requestAnimationFrame(pas);
}

const bulles = h('div.bulles', { role: 'status', 'aria-live': 'polite' });
export const zoneBulles = bulles;
export function bulle(texte: string, o: { action?: { nom: string; faire: () => void }; mascotte?: Humeur; ms?: number } = {}) {
  const b = h('div.bulle', o.mascotte && mascotte(o.mascotte, 44), h('p', texte), o.action && h('button', { type: 'button', onclick: () => { b.remove(); o.action!.faire(); } }, o.action.nom), h('button.croix', { type: 'button', 'aria-label': 'Fermer', onclick: () => b.remove() }, ic('fermer')));
  while (bulles.children.length > (document.body.dataset.mode === 'guidage' ? 0 : 1)) bulles.firstChild!.remove();
  bulles.append(b); setTimeout(() => b.remove(), o.ms ?? (o.action ? 15_000 : 5000));
}

export interface Fenetre { el: HTMLDialogElement; fermer(): void; remplir(...l: Node[]): void; avis(t: string): void }
export function fenetre(titre: string, contenu: Node[], o: { classe?: string; ferme?: () => void } = {}): Fenetre {
  const corps = h('div.corps', contenu);
  const el = h<'dialog'>(`dialog.fenetre${o.classe ? `.${o.classe}` : ''}`, { 'aria-label': titre }, h('header', h('h2', titre), rond('fermer', 'Fermer', () => el.close())), corps);
  el.addEventListener('close', () => { el.remove(); o.ferme?.(); });
  el.addEventListener('click', (e) => { if (e.target === el) el.close(); });
  app().append(el); el.showModal();
  return { el, fermer: () => el.close(), remplir: (...l) => { const y = corps.scrollTop; corps.replaceChildren(...garder(...l)); corps.scrollTop = y; }, avis: (t) => { corps.querySelector('.avis')?.remove(); corps.prepend(h('p.avis', { role: 'alert' }, t)); } };
}
/** Poignée d'un panneau rétractable : un appui ou un glissement du doigt l'ouvre et le ferme. */
export function poignee(ouvert: () => boolean, changer: (o: boolean) => void): HTMLButtonElement {
  let y0: number | null = null, glisse = false;
  const b = h<'button'>('button.poignee', { type: 'button', 'aria-label': ouvert() ? 'Replier le panneau' : 'Déplier le panneau', 'aria-expanded': String(ouvert()), onclick: () => { if (glisse) { glisse = false; return; } changer(!ouvert()); } }, h('i'));
  b.addEventListener('pointerdown', (e) => { y0 = e.clientY; glisse = false; b.setPointerCapture(e.pointerId); });
  b.addEventListener('pointerup', (e) => { if (y0 === null) return; const d = e.clientY - y0; y0 = null; if (Math.abs(d) < 24) return; glisse = true; if ((d < 0) !== ouvert()) changer(d < 0); });
  return b;
}
