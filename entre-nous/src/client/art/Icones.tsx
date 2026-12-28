/** Pictogrammes et petits décors du jeu. */
import type { ReactNode } from 'react';
const P: Record<string, ReactNode> = {
  son: <><path d="M3 9v6h4l6 5V4L7 9Z" fill="currentColor" /><path d="M16 8q3 4 0 8M19 5q5 7 0 14" /></>,
  muet: <><path d="M3 9v6h4l6 5V4L7 9Z" fill="currentColor" /><path d="M16 9l6 6M22 9l-6 6" /></>,
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  fermer: <path d="M5 5l14 14M19 5L5 19" />,
  retour: <path d="M14 5l-7 7 7 7" />,
  partager: <><path d="M12 15V3M7 8l5-5 5 5" /><path d="M5 12v8h14v-8" /></>,
  copier: <><rect x="8" y="8" width="12" height="13" rx="2" /><path d="M16 8V3H4v13h4" /></>,
  qr: <><path d="M4 4h6v6H4ZM14 4h6v6h-6ZM4 14h6v6H4Z" /><path d="M14 14h2v2h-2ZM18 18h2v2h-2ZM18 14h2M14 20h1" /></>,
  tv: <><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M8 21h8M8 2l4 4 4-4" /></>,
  pause: <path d="M8 5v14M16 5v14" strokeWidth="4" />,
  lire: <path d="M7 4l13 8-13 8Z" fill="currentColor" />,
  coche: <path d="M4 13l5 5L20 6" strokeWidth="3.400" />,
  joker: <><rect x="5" y="2.500" width="14" height="19" rx="2.500" /><path d="M12 7l1.500 3.400 3.500.4-2.600 2.400.7 3.600L12 15l-3.100 1.800.7-3.600L7 10.800l3.500-.4Z" fill="currentColor" stroke="none" /></>,
  dossier: <path d="M3 6h6l2 3h10v11H3Z" />,
  oeil: <><path d="M2 12q10-14 20 0-10 14-20 0Z" /><circle cx="12" cy="12" r="3" fill="currentColor" /></>,
  sniper: <><circle cx="12" cy="12" r="7" /><path d="M12 2v6M12 16v6M2 12h6M16 12h6" /></>,
  miroir: <><ellipse cx="12" cy="9" rx="6" ry="7" /><path d="M12 16v6M9 9q0-3 3-4" /></>,
  avocat: <><path d="M12 3v18M7 21h10M4 7h16M4 7l-2 7h5ZM20 7l-3 7h5Z" /></>,
  balance: <><path d="M3 10v5h4l9 5V5l-9 5Z" fill="currentColor" /><path d="M19 9q3 3 0 7" /></>,
  verre: <><path d="M6 3h12l-2 18H8Z" /><path d="M7 10h10l-1 11H8Z" fill="currentColor" /></>,
  image: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 17l5-5 4 4 4-5 5 6" /></>,
  relance: <><path d="M4 12a8 8 0 1 1 3 6" /><path d="M3 21v-6h6" /></>,
};
export type NomIcone = keyof typeof P;
export const Icone = ({ n }: { n: string }) => <svg className="icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[n]}</svg>;

export const Etoile = ({ className = '' }: { className?: string }) => <svg className={`etoile ${className}`} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.500l3 7.200 7.500.6-5.700 5 1.800 7.700L12 17.900 5.400 22l1.800-7.700-5.700-5 7.500-.6Z" fill="currentColor" /></svg>;
export const Couronne = () => <svg className="couronne" viewBox="0 0 80 56" aria-hidden="true"><path d="M8 46L3 13l19 14L40 4l18 23 19-14-5 33Z" fill="#E7B653" stroke="#191516" strokeWidth="5" strokeLinejoin="round" /><path d="M8 46h64v7H8Z" fill="#c8922e" stroke="#191516" strokeWidth="4" strokeLinejoin="round" /><g fill="#C62D32" stroke="#191516" strokeWidth="3"><circle cx="40" cy="34" r="5" /><circle cx="3.500" cy="12" r="0" /></g><circle cx="22" cy="38" r="3" fill="#FFF1D2" /><circle cx="58" cy="38" r="3" fill="#FFF1D2" /></svg>;
const flamme = 'M12 2c1 5 7 7 7 13a7 7 0 0 1-14 0c0-3 2-5 3-7 1 2 2 3 3 3 1-3 0-6 1-9Z';
export const Intensite = ({ n }: { n: number }) => <span className="intensite" role="img" aria-label={`Intensité ${n} sur 5`}>{[1, 2, 3, 4, 5].map((i) => <svg key={i} viewBox="0 0 24 24" className={i <= n ? 'oui' : ''}><path d={flamme} /></svg>)}</span>;
export const Trophee = () => <svg className="trophee" viewBox="0 0 120 120" aria-hidden="true"><g stroke="#191516" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round"><path d="M32 26H12c0 24 10 34 26 36M88 26h20c0 24-10 34-26 36" fill="none" /><path d="M30 14h60c0 40-10 58-30 58S30 54 30 14Z" fill="#E7B653" /><path d="M53 70h14l3 20H50Z" fill="#c8922e" /><path d="M36 90h48v16H36Z" fill="#591526" /></g><path d="M40 24c1 18 4 28 9 34" fill="none" stroke="#fff3cf" strokeWidth="6" strokeLinecap="round" /><path d="M62 26l3.600 8 8.600.8-6.500 5.800 2 8.600-7.700-4.600-7.600 4.600 2-8.600-6.500-5.800 8.600-.8Z" fill="#C62D32" /></svg>;
/** Tampon encré, bords irréguliers. */
export const Tampon = ({ children, className = '' }: { children: ReactNode; className?: string }) => <span className={`tampon ${className}`}><span>{children}</span></span>;
