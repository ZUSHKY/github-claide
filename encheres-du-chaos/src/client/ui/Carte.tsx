import { CATEGORIES, DIFFICULTY, POWERS, type PowerId } from '../../shared/config.ts';
import type { ChallengeView } from '../../shared/protocol.ts';
import { coins } from '../../shared/text.ts';
import { Icone } from '../art/Icone.tsx';
import { Piece } from '../art/Marto.tsx';

export const Flammes = ({ n }: { n: number | null }) => (
  <span className="flammes" aria-label={n ? DIFFICULTY[n as 1].label : 'Difficulté inconnue'}>{[1, 2, 3].map((i) => <Icone key={i} id="feu" className={n && i <= n ? '' : 'eteint'} />)}</span>
);
const duree = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60}` : ''}` : `${s} s`);

/** La carte de défi. `mini` : version couchée affichée pendant les enchères. */
export function CarteDefi({ c, mini = false, corps }: { c: ChallengeView; mini?: boolean; corps?: string }) {
  const cat = CATEGORIES[c.category];
  return (
    <article className={`carte-defi ton-${cat.color} ${mini ? 'mini' : ''} ${c.hidden ? 'cachee' : ''}`} key={c.id}>
      <div className="carte-face">
        <div className="carte-tete"><span className="carte-cat">{cat.label}</span>{c.author && <span className="carte-auteur">par {c.author}</span>}{c.spied && <span className="carte-auteur">vu par toi seul</span>}</div>
        <div className="carte-image"><span className="rayons" /><Icone id={c.category} /></div>
        <div className="carte-texte">
          <h3>{c.title}</h3>
          <p>{corps ?? (c.spied && c.instructions ? c.instructions : c.brief)}</p>
          <div className="carte-infos">
            <span className="gain"><Piece /><b>{coins(c.reward)}</b>{c.reward !== c.baseReward && <s>{coins(c.baseReward)}</s>}</span>
            <span><Flammes n={c.difficulty} /></span>
            <span className="info-txt">{c.seconds ? duree(c.seconds) : '? s'}</span>
            <span className="info-txt">{c.validation === null ? 'Jugement : ?' : c.validation === 'vote' ? 'Vote du public' : 'Jugé par le jeu'}</span>
          </div>
        </div>
      </div>
    </article>
  );
}

export function CartePouvoir({ id, petit = false }: { id: PowerId; petit?: boolean }) {
  return (
    <span className={`carte-pouvoir p-${id} ${petit ? 'petit' : ''}`}>
      <span className="rayons" /><Icone id={id} /><b>{POWERS[id].label}</b>{!petit && <small>{POWERS[id].text}</small>}
    </span>
  );
}
