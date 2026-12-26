import { useEffect, useRef, useState } from 'react';
import { EVENTS, POWERS, REACTIONS, type PowerId } from '../../shared/config.ts';
import type { Fx, GameView, PlayerView, RoomView } from '../../shared/protocol.ts';
import { chaleurAt } from '../../shared/mises.ts';
import { coins } from '../../shared/text.ts';
import { Avatar } from '../art/Avatar.tsx';
import { Icone } from '../art/Icone.tsx';
import { net, useNet } from '../net.ts';
import { aller } from '../route.ts';
import { place } from '../store.ts';
import { son, vibre } from '../sound.ts';
import { CartePouvoir } from '../ui/Carte.tsx';
import { Btn, Meche, Modale, ReglageSon, Solde, toast, useNow } from '../ui/commun.tsx';
import { allie, Blason, camps, TeteCamp } from '../ui/camps.tsx';
import { gerbe, pluie } from '../ui/particules.ts';
import { Adjuge, Annonce, Cap, Classement, Defi, Encheres, Evenement, Intro, Missions, Podium, Preparation, Resultat, Vote } from './Etapes.tsx';
import { Regles } from './Accueil.tsx';
import { inviter, Qr } from './Salon.tsx';

export interface Ctx { room: RoomView; g: GameView; me: PlayerView | undefined; qui: (id: string | null | undefined) => PlayerView | undefined; ecran: boolean }

/** Cartes jouables maintenant, avec la raison sinon. Le serveur revérifie toujours. */
export function jouable(id: PowerId, { room, g, me }: Ctx): boolean {
  const mien = g.performerId === me?.id;
  switch (id) {
    case 'assurance': return room.phase === 'ready' && mien && !g.insured;
    case 'double': return room.phase === 'ready' && mien && !g.doubled && g.event !== 'jackpot';
    case 'change': return room.phase === 'ready' && mien && g.event !== 'jackpot';
    case 'temps': return ['ready', 'challenge'].includes(room.phase) && mien && g.bonusMs < 10_000;
    case 'vol': return ['reveal', 'ready', 'ranks'].includes(room.phase);
    case 'sabotage': return ['ready', 'challenge'].includes(room.phase) && !!g.performerId && !g.challenge?.duel && !allie(room, me, room.players.find((p) => p.id === g.performerId));
    case 'miroir': return false;
    case 'moitie': return room.phase === 'challenge' && mien && g.session?.data.game === 'quiz' && !g.session.done && !g.session.data.out.length;
    case 'pactole': return ['reveal', 'auction'].includes(room.phase);
    case 'espion': return ['reveal', 'auction'].includes(room.phase) && g.challenge?.hidden === true;
    case 'blocage': return room.phase === 'auction' && !g.auction?.blind;
  }
}

export function Partie({ room, ecran }: { room: RoomView; ecran: boolean }) {
  const g = room.game!;
  const me = room.players.find((p) => p.id === room.you?.id);
  const ctx: Ctx = { room, g, me, ecran, qui: (id) => room.players.find((p) => p.id === id) };
  const { phase } = room;
  useAmbiance(ctx);
  const scene = (() => {
    switch (phase) {
      case 'intro': return <Intro {...ctx} />;
      case 'cap': return <Cap {...ctx} />;
      case 'event': return <Evenement {...ctx} />;
      case 'reveal': return <Annonce {...ctx} />;
      case 'auction': return <Encheres {...ctx} />;
      case 'hammer': return <Adjuge {...ctx} />;
      case 'ready': return <Preparation {...ctx} />;
      case 'challenge': return <Defi {...ctx} />;
      case 'vote': case 'judge': return <Vote {...ctx} />;
      case 'result': return <Resultat {...ctx} />;
      case 'ranks': return <Classement {...ctx} />;
      case 'missions': return <Missions {...ctx} />;
      default: return <Podium {...ctx} />;
    }
  })();
  const chaleur = phase === 'podium' || phase === 'missions' ? 0 : chaleurAt(g.round, g.totalRounds);
  const chrono = ['auction', 'ready', 'challenge', 'vote', 'judge'].includes(phase);
  return (
    <div className={`partie phase-${phase} ${g.event ? `ev-${g.event}` : ''} ${chaleur ? `corse corse-${chaleur}` : ''} ${ecran ? 'tv' : ''}`}>
      <Hud {...ctx} />
      {ecran && <aside className="tv-cote"><ListeTv {...ctx} /><div className="tv-qr"><Qr code={room.code} /><div><span>Rejoindre</span><strong>{room.code}</strong></div></div></aside>}
      {!ecran && !['podium', 'missions', 'intro', 'ranks', 'challenge', 'ready'].includes(phase) && <Rail {...ctx} />}
      <div className="mecheligne">{chrono && <Meche start={room.phaseStartedAt} end={room.phaseEndsAt} sons={phase !== 'ready' || g.performerId === me?.id} />}</div>
      <main className="scene" key={`${phase}-${g.round}`}>{scene}</main>
      <Bas {...ctx} />
      <Effets {...ctx} />
    </div>
  );
}

