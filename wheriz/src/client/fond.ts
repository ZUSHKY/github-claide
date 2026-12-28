/** Le fond de carte de WHERIZ : données OpenStreetMap (OpenFreeMap), dessin et couleurs maison. */
import type { LayerSpecification, StyleSpecification } from 'maplibre-gl';
import { couleur } from './theme.ts';

type E = never;
const zoom = (...v: number[]) => ['interpolate', ['exponential', 1.5], ['zoom'], ...v] as E;
const NOM = ['coalesce', ['get', 'name:fr'], ['get', 'name:latin'], ['get', 'name']] as E;
/** Classe de route, zoom d'apparition, largeurs (zoom, pixels). */
const ROUTES: [string, string[], number, number[]][] = [
  ['service', ['service'], 14, [14, 1, 17, 7, 20, 22]], ['petite', ['minor'], 12, [12, .6, 14, 3, 17, 14, 20, 46]], ['moyenne', ['tertiary', 'secondary'], 8, [8, .5, 12, 2.4, 15, 9, 17, 19, 20, 60]],
  ['grande', ['primary', 'trunk'], 6, [6, .8, 10, 2.4, 13, 5, 15, 11, 17, 23, 20, 70]], ['autoroute', ['motorway'], 4, [4, .8, 8, 2.4, 12, 5, 15, 13, 17, 26, 20, 76]],
];
const bretelle = (l: number[], plus = 0) => zoom(...l.flatMap((v, i) => (i % 2 ? [['case', ['==', ['get', 'ramp'], 1], v * .55 + plus, v + plus] as never] : [v])));

