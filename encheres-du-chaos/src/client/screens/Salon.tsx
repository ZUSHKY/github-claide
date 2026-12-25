import { useEffect, useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';
import { CATEGORIES, CATEGORY_IDS, FORMATS, DIFFICULTY, RULES, TEAMS, type CategoryId, type Difficulty } from '../../shared/config.ts';
import type { RoomView, VoiceMode } from '../../shared/protocol.ts';
import { Avatar } from '../art/Avatar.tsx';
import { Icone, type IconeId } from '../art/Icone.tsx';
import { Marto } from '../art/Marto.tsx';
import { net } from '../net.ts';
import { aller } from '../route.ts';
import { maison, place, profil, reglesLues } from '../store.ts';
import { Btn, Credits, Modale, ReglageSon, Titre, toast } from '../ui/commun.tsx';
import { Blason, enEquipes } from '../ui/camps.tsx';
import { Tutoriel } from './Tutoriel.tsx';
import { ChoixFormat, Regles, GrilleAvatars, Selfie } from './Accueil.tsx';

export const lienSalle = (code: string) => `${location.origin}/s/${code}`;
export function Qr({ code, className = '' }: { code: string; className?: string }) {
  const { d, n } = useMemo(() => {
    const q = qrcode(0, 'M'); q.addData(lienSalle(code)); q.make();
    const n = q.getModuleCount(); let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    return { d, n };
  }, [code]);
  return <svg className={`qr ${className}`} viewBox={`-4 -4 ${n + 8} ${n + 8}`} role="img" aria-label={`QR code pour rejoindre la salle ${code}`} shapeRendering="crispEdges"><rect x="-4" y="-4" width={n + 8} height={n + 8} fill="#fff" /><path d={d} fill="#1B1235" /></svg>;
}
export async function inviter(code: string) {
  const url = lienSalle(code);
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ title: 'Les Enchères du Chaos', text: `Rejoins ma salle ${code} !`, url }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url); toast('Lien copié !'); } catch { prompt('Copie ce lien :', url); }
}

const VOIX: { id: VoiceMode; label: string; texte: string; icone: IconeId }[] = [
  { id: 'ensemble', label: 'Même pièce', texte: 'Tous les défis, y compris à voix haute.', icone: 'salon' },
  { id: 'appel', label: 'En appel', texte: 'Lancez un appel à côté (WhatsApp, FaceTime, Discord…) : certains défis se jouent à voix haute.', icone: 'appel' },
  { id: 'muet', label: 'Sans se parler', texte: 'Les défis oraux sont retirés.', icone: 'bouche' },
];

