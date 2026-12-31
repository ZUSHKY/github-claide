import { useEffect } from 'react';
import { usePath } from './route.ts';
import { verifierVersion } from './maj.ts';
import { son } from './son.ts';
import { net, useNet } from './net.ts';
import { Accueil, SaisieCode } from './ecrans/Accueil.tsx';
import { Creer, Rejoindre } from './ecrans/Entree.tsx';
import { Tv } from './ecrans/Tv.tsx';
import { Annonces } from './ui/commun.tsx';

export function App() {
  const chemin = usePath(), { vue, statut } = useNet();
  const tv = chemin.match(/^\/tv\/(\d{4})\/?$/), salon = chemin.match(/^\/j\/(\d{4})\/?$/);
  const calme = !vue || vue.phase === 'salon';
  // Mise à jour silencieuse, jamais en pleine partie.
  useEffect(() => { if (!calme) return; void verifierVersion(); const i = setInterval(() => void verifierVersion(), 60_000); return () => clearInterval(i); }, [calme]);
  useEffect(() => { document.documentElement.classList.toggle('tv', !!tv); }, [!!tv]);
  // Quitter l'écran du salon (retour arrière) coupe la connexion ; la place reste gardée, l'accueil propose de la reprendre.
  useEffect(() => { if (!tv && !salon) net.fermer(); }, [!!tv, !!salon]);
  // La musique sort d'un seul appareil : la télé, sinon le téléphone de l'hôte. À l'accueil, celui qui ouvre le jeu l'entend aussi.
  const accueil = !tv && !salon && chemin !== '/j', musique = !!tv || accueil || (!!vue?.moi?.hote && !vue.musiqueTv);
  // Pendant une coupure de réseau, on ne change rien.
  const incertain = !!salon && !vue && statut !== 'repos';
  useEffect(() => { if (!incertain) son.musiqueParDefaut(musique); }, [musique, incertain]);
  // L'écran reste allumé pendant la partie.
  const eveil = statut !== 'repos';
  useEffect(() => {
    if (!eveil || !('wakeLock' in navigator)) return;
    let v: WakeLockSentinel | null = null, fini = false;
    const prendre = () => { if (document.visibilityState === 'visible') navigator.wakeLock.request('screen').then((x) => { if (fini) void x.release(); else v = x; }).catch(() => { /* batterie faible */ }); };
    prendre(); document.addEventListener('visibilitychange', prendre);
    return () => { fini = true; document.removeEventListener('visibilitychange', prendre); void v?.release(); };
  }, [eveil]);
  return (
    <>
      {tv ? <Tv key={tv[1]} code={tv[1]!} /> : salon ? <Rejoindre key={salon[1]} code={salon[1]!} /> : chemin === '/creer' ? <Creer /> : chemin === '/j' ? <SaisieCode /> : <Accueil />}
      <Annonces />
    </>
  );
}
