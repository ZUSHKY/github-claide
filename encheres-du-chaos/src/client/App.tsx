import { useEffect, useState, useSyncExternalStore } from 'react';
import type { AvatarId } from '../shared/config.ts';
import { isCode, normalizeCode } from '../shared/text.ts';
import type { Role } from '../shared/protocol.ts';
import { Marto } from './art/Marto.tsx';
import { net, useNet } from './net.ts';
import { aller, usePath } from './route.ts';
import { Accueil, Entree, Logo } from './screens/Accueil.tsx';
import { Partie } from './screens/Partie.tsx';
import { Qr, Salon } from './screens/Salon.tsx';
import { Avatar } from './art/Avatar.tsx';
import { appel } from './appel.ts';
import { verifierVersion } from './maj.ts';
import { Blason } from './ui/camps.tsx';
import { newToken, place } from './store.ts';
import { son } from './sound.ts';
import { Btn, Titre, toast, Toasts } from './ui/commun.tsx';

export function App() {
  const path = usePath();
  const m = path.match(/^\/(s|tv)\/([^/]+)\/?$/i);
  const code = m ? normalizeCode(m[2]!) : '';
  const ecran = m?.[1]?.toLowerCase() === 'tv';
  useEffect(() => { net.onError.add(refus); return () => { net.onError.delete(refus); }; }, []);
  useEffect(() => { document.documentElement.classList.toggle('mode-tv', ecran); }, [ecran]);
  useEffect(() => { if (!m) { net.close(); son.track('salon'); } }, [m === null]);
  const { room } = useNet();
  const calme = !room || room.phase === 'lobby';
  useEffect(() => {
    if (!calme) return;
    const f = () => void verifierVersion();
    f();
    const t = setInterval(f, 45_000);
    document.addEventListener('visibilitychange', f);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', f); };
  }, [calme]);
  return (
    <>
      <div className="fond" aria-hidden="true"><i /><u /></div>
      {!m ? <Accueil /> : isCode(code) ? <Salle key={`${m[1]}${code}`} code={code} ecran={ecran} /> : <Impasse titre="Code invalide" texte="Vérifie le lien ou le code de la salle." />}
      <Toasts />
    </>
  );
}
function refus(msg: string) { son.play('refus'); toast(msg); }

function Salle({ code, ecran }: { code: string; ecran: boolean }) {
  const { status, room, bye } = useNet();
  const [etat, setEtat] = useState<'cherche' | 'entree' | 'dedans' | 'introuvable' | 'hors-ligne'>('cherche');
  const [enCours, setEnCours] = useState(false);
  const [pris, setPris] = useState<AvatarId[]>([]);
  const [essai, setEssai] = useState(0);
  useEffect(() => {
    let vivant = true;
    const p = place.get(code);
    if (ecran) { net.open(code, 'screen', newToken()); setEtat('dedans'); return () => { net.close(); }; }
    if (p && p.role !== 'screen') { net.open(code, p.role, p.token); setEtat('dedans'); return () => { net.close(); }; }
    if (!essai) setEtat('cherche');
    let relance: number | undefined;
    appel(`/api/rooms/${code}`).then(async (r) => {
      if (!vivant) return;
      if (r.status === 404) { setEtat('introuvable'); return; }
      const j = (await r.json()) as { phase: string; avatars: AvatarId[] };
      setPris(j.avatars);
      setEnCours(j.phase !== 'lobby' && j.phase !== 'podium'); setEtat('entree');
    }).catch(() => { if (vivant) { setEtat('hors-ligne'); relance = window.setTimeout(() => setEssai((n) => n + 1), 4000); } });
    return () => { vivant = false; clearTimeout(relance); net.close(); };
  }, [code, ecran, essai]);

  const pret = room !== null;
  useVeille(pret);
  useEffect(() => {
    if (!room) return;
    const hote = room.hostId === room.you?.id;
    son.defaultMusic(room.you?.role === 'screen' || (hote && room.screens === 0));
    if (room.phase === 'lobby') son.track('salon');
  }, [room?.hostId, room?.screens, room?.phase, room?.you?.id]);

  const entrer = (role: Role, name: string, avatar: AvatarId, photo: string | null) => { net.open(code, role, newToken(), name, avatar, photo); setEtat('dedans'); };

  if (etat === 'introuvable' || bye === 'gone') return <Impasse titre="Salle introuvable" texte="Ce code n’existe pas, ou la salle a expiré." />;
  if (etat === 'hors-ligne') return <Impasse titre="Pas de réseau" texte="On réessaie tout seul dans quelques secondes." action={['Réessayer', () => setEssai((n) => n + 1)]} />;
  if (bye === 'kicked') return <Impasse titre="Tu as été retiré" texte="L’hôte t’a retiré de cette salle." />;
  if (bye === 'full') return <Impasse titre="Salle complète" texte="Il y a déjà 16 joueurs. Tu peux regarder." action={['Regarder la partie', () => { const n = newToken(); net.open(code, 'spectator', n); }]} />;
  if (bye === 'replaced') return <Impasse titre="Ouvert ailleurs" texte="Cette place est utilisée dans un autre onglet." action={['Jouer ici', () => setEssai((n) => n + 1)]} />;
  if (bye === 'left') return <Impasse titre="À bientôt !" texte="Tu as quitté la partie." />;
  if (etat === 'entree') return <Entree code={code} pris={pris} enCours={enCours} onGo={entrer} />;
  if (!room) return <Chargement />;
  return (
    <>
      {room.phase === 'lobby' || !room.game ? (ecran ? <SalonTv /> : <Salon room={room} />) : <Partie room={room} ecran={ecran} />}
      {status !== 'online' && <div className="coupure" role="alert"><i />Reconnexion…</div>}
    </>
  );
}

