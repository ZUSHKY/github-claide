/** L'écran signature : trois marches, le deuxième à gauche, le premier au centre, le troisième à droite. Dévoilé 3, 2, 1. */
import { useEffect, useRef } from 'react';
import type { Place } from '../../shared/classement.ts';
import type { JoueurVue } from '../../shared/protocol.ts';
import { nVoix } from '../../shared/texte.ts';
import { Couronne, Tampon } from '../art/Icones.tsx';
import { son, vibrer } from '../son.ts';
import { Confettis, Nom, Photo } from './commun.tsx';

const RANG = ['', '1er', '2e', '3e'];
/** `vues` : combien de places sont déjà dévoilées, en partant de la dernière. */
export function Podium({ marches, vues, joueurs, tampon = 'COUPABLE' }: { marches: Place[]; vues: number; joueurs: JoueurVue[]; tampon?: string }) {
  const parId = new Map(joueurs.map((j) => [j.id, j]));
  const n = marches.length, complet = vues >= n;
  const avant = useRef(vues);
  useEffect(() => {
    if (vues > avant.current) {
      if (vues >= n) { son.joue('marche'); setTimeout(() => { son.joue('triomphe'); }, 350); setTimeout(() => { son.joue('tampon'); vibrer(60); }, 900); }
      else son.joue('marche');
    }
    avant.current = vues;
  }, [vues, n]);
  // Beaucoup d'ex æquo : une grille lisible plutôt que des marches surpeuplées.
  const grille = marches[0]!.ids.length > 2 || marches.some((m) => m.ids.length > 3) || marches.reduce((t, m) => t + m.ids.length, 0) > 6;
  const visible = (i: number) => vues >= n - i;
  const gens = (m: Place, premier: boolean) => m.ids.map((id) => parId.get(id)).filter((j) => !!j).map((j) => (
    <div className="laureat" key={j.id}>{premier && <Couronne />}<Photo j={j} couche={premier && tampon ? <Tampon className="coupable">{tampon}</Tampon> : null} /><Nom>{j.nom}</Nom></div>
  ));
  return (
    <section className={`podium ${grille ? 'grille' : ''} ${complet ? 'complet' : ''}`} aria-label="Podium">
      <svg className="faisceaux" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path className="lat" d="M4 0L22 100H-14Z" /><path className="lat" d="M96 0L114 100H78Z" /><path className="centre" d="M44 0h12l24 100H20Z" /></svg>
      {complet && <Confettis />}
      <div className="scene">
        {marches.map((m, i) => (
          <div key={m.rang} className={`marche rang${m.rang} ${visible(i) ? 'la' : ''}`} data-n={m.ids.length} data-rang={m.rang} aria-hidden={!visible(i)}>
            <div className="gens" data-n={Math.min(m.ids.length, 9)}>{visible(i) && gens(m, m.rang === 1)}</div>
            <div className="bloc"><b>{RANG[m.rang]}</b><span>{nVoix(m.voix)}</span></div>
          </div>
        ))}
      </div>
    </section>
  );
}
