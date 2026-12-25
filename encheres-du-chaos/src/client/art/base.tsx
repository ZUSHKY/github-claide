import { useId, type ReactNode } from 'react';

/** Palette du jeu et ses nuances. Aucune autre teinte dans les dessins. */
export const C = {
  encre: '#170A38', nuit: '#1B1235', nuit2: '#33246B', nuit3: '#4B3795',
  violet: '#7950F2', violetC: '#A58BFF', violetF: '#5230C4',
  or: '#FFC83D', orC: '#FFE68F', orF: '#E0921A',
  orange: '#FF6333', orangeC: '#FF9A73', orangeF: '#C73B12',
  creme: '#F9F1DF', cremeF: '#D8C6A6',
} as const;

/** Une forme cartoon : aplat, ombre portée à l'intérieur (lumière en haut à gauche), contour épais. */
export function Forme({ d, fill, shade, light, w = 4, dx = -7, dy = -6 }: { d: string; fill: string; shade: string; light?: string; w?: number; dx?: number; dy?: number }) {
  const id = useId();
  return (
    <g>
      <clipPath id={id}><path d={d} /></clipPath>
      <g clipPath={`url(#${id})`}>
        <path d={d} fill={shade} />
        <path d={d} fill={fill} transform={`translate(${dx} ${dy})`} />
        {light && <path d={d} fill="none" stroke={light} strokeWidth={w * 1.6} transform={`translate(${w * 0.9} ${w * 0.9})`} opacity=".75" />}
      </g>
      <path d={d} fill="none" stroke={C.encre} strokeWidth={w} strokeLinejoin="round" strokeLinecap="round" />
    </g>
  );
}

export const rond = (cx: number, cy: number, rx: number, ry = rx) =>
  `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`;
export const bloc = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}Z`;

/** Œil de dessin animé des années 30 : pupille entamée. */
export function Oeil({ x, y, r = 9, ry, dx = 1.5, dy = 1, blanc = C.creme, clin = false, w = 3.4 }: { x: number; y: number; r?: number; ry?: number; dx?: number; dy?: number; blanc?: string; clin?: boolean; w?: number }) {
  if (clin) return <path d={`M${x - r} ${y + 1}q${r} ${-r * 1.3} ${r * 2} 0`} fill="none" stroke={C.encre} strokeWidth={w + 0.8} strokeLinecap="round" />;
  const h = ry ?? r * 1.25, p = r * 0.6;
  return (
    <g>
      <ellipse cx={x} cy={y} rx={r} ry={h} fill={blanc} stroke={C.encre} strokeWidth={w} />
      <ellipse cx={x + dx} cy={y + dy} rx={p} ry={p * 1.3} fill={C.encre} />
      <circle cx={x + dx + p * 0.4} cy={y + dy - p * 0.6} r={p * 0.42} fill={C.creme} />
    </g>
  );
}

/** Sourire ouvert, avec dents et langue. */
export function Sourire({ x, y, w = 22, h = 14, dents = true }: { x: number; y: number; w?: number; h?: number; dents?: boolean }) {
  const id = useId();
  const d = `M${x - w / 2} ${y}q${w / 2} ${h * 0.35} ${w} 0q${-w * 0.08} ${h} ${-w / 2} ${h}q${-w * 0.42} 0 ${-w / 2} ${-h}Z`;
  return (
    <g>
      <clipPath id={id}><path d={d} /></clipPath>
      <path d={d} fill={C.encre} />
      <g clipPath={`url(#${id})`}>
        <ellipse cx={x + w * 0.04} cy={y + h * 1.02} rx={w * 0.27} ry={h * 0.42} fill={C.orange} />
        {dents && <path d={`M${x - w / 2} ${y - 2}h${w}v${h * 0.42}q${-w / 2} ${h * 0.3} ${-w} 0Z`} fill={C.creme} />}
      </g>
      <path d={d} fill="none" stroke={C.encre} strokeWidth="3" strokeLinejoin="round" />
    </g>
  );
}
export const Trait = ({ d, w = 3.5, c = C.encre }: { d: string; w?: number; c?: string }) => <path d={d} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
export const Couronne = ({ x, y, s = 1, w = 3 }: { x: number; y: number; s?: number; w?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <Forme d="M-14 9L-17 -9L-8 -1L0 -13L8 -1L17 -9L14 9Q0 13 -14 9Z" fill={C.or} shade={C.orF} light={C.orC} w={w} dx={-3} dy={-3} />
  </g>
);
export const Svg = ({ v = '0 0 100 100', children, className, title }: { v?: string; children: ReactNode; className?: string; title?: string }) => (
  <svg viewBox={v} className={className} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} focusable="false">{children}</svg>
);
