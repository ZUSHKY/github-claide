/** Les mini-jeux côté écran. `actif` faux : on regarde jouer quelqu'un d'autre, en direct et sans pouvoir agir. */
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { GameInput, SessionData, SessionView } from '../../shared/protocol.ts';
import { coins } from '../../shared/text.ts';
import { Icone, SYMBOLES } from '../art/Icone.tsx';
import { net } from '../net.ts';
import { son, vibre } from '../sound.ts';
import { Btn, toast, useNow } from '../ui/commun.tsx';
import { gerbe } from '../ui/particules.ts';

type D<G extends SessionData['game']> = Extract<SessionData, { game: G }>;
interface P<G extends SessionData['game']> { s: SessionView; d: D<G>; actif: boolean }
const envoyer = (d: GameInput) => net.send({ t: 'input', d });

export const CONSIGNES: Record<SessionData['game'], (s: SessionView) => string> = {
  quiz: (s) => (s.data.game === 'quiz' && s.data.total > 1 ? `${s.goal} bonnes réponses sur ${s.data.total}` : 'Une seule bonne réponse'),
  text: () => 'Tape la bonne réponse, 3 essais', estimate: () => 'Un seul essai, vise juste', order: () => 'Touche les éléments dans le bon ordre',
  targets: (s) => `Marque ${s.goal} points`, reflex: (s) => `Reste sous ${s.goal} ms de moyenne`, sequence: (s) => `Atteins une séquence de ${s.goal}`,
  calc: (s) => `${s.goal} bons calculs`, taps: (s) => `${s.goal} taps`, pairs: (s) => `Trouve les ${s.goal} paires`,
};

export function MiniJeu({ s, actif }: { s: SessionView; actif: boolean }) {
  const d = s.data;
  const p = { s, actif };
  return (
    <div className={`jeu jeu-${d.game} ${actif ? 'actif' : 'spectateur'}`} onContextMenu={(e) => e.preventDefault()}>
      {d.game === 'quiz' ? <Quiz {...p} d={d} /> : d.game === 'text' ? <Texte {...p} d={d} /> : d.game === 'estimate' ? <Estime {...p} d={d} />
        : d.game === 'order' ? <Ordre {...p} d={d} /> : d.game === 'targets' ? <Cibles {...p} d={d} /> : d.game === 'reflex' ? <Reflexe {...p} d={d} />
          : d.game === 'sequence' ? <Sequence {...p} d={d} /> : d.game === 'calc' ? <Calcul {...p} d={d} /> : d.game === 'taps' ? <Taps {...p} d={d} /> : <Paires {...p} d={d} />}
    </div>
  );
}

function Quiz({ d, actif, s }: P<'quiz'>) {
  const [vu, setVu] = useState(d.last?.idx ?? -1);
  const [choisi, setChoisi] = useState<number | null>(null);
  const last = d.last;
  const correction = last !== null && last.idx > vu;
  useEffect(() => {
    if (!correction) return;
    if (last!.picked === last!.correct) son.play('etoile'); else son.play('refus');
    const t = setTimeout(() => { setVu(last!.idx); setChoisi(null); }, s.done ? 9000 : 950);
    return () => clearTimeout(t);
  }, [correction, last, s.done]);
  const q = correction || s.done ? last! : { ...d, picked: choisi ?? -1, correct: -1 };
  return (
    <>
      {d.total > 1 && <div className="points-quiz">{Array.from({ length: d.total }, (_, i) => <i key={i} className={i < q.idx ? 'fait' : i === q.idx ? 'ici' : ''} />)}<span>{s.score} juste{s.score > 1 ? 's' : ''}</span></div>}
      <p className="question" key={q.q}>{q.q}</p>
      <div className="reponses">
        {q.choices.map((c, i) => {
          const etat = correction || s.done ? (i === q.correct ? 'juste' : i === q.picked ? 'faux' : 'eteint') : d.out.includes(i) ? 'raye' : i === choisi ? 'choisi' : '';
          return <button type="button" key={`${q.q}${c}`} className={`reponse r${i} ${etat}`} disabled={!actif || correction || s.done || choisi !== null || d.out.includes(i)}
            onClick={() => { setChoisi(i); son.play('clic'); if (!envoyer({ game: 'quiz', idx: d.idx, choice: i })) setChoisi(null); }}><b>{'ABCD'[i]}</b><span>{c}</span></button>;
        })}
      </div>
    </>
  );
}

