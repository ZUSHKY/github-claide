import { useEffect, useState } from 'react';
import { AUDACE, lossOf, viseMax } from '../../shared/audace.ts';
import { EVENTS, POWERS, RULES } from '../../shared/config.ts';
import type { GameView, LiveView } from '../../shared/protocol.ts';
import { coins } from '../../shared/text.ts';
import { Avatar } from '../art/Avatar.tsx';
import { Icone } from '../art/Icone.tsx';
import { Eclat, Marteau, Marto, Pepette, Socle } from '../art/Marto.tsx';
import { Ardoise } from '../games/Dessin.tsx';
import { CONSIGNES, MiniJeu } from '../games/Jeux.tsx';
import { net, useNet } from '../net.ts';
import { son } from '../sound.ts';
import { CarteDefi, Echelle } from '../ui/Carte.tsx';
import { Btn, Joueur, Point, Solde, Titre, useGlisse, useNow } from '../ui/commun.tsx';
import { allie, camps, enEquipes, TeteCamp, type Camp } from '../ui/camps.tsx';
import { CarteMission, type Ctx } from './Partie.tsx';
import { Logo } from './Accueil.tsx';

export function Intro({ room, g, me, ecran }: Ctx) {
  const attendus = room.players.filter((p) => p.connected && !p.ready).length;
  const m = room.you?.mission;
  return (
    <div className="intro">
      {m ? <><Titre as="h2">Ta mission secrète</Titre><CarteMission m={m} /></> : <Logo />}
      <div className="intro-duo"><Marto pose="annonce" /><p className="parole">Bienvenue ! {g.totalRounds} manches, {RULES.startPoints} points {enEquipes(room) ? 'par équipe' : 'chacun'} au départ. {m ? 'Et chut : ta mission, tu la gardes pour toi.' : 'Le plus audacieux rafle tout.'}</p></div>
      <ul className="defile">{room.players.map((p, i) => <li key={p.id} style={{ animationDelay: `${0.7 + i * 0.12}s` }}><Avatar id={p.avatar} /><b>{p.name}</b></li>)}</ul>
      {me && !ecran && (me.ready ? <p className="note">{attendus ? `On attend encore ${attendus} joueur${attendus > 1 ? 's' : ''}…` : 'C’est parti !'}</p> : <Btn className="grand" onClick={() => net.send({ t: 'ready', v: true })}>{m ? 'Mission reçue !' : 'C’est parti !'}</Btn>)}
    </div>
  );
}

/** Moitié de la partie : à partir d'ici, plus de défis faciles et des enchères qui démarrent plus haut. */
export function Cap({ g }: Ctx) {
  return (
    <div className="evenement ev-cap">
      <span className="rayons" /><p className="bandeau">Moitié de la partie</p>
      <div className="ev-icone"><Eclat /><Icone id="feu" /></div>
      <Titre as="h1">Ça se corse !</Titre>
      <p className="ev-texte">Fini les défis faciles. Plus dur… et plus de points à prendre !</p>
      <Echelle n={g.challenge!.depart} />
    </div>
  );
}

export function Evenement({ g }: Ctx) {
  const e = g.event!;
  const texte = e === 'interdit' ? 'Seuls les derniers du classement peuvent enchérir. Les autres regardent.' : EVENTS[e].text;
  return (
    <div className={`evenement ev-${e}`}>
      <span className="rayons" /><p className="bandeau">Événement spécial</p>
      <div className="ev-icone"><Eclat /><Icone id={e} /></div>
      <Titre as="h1">{EVENTS[e].label}</Titre><p className="ev-texte">{texte}</p>
      {e === 'jackpot' && <Solde v={g.challenge!.crans[g.challenge!.depart]!.points} signe className="geant" />}
    </div>
  );
}

export function Annonce({ g }: Ctx) {
  const c = g.challenge!;
  return <div className="annonce"><CarteDefi c={c} />{c.hidden && <p className="note">Une carte Espion permet de le découvrir avant de se lancer.</p>}</div>;
}

