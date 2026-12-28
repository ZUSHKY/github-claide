import { Map as Carte, Marker, setWorkerUrl, LngLatBounds, AttributionControl, type GeoJSONSource, type StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import ouvrier from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { h, svg } from './dom.ts';
import type { Point } from './geo.ts';
import type { Fix } from './guidage.ts';
import type { Membre, Signal } from '../shared/protocole.ts';

setWorkerUrl(ouvrier);
const nuit = matchMedia('(prefers-color-scheme: dark)');
const style = () => `https://tiles.openfreemap.org/styles/${nuit.matches ? 'fiord' : 'liberty'}`;
const ligne = (l: Point[]) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: l.map((p) => [p.lon, p.lat]) } });
const VIDE: StyleSpecification = { version: 8, sources: {}, layers: [{ id: 'fond', type: 'background', paint: { 'background-color': '#dfe5ec' } }] };

export class Vuecarte {
  readonly m: Carte;
  suivre = false;
  private moi: Marker | null = null;
  private traces: { route: Point[]; autre: Point[] } = { route: [], autre: [] };
  private repere = new Map<string, Marker>();
  private secours = false;
  constructor(o: { lache(): void; appui(p: Point): void; panne(): void }) {
    this.m = new Carte({ container: 'carte', style: style(), center: [2.6, 46.6], zoom: 4.7, attributionControl: false, dragRotate: false, pitchWithRotate: false, maxPitch: 60 });
    this.m.addControl(new AttributionControl({ compact: true, customAttribution: 'Valhalla (FOSSGIS), IGN, data.economie.gouv.fr' }), 'top-left');
    // Les sources restent lisibles quelques secondes, puis derrière le bouton « i ».
    setTimeout(() => { const a = this.m.getContainer().querySelector('.maplibregl-ctrl-attrib'); a?.classList.remove('maplibregl-compact-show'); a?.removeAttribute('open'); }, 6000);
    this.m.on('style.load', () => this.poser());
    this.m.on('error', (e) => { if (!this.secours && !this.m.isStyleLoaded() && /styles\//.test(String((e.error as { url?: string } | undefined)?.url ?? e.error?.message ?? ''))) { this.secours = true; this.m.setStyle(VIDE); o.panne(); } });
    nuit.addEventListener('change', () => { if (!this.secours) this.m.setStyle(style()); });
    this.m.on('dragstart', () => { if (this.suivre) { this.suivre = false; o.lache(); } });
    this.m.on('rotate', () => this.m.getContainer().style.setProperty('--relevement', `${this.m.getBearing()}deg`));
    let appui: number | undefined;
    const annuler = () => clearTimeout(appui);
    this.m.on('touchstart', (e) => { annuler(); if (e.points.length === 1) appui = window.setTimeout(() => o.appui({ lat: e.lngLat.lat, lon: e.lngLat.lng }), 650); });
    for (const t of ['touchend', 'touchmove', 'touchcancel', 'movestart'] as const) this.m.on(t, annuler);
    this.m.on('contextmenu', (e) => { if (!matchMedia('(pointer: coarse)').matches) o.appui({ lat: e.lngLat.lat, lon: e.lngLat.lng }); });
  }
  private poser() {
    const m = this.m, l = m.getStyle().layers;
    // Au-dessus de toutes les routes, mais sous les noms.
    const avant = l.slice(l.findLastIndex((x) => x.type === 'line') + 1).find((x) => x.type === 'symbol')?.id;
    for (const id of ['autre', 'route'] as const) {
      if (!m.getSource(id)) m.addSource(id, { type: 'geojson', data: ligne(this.traces[id]) });
      const large = (n: number) => ['interpolate', ['linear'], ['zoom'], 5, n * 0.55, 12, n, 17, n * 2] as never;
      for (const [suite, couleur, n] of [['-bord', nuit.matches ? '#08152f' : '#fff', 10], ['', id === 'route' ? (nuit.matches ? '#5b9bff' : '#1257e6') : (nuit.matches ? '#54627e' : '#8b9ab8'), 6]] as const)
        if (!m.getLayer(id + suite)) m.addLayer({ id: id + suite, type: 'line', source: id, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': couleur, 'line-width': large(n) } }, avant);
    }
  }
  tracer(route: Point[], autre: Point[] = []) {
    this.traces = { route, autre };
    for (const id of ['route', 'autre'] as const) (this.m.getSource(id) as GeoJSONSource | undefined)?.setData(ligne(this.traces[id]));
  }
  cadrer(l: Point[], bas: number, haut = 90) {
    if (!l.length) return;
    this.suivre = false;
    const b = new LngLatBounds(); for (const p of l) b.extend([p.lon, p.lat]);
    const H = this.m.getContainer().clientHeight;
    this.m.stop(); this.m.setPadding({ top: 0, bottom: 0, left: 0, right: 0 });
    this.m.fitBounds(b, { padding: { top: haut, bottom: Math.min(bas + 30, H - haut - 60), left: 44, right: 44 }, maxZoom: 15, pitch: 0, bearing: 0, duration: 700 });
  }
  aller(p: Point, zoom = 14) { this.m.easeTo({ center: [p.lon, p.lat], zoom, duration: 600 }); }
  /** Place la voiture ; en guidage, la carte suit et tourne avec elle. */
  placer(f: Fix | null, o: { guidage: boolean; cap: number | null; bas: number; duree: number }) {
    if (!f) { this.moi?.remove(); this.moi = null; return; }
    if (!this.moi) {
      const el = h('div.moi', { 'aria-label': 'Ma position' }, svg('<path d="M20 4 33 34 20 27 7 34Z" fill="#1257e6" stroke="#fff" stroke-width="3.4" stroke-linejoin="round"/>', '0 0 40 40', 'moi-fleche'));
      this.moi = new Marker({ element: el, rotationAlignment: 'map', pitchAlignment: 'map' }).setLngLat([f.lon, f.lat]).addTo(this.m);
    }
    this.moi.setLngLat([f.lon, f.lat]).setRotation(o.cap ?? 0);
    this.moi.getElement().classList.toggle('sans-cap', o.cap === null);
    if (!this.suivre) return;
    const v = f.vitesse ?? 0;
    const zoom = v > 28 ? 14.2 : v > 18 ? 15 : v > 10 ? 15.8 : 16.6;
    this.m.easeTo({ center: [f.lon, f.lat], zoom: o.guidage ? zoom : Math.max(this.m.getZoom(), 14), bearing: o.guidage ? o.cap ?? this.m.getBearing() : 0, pitch: o.guidage ? 50 : 0, padding: { top: o.guidage ? 260 : 60, bottom: o.bas, left: 0, right: 0 }, duration: o.duree, easing: (t) => t });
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
    this.reperes('co:', l.filter((m) => m.id !== moi && m.pos).map((m) => ({ id: m.id, p: m.pos!, cree: () => h(`div.copain.c${m.couleur}`, h('span', initiales(m.nom)), h('i')), maj: (el) => { el.classList.toggle('loin', !m.enLigne); el.classList.toggle('sans-cap', m.pos!.cap === null); el.style.setProperty('--cap', `${m.pos!.cap ?? 0}deg`); } })));
    this.reperes('si:', signaux.map((s) => ({ id: String(s.id), p: s, ancre: 'bottom' as const, cree: () => h('div.signal', { 'aria-label': s.k }, svg(`<path d="M24 5 45 42H3Z" fill="#fff" stroke="#d3202b" stroke-width="5" stroke-linejoin="round"/><path d="${s.k === 'danger' ? 'M24 18v11M24 34.5v.5' : s.k === 'bouchon' ? 'M15 35h18M18 28h12M21 21h6' : 'M17 36l7-15 7 15M19.5 31h9'}" stroke="#111" stroke-width="4" stroke-linecap="round" fill="none"/>`, '0 0 48 47', 'tri')) })));
  }
}
export const initiales = (n: string) => { const m = n.trim().split(/[\s-]+/); return (m.length > 1 ? [...m[0]][0] + [...m[1]][0] : [...n].slice(0, 2).join('')).toUpperCase(); };