export function Salon({ room }: { room: RoomView }) {
  const [vue, setVue] = useState<'qr' | 'reglages' | 'maison' | 'regles' | 'profil' | 'lancer' | 'options' | null>(null);
  /** Règles à parcourir avant d'être prêt (ou, pour l'hôte, avant de lancer). */
  const [tuto, setTuto] = useState<'pret' | 'lancer' | 'attente' | null>(null);
  const lit = tuto !== null || vue === 'regles';
  useEffect(() => { net.send({ t: 'reading', v: lit }); }, [lit]);
  const [cible, setCible] = useState<string | null>(null);
  const me = room.players.find((p) => p.id === room.you?.id);
  const hote = me?.isHost ?? false;
  const la = room.players.filter((p) => p.connected);
  const pasPrets = la.filter((p) => !p.ready);
  const s = room.settings;
  const pret = () => { if (!me!.ready && !reglesLues.get()) setTuto('pret'); else net.send({ t: 'ready', v: !me!.ready }); };
  const finTuto = () => {
    reglesLues.set();
    if (tuto === 'pret') net.send({ t: 'ready', v: true });
    if (tuto === 'lancer') demarrer();
    setTuto(null);
  };
  const lancer = () => {
    if (la.length < RULES.minPlayers) { if (reglesLues.get()) toast('Il faut au moins 2 joueurs. Partage le lien !'); else setTuto('attente'); return; }
    if (reglesLues.get()) demarrer(); else setTuto('lancer');
  };
  const demarrer = () => {
    if (pasPrets.length) setVue('lancer'); else net.send({ t: 'start' });
  };
  const vise = room.players.find((p) => p.id === cible);
  const carte = (p: (typeof room.players)[number]) => (
    <li key={p.id} className={`${p.connected ? '' : 'absent'} ${p.ready ? 'pret' : ''}`}>
      <button type="button" disabled={p.id !== me?.id && !hote} aria-label={p.id === me?.id ? 'Changer mon profil' : `Options pour ${p.name}`} onClick={() => (p.id === me?.id ? setVue('profil') : setCible(p.id))}>
        <Avatar id={p.avatar} />{p.isHost && <Icone id="couronne" className="insigne" />}
        <b>{p.name}</b><small>{!p.connected ? 'Hors ligne' : p.reading ? 'Lit les règles' : p.isHost ? 'Hôte' : p.ready ? 'Prêt' : 'Pas prêt'}</small>
      </button>
    </li>
  );
  return (
    <main className="salon">
      <section className="billet">
        <div><span>Code de salle</span><strong>{room.code}</strong></div>
        <div className="billet-actions">
          <Btn ton="violet" icone="qr" aria-label="Afficher le QR code" onClick={() => setVue('qr')} />
          <Btn ton="or" onClick={() => void inviter(room.code)}>Inviter</Btn>
        </div>
      </section>

      <section className="salon-joueurs">
        <header><Titre as="h2">Autour de la table</Titre><span className="jauge">{room.players.length}/{RULES.maxPlayers}</span></header>
        {enEquipes(room) ? <div className="equipes">{TEAMS.slice(0, s.teams).map((t, i) => {
          const membres = room.players.filter((p) => p.team === i);
          return (
            <section key={t.label} className={`equipe ton-${t.color}`}>
              <header><Blason team={i} /><b>{t.label}</b>{me && me.team !== i && <Btn ton="creme" className="petit" onClick={() => net.send({ t: 'team', team: i })}>Rejoindre</Btn>}</header>
              {membres.length ? <ul>{membres.map(carte)}</ul> : <p>Personne pour l’instant</p>}
            </section>
          );
        })}{hote && <Btn ton="nuit" onClick={() => net.send({ t: 'shuffle' })}>Mélanger les équipes</Btn>}</div>
          : <ul>
            {room.players.map(carte)}
            {room.players.length < 4 && Array.from({ length: 4 - room.players.length }, (_, i) => <li key={`v${i}`} className="vide"><button type="button" onClick={() => void inviter(room.code)} aria-label="Inviter un joueur"><span className="avatar"><Icone id="plus" /></span><b>Place libre</b></button></li>)}
          </ul>}
        {(room.screens > 0 || room.spectators > 0) && <p className="note">{room.screens > 0 && `${room.screens} écran${room.screens > 1 ? 's' : ''} partagé${room.screens > 1 ? 's' : ''} connecté${room.screens > 1 ? 's' : ''}. `}{room.spectators > 0 && `${room.spectators} spectateur${room.spectators > 1 ? 's' : ''}.`}</p>}
      </section>

      <section className="resume">
        <button type="button" onClick={() => hote && setVue('reglages')} disabled={!hote}>
          <span><b>{FORMATS[s.format].rounds} manches</b>{FORMATS[s.format].about}</span>
          <span><b>{enEquipes(room) ? `${s.teams} équipes` : 'Chacun pour soi'}</b>{s.categories.length === CATEGORY_IDS.length ? 'toutes catégories' : `${s.categories.length} catégories`}</span>
          <span><b>{VOIX.find((v) => v.id === s.voice)!.label}</b>{s.voice === 'appel' ? 'prévoir un appel' : s.voice === 'muet' ? 'sans oral' : 'tous les défis'}</span>
        </button>
        {hote && <div className="resume-actions">
          <Btn ton="nuit" onClick={() => setVue('reglages')}>Réglages</Btn>
          <Btn ton="nuit" onClick={() => setVue('maison')}>Nos défis {room.customs.length > 0 && <em>{room.customs.length}</em>}</Btn>
        </div>}
        {!hote && s.voice === 'appel' && <p className="note"><Icone id="appel" /> Lancez un appel vocal en parallèle : certains défis se jouent à voix haute.</p>}
      </section>

      <div className="pied">
        {!me ? <p className="note">Tu regardes la partie. L’hôte va bientôt la lancer.</p>
          : hote ? <Btn className="grand" onClick={lancer} aria-disabled={la.length < 2 && reglesLues.get()}>{la.length < 2 ? (reglesLues.get() ? 'En attente de joueurs' : 'Lire les règles en attendant') : pasPrets.length ? `Lancer (${pasPrets.length} pas prêt${pasPrets.length > 1 ? 's' : ''})` : 'Lancer la partie'}</Btn>
            : <Btn className="grand" ton={me.ready ? 'violet' : 'or'} onClick={pret}>{me.ready ? 'Prêt ! En attente de l’hôte' : 'Je suis prêt'}</Btn>}
        <div className="pied-liens"><button type="button" className="lien" onClick={() => setVue('regles')}>Comment on joue ?</button><button type="button" className="lien" onClick={() => setVue('options')}>Son et sortie</button></div>
      </div>

      {vue === 'qr' && <Modale titre="Rejoindre la salle" onClose={() => setVue(null)}><div className="bloc-qr"><Qr code={room.code} /><strong>{room.code}</strong><p>Scanne ce code avec l’appareil photo du téléphone.</p><Btn icone="partage" onClick={() => void inviter(room.code)}>Partager le lien</Btn><Btn ton="nuit" icone="tele" onClick={() => aller(`/tv/${room.code}`)}>Utiliser cet appareil comme télé</Btn></div></Modale>}
      {vue === 'options' && <Modale titre="Son et sortie" onClose={() => setVue(null)}><div className="pile"><ReglageSon /><p className="note">Par défaut, un seul appareil joue la musique : la télé, sinon le téléphone de l’hôte.</p><Credits /><Btn ton="orange" onClick={() => { net.send({ t: 'leave' }); place.drop(room.code); net.close(); aller('/'); }}>Quitter la salle</Btn></div></Modale>}
      {tuto && <Tutoriel settings={s} bouton={tuto === 'pret' ? 'J’ai compris, je suis prêt !' : tuto === 'lancer' ? 'J’ai compris, on y va !' : 'J’ai compris !'} onFini={finTuto} />}
      {vue === 'regles' && <Regles settings={s} onClose={() => setVue(null)} />}
      {vue === 'reglages' && <Reglages room={room} onClose={() => setVue(null)} />}
      {vue === 'maison' && <DefisMaison room={room} onClose={() => setVue(null)} />}
      {vue === 'profil' && me && <MonProfil room={room} onClose={() => setVue(null)} />}
      {vue === 'lancer' && <Modale titre="On n’attend personne ?" onClose={() => setVue(null)}><div className="centre"><Marto pose="choc" /><p>{pasPrets.map((p) => p.name).join(', ')} {pasPrets.length > 1 ? 'ne sont pas prêts' : 'n’est pas prêt'}.{pasPrets.some((p) => p.reading) && ' Il reste des règles à lire : laisse-leur une minute.'}</p><Btn className="grand" onClick={() => { setVue(null); net.send({ t: 'start' }); }}>Lancer quand même</Btn><Btn ton="nuit" onClick={() => setVue(null)}>Attendre</Btn></div></Modale>}
      {vise && <Modale titre={vise.name} onClose={() => setCible(null)}><div className="centre"><Avatar id={vise.avatar} className="gros" /><Btn ton="violet" disabled={!vise.connected} onClick={() => { net.send({ t: 'host', id: vise.id }); setCible(null); }}>Donner le rôle d’hôte</Btn>{enEquipes(room) && TEAMS.slice(0, s.teams).map((t, i) => i !== vise.team && <Btn key={t.label} ton="nuit" onClick={() => { net.send({ t: 'team', team: i, id: vise.id }); setCible(null); }}>Envoyer chez {t.label}</Btn>)}{vise.photo > 0 && <Btn ton="nuit" onClick={() => { net.send({ t: 'photoDel', id: vise.id }); setCible(null); }}>Retirer sa photo</Btn>}<Btn ton="orange" onClick={() => { net.send({ t: 'kick', id: vise.id }); setCible(null); }}>Retirer de la salle</Btn></div></Modale>}
    </main>
  );
}