// ─────────────────────────────── Enchères ───────────────────────────────

const Essais = ({ n }: { n: number }) => <span className="essais-restants" role="img" aria-label={`${n} mise${n > 1 ? 's' : ''} restante${n > 1 ? 's' : ''}`}>{[0, 1, 2].map((i) => <Icone key={i} id="eclair" className={i < n ? '' : 'eteint'} />)}</span>;

const taille = (t: string, max = 7) => (t.length > max ? 'long' : '');

export function Encheres(ctx: Ctx) {
  const { room, g, me, qui, ecran } = ctx;
  const a = g.auction!, c = g.challenge!;
  const now = useNow(200);
  const [secret, setSecret] = useState(Math.max(2, g.challenge!.depart));
  const [change, setChange] = useState(false);
  const chef = qui(a.leaderId);
  const passe = me && a.passed.includes(me.id), exclu = me && !a.eligible.includes(me.id), tete = me && a.leaderId !== null && allie(room, me, chef);
  const bloque = me ? Math.max(0, (a.blocked[me.id] ?? 0) - now) : 0;
  const essais = me ? a.essais[me.id] ?? 0 : 0;
  const depart = c.depart, cran = Math.max(depart, a.current), ici = c.crans[cran]!, max = c.crans.length - 1;
  const bid = (n: number) => { net.send({ t: 'bid', round: g.round, cran: n }); };
  const passer = () => { son.play('passe'); net.send({ t: 'pass', round: g.round }); };
  // Le premier peut prendre le défi au cran de départ ; ensuite, chaque essai monte de 1, 2 ou 3 crans.
  const choix = AUDACE.pas.map((p) => (a.current < 0 ? depart - 1 : a.current) + p);
  // On s'engage sur un exploit, pas sur ses étoiles : l'exploit d'abord, le gain ensuite, toujours avec un « + ».
  const pareil = c.crans.every((x) => x.texte === c.crans[0]!.texte);
  const texte = (n: number) => (pareil ? null : c.crans[n]!.texte) ?? `cran ${n}`;
  const court = (n: number) => texte(n).replace(/^(en|sous) (?=\d)/, '').replace('suite de', 'suite');
  const gain = (n: number) => `+${coins(c.crans[n]!.points)}`;
  // Le cran de départ est ouvert à tous ; au-dessus, il faut assez d'étoiles pour couvrir un échec.
  const assez = (n: number) => n <= depart || c.crans[n]!.points <= viseMax(me?.balance ?? 0);
  const plafond = c.crans.reduce((m, _, n) => (assez(n) ? n : m), depart), vise = Math.min(secret, plafond);
  const perte = me ? Math.min(lossOf(ici.points), me.balance) : 0;

  return (
    <div className="encheres">
      <CarteDefi c={c} mini={!ecran} />
      <section className={`mise-actuelle ${chef ? 'active' : ''} ${tete ? 'mienne' : ''}`} key={a.current}>
        {a.blind ? <><Icone id="aveugle" /><div><span>Audaces secrètes</span><strong>{a.bidders.length ? `${a.bidders.length} scellée${a.bidders.length > 1 ? 's' : ''}` : 'Aucune'}</strong></div></>
          : chef ? <><Avatar id={chef.avatar} /><div><span>{a.leaderId === me?.id ? 'Tu t’y colles…' : tete ? `${chef.name} s’y colle pour vous` : `${chef.name} s’y colle…`}</span><strong className={taille(texte(cran))}>{texte(cran)}</strong><em><Point />{gain(cran)}</em></div><Echelle n={a.current} max={max} /></>
            : <><Marto pose="annonce" /><div><span>Qui ose ?</span><strong className={taille(texte(depart))}>{texte(depart)}</strong><em><Point />{gain(depart)} à gagner</em></div>{depart > 0 && <Echelle n={depart} max={max} />}</>}
      </section>
      {ecran && !a.blind && <ul className="historique">{[...a.history].reverse().slice(0, 5).map((b) => <li key={b.at + b.id}><Avatar id={qui(b.id)?.avatar ?? 'bombe'} /><b>{qui(b.id)?.name}</b><span>{texte(b.cran)}</span></li>)}</ul>}

      {me && !ecran && <section className="pupitre">
        {exclu ? <p className="etat">Cette manche est réservée aux derniers du classement.</p>
          : passe ? <p className="etat">Tu as passé. Regarde-les s’enflammer.</p>
            : a.blind ? (a.mine !== null && !(change && essais) ? <><p className="etat scelle"><Icone id="cadenas" /><b>{texte(a.mine)}, {gain(a.mine)} à gagner</b></p>{essais > 0 && <div className="secondaires essais-ligne"><div><Essais n={essais} /><span>{essais} mise{essais > 1 ? 's' : ''}</span></div><Btn ton="nuit" onClick={() => { setSecret(a.mine!); setChange(true); }}>Changer</Btn></div>}</> : <>
              <div className="cadran"><Btn ton="violet" aria-label="Un cran de moins" disabled={vise <= depart} onClick={() => setSecret(Math.max(depart, vise - 1))}>−</Btn><output><b>{court(vise)}</b>{gain(vise)} {vise === plafond && plafond < max ? 'au max' : 'à gagner'}</output><Btn ton="violet" aria-label="Un cran de plus" disabled={vise >= plafond} onClick={() => setSecret(Math.min(plafond, vise + 1))}>+</Btn></div>
              <Echelle n={vise} max={max} />
              <div className="secondaires sceller"><Btn disabled={vise === a.mine} onClick={() => { bid(vise); setChange(false); }}>Sceller</Btn>{a.mine === null ? <Btn ton="nuit" muet onClick={passer}>Passer</Btn> : <Btn ton="nuit" onClick={() => setChange(false)}>Garder</Btn>}</div></>)
              : <>
                <div className={`rapides ${bloque > 0 ? 'gele' : ''}`}>
                  {choix.map((n) => n <= max ? <Btn key={n} muet disabled={!!tete || bloque > 0 || !essais || !assez(n)} onClick={() => bid(n)}><b className={taille(court(n), 4)}>{court(n)}</b>{assez(n) || tete ? <small><Point />{gain(n)}</small> : <small className="cher">Pas assez d’étoiles</small>}</Btn> : <span key={n} className="cran-vide" />)}
                  {bloque > 0 && <p className="gel"><Icone id="blocage" />Bloqué {Math.ceil(bloque / 1000)} s</p>}
                </div>
                {tete ? <p className="engage">Réussi <b>+{coins(ici.points)}</b> Raté <b className="moins">{perte ? `−${coins(perte)}` : '0'}</b></p>
                  : <div className="secondaires essais-ligne">
                    <div><Essais n={essais} /><span>{essais ? `${essais} mise${essais > 1 ? 's' : ''}` : 'Plus de mise'}</span></div>
                    <Btn ton="nuit" muet onClick={passer}>Passer</Btn>
                  </div>}
              </>}
      </section>}
      {!me && !ecran && <p className="note">Tu regardes la partie.</p>}
    </div>
  );
}

