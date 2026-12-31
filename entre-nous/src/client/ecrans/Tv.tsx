/** Écran commun facultatif, pensé pour une télé 16:9. Il ne vote pas et ne reçoit aucun secret. */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { REGLE_GORGEE, REGLES } from '../../shared/config.ts';
import type { Vue } from '../../shared/protocol.ts';
import { pluriel } from '../../shared/texte.ts';
import { net, useNet } from '../net.ts';
import { son } from '../son.ts';
import { Mascotte } from '../art/Mascotte.tsx';
import { BoutonSon, Chrono, Nom, Photo, Qr, Question } from '../ui/commun.tsx';
import { Icone } from '../art/Icones.tsx';
import { Logo } from './Accueil.tsx';
import { Ceremonie } from './Ceremonie.tsx';
import { Attente, EcranFin } from './Entree.tsx';
import { avancee, nomManche, useAmbiance } from './Jeu.tsx';
import { Decompte, Manche, Passee, Patience, Surprise, Verdict, joueur } from './Tour.tsx';
import { Progres } from './Vote.tsx';

export function Tv({ code }: { code: string }) {
  const { vue, fin, statut } = useNet();
  useEffect(() => { net.ouvrir(code, 'tv', ''); return () => net.fermer(); }, [code]);
  if (fin) return <EcranFin raison={fin} code={code} />;
  if (!vue) return <Attente texte={statut === 'perdu' ? 'Connexion perdue, on te reconnecte…' : 'On allume l’écran…'} />;
  return <Scene v={vue} />;
}
function Scene({ v }: { v: Vue }) {
  useAmbiance(v);
  // La télé prévient quand elle joue vraiment la musique : le téléphone de l'hôte se tait alors.
  const joue = useSyncExternalStore(son.abonner, son.joueMusique), pret = useSyncExternalStore(son.abonner, son.debloque), muet = useSyncExternalStore(son.abonner, son.muet);
  useEffect(() => { if (!!joue !== !!v.musiqueTv) net.envoyer({ t: 'musique', oui: !!joue }); }, [joue, v.musiqueTv]);
  const { base, statut } = useNet(), l = joueur(v, v.lecteurId), nom = l?.nom ?? '', jeu = v.phase !== 'salon' && v.phase !== 'ceremonie', [plein, setPlein] = useState(false);
  const groupe = v.phase === 'defense' ? 'revelation' : v.phase;
  return (
    <main className={`ecran ecran-tv phase-${v.phase}`} data-phase={v.phase}>
      {jeu && <header className="barre"><div className="avancee"><b>{nomManche(v)}</b><span>{avancee(v)}</span></div>{l && <div className="qui-lit"><Photo j={l} /><span>{nom} {v.phase === 'choix' || v.phase === 'lecture' ? 'a la main' : 'a lu la question'}</span></div>}<span className="numero">Salon {v.code}</span></header>}
      {statut === 'perdu' && <p className="bandeau" role="status">Connexion perdue, on te reconnecte…</p>}
      {v.phase === 'salon' && <div className="corps tv-salon">
        <section><Logo /></section>
        <section className="tv-qr"><h2 className="titre">Scanne pour entrer</h2><Qr texte={`${base}/j/${v.code}`} /><p className="grand-code">{v.code}</p><p className="adresse">{base.replace(/^https?:\/\//, '')}</p></section>
        <section className="tv-gens"><h2 className="titre">{pluriel(v.joueurs.length, 'suspect')} <small>/ {REGLES.joueursMax}</small></h2><ul>{v.joueurs.map((j) => <li key={j.id} className={j.connecte ? '' : 'absent'}><Photo j={j} /><Nom>{j.nom}</Nom></li>)}</ul></section>
        <p className="tv-regle"><Icone n="verre" />{REGLE_GORGEE}</p></div>}
      {v.phase === 'manche' && <Manche v={v} />}
      {v.phase === 'choix' && <Patience v={v} titre={`${nom} prépare un mauvais coup…`} texte="Une carte est en train d’être choisie. Avec beaucoup trop de sourires." />}
      {v.phase === 'lecture' && <Patience v={v} titre={`${nom} lit un dossier`} texte="Écoutez bien. Le vote s’ouvre juste après." />}
      {v.phase === 'surprise' && <Surprise v={v} />}
      {v.phase === 'vote' && <div className="corps tv-vote"><Question q={v.tour!.question!} /><aside><Mascotte pose="sueur" /><Progres v={v} /><Chrono echeance={v.echeance} duree={v.duree} />{v.tour!.surprise === 'balance' && <p className="public"><Icone n="balance" /><b>Vote public</b></p>}</aside></div>}
      {v.phase === 'decompte' && <Decompte v={v} />}
      {v.phase === 'passee' && <Passee v={v} />}
      {groupe === 'revelation' && <Verdict key={v.tour!.id} v={v} />}
      {v.phase === 'ceremonie' && <Ceremonie v={v} />}
      {v.pause && <div className="voile"><Mascotte pose="lecture" /><h2 className="titre geant">Suspension d’audience</h2></div>}
      {!pret && !muet && <button type="button" className="touche-son"><Icone n="son" />Clique ici pour le son</button>}
      <div className="outils-tv">{document.fullscreenEnabled && !plein && <button type="button" className="rond" aria-label="Plein écran" onClick={() => void document.documentElement.requestFullscreen().then(() => setPlein(true)).catch(() => {})}><Icone n="tv" /></button>}<BoutonSon /></div>
    </main>
  );
}
