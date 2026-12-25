import { useEffect, useState } from 'react';
import { EVENTS, POWERS, RULES, sideStake } from '../../shared/config.ts';
import type { GameView, LiveView } from '../../shared/protocol.ts';
import { coins } from '../../shared/text.ts';
import { Avatar } from '../art/Avatar.tsx';
import { Icone } from '../art/Icone.tsx';
import { Eclat, Marteau, Marto, Pepette, Piece, Socle } from '../art/Marto.tsx';
import { Ardoise } from '../games/Dessin.tsx';
import { CONSIGNES, MiniJeu } from '../games/Jeux.tsx';
import { net, useNet } from '../net.ts';
import { son } from '../sound.ts';
import { CarteDefi } from '../ui/Carte.tsx';
import { Btn, Joueur, Solde, Titre, toast, useGlisse, useNow } from '../ui/commun.tsx';
import type { Ctx } from './Partie.tsx';
import { Logo } from './Accueil.tsx';

export function Intro({ room, g }: Ctx) {
  return (
    <div className="intro">
      <Logo />
      <div className="intro-duo"><Marto pose="annonce" /><p className="parole">Bienvenue ! {g.totalRounds} manches, 1 000 pièces chacun. Le plus riche rafle tout.</p></div>
      <ul className="defile">{room.players.map((p, i) => <li key={p.id} style={{ animationDelay: `${0.7 + i * 0.12}s` }}><Avatar id={p.avatar} /><b>{p.name}</b></li>)}</ul>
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
      {e === 'jackpot' && <Solde v={RULES.jackpotReward} className="geant" />}
    </div>
  );
}

export function Annonce({ g }: Ctx) {
  const c = g.challenge!;
  return <div className="annonce"><CarteDefi c={c} />{c.hidden && <p className="note">Une carte Espion permet de le découvrir avant de miser.</p>}</div>;
}

// ─────────────────────────────── Enchères ───────────────────────────────

