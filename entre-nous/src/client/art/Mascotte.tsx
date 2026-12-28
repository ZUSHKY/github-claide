/** Pipo, le dé de la maison, en 3D. Quatre poses, cadrées à l'identique pour passer de l'une à l'autre sans sursaut. */
import chut from '../images/de-chut.webp';
import lecture from '../images/de-lecture.webp';
import sueur from '../images/de-sueur.webp';
import marteau from '../images/de-marteau.webp';

const POSES = { dossier: chut, lecture, sueur, marteau };
export type Pose = keyof typeof POSES;
export const imageMascotte = (p: Pose) => POSES[p];
export const Mascotte = ({ pose = 'dossier', className = '' }: { pose?: Pose; className?: string }) => <img className={`mascotte pose-${pose} ${className}`} src={POSES[pose]} width={760} height={805} alt="" draggable={false} />;

/** Le plateau lumineux de l'accueil. */
export const Socle = () => (
  <svg className="socle" viewBox="0 0 400 130" aria-hidden="true">
    <defs>
      <radialGradient id="so-lueur"><stop offset="0" stopColor="#ff4f9a" stopOpacity=".6" /><stop offset="1" stopColor="#ff4f9a" stopOpacity="0" /></radialGradient>
      <linearGradient id="so-cote"><stop offset="0" stopColor="#6d1242" /><stop offset=".3" stopColor="#c0316f" /><stop offset=".6" stopColor="#7c1548" /><stop offset="1" stopColor="#4a0c30" /></linearGradient>
      <linearGradient id="so-dessus" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5d1040" /><stop offset=".5" stopColor="#b52c6c" /><stop offset="1" stopColor="#5d1040" /></linearGradient>
    </defs>
    <ellipse cx="200" cy="92" rx="198" ry="36" fill="url(#so-lueur)" />
    <path d="M28 48v30c0 19 77 34 172 34s172-15 172-34V48Z" fill="url(#so-cote)" />
    <path d="M28 78c0 19 77 34 172 34s172-15 172-34" fill="none" stroke="#ff7db4" strokeWidth="2" opacity=".75" />
    <ellipse cx="200" cy="48" rx="172" ry="33" fill="url(#so-dessus)" stroke="#ff9cc6" strokeWidth="2" />
    <ellipse cx="200" cy="49" rx="118" ry="19" fill="#ff8dbd" opacity=".22" />
  </svg>
);