function SalonTv() {
  const { room } = useNet();
  if (!room) return null;
  return (
    <main className="salon-tv">
      <section><Logo /><div className="salon-tv-code"><Qr code={room.code} /><div><span>Scanne, ou va sur <b>{location.host}</b></span><strong>{room.code}</strong></div></div></section>
      <section><Titre as="h2">{room.players.length ? 'Autour de la table' : 'La table est vide !'}</Titre>
        <ul>{room.players.map((p) => <li key={p.id} className={`${p.connected ? '' : 'absent'} ${p.ready ? 'pret' : ''}`}><Avatar id={p.avatar} />{p.team !== null && <Blason team={p.team} />}<b>{p.name}</b></li>)}</ul>
        <div className="salon-tv-bas"><Marto pose="annonce" /><ActiverSon /></div></section>
    </main>
  );
}

/** Les navigateurs n'autorisent le son qu'après un geste : sur une télé, on le demande clairement. */
export function ActiverSon() {
  const pret = useSyncExternalStore(son.subscribe, son.debloque);
  return pret ? null : <Btn ton="violet" icone="son">Activer le son</Btn>;
}

const Chargement = () => <main className="impasse"><div className="chargement"><Marto pose="salut" /></div><Titre as="h2">On ouvre la salle…</Titre></main>;
function Impasse({ titre, texte, action }: { titre: string; texte: string; action?: [string, () => void] }) {
  return <main className="impasse"><Marto pose="choc" /><Titre as="h1">{titre}</Titre><p>{texte}</p>{action && <Btn className="grand" onClick={action[1]}>{action[0]}</Btn>}<Btn ton="nuit" onClick={() => aller('/')}>Retour à l’accueil</Btn></main>;
}

/** Empêche le téléphone de s'éteindre pendant la partie, là où le navigateur le permet. */
function useVeille(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null, vivant = true;
    const prendre = () => { if (document.visibilityState === 'visible') navigator.wakeLock.request('screen').then((l) => { if (vivant) lock = l; else void l.release(); }).catch(() => {}); };
    prendre();
    document.addEventListener('visibilitychange', prendre); addEventListener('pointerup', prendre, { once: true });
    return () => { vivant = false; document.removeEventListener('visibilitychange', prendre); void lock?.release(); };
  }, [on]);
}
