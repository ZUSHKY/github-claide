import { useState } from 'react';
import { REGLE_GORGEE } from '../../shared/config.ts';
import { Mascotte, type Pose } from '../art/Mascotte.tsx';
import { Bouton, Dialogue } from './commun.tsx';
const PAGES: { pose: Pose; titre: string; texte: string }[] = [
  { pose: 'lecture', titre: 'Un lecteur, une question', texte: 'À tour de rôle, quelqu’un choisit une carte et lit la question à voix haute. Les téléphones des autres ne montrent rien avant le vote.' },
  { pose: 'sueur', titre: 'Un vote secret', texte: 'Chacun désigne un nom en silence, le sien compris. Personne ne saura jamais qui a voté pour qui. Un joker par personne permet de passer une question, sans dire qui l’a joué.' },
  { pose: 'marteau', titre: 'Un podium, une gorgée', texte: `${REGLE_GORGEE} Ensuite, 20 secondes pour se défendre.` },
];
export function Regles({ fermer }: { fermer: () => void }) {
  const [i, set] = useState(0), p = PAGES[i]!, fin = i === PAGES.length - 1;
  return (
    <Dialogue titre="Comment jouer ?" fermer={fermer}>
      <div className="regle" key={i}><Mascotte pose={p.pose} /><h3>{p.titre}</h3><p>{p.texte}</p></div>
      <div className="points" aria-label={`Écran ${i + 1} sur 3`}>{PAGES.map((_, k) => <i key={k} className={k === i ? 'oui' : ''} />)}</div>
      <Bouton onClick={() => (fin ? fermer() : set(i + 1))}>{fin ? 'Compris, on y va' : 'Suivant'}</Bouton>
      <p className="credit">Musique : « Sergio’s Magic Dustbin », <a href="https://incompetech.com" target="_blank" rel="noreferrer">Kevin MacLeod</a>, <a href="https://creativecommons.org/licenses/by/4.0/deed.fr" target="_blank" rel="noreferrer">CC BY 4.0</a>, adaptée en boucle.</p>
    </Dialogue>
  );
}