export function fond(): StyleSpecification {
  const c = (n: string) => couleur(`--carte-${n}`), src = { source: 'omt' } as const;
  const surface = (id: string, sl: string, teinte: string, filter?: unknown, minzoom = 0): LayerSpecification => ({ id, type: 'fill', ...src, 'source-layer': sl, minzoom, ...(filter ? { filter: filter as E } : {}), paint: { 'fill-color': teinte, 'fill-antialias': true } });
  const est = (...v: string[]) => ['match', ['get', 'class'], v, true, false];
  const route = (filtre: string[]) => ['all', est(...filtre), ['!=', ['get', 'indoor'], 1]] as E;
  const texte = (id: string, sl: string, o: { filter?: unknown; min?: number; max?: number; champ?: E; taille: E | number; gras?: boolean; couleur: string; ligne?: boolean; halo?: string; bord?: number; ordre?: E; pas?: number }): LayerSpecification => ({
    id, type: 'symbol', ...src, 'source-layer': sl, minzoom: o.min ?? 0, maxzoom: o.max ?? 24, ...(o.filter ? { filter: o.filter as E } : {}),
    layout: { 'text-field': o.champ ?? NOM, 'text-font': [o.gras ? 'Noto Sans Bold' : 'Noto Sans Regular'], 'text-size': o.taille, 'text-max-width': 8, ...(o.ligne ? { 'symbol-placement': 'line', 'symbol-spacing': o.pas ?? 320, 'text-rotation-alignment': 'map' } : {}), ...(o.ordre ? { 'symbol-sort-key': o.ordre } : {}) },
    paint: { 'text-color': o.couleur, 'text-halo-color': o.halo ?? c('fond'), 'text-halo-width': o.bord ?? 1.6 },
  });
  const numero = (id: string, classe: string[], min: number, fondTexte: string, encre: string, prefixe: string): LayerSpecification => ({
    id, type: 'symbol', ...src, 'source-layer': 'transportation_name', minzoom: min, filter: ['all', est(...classe), ['has', 'ref'], ['==', ['slice', ['get', 'ref'], 0, 1], prefixe]] as E,
    layout: { 'symbol-placement': 'line', 'symbol-spacing': 380, 'text-field': ['get', 'ref'] as E, 'text-font': ['Noto Sans Bold'], 'text-size': 12.5, 'text-rotation-alignment': 'viewport', 'text-padding': 12 },
    paint: { 'text-color': encre, 'text-halo-color': fondTexte, 'text-halo-width': 3 },
  });
  return {
    version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: { omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
    layers: [
      { id: 'fond', type: 'background', paint: { 'background-color': c('fond') } },
      surface('nature', 'landcover', c('nature'), est('grass', 'farmland', 'wetland'), 9), surface('bois', 'landcover', c('parc'), est('wood')),
      surface('parc', 'park', c('nature')), surface('vert', 'landuse', c('parc'), est('cemetery', 'pitch', 'playground', 'stadium'), 11), surface('pelouse', 'landcover', c('parc'), ['match', ['get', 'subclass'], ['park', 'garden', 'golf_course', 'village_green'], true, false], 10),
      { id: 'rivieres', type: 'line', ...src, 'source-layer': 'waterway', minzoom: 8, filter: ['!=', ['get', 'brunnel'], 'tunnel'], paint: { 'line-color': c('eau'), 'line-width': zoom(8, .6, 13, 2, 18, 9) } },
      surface('eau', 'water', c('eau'), ['!=', ['get', 'brunnel'], 'tunnel']),
      { id: 'batiments', type: 'fill', ...src, 'source-layer': 'building', minzoom: 14, paint: { 'fill-color': c('bati'), 'fill-opacity': zoom(14, 0, 15, 1) } },
      { id: 'pistes', type: 'line', ...src, 'source-layer': 'aeroway', minzoom: 11, filter: est('runway', 'taxiway') as E, paint: { 'line-color': c('route'), 'line-width': zoom(11, 2, 16, 30) } },
      { id: 'frontieres', type: 'line', ...src, 'source-layer': 'boundary', filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]] as E, paint: { 'line-color': c('rue'), 'line-width': zoom(3, .6, 10, 2), 'line-opacity': .6 } },
      { id: 'sentiers', type: 'line', ...src, 'source-layer': 'transportation', minzoom: 15, filter: est('path', 'track') as E, layout: { 'line-cap': 'round' }, paint: { 'line-color': c('contour'), 'line-width': 1.6, 'line-dasharray': [1, 2] } },
      { id: 'rails', type: 'line', ...src, 'source-layer': 'transportation', minzoom: 12, filter: ['all', est('rail'), ['!=', ['get', 'brunnel'], 'tunnel']] as E, paint: { 'line-color': c('contour'), 'line-width': zoom(12, .8, 17, 3) } },
      ...ROUTES.map(([id, cl, min, l]): LayerSpecification => ({ id: `${id}-bord`, type: 'line', ...src, 'source-layer': 'transportation', minzoom: min, filter: route(cl), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': c('contour'), 'line-width': bretelle(l, id === 'autoroute' ? 2.4 : 1.6) } })),
      ...ROUTES.map(([id, cl, min, l]): LayerSpecification => ({ id, type: 'line', ...src, 'source-layer': 'transportation', minzoom: min, filter: route(cl), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': c(id === 'autoroute' || id === 'grande' ? 'grande' : 'route'), 'line-width': bretelle(l) } })),
      texte('nom-eau', 'water_name', { min: 5, taille: 12, couleur: c('eau-texte'), halo: c('eau'), bord: 1 }),
      texte('nom-petite', 'transportation_name', { filter: est('minor', 'service', 'tertiary'), min: 14.5, taille: zoom(14, 11, 18, 15), couleur: c('rue'), ligne: true, halo: c('route') }),
      texte('nom-grande', 'transportation_name', { filter: est('primary', 'secondary', 'trunk'), min: 13, taille: zoom(13, 12, 18, 16), couleur: c('rue'), ligne: true, halo: c('grande') }),
      numero('num-d', ['primary', 'secondary'], 10, couleur('--route-d'), '#2b1720', 'D'), numero('num-n', ['primary', 'trunk'], 9, couleur('--route-a'), '#fff', 'N'), numero('num-a', ['motorway'], 7, couleur('--route-a'), '#fff', 'A'),
      texte('quartiers', 'place', { filter: est('suburb', 'quarter', 'neighbourhood'), min: 12, max: 16, taille: 12.5, couleur: c('rue') }),
      texte('villages', 'place', { filter: est('village', 'hamlet'), min: 11, taille: zoom(11, 12, 15, 15), couleur: c('ville') }),
      texte('villes', 'place', { filter: est('town'), min: 7.5, taille: zoom(8, 12, 14, 19), gras: true, couleur: c('ville'), ordre: ['get', 'rank'] as E }),
      texte('grandes-villes', 'place', { filter: est('city'), min: 4, taille: zoom(4, 12, 10, 19), gras: true, couleur: c('ville'), bord: 2, ordre: ['get', 'rank'] as E }),
      texte('pays', 'place', { filter: est('country'), max: 6, taille: 13, gras: true, couleur: c('rue'), ordre: ['get', 'rank'] as E }),
    ],
  };
}