export function Adjuge({ g, qui, me }: Ctx) {
  const w = qui(g.performerId);
  if (!w) return <div className="adjuge rate"><Marto pose="triste" /><Titre as="h1">Personne ?</Titre><p className="ev-texte">Défi passé. Quelle bande de prudents.</p></div>;
  return (
    <div className="adjuge">
      <div className="frappe"><Eclat /><Socle /><Marteau /></div>
      <Titre as="h1">{w.id === me?.id ? 'C’est pour toi !' : 'Adjugé !'}</Titre>
      <div className="gagnant"><Avatar id={w.avatar} /><div><b>{w.name}</b><span>doit s’exécuter : {g.challenge!.crans[g.cran]!.texte ?? `cran ${g.cran}`}</span></div><Solde v={g.stakes?.win ?? 0} signe className="geant" /></div>
      {g.auction?.blind && <ul className="revele">{[...g.auction.history].sort((a, b) => b.cran - a.cran).map((b) => <li key={b.id}><Avatar id={qui(b.id)?.avatar ?? 'bombe'} />cran {b.cran}</li>)}</ul>}
    </div>
  );
}

// ─────────────────────────────── Défi ───────────────────────────────

const AVANT: Record<string, string> = {
  quiz: 'Les questions s’affichent au top départ.', text: 'La question s’affiche au top départ.', estimate: 'La question s’affiche au top départ.', order: 'La liste s’affiche au top départ.',
  drawGuess: 'Tu découvriras le mot au top départ. Interdit d’écrire des lettres ou de parler.', consensus: 'Une question va être posée au groupe : devine qui sera le plus cité.',
};
const Enjeu = ({ g }: { g: GameView }) => (
  <div className="enjeu"><em className="exige"><Icone id="feu" />{g.challenge!.crans[Math.max(0, g.cran)]!.texte}</em>{g.stakes && <><span>Réussi <b>+{coins(g.stakes.win)}</b></span><span>Raté <b className="moins">{g.stakes.lose ? `−${coins(g.stakes.lose)}` : '0'}</b></span></>}
    {(['insured', 'doubled'] as const).map((k) => g[k] && <em key={k}><Icone id={k === 'insured' ? 'assurance' : 'double'} />{POWERS[k === 'insured' ? 'assurance' : 'double'].label}</em>)}{g.bonusMs !== 0 && <em><Icone id={g.bonusMs > 0 ? 'temps' : 'sabotage'} />{g.bonusMs > 0 ? '+' : '−'}{Math.round(Math.abs(g.bonusMs) / 1000)} s</em>}</div>
);

