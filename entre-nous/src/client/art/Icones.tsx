/** Pictogrammes et petits décors du jeu. */
import { useId, type ReactNode } from 'react';
import trophee from '../images/trophee.webp';
const P: Record<string, ReactNode> = {
  son: <><path d="M3 9.500v5h3.500L12 19V5L6.500 9.500Z" /><path d="M15.500 9q2.500 3 0 6M18.500 6.500q5 5.500 0 11" /></>,
  muet: <><path d="M3 9.500v5h3.500L12 19V5L6.500 9.500Z" /><path d="M16 9.500l5 5M21 9.500l-5 5" /></>,
  menu: <path d="M3 6h18M3 12h18M3 18h18" />,
  fermer: <path d="M6 6l12 12M18 6L6 18" />,
  retour: <path d="M14.500 5l-7 7 7 7" />,
  partager: <><path d="M12 15V3.500M8 7.500l4-4 4 4" /><path d="M8 10.500H5V21h14V10.500h-3" /></>,
  copier: <><rect x="8.500" y="8.500" width="12" height="12" rx="2" /><path d="M15.500 5.500v-2h-12v12h2" /></>,
  qr: <><path d="M4 4h6v6H4ZM14 4h6v6h-6ZM4 14h6v6H4Z" /><path d="M14 14h2v2h-2ZM18 18h2v2h-2ZM18 14h2M14 20h1" /></>,
  tv: <><rect x="3" y="6.500" width="18" height="12" rx="2.500" /><path d="M8 21.500h8M8.500 2.500l3.500 4 3.500-4" /></>,
  pause: <path d="M8.500 5.500v13M15.500 5.500v13" strokeWidth="3.500" />,
  lire: <path d="M8 5l11 7-11 7Z" fill="currentColor" />,
  coche: <path d="M5 12.500l4.500 4.500L19.500 7" strokeWidth="3" />,
  joker: <><rect x="5" y="2.500" width="14" height="19" rx="2.500" /><path d="M12 7.500l1.400 3 3.300.4-2.400 2.200.6 3.300-2.900-1.600-2.900 1.600.6-3.300-2.400-2.200 3.300-.4Z" fill="currentColor" stroke="none" /></>,
  dossier: <path d="M3 6.500q0-1.500 1.500-1.500H9l2 2.500h8.500Q21 7.500 21 9v9.500q0 1.500-1.500 1.500h-15Q3 20 3 18.500Z" />,
  oeil: <><path d="M2.500 12q9.500-13 19 0-9.500 13-19 0Z" /><circle cx="12" cy="12" r="3" /></>,
  sniper: <><circle cx="12" cy="12" r="7" /><path d="M12 2v6M12 16v6M2 12h6M16 12h6" /></>,
  miroir: <><ellipse cx="12" cy="9" rx="6" ry="6.800" /><path d="M12 16v6M9 9q0-3 3-4" /></>,
  avocat: <><path d="M12 3v18M7.500 21h9M4.500 7h15M4.500 7L2 14h5ZM19.500 7L17 14h5Z" /></>,
  balance: <><path d="M3 10v4.500h4l9 5V5l-9 5Z" /><path d="M19.500 9q2.500 3 0 6.500" /></>,
  verre: <><path d="M6 3h12l-1.800 18H7.800Z" /><path d="M7 11h10" /></>,
  image: <><rect x="3" y="4" width="18" height="16" rx="2.500" /><path d="M3.500 17l5-5 4 4 3.500-4 4.500 5" /><circle cx="15.500" cy="8.500" r="1.300" /></>,
  relance: <><path d="M4 12a8 8 0 1 1 3 6.200" /><path d="M3 21v-5.500h5.500" /></>,
};
export const Icone = ({ n }: { n: string }) => <svg className="icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[n]}</svg>;

/** Éclat de lumière à quatre branches. */
export const Eclat = ({ className = '' }: { className?: string }) => <svg className={`eclat ${className}`} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0q1 11 12 12-11 1-12 12-1-11-12-12Q11 11 12 0Z" fill="currentColor" /></svg>;
export const Couronne = () => {
  const id = useId();
  return <svg className="couronne" viewBox="0 0 80 62" aria-hidden="true"><defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffeab4" /><stop offset=".55" stopColor="#ffc76b" /><stop offset="1" stopColor="#f0983f" /></linearGradient></defs><path d="M11 47L4 16q0-3 3-1.500l16 11L38 4q2-2.500 4 0l15 21.500 16-11q3-1.500 3 1.500l-7 31Z" fill={`url(#${id})`} stroke="#fff0c9" strokeWidth="1.500" strokeLinejoin="round" /><rect x="11" y="50" width="58" height="9" rx="4.500" fill={`url(#${id})`} stroke="#fff0c9" strokeWidth="1.500" /></svg>;
};
const flamme = 'M12 2c1 5 7 7 7 13a7 7 0 0 1-14 0c0-3 2-5 3-7 1 2 2 3 3 3 1-3 0-6 1-9Z';
export const Intensite = ({ n }: { n: number }) => <span className="intensite" role="img" aria-label={`Intensité ${n} sur 5`}>{[1, 2, 3, 4, 5].map((i) => <svg key={i} viewBox="0 0 24 24" className={i <= n ? 'oui' : ''}><path d={flamme} /></svg>)}</span>;
export const Trophee = () => <img className="trophee" src={trophee} width={420} height={466} alt="" draggable={false} />;
export const Tampon = ({ children, className = '' }: { children: ReactNode; className?: string }) => <span className={`tampon ${className}`}><span>{children}</span></span>;