function Hud(ctx: Ctx) {
  const { room, g, me, ecran } = ctx;
  const [menu, setMenu] = useState(false);
  const [secret, setSecret] = useState(false);
  const mission = room.you?.mission;
  return (
    <header className="hud">
      <span className="manche">{g.round ? <>Manche <b>{g.round}</b>/{g.totalRounds}</> : 'C’est parti'}</span>
      {g.event && room.phase !== 'event' && <span className="hud-event"><Icone id={g.event} /><b>{EVENTS[g.event].label}</b></span>}
      <span className="hud-droite">
        {mission && <button type="button" className={`enveloppe ${mission.done ? 'faite' : ''}`} aria-label="Ma mission secrète" onClick={() => { son.play('carte'); setSecret(true); }}><Icone id="mission" /></button>}
        {me ? <Solde v={me.balance} /> : <span className="role">{ecran ? 'Écran partagé' : 'Spectateur'}</span>}
        <Btn ton="nuit" icone="menu" className="petit" aria-label="Menu" onClick={() => setMenu(true)} />
      </span>
      {secret && mission && <Modale titre="Mission secrète" onClose={() => setSecret(false)}><div className="centre"><CarteMission m={mission} /><p className="note">{mission.done ? 'Tes pièces tomberont à la fin. Garde le secret !' : 'Les pièces sont versées à la fin de la partie. Ne montre ton écran à personne.'}</p></div></Modale>}
      {menu && <Menu {...ctx} onClose={() => setMenu(false)} />}
    </header>
  );
}

export const CarteMission = ({ m }: { m: { text: string; reward: number; done: boolean } }) => (
  <div className={`carte-mission ${m.done ? 'faite' : ''}`}><Icone id="mission" /><p>{m.text}</p><Solde v={m.reward} />{m.done && <em><Icone id="oui" />Accomplie</em>}</div>
);

function Menu({ room, g, me, ecran, onClose }: Ctx & { onClose: () => void }) {
  const hote = me?.isHost;
  const [sur, setSur] = useState<'fin' | 'partir' | string | null>(null);
  const [regles, setRegles] = useState(false);
  const fini = room.phase === 'podium';
  if (regles) return <Regles settings={room.settings} onClose={onClose} />;
  return (
    <Modale titre={`Salle ${room.code}`} onClose={onClose}>
      <div className="pile menu">
        <ReglageSon />
        <Btn ton="violet" onClick={() => setRegles(true)}>Relire les règles</Btn>
        <Btn ton="violet" icone="partage" onClick={() => void inviter(room.code)}>Inviter quelqu’un</Btn>
        {hote && !fini && <>
          <h4>Hôte</h4>
          <Btn ton="nuit" onClick={() => { net.send({ t: 'pause', v: !(g.paused || g.pauseAsked) }); onClose(); }}>{g.paused ? 'Reprendre la partie' : g.pauseAsked ? 'Annuler la pause' : 'Pause après cette manche'}</Btn>
          <Btn ton="nuit" onClick={() => { net.send({ t: 'skip' }); onClose(); }}>Passer cette étape</Btn>
          {sur === 'fin' ? <Btn ton="orange" onClick={() => { net.send({ t: 'end' }); onClose(); }}>Oui, aller au podium</Btn> : <Btn ton="nuit" onClick={() => setSur('fin')}>Terminer la partie maintenant</Btn>}
          <ul className="menu-joueurs">{room.players.filter((p) => p.id !== me?.id).map((p) => <li key={p.id} className={p.connected ? '' : 'absent'}><Avatar id={p.avatar} /><b>{p.name}</b>{sur === p.id ? <Btn ton="orange" className="petit" onClick={() => { net.send({ t: 'kick', id: p.id }); setSur(null); }}>Retirer ?</Btn> : <Btn ton="nuit" className="petit" icone="non" aria-label={`Retirer ${p.name}`} onClick={() => setSur(p.id)} />}</li>)}</ul>
        </>}
        {sur === 'partir' ? <><p className="note">Tu perdras ta place et tes pièces.</p><Btn ton="orange" onClick={() => { net.send({ t: 'leave' }); place.drop(room.code); net.close(); aller('/'); }}>Oui, quitter</Btn></>
          : <Btn ton="orange" onClick={() => { if (me) setSur('partir'); else { place.drop(room.code); net.close(); aller('/'); } }}>{ecran ? 'Quitter l’écran partagé' : 'Quitter la partie'}</Btn>}
      </div>
    </Modale>
  );
}

