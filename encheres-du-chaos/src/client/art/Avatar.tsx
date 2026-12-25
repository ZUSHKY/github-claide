import { useSyncExternalStore, type ReactNode } from 'react';
import { AVATAR_LABELS, type AvatarId } from '../../shared/config.ts';
import { net } from '../net.ts';
import { bloc, C, Couronne, Forme, Oeil, rond, Sourire, Svg, Trait } from './base.tsx';

/** Seize têtes originales. `fond` colore la pastille derrière chaque personnage. */
const TETES: Record<AvatarId, { fond: string; dessin: ReactNode }> = {
  bombe: { fond: C.orange, dessin: <>
    <Trait d="M60 26Q66 10 80 14" w={9} /><Trait d="M60 26Q66 10 80 14" w={3.5} c={C.creme} />
    <path d="M82 2l3 7 7-2-4 7 6 5-8 1-1 8-5-6-7 3 3-7-5-5 7-1Z" fill={C.or} stroke={C.encre} strokeWidth="3" strokeLinejoin="round" />
    <Forme d={bloc(45, 20, 22, 14, 4)} fill={C.violet} shade={C.violetF} />
    <Forme d={rond(50, 60, 32)} fill={C.nuit3} shade={C.nuit2} light={C.violetC} />
    <Trait d="M30 44l14 6M70 44l-14 6" w={5} /><Oeil x={39} y={57} dx={2} /><Oeil x={61} y={57} dx={-2} />
    <Sourire x={50} y={72} w={26} h={12} /></> },
  tirelire: { fond: C.violet, dessin: <>
    <Forme d="M50 2a13 13 0 0 1 13 13v14H37V15A13 13 0 0 1 50 2Z" fill={C.or} shade={C.orF} light={C.orC} />
    <Forme d="M22 40Q12 16 24 16Q36 18 44 30Z" fill={C.orangeC} shade={C.orange} /><Forme d="M78 40Q88 16 76 16Q64 18 56 30Z" fill={C.orangeC} shade={C.orange} />
    <Forme d={rond(50, 58, 36, 32)} fill={C.orangeC} shade={C.orange} light={C.creme} />
    <Trait d="M38 30h24" w={5} />
    <Oeil x={35} y={51} r={8} /><Oeil x={65} y={51} r={8} />
    <Forme d={rond(50, 67, 15, 11)} fill={C.orange} shade={C.orangeF} /><Trait d="M45 65v5M55 65v5" w={5} />
    <Trait d="M34 79q16 9 32 0" /></> },
  robot: { fond: C.or, dessin: <>
    <Trait d="M50 22V10" w={6} /><Forme d={rond(50, 9, 7)} fill={C.orange} shade={C.orangeF} w={3.5} />
    <Forme d={bloc(4, 46, 16, 24, 6)} fill={C.or} shade={C.orF} /><Forme d={bloc(80, 46, 16, 24, 6)} fill={C.or} shade={C.orF} />
    <Forme d={bloc(14, 22, 72, 68, 18)} fill={C.violet} shade={C.violetF} light={C.violetC} />
    <Forme d={bloc(23, 34, 54, 26, 12)} fill={C.nuit2} shade={C.nuit} w={3.5} />
    <rect x="33" y="40" width="10" height="14" rx="4" fill={C.or} /><rect x="57" y="40" width="10" height="14" rx="4" fill={C.or} />
    <Forme d={bloc(32, 68, 36, 13, 5)} fill={C.creme} shade={C.cremeF} w={3.5} /><Trait d="M41 69v11M50 69v11M59 69v11" w={3} /></> },
  fantome: { fond: C.nuit3, dessin: <>
    <Forme d="M16 92V46Q16 10 50 10T84 46V92Q76 82 67 92Q59 82 50 92Q41 82 33 92Q24 82 16 92Z" fill={C.creme} shade={C.cremeF} />
    <ellipse cx="37" cy="44" rx="7" ry="11" fill={C.encre} /><ellipse cx="63" cy="44" rx="7" ry="11" fill={C.encre} />
    <circle cx="40" cy="39" r="2.8" fill={C.creme} /><circle cx="66" cy="39" r="2.8" fill={C.creme} />
    <ellipse cx="25" cy="58" rx="6" ry="4" fill={C.orangeC} /><ellipse cx="75" cy="58" rx="6" ry="4" fill={C.orangeC} />
    <Trait d="M36 62q14 12 28 0" w={4} /><Forme d="M50 67h12v9a6 6 0 0 1-12 0Z" fill={C.orange} shade={C.orangeF} w={3.2} dx={-2} dy={-3} /></> },
  cactus: { fond: C.orangeC, dessin: <>
    <Forme d="M8 40a7 7 0 0 1 14 0v12h12v15H20Q8 66 8 54Z" fill={C.violet} shade={C.violetF} /><Forme d="M92 32a7 7 0 0 0-14 0v14H66v15h14Q92 60 92 48Z" fill={C.violet} shade={C.violetF} />
    <Forme d="M26 94V38a24 24 0 0 1 48 0V94Z" fill={C.violet} shade={C.violetF} light={C.violetC} />
    <Trait d="M50 84v8M34 70v6M66 72v6M40 26l-2-4M62 26l2-4" w={3} c={C.creme} />
    <g transform="translate(50 12)">{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="0" cy="-7" rx="5" ry="6" fill={C.or} stroke={C.encre} strokeWidth="2.6" transform={`rotate(${a})`} />)}<circle r="4" fill={C.orange} stroke={C.encre} strokeWidth="2.4" /></g>
    <Oeil x={40} y={47} r={8} /><Oeil x={60} y={47} r={8} clin /><Sourire x={50} y={61} w={24} h={13} /></> },
  pizza: { fond: C.violet, dessin: <>
    <Forme d="M12 28L50 95L88 28Q50 12 12 28Z" fill={C.or} shade={C.orF} light={C.orC} />
    <Forme d="M8 30Q2 18 14 14Q50 0 86 14Q98 18 92 30Q88 36 80 32Q50 22 20 32Q12 36 8 30Z" fill={C.orange} shade={C.orangeF} light={C.orangeC} />
    <circle cx="50" cy="80" r="5" fill={C.orange} stroke={C.encre} strokeWidth="3" /><circle cx="27" cy="42" r="5" fill={C.orange} stroke={C.encre} strokeWidth="3" /><circle cx="74" cy="42" r="5" fill={C.orange} stroke={C.encre} strokeWidth="3" />
    <Oeil x={42} y={46} r={7.5} /><Oeil x={58} y={46} r={7.5} /><Sourire x={50} y={59} w={18} h={11} /></> },
  chat: { fond: C.or, dessin: <>
    <Forme d="M18 58Q12 14 20 10Q30 14 38 28Q50 24 62 28Q70 14 80 10Q88 14 82 58Q80 90 50 90T18 58Z" fill={C.nuit3} shade={C.nuit2} light={C.violetC} />
    <path d="M23 20l9 13-9 6ZM77 20l-9 13 9 6Z" fill={C.orange} />
    <Oeil x={36} y={52} r={10} blanc={C.or} dx={0} /><Oeil x={64} y={52} r={10} blanc={C.or} dx={0} />
    <path d="M45 65h10l-5 6Z" fill={C.orange} stroke={C.encre} strokeWidth="2.6" strokeLinejoin="round" /><Trait d="M50 71q-2 8-10 6M50 71q2 8 10 6" c={C.creme} w={3} />
    <Trait d="M22 64L4 60M22 71L5 74M78 64L96 60M78 71L95 74" c={C.encre} w={3} /></> },
  de: { fond: C.orange, dessin: <>
    <Forme d="M50 6L88 24V70L50 94L12 70V24Z" fill={C.creme} shade={C.cremeF} />
    <path d="M12 24L50 42L88 24L50 6Z" fill="#fff" stroke={C.encre} strokeWidth="4" strokeLinejoin="round" /><path d="M50 42L88 24V70L50 94Z" fill={C.cremeF} stroke={C.encre} strokeWidth="4" strokeLinejoin="round" />
    <ellipse cx="50" cy="24" rx="7" ry="4" fill={C.orange} /><ellipse cx="62" cy="50" rx="3.5" ry="5" fill={C.violet} /><ellipse cx="76" cy="66" rx="3.5" ry="5" fill={C.violet} /><ellipse cx="69" cy="58" rx="3.5" ry="5" fill={C.violet} />
    <g transform="matrix(1 .47 0 1 0 -14)"><Oeil x={23} y={48} r={6.5} /><Oeil x={39} y={48} r={6.5} /><Sourire x={31} y={60} w={19} h={10} /></g></> },
  crane: { fond: C.violet, dessin: <>
    <Couronne x={50} y={14} s={1.15} w={3.4} />
    <Forme d="M14 52Q14 22 50 22T86 52Q86 66 74 72V88Q74 94 66 94H34Q26 94 26 88V72Q14 66 14 52Z" fill={C.creme} shade={C.cremeF} />
    <ellipse cx="35" cy="53" rx="12" ry="13" fill={C.encre} /><ellipse cx="65" cy="53" rx="12" ry="13" fill={C.encre} /><circle cx="37" cy="54" r="5" fill={C.orange} /><circle cx="67" cy="54" r="5" fill={C.orange} />
    <path d="M50 64l-5 8h10Z" fill={C.encre} /><Trait d="M36 80v12M45 80v13M55 80v13M64 80v12" w={3} /><rect x="46.5" y="81" width="7" height="11" fill={C.or} /></> },
  alien: { fond: C.orF, dessin: <>
    <Trait d="M34 24Q26 14 22 8M66 24Q74 14 78 8" w={5} /><Forme d={rond(20, 8, 6)} fill={C.or} shade={C.orF} w={3} /><Forme d={rond(80, 8, 6)} fill={C.or} shade={C.orF} w={3} />
    <Forme d="M50 94Q32 92 18 62Q6 20 50 18T82 62Q68 92 50 94Z" fill={C.violetC} shade={C.violet} light={C.creme} />
    <ellipse cx="34" cy="54" rx="9" ry="15" transform="rotate(-24 34 54)" fill={C.encre} /><ellipse cx="66" cy="54" rx="9" ry="15" transform="rotate(24 66 54)" fill={C.encre} />
    <circle cx="35" cy="46" r="3.6" fill={C.creme} /><circle cx="70" cy="46" r="3.6" fill={C.creme} /><Trait d="M42 78q8 6 16 0" w={4} /></> },
  champi: { fond: C.violet, dessin: <>
    <Forme d="M28 50H72Q80 92 50 92T28 50Z" fill={C.creme} shade={C.cremeF} />
    <Forme d="M6 50Q8 8 50 8T94 50Q92 60 50 60T6 50Z" fill={C.orange} shade={C.orangeF} light={C.orangeC} />
    <ellipse cx="50" cy="22" rx="11" ry="8" fill={C.creme} /><ellipse cx="22" cy="40" rx="8" ry="9" fill={C.creme} /><ellipse cx="78" cy="40" rx="8" ry="9" fill={C.creme} /><ellipse cx="50" cy="48" rx="7" ry="5" fill={C.creme} />
    <Oeil x={41} y={68} r={6} /><Oeil x={59} y={68} r={6} /><Trait d="M44 80q6 5 12 0" /></> },
  ananas: { fond: C.violet, dessin: <>
    <Forme d="M50 34Q26 30 24 12Q36 12 42 20Q40 6 50 0Q60 6 58 20Q64 12 76 12Q74 30 50 34Z" fill={C.violetC} shade={C.violetF} dx={-4} dy={-4} />
    <Forme d={rond(50, 62, 29, 34)} fill={C.or} shade={C.orF} light={C.orC} />
    <Trait d="M27 46L62 92M38 34L76 80M73 46L38 92M62 34L24 80" w={2.4} c={C.orF} />
    <path d="M20 50H80V56Q78 70 65 68Q54 66 52 56H48Q46 66 35 68Q22 70 20 56Z" fill={C.encre} /><Trait d="M28 55l6 6M60 55l6 6" c={C.violetC} w={3.6} />
    <Sourire x={50} y={76} w={22} h={11} /></> },
  diablotin: { fond: C.nuit3, dessin: <>
    <Forme d="M26 34Q6 30 10 6Q22 8 38 24Z" fill={C.creme} shade={C.cremeF} /><Forme d="M74 34Q94 30 90 6Q78 8 62 24Z" fill={C.creme} shade={C.cremeF} />
    <Forme d="M50 96Q42 90 40 86Q14 80 14 52Q16 20 50 20T86 52Q86 80 60 86Q58 90 50 96Z" fill={C.orange} shade={C.orangeF} light={C.orangeC} />
    <Trait d="M26 40l18 7M74 40l-18 7" w={5.5} /><Oeil x={37} y={54} r={8} blanc={C.or} /><Oeil x={63} y={54} r={8} blanc={C.or} dx={-1.5} />
    <Trait d="M32 70q18 13 38-2" w={4} /><path d="M41 74l3 7 4-5ZM58 75l3 5 3-7Z" fill={C.creme} stroke={C.encre} strokeWidth="2" /></> },
  canard: { fond: C.violet, dessin: <>
    <Forme d="M50 26Q40 22 40 8Q48 10 51 16Q54 4 64 4Q64 18 56 26Z" fill={C.or} shade={C.orF} />
    <Forme d={rond(50, 56, 35, 36)} fill={C.or} shade={C.orF} light={C.orC} />
    <Oeil x={37} y={46} r={9} /><Oeil x={63} y={46} r={9} />
    <Forme d="M20 68Q32 58 50 60T80 68Q82 76 70 78Q50 90 30 78Q18 76 20 68Z" fill={C.orange} shade={C.orangeF} light={C.orangeC} /><Trait d="M22 69Q50 78 78 69" /></> },
  cyclope: { fond: C.orange, dessin: <>
    <Forme d="M30 24L22 4L42 16Z" fill={C.or} shade={C.orF} dx={-3} dy={-3} /><Forme d="M70 24L78 4L58 16Z" fill={C.or} shade={C.orF} dx={-3} dy={-3} />
    <Forme d="M12 60Q10 16 50 16T88 60Q90 92 50 92T12 60Z" fill={C.violet} shade={C.violetF} light={C.violetC} />
    <circle cx="50" cy="45" r="20" fill={C.creme} stroke={C.encre} strokeWidth="4" /><circle cx="53" cy="47" r="10.5" fill={C.orange} stroke={C.encre} strokeWidth="3" /><circle cx="53" cy="47" r="5" fill={C.encre} /><circle cx="57" cy="42" r="3.4" fill={C.creme} />
    <Trait d="M27 74q23 14 46 0" w={4} /><path d="M34 78l4 8 4-6ZM58 80l4 6 4-8Z" fill={C.creme} stroke={C.encre} strokeWidth="2.4" strokeLinejoin="round" /></> },
  renard: { fond: C.or, dessin: <>
    <Forme d="M50 94Q34 84 14 56Q6 30 12 6Q26 10 36 24H64Q74 10 88 6Q94 30 86 56Q66 84 50 94Z" fill={C.orange} shade={C.orangeF} light={C.orangeC} />
    <path d="M18 14Q17 28 22 36Q26 28 31 26ZM82 14Q83 28 78 36Q74 28 69 26Z" fill={C.encre} />
    <path d="M50 92Q36 83 17 58Q34 54 44 66L50 76L56 66Q66 54 83 58Q64 83 50 92Z" fill={C.creme} />
    <Oeil x={36} y={49} r={7.5} /><Oeil x={64} y={49} r={7.5} dx={-1.5} /><ellipse cx="50" cy="80" rx="8" ry="6" fill={C.encre} /><circle cx="47.5" cy="78" r="2" fill={C.creme} /><Trait d="M27 37l14 3M73 37l-14 3" w={4} /></> },
};

/**
 * Tête d'un joueur : son selfie s'il en a pris un, sinon son personnage.
 * Chaque personnage n'appartient qu'à un seul joueur par salle, ce qui suffit pour retrouver la bonne photo.
 */
export function Avatar({ id, className = '', nu = false, dessin = false, photo }: { id: AvatarId; className?: string; nu?: boolean; dessin?: boolean; photo?: string | null }) {
  const t = TETES[id];
  const partagee = useSyncExternalStore(net.subscribe, () => net.photoDe(id));
  const image = dessin ? null : photo ?? partagee;
  if (image) return <span className={`avatar selfie ${className}`}><img src={image} alt="" draggable={false} /></span>;
  return (
    <span className={`avatar ${nu ? 'nu' : ''} ${className}`} style={nu ? undefined : { background: t.fond }}>
      <Svg title={AVATAR_LABELS[id]}>{t.dessin}</Svg>
    </span>
  );
}
