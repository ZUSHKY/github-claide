import { svg } from './dom.ts';
import type { TypeSignal } from '../shared/protocole.ts';
const I = {
  loupe: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/>',
  fermer: '<path d="M6 6 18 18M18 6 6 18"/>',
  cible: '<circle cx="12" cy="12" r="6"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
  convoi: '<path d="M2.500 11V8.200L4 4.500h6l1.500 3.700V11zM2.500 8.200h9M12.500 19.500v-2.800l1.500-3.700h6l1.500 3.700v2.800zM12.500 16.700h9M4.500 11v1.500M9.500 11v1.500M14.500 19.500V21M19.500 19.500V21"/><path d="M7 15.500c0 2 1 3 2.800 3" stroke-dasharray=".100 3"/>',
  pompe: '<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M2.5 21h13M7 7h4v4H7zM14 11h2a2 2 0 0 1 2 2v4a1.7 1.7 0 0 0 3.4 0V9L18 5.5"/>',
  son: '<path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  muet: '<path d="M4 9v6h4l5 4V5L8 9zM16.5 9.5l5 5M21.5 9.5l-5 5"/>',
  alerte: '<path d="M12 3.5 22 20.5H2zM12 10v5M12 17.6v.3"/>',
  horloge: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
  voiture: '<path d="M4 17v-5l2-5.5h12l2 5.5v5zM4 12h16"/><circle cx="7.5" cy="14.6" r=".6"/><circle cx="16.5" cy="14.6" r=".6"/><path d="M6 17v2M18 17v2"/>',
  partager: '<path d="M12 15V3.5M8 7l4-3.5L16 7M6 11H5v9.5h14V11h-1"/>',
  repere: '<path d="M12 21.5C7.5 16 5 12.8 5 9.5a7 7 0 0 1 14 0c0 3.300-2.500 6.500-7 12Z"/><circle cx="12" cy="9.500" r="2.400"/>',
  maison: '<path d="M4 11.500 12 4.500l8 7M6 10v9.500h12V10M10 19.500V14h4v5.500"/>',
  travail: '<rect x="3.500" y="8" width="17" height="11.500" rx="2.500"/><path d="M9 8V5.500h6V8M3.500 13h17"/>',
  profil: '<circle cx="12" cy="8.500" r="4"/><path d="M4.500 20.500c.8-4 3.700-6 7.500-6s6.700 2 7.500 6"/>',
  suite: '<path d="m9.500 6 6 6-6 6"/>',
  chevron: '<path d="m6 14.500 6-6 6 6"/>',
  peage: '<path d="M4 20V9h6v11M10 14l11-6M10 11.500 21 5.500M4 13.500h6M2.500 20h9"/>',
  soleil: '<circle cx="12" cy="12" r="4.200"/><path d="M12 2.500v2.500M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300 7 7M17 17l1.700 1.700M18.700 5.300 17 7M7 17l-1.700 1.700"/>',
  lune: '<path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10Z"/>',
  auto: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16Z" fill="currentColor"/>',
  photo: '<path d="M4 8h3.500L9 5.500h6L16.500 8H20a1 1 0 0 1 1 1v9a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 18V9a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13.500" r="3.500"/>',
  galerie: '<rect x="3.500" y="4.500" width="17" height="15" rx="3"/><circle cx="9" cy="10" r="1.600"/><path d="m4 17 5-4 3.500 3 3-2.500 4.500 4"/>',
  message: '<path d="M12 4.500c-5 0-8.500 3.100-8.500 7 0 2.200 1.100 4 2.900 5.300L6 20.500l3.800-2.200c.7.100 1.400.200 2.200.200 5 0 8.500-3.100 8.500-7s-3.500-7-8.500-7Z"/>',
  tirelire: '<path d="M4 12.500c0-3.600 3.400-6 7.500-6 1 0 1.900.100 2.700.400L17 5v3.200c1.100.8 1.800 1.700 2.200 2.800H21v4h-2.100a7 7 0 0 1-1.900 2.200V20h-3v-1.500a11 11 0 0 1-4.500 0V20h-3v-2.500A6.300 6.300 0 0 1 4 12.500ZM9 9.800c1.300-.5 2.700-.6 4-.300M4 12.500c-1 0-1.700-.6-1.700-1.600"/><path d="M15.500 11.800v.100" stroke-width="2.800"/>',
  frais: '<circle cx="9" cy="9" r="5.500"/><path d="M10.800 7.300a2.400 2.400 0 1 0 0 3.400M6.300 8.500h2.500M6.300 9.700h2.500M16.200 9.300a5.500 5.500 0 1 1-6.900 7.200"/>',
  moins: '<path d="M6 12h12"/>', plus: '<path d="M6 12h12M12 6v12"/>',
  direct: '<circle cx="12" cy="12" r="2.500" fill="currentColor"/><path d="M7.800 16.200a6 6 0 0 1 0-8.400M16.200 7.800a6 6 0 0 1 0 8.400M5 19a9.900 9.900 0 0 1 0-14M19 5a9.900 9.900 0 0 1 0 14"/>',
  groupe: '<circle cx="9" cy="8.500" r="3.500"/><path d="M2.500 19.500c.6-3.500 3-5.200 6.500-5.200s5.900 1.700 6.500 5.200M16 5.300a3.500 3.500 0 0 1 0 6.400M18 14.800c2 .7 3.200 2.300 3.500 4.700"/>',
  pause: '<path d="M4.500 9h12v6a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5ZM16.500 10.500h1.200a2.800 2.800 0 0 1 0 5.600h-1.400M8 3c-.8 1 .8 2 0 3.200M12.500 3c-.8 1 .8 2 0 3.200"/>',
  manger: '<path d="M7 3v7.500M4.500 3v4.500a2.500 2.500 0 0 0 5 0V3M7 10.500V21M17 21v-7M17 14c-2.200 0-3-1.500-3-5 0-3.800 1.300-6 3-6Z"/>',
  toilettes: '<circle cx="7.500" cy="4.500" r="1.700"/><circle cx="16.500" cy="4.500" r="1.700"/><path d="M5 9h5v5.500H9V21H6v-6.500H5ZM16.500 9l-3 7H15v5h3v-5h1.500ZM12 3v18"/>',
  enfants: '<circle cx="12" cy="8" r="4.500"/><path d="M10.300 7.500v.100M13.700 7.500v.100M10.500 9.800c.9.700 2.100.700 3 0M12 3.500c0-1 .8-1.500 1.600-1.200M5 20.500c.6-3.800 3.300-5.500 7-5.500s6.400 1.700 7 5.500"/>',
  boutique: '<path d="M5 8.500h14l-1 11.500H6ZM8.500 11V7a3.500 3.500 0 0 1 7 0v4"/>',
  recharge: '<path d="M13 2.500 5.500 13.500H11l-1 8 7.500-11H12Z"/>',
  crayon: '<path d="M5 19l1-4.500L16 4.500l3.500 3.500L9.500 18Z"/>',
  lecture: '<path d="M7 4.500v15l12-7.500Z"/>',
  reglages: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
};
export type Icone = keyof typeof I;
export const ic = (n: Icone) => svg(I[n]);
/** Pictogrammes des signalements : chacun se reconnaît sans sa couleur. */
const P: Record<TypeSignal, string> = {
  danger: '<path d="M12 5v9M12 18.500v.200" stroke-width="3.200"/>',
  bouchon: '<path d="M3 9.500l1-3h5l1 3v3H3zM14 9.500l1-3h5l1 3v3h-7zM8.500 18.500l1-3h5l1 3v2.500h-7z"/>',
  travaux: '<path d="M10.500 4h3L18 19H6zM8.700 10h6.600M7.300 14.500h9.400M4 19.500h16"/>',
  accident: '<path d="M12 2.500l2 5 4.500-3-1 5.200 5 1.300-4.500 2.800 3 4.200-5.200-.8L14.500 22 12 17.500 9.500 22l-1.300-4.800-5.200.800 3-4.200L1.500 11l5-1.300-1-5.200 4.500 3Z"/>',
  vehicule: '<path d="M4 13v-3l2-4.500h9L17 10v3zM4 10h13"/><circle cx="7" cy="14" r="1"/><circle cx="14" cy="14" r="1"/><path d="M20 21l-3.500-6.500M20 21h-7"/>',
  meteo: '<path d="M7 12a4 4 0 1 1 1-7.800A5 5 0 0 1 17.500 6 3 3 0 0 1 17 12ZM4 16h12M8 20h12"/>',
};
export const picto = (k: TypeSignal) => svg(P[k], '0 0 24 24', 'ic picto');
const F: Record<string, string> = {
  droit: '<path d="M24 42V8M13 18 24 7l11 11"/>',
  leger: '<path d="M17 42V28L32 13M20 11h14v14"/>',
  droite: '<path d="M14 42V26a6 6 0 0 1 6-6h18M29 9l11 11-11 11"/>',
  serre: '<path d="M14 42V12l20 20M35 18v15H20"/>',
  demi: '<path d="M34 42V18a10 10 0 0 0-20 0v14M5 24l9 10 9-10"/>',
  rond: '<path d="M24 43V33"/><circle cx="24" cy="24" r="9"/><path d="m31 17 8-8M29 8h11v11"/>',
  fusion: '<path d="M24 42V8M14 17 24 7l10 10M38 42c0-9-14-9-14-18"/>',
  arrivee: '<path d="M14 42V8h22l-5 8 5 8H14"/>',
  bateau: '<path d="M6 28h36l-6 11H12zM14 28V16h18l4 12M22 16V8h6v8"/>',
};
/** Type de manœuvre de Valhalla → flèche ; les virages à gauche sont l'image miroir de ceux de droite. */
export function fleche(type: number): SVGSVGElement {
  const g = [13, 14, 15, 16, 19, 21, 24, 38].includes(type);
  const n = [9, 16, 18, 19, 20, 21, 23, 24].includes(type) ? 'leger' : [10, 15].includes(type) ? 'droite' : [11, 14].includes(type) ? 'serre' : [12, 13].includes(type) ? 'demi'
    : [26, 27].includes(type) ? 'rond' : [25, 37, 38].includes(type) ? 'fusion' : [4, 5, 6].includes(type) ? 'arrivee' : [28, 29].includes(type) ? 'bateau' : 'droit';
  return svg(g ? `<g transform="matrix(-1 0 0 1 48 0)">${F[n]}</g>` : F[n], '0 0 48 48', 'fleche');
}

