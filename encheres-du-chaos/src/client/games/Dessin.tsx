import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { StrokeMsg } from '../../shared/protocol.ts';
import { net } from '../net.ts';
import { Btn } from '../ui/commun.tsx';

const COULEURS = ['#1B1235', '#7950F2', '#FF6333', '#FFC83D', '#F9F1DF'];
const TAILLES = [7, 16, 34, 70];

/** Ardoise partagée. Les traits circulent en coordonnées 0–1000, donc identiques sur tous les écrans. */
export function Ardoise({ actif }: { actif: boolean }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const last = useRef<[number, number] | null>(null);
  const tampon = useRef<number[]>([]);
  const neuf = useRef(true);
  const enCours = useRef<number | null>(null);
  const [c, setC] = useState(0);
  const [w, setW] = useState(1);
  const outil = useRef({ c, w }); outil.current = { c, w };

  const trace = (s: StrokeMsg | null) => {
    const g = cv.current?.getContext('2d');
    if (!g) return;
    if (!s) { g.fillStyle = '#F9F1DF'; g.fillRect(0, 0, 1000, 1000); last.current = null; return; }
    g.strokeStyle = COULEURS[s.c]!; g.lineWidth = TAILLES[s.w]!; g.lineCap = g.lineJoin = 'round';
    let from = s.n ? null : last.current;
    for (let i = 0; i + 1 < s.p.length; i += 2) {
      const x = s.p[i]!, y = s.p[i + 1]!;
      g.beginPath(); g.moveTo(...(from ?? [x, y])); g.lineTo(x + (from ? 0 : 0.1), y); g.stroke();
      from = [x, y];
    }
    last.current = from;
  };
  useEffect(() => {
    trace(null); net.strokes.forEach(trace);
    if (actif) {
      const t = setInterval(vider, 60);
      return () => clearInterval(t);
    }
    net.onStroke.add(trace);
    return () => { net.onStroke.delete(trace); };
  }, [actif]);

  function vider() {
    if (!tampon.current.length) return;
    const s: StrokeMsg = { ...outil.current, n: neuf.current, p: tampon.current.splice(0, 400) };
    neuf.current = false;
    net.strokes.push(s); net.send({ t: 'stroke', s });
  }
  const point = (e: PointerEvent, n: boolean) => {
    const r = cv.current!.getBoundingClientRect();
    const p = [Math.round(((e.clientX - r.left) / r.width) * 1000), Math.round(((e.clientY - r.top) / r.height) * 1000)];
    trace({ ...outil.current, n, p });
    tampon.current.push(...p);
  };
  return (
    <div className="ardoise">
      <canvas ref={cv} width="1000" height="1000" aria-label="Dessin"
        onPointerDown={actif ? (e) => { e.preventDefault(); vider(); enCours.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); neuf.current = true; point(e, true); } : undefined}
        onPointerMove={actif ? (e) => { if (e.pointerId === enCours.current) point(e, false); } : undefined}
        onPointerUp={actif ? () => { enCours.current = null; vider(); } : undefined} onPointerCancel={actif ? () => { enCours.current = null; } : undefined} />
      {actif && <div className="outils">
        {COULEURS.map((x, i) => <button type="button" key={x} aria-label={i === 4 ? 'Gomme' : `Couleur ${i + 1}`} aria-pressed={c === i} className="couleur" style={{ background: x }} onClick={() => setC(i)}>{i === 4 ? 'gomme' : ''}</button>)}
        <button type="button" className="taille" aria-label="Changer l’épaisseur" onClick={() => setW((w + 1) % 4)}><i style={{ width: 6 + w * 7, height: 6 + w * 7 }} /></button>
        <Btn ton="orange" className="petit" onClick={() => { trace(null); net.strokes = []; tampon.current = []; net.send({ t: 'clear' }); }}>Effacer</Btn>
      </div>}
    </div>
  );
}