function etatRail(p: PlayerView, { room, g }: Ctx): string {
  const a = g.auction;
  if (room.phase === 'auction' && a) {
    if (a.leaderId === p.id) return 'tete';
    if (a.leaderId && allie(room, p, room.players.find((x) => x.id === a.leaderId))) return 'scelle';
    if (a.passed.includes(p.id) || !a.eligible.includes(p.id)) return 'hors';
    if (a.blind && a.bidders.includes(p.id)) return 'scelle';
  }
  if (g.vote && room.phase === 'vote') return g.vote.done.includes(p.id) ? 'scelle' : g.vote.voters.includes(p.id) ? '' : 'hors';
  if (p.id === g.performerId) return 'tete';
  return '';
}
function Rail(ctx: Ctx) {
  const { room, me } = ctx;
  const now = useNow(300, room.phase === 'auction');
  const liste = [...room.players].sort((a, b) => a.rank - b.rank || (a.team ?? 0) - (b.team ?? 0));
  return (
    <ul className="rail" aria-label="Joueurs">{liste.map((p) => {
      const bloque = room.phase === 'auction' && (ctx.g.auction?.blocked[p.id] ?? 0) > now;
      return <li key={p.id} data-joueur={p.id} className={`${etatRail(p, ctx)} ${p.connected ? '' : 'absent'} ${p.id === me?.id ? 'moi' : ''}`}><span className="rail-av"><Avatar id={p.avatar} />{p.team !== null && <Blason team={p.team} />}{bloque && <Icone id="blocage" className="rail-bloc" />}{!p.connected && <em>…</em>}</span><b>{p.name}</b><small>{coins(p.balance)}</small></li>;
    })}</ul>
  );
}
function ListeTv(ctx: Ctx) {
  const liste = camps(ctx.room);
  return <ol className={`tv-liste ${liste.length > 8 ? 'serre' : ''}`}>{liste.map((c) => {
    const etats = c.membres.map((p) => etatRail(p, ctx));
    const etat = etats.includes('tete') ? 'tete' : etats.every((e) => e === 'hors') ? 'hors' : c.team === null ? etats[0] : '';
    return <li key={c.id} className={`${etat} ${c.membres.some((p) => p.connected) ? '' : 'absent'} ${c.team === null ? '' : 'camp'}`}><i>{c.rank}</i><TeteCamp c={c} /><b>{c.nom}</b><Solde v={c.balance} /></li>;
  })}</ol>;
}