function Texte({ d, actif, s }: P<'text'>) {
  const [v, setV] = useState('');
  useEffect(() => { if (d.tries) son.play('refus'); }, [d.tries]);
  return (
    <>
      <p className="question">{d.question}</p>
      <ul className="essais">{d.wrong.map((w, i) => <li key={i}><Icone id="non" />{w}</li>)}</ul>
      {actif && !s.done && <form className="saisie" onSubmit={(e) => { e.preventDefault(); if (v.trim() && envoyer({ game: 'text', text: v })) setV(''); }}>
        <input className="champ" autoFocus value={v} maxLength={60} onChange={(e) => setV(e.target.value)} placeholder="Ta réponse" aria-label="Ta réponse" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="send" />
        <Btn type="submit">Valider</Btn>
      </form>}
      <p className="note">{s.done ? (s.success ? 'Bonne réponse !' : 'Plus d’essai.') : `Encore ${d.maxTries - d.tries} essai${d.maxTries - d.tries > 1 ? 's' : ''}`}</p>
    </>
  );
}

function Estime({ d, actif, s }: P<'estimate'>) {
  const [v, setV] = useState('');
  const n = Number(v.replace(/\D/g, ''));
  return (
    <>
      <p className="question">{d.question}</p>
      {d.given !== null ? <p className="gros-nombre">{d.unit ? coins(d.given) : d.given} <small>{d.unit}</small></p>
        : actif ? <form className="saisie colonne" onSubmit={(e) => { e.preventDefault(); if (v) envoyer({ game: 'estimate', value: n }); else toast('Donne un nombre.'); }}>
          <label className="champ-unite"><input className="champ" autoFocus inputMode="numeric" value={v && (d.unit ? coins(n) : v)} onChange={(e) => setV(e.target.value.replace(/\D/g, '').slice(0, 12))} placeholder="Ton estimation" aria-label="Ton estimation" autoComplete="off" enterKeyHint="done" />{d.unit && <span>{d.unit}</span>}</label>
          <Btn type="submit" className="grand" disabled={s.done}>C’est mon dernier mot</Btn></form>
          : <p className="note">Le candidat réfléchit…</p>}
    </>
  );
}

function Ordre({ d, actif }: P<'order'>) {
  const [o, setO] = useState<number[]>([]);
  const ordre = d.given ?? o;
  return (
    <>
      <p className="question">{d.question}</p>
      <div className="ordre">{d.items.map((x, i) => {
        const r = ordre.indexOf(i);
        return <button type="button" key={x} disabled={!actif || d.given !== null} className={r >= 0 ? 'range' : ''} onClick={() => { son.play('clic'); setO(r >= 0 ? o.filter((k) => k !== i) : [...o, i]); }}><b>{r >= 0 ? r + 1 : ''}</b><span>{x}</span></button>;
      })}</div>
      {actif && d.given === null && <Btn className="grand" disabled={o.length !== d.items.length} onClick={() => envoyer({ game: 'order', order: o })}>Valider l’ordre</Btn>}
    </>
  );
}

function Cibles({ s, d, actif }: P<'targets'>) {
  const now = useNow(60);
  const [touches, setT] = useState<ReadonlySet<number>>(new Set());
  const el = now - s.startsAt;
  const taper = (e: PointerEvent, id: number, bad: boolean) => {
    if (!actif || touches.has(id) || s.done) return;
    e.preventDefault();
    if (!envoyer({ game: 'targets', id })) return;
    setT((x) => new Set(x).add(id));
    son.play(bad ? 'boum' : 'etoile'); vibre(bad ? [40, 30, 60] : 12);
    gerbe(bad ? 'braise' : 'etoile', bad ? 16 : 6, e.clientX, e.clientY, 0.5);
  };
  return (
    <>
      <div className="arene">{d.list.filter((t) => el >= t.at && el < t.at + t.ttl && !touches.has(t.id) && !d.hits.includes(t.id)).map((t) => (
        <button type="button" key={t.id} className={`cible ${t.bad ? 'piege' : ''}`} aria-label={t.bad ? 'Bombe' : 'Étoile'} style={{ left: `${t.x * 100}%`, top: `${t.y * 100}%`, animationDuration: `${t.ttl}ms` }} onPointerDown={(e) => taper(e, t.id, t.bad)}><Icone id={t.bad ? 'bombe' : 'etoile'} /></button>
      ))}</div>
      <Jauge v={s.score} max={s.goal} />
    </>
  );
}

