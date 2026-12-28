import { svg } from './dom.ts';
const I = {
  loupe: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/>',
  fermer: '<path d="M6 6 18 18M18 6 6 18"/>',
  cible: '<circle cx="12" cy="12" r="6"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
  convoi: '<path d="M3 16v-4l2-5h6l2 5v4zM3 12h10M13 9h4l3 4v3h-7"/><circle cx="6" cy="17.5" r="1.6"/><circle cx="16.5" cy="17.5" r="1.6"/>',
  pompe: '<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M2.5 21h13M7 7h4v4H7zM14 11h2a2 2 0 0 1 2 2v4a1.7 1.7 0 0 0 3.4 0V9L18 5.5"/>',
  son: '<path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  muet: '<path d="M4 9v6h4l5 4V5L8 9zM16.5 9.5l5 5M21.5 9.5l-5 5"/>',
  alerte: '<path d="M12 3.5 22 20.5H2zM12 10v5M12 17.6v.3"/>',
  horloge: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
  voiture: '<path d="M4 17v-5l2-5.5h12l2 5.5v5zM4 12h16"/><circle cx="7.5" cy="14.6" r=".6"/><circle cx="16.5" cy="14.6" r=".6"/><path d="M6 17v2M18 17v2"/>',
  partager: '<path d="M12 15V3.5M8 7l4-3.5L16 7M6 11H5v9.5h14V11h-1"/>',
  drapeau: '<path d="M6 21V4h11l-2.5 4L17 12H6"/>',
};
export const ic = (n: keyof typeof I) => svg(I[n]);
export const marque = () => svg('<path d="M9 11H33L12 35H28" fill="none" stroke="currentColor" stroke-width="8.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="37" cy="35" r="5.5" fill="var(--jaune)"/>', '0 0 46 46', 'marque');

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