export function Preparation({ room, g, me, qui, ecran }: Ctx) {
  const c = g.challenge!, moi = g.performerId === me?.id, w = qui(g.performerId), foe = qui(g.opponentId);
  const oral = c.kind === 'oral' || c.kind === 'duelOral';
  return (
    <div className="preparation">
      {moi ? <Titre as="h1">À toi de jouer !</Titre> : <Titre as="h1">{w?.name} se prépare</Titre>}
      <CarteDefi c={c} corps={c.instructions ?? c.brief} mini />
      <Enjeu g={g} />
      {c.duel && (moi && !ecran && !foe ? <div className="adversaires"><p>Contre qui ?</p><div className="cibles-joueurs">{room.players.filter((p) => !allie(room, me, p) && p.connected).map((p) => <button type="button" key={p.id} onClick={() => { son.play('clic'); net.send({ t: 'opponent', id: p.id }); }}><Avatar id={p.avatar} /><b>{p.name}</b></button>)}</div></div>
        : <div className="versus"><Joueur p={w} /><i>VS</i>{foe ? <Joueur p={foe} /> : <div className="joueur"><span className="avatar"><Icone id="mystere" /></span><b>?</b></div>}</div>)}
      {moi && !ecran ? <>
        {(c.kind && AVANT[c.kind]) && <p className="note">{AVANT[c.kind]}</p>}
        {oral && room.settings.voice === 'appel' && <p className="note"><Icone id="appel" /> Active ton micro dans votre appel.</p>}
        <Btn className="grand" disabled={c.duel && !foe} onClick={() => net.send({ t: 'go' })}>C’est parti !</Btn>
      </> : <><p className="note">{foe?.id === me?.id && me ? 'Tiens-toi prêt : c’est toi l’adversaire !' : oral ? 'Ouvre bien les yeux et les oreilles : tu voteras ensuite.' : 'Ça commence dans un instant.'}</p></>}
    </div>
  );
}