export function Encheres(ctx: Ctx) {
  const { g, me, qui, ecran } = ctx;
  const a = g.auction!, c = g.challenge!;
  const now = useNow(200);
  const [perso, setPerso] = useState(false);
  const [aveugle, setAveugle] = useState(c.minBid);
  const chef = qui(a.leaderId);
  const passe = me && a.passed.includes(me.id), exclu = me && !a.eligible.includes(me.id), tete = me && a.leaderId === me.id;
  const bloque = me ? Math.max(0, (a.blocked[me.id] ?? 0) - now) : 0;
  const base = a.current || c.minBid;
  const mises = a.current ? RULES.quickRaises.map((r) => base + r) : [base, base + 50, base + 100];
  const bid = (amount: number) => { net.send({ t: 'bid', round: g.round, amount }); setPerso(false); };
  const passer = () => { son.play('passe'); net.send({ t: 'pass', round: g.round }); };
  const solde = me?.balance ?? 0;
  const min = Math.max(a.current + 1, c.minBid);
  const maMise = a.mine;

  return (
    <div className="encheres">
      <CarteDefi c={c} mini={!ecran} />
      <section className={`mise-actuelle ${chef ? 'active' : ''} ${tete ? 'mienne' : ''}`} key={a.current}>
        {a.blind ? <><Icone id="aveugle" /><div><span>Mises secrètes</span><strong>{a.bidders.length ? `${a.bidders.length} scellée${a.bidders.length > 1 ? 's' : ''}` : 'Aucune'}</strong></div></>
          : chef ? <><Avatar id={chef.avatar} /><div><span>{tete ? 'Tu es en tête' : `${chef.name} mène`}</span><strong><Piece />{coins(a.current)}</strong></div></>
            : <><Marto pose="annonce" /><div><span>Qui ouvre le bal ?</span><strong><Piece />{coins(c.minBid)}</strong></div></>}
      </section>
      {ecran && !a.blind && <ul className="historique">{[...a.history].reverse().slice(0, 5).map((b) => <li key={b.at + b.id}><Avatar id={qui(b.id)?.avatar ?? 'bombe'} /><b>{qui(b.id)?.name}</b><span>{coins(b.amount)}</span></li>)}</ul>}

      {me && !ecran && <section className="pupitre">
        {exclu ? <p className="etat">Cette manche est réservée aux derniers du classement.</p>
          : passe ? <p className="etat">Tu as passé. Regarde-les se ruiner.</p>
            : a.blind ? (a.mine ? <p className="etat scelle"><Icone id="cadenas" />Mise secrète scellée : <b>{coins(a.mine)}</b></p> : <>
              <div className="cadran"><Btn ton="violet" className="petit" aria-label="Baisser de 25" onClick={() => setAveugle((v) => Math.max(c.minBid, v - 25))}>−25</Btn><output><Piece />{coins(aveugle)}</output><Btn ton="violet" className="petit" aria-label="Monter de 25" onClick={() => setAveugle((v) => Math.min(solde, v + 25))}>+25</Btn></div>
              <div className="rapides basses">{[50, 100, 250].map((r) => <Btn key={r} ton="violet" className="petit" onClick={() => setAveugle((v) => Math.min(solde, v + r))}>+{r}</Btn>)}</div>
              <div className="secondaires sceller"><Btn disabled={solde < c.minBid || aveugle > solde} onClick={() => bid(aveugle)}>Sceller ma mise</Btn><Btn ton="nuit" muet onClick={passer}>Passer</Btn></div></>)
              : perso ? <MisePerso min={min} max={solde} onBid={bid} onClose={() => setPerso(false)} />
                : <>
                  <div className={`rapides ${bloque > 0 ? 'gele' : ''}`}>
                    {mises.map((m, i) => <Btn key={i} muet disabled={m > solde || !!tete || bloque > 0} onClick={() => bid(m)}><b>{a.current ? `+${RULES.quickRaises[i]}` : coins(m)}</b>{a.current > 0 && <small>{coins(m)}</small>}</Btn>)}
                    {bloque > 0 && <p className="gel"><Icone id="blocage" />Bloqué {Math.ceil(bloque / 1000)} s</p>}
                  </div>
                  <div className="secondaires">
                    <Btn ton="violet" disabled={solde < min || !!tete || bloque > 0} onClick={() => setPerso(true)}>Autre mise</Btn>
                    <Btn ton="nuit" muet disabled={!!tete} onClick={passer}>Passer</Btn>
                  </div>
                  {solde < min && !tete && <p className="etat">Trop cher pour toi, cette fois.</p>}
                  {tete ? <p className="engage">Réussi : +{coins(c.reward)} ou plus. Raté : −{coins(a.current)}.</p> : maMise > 0 && <p className="engage">Déjà engagé : {sideStake(maMise)} pièces, à gagner ou à perdre.</p>}
                </>}
      </section>}
      {!me && !ecran && <p className="note">Tu regardes la partie.</p>}
    </div>
  );
}

