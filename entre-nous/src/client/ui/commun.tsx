/** Briques communes : boutons, cartes, chronomètre, boîtes de dialogue, confettis, QR code. */
import qrcode from 'qrcode-generator';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { JoueurVue, QuestionVue } from '../../shared/protocol.ts';
import { typo } from '../../shared/texte.ts';
import { Eclat, Icone, Intensite } from '../art/Icones.tsx';
import { Portrait } from '../art/Portrait.tsx';
import { net } from '../net.ts';
import { son } from '../son.ts';

export const useMaintenant = (ms: number, actif = true) => {
  const [t, set] = useState(net.maintenant);
  useEffect(() => { if (!actif) return; set(net.maintenant()); const i = setInterval(() => set(net.maintenant()), ms); return () => clearInterval(i); }, [ms, actif]);
  return actif ? t : net.maintenant();
};

export function Bouton({ children, onClick, genre = 'plein', icone, disabled, id, type = 'button' }: { children: ReactNode; onClick?: () => void; genre?: 'plein' | 'creme' | 'or' | 'discret'; icone?: string; disabled?: boolean; id?: string; type?: 'button' | 'submit' }) {
  return <button type={type} id={id} className={`bouton ${genre}`} disabled={disabled} onClick={() => { son.joue('clic'); onClick?.(); }}>{icone && <Icone n={icone} />}<span>{children}</span></button>;
}
export function BoutonSon() {
  const m = useSyncExternalStore(son.abonner, son.muet);
  return <button type="button" className="rond" aria-label={m ? 'Activer le son' : 'Couper le son'} aria-pressed={!m} onClick={son.basculer}><Icone n={m ? 'muet' : 'son'} /></button>;
}

/** Un prénom qui tient toujours dans sa case : la taille suit la largeur disponible et son plus long morceau, jamais coupé en plein mot. */
export const Nom = ({ children }: { children: string }) => {
  const c = Math.max(4, ...children.split(/(?<=-)| /).map((m) => m.length));
  return <span className="nom" data-long={c > 10 ? 2 : c > 7 ? 1 : 0}><span style={{ '--c': c } as React.CSSProperties}>{children}</span></span>;
};
export const Photo = ({ j, couche }: { j: JoueurVue; couche?: ReactNode }) => <span className="photo"><Portrait n={j.avatar} />{couche}</span>;

export function Question({ q, dos = false }: { q: QuestionVue; dos?: boolean }) {
  const long = q.texte.length;
  return (
    <article className="question" data-long={long > 125 ? 3 : long > 95 ? 2 : long > 65 ? 1 : 0}>
      <header><span className="numero">{q.numero ? `Dossier nº ${String(q.numero).padStart(3, '0')}` : 'Fuite de dossier'}</span>{!dos && <Intensite n={q.intensite} />}</header>
      <p>{typo(q.texte)}</p>
      <footer>{q.numero ? q.categorie : 'Source protégée : personne ne saura qui l’a écrite.'}{q.duo === 2 && <b> · suite et fin</b>}</footer>
    </article>
  );
}

export function Chrono({ echeance, duree, bruit = false }: { echeance: number | null; duree: number; bruit?: boolean }) {
  const t = useMaintenant(200, echeance !== null);
  const reste = echeance === null ? 0 : Math.max(0, echeance - t), s = Math.ceil(reste / 1000);
  const der = useRef(s);
  useEffect(() => { if (bruit && s !== der.current && s > 0 && s <= 5) son.joue('tic'); der.current = s; }, [s, bruit]);
  if (echeance === null) return null;
  return <div className={`chrono ${s <= 5 ? 'presse' : ''} ${duree && reste / duree < 0.56 ? 'bas' : ''}`} role="timer" aria-label={`${s} secondes`}><i style={{ transform: `scaleX(${duree ? Math.min(1, reste / duree) : 0})` }} /><b>{s}</b></div>;
}