function Rebours({ start }: { start: number }) {
  const now = useNow(50);
  const s = Math.ceil((start - now) / 1000);
  if (s <= 0) return null;
  return <div className="rebours" key={s}><strong>{s > 3 ? 'Prêt ?' : s}</strong></div>;
}
const Live = ({ l, ctx }: { l: LiveView[]; ctx: Ctx }) => {
  const max = Math.max(1, ...l.map((x) => x.score), ...l.map((x) => (x.goal < 100 ? x.goal : 1)));
  return <ul className="live">{[...l].sort((a, b) => b.score - a.score).map((x) => <li key={x.id} className={x.done ? 'fini' : ''}><Avatar id={ctx.qui(x.id)?.avatar ?? 'bombe'} /><span><b>{ctx.qui(x.id)?.name}</b><i><u style={{ width: `${Math.min(100, (x.score / max) * 100)}%` }} /></i></span><em>{x.label}</em></li>)}</ul>;
};

export function Defi(ctx: Ctx) {
  const { room, g, me, qui, ecran } = ctx;
  const { session, epoch } = useNet();
  const now = useNow(200);
  const avant = now < room.phaseStartedAt;
  const c = g.challenge, moi = g.performerId === me?.id && !ecran, w = qui(g.performerId);
  const brut = session ?? g.watch, rivaux = g.live.length > 1;
  // En duel ou en battle, il n'y a pas d'objectif à atteindre : seul compte le meilleur score.
  const s = brut && rivaux && ['taps', 'targets', 'calc'].includes(brut.game) ? { ...brut, goal: 0 } : brut;
  const consigne = s ? (rivaux ? (s.game === 'pairs' ? 'Sois le premier à tout trouver' : 'Fais le meilleur score') : CONSIGNES[s.data.game](s)) : c?.title;
  if (avant) return <div className="defi"><Rebours start={room.phaseStartedAt} /><p className="consigne">{consigne}</p>{g.event !== 'battle' && !moi && <Joueur p={w} sous={c?.title} />}</div>;

  if (s) {
    const joue = session !== null;
    return (
      <div className="defi">
        {!joue && <Joueur p={w} sous={consigne} className="ligne" />}
        {joue && <p className="consigne">{consigne}</p>}
        <MiniJeu key={`${g.round}-${epoch}`} s={s} actif={joue} />
        {joue && s.done && g.live.some((x) => !x.done) && <p className="note">Terminé ! On attend les autres…</p>}
      </div>
    );
  }
  if (g.live.length) return <div className="defi"><Titre as="h2">{g.event === 'battle' ? 'Battle royale' : 'Duel'}</Titre><Live l={g.live} ctx={ctx} /></div>;
  if (!c) return null;

  if (c.kind === 'drawGuess' || c.kind === 'drawFree') {
    return (
      <div className="defi dessin">
        {moi ? <p className="consigne">{g.draw ? <>Dessine : <b>{g.draw.word}</b></> : c.instructions}</p> : <Joueur p={w} sous={g.draw ? 'Devine le mot' : c.brief} className="ligne" />}
        <Ardoise actif={moi} key={`${g.round}-${epoch}`} />
        {g.draw?.canGuess && !ecran && <Proposer />}
        {g.draw && me && !moi && !ecran && !g.draw.canGuess && <p className="note">Seule son équipe peut deviner. Pas un mot !</p>}
        {g.draw && <><p className="indice" aria-label="Lettres du mot">{g.draw.hint}</p><ul className="propositions">{g.draw.guesses.slice(-4).map((x, i) => <li key={`${x.id}${x.text}${i}`} className={x.ok ? 'ok' : ''}><b>{qui(x.id)?.name}</b>{x.ok ? 'a trouvé !' : x.text}</li>)}</ul></>}
        {c.kind === 'drawFree' && moi && <Btn ton="violet" onClick={() => net.send({ t: 'finish' })}>J’ai fini</Btn>}
      </div>
    );
  }
  if (g.consensus) {
    const k = g.consensus;
    return (
      <div className="defi">
        <p className="question">{k.question}</p>
        <p className="consigne">{moi ? 'Qui sera le plus cité par les autres ?' : ecran || !me ? `${k.done.length} réponse${k.done.length > 1 ? 's' : ''} sur ${room.players.filter((p) => p.connected).length}` : 'Vote en secret, sans tricher.'}</p>
        <div className="cibles-joueurs grands">{room.players.map((p) => <button type="button" key={p.id} disabled={!me || ecran || k.mine !== null} aria-pressed={k.mine === p.id} onClick={() => { son.play('clic'); net.send({ t: 'choose', id: p.id }); }}><Avatar id={p.avatar} /><b>{p.name}</b></button>)}</div>
        {k.mine && <p className="note">C’est noté. {k.done.length} réponse{k.done.length > 1 ? 's' : ''} sur {room.players.filter((p) => p.connected).length}.</p>}
      </div>
    );
  }
  return (
    <div className="defi oral">
      {c.duel ? <div className="versus"><Joueur p={w} /><i>VS</i><Joueur p={qui(g.opponentId)} /></div> : <div className="projecteur"><Joueur p={w} /></div>}
      <p className="consigne-orale">{c.instructions}</p>
      {moi ? <Btn ton="violet" className="grand" onClick={() => net.send({ t: 'finish' })}>{c.duel ? 'Duel terminé' : 'J’ai terminé'}</Btn> : <p className="note">Regarde bien : tu voteras à la fin.</p>}
    </div>
  );
}
function Proposer() {
  const [v, setV] = useState('');
  return <form className="saisie" onSubmit={(e) => { e.preventDefault(); if (v.trim() && net.send({ t: 'guess', text: v })) setV(''); }}><input className="champ" value={v} maxLength={40} onChange={(e) => setV(e.target.value)} placeholder="C’est quoi ?" aria-label="Ta proposition" autoComplete="off" autoCorrect="off" enterKeyHint="send" /><Btn type="submit">Proposer</Btn></form>;
}