/** Flèche d'une voie : code de direction de Valhalla (un bit par direction). */
export function flecheVoie(bits: number): SVGSVGElement {
  const type = bits & 2 ? 8 : bits & 64 ? 10 : bits & 8 ? 15 : bits & (32 | 1024) ? 9 : bits & (16 | 512) ? 16 : bits & 128 ? 11 : bits & 4 ? 14 : bits & 256 ? 13 : 8;
  return fleche(type);
}

/** Une petite auto ronde, réutilisée par plusieurs pictogrammes. */
const auto = (x: number, y: number, e: number, teinte: string) => `<g transform="translate(${x} ${y}) scale(${e})"><path fill="var(${teinte})" d="M3.200 8.500 5.300 3.700A3 3 0 0 1 8 2h6a3 3 0 0 1 2.700 1.700l2.100 4.800A3 3 0 0 1 21 11.400V14a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2v-2.600a3 3 0 0 1 2.200-2.900Z"/><path fill="var(--i-clair)" d="M7.300 4.800h7.400a.9.9 0 0 1 .8.500l1.300 3.100H5.200l1.300-3.100a.9.9 0 0 1 .8-.5Z"/><circle cx="5" cy="12" r="1.500" fill="var(--i-clair)"/><circle cx="17" cy="12" r="1.500" fill="var(--i-clair)"/><path fill="var(--i-sombre)" d="M3 15h4.500v2.300A1.700 1.700 0 0 1 5.800 19H4.700A1.700 1.700 0 0 1 3 17.300ZM14.500 15H19v2.300a1.700 1.700 0 0 1-1.700 1.700h-1.100a1.700 1.700 0 0 1-1.700-1.700Z"/></g>`;
/** Pictogrammes pleins, aussi dodus que la mascotte : orange, framboise et crème. */
const GROS = {
  pompe: '<rect x="4" y="4" width="16" height="23" rx="4.500" fill="var(--i1)"/><rect x="7.500" y="7.500" width="9" height="7" rx="2.500" fill="var(--i-clair)"/><rect x="2" y="24.500" width="20" height="5" rx="2.500" fill="var(--i2)"/><path d="M20 16h1.500a2.500 2.500 0 0 1 2.500 2.500v3a2.500 2.500 0 0 0 5 0V12l-4.500-4.500" fill="none" stroke="var(--i2)" stroke-width="3.200" stroke-linecap="round" stroke-linejoin="round"/>',
  convoi: `${auto(-.5, 1.500, .74, '--i2')}${auto(13.500, 15, .82, '--i1')}<g fill="var(--i3)"><circle cx="8" cy="20" r="1.900"/><circle cx="7.500" cy="25" r="1.900"/><circle cx="11" cy="28.500" r="1.900"/></g>`,
  voiture: auto(.6, 2.500, 1.400, '--i1'),
  maison: '<path d="M6 14.500h20V25a3.500 3.500 0 0 1-3.500 3.500h-13A3.500 3.500 0 0 1 6 25Z" fill="var(--i1)"/><path d="M12.500 21.500a3.500 3.500 0 0 1 7 0v7h-7Z" fill="var(--i-clair)"/><path d="M4 15.500 16 5.500l12 10" fill="none" stroke="var(--i2)" stroke-width="4.600" stroke-linecap="round" stroke-linejoin="round"/>',
  travail: '<path d="M11.500 10V7.500a2.500 2.500 0 0 1 2.500-2.500h4a2.500 2.500 0 0 1 2.500 2.500V10" fill="none" stroke="var(--i2)" stroke-width="3"/><rect x="3" y="9" width="26" height="18.500" rx="5" fill="var(--i1)"/><path d="M3 16.500h26v2.500H3Z" fill="var(--i2)"/><rect x="13" y="14.800" width="6" height="6" rx="2.200" fill="var(--i-clair)"/>',
  horloge: '<circle cx="16" cy="16" r="13" fill="var(--i1)"/><circle cx="16" cy="16" r="8.800" fill="var(--i-clair)"/><path d="M16 11v5.300l3.600 2.300" fill="none" stroke="var(--i2)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
  direct: '<circle cx="16" cy="16" r="4.500" fill="var(--i2)"/><g fill="none" stroke="var(--i1)" stroke-width="3.400" stroke-linecap="round"><path d="M9.300 22a9 9 0 0 1 0-12M22.700 10a9 9 0 0 1 0 12M4.800 26a15 15 0 0 1 0-20M27.200 6a15 15 0 0 1 0 20"/></g>',
  lecture: '<circle cx="16" cy="16" r="13" fill="var(--i1)"/><path d="M13 10.800v10.400a1.200 1.200 0 0 0 1.800 1l8.200-5.200a1.200 1.200 0 0 0 0-2l-8.200-5.200a1.200 1.200 0 0 0-1.800 1Z" fill="var(--i-clair)"/>',
  tirelire: '<ellipse cx="15.500" cy="17" rx="11.500" ry="9" fill="var(--i3)"/><path d="M8 23h4.500v4.500H9.500A1.500 1.500 0 0 1 8 26ZM18.500 23H23v3a1.500 1.500 0 0 1-1.500 1.500h-3ZM18 9.500l5.500-3.500v6Z" fill="var(--i3)"/><rect x="23.500" y="14" width="6.500" height="7" rx="3" fill="var(--i2)"/><circle cx="21" cy="14.800" r="1.500" fill="var(--i-sombre)"/><path d="M11 11.300h6" stroke="var(--i-sombre)" stroke-width="2.200" stroke-linecap="round"/>',
  peage: '<rect x="3" y="12" width="9.500" height="16" rx="3.500" fill="var(--i1)"/><rect x="5.300" y="15" width="5" height="4.500" rx="1.700" fill="var(--i-clair)"/><path d="M9 13.500 28 5.500" stroke="var(--i2)" stroke-width="4.400" stroke-linecap="round"/><path d="m15.500 10.800 3-1.300" stroke="var(--i-clair)" stroke-width="4.400"/>',
  son: '<path d="M3.500 13A2.500 2.500 0 0 1 6 10.500h4l6-5a1.500 1.500 0 0 1 2.500 1.200v18.600a1.500 1.500 0 0 1-2.500 1.200l-6-5H6A2.500 2.500 0 0 1 3.500 19Z" fill="var(--i1)"/><path d="M22.500 11.500a6.500 6.500 0 0 1 0 9M26 8a11.500 11.500 0 0 1 0 16" fill="none" stroke="var(--i2)" stroke-width="3.200" stroke-linecap="round"/>',
  muet: '<path d="M3.500 13A2.500 2.500 0 0 1 6 10.500h4l6-5a1.500 1.500 0 0 1 2.500 1.200v18.600a1.500 1.500 0 0 1-2.500 1.200l-6-5H6A2.500 2.500 0 0 1 3.500 19Z" fill="var(--i1)"/><path d="m22.500 12.500 6.500 7M29 12.500l-6.500 7" stroke="var(--i2)" stroke-width="3.200" stroke-linecap="round"/>',
  pause: '<path d="M4 13h18v7.500a7 7 0 0 1-7 7h-4a7 7 0 0 1-7-7Z" fill="var(--i1)"/><path d="M22 15.500h1.500a4 4 0 0 1 0 8H21" fill="none" stroke="var(--i2)" stroke-width="3.200"/><path d="M9.500 3.500c-1.500 2 1.500 3.500 0 5.500M16 3.500c-1.500 2 1.500 3.500 0 5.500" fill="none" stroke="var(--i3)" stroke-width="3" stroke-linecap="round"/>',
  ville: '<rect x="4" y="13" width="11" height="16" rx="3" fill="var(--i1)"/><rect x="13" y="4" width="14" height="25" rx="3.500" fill="var(--i2)"/><g fill="var(--i-clair)"><rect x="16.500" y="8" width="3" height="3.500" rx="1"/><rect x="21" y="8" width="3" height="3.500" rx="1"/><rect x="16.500" y="14" width="3" height="3.500" rx="1"/><rect x="21" y="14" width="3" height="3.500" rx="1"/><rect x="18.300" y="21" width="4" height="8" rx="1.500"/><rect x="7" y="17" width="4" height="3.500" rx="1"/><rect x="7" y="23" width="4" height="3.500" rx="1"/></g>',
  rue: '<path d="M11.500 4h9a3 3 0 0 1 3 2.500l3 19a3 3 0 0 1-3 3.500h-15a3 3 0 0 1-3-3.500l3-19a3 3 0 0 1 3-2.500Z" fill="var(--i1)"/><path d="M16 8v3.500M16 15v4M16 23v3" stroke="var(--i-clair)" stroke-width="3" stroke-linecap="round"/>',
  repere: '<path d="M16 30C9 22.500 4.500 18 4.500 12.500a11.500 11.500 0 0 1 23 0C27.500 18 23 22.500 16 30Z" fill="var(--i2)"/><circle cx="16" cy="12.500" r="5" fill="var(--i-clair)"/>',
  parking: '<rect x="3" y="3" width="26" height="26" rx="8" fill="var(--i1)"/><path d="M12.500 24V9h5a4.800 4.800 0 0 1 0 9.600h-5" fill="none" stroke="var(--i-clair)" stroke-width="3.600" stroke-linecap="round" stroke-linejoin="round"/>',
  gare: '<rect x="6" y="3" width="20" height="21" rx="6" fill="var(--i1)"/><rect x="9.500" y="7.500" width="13" height="7" rx="2.500" fill="var(--i-clair)"/><circle cx="11.500" cy="19" r="1.900" fill="var(--i-clair)"/><circle cx="20.500" cy="19" r="1.900" fill="var(--i-clair)"/><path d="m9 25-2.500 4M23 25l2.500 4" stroke="var(--i2)" stroke-width="3.400" stroke-linecap="round"/>',
  hopital: '<rect x="3" y="3" width="26" height="26" rx="8" fill="var(--i2)"/><path d="M16 9.500v13M9.500 16h13" stroke="var(--i-clair)" stroke-width="5" stroke-linecap="round"/>',
  cible: '<circle cx="16" cy="16" r="10" fill="none" stroke="var(--i1)" stroke-width="4"/><circle cx="16" cy="16" r="4" fill="var(--i2)"/><path d="M16 2v5M16 25v5M2 16h5M25 16h5" stroke="var(--i1)" stroke-width="3.400" stroke-linecap="round"/>',
  partager: '<path d="M8 13.500h16a3.500 3.500 0 0 1 3.500 3.500v8.500A3.500 3.500 0 0 1 24 29H8a3.500 3.500 0 0 1-3.500-3.500V17A3.500 3.500 0 0 1 8 13.500Z" fill="var(--i1)"/><path d="M16 21V5M10.500 9.500 16 4l5.500 5.500" fill="none" stroke="var(--i2)" stroke-width="3.800" stroke-linecap="round" stroke-linejoin="round"/>',
  toilettes: '<circle cx="10" cy="6" r="3.200" fill="var(--i1)"/><path d="M6 11.500h8a2 2 0 0 1 2 2V20h-2.500v7a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2v-7H4v-6.500a2 2 0 0 1 2-2Z" fill="var(--i1)"/><circle cx="23" cy="6" r="3.200" fill="var(--i2)"/><path d="M21.500 11.500h3a2 2 0 0 1 1.900 1.400L29 22h-3v5a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2v-5h-3l2.600-9.100a2 2 0 0 1 1.900-1.400Z" fill="var(--i2)"/>',
  manger: '<path d="M9.500 4v8M5.500 4v6a4 4 0 0 0 8 0V4M9.500 14v14" fill="none" stroke="var(--i1)" stroke-width="3.200" stroke-linecap="round" stroke-linejoin="round"/><path d="M24.500 28V4c-4 1-6 5-6 10 0 2.500 1.500 4 6 4" fill="var(--i2)" stroke="var(--i2)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
  enfants: '<path d="M4 29c.8-6 5-9 12-9s11.200 3 12 9Z" fill="var(--i2)"/><circle cx="16" cy="12" r="8.500" fill="var(--i1)"/><circle cx="13" cy="11.500" r="1.400" fill="var(--i-sombre)"/><circle cx="19" cy="11.500" r="1.400" fill="var(--i-sombre)"/><path d="M13.500 15c1.500 1.300 3.500 1.300 5 0M16 3.500c0-2 2-2.500 3-1.500" fill="none" stroke="var(--i-sombre)" stroke-width="1.900" stroke-linecap="round"/>',
  boutique: '<path d="M6 11h20l-1.600 15A3.300 3.300 0 0 1 21 29H11a3.300 3.300 0 0 1-3.400-3Z" fill="var(--i1)"/><path d="M11 14.500V9a5 5 0 0 1 10 0v5.500" fill="none" stroke="var(--i2)" stroke-width="3.200" stroke-linecap="round"/>',
  recharge: '<path d="M18.500 2.500 6 17.500a1.200 1.200 0 0 0 1 2h6.500l-1.500 10L25 14a1.200 1.200 0 0 0-1-2h-6.500Z" fill="var(--i1)" stroke="var(--i1)" stroke-width="2" stroke-linejoin="round"/>',
  profil: '<path d="M4 29c.8-6 5-9 12-9s11.200 3 12 9Z" fill="var(--i1)"/><circle cx="16" cy="11" r="7.500" fill="var(--i2)"/>',
  perdu: '<path d="M16 30C9 22.500 4.500 18 4.500 12.500a11.500 11.500 0 0 1 23 0C27.500 18 23 22.500 16 30Z" fill="var(--i2)"/><circle cx="16" cy="12.500" r="7.500" fill="var(--i-clair)"/><path d="M13.700 11a2.400 2.400 0 1 1 3.400 2.200c-.8.400-1.100.9-1.100 1.700" fill="none" stroke="var(--i1)" stroke-width="2.500" stroke-linecap="round"/><circle cx="16" cy="17.600" r="1.500" fill="var(--i1)"/>',
  ok: '<circle cx="16" cy="16" r="13" fill="var(--i1)"/><path d="m9.800 16.500 4.300 4.300 8.300-8.800" fill="none" stroke="var(--i-clair)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>',
};
export type Dessin = Icone | keyof typeof GROS;
export const gros = (n: Dessin) => (Object.hasOwn(GROS, n) ? svg(GROS[n as keyof typeof GROS], '0 0 32 32', 'gros') : ic(n as Icone));