function MonProfil({ room, onClose }: { room: RoomView; onClose: () => void }) {
  const me = room.players.find((p) => p.id === room.you!.id)!;
  const [name, setName] = useState(me.name);
  const [avatar, setAvatar] = useState(me.avatar);
  const [photo, setPhoto] = useState<string | null>(me.photo ? net.photoDe(me.avatar) : null);
  return (
    <Modale titre="Mon profil" onClose={onClose}>
      <form className="pile" onSubmit={(e) => { e.preventDefault(); net.send({ t: 'profile', name, avatar }); if (photo !== (me.photo ? net.photoDe(me.avatar) : null)) net.send({ t: 'photo', d: photo }); profil.set({ name: name.trim() || me.name, avatar, photo }); onClose(); }}>
        <input className="champ" value={name} maxLength={14} onChange={(e) => setName(e.target.value)} aria-label="Ton pseudo" />
        <div className="moi petit"><Avatar id={avatar} photo={photo} dessin={!photo} /></div>
        <Selfie photo={photo} onPhoto={setPhoto} />
        <GrilleAvatars value={photo ? null : avatar} pris={room.players.filter((p) => p !== me).map((p) => p.avatar)} onPick={(a) => { setAvatar(a); setPhoto(null); }} />
        <Btn type="submit" className="grand">Valider</Btn>
      </form>
    </Modale>
  );
}

