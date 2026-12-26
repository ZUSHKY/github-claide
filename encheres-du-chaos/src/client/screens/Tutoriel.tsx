import { useEffect, useRef, useState, type ReactNode } from 'react';
import { EVENT_IDS, EVENTS, POWER_IDS, POWERS, RULES, TEAMS } from '../../shared/config.ts';
import { AUDACE, exigence, lossOf, pointsAt } from '../../shared/audace.ts';
import type { Settings } from '../../shared/protocol.ts';
import { coins } from '../../shared/text.ts';
import { Icone, type IconeId } from '../art/Icone.tsx';
import { Marteau, Marto, Pepette } from '../art/Marto.tsx';
import { son } from '../sound.ts';
import { Blason } from '../ui/camps.tsx';
import { Echelle } from '../ui/Carte.tsx';
import { Btn, Point, Titre } from '../ui/commun.tsx';

interface Etape { id: string; titre: string; image: ReactNode; texte: ReactNode }

/** L'exemple à manipuler : on monte les crans, puis on regarde ce que coûte ou rapporte l'audace. */
function Exemple() {
  const [n, setN] = useState(0);
  const defi = { seconds: 45, body: { kind: 'oral' as const, instructions: '' } }, base = 200;
  const pts = pointsAt(base, n);
  return (
    <div className="exemple">
      <p>« Cite 10 pays d’Afrique »</p>
      <div className="exemple-audace">
        <Btn ton="violet" aria-label="Moins d’audace" disabled={n <= 0} onClick={() => setN(n - 1)}>−</Btn>
        <output key={n}><b>{exigence(defi, n).texte}</b><span><Point />+{coins(pts)}</span></output>
        <Btn ton="orange" aria-label="Plus d’audace" disabled={n >= AUDACE.max} onClick={() => { son.play('enchere'); setN(n + 1); }}>+</Btn>
      </div>
      <Echelle n={n} max={AUDACE.max} />
      <div className="exemple-issue"><span><Icone id="oui" />Réussi <b className="plus">+{coins(pts)}</b></span><span><Icone id="non" />Raté <b className="moins">−{coins(lossOf(pts))}</b></span></div>
    </div>
  );
}

/** Une planche d'icônes : on en touche une pour savoir ce qu'elle fait. */
function Planche({ items }: { items: { id: IconeId; nom: string; texte: string }[] }) {
  const [i, setI] = useState(0);
  const x = items[i]!;
  return (
    <div className="planche">
      <div className={`planche-icones n${items.length}`}>{items.map((k, j) => <button type="button" key={k.id} aria-label={k.nom} aria-pressed={i === j} onClick={() => { son.play('carte'); setI(j); }}><Icone id={k.id} /></button>)}</div>
      <p className="planche-texte" key={x.id}><b>{x.nom}</b>{x.texte}</p>
    </div>
  );
}