/** Boîte de dialogue plein écran sur téléphone. */
export function Dialogue({ titre, fermer, children, classe = '' }: { titre: string; fermer: () => void; children: ReactNode; classe?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={ref} className={`dialogue ${classe}`} aria-label={titre} onCancel={(e) => { e.preventDefault(); fermer(); }} onClick={(e) => { if (e.target === ref.current) fermer(); }}>
      <div className="feuille"><header><h2>{titre}</h2><button type="button" className="rond" aria-label="Fermer" onClick={fermer}><Icone n="fermer" /></button></header>{children}</div>
    </dialog>
  );
}

export function Qr({ texte }: { texte: string }) {
  const { d, n } = useMemo(() => {
    const q = qrcode(0, 'M'); q.addData(texte); q.make();
    const n = q.getModuleCount(); let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    return { d, n };
  }, [texte]);
  // Encre pure sur blanc, avec la marge réglementaire de 4 modules : tous les téléphones le lisent, même dans la pénombre.
  return <svg className="qr" viewBox={`-4 -4 ${n + 8} ${n + 8}`} role="img" aria-label={`QR code : ${texte}`} data-lien={texte} shapeRendering="crispEdges"><rect x="-4" y="-4" width={n + 8} height={n + 8} fill="#fff" /><path d={d} fill="#1d0a16" /></svg>;
}

const TEINTES = ['#FFD583', '#FF7DB4', '#FFF4DF', '#B987D6', '#E23E5C'];
export function Confettis({ n = 44 }: { n?: number }) {
  const l = useMemo(() => Array.from({ length: n }, (_, i) => ({ left: `${Math.random() * 100}%`, background: TEINTES[i % TEINTES.length], animationDelay: `${Math.random() * 1.4}s`, animationDuration: `${2.2 + Math.random() * 1.8}s`, '--x': `${Math.random() * 8 - 4}rem`, '--r': `${Math.random() * 900 - 450}deg`, borderRadius: i % 4 === 0 ? '50%' : '1px' }) as React.CSSProperties), [n]);
  return <div className="confettis" aria-hidden="true">{l.map((s, i) => <i key={i} style={s} />)}</div>;
}

/** Projecteur et éclats de lumière, derrière les écrans d'ambiance. */
export const Halo = () => <div className="halo" aria-hidden="true"><i /><Eclat className="a" /><Eclat className="b" /></div>;

export function Interrupteur({ oui, change, children, disabled }: { oui: boolean; change: (o: boolean) => void; children: ReactNode; disabled?: boolean }) {
  return <button type="button" role="switch" aria-checked={oui} disabled={disabled} className="interrupteur" onClick={() => { son.joue('clic'); change(!oui); }}><span>{children}</span><i /></button>;
}

/** Petits messages passagers. */
export function Annonces() {
  const [m, set] = useState<{ id: number; txt: string } | null>(null);
  useEffect(() => { const f = (txt: string) => set({ id: Date.now(), txt }); net.surErreur.add(f); return () => { net.surErreur.delete(f); }; }, []);
  useEffect(() => { if (!m) return; const t = setTimeout(() => set(null), 3200); return () => clearTimeout(t); }, [m]);
  return <div className="annonces" role="status">{m && <p key={m.id}>{m.txt}</p>}</div>;
}
/** Un bouton qui demande confirmation au second appui. */
export function Confirme({ children, question, onOui, icone, genre = 'discret' }: { children: ReactNode; question: string; onOui: () => void; icone?: string; genre?: 'discret' | 'creme' }) {
  const [ouvert, set] = useState(false);
  if (!ouvert) return <Bouton genre={genre} icone={icone} onClick={() => set(true)}>{children}</Bouton>;
  return <div className="confirme"><p>{question}</p><div><Bouton genre="discret" onClick={() => set(false)}>Non</Bouton><Bouton onClick={() => { set(false); onOui(); }}>Oui</Bouton></div></div>;
}