function Reglages({ room, onClose }: { room: RoomView; onClose: () => void }) {
  const s = room.settings;
  const patch = (p: Partial<typeof s>) => net.send({ t: 'settings', patch: p });
  const cat = (c: CategoryId) => {
    const l = s.categories.includes(c) ? s.categories.filter((x) => x !== c) : [...s.categories, c];
    if (l.length) patch({ categories: l }); else toast('Garde au moins une catégorie.');
  };
  return (
    <Modale titre="Régler la partie" onClose={onClose}>
      <div className="reglages">
        <h4>Nombre de manches</h4>
        <ChoixFormat value={s.format} onPick={(f) => patch({ format: f })} />
        <h4>Mode</h4>
        <div className="choix quatre">{([['solo', 2, 'Solo', 'couronne'], ['equipes', 2, '2 équipes', 'duel'], ['equipes', 3, '3 équipes', 'amis'], ['equipes', 4, '4 équipes', 'battle']] as const).map(([mode, teams, label, icone]) => <button type="button" key={label} aria-pressed={s.mode === mode && (mode === 'solo' || s.teams === teams)} onClick={() => patch({ mode, teams })}><Icone id={icone} /><b>{label}</b></button>)}</div>
        <p className="note">{s.mode === 'solo' ? 'Chacun joue pour sa propre fortune.' : 'Chaque équipe partage une seule cagnotte. Au dessin, on devine pour les siens.'}</p>
        <h4>Vous jouez…</h4>
        <div className="choix trois">{VOIX.map((v) => <button type="button" key={v.id} aria-pressed={s.voice === v.id} onClick={() => patch({ voice: v.id })}><Icone id={v.icone} /><b>{v.label}</b></button>)}</div>
        <p className="note">{VOIX.find((v) => v.id === s.voice)!.texte}</p>
        <h4>Catégories <button type="button" className="lien" onClick={() => patch({ categories: s.categories.length === CATEGORY_IDS.length ? ['culture', 'rapidite', 'humour'] : [...CATEGORY_IDS] })}>{s.categories.length === CATEGORY_IDS.length ? 'En garder 3' : 'Toutes'}</button></h4>
        <div className="choix cats">{CATEGORY_IDS.map((c) => <button type="button" key={c} aria-pressed={s.categories.includes(c)} onClick={() => cat(c)}><Icone id={c} /><span>{CATEGORIES[c].label}</span></button>)}</div>
        <h4>Piment</h4>
        <label className="bascule large"><input type="checkbox" checked={s.powers} onChange={(e) => patch({ powers: e.target.checked })} /><i /><span><b>Cartes bonus</b>Vol, sabotage, miroir, blocage…</span></label>
        <label className="bascule large"><input type="checkbox" checked={s.events} onChange={(e) => patch({ events: e.target.checked })} /><i /><span><b>Événements</b>Toutes les 3 ou 4 manches, le chaos.</span></label>
        <label className="bascule large"><input type="checkbox" checked={s.missions} onChange={(e) => patch({ missions: e.target.checked })} /><i /><span><b>Missions secrètes</b>Un objectif caché chacun, révélé à la fin.</span></label>
        <Btn className="grand" onClick={onClose}>C’est réglé</Btn>
      </div>
    </Modale>
  );
}