/** Bas de l'écran : ma main de cartes et les réactions. */
function Bas(ctx: Ctx) {
  const { room, g, me, ecran } = ctx;
  const [ouverte, setO] = useState<PowerId | null>(null);
  if (ecran || ['intro', 'cap', 'event', 'hammer'].includes(room.phase)) return null;
  const cartes = room.you?.powers ?? [];
  const main = ['reveal', 'auction', 'ready', 'ranks'].includes(room.phase) ? cartes : room.phase === 'challenge' ? cartes.filter((id) => jouable(id, ctx)) : [];
  const occupe = room.phase === 'ready' && g.performerId === me?.id;
  const joue = room.phase === 'challenge' && g.session !== null;
  if (joue || (room.phase === 'challenge' && g.performerId === me?.id)) {
return main.length ? <footer className="bas"><div className="main-cartes">{main.map((id, i) => <button type="button" key={`${id}${i}`} className="mini-carte prete" onClick={() => net.send({ t: 'power', power: id })}><Icone id={id} /><b>{POWERS[id].label}</b></button>)}</div></footer> : null;
  }
  return (
    <footer className="bas">
      {me && room.phase !== 'podium' && main.length > 0 && <div className="main-cartes">{main.map((id, i) => <button type="button" key={`${id}${i}`} className={`mini-carte ${jouable(id, ctx) ? 'prete' : ''}`} onClick={() => { son.play('carte'); setO(id); }}><Icone id={id} /><b>{POWERS[id].label}</b></button>)}</div>}
      {!occupe && !['auction', 'reveal'].includes(room.phase) && <div className="reactions">{REACTIONS.map((r) => <button type="button" key={r} aria-label={`Réagir : ${r}`} onClick={() => { net.send({ t: 'react', r }); vibre(8); }}><Icone id={r} /></button>)}</div>}
      {ouverte && main.includes(ouverte) && <Modale titre={POWERS[ouverte].label} onClose={() => setO(null)} className="modale-carte">
        <div className="centre">
          <CartePouvoir id={ouverte} />
          <p className="note">{POWERS[ouverte].when} Utilisable une seule fois.</p>
          {!jouable(ouverte, ctx) ? <Btn ton="nuit" onClick={() => setO(null)}>Garder pour plus tard</Btn>
            : ouverte === 'blocage' || ouverte === 'vol' ? <><p className="etat">Contre qui ?</p><div className="cibles-joueurs">{room.players.filter((p) => !allie(room, me, p) && (ouverte === 'vol' ? p.balance > 0 : g.auction!.eligible.includes(p.id) && !g.auction!.passed.includes(p.id))).map((p) => <button type="button" key={p.id} onClick={() => { net.send({ t: 'power', power: ouverte, target: p.id }); setO(null); }}><Avatar id={p.avatar} /><b>{p.name}</b></button>)}</div></>
              : <Btn className="grand" onClick={() => { net.send({ t: 'power', power: ouverte }); setO(null); }}>Jouer cette carte</Btn>}
        </div>
      </Modale>}
    </footer>
  );
}

/** Animations plein écran déclenchées par le serveur : cartes jouées, réactions, enchères. */
function Effets(ctx: Ctx) {
  const [pouvoir, setP] = useState<{ n: number; id: string; power: PowerId; target?: string; mirror?: boolean } | null>(null);
  const [bulles, setB] = useState<{ n: number; r: string; x: number; nom: string }[]>([]);
  const n = useRef(0);
  const c = useRef(ctx); c.current = ctx;
  useEffect(() => {
    const f = (fx: Fx) => {
      const { qui, me } = c.current;
      if (fx.k === 'power') {
        const k = ++n.current;
        setP({ n: k, id: fx.id, power: fx.power, ...(fx.target ? { target: fx.target } : {}), ...(fx.mirror ? { mirror: true } : {}) });
        son.play(fx.power === 'vol' || fx.power === 'blocage' || fx.power === 'sabotage' ? fx.power : 'pouvoir'); if (fx.mirror) setTimeout(() => son.play('miroir'), 1100); vibre(fx.target === me?.id ? [80, 40, 80] : 25);
        setTimeout(() => gerbe('etoile', 22, innerWidth / 2, innerHeight * 0.45), 200);
        setTimeout(() => setP((p) => (p?.n === k ? null : p)), fx.mirror ? 2900 : 1700);
      } else if (fx.k === 'react') {
        const k = ++n.current;
        if (fx.r === 'tomate') son.play('splat'); else if (fx.r === 'rire' || fx.r === 'bravo' || fx.r === 'choc') son.play(fx.r);
        setB((b) => [...b.slice(-14), { n: k, r: fx.r, x: 8 + Math.random() * 80, nom: qui(fx.id)?.name ?? '' }]);
        setTimeout(() => setB((b) => b.filter((x) => x.n !== k)), 2600);
      } else if (fx.k === 'bid') {
        son.play('enchere'); if (fx.id !== me?.id) vibre(15);
        const el = document.querySelector('.mise-actuelle')?.getBoundingClientRect();
        if (el) gerbe(fx.mise >= 500 ? 'braise' : 'piece', Math.min(26, 6 + Math.round(fx.mise / 50)), el.left + el.width / 2, el.top + el.height / 2, 0.55);
      } else if (fx.k === 'extend') toast(`+${Math.max(1, Math.round(fx.ms / 1000))} s : l’enchère se prolonge !`);
      else if (fx.k === 'guess') { son.play('reussite'); toast(`${qui(fx.id)?.name ?? 'Un joueur'} a trouvé !`); }
      else if (fx.k === 'host') toast(fx.id === me?.id ? 'Tu es maintenant l’hôte.' : `${qui(fx.id)?.name ?? 'Un joueur'} devient l’hôte.`);
      else if (fx.k === 'join') { son.play('arrive'); toast(`${fx.name} rejoint la partie`); }
      else if (fx.k === 'left') toast(`${fx.name} est parti`);
    };
    net.onFx.add(f); return () => { net.onFx.delete(f); };
  }, []);
  return (
    <>
      {pouvoir && <div className={`flash-pouvoir p-${pouvoir.power} ${pouvoir.mirror ? 'miroite' : ''}`} key={pouvoir.n}><span className="rayons" /><div><p><Avatar id={ctx.qui(pouvoir.id)?.avatar ?? 'bombe'} />{ctx.qui(pouvoir.id)?.name}</p><CartePouvoir id={pouvoir.power} />{pouvoir.target && <p>sur <Avatar id={ctx.qui(pouvoir.target)?.avatar ?? 'bombe'} />{ctx.qui(pouvoir.target)?.name}</p>}{pouvoir.mirror && <p className="renvoi"><Icone id="miroir" />Miroir ! Retour à l’envoyeur</p>}</div></div>}
      <div className="bulles" aria-hidden="true">{bulles.map((b) => <span key={b.n} className={b.r} style={{ left: `${b.x}%` }}><Icone id={b.r as 'rire'} />{b.nom && <b>{b.nom}</b>}</span>)}</div>
    </>
  );
}