// ─────────────────────────────── Vote et résultat ───────────────────────────────

export function Vote({ room, g, me, qui, ecran }: Ctx) {
  const c = g.challenge!, v = g.vote!, w = qui(g.performerId), foe = qui(g.opponentId);
  const juge = room.phase === 'judge';
  const peut = !ecran && me && (juge ? g.judgeId === me.id : v.voters.includes(me.id) && v.mine === null);
  const choisir = (ok: boolean) => { son.play(ok ? 'etoile' : 'passe'); net.send(juge ? { t: 'judge', ok } : { t: 'vote', ok }); };
  const restants = v.voters.length;
  return (
    <div className="vote">
      <Titre as="h1">{juge ? 'Égalité !' : c.duel ? 'Qui a gagné ?' : 'Défi réussi ?'}</Titre>
      {c.kind === 'drawFree' ? <Ardoise actif={false} /> : c.duel ? <div className="versus"><Joueur p={w} /><i>VS</i><Joueur p={foe} /></div> : <Joueur p={w} />}
      <p className="rappel">{c.instructions ?? c.title}</p>
      {peut ? <div className="urnes">
        <button type="button" className="urne oui" onClick={() => choisir(true)}>{c.duel ? <Avatar id={w!.avatar} /> : <Icone id="oui" />}<b>{c.duel ? w?.name : 'Réussi'}</b></button>
        <button type="button" className="urne non" onClick={() => choisir(false)}>{c.duel && foe ? <Avatar id={foe.avatar} /> : <Icone id="non" />}<b>{c.duel ? foe?.name : 'Échoué'}</b></button>
      </div> : <p className="etat">{juge ? `${qui(g.judgeId)?.name} doit trancher.` : v.mine !== null ? 'Vote enregistré, dans le plus grand secret.' : me && (me.id === w?.id || me.id === foe?.id) ? 'Le public délibère. Fais ton plus beau sourire.' : 'Le public vote.'}</p>}
      {!juge && <p className="note">{v.done.length} vote{v.done.length > 1 ? 's' : ''} sur {restants}. Personne ne saura qui a voté quoi.</p>}
      {juge && peut && <p className="note">Les votes sont à égalité : c’est toi qui décides.</p>}
    </div>
  );
}