function Reflexe({ s, d, actif }: P<'reflex'>) {
  const now = useNow(16);
  const go = now >= d.goAt && now >= s.startsAt && !s.done;
  const vuA = useRef(0);
  const joue = useRef(-1);
  useEffect(() => { if (go) { requestAnimationFrame(() => { vuA.current = performance.now(); }); } else vuA.current = 0; }, [go, d.round]);
  const taper = (e: PointerEvent) => {
    e.preventDefault();
    if (!actif || s.done || joue.current === d.round || now < s.startsAt) return;
    if (net.get().status !== 'online') return;
    joue.current = d.round;
    if (go) { const ms = vuA.current ? performance.now() - vuA.current : 0; son.play('etoile'); vibre(15); envoyer({ game: 'reflex', round: d.round, ms }); }
    else { son.play('refus'); vibre([40, 40, 40]); envoyer({ game: 'reflex', round: d.round, ms: 0, early: true }); }
  };
  const moy = d.results.length ? Math.round(d.results.reduce((a, b) => a + b, 0) / d.results.length) : null;
  return (
    <>
      <button type="button" className={`signal ${s.done ? 'fini' : go ? 'go' : ''}`} onPointerDown={taper} disabled={!actif}>
        {s.done ? <><strong>{moy} ms</strong><span>de moyenne</span></> : go ? <strong>TAPE !</strong> : <><strong>Attends…</strong><span>Essai {Math.min(d.round + 1, d.rounds)} sur {d.rounds}</span></>}
      </button>
      <div className="essais-reflexe">{Array.from({ length: d.rounds }, (_, i) => <span key={i} className={d.results[i] === undefined ? '' : d.results[i]! >= 1000 ? 'faux' : d.results[i]! <= d.limit ? 'bon' : 'moyen'}>{d.results[i] === undefined ? '–' : d.results[i]! >= 1000 ? 'Raté' : `${d.results[i]}`}</span>)}</div>
      <p className="note">Objectif : {d.limit} ms de moyenne{moy !== null && !s.done ? `. Pour l’instant : ${moy} ms` : ''}</p>
    </>
  );
}

function Sequence({ s, d, actif }: P<'sequence'>) {
  const [allume, setA] = useState<number | null>(null);
  const [montre, setM] = useState(true);
  const pos = useRef(0);
  const debut = Math.max(0, s.startsAt - net.now());
  useEffect(() => {
    if (s.done) { setM(false); setA(null); return; }
    pos.current = d.input; setM(true); setA(null);
    const pas = Math.max(330, 560 - d.seq.length * 25), t: number[] = [];
    const t0 = debut + (d.show ? 750 : 350);
    d.seq.forEach((c, i) => {
      t.push(window.setTimeout(() => { setA(c); son.play(`c${c as 0 | 1 | 2 | 3}`); }, t0 + i * pas), window.setTimeout(() => setA(null), t0 + i * pas + pas * 0.62));
    });
    t.push(window.setTimeout(() => setM(false), t0 + d.seq.length * pas));
    return () => t.forEach(clearTimeout);
    // La séquence ne se rejoue que lorsque le serveur en envoie une nouvelle.
  }, [d.show, s.done]);
  const taper = (c: number) => {
    if (!actif || montre || s.done || pos.current >= d.seq.length) return;
    const p = pos.current;
    if (!envoyer({ game: 'sequence', show: d.show, pos: p, color: c })) return;
    const ok = d.seq[p] === c;
    pos.current = ok ? p + 1 : d.seq.length;
    son.play(ok ? `c${c as 0 | 1 | 2 | 3}` : 'refus'); vibre(ok ? 10 : [40, 40, 40]);
    setA(c); setTimeout(() => setA((x) => (x === c ? null : x)), 170);
  };
  return (
    <>
      <p className="etat-seq">{s.done ? (s.success ? 'Mémoire d’éléphant !' : 'C’est fini !') : montre ? 'Regarde bien…' : actif ? 'À toi !' : 'Séquence en cours…'}</p>
      <div className={`simon ${montre ? 'montre' : ''}`}>{[0, 1, 2, 3].map((c) => <button type="button" key={c} className={`s${c} ${allume === c ? 'on' : ''}`} aria-label={['Violet', 'Or', 'Orange', 'Crème'][c]} disabled={!actif} onPointerDown={(e) => { e.preventDefault(); taper(c); }} />)}<span className="simon-coeur"><b>{d.seq.length}</b><small>sur {s.goal}</small></span></div>
      <p className="note vies">{[...Array(2)].map((_, i) => <Icone key={i} id="coeur" className={i < d.lives ? '' : 'eteint'} />)}</p>
    </>
  );
}