function DefisMaison({ room, onClose }: { room: RoomView; onClose: () => void }) {
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [difficulty, setD] = useState<Difficulty>(2);
  const [seconds, setS] = useState(60);
  const gardes = maison.get().filter((g) => !room.customs.some((c) => c.title === g.title && c.text === g.text));
  const envoyer = (d: { title: string; text: string; difficulty: number; seconds: number }) => net.send({ t: 'customAdd', title: d.title, text: d.text, category: 'amis', difficulty: d.difficulty as Difficulty, seconds: d.seconds });
  return (
    <Modale titre="Nos défis maison" onClose={onClose}>
      <form className="pile" onSubmit={(e) => {
        e.preventDefault();
        const d = { title: title.trim(), text: text.trim(), category: 'amis', difficulty, seconds };
        if (d.title.length < 2 || d.text.length < 5) { toast('Donne un titre et une consigne.'); return; }
        if (envoyer(d)) { maison.set([...maison.get(), d]); setTitle(''); setText(''); toast('Défi ajouté !'); }
      }}>
        <p className="note">Écrivez vos propres défis : le public votera pour dire s’ils sont réussis. Ils sortiront en priorité.</p>
        <input className="champ" value={title} maxLength={40} onChange={(e) => setTitle(e.target.value)} placeholder="Titre (ex. : L’imitation de Mamie)" aria-label="Titre du défi" />
        <textarea className="champ" value={text} maxLength={240} rows={3} onChange={(e) => setText(e.target.value)} placeholder="Ce qu’il faut faire, en une ou deux phrases" aria-label="Consigne du défi" />
        <div className="choix trois">{([1, 2, 3] as const).map((d) => <button type="button" key={d} aria-pressed={difficulty === d} onClick={() => setD(d)}><b>{DIFFICULTY[d].label}</b><small>{DIFFICULTY[d].reward} pièces</small></button>)}</div>
        <div className="choix trois">{[30, 60, 120].map((x) => <button type="button" key={x} aria-pressed={seconds === x} onClick={() => setS(x)}><b>{x < 120 ? `${x} s` : '2 min'}</b></button>)}</div>
        <Btn type="submit" className="grand" icone="plus">Ajouter ce défi</Btn>
      </form>
      {room.customs.length > 0 && <><h4>Dans cette partie</h4><ul className="liste-maison">{room.customs.map((c) => <li key={c.id}><span><b>{c.title}</b>{c.text}</span><Btn ton="orange" className="petit" icone="non" aria-label={`Retirer ${c.title}`} onClick={() => net.send({ t: 'customDel', id: c.id })} /></li>)}</ul></>}
      {gardes.length > 0 && <><h4>Déjà écrits sur ce téléphone</h4><ul className="liste-maison">{gardes.map((c) => <li key={c.title + c.text}><span><b>{c.title}</b>{c.text}</span><Btn ton="violet" className="petit" icone="plus" aria-label={`Ajouter ${c.title}`} onClick={() => envoyer(c)} /></li>)}</ul></>}
    </Modale>
  );
}
