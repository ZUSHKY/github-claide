/** La partie vue d'un téléphone : barre du haut, menu, pause, et l'écran de la phase en cours. */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { FUITE, MANCHES } from '../../shared/config.ts';
import type { Vue } from '../../shared/protocol.ts';
import { Icone } from '../art/Icones.tsx';
import { imageMascotte, Mascotte } from '../art/Mascotte.tsx';
import { net, useNet } from '../net.ts';
import { son, vibrer } from '../son.ts';
import { Bouton, BoutonSon, Confirme, Dialogue, Interrupteur, Nom, Photo } from '../ui/commun.tsx';
import { Regles } from '../ui/Regles.tsx';
import { Ceremonie } from './Ceremonie.tsx';
import { Invitation, Salon } from './Salon.tsx';
import { Choix, Decompte, Lecture, Manche, Passee, Surprise, Verdict } from './Tour.tsx';
import { Vote } from './Vote.tsx';

export const nomManche = (v: Vue) => (v.manche === null ? FUITE.nom : MANCHES[v.manche]!.nom);
/** Pendant le choix, la carte à venir compte déjà : on affiche le numéro de la question en cours. */
export const avancee = (v: Vue) => { const p = v.progression.fuite ?? v.progression; return `${Math.min(p.total, p.fait + (v.phase === 'choix' || v.phase === 'manche' ? 1 : 0))}/${p.total}`; };

export function Jeu({ v }: { v: Vue }) {
  const { statut } = useNet(), [menu, setMenu] = useState(false);
  const phase = v.phase, moi = v.moi!, cle = `${v.tour?.id ?? ''}${phase}`;
  useAmbiance(v);
  // Chaque nouvel écran commence en haut.
  const groupe = phase === 'defense' || phase === 'revelation' ? `${v.tour?.id}p` : cle;
  useEffect(() => { scrollTo(0, 0); }, [groupe]);
  // Les autres poses de la mascotte se chargent dès le salon : aucune ne doit apparaître en retard pendant la partie.
  useEffect(() => { for (const p of ['dossier', 'lecture', 'sueur', 'marteau'] as const) new Image().src = imageMascotte(p); }, []);
  const jeu = phase !== 'salon' && phase !== 'ceremonie';
  return (
    <main className={`ecran jeu phase-${phase}`} data-phase={phase} data-tour={v.tour?.id}>
      <header className="barre">
        <button type="button" className="rond" id="menu" aria-label="Menu" onClick={() => setMenu(true)}><Icone n="menu" /></button>
        {jeu ? <div className="avancee" data-long={nomManche(v).length > 17}><b>{nomManche(v)}</b><span>{avancee(v)}</span></div> : <div className="avancee"><b>{phase === 'salon' ? 'Salle d’attente' : 'Verdict final'}</b></div>}
        <BoutonSon />
      </header>
      {statut === 'perdu' && <p className="bandeau" role="status">Connexion perdue, on te reconnecte…</p>}
      {phase === 'salon' ? <Salon v={v} /> : phase === 'manche' ? <Manche v={v} /> : phase === 'choix' ? <Choix key={cle} v={v} /> : phase === 'lecture' ? <Lecture key={cle} v={v} />
        : phase === 'surprise' ? <Surprise v={v} /> : phase === 'vote' ? <Vote key={cle} v={v} /> : phase === 'decompte' ? <Decompte v={v} /> : phase === 'passee' ? <Passee v={v} />
        : phase === 'ceremonie' ? <Ceremonie v={v} /> : <Verdict key={groupe} v={v} />}
      {v.pause && <div className="voile" role="dialog" aria-label="Partie en pause"><Mascotte pose="lecture" /><h2 className="titre">Suspension d’audience</h2><p>{v.pause === 'hote' ? 'La partie est en pause. Allez vous resservir.' : 'On attend que quelqu’un revienne.'}</p>{moi.hote && <Bouton icone="lire" id="reprendre" onClick={() => net.envoyer({ t: 'pause', oui: false })}>Reprendre</Bouton>}</div>}
      {menu && <Menu v={v} fermer={() => setMenu(false)} />}
    </main>
  );
}

