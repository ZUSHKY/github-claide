import { useState } from 'react';
import { AVATARS, AVATAR_LABELS, FORMATS, RULES, type FormatId, type AvatarId } from '../../shared/config.ts';
import { CODE_LENGTH, isCode, normalizeCode } from '../../shared/text.ts';
import type { Role } from '../../shared/protocol.ts';
import logo from '../assets/logo.webp';
import logoS from '../assets/logo-768.webp';
import { Avatar } from '../art/Avatar.tsx';
import { Icone } from '../art/Icone.tsx';
import { Marteau, Marto, Pepette, Piece } from '../art/Marto.tsx';
import { appel } from '../appel.ts';
import { aller } from '../route.ts';
import { son } from '../sound.ts';
import { place, profil } from '../store.ts';
import { Btn, Modale, ReglageSon, Titre, toast } from '../ui/commun.tsx';

export const Logo = ({ className = '' }: { className?: string }) => (
  <img className={`logo ${className}`} src={logo} srcSet={`${logoS} 768w, ${logo} 1536w`} sizes="(max-width: 700px) 92vw, 640px" width="1536" height="1024" alt="Les Enchères du Chaos" />
);

export function Accueil() {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [regles, setRegles] = useState(false);
  const [choix, setChoix] = useState(false);
  const last = place.last();

  async function creer(format: FormatId) {
    setBusy(true);
    try {
      const r = await appel(`/api/rooms?format=${format}`, { method: 'POST' });
      const j = (await r.json()) as { code?: string; error?: string };
      if (!j.code) throw new Error(j.error);
      aller(`/s/${j.code}`);
    } catch (e) { console.warn(e); toast('Impossible de joindre le serveur. Vérifie ta connexion et réessaie.'); setBusy(false); }
  }
  return (
    <main className="accueil">
      <div className="accueil-haut">
        <Logo className="entree" />
        <p className="slogan">Mise gros, bluffe bien, assume tes défis.</p>
      </div>
      <div className="accueil-scene" aria-hidden="true"><Marto pose="salut" /><Pepette /></div>
      <section className="accueil-actions">
        {last && <Btn ton="orange" className="grand" onClick={() => aller(`/s/${last}`)}>Reprendre la partie {last}</Btn>}
        <Btn className="grand" onClick={() => setChoix(true)}>Créer une salle</Btn>
        <form className="rejoindre" onSubmit={(e) => { e.preventDefault(); if (isCode(code)) aller(`/s/${code}`); else toast(`Le code comporte ${CODE_LENGTH} caractères.`); }}>
          <input value={code} onChange={(e) => setCode(normalizeCode(e.target.value))} placeholder="CODE" aria-label="Code de la salle" autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="go" />
          <Btn ton="violet" type="submit">Rejoindre</Btn>
        </form>
        <div className="accueil-bas">
          <button type="button" className="lien" onClick={() => setRegles(true)}>Comment on joue ?</button>
          <ReglageSon />
        </div>
      </section>
      {choix && <Modale titre={busy ? 'On ouvre la salle…' : 'Combien de manches ?'} onClose={() => setChoix(false)}>
        <ChoixFormat disabled={busy} onPick={(f) => void creer(f)} />
        <p className="note">Durée estimée, le temps de rire et de discuter. L’hôte peut encore changer dans le salon.</p>
      </Modale>}
      {regles && <Regles onClose={() => setRegles(false)} />}
    </main>
  );
}

/** Les quatre durées de partie, à la création de la salle comme dans les réglages. */
export function ChoixFormat({ value, disabled, onPick }: { value?: FormatId; disabled?: boolean; onPick: (f: FormatId) => void }) {
  return (
    <div className="choix formats">{(Object.keys(FORMATS) as FormatId[]).map((f) => (
      <button type="button" key={f} disabled={disabled} aria-pressed={value === f} aria-label={`${FORMATS[f].rounds} manches, ${FORMATS[f].about}`} onClick={() => { son.play('clic'); onPick(f); }}>
        <strong>{FORMATS[f].rounds}</strong><span>manches</span><small>{FORMATS[f].about}</small>
      </button>
    ))}</div>
  );
}