/** Musique, bruitages et particules de chaque étape. */
function useAmbiance({ room, g, me }: Ctx) {
  const { phase } = room;
  const { epoch } = useNet();
  const prems = useRef(true);
  useEffect(() => { prems.current = true; }, [epoch]);
  useEffect(() => {
const c = g.challenge;
    // Un défi à voix haute ou une question de musique : on laisse la place.
    const parle = c?.kind === 'oral' || c?.kind === 'duelOral' || c?.category === 'musique';
    son.track(phase === 'podium' ? 'podium' : phase === 'intro' || phase === 'ranks' ? 'salon' : phase === 'auction' || phase === 'reveal' ? 'encheres' : phase === 'challenge' ? (parle ? 'calme' : 'defi') : 'fond');
    // À la reconnexion, on ne rejoue pas les effets d'une étape déjà entamée.
    const tard = net.now() - room.phaseStartedAt > 2500;
    if (prems.current && tard) { prems.current = false; return; }
    prems.current = false;
    const t: number[] = [];
    const later = (f: () => void, ms: number) => t.push(window.setTimeout(f, ms));
    const r = g.result;
    if (phase === 'event') { son.play(g.event === 'jackpot' ? 'jackpot' : 'evenement'); vibre([30, 40, 30, 40, 120]); later(() => (g.event === 'bonus' ? pluie('piece', 70) : gerbe('etoile', 40)), 700); if (g.event === 'bonus') later(() => son.play('pieces'), 900); }
    if (phase === 'cap') { son.play('evenement'); vibre([60, 40, 60, 40, 160]); later(() => gerbe('braise', 60), 700); }
    if (phase === 'reveal') son.play('carte');
    if (phase === 'auction') son.play('depart');
    if (phase === 'hammer' && g.performerId) { son.play('marteau'); later(() => { vibre(90); gerbe('braise', 34, innerWidth / 2, innerHeight * 0.5); }, 640); }
    if (phase === 'hammer' && !g.performerId) son.play('personne');
    if (phase === 'challenge') { const d = room.phaseStartedAt - net.now(); for (const k of [3, 2, 1]) if (d - k * 1000 > -200) later(() => son.play('tac'), Math.max(0, d - k * 1000)); later(() => son.play('depart'), Math.max(0, d)); }
    if (phase === 'result' && r) {
      const gagne = r.outcome === 'success' || (r.outcome === 'battle' && r.payouts.some((p) => p.id === me?.id && p.delta >= 100));
      if (r.outcome === 'success' || r.outcome === 'battle') { son.play('reussite'); later(() => son.play('pieces'), 700); later(() => { pluie('confetti', r.performerId === me?.id || gagne ? 130 : 60); gerbe('piece', 26); }, 350); vibre([40, 30, 40, 30, 120]); }
      else if (r.outcome === 'fail') { son.play('echec'); later(() => gerbe('larme', 26, innerWidth / 2, innerHeight * 0.36, 0.7), 300); if (r.performerId === me?.id) vibre(260); }
      else son.play('passe');
    }
    if (phase === 'missions') { son.play('roulement'); (g.missions ?? []).forEach((m, i) => later(() => son.play(m.done ? 'piece' : 'passe'), 900 + i * 450)); }
    if (phase === 'podium') { son.play('victoire'); for (const k of [900, 2000, 3400]) later(() => pluie('confetti', 120), k); }
    return () => t.forEach(clearTimeout);
  }, [phase, g.round]);
}