/** Sons et vibrations liés aux changements de phase. */
export function useAmbiance(v: Vue) {
  const avant = useRef(''), cle = `${v.tour?.id ?? ''}${v.phase}`;
  useEffect(() => {
    const premier = avant.current === ''; avant.current = cle;
    if (premier) return;
    const moi = v.moi;
    if (v.phase === 'choix') { son.joue('distribution'); if (moi?.lecteur) { vibrer([120, 80, 120]); setTimeout(() => son.joue('aToi'), 450); } }
    if (v.phase === 'manche') son.joue('distribution');
    if (v.phase === 'lecture' && moi?.lecteur) son.joue('retourne');
    if (v.phase === 'surprise') { son.joue('surprise'); vibrer(80); }
    if (v.phase === 'vote') { son.joue('carte'); vibrer(60); }
    if (v.phase === 'passee') son.joue('tampon');
    if (v.phase === 'ceremonie') son.joue('marteau');
  }, [cle]);
}

/** Musique de fond, réglée pour cet appareil seulement. */
function ReglageMusique() {
  const oui = useSyncExternalStore(son.abonner, son.musique), coupe = useSyncExternalStore(son.abonner, son.muet);
  return <Interrupteur oui={oui && !coupe} change={(o) => { if (o && coupe) son.basculer(); son.reglerMusique(o); }}>Musique de fond<small>Sur cet appareil seulement</small></Interrupteur>;
}

function Menu({ v, fermer }: { v: Vue; fermer: () => void }) {
  const moi = v.moi!, jeu = v.phase !== 'salon' && v.phase !== 'ceremonie';
  const [ecran, setEcran] = useState<'menu' | 'regles' | 'qr'>('menu');
  if (ecran === 'regles') return <Regles fermer={fermer} />;
  if (ecran === 'qr') return <Invitation v={v} fermer={fermer} />;
  const lecteur = v.joueurs.find((j) => j.id === v.lecteurId);
  return (
    <Dialogue titre={`Salon ${v.code}`} fermer={fermer}>
      <ul className="gens-menu">{v.joueurs.map((j) => (
        <li key={j.id} className={j.connecte ? '' : 'absent'}><Photo j={j} /><Nom>{j.nom}</Nom><small>{[j.id === v.hoteId && 'hôte', j.id === moi.id && 'toi', !j.connecte && 'absent'].filter(Boolean).join(', ')}</small>
          {moi.hote && j.id !== moi.id && <Confirme question={`Retirer ${j.nom} ?`} onOui={() => net.envoyer({ t: 'exclure', id: j.id })}>Retirer</Confirme>}</li>
      ))}</ul>
      <ReglageMusique />
      <div className="pile">
        {moi.hote && jeu && <Bouton genre="or" icone="pause" id="pause" onClick={() => { net.envoyer({ t: 'pause', oui: true }); fermer(); }}>Mettre en pause</Bouton>}
        {moi.hote && (v.phase === 'choix' || v.phase === 'lecture') && lecteur && <Bouton genre="creme" icone="relance" onClick={() => { net.envoyer({ t: 'relever', tour: v.tour!.id }); fermer(); }}>{`Remplacer ${lecteur.nom} à la lecture`}</Bouton>}
        {jeu && v.reglages.balance && moi.consent && <Bouton genre="creme" onClick={() => net.envoyer({ t: 'consent', oui: false })}>Refuser les votes publics</Bouton>}
        <Bouton genre="creme" icone="lire" onClick={() => setEcran('regles')}>Revoir les règles</Bouton>
        <Bouton genre="creme" icone="tv" onClick={() => setEcran('qr')}>{v.phase === 'salon' ? 'Inviter, ou afficher sur une TV' : 'Afficher sur une TV'}</Bouton>
        {moi.hote && v.progression.fuite && <Confirme question="Passer les fuites de dossier restantes ?" genre="creme" onOui={() => { net.envoyer({ t: 'abreger' }); fermer(); }}>Passer à la dernière manche</Confirme>}
        {moi.hote && jeu && <Confirme question="Arrêter ici et passer au podium général ?" onOui={() => { net.envoyer({ t: 'terminer' }); fermer(); }}>Terminer la partie maintenant</Confirme>}
        <Confirme question="Quitter pour de bon ? Tu perdras ta place." onOui={() => { net.envoyer({ t: 'quitter' }); fermer(); }}>Quitter la partie</Confirme>
      </div>
    </Dialogue>
  );
}
