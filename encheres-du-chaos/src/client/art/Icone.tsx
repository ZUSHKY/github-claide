import type { ReactNode } from 'react';
import type { CategoryId, EventId, PowerId, ReactionId } from '../../shared/config.ts';
import { bloc, C, Couronne, Forme, Oeil, rond, Sourire, Svg, Trait } from './base.tsx';

const F = (p: { d: string; c: 'or' | 'orange' | 'violet' | 'creme' | 'nuit'; w?: number }) => {
  const [fill, shade, light] = { or: [C.or, C.orF, C.orC], orange: [C.orange, C.orangeF, C.orangeC], violet: [C.violet, C.violetF, C.violetC], creme: [C.creme, C.cremeF, '#fff'], nuit: [C.nuit3, C.nuit2, C.violetC] }[p.c] as [string, string, string];
  return <Forme d={p.d} fill={fill} shade={shade} light={light} w={p.w ?? 3.6} dx={-4} dy={-4} />;
};
const ETOILE = 'M32 5L40 23L59 25L45 38L49 58L32 48L15 58L19 38L5 25L24 23Z';
const ECLAIR = 'M38 4L12 36H28L22 60L52 26H35Z';

export const DESSINS = {
  // ─── Catégories ───
  culture: <><F d="M6 14Q20 8 32 16Q44 8 58 14V52Q44 46 32 54Q20 46 6 52Z" c="creme" /><Trait d="M32 16V54M14 23q8-3 12 0M14 32q8-3 12 0M38 23q6-3 12 0M38 32q6-3 12 0" w={3} /><F d="M42 6h10v20l-5-5-5 5Z" c="orange" w={3} /></>,
  gaming: <><F d="M16 18H48Q60 18 61 42Q61 54 52 52Q46 50 42 42H22Q18 50 12 52Q3 54 3 42Q4 18 16 18Z" c="violet" /><Trait d="M18 24v12M12 30h12" w={5} c={C.creme} /><circle cx="44" cy="26" r="3.6" fill={C.or} /><circle cx="51" cy="33" r="3.6" fill={C.orange} /></>,
  cinema: <><F d={bloc(7, 26, 50, 32, 4)} c="creme" /><F d="M5 18L53 5L56 15L8 28Z" c="or" /><path d="M14 17l8 7 7-2-8-7ZM30 12l8 7 7-2-8-7Z" fill={C.encre} /><path d="M27 34v16l14-8Z" fill={C.orange} stroke={C.encre} strokeWidth="3" strokeLinejoin="round" /></>,
  musique: <><F d="M22 12L54 5V42a9 8 0 1 1-7-8V20L29 24V50a9 8 0 1 1-7-8Z" c="or" /></>,
  geo: <><F d={rond(31, 29, 24)} c="violet" /><path d="M16 18q8-8 18-6q-2 8-10 9q-1 6-6 7q-5-4-2-10ZM34 28q8-3 14 2q1 10-8 15q-6-1-5-8q-4-4-1-9Z" fill={C.or} stroke={C.encre} strokeWidth="2.6" strokeLinejoin="round" /><Trait d="M54 14Q64 36 46 52Q30 62 14 54M32 56v5M20 61h24" w={3.6} /></>,
  sport: <><F d="M16 8H48V24Q48 42 32 42T16 24Z" c="or" /><Trait d="M16 13H6Q6 28 19 30M48 13H58Q58 28 45 30" w={4} /><F d="M27 40h10v8h8v9H19v-9h8Z" c="orange" /><path d="M32 14l3 6 6 1-4 5 1 6-6-3-6 3 1-6-4-5 6-1Z" fill={C.orF} /></>,
  estimation: <><F d="M10 26H54L60 54Q32 62 4 54Z" c="violet" /><F d={rond(32, 22, 17)} c="creme" /><Trait d="M32 22L41 12M20 22h2M44 22h-2M32 9v2" w={3.6} /><circle cx="32" cy="22" r="3.4" fill={C.orange} /><F d={bloc(20, 42, 24, 10, 3)} c="or" w={3} /></>,
  rapidite: <><F d={ECLAIR} c="or" /></>,
  memoire: <><F d="M20 8Q32 0 44 9Q58 10 57 24Q62 36 52 44Q48 56 36 52L34 60H24L24 50Q8 52 8 38Q2 24 12 18Q12 8 20 8Z" c="orange" /><Trait d="M33 8V30M33 20Q24 18 22 26M33 30Q42 28 46 36M18 34q8-1 9 7M44 18q1 6 7 7" w={3} /></>,
  logique: <><F d="M8 18H22Q18 6 28 6T34 18H50V32Q61 28 61 38T50 44V58H34Q38 48 28 48T22 58H8Z" c="violet" /></>,
  dessin: <><F d="M12 40L42 8L56 21L25 52L8 57Z" c="or" /><path d="M12 40L25 52L8 57Z" fill={C.creme} stroke={C.encre} strokeWidth="3.4" strokeLinejoin="round" /><path d="M42 8L56 21L49 28L35 15Z" fill={C.orange} stroke={C.encre} strokeWidth="3.4" strokeLinejoin="round" /><path d="M12 52l5 3-9 2Z" fill={C.encre} /></>,
  humour: <><F d="M8 10Q32 18 56 10Q60 58 32 60Q4 58 8 10Z" c="creme" /><path d="M16 28q6-8 12 0M36 28q6-8 12 0" fill="none" stroke={C.encre} strokeWidth="4" strokeLinecap="round" /><path d="M16 38Q32 44 48 38Q46 54 32 54T16 38Z" fill={C.orange} stroke={C.encre} strokeWidth="3.4" strokeLinejoin="round" /></>,
  amis: <><F d="M32 58Q2 38 6 20Q12 4 26 10Q31 12 32 18Q33 12 38 10Q52 4 58 20Q62 38 32 58Z" c="orange" /><Oeil x={24} y={27} r={5} w={2.6} /><Oeil x={40} y={27} r={5} w={2.6} /><Trait d="M25 40q7 6 14 0" w={3} /></>,
  mystere: <><F d="M14 24Q12 4 33 4Q54 5 52 23Q51 33 40 38V43H25V34Q38 30 38 23Q38 17 32 17T27 24Z" c="or" /><F d={rond(32.5, 54, 7.5)} c="or" /></>,
  duel: <><F d="M6 6L18 8L46 40L40 46L8 18Z" c="creme" /><F d="M58 6L46 8L18 40L24 46L56 18Z" c="creme" /><F d="M34 44L44 34L50 40L60 52L52 60L40 50Z" c="orange" /><F d="M30 44L20 34L14 40L4 52L12 60L24 50Z" c="violet" /></>,
  // ─── Pouvoirs ───
  assurance: <><F d="M32 4Q44 12 57 11Q60 46 32 60Q4 46 7 11Q20 12 32 4Z" c="violet" /><Trait d="M20 31l9 10L45 21" w={7} c={C.encre} /><Trait d="M20 31l9 10L45 21" w={3.6} c={C.or} /></>,
  temps: <><F d={rond(30, 36, 23)} c="or" /><circle cx="30" cy="36" r="15" fill={C.creme} stroke={C.encre} strokeWidth="3" /><Trait d="M30 26v10l7 5" w={4} /><F d={bloc(24, 4, 12, 9, 3)} c="orange" w={3} /><F d="M45 4h8v7h7v8h-7v7h-8v-7h-7v-8h7Z" c="violet" w={3} /></>,
  double: <><F d="M24 4L30 18L45 20L34 30L37 45L24 38L11 45L14 30L3 20L18 18Z" c="or" /><F d={rond(40, 39, 20)} c="orange" /><text x="40" y="48" textAnchor="middle" fontFamily="'Titan One'" fontSize="24" fill={C.creme} stroke={C.encre} strokeWidth="4" paintOrder="stroke">×2</text></>,
  change: <><F d="M6 28Q10 8 32 8Q42 8 48 14L54 8L57 28L37 26L42 20Q30 12 20 22L17 28Z" c="orange" /><F d="M58 36Q54 56 32 56Q22 56 16 50L10 56L7 36L27 38L22 44Q34 52 44 42L47 36Z" c="violet" /></>,
  espion: <><F d="M14 22L20 6Q32 12 44 6L50 22Z" c="violet" /><F d="M2 22Q32 32 62 22Q62 30 32 34Q2 30 2 22Z" c="violet" /><circle cx="20" cy="43" r="11" fill={C.or} stroke={C.encre} strokeWidth="3.6" /><circle cx="44" cy="43" r="11" fill={C.or} stroke={C.encre} strokeWidth="3.6" /><Trait d="M31 42h2M15 41l6-5M39 41l6-5" w={3.4} /><circle cx="22" cy="46" r="3" fill={C.encre} /><circle cx="46" cy="46" r="3" fill={C.encre} /></>,
  blocage: <><F d="M20 5H44L59 20V44L44 59H20L5 44V20Z" c="orange" /><F d="M22 30V19a3 3 0 0 1 6 0V15a3 3 0 0 1 6 0v4a3 3 0 0 1 6 0v5a3 3 0 0 1 5 1V38Q44 50 32 50Q22 50 16 36Q18 32 22 36Z" c="creme" w={3} /></>,
  vol: <><F d="M6 26Q6 6 26 6H40Q58 8 58 26V32H6Z" c="nuit" /><F d="M4 24H60V36Q46 40 32 34Q18 40 4 36Z" c="nuit" /><ellipse cx="20" cy="30" rx="8" ry="5" fill={C.creme} stroke={C.encre} strokeWidth="3" /><ellipse cx="44" cy="30" rx="8" ry="5" fill={C.creme} stroke={C.encre} strokeWidth="3" /><circle cx="23" cy="30" r="3" fill={C.encre} /><circle cx="47" cy="30" r="3" fill={C.encre} /><F d="M32 39L35.500 46L43 47L37.500 52.500L39 60L32 56.500L25 60L26.500 52.500L21 47L28.500 46Z" c="or" w={3} /></>,
  sabotage: <><F d={rond(27, 38, 21)} c="nuit" /><Trait d="M27 26v12l8 5" w={5} c={C.creme} /><path d="M12 38h3M27 53v-3M42 38h-3" stroke={C.creme} strokeWidth="3" strokeLinecap="round" /><Trait d="M40 22Q46 10 54 14" w={5} /><path d="M54 5l3 6 7 0-5 5 3 7-7-3-6 4 1-7-5-4 7-1Z" fill={C.or} stroke={C.encre} strokeWidth="2.6" strokeLinejoin="round" /><Trait d="M12 24L42 52" w={9} /><Trait d="M12 24L42 52" w={4.5} c={C.orange} /></>,
  miroir: <><F d="M27 44H37L40 61H24Z" c="orange" /><F d={rond(32, 25, 22)} c="or" /><circle cx="32" cy="25" r="15" fill={C.violetC} stroke={C.encre} strokeWidth="3.4" /><path d="M23 27q1-9 10-11M27 33q6-2 10-9" fill="none" stroke={C.creme} strokeWidth="3.4" strokeLinecap="round" /></>,
  moitie: <><F d={bloc(5, 7, 24, 22, 6)} c="violet" /><F d={bloc(35, 7, 24, 22, 6)} c="nuit" /><F d={bloc(5, 35, 24, 22, 6)} c="nuit" /><F d={bloc(35, 35, 24, 22, 6)} c="or" /><Trait d="M41 12l12 12M53 12L41 24M11 40l12 12M23 40L11 52" w={5} c={C.orange} /></>,
  pactole: <><F d="M18 20Q4 34 6 46Q8 60 32 60T58 46Q60 34 46 20Z" c="violet" /><F d="M16 8Q24 13 32 7Q40 13 48 8L44 22H20Z" c="violet" /><Trait d="M19 21H45" w={6} c={C.or} /><circle cx="32" cy="41" r="11" fill={C.or} stroke={C.encre} strokeWidth="3.4" /><path d="M32 34v14M25 41h14" stroke={C.encre} strokeWidth="4" strokeLinecap="round" /></>,
  mission: <><F d={bloc(4, 14, 56, 40, 6)} c="creme" /><Trait d="M6 18L32 38L58 18" w={3.6} /><F d={rond(32, 38, 10)} c="orange" /><path d="M27 41L26 35L29.500 37.500L32 33.500L34.500 37.500L38 35L37 41Z" fill={C.creme} /></>,
  photo: <><F d={bloc(4, 17, 56, 39, 9)} c="violet" /><F d="M21 18L25 8H39L43 18Z" c="violet" /><circle cx="32" cy="36" r="13" fill={C.creme} stroke={C.encre} strokeWidth="3.6" /><circle cx="32" cy="36" r="7" fill={C.nuit3} stroke={C.encre} strokeWidth="3" /><circle cx="29" cy="33" r="2.400" fill={C.creme} /><circle cx="51" cy="25" r="3" fill={C.or} /></>,
  // ─── Événements ───
  inflation: <><F d="M10 58V44H22V58ZM26 58V32H38V58ZM42 58V20H54V58Z" c="or" /><F d="M4 30L30 8L26 4H46V22L40 17L12 40Z" c="orange" w={3.2} /></>,
  aveugle: <><F d="M3 33Q32 2 61 33Q32 62 3 33Z" c="creme" /><circle cx="32" cy="33" r="10" fill={C.violet} stroke={C.encre} strokeWidth="3.4" /><F d="M8 8L14 4L58 54L52 60Z" c="orange" w={3.2} /></>,
  bonus: <><F d={bloc(8, 26, 48, 32, 4)} c="violet" /><F d={bloc(4, 18, 56, 13, 4)} c="violet" /><path d="M27 18h10v40H27Z" fill={C.or} stroke={C.encre} strokeWidth="3" /><F d="M32 18Q10 18 14 7Q20 0 32 18ZM32 18Q54 18 50 7Q44 0 32 18Z" c="or" /></>,
  interdit: <><F d={rond(32, 32, 27)} c="orange" /><F d={bloc(12, 25, 40, 14, 3)} c="creme" /></>,
  jackpot: <><F d={bloc(4, 12, 48, 46, 7)} c="violet" /><F d={bloc(10, 22, 36, 18, 3)} c="creme" w={3} /><text x="28" y="37.500" textAnchor="middle" fontFamily="'Titan One'" fontSize="16" fill={C.orange} stroke={C.encre} strokeWidth="1.500">777</text><Trait d="M52 36h6V20" w={4.500} /><circle cx="58" cy="17" r="5" fill={C.or} stroke={C.encre} strokeWidth="3" /><Couronne x={28} y={9} s={0.75} w={3.600} /><path d="M18 46h20v6H18Z" fill={C.or} stroke={C.encre} strokeWidth="2.600" /></>,
  battle: <><path d="M32 1l7 13 14-7-2 15 13 5-12 9 7 13-15 0-3 14-10-10-11 9-1-14-15-1 8-12-12-9 14-4-3-15 14 7Z" fill={C.or} stroke={C.encre} strokeWidth="3.4" strokeLinejoin="round" /><Trait d="M20 20L44 46M44 20L20 46" w={9} /><Trait d="M20 20L44 46M44 20L20 46" w={4} c={C.creme} /></>,
  // ─── Réactions ───
  rire: <><F d={rond(32, 32, 27)} c="or" /><Trait d="M14 28l10-5-8-4M50 28l-10-5 8-4" w={3.6} /><Sourire x={32} y={34} w={32} h={19} /></>,
  feu: <><F d="M34 3Q52 18 54 38Q54 60 32 60T10 40Q10 28 20 20Q22 28 27 28Q24 14 34 3Z" c="orange" /><path d="M33 28Q46 40 42 50Q38 57 31 57T20 47Q20 40 26 36Q28 40 31 40Q30 34 33 28Z" fill={C.or} /></>,
  choc: <><F d={rond(32, 32, 27)} c="violet" /><Oeil x={22} y={25} r={7} w={2.8} dx={0} dy={0} /><Oeil x={42} y={25} r={7} w={2.8} dx={0} dy={0} /><ellipse cx="32" cy="46" rx="7" ry="8" fill={C.encre} /></>,
  bravo: <><F d="M12 58Q6 46 14 36L30 14Q36 10 37 17L31 28L46 12Q52 9 52 16L42 30L53 21Q59 20 57 27L36 54Q24 66 12 58Z" c="creme" /><Trait d="M8 22l5 5M18 8l3 8M4 36h6" w={4} c={C.or} /></>,
  peur: <><F d="M10 58V30Q10 6 32 6T54 30V58Q47 50 43 58Q38 50 32 58Q26 50 21 58Q16 50 10 58Z" c="creme" /><ellipse cx="24" cy="28" rx="4" ry="7" fill={C.encre} /><ellipse cx="40" cy="28" rx="4" ry="7" fill={C.encre} /><ellipse cx="32" cy="43" rx="5" ry="6" fill={C.encre} /></>,
  tomate: <><F d="M32 14Q60 8 60 34T32 60T4 34T32 14Z" c="orange" /><F d="M32 18L18 20L24 13L16 6L28 9L33 2L37 9L48 6L41 13L47 20Z" c="violet" w={3} /></>,
  // ─── Symboles et interface ───
  etoile: <F d={ETOILE} c="or" />, eclair: <F d={ECLAIR} c="or" />,
  bombe: <><Trait d="M40 18Q46 6 56 12" w={4} /><F d={rond(28, 38, 21)} c="nuit" /><path d="M57 4l2 6 5 0-4 4 2 6-6-3-5 3 1-6-4-4 6-1Z" fill={C.orange} /><circle cx="20" cy="30" r="4" fill={C.creme} /></>,
  couronne: <Couronne x={32} y={34} s={1.6} w={2.3} />,
  coeur: <F d="M32 58Q2 38 6 20Q12 4 26 10Q31 12 32 18Q33 12 38 10Q52 4 58 20Q62 38 32 58Z" c="orange" />,
  lune: <F d="M42 6Q14 8 14 34T44 58Q58 56 60 46Q34 50 32 30Q31 14 42 6Z" c="creme" />,
  gemme: <><F d="M16 8H48L60 24L32 58L4 24Z" c="violet" /><Trait d="M4 24H60M16 8L24 24L32 58L40 24L48 8M24 24L32 8L40 24" w={2.6} /></>,
  de: <><F d={bloc(8, 8, 48, 48, 9)} c="creme" />{[[20, 20], [44, 20], [32, 32], [20, 44], [44, 44]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="4.6" fill={C.orange} />)}</>,
  cle: <><F d="M20 8a15 15 0 1 1-1 30Q4 36 5 22Q8 8 20 8ZM20 17a6 6 0 1 0 .1 12a6 6 0 0 0-.1-12Z" c="or" /><F d="M30 32L36 26L60 50V58H52L48 54V50H44V46H40V42Z" c="or" /></>,
  cerise: <><Trait d="M20 40Q22 18 44 6Q44 26 46 38" w={4} /><F d={rond(18, 46, 13)} c="orange" /><F d={rond(45, 46, 13)} c="orange" /><F d="M44 7Q58 2 62 16Q50 20 44 7Z" c="violet" w={3} /></>,
  crane: <><F d="M6 30Q6 5 32 5T58 30Q58 40 50 43V56H14V43Q6 40 6 30Z" c="creme" /><circle cx="21" cy="30" r="7" fill={C.encre} /><circle cx="43" cy="30" r="7" fill={C.encre} /><path d="M32 36l-3 6h6Z" fill={C.encre} /><Trait d="M26 48v8M32 48v8M38 48v8" w={2.6} /></>,
  champignon: <><F d="M20 34H44Q50 60 32 60T20 34Z" c="creme" /><F d="M4 36Q6 5 32 5T60 36Q32 44 4 36Z" c="violet" /><circle cx="22" cy="22" r="5" fill={C.or} /><circle cx="42" cy="20" r="6" fill={C.or} /><circle cx="33" cy="33" r="3.600" fill={C.or} /></>,
  cadenas: <><Trait d="M18 30V20a14 14 0 0 1 28 0v10" w={10} /><Trait d="M18 30V20a14 14 0 0 1 28 0v10" w={4} c={C.creme} /><F d={bloc(8, 28, 48, 31, 7)} c="or" /><circle cx="32" cy="41" r="4.500" fill={C.encre} /><Trait d="M32 42v8" w={4.500} /></>,
  oui: <><Trait d="M10 34l15 16L54 14" w={16} /><Trait d="M10 34l15 16L54 14" w={9} c={C.or} /></>,
  non: <><Trait d="M14 14l36 36M50 14L14 50" w={16} /><Trait d="M14 14l36 36M50 14L14 50" w={9} c={C.orange} /></>,
  son: <><F d="M4 23H16L33 8V56L16 41H4Z" c="creme" /><Trait d="M42 22q8 10 0 20M50 14q15 18 0 36" w={5} c={C.creme} /></>,
  muet: <><F d="M4 23H16L33 8V56L16 41H4Z" c="creme" /><Trait d="M43 24l16 16M59 24L43 40" w={5.500} c={C.orange} /></>,
  menu: <><Trait d="M12 16H52M12 32H52M12 48H52" w={7} c={C.creme} /></>,
  partage: <><Trait d="M18 32L46 16M18 32L46 49" w={5} c={C.creme} /><F d={rond(17, 32, 10)} c="or" /><F d={rond(47, 15, 9)} c="or" /><F d={rond(47, 49, 9)} c="or" /></>,
  tele: <><Trait d="M20 4L32 16L44 4" w={4} c={C.creme} /><F d={bloc(4, 15, 56, 40, 7)} c="violet" /><F d={bloc(11, 22, 32, 26, 5)} c="creme" w={3} /><circle cx="51" cy="28" r="3.600" fill={C.or} /><circle cx="51" cy="39" r="3.600" fill={C.orange} /></>,
  qr: <><F d={bloc(4, 4, 56, 56, 8)} c="creme" /><path d="M13 13h14v14H13ZM37 13h14v14H37ZM13 37h14v14H13ZM37 37h6v6h-6ZM45 45h6v6h-6Z" fill={C.encre} /><path d="M18 18h4v4h-4ZM42 18h4v4h-4ZM18 42h4v4h-4Z" fill={C.creme} /></>,
  plus: <><Trait d="M32 10V54M10 32H54" w={15} /><Trait d="M32 10V54M10 32H54" w={8} c={C.creme} /></>,
  appel: <F d="M14 6L25 10L27 23L20 28Q26 40 37 44L42 37L55 40L58 51Q54 60 44 58Q12 50 6 18Q6 8 14 6Z" c="or" />,
  salon: <><F d="M8 24a7 7 0 0 1 14 1v9H42V25a7 7 0 0 1 14-1V50H8Z" c="violet" /><F d="M16 32V18Q16 9 25 9H39Q48 9 48 18V32H42V38H22V32Z" c="violet" /><Trait d="M14 52v6M50 52v6" w={5} /></>,
  bouche: <><F d={rond(32, 32, 27)} c="creme" /><Oeil x={23} y={25} r={5} w={2.600} /><Oeil x={41} y={25} r={5} w={2.600} /><Trait d="M20 44h24M24 39v10M32 39v10M40 39v10" w={3.400} /></>,
} satisfies Record<CategoryId | EventId | PowerId | ReactionId | string, ReactNode>;

export type IconeId = keyof typeof DESSINS;
export const Icone = ({ id, className = '' }: { id: IconeId; className?: string }) => <Svg v="0 0 64 64" className={`icone ${className}`}>{DESSINS[id]}</Svg>;

/** Les douze symboles du jeu de paires. */
export const SYMBOLES: IconeId[] = ['etoile', 'bombe', 'couronne', 'coeur', 'lune', 'gemme', 'de', 'cle', 'cerise', 'crane', 'champignon', 'eclair'];