function etapes(s: Settings | null): Etape[] {
  const equipes = !s || s.mode === 'equipes';
  const l: (Etape | false)[] = [
    { id: 'enchere', titre: 'Qui ose ?', image: <div className="tuto-duo"><Marto pose="annonce" /><Marteau /></div>,
      texte: <>Un défi apparaît. « Je le fais en 40 secondes ! » « Moi en 35 ! » Le <b>plus audacieux</b> au bout de 20 secondes doit le relever.</> },
    { id: 'gains', titre: 'Plus dur, plus de points', image: <Exemple />,
      texte: <>Tu promets un <b>exploit</b>, pas tes étoiles. Mais tu ne peux pas risquer plus que ce que tu as.</> },
    { id: 'essais', titre: `${AUDACE.essais} mises par manche`, image: <div className="tuto-icones trois"><Icone id="eclair" /><Icone id="eclair" /><Icone id="eclair" /></div>,
      texte: <>Chaque joueur a <b>3 mises</b>, de 1, 2 ou 3 crans chacune. Elles <b>reviennent à chaque manche</b> : tout le monde peut toujours jouer.</> },
    { id: 'defi', titre: 'Réussis ton défi', image: <div className="tuto-icones"><Icone id="culture" /><Icone id="dessin" /><Icone id="humour" /><Icone id="rapidite" /></div>,
      texte: <>Le jeu juge les quiz et les mini-jeux. Pour l’impro et le reste, <b>vous votez en secret</b>. Soyez honnêtes !</> },
    (!s || s.powers) && { id: 'cartes', titre: 'Joue tes cartes', image: <Planche items={POWER_IDS.map((id) => ({ id, nom: POWERS[id].label, texte: POWERS[id].text }))} />,
      texte: <>Tu commences avec {RULES.startingPowers} cartes, en bas de l’écran. Elles <b>s’allument en doré</b> quand tu peux les jouer.</> },
    (!s || s.events) && { id: 'evenements', titre: 'Attends-toi à tout', image: <Planche items={EVENT_IDS.map((id) => ({ id, nom: EVENTS[id].label, texte: EVENTS[id].text }))} />,
      texte: <>Toutes les 3 ou 4 manches, un <b>événement</b> bouscule la partie.</> },
    equipes && { id: 'equipes', titre: s ? 'Vous jouez en équipes' : 'En équipes, si vous voulez', image: <div className="tuto-icones">{TEAMS.slice(0, s?.teams ?? 4).map((t, i) => <Blason key={t.label} team={i} />)}</div>,
      texte: <>Chaque équipe partage <b>un seul score</b>. Parlez-vous avant de vous lancer ! Au dessin, on fait deviner les siens.</> },
    (!s || s.missions) && { id: 'mission', titre: 'Garde ton secret', image: <div className="tuto-icones seule"><Icone id="mission" /></div>,
      texte: <>Tu vas recevoir une <b>mission secrète</b>. Elle rapporte des points à la fin. Pour la relire, touche l’enveloppe en haut.</> },
    { id: 'fin', titre: 'Le plus de points gagne !', image: <div className="tuto-duo"><Pepette /><Icone id="couronne" /></div>,
      texte: <>{equipes && s ? 'Chaque équipe' : 'Tout le monde'} part avec <b>{RULES.startPoints} points</b>. Bluffe, pousse les autres à la folie, et assume tes défis !</> },
  ];
  return l.filter((x) => x !== false);
}

/** Les règles, une idée par carte. `onFini` : la personne est allée au bout. `onClose` absent : on ne peut pas sauter. */
export function Tutoriel({ settings, bouton, onFini, onClose }: { settings: Settings | null; bouton: string; onFini: () => void; onClose?: () => void }) {
  const l = etapes(settings);
  const [i, setI] = useState(0);
  const n = Math.min(i, l.length - 1), e = l[n]!, fin = n === l.length - 1;
  const ref = useRef<HTMLDialogElement>(null), x0 = useRef<number | null>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  const suite = () => { if (fin) onFini(); else setI(n + 1); };
  const retour = () => setI(Math.max(0, n - 1));
  return (
    <dialog ref={ref} className="tuto" aria-label="Les règles du jeu" onCancel={(ev) => { ev.preventDefault(); onClose?.(); }}
      onPointerDown={(ev) => { x0.current = ev.clientX; }}
      onPointerUp={(ev) => { const d = x0.current === null ? 0 : ev.clientX - x0.current; x0.current = null; if (d < -60 && !fin) { son.play('carte'); suite(); } else if (d > 60) retour(); }}>
      <div className="tuto-in">
        <header>
          <div className="tuto-points" role="img" aria-label={`Étape ${n + 1} sur ${l.length}`}>{l.map((x, k) => <i key={x.id} className={k < n ? 'fait' : k === n ? 'ici' : ''} />)}</div>
          {onClose && <Btn ton="orange" icone="non" className="petit" aria-label="Fermer" onClick={onClose} />}
        </header>
        <section key={e.id}>
          <Titre as="h2">{e.titre}</Titre>
          <div className="tuto-image">{e.image}</div>
          <p className="tuto-texte">{e.texte}</p>
        </section>
        <footer>{n > 0 && <Btn ton="nuit" onClick={retour}>Retour</Btn>}<Btn className="grand" onClick={suite}>{fin ? bouton : 'Suivant'}</Btn></footer>
      </div>
    </dialog>
  );
}
