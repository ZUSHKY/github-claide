/** Le bulletin secret : on choisit un portrait, on peut changer d'avis, puis on verrouille. */
import { useState } from 'react';
import type { Vue } from '../../shared/protocol.ts';
import { Icone, Tampon } from '../art/Icones.tsx';
import { Mascotte } from '../art/Mascotte.tsx';
import { net } from '../net.ts';
import { son } from '../son.ts';
import { Bouton, Chrono, Nom, Photo, Question } from '../ui/commun.tsx';
import { Joker } from './Tour.tsx';

export const Progres = ({ v }: { v: Vue }) => { const x = v.tour!.votes!; return <div className="progres" aria-live="polite"><p id="progres"><b>{x.faits}/{x.attendus}</b> ont répondu</p><i><u style={{ transform: `scaleX(${x.attendus ? x.faits / x.attendus : 0})` }} /></i></div>; };

export function Vote({ v }: { v: Vue }) {
  const t = v.tour!, moi = v.moi!, [pour, setPour] = useState<string | null>(null), [etape, setEtape] = useState<'nom' | 'prediction'>('nom'), [blanc, setBlanc] = useState(false);
  const [gagnant, setGagnant] = useState<string | null>(null), [voix, setVoix] = useState(1), [envoye, setEnvoye] = useState(false);
  const predit = (t.surprise === 'sniper' && moi.lecteur) || t.surprise === 'miroir';
  const envoyer = (qui: string | null) => {
    if (envoye) return;
    if (net.envoyer({ t: 'voter', tour: t.id, pour: qui, ...(predit ? { prediction: t.surprise === 'sniper' ? gagnant : voix } : {}) })) { son.joue('tampon'); setEnvoye(true); setTimeout(() => setEnvoye(false), 2500); }
  };
  const valider = (qui: string | null) => { if (predit && etape === 'nom') { setBlanc(qui === null); setEtape('prediction'); scrollTo(0, 0); } else envoyer(qui); };
  if (moi.vote) return (
    <><div className="corps centre a-vote"><Question q={t.question!} /><div className="enveloppe"><Mascotte pose="sueur" /><Tampon>SCELLÉ</Tampon></div><h2 className="titre">{t.surprise === 'balance' ? 'Ton vote est enregistré. Il sera public.' : 'Ton vote est enregistré'}</h2><Progres v={v} /></div>
      <div className="pied"><Chrono echeance={v.echeance} duree={v.duree} bruit /><Joker v={v} /></div></>
  );
  const choisi = v.joueurs.find((j) => j.id === pour), grille = (sel: string | null, set: (id: string) => void) => (
    <div className="portraits" data-n={v.joueurs.length > 6 ? 'beaucoup' : 'peu'} role="radiogroup" aria-label="Choisis une personne">{v.joueurs.map((j) => (
      <button key={j.id} type="button" role="radio" aria-checked={sel === j.id} className="portrait-vote" onClick={() => { son.joue('carte'); set(j.id); }}><Photo j={j} couche={sel === j.id ? <span className="coche"><Icone n="coche" /></span> : null} /><Nom>{j.nom}</Nom>{j.id === moi.id && <small>toi</small>}</button>
    ))}</div>
  );
  return (
    <>
      <div className="corps vote">
        <Question q={t.question!} />
        {t.surprise === 'balance' && <p className="public"><Icone n="balance" /><b>Vote public</b> Tout le monde verra ton choix.</p>}
        {etape === 'nom' ? grille(pour, setPour) : t.surprise === 'sniper'
          ? <><p className="consigne"><Icone n="sniper" /> Et selon toi, qui va finir premier ?</p>{grille(gagnant, setGagnant)}</>
          : <div className="miroir"><p className="consigne"><Icone n="miroir" /> Combien de voix vas-tu recevoir ?</p><div className="compteur"><button type="button" aria-label="Moins" disabled={voix <= 0} onClick={() => { son.joue('clic'); setVoix(voix - 1); }}>−</button><b aria-live="polite">{voix}</b><button type="button" aria-label="Plus" disabled={voix >= v.joueurs.length} onClick={() => { son.joue('clic'); setVoix(voix + 1); }}>+</button></div></div>}
      </div>
      <div className="pied">
        <div className="bas-vote"><Progres v={v} /><Joker v={v} /></div><Chrono echeance={v.echeance} duree={v.duree} bruit />
        {etape === 'nom'
          ? <div className="duo"><Bouton genre="creme" id="abstention" disabled={envoye} onClick={() => valider(null)}>Je m’abstiens</Bouton><Bouton id="valider-vote" disabled={!pour || !choisi || envoye} onClick={() => valider(pour)}>{predit ? 'Suivant' : 'Valider mon vote'}</Bouton></div>
          : <div className="duo"><Bouton genre="creme" onClick={() => setEtape('nom')}>Retour</Bouton><Bouton id="valider-vote" disabled={(t.surprise === 'sniper' && !gagnant) || envoye} onClick={() => envoyer(blanc ? null : pour)}>Valider mon vote</Bouton></div>}
        
      </div>
    </>
  );
}