export function Resultat(ctx: Ctx) {
  const { g, me, qui } = ctx;
  const r = g.result!, w = qui(r.performerId), moi = r.performerId === me?.id;
  const titre = r.outcome === 'success' ? (moi ? 'Bien joué !' : 'Défi réussi !') : r.outcome === 'fail' ? (moi ? 'Aïe aïe aïe…' : 'Défi raté !') : r.outcome === 'battle' ? 'Battle terminé !' : 'Défi annulé';
  const tous = r.payouts.filter((p) => p.id !== r.performerId).sort((a, b) => Number(b.id === me?.id) - Number(a.id === me?.id) || Math.abs(b.delta) - Math.abs(a.delta));
  const autres = tous.slice(0, 4), reste = tous.length - autres.length;
  const cartes = r.cards.filter((c) => c.id === me?.id);
  return (
    <div className={`resultat ${r.outcome}`}>
      <Titre as="h1">{titre}</Titre>
      {r.outcome === 'battle' && r.scores ? <ol className="scores">{r.scores.slice(0, 8).map((s, i) => { const gain = r.payouts.find((p) => p.id === s.id ); return <li key={s.id} style={{ animationDelay: `${i * 0.1}s` }}><Avatar id={qui(s.id)?.avatar ?? 'bombe'} /><b>{qui(s.id)?.name}</b><span>{s.label}</span><em>{gain ? `+${gain.delta}` : '0'}</em></li>; })}</ol>
        : <div className="resultat-duo">{r.outcome === 'success' ? <Pepette /> : r.outcome === 'fail' ? <Pepette triste /> : <Marto pose="choc" />}
          <div>{w && <Joueur p={w} />}{r.outcome !== 'cancelled' && <Solde v={r.net} signe className={`geant ${r.net < 0 ? 'perte' : ''}`} />}</div></div>}
      {(r.outcome === 'success' || r.outcome === 'fail') && r.cran >= 0 && <p className="note">{r.outcome === 'success' ? `Défi relevé au cran ${r.cran} sur 8.` : r.net ? `Le défi valait ${coins(r.points)} points au cran ${r.cran}.` : 'Aucun point perdu.'}</p>}
      {r.note && <p className="ev-texte">{r.note}</p>}
      {r.answer && <p className="reponse-finale"><span>Réponse</span>{r.answer}</p>}
      {r.votes && <p className="votes"><Icone id="oui" />{r.votes.yes}<Icone id="non" />{r.votes.no}</p>}
      {r.scores && r.outcome !== 'battle' && <Live l={r.scores} ctx={ctx} />}
      {cartes.length > 0 && <p className="nouvelle-carte"><Icone id={cartes[0]!.power} />Nouvelle carte : <b>{POWERS[cartes[0]!.power].label}</b></p>}
      {r.outcome !== 'battle' && autres.length > 0 && <ul className="primes">{autres.map((p, i) => <li key={i}><Avatar id={qui(p.id)?.avatar ?? 'bombe'} /><b>{qui(p.id)?.name}</b><span>{p.reason}</span><em className={p.delta < 0 ? 'moins' : ''}>{p.delta > 0 ? '+' : '−'}{Math.abs(p.delta)}</em></li>)}</ul>}
      {r.outcome !== 'battle' && reste > 0 && <p className="note">et {reste} autre{reste > 1 ? 's' : ''}</p>}
    </div>
  );
}

