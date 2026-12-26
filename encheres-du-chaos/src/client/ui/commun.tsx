import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { coins } from '../../shared/text.ts';
import type { PlayerView } from '../../shared/protocol.ts';
import { Avatar } from '../art/Avatar.tsx';
import { Icone, type IconeId } from '../art/Icone.tsx';
import { net } from '../net.ts';
import { son, vibre } from '../sound.ts';

type Ton = 'or' | 'violet' | 'orange' | 'creme' | 'nuit';
export function Btn({ ton = 'or', icone, children, className = '', onClick, muet, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { ton?: Ton; icone?: IconeId; muet?: boolean }) {
  return (
    <button type="button" {...p} className={`btn ${ton} ${icone && !children ? 'rond' : ''} ${className}`}
      onClick={(e) => { if (!muet) son.play('clic'); vibre(8); onClick?.(e); }}>
      <span className="btn-in">{icone && <Icone id={icone} />}{children}</span>
    </button>
  );
}

export const Titre = ({ children, className = '', as: T = 'h2' }: { children: ReactNode; className?: string; as?: 'h1' | 'h2' | 'h3' | 'p' }) => <T className={`titre ${className}`}>{children}</T>;

/** Re-rend le composant à intervalle régulier et donne l'heure du serveur. */
export function useNow(every = 200, on = true): number {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => tick((n) => n + 1), every);
    return () => clearInterval(t);
  }, [every, on]);
  return net.now();
}

/** Nombre qui défile jusqu'à sa nouvelle valeur. */
export function Compteur({ v, signe }: { v: number; signe?: boolean }) {
  const [n, set] = useState(v);
  const from = useRef(v);
  useEffect(() => {
    const a = from.current;
    if (a === v) return;
    const t0 = performance.now(), ms = Math.min(1100, 350 + Math.abs(v - a) * 1.2);
    let raf = 0;
    const f = (t: number) => {
      const k = Math.min(1, (t - t0) / ms), x = Math.round(a + (v - a) * (1 - (1 - k) ** 3));
      from.current = x; set(x);
      if (k < 1) raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    // Onglet en arrière-plan : la valeur finale s'affiche quand même.
    const end = setTimeout(() => { from.current = v; set(v); }, ms + 120);
    return () => { cancelAnimationFrame(raf); clearTimeout(end); };
  }, [v]);
  return <>{signe && n > 0 ? '+' : ''}{coins(n).replace('-', '−')}</>;
}
/** L'étoile des points. */
export const Point = () => <Icone id="etoile" className="piece" />;
export const Solde = ({ v, signe, className = '' }: { v: number; signe?: boolean; className?: string }) => (
  <span className={`solde ${className}`}><Point /><b><Compteur v={v} signe={signe ?? false} /></b></span>
);

/** Le chronomètre : une mèche qui brûle jusqu'à la bombe. */
export function Meche({ start, end, sons = true }: { start: number; end: number | null; sons?: boolean }) {
  const now = useNow(100, end !== null);
  const total = Math.max(1, (end ?? 0) - start), left = Math.max(0, (end ?? 0) - Math.max(now, start));
  const s = Math.ceil(left / 1000), urgent = left > 0 && s <= 5 && now >= start;
  const before = useRef(s);
  useEffect(() => {
    if (sons && before.current !== s && urgent) { son.play(s <= 3 ? 'tac' : 'tic'); if (s <= 3) vibre(18); }
    before.current = s;
  }, [s, urgent, sons]);
  if (end === null) return null;
  return (
    <div className={`meche ${urgent ? 'urgent' : ''}`} role="timer" aria-label={`${s} secondes`}>
      <span className="meche-bombe"><Icone id="bombe" /><b>{s}</b></span>
      <span className="meche-corde"><i style={{ width: `${Math.min(100, (left / total) * 100)}%` }}><u /></i></span>
    </div>
  );
}

export function Modale({ titre, children, onClose, className = '' }: { titre: ReactNode; children: ReactNode; onClose: () => void; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={ref} className={`modale ${className}`} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="modale-in">
        <header><Titre as="h3">{titre}</Titre><Btn ton="orange" icone="non" className="petit" aria-label="Fermer" onClick={onClose} /></header>
        <div className="modale-corps">{children}</div>
      </div>
    </dialog>
  );
}

export function Joueur({ p, sous, className = '' }: { p: PlayerView | undefined; sous?: ReactNode; className?: string }) {
  if (!p) return null;
  return <div className={`joueur ${className} ${p.connected ? '' : 'absent'}`}><Avatar id={p.avatar} /><b>{p.name}</b>{sous && <small>{sous}</small>}</div>;
}

/** Anime les éléments d'une liste quand leur ordre change (technique FLIP). */
export function useGlisse(cle: string) {
  const ref = useRef<HTMLOListElement>(null);
  const pos = useRef(new Map<string, [number, number]>());
  useLayoutEffect(() => {
    for (const el of ref.current?.querySelectorAll<HTMLElement>('[data-id]') ?? []) {
      const id = el.dataset.id!, x = el.offsetLeft, y = el.offsetTop, old = pos.current.get(id);
      if (old && (old[0] !== x || old[1] !== y)) el.animate([{ transform: `translate(${old[0] - x}px, ${old[1] - y}px) scale(1.04)` }, { transform: 'none' }], { duration: 750, easing: 'cubic-bezier(.3,1.4,.5,1)' });
      pos.current.set(id, [x, y]);
    }
  }, [cle]);
  return ref;
}

const toasts: { id: number; text: string }[] = [];
let snapshot: readonly { id: number; text: string }[] = [], n = 0;
const subs = new Set<() => void>();
const emit = () => { snapshot = [...toasts]; subs.forEach((f) => f()); };
export function toast(text: string) {
  if (toasts.at(-1)?.text === text) return;
  const id = ++n; toasts.push({ id, text }); if (toasts.length > 3) toasts.shift(); emit();
  setTimeout(() => { const i = toasts.findIndex((t) => t.id === id); if (i >= 0) { toasts.splice(i, 1); emit(); } }, 2800);
}
export function Toasts() {
  const l = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => snapshot);
  return <div className="toasts" role="status">{l.map((t) => <p key={t.id}>{t.text}</p>)}</div>;
}

/** La licence de la musique impose ce crédit : ne pas le retirer. */
export const Credits = () => (
  <p className="credits">Musique : « Boogie Party », Kevin MacLeod (<a href="https://incompetech.com" target="_blank" rel="noopener">incompetech.com</a>), licence <a href="https://creativecommons.org/licenses/by/4.0/deed.fr" target="_blank" rel="noopener">CC BY 4.0</a>, raccourcie et réencodée. Effets : <a href="https://mixkit.co" target="_blank" rel="noopener">Mixkit</a>.</p>
);

export function ReglageSon() {
  const p = useSyncExternalStore(son.subscribe, son.pref);
  const musique = useSyncExternalStore(son.subscribe, son.musicOn);
  return (
    <div className="reglage-son">
      <Btn ton={p.muet ? 'nuit' : 'violet'} icone={p.muet ? 'muet' : 'son'} aria-label={p.muet ? 'Remettre le son' : 'Couper le son'} onClick={() => son.set({ muet: !p.muet })} />
      <input type="range" min="0" max="100" value={Math.round(p.volume * 100)} aria-label="Volume" onChange={(e) => son.set({ volume: Number(e.target.value) / 100, muet: false })} />
      <label className="bascule"><input type="checkbox" checked={musique} onChange={(e) => son.set({ musique: e.target.checked })} /><i /><span>Musique</span></label>
    </div>
  );
}
