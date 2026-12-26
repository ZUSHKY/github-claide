import { bloc, C, Couronne, Forme, Oeil, rond, Sourire, Svg, Trait } from './base.tsx';

export type Pose = 'salut' | 'annonce' | 'joie' | 'triste' | 'choc';

/** Gant de dessin animé, posé au bout d'un bras. */
function Gant({ x, y, a = 0, s = 1, poing = false }: { x: number; y: number; a?: number; s?: number; poing?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`}>
      {poing
        ? <><Forme d="M-15 4Q-18 -20 0 -20T16 2Q14 16 0 16T-15 4Z" fill={C.creme} shade={C.cremeF} /><Trait d="M-4 -19v13M5 -19v13" w={3} /></>
        : <><Forme d="M-13 8Q-24 -4 -26 -16Q-22 -24 -14 -14L-11 -9Q-14 -34 -6 -34Q0 -34 -1 -18Q1 -38 8 -36Q14 -34 9 -16Q15 -30 20 -26Q24 -20 15 -4Q14 10 2 14Q-8 14 -13 8Z" fill={C.creme} shade={C.cremeF} dx={-4} dy={-4} /></>}
      <Forme d={bloc(-13, 10, 26, 10, 5)} fill={C.creme} shade={C.cremeF} dx={-4} dy={-3} />
    </g>
  );
}

/** Maître Marto, le commissaire-priseur : le marteau du logo, avec des bras, des jambes et beaucoup d'assurance. */
export function Marto({ pose = 'salut', className = '' }: { pose?: Pose; className?: string }) {
  const bras = {
    salut: { g: 'M62 142Q30 152 36 184', d: 'M160 138Q196 140 200 98', mg: <Gant x={38} y={192} a={196} poing />, md: <g className="marto-coucou"><Gant x={202} y={82} a={14} s={1.15} /></g> },
    annonce: { g: 'M62 142Q28 150 44 186', d: 'M160 138Q190 150 212 122', mg: <Gant x={48} y={192} a={150} poing />, md: <Gant x={222} y={110} a={52} s={1.1} /> },
    joie: { g: 'M62 142Q22 136 24 92', d: 'M160 138Q202 134 200 88', mg: <Gant x={24} y={74} a={-14} s={1.15} />, md: <Gant x={201} y={70} a={14} s={1.15} /> },
    triste: { g: 'M64 146Q44 170 54 204', d: 'M160 142Q180 168 172 202', mg: <Gant x={55} y={210} a={184} poing />, md: <Gant x={171} y={208} a={176} poing /> },
    choc: { g: 'M62 142Q30 140 42 108', d: 'M160 138Q194 138 184 104', mg: <Gant x={44} y={94} a={16} />, md: <Gant x={182} y={90} a={-16} /> },
  }[pose];
  return (
    <Svg v="0 0 246 286" className={`marto pose-${pose} ${className}`}>
      <ellipse cx="112" cy="274" rx="74" ry="9" fill={C.encre} opacity=".45" />
      <Trait d="M92 206Q86 232 88 254M134 204Q144 230 142 254" w={17} /><Trait d="M92 206Q86 232 88 254M134 204Q144 230 142 254" w={9} c={C.violetF} />
      <Forme d="M96 252Q98 272 88 274H52Q48 260 66 256Q78 246 96 252Z" fill={C.orange} shade={C.orangeF} light={C.orangeC} />
      <Forme d="M134 252Q132 272 142 274H180Q184 260 166 256Q152 246 134 252Z" fill={C.orange} shade={C.orangeF} light={C.orangeC} />
      <g className="marto-corps">
        <Trait d={bras.g} w={17} /><Trait d={bras.g} w={9} c={C.violetF} />
        {bras.mg}
        <g transform="rotate(-5 112 130)">
          <Forme d="M60 92Q58 150 62 186Q112 202 162 186Q166 150 164 92Z" fill={C.violet} shade={C.violetF} light={C.violetC} w={5} dx={-12} />
          <path d="M70 98q-1 44 2 86l12 3q-4-44-2-88Z" fill={C.violetC} opacity=".55" />
          <Forme d="M50 178Q112 200 174 178V198Q174 206 168 208Q112 226 56 208Q50 206 50 198Z" fill={C.or} shade={C.orF} light={C.orC} w={5} dx={-20} dy={-4} />
          <path d="M66 192v12l14 4v-13ZM88 197v13l6 1v-13Z" fill={C.orC} />
          <Forme d="M50 54Q112 30 174 54V88Q112 112 50 88Z" fill={C.or} shade={C.orF} light={C.orC} w={5} dx={-20} dy={-4} />
          <ellipse cx="112" cy="54" rx="62" ry="17" fill={C.orC} stroke={C.encre} strokeWidth="5" /><ellipse cx="112" cy="53" rx="44" ry="10" fill={C.orF} stroke={C.encre} strokeWidth="3.4" />
          <path d="M64 72v18l16 4V76ZM88 78v18l7 1V79Z" fill={C.orC} />
          <Couronne x={112} y={34} s={1.7} w={3} />
          {pose === 'triste'
            ? <><Trait d="M78 112l18-7M146 112l-18-7" w={5} /><Oeil x={92} y={126} r={13} dy={5} dx={0} /><Oeil x={132} y={126} r={13} dy={5} dx={0} /><Trait d="M96 168q16-13 32 0" w={5} /><path d="M80 140q-7 11 0 15q7-4 0-15Z" fill={C.creme} stroke={C.encre} strokeWidth="2.6" /></>
            : pose === 'choc'
              ? <><Trait d="M80 98q8-7 17-4M127 94q9-3 17 4" w={5} /><Oeil x={92} y={124} r={16} dx={0} dy={0} /><Oeil x={132} y={124} r={16} dx={0} dy={0} /><Forme d={rond(112, 162, 12, 14)} fill={C.encre} shade={C.encre} /><ellipse cx="112" cy="169" rx="7" ry="5" fill={C.orange} /></>
              : <><Trait d="M78 104q9-9 19-4M126 100q11-5 19 4" w={5.5} /><Oeil x={92} y={126} r={14} dx={3} clin={pose === 'joie'} w={4} /><Oeil x={132} y={126} r={14} dx={3} clin={pose === 'joie'} w={4} /><Sourire x={113} y={150} w={48} h={26} /></>}
        </g>
        <g transform="translate(111 210)"><Forme d="M-4 0L-26 -12V13ZM4 0L26 -12V13Z" fill={C.orange} shade={C.orangeF} dx={-3} dy={-3} /><Forme d={rond(0, 0, 7)} fill={C.or} shade={C.orF} w={3.4} dx={-2} dy={-2} /></g>
        <Trait d={bras.d} w={17} /><Trait d={bras.d} w={9} c={C.violetF} />
        {bras.md}
      </g>
    </Svg>
  );
}

/** Pépette, la pièce : elle danse quand on gagne, elle pleure quand on perd. */
export function Pepette({ triste = false, className = '' }: { triste?: boolean; className?: string }) {
  return (
    <Svg v="0 0 160 170" className={`pepette ${triste ? 'triste' : ''} ${className}`}>
      <Trait d={triste ? 'M26 88Q8 104 14 128M134 88Q152 104 146 128' : 'M26 82Q4 70 8 42M134 82Q156 70 152 42'} w={13} /><Trait d={triste ? 'M26 88Q8 104 14 128M134 88Q152 104 146 128' : 'M26 82Q4 70 8 42M134 82Q156 70 152 42'} w={6} c={C.orF} />
      <Gant x={triste ? 14 : 8} y={triste ? 134 : 32} a={triste ? 185 : -8} s={0.62} poing={triste} /><Gant x={triste ? 146 : 152} y={triste ? 134 : 32} a={triste ? 175 : 8} s={0.62} poing={triste} />
      <Trait d="M64 136v22h-12M96 136v22h12" w={11} /><Trait d="M64 136v20M96 136v20" w={5} c={C.orF} />
      <Forme d={rond(84, 82, 60)} fill={C.orF} shade={C.orangeF} w={5} />
      <Forme d={rond(76, 80, 60)} fill={C.or} shade={C.orF} light={C.orC} w={5} dx={-5} dy={-5} />
      <circle cx="76" cy="80" r="45" fill="none" stroke={C.orF} strokeWidth="4" /><path d="M36 66q8-26 32-32" fill="none" stroke={C.creme} strokeWidth="6" strokeLinecap="round" />
      {triste
        ? <><Trait d="M50 58l14-6M102 58l-14-6" w={5} /><Oeil x={60} y={74} r={10} dy={4} dx={0} /><Oeil x={92} y={74} r={10} dy={4} dx={0} /><Trait d="M62 106q14-13 28 0" w={5} /><path className="larme" d="M50 86q-7 11 0 16q7-5 0-16Z" fill={C.creme} stroke={C.encre} strokeWidth="2.6" /></>
        : <><Oeil x={60} y={70} r={11} /><Oeil x={92} y={70} r={11} /><Sourire x={76} y={90} w={40} h={23} /></>}
    </Svg>
  );
}

/** Le marteau du logo, vu de trois quarts, prêt à frapper. */
export function Marteau({ className = '' }: { className?: string }) {
  return (
    <Svg v="0 0 300 210" className={className}>
      <Forme d="M128 92L262 58Q270 72 266 88L134 124Z" fill={C.violet} shade={C.violetF} light={C.violetC} w={6} dx={-2} dy={-10} />
      <Forme d={rond(276, 68, 20)} fill={C.or} shade={C.orF} light={C.orC} w={6} /><Forme d="M240 58q12-6 18 0q8 18 4 34q-6 8-16 5q-10-20-6-39Z" fill={C.or} shade={C.orF} w={5} /><Forme d="M138 86q12-6 18 1q8 16 3 32q-8 7-16 4q-9-18-5-37Z" fill={C.or} shade={C.orF} w={5} />
      <g transform="rotate(-14 84 108)">
        <Forme d="M36 62H132V152Q84 168 36 152Z" fill={C.violet} shade={C.violetF} light={C.violetC} w={6} dx={-20} dy={-2} />
        <Forme d="M26 40Q84 20 142 40V68Q84 86 26 68Z" fill={C.or} shade={C.orF} light={C.orC} w={6} dx={-22} dy={-2} />
        <ellipse cx="84" cy="38" rx="58" ry="15" fill={C.orC} stroke={C.encre} strokeWidth="6" />
        <Forme d="M26 146Q84 164 142 146V176Q84 198 26 176Z" fill={C.or} shade={C.orF} light={C.orC} w={6} dx={-22} dy={-2} />
        <path d="M42 54v16l16 4V58ZM42 158v20l16 4v-20ZM66 60v16h7V61Z" fill={C.orC} /><path d="M46 86v60l12 3V86Z" fill={C.violetC} opacity=".6" />
        <Couronne x={88} y={114} s={1.6} w={2.6} />
      </g>
    </Svg>
  );
}
export function Socle({ className = '' }: { className?: string }) {
  return (
    <Svg v="0 0 260 80" className={className}>
      <Forme d="M10 38V58Q130 92 250 58V38Z" fill={C.violet} shade={C.violetF} w={6} dx={-40} dy={-6} />
      <ellipse cx="130" cy="36" rx="120" ry="28" fill={C.or} stroke={C.encre} strokeWidth="6" /><ellipse cx="130" cy="33" rx="92" ry="18" fill={C.orC} stroke={C.orF} strokeWidth="5" />
    </Svg>
  );
}
export function Eclat({ className = '' }: { className?: string }) {
  const pointes = (n: number, R: number, r: number) => Array.from({ length: n * 2 }, (_, i) => {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2, k = i % 2 ? r : R * (0.82 + 0.18 * ((i * 7) % 5) / 4);
    return `${(Math.cos(a) * k).toFixed(1)} ${(Math.sin(a) * k).toFixed(1)}`;
  }).join('L');
  return <Svg v="-110 -110 220 220" className={className}><path d={`M${pointes(12, 104, 58)}Z`} fill={C.orange} stroke={C.encre} strokeWidth="5" strokeLinejoin="round" /><path d={`M${pointes(12, 78, 44)}Z`} fill={C.or} /><path d={`M${pointes(12, 52, 28)}Z`} fill={C.creme} /></Svg>;
}
/** Pièce couronnée. */
export function Piece({ className = '' }: { className?: string }) {
  return (
    <Svg v="0 0 44 44" className={`piece ${className}`}>
      <circle cx="23.5" cy="23.5" r="18" fill={C.orF} stroke={C.encre} strokeWidth="4" /><circle cx="20.5" cy="20.5" r="17.5" fill={C.or} stroke={C.encre} strokeWidth="3.4" />
      <circle cx="20.5" cy="20.5" r="12.5" fill="none" stroke={C.orF} strokeWidth="2.4" /><path d="M13.5 25.5L12 15.5L17 19.5L20.5 13L24 19.5L29 15.5L27.5 25.5Q20.5 27.5 13.5 25.5Z" fill={C.orF} />
      <path d="M8 16q3-7 9-9.500" fill="none" stroke={C.creme} strokeWidth="2.600" strokeLinecap="round" />
    </Svg>
  );
}