function MisePerso({ min, max, onBid, onClose }: { min: number; max: number; onBid: (n: number) => void; onClose: () => void }) {
  const [v, setV] = useState('');
  const n = Number(v);
  return (
    <form className="mise-perso" onSubmit={(e) => { e.preventDefault(); if (n < min) toast(`Il faut au moins ${coins(min)}.`); else if (n > max) toast(`Tu n’as que ${coins(max)} pièces.`); else onBid(n); }}>
      <input className="champ" autoFocus inputMode="numeric" value={v} onChange={(e) => setV(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder={`${min} à ${max}`} aria-label="Ma mise" autoComplete="off" enterKeyHint="done" />
      <div><Btn ton="nuit" type="button" onClick={onClose}>Retour</Btn><Btn type="submit" muet>Miser</Btn><Btn ton="orange" type="button" muet onClick={() => onBid(max)}>Tapis {coins(max)}</Btn></div>
    </form>
  );
}

export function Adjuge({ g, qui, me }: Ctx) {
  const w = qui(g.performerId);
  if (!w) return <div className="adjuge rate"><Marto pose="triste" /><Titre as="h1">Personne ?</Titre><p className="ev-texte">Défi passé. Quelle bande de prudents.</p></div>;
  return (
    <div className="adjuge">
      <div className="frappe"><Eclat /><Socle /><Marteau /></div>
      <Titre as="h1">{w.id === me?.id ? 'C’est pour toi !' : 'Adjugé !'}</Titre>
      <div className="gagnant"><Avatar id={w.avatar} /><div><b>{w.name}</b><span>remporte le défi pour</span></div><Solde v={g.bid} className="geant" /></div>
      {g.auction?.blind && <ul className="revele">{[...g.auction.history].sort((a, b) => b.amount - a.amount).map((b) => <li key={b.id}><Avatar id={qui(b.id)?.avatar ?? 'bombe'} />{coins(b.amount)}</li>)}</ul>}
    </div>
  );
}

// ─────────────────────────────── Défi ───────────────────────────────

const AVANT: Record<string, string> = {
  quiz: 'Les questions s’affichent au top départ.', text: 'La question s’affiche au top départ.', estimate: 'La question s’affiche au top départ.', order: 'La liste s’affiche au top départ.',
  drawGuess: 'Tu découvriras le mot au top départ. Interdit d’écrire des lettres ou de parler.', consensus: 'Une question va être posée au groupe : devine qui sera le plus cité.',
};
const Enjeu = ({ g }: { g: GameView }) => (
  <div className="enjeu">{g.stakes && <><span>Réussi <b>+{coins(g.stakes.win)}</b></span><span>Raté <b className="moins">−{coins(g.stakes.lose)}</b></span></>}
    {(['insured', 'doubled'] as const).map((k) => g[k] && <em key={k}><Icone id={k === 'insured' ? 'assurance' : 'double'} />{POWERS[k === 'insured' ? 'assurance' : 'double'].label}</em>)}{g.bonusMs > 0 && <em><Icone id="temps" />+10 s</em>}</div>
);

/** Rappel aux enchérisseurs battus : ils ont eux aussi quelque chose à gagner ou à perdre. */
const MonPari = ({ g }: { g: GameView }) => (g.side ? <p className="mon-pari">Tu as enchéri : <b>−{g.side}</b> si le défi réussit, <b>+{g.side}</b> s’il rate.</p> : null);

export function Preparation({ room, g, me, qui, ecran }: Ctx) {
  const c = g.challenge!, moi = g.performerId === me?.id, w = qui(g.performerId), foe = qui(g.opponentId);
  const oral = c.kind === 'oral' || c.kind === 'duelOral';
  return (
    <div className="preparation">
      {moi ? <Titre as="h1">À toi de jouer !</Titre> : <Titre as="h1">{w?.name} se prépare</Titre>}
      <CarteDefi c={c} corps={c.instructions ?? c.brief} mini />
      <Enjeu g={g} />
      {c.duel && (moi && !ecran && !foe ? <div className="adversaires"><p>Contre qui ?</p><div className="cibles-joueurs">{room.players.filter((p) => p.id !== me?.id && p.connected).map((p) => <button type="button" key={p.id} onClick={() => { son.play('clic'); net.send({ t: 'opponent', id: p.id }); }}><Avatar id={p.avatar} /><b>{p.name}</b></button>)}</div></div>
        : <div className="versus"><Joueur p={w} /><i>VS</i>{foe ? <Joueur p={foe} /> : <div className="joueur"><span className="avatar"><Icone id="mystere" /></span><b>?</b></div>}</div>)}
      {moi && !ecran ? <>
        {(c.kind && AVANT[c.kind]) && <p className="note">{AVANT[c.kind]}</p>}
        {oral && room.settings.voice === 'appel' && <p className="note"><Icone id="appel" /> Active ton micro dans votre appel.</p>}
        <Btn className="grand" disabled={c.duel && !foe} onClick={() => net.send({ t: 'go' })}>C’est parti !</Btn>
      </> : <><MonPari g={g} />
        <p className="note">{foe?.id === me?.id && me ? 'Tiens-toi prêt : c’est toi l’adversaire !' : oral ? 'Ouvre bien les yeux et les oreilles : tu voteras ensuite.' : 'Ça commence dans un instant.'}</p></>}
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
        {g.draw && me && !moi && !ecran && <Proposer />}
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
      {r.outcome === 'battle' && r.scores ? <ol className="scores">{r.scores.slice(0, 8).map((s, i) => { const gain = r.payouts.find((p) => p.id === s.id && p.reason !== 'Coup de pouce'); return <li key={s.id} style={{ animationDelay: `${i * 0.1}s` }}><Avatar id={qui(s.id)?.avatar ?? 'bombe'} /><b>{qui(s.id)?.name}</b><span>{s.label}</span><em>{gain ? `+${gain.delta}` : '0'}</em></li>; })}</ol>
        : <div className="resultat-duo">{r.outcome === 'success' ? <Pepette /> : r.outcome === 'fail' ? <Pepette triste /> : <Marto pose="choc" />}
          <div>{w && <Joueur p={w} />}{r.outcome !== 'cancelled' && <Solde v={r.net} signe className={`geant ${r.net < 0 ? 'perte' : ''}`} />}</div></div>}
      {r.outcome === 'success' && <p className="note">Mise de {coins(r.bid)} récupérée, récompense {coins(r.net - r.pot)}{r.pot > 0 && <>, et {coins(r.pot)} pris aux autres</>}.</p>}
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
  const rang = (id: string, r: number) => (apres ? r : g.previousRanks[id] ?? r);
  const l = [...room.players].sort((a, b) => rang(a.id, a.rank) - rang(b.id, b.rank) || a.rank - b.rank);
  const ref = useGlisse(l.map((p) => p.id).join());
  return (
    <div className="classement">
      <Titre as="h1">{g.paused ? 'Pause !' : 'Classement'}</Titre>
      <ol ref={ref} className={l.length > 8 ? 'serre' : ''}>{l.map((p) => {
        const d = (g.previousRanks[p.id] ?? p.rank) - p.rank;
        return <li key={p.id} data-id={p.id} className={`${p.id === me?.id ? 'moi' : ''} r${p.rank}`}><i>{p.rank}</i><Avatar id={p.avatar} /><b>{p.name}</b><span className={`fleche ${d > 0 ? 'monte' : d < 0 ? 'descend' : ''}`}>{d ? `${d > 0 ? '▲' : '▼'}${Math.abs(d)}` : ''}</span><Solde v={p.balance} /></li>;
      })}</ol>
      {g.paused ? (me?.isHost ? <Btn className="grand" onClick={() => net.send({ t: 'pause', v: false })}>Reprendre</Btn> : <p className="note">L’hôte relancera la partie.</p>)
        : <p className="note">{g.pauseAsked ? 'Pause demandée par l’hôte.' : g.totalRounds - g.round === 1 ? 'Dernière manche !' : `Encore ${g.totalRounds - g.round} manches.`}</p>}
    </div>
  );
}

export function Podium({ room, g, me, qui, ecran }: Ctx) {
  const l = [...room.players].sort((a, b) => a.rank - b.rank);
  const premiers = l.filter((p) => p.rank === 1);
  const top = l.slice(0, 3), reste = l.slice(3);
  const ordre = [top[1], top[0], top[2]].filter((p) => p !== undefined);
  return (
    <div className="podium">
      <Titre as="h1">{premiers.length > 1 ? `${premiers.map((p) => p.name).join(' et ')} ex æquo !` : `${l[0]?.name} rafle tout !`}</Titre>
      <div className="marches">{ordre.map((p) => <div key={p.id} className={`marche p${p.rank}`}>{p.rank === 1 && <Icone id="couronne" className="sacre" />}<Avatar id={p.avatar} /><b>{p.name}</b><div className="bloc"><i>{p.rank}</i><Solde v={p.balance} /></div></div>)}</div>
      {reste.length > 0 && <ol className="reste">{reste.map((p) => <li key={p.id} className={p.id === me?.id ? 'moi' : ''}><i>{p.rank}</i><Avatar id={p.avatar} /><b>{p.name}</b><Solde v={p.balance} /></li>)}</ol>}
      {g.awards && g.awards.length > 0 && <ul className="prix">{g.awards.map((a) => <li key={a.title}><Avatar id={qui(a.id)?.avatar ?? 'bombe'} /><span><b>{a.title}</b>{qui(a.id)?.name}. {a.text}</span></li>)}</ul>}
      {!ecran && (me?.isHost ? <Btn className="grand collant" onClick={() => net.send({ t: 'again' })}>Rejouer ensemble</Btn> : <p className="note">L’hôte peut relancer une partie avec le même groupe.</p>)}
    </div>
  );
}
