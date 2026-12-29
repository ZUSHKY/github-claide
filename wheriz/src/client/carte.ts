import { Map as Carte, Marker, setWorkerUrl, LngLatBounds, AttributionControl, type GeoJSONSource } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import ouvrier from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { auto, autoArriere } from './composants.ts';
import { h, svg } from './dom.ts';
import type { Point } from './geo.ts';
import type { Fix } from './guidage.ts';
import { SIGNAUX, type Membre, type Signal } from '../shared/protocole.ts';
import { fond } from './fond.ts';
import { couleur, surTheme } from './theme.ts';
import { picto } from './icones.ts';

setWorkerUrl(ouvrier);
const ligne = (l: Point[]) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: l.map((p) => [p.lon, p.lat]) } });

export class Vuecarte {
  readonly m: Carte;
  suivre = false;
  /** Largeur prise par les panneaux quand ils sont à gauche (paysage, ordinateur) ; 0 sur un téléphone tenu droit. */
  gauche = 0;
  /** Hauteur cachée par le panneau du bas. */ bas = 0;
  private moi: Marker | null = null;
  private couleur = 1;
  /** En conduite, vue arrière en relief ; ailleurs, vue du dessus, la seule juste sous tous les angles. */
  private relief = false;
  /** En préparation, l'itinéraire est un chemin de perles ; en conduite, un trait plein, plus lisible. */
  private enPerles = false;
  private traces: { route: Point[]; autre: Point[] } = { route: [], autre: [] };
  private repere = new Map<string, Marker>();
  private secours = false;
  constructor(o: { lache(): void; appui(p: Point): void; panne(): void }) {
    this.m = new Carte({ container: 'carte', style: fond(), center: [2.6, 46.6], zoom: 4.7, attributionControl: false, dragRotate: false, pitchWithRotate: false, maxPitch: 60 });
    this.m.addControl(new AttributionControl({ compact: true, customAttribution: 'Valhalla (FOSSGIS), IGN, data.economie.gouv.fr' }), 'top-left');
    // Les sources restent lisibles quelques secondes, puis derrière le bouton « i ».
    setTimeout(() => { const a = this.m.getContainer().querySelector('.maplibregl-ctrl-attrib'); a?.classList.remove('maplibregl-compact-show'); a?.removeAttribute('open'); }, 6000);
    this.m.on('style.load', () => this.poser());
    // Le fond peut manquer (réseau coupé) : le trajet reste dessiné, on prévient une seule fois.
    this.m.on('error', (e) => { if (!this.secours && /openfreemap/.test(String((e.error as { url?: string } | undefined)?.url ?? '')) && !this.m.areTilesLoaded()) { this.secours = true; o.panne(); } });
    surTheme(() => this.m.setStyle(fond(), { diff: false }));
    this.m.on('dragstart', () => { if (this.suivre) { this.suivre = false; o.lache(); } });
    this.m.on('rotate', () => this.m.getContainer().style.setProperty('--relevement', `${this.m.getBearing()}deg`));
    let appui: number | undefined;
    const annuler = () => clearTimeout(appui);
    this.m.on('touchstart', (e) => { annuler(); if (e.points.length === 1) appui = window.setTimeout(() => o.appui({ lat: e.lngLat.lat, lon: e.lngLat.lng }), 650); });
    for (const t of ['touchend', 'touchmove', 'touchcancel', 'movestart'] as const) this.m.on(t, annuler);
    this.m.on('contextmenu', (e) => { if (!matchMedia('(pointer: coarse)').matches) o.appui({ lat: e.lngLat.lat, lon: e.lngLat.lng }); });
  }
  private poser() {
    const m = this.m, avant = m.getStyle().layers.find((l) => l.type === 'symbol')?.id;
    const large = (n: number, plus = 0) => ['interpolate', ['linear'], ['zoom'], 5, n * .5 + plus * .6, 12, n + plus, 17, n * 2 + plus * 1.6] as never;
    for (const [id, trait, n] of [['autre', 'autre', 5], ['route', 'trajet', 7]] as const) {
      if (!m.getSource(id)) m.addSource(id, { type: 'geojson', data: ligne(this.traces[id]) });
      for (const [suite, teinte, plus] of [['-bord', `--carte-${trait}-bord`, 3.5], ['', `--carte-${trait}`, 0]] as const)
        if (!m.getLayer(id + suite)) m.addLayer({ id: id + suite, type: 'line', source: id, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': couleur(teinte), 'line-width': large(n, plus) } }, avant);
    }
    // Un tiret de longueur nulle à bouts ronds dessine un point : voilà les perles.
    if (!m.getLayer('perles')) m.addLayer({ id: 'perles', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': couleur('--carte-perle'), 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 7, 12, 11, 17, 18] as never, 'line-dasharray': [0, 1.25] } }, avant);
    this.habiller();
  }
  private habiller() {
    if (!this.m.getLayer('perles')) return;
    this.m.setLayoutProperty('perles', 'visibility', this.enPerles ? 'visible' : 'none'); this.m.setLayoutProperty('route', 'visibility', this.enPerles ? 'none' : 'visible');
    this.m.setPaintProperty('route-bord', 'line-color', couleur(this.enPerles ? '--carte-perle-bord' : '--carte-trajet-bord'));
  }
  tracer(route: Point[], autre: Point[] = [], enPerles = false) {
    this.traces = { route, autre }; this.enPerles = enPerles; this.habiller();
    for (const id of ['route', 'autre'] as const) (this.m.getSource(id) as GeoJSONSource | undefined)?.setData(ligne(this.traces[id]));
  }
  cadrer(l: Point[], bas: number, haut = 90) {
    if (!l.length) return;
    this.suivre = false;
    const b = new LngLatBounds(); for (const p of l) b.extend([p.lon, p.lat]);
    const H = this.m.getContainer().clientHeight;
    this.m.stop(); this.m.setPadding({ top: 0, bottom: 0, left: 0, right: 0 });
    this.m.fitBounds(b, { padding: { top: haut, bottom: this.gauche ? 50 : Math.min(bas + 30, H - haut - 60), left: this.gauche + 44, right: 44 }, maxZoom: 15, pitch: 0, bearing: 0, duration: 700 });
  }
  aller(p: Point, zoom = 14) { this.m.easeTo({ center: [p.lon, p.lat], zoom, duration: 600, offset: [this.gauche / 2, this.gauche ? 0 : -this.bas / 2] }); }
  /** La couleur de ma voiture : la mienne, ou celle que le convoi m'a donnée. */
  peindre(couleur: number) { if (couleur === this.couleur) return; this.couleur = couleur; this.habillerVoiture(); }
  private habillerVoiture() {
    const el = this.moi?.getElement(); if (!el) return;
    el.classList.toggle('relief', this.relief);
    el.replaceChildren(this.relief ? autoArriere(this.couleur) : auto(this.couleur, 52));
  }
  /** Place la voiture ; en guidage, la carte suit et tourne avec elle. */
  placer(f: Fix | null, o: { guidage: boolean; cap: number | null; bas: number; duree: number }) {
    if (!f) { this.moi?.remove(); this.moi = null; return; }
    if (!this.moi) {
      const el = h('div.moi', { role: 'img', 'aria-label': 'Ma voiture' }, auto(this.couleur, 52));
      this.moi = new Marker({ element: el, rotationAlignment: 'map', pitchAlignment: 'viewport' }).setLngLat([f.lon, f.lat]).addTo(this.m);
    }
    // Vue arrière seulement quand la carte suit et tourne avec la voiture : si on déplace la carte, l'angle ne serait plus bon.
    const relief = o.guidage && this.suivre && o.cap !== null;
    if (relief !== this.relief) { this.relief = relief; this.habillerVoiture(); this.moi.setRotationAlignment(relief ? 'viewport' : 'map').setOffset(relief ? [0, -16] : [0, 0]); }
    this.moi.setLngLat([f.lon, f.lat]).setRotation(relief ? 0 : o.cap ?? 0);
    if (relief) {
      // Écart entre la route et la carte, qui rattrape son retard : c'est le virage en cours. La voiture s'y penche.
      const virage = ((o.cap! - this.m.getBearing() + 540) % 360) - 180;
      this.moi.getElement().style.setProperty('--penche', `${Math.max(-16, Math.min(16, virage * .4)).toFixed(1)}deg`);
    }
    this.moi.getElement().classList.toggle('sans-cap', o.cap === null);
    if (!this.suivre) return;
    const v = f.vitesse ?? 0;
    const zoom = v > 28 ? 14.2 : v > 18 ? 15 : v > 10 ? 15.8 : 16.6;
    this.m.easeTo({ center: [f.lon, f.lat], zoom: o.guidage ? zoom : Math.max(this.m.getZoom(), 14), bearing: o.guidage ? o.cap ?? this.m.getBearing() : 0, pitch: o.guidage ? 50 : 0, padding: { top: this.gauche ? this.m.getContainer().clientHeight * .35 : o.guidage ? 260 : 130, bottom: this.gauche ? 0 : o.bas, left: this.gauche, right: 0 }, duration: o.duree, easing: (t) => t });
  }
  private reperes(prefixe: string, l: { id: string; p: Point; cree: () => HTMLElement; ancre?: 'bottom' | 'center'; maj?: (el: HTMLElement) => void }[]) {
    const voulus = new Set(l.map((x) => prefixe + x.id));
    for (const [k, r] of this.repere) if (k.startsWith(prefixe) && !voulus.has(k)) { r.remove(); this.repere.delete(k); }
    for (const x of l) {
      let r = this.repere.get(prefixe + x.id);
      if (!r) this.repere.set(prefixe + x.id, (r = new Marker({ element: x.cree(), anchor: x.ancre ?? 'center' }).setLngLat([x.p.lon, x.p.lat]).addTo(this.m)));
      r.setLngLat([x.p.lon, x.p.lat]); x.maj?.(r.getElement());
    }
  }
  but(l: { nom: string; p: Point; arret: boolean }[]) {
    this.reperes('but:', l.map((x) => ({ id: `${x.p.lat},${x.p.lon},${x.arret}`, p: x.p, ancre: 'bottom' as const, cree: () => h(`div.epingle${x.arret ? '.halte' : ''}`, { 'aria-label': x.nom }, svg('<path d="M20 48C12 36 4 28 4 18a16 16 0 0 1 32 0c0 10-8 18-16 30Z" fill="currentColor" stroke="#fff" stroke-width="3"/><circle cx="20" cy="18" r="6" fill="#fff"/>', '0 0 40 50', 'ep')) })));
  }
  stations(l: { id: string; p: Point; prix: string; meilleure: boolean; clic: () => void }[]) {
    this.reperes('st:', l.map((x) => ({ id: `${x.id}${x.meilleure}`, p: x.p, ancre: 'bottom' as const, cree: () => h(`button.etiquette${x.meilleure ? '.top' : ''}`, { type: 'button', onclick: (e: Event) => { e.stopPropagation(); x.clic(); } }, x.prix) })));
  }
  convoi(l: Membre[], signaux: Signal[], moi: string) {
    this.reperes('co:', l.filter((m) => m.id !== moi && m.pos).map((m) => ({ id: `${m.id}-${m.couleur}`, p: m.pos!, cree: () => h('div.copain', auto(m.couleur, 50), h(`span.c${m.couleur}`, m.nom)), maj: (el) => { el.classList.toggle('loin', !m.enLigne); el.classList.toggle('sans-cap', m.pos!.cap === null); el.style.setProperty('--cap', `${m.pos!.cap ?? 0}deg`); } })));
    this.reperes('si:', signaux.map((s) => ({ id: String(s.id), p: s, ancre: 'bottom' as const, cree: () => h(`div.signal.s-${s.k}`, { role: 'img', 'aria-label': SIGNAUX[s.k] }, picto(s.k)) })));
  }
}