function Calcul({ s, d, actif }: P<'calc'>) {
  const [v, setV] = useState('');
  const [n, setN] = useState(d.n);
  if (n !== d.n) { setN(d.n); setV(''); }
  useEffect(() => { if (d.lastOk !== null) son.play(d.lastOk ? 'etoile' : 'refus'); }, [d.n, d.lastOk]);
  const touche = (k: string) => {
    if (s.done) return;
    son.play('tape'); vibre(6);
    if (k === '⌫') setV(v.slice(0, -1));
    else if (k === 'OK') { if (v) envoyer({ game: 'calc', n: d.n, value: Number(v) }); }
    else if (v.length < 5) setV(v + k);
  };
  useEffect(() => {
    if (!actif) return;
    const f = (e: KeyboardEvent) => { if (/^\d$/.test(e.key)) touche(e.key); else if (e.key === 'Enter') { e.preventDefault(); touche('OK'); } else if (e.key === 'Backspace') touche('⌫'); };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  });
  return (
    <>
      <p className={`calcul ${d.lastOk === null ? '' : d.lastOk ? 'ok' : 'ko'}`} key={d.n}>{d.text} = <b>{v || '?'}</b></p>
      <Jauge v={s.score} max={s.goal} />
      {actif && <div className="pave">{['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', 'OK'].map((k) => <button type="button" key={k} className={k === 'OK' ? 'ok' : k === '⌫' ? 'eff' : ''} aria-label={k === '⌫' ? 'Effacer' : k} onPointerDown={(e) => { e.preventDefault(); touche(k); }}>{k}</button>)}</div>}
    </>
  );
}

function Taps({ s, d, actif }: P<'taps'>) {
  const [n, setN] = useState(d.count);
  const envoye = useRef(d.count), courant = useRef(d.count);
  const now = useNow(100);
  const ouvert = now >= s.startsAt && now < s.endsAt && !s.done;
  useEffect(() => {
    if (!actif) return;
    const t = setInterval(() => { if (courant.current > envoye.current && envoyer({ game: 'taps', count: courant.current })) envoye.current = courant.current; }, 110);
    return () => clearInterval(t);
  }, [actif]);
  const c = actif ? n : d.count;
  return (
    <>
      <button type="button" className="tape" disabled={!actif} style={{ '--k': Math.min(1, c / (s.goal || 90)) } as React.CSSProperties}
        onPointerDown={(e) => { e.preventDefault(); if (!ouvert || !actif) return; courant.current++; setN(courant.current); son.play('tape'); if (courant.current % 5 === 0) gerbe('etoile', 3, e.clientX, e.clientY, 0.6); }}>
        <strong key={c}>{c}</strong><span>{actif ? 'Tape partout, avec plusieurs doigts !' : 'Ça martèle !'}</span>
      </button>
      <Jauge v={c} max={s.goal} />
    </>
  );
}

function Paires({ s, d, actif }: P<'pairs'>) {
  const [caches, setCaches] = useState('');
  const cle = `${d.moves}:${d.open.join()}`;
  const rate = d.open.length === 2;
  useEffect(() => { if (!rate) return; son.play('passe'); const t = setTimeout(() => setCaches(cle), 750); return () => clearTimeout(t); }, [rate, cle]);
  useEffect(() => { if (d.found.length) son.play('etoile'); }, [d.found.length]);
  return (
    <>
      <div className={`paires n${d.cards.length}`}>{d.cards.map((v, i) => {
        const trouve = d.found.includes(i), face = v !== null && (trouve || !(rate && caches === cle));
        return <button type="button" key={i} disabled={!actif || trouve || s.done} className={`${face ? 'face' : ''} ${trouve ? 'trouve' : ''}`} aria-label={face ? SYMBOLES[v!] : 'Carte cachée'} onPointerDown={(e) => { e.preventDefault(); if (!actif || trouve || (face && d.open.includes(i))) return; son.play('carte'); envoyer({ game: 'pairs', i }); }}><span>{face ? <Icone id={SYMBOLES[v!]!} /> : <Icone id="couronne" className="dos" />}</span></button>;
      })}</div>
      <Jauge v={s.score} max={s.goal} />
    </>
  );
}

export function Jauge({ v, max }: { v: number; max: number }) {
  if (!max) return <div className="jauge-jeu pleine"><i style={{ width: '100%' }} /><span><b>{v}</b></span></div>;
  return <div className={`jauge-jeu ${v >= max ? 'pleine' : ''}`}><i style={{ width: `${Math.min(100, (v / max) * 100)}%` }} /><span><b>{v}</b> / {max}</span></div>;
}
