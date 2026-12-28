/** Pipo, le dé de la maison. Il cache un dossier, transpire pendant le vote et tient le marteau au verdict. */
const E = '#191516';
const t = { stroke: E, strokeWidth: 5, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
export type Pose = 'dossier' | 'sueur' | 'marteau' | 'lecture';

/** Gant blanc, poignet vers le bas. */
const Gant = ({ x, y, r = 0, s = 1, doigt = false }: { x: number; y: number; r?: number; s?: number; doigt?: boolean }) => (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s} ${Math.abs(s)})`}>
    {doigt && <path d="M-4-10v-19a6.500 6.500 0 0 1 13 0v19" fill="#fff" {...t} strokeWidth={4.500} />}
    <path d="M-15 8c-9-6-10-17-3-18 3 0 5 2 6 5-1-9 6-14 14-13 9 0 16 6 15 15 0 8-5 13-9 15Z" fill="#fff" {...t} strokeWidth={4.500} />
    <path d="M-1-5v7M7-5v7" {...t} strokeWidth={3} />
    <rect x="-14" y="9" width="26" height="10" rx="5" fill="#fff" {...t} strokeWidth={4.500} />
  </g>
);
const Dossier = ({ x, y, r }: { x: number; y: number; r: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${r})`}>
    <path d="M0 10V0q0-5 5-5h22l7 9h46q5 0 5 5v66q0 5-5 5H5q-5 0-5-5Z" fill="#c8922e" {...t} />
    <path d="M7 12h71v58H7Z" fill="#fff" {...t} strokeWidth={3} />
    <path d="M0 22q0-5 5-5h75q5 0 5 5v53q0 5-5 5H5q-5 0-5-5Z" fill="#E7B653" {...t} />
    <g transform="rotate(-9 42 50)"><rect x="10" y="38" width="64" height="21" rx="3" fill="none" stroke="#C62D32" strokeWidth="3.500" /><text x="42" y="54" textAnchor="middle" fontFamily="'Barlow Condensed',Impact,sans-serif" fontWeight="800" fontSize="16" letterSpacing="1" fill="#C62D32">SECRET</text></g>
  </g>
);
const Marteau = ({ x, y, r }: { x: number; y: number; r: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${r})`}>
    <rect x="-5" y="-44" width="10" height="66" rx="5" fill="#8a3f1e" {...t} />
    <rect x="-32" y="-70" width="64" height="32" rx="5" fill="#a9532a" {...t} />
    <path d="M-20-69v30M20-69v30" stroke="#E7B653" strokeWidth="6" />
    <path d="M-20-69v30M20-69v30" stroke={E} strokeWidth="1.500" transform="translate(-4)" />
    <rect x="-38" y="-73" width="9" height="38" rx="4" fill="#8a3f1e" {...t} strokeWidth={4} /><rect x="29" y="-73" width="9" height="38" rx="4" fill="#8a3f1e" {...t} strokeWidth={4} />
  </g>
);

export function Mascotte({ pose = 'dossier', className = '' }: { pose?: Pose; className?: string }) {
  const oeil = (x: number) => (
    <g key={x} className="oeil">
      <ellipse cx={x} cy="116" rx="14" ry="17" fill="#fff" {...t} strokeWidth={4.500} />
      <ellipse cx={x + (pose === 'dossier' ? 5 : pose === 'sueur' ? -5 : 1)} cy={pose === 'lecture' ? 123 : 118} rx="7" ry="9" fill={E} /><circle cx={x + (pose === 'sueur' ? -7 : 3)} cy="114" r="2.600" fill="#fff" />
    </g>
  );
  return (
    <svg className={`mascotte pose-${pose} ${className}`} viewBox="0 -4 284 262" aria-hidden="true">
      <ellipse className="ombre" cx="128" cy="248" rx="84" ry="9" fill={E} opacity=".28" />
      {pose === 'dossier' && <g className="cache"><Dossier x={194} y={70} r={13} /></g>}
      {pose === 'dossier' && <><path d="M190 170c30 14 52 8 58-10" fill="none" stroke={E} strokeWidth="11" strokeLinecap="round" /><Gant x={250} y={146} r={-24} s={-0.9} /></>}
      <g className="jambes"><path d="M98 194v36M146 194v36" stroke={E} strokeWidth="11" strokeLinecap="round" />
        <path d="M108 244H72c-3-13 9-20 22-18 8 1 14 7 14 18ZM136 244h38c3-13-10-20-23-18-9 1-15 7-15 18Z" fill="#C62D32" {...t} /><path d="M74 239h33M137 239h35" stroke="#FFF1D2" strokeWidth="4" /></g>
      <g className="corps">
        <path d="M62 82L90 53q5-5 12-5h84q16 0 16 16v84q0 7-5 12l-29 30Z" fill="#d9bf8e" {...t} />
        <path d="M64 81L91 54q4-4 10-4h86q9 0 12 6l-27 27Z" fill="#fff8e6" />
        <path d="M172 84l28-28" {...t} />
        <g fill={E}><ellipse cx="108" cy="67" rx="9" ry="4.500" /><ellipse cx="172" cy="61" rx="8" ry="4" /><ellipse cx="140" cy="64" rx="8.500" ry="4.200" /><ellipse cx="188" cy="92" rx="4.500" ry="8.500" /><ellipse cx="186" cy="148" rx="4.500" ry="8.500" /></g>
        <rect x="54" y="78" width="122" height="122" rx="24" fill="#FFF1D2" {...t} strokeWidth={6} />
        <path d="M64 176q50 24 102 0v3q-1 14-14 14H78q-12 0-14-14Z" fill="#ecd6a8" />
        {oeil(92)}{oeil(138)}
        <ellipse cx="116" cy="140" rx="8" ry="6.500" fill="#C62D32" {...t} strokeWidth={4} />
        <ellipse cx="72" cy="146" rx="9" ry="6" fill="#C62D32" opacity=".32" /><ellipse cx="159" cy="146" rx="9" ry="6" fill="#C62D32" opacity=".32" />
        {pose === 'dossier' && <><path d="M90 158q26 20 52-3" fill="none" {...t} /><path d="M138 150q6 0 8 5" fill="none" {...t} /><path d="M78 96q12-8 24-2M127 88q14-3 22 8" fill="none" {...t} /></>}
        {pose === 'sueur' && <><path d="M94 166q6-9 12 0t12 0 12 0 8-1" fill="none" {...t} /><path d="M78 97l22-7M130 90l22 7" fill="none" {...t} /></>}
        {pose === 'marteau' && <><path d="M88 155h56q-2 28-28 28t-28-28Z" fill="#591526" {...t} /><path d="M100 176q16-11 32 0-7 7-16 7t-16-7Z" fill="#C62D32" /><path d="M94 156h44v6H94Z" fill="#fff" /><path d="M76 90l26 9M154 90l-26 9" fill="none" {...t} strokeWidth={6} /></>}
        {pose === 'lecture' && <><path d="M100 164q16 8 32 0" fill="none" {...t} /><path d="M80 94q12-7 22 0M128 94q12-7 22 0" fill="none" {...t} /></>}
      </g>
      {pose === 'dossier' && <><path className="bras" d="M56 150c-30 6-36 34-12 44 20 8 44 6 62 4" fill="none" stroke={E} strokeWidth="11" strokeLinecap="round" /><Gant x={113} y={188} r={-4} doigt /></>}
      {pose === 'sueur' && <><path d="M56 150c-22 4-28 22-14 30" fill="none" stroke={E} strokeWidth="11" strokeLinecap="round" /><path d="M190 146c26 6 30 22 14 32" fill="none" stroke={E} strokeWidth="11" strokeLinecap="round" /><Gant x={56} y={186} r={70} /><Gant x={186} y={186} r={-70} s={-1} />
        <g className="gouttes" fill="#9fd0dc" {...t} strokeWidth={3.500}><path d="M44 84q-10 16 0 20 11-3 0-20Z" /><path d="M216 70q-10 16 0 20 11-3 0-20Z" /><path d="M70 50q-8 13 0 17 9-3 0-17Z" /></g></>}
      {pose === 'marteau' && <><path d="M56 152c-24 6-32 24-10 30" fill="none" stroke={E} strokeWidth="11" strokeLinecap="round" /><Gant x={58} y={184} r={80} /><g className="frappe"><path d="M190 146c22 0 32-14 34-32" fill="none" stroke={E} strokeWidth="11" strokeLinecap="round" /><Marteau x={224} y={92} r={14} /><Gant x={224} y={104} r={10} s={-1} /></g></>}
      {pose === 'lecture' && <><g transform="translate(74 172)"><path d="M0 6q22-10 44 2 22-12 44-2v46q-22-10-44 2-22-12-44-2Z" fill="#E7B653" {...t} /><path d="M44 8v46" {...t} strokeWidth={4} /></g><path d="M56 156c-20 8-16 32 10 42M186 152c18 10 12 34-16 46" fill="none" stroke={E} strokeWidth="11" strokeLinecap="round" /><Gant x={74} y={204} r={80} s={0.9} /><Gant x={162} y={204} r={-80} s={-0.9} /></>}
    </svg>
  );
}