export function Classement({ room, g, me }: Ctx) {
  // On montre d'abord l'ancien ordre, puis les places s'échangent.
  const [apres, setA] = useState(false);
  useEffect(() => { const t = setTimeout(() => setA(true), 900); return () => clearTimeout(t); }, []);
  const avant = (c: Camp) => g.previousRanks[c.membres[0]!.id] ?? c.rank;
  const l = camps(room).sort((a, b) => (apres ? a.rank - b.rank : avant(a) - avant(b)) || a.rank - b.rank);
  const ref = useGlisse(l.map((c) => c.id).join());
  return (
    <div className="classement">
      <Titre as="h1">{g.paused ? 'Pause !' : 'Classement'}</Titre>
      <ol ref={ref} className={l.length > 8 ? 'serre' : ''}>{l.map((c) => {
        const d = avant(c) - c.rank;
        return <li key={c.id} data-id={c.id} className={`${c.membres.some((p) => p.id === me?.id) ? 'moi' : ''} r${c.rank} ${c.team === null ? '' : 'camp'}`}><i>{c.rank}</i><TeteCamp c={c} /><b>{c.nom}</b><span className={`fleche ${d > 0 ? 'monte' : d < 0 ? 'descend' : ''}`}>{d ? `${d > 0 ? '▲' : '▼'}${Math.abs(d)}` : ''}</span><Solde v={c.balance} /></li>;
      })}</ol>
      {g.paused ? (me?.isHost ? <Btn className="grand" onClick={() => net.send({ t: 'pause', v: false })}>Reprendre</Btn> : <p className="note">L’hôte relancera la partie.</p>)
        : <p className="note">{g.pauseAsked ? 'Pause demandée par l’hôte.' : g.totalRounds - g.round === 1 ? 'Dernière manche !' : `Encore ${g.totalRounds - g.round} manches.`}</p>}
    </div>
  );
}

/** Avant le podium, tout le monde découvre ce que chacun manigançait. */
export function Missions({ g, qui, me }: Ctx) {
  const l = [...(g.missions ?? [])].sort((a, b) => (g.missions!.length > 6 ? Number(b.done) - Number(a.done) : Number(a.done) - Number(b.done)));
  return (
    <div className="missions">
      <Titre as="h1">Missions secrètes</Titre>
      <ul className={l.length > 6 ? 'serre' : ''}>{l.map((m, i) => <li key={m.id} className={`${m.done ? 'faite' : ''} ${m.id === me?.id ? 'moi' : ''}`} style={{ animationDelay: `${0.5 + i * 0.45}s` }}><Avatar id={qui(m.id)?.avatar ?? 'bombe'} /><span><b>{qui(m.id)?.name}</b>{m.text}</span><em>{m.done ? `+${m.reward}` : 'Raté'}</em></li>)}</ul>
    </div>
  );
}

export function Podium({ room, g, me, qui, ecran }: Ctx) {
  const l = camps(room);
  const premiers = l.filter((c) => c.rank === 1);
  const ordre = [l[1], l[0], l[2]].filter((c) => c !== undefined), reste = l.slice(3);
  const pluriel = enEquipes(room);
  return (
    <div className="podium">
      <Titre as="h1">{premiers.length > 1 ? `${premiers.map((c) => c.nom).join(' et ')} ex æquo !` : `${l[0]?.nom} ${pluriel ? 'raflent' : 'rafle'} tout !`}</Titre>
      <div className="marches">{ordre.map((c) => <div key={c.id} className={`marche p${c.rank}`}>{c.rank === 1 && <Icone id="couronne" className="sacre" />}<TeteCamp c={c} max={3} /><b>{c.nom}</b><div className="bloc"><i>{c.rank}</i><Solde v={c.balance} /></div></div>)}</div>
      {reste.length > 0 && <ol className="reste">{reste.map((c) => <li key={c.id} className={c.membres.some((p) => p.id === me?.id) ? 'moi' : ''}><i>{c.rank}</i><TeteCamp c={c} /><b>{c.nom}</b><Solde v={c.balance} /></li>)}</ol>}
      {g.awards && g.awards.length > 0 && <ul className="prix">{g.awards.map((a) => <li key={a.title}><Avatar id={qui(a.id)?.avatar ?? 'bombe'} /><span><b>{a.title}</b>{qui(a.id)?.name}. {a.text}</span></li>)}</ul>}
      {!ecran && (me?.isHost ? <Btn className="grand collant" onClick={() => net.send({ t: 'again' })}>Rejouer ensemble</Btn> : <p className="note">L’hôte peut relancer une partie avec le même groupe.</p>)}
    </div>
  );
}