export function Regles({ onClose }: { onClose: () => void }) {
  return (
    <Modale titre="Comment on joue ?" onClose={onClose} className="regles">
      <ol>
        <li><span className="regle-img"><Icone id="mystere" /></span><p><b>Un défi apparaît.</b> Quiz, dessin, réflexes, impro… Chacun a sa récompense, et tout le monde commence avec 1 000 pièces.</p></li>
        <li><span className="regle-img"><Marteau /></span><p><b>Vingt secondes pour enchérir.</b> Le plus offrant remporte le défi. Les autres enchérisseurs engagent {RULES.sideRate * 100} % de leur mise : ils les gagnent si le défi rate, les perdent s’il réussit. Passer sans avoir misé ne coûte rien.</p></li>
        <li><span className="regle-img"><Piece /></span><p><b>Le gagnant s’exécute.</b> Réussi : il récupère sa mise, plus la récompense, plus l’engagement des autres. Raté : il perd sa mise. Le jeu juge les quiz et les mini-jeux, le public vote pour le reste.</p></li>
        <li><span className="regle-img"><Icone id="couronne" /></span><p><b>Le plus riche gagne.</b> Entre-temps : cartes bonus, défis mystères et événements qui renversent la table.</p></li>
      </ol>
      <p className="note">Pièces 100 % virtuelles. Aucun achat, aucun argent réel.</p>
    </Modale>
  );
}

/** Choix du pseudo et de l'avatar avant d'entrer dans une salle. */
export function Entree({ code, pris, enCours, onGo }: { code: string; pris: AvatarId[]; enCours: boolean; onGo: (role: Role, name: string, avatar: AvatarId) => void }) {
  const p = profil.get();
  const [name, setName] = useState(p?.name ?? '');
  const [avatar, setAvatar] = useState<AvatarId>(() => (p && !pris.includes(p.avatar) ? p.avatar : AVATARS.filter((a) => !pris.includes(a))[Math.floor(Math.random() * (AVATARS.length - pris.length))] ?? AVATARS[0]));
  return (
    <main className="entree-salle">
      <Titre as="h1">Salle {code}</Titre>
      <div className="moi"><Avatar id={avatar} key={avatar} /><span>{AVATAR_LABELS[avatar]}</span></div>
      <form onSubmit={(e) => { e.preventDefault(); const n = name.trim(); if (!n) { toast('Choisis un pseudo.'); return; } profil.set({ name: n, avatar }); onGo('player', n, avatar); }}>
        <input className="champ" value={name} maxLength={14} onChange={(e) => setName(e.target.value)} placeholder="Ton pseudo" aria-label="Ton pseudo" autoComplete="nickname" enterKeyHint="go" />
        <Btn className="grand" type="submit">{enCours ? 'Rejoindre la partie en cours' : 'Entrer'}</Btn>
        <GrilleAvatars value={avatar} pris={pris} onPick={setAvatar} />
        <div className="entree-autres">
          <button type="button" className="lien" onClick={() => onGo('spectator', '', avatar)}>Regarder sans jouer</button>
          <button type="button" className="lien" onClick={() => aller(`/tv/${code}`)}>Afficher sur une télé</button>
        </div>
      </form>
    </main>
  );
}
export function GrilleAvatars({ value, pris, onPick }: { value: AvatarId; pris: AvatarId[]; onPick: (a: AvatarId) => void }) {
  return (
    <div className="grille-avatars" role="radiogroup" aria-label="Avatar">
      {AVATARS.map((a) => <button key={a} type="button" role="radio" aria-checked={a === value} aria-label={AVATAR_LABELS[a]} disabled={pris.includes(a) && a !== value} onClick={() => onPick(a)}><Avatar id={a} /></button>)}
    </div>
  );
}
