/** Créer ou rejoindre : prénom, avatar, puis la partie elle-même. */
import { useEffect, useMemo, useState } from 'react';
import { FORMATS, NB_AVATARS, REGLES, type Format } from '../../shared/config.ts';
import type { Fin } from '../../shared/protocol.ts';
import { Icone } from '../art/Icones.tsx';
import { Mascotte } from '../art/Mascotte.tsx';
import { NOMS_SUSPECTS, Portrait } from '../art/Portrait.tsx';
import { api } from '../api.ts';
import { nouveauJeton, place, profil } from '../memoire.ts';
import { net, useNet } from '../net.ts';
import { aller } from '../route.ts';
import { Bouton, BoutonSon } from '../ui/commun.tsx';
import { Jeu } from './Jeu.tsx';

function Identite({ pris, titre, action, valider, avecFormat = false }: { pris: number[]; titre: string; action: string; valider: (nom: string, avatar: number, format: Format) => Promise<string | void> | void; avecFormat?: boolean }) {
  const avant = useMemo(() => profil.lire(), []);
  const [nom, setNom] = useState(avant?.nom ?? ''), [erreur, setErreur] = useState(''), [attente, setAttente] = useState(false), [format, setFormat] = useState<Format>(50);
  const [avatar, setAvatar] = useState(() => { const l = Array.from({ length: NB_AVATARS }, (_, i) => i).filter((i) => !pris.includes(i)); return avant && l.includes(avant.avatar) ? avant.avatar : l[Math.floor(Math.random() * l.length)] ?? 0; });
  const envoyer = async () => {
    const n = nom.trim();
    if (!n) { setErreur('Il nous faut un prénom pour le dossier.'); document.getElementById('prenom')?.focus(); return; }
    if (attente) return;
    setAttente(true); setErreur('');
    profil.ecrire({ nom: n, avatar });
    const e = await valider(n, avatar, format);
    if (e) { setErreur(e); setAttente(false); }
  };
  return (
    <main className="ecran identite">
      <header className="barre"><button type="button" className="rond" aria-label="Retour" onClick={() => aller('/', true)}><Icone n="retour" /></button><BoutonSon /></header>
      <form className="corps" onSubmit={(e) => { e.preventDefault(); void envoyer(); }}>
        <div className="fiche-id">
          <span className="photo grande"><Portrait n={avatar} titre={NOMS_SUSPECTS[avatar]} /></span>
          <div><span className="numero">Fiche de suspect</span><h2 className="titre">{titre}</h2>
            <label><span>Ton prénom</span><input id="prenom" value={nom} maxLength={REGLES.nomMax} autoComplete="given-name" enterKeyHint="done" placeholder="Prénom" onChange={(e) => { setNom(e.target.value); setErreur(''); }} /></label></div>
        </div>
        <p className="erreur" role="alert">{erreur}</p>
        <fieldset className="avatars"><legend>Ta photo d’identité</legend>
          {Array.from({ length: NB_AVATARS }, (_, i) => <button key={i} type="button" className="photo" aria-label={NOMS_SUSPECTS[i]} aria-pressed={avatar === i} disabled={pris.includes(i)} onClick={() => setAvatar(i)}><Portrait n={i} /></button>)}
        </fieldset>
        {avecFormat && <fieldset className="choix"><legend>Nombre de questions</legend>{FORMATS.map((f) => <button key={f} type="button" aria-pressed={f === format} onClick={() => setFormat(f)}><b>{f}</b></button>)}</fieldset>}
        <div className="pied"><Bouton type="submit" id="valider" disabled={attente}>{attente ? 'Un instant…' : action}</Bouton></div>
      </form>
    </main>
  );
}

export const Creer = () => <Identite pris={[]} titre="Tu ouvres le dossier" action="Ouvrir le salon" avecFormat valider={async (nom, avatar, format) => {
  const jeton = nouveauJeton(), r = await api.creer(jeton, format);
  if (!r.ok) return r.erreur;
  place.ecrire(r.d.code, jeton);
  net.ouvrir(r.d.code, 'joueur', jeton, nom, avatar);
  // Remplace l'écran de création : un retour arrière ramène à l'accueil, pas à un deuxième salon.
  aller(`/j/${r.d.code}`, true);
}} />;

const FINS: Record<Fin, { titre: string; texte: string }> = {
  introuvable: { titre: 'Dossier introuvable', texte: 'Ce salon n’existe pas, ou plus. Redemande le code à la personne qui l’a créé.' },
  complet: { titre: 'Banc des accusés complet', texte: `Ce salon a déjà ses ${REGLES.joueursMax} joueurs.` },
  lancee: { titre: 'Audience en cours', texte: 'La partie a déjà commencé. Tu peux la suivre en spectateur, ou attendre la prochaine.' },
  exclu: { titre: 'Expulsé de la salle', texte: 'L’hôte t’a retiré de la partie.' },
  quitte: { titre: 'Tu as quitté la partie', texte: 'Ton secret part avec toi.' },
  ailleurs: { titre: 'Partie ouverte ailleurs', texte: 'Tu joues dans un autre onglet ou sur un autre appareil.' },
  bloque: { titre: 'Doucement, détective', texte: 'Trop de codes erronés depuis cette connexion. Réessaie dans quelques minutes.' },
  inconnu: { titre: 'On ne te connaît pas', texte: 'Rejoins le salon avec un prénom.' },
};
export function EcranFin({ raison, code }: { raison: Fin; code: string }) {
  const f = FINS[raison];
  return (
    <main className="ecran message"><div className="corps centre"><Mascotte pose="sueur" /><h2 className="titre">{f.titre}</h2><p>{f.texte}</p>
      <div className="pied">{raison === 'lancee' && <Bouton genre="creme" icone="oeil" onClick={() => aller(`/tv/${code}`, true)}>Regarder la partie</Bouton>}{raison === 'ailleurs' && <Bouton onClick={() => location.reload()}>Reprendre ici</Bouton>}<Bouton genre={raison === 'ailleurs' ? 'creme' : 'plein'} onClick={() => aller('/', true)}>Retour à l’accueil</Bouton></div>
    </div></main>
  );
}
export const Attente = ({ texte }: { texte: string }) => <main className="ecran message"><div className="corps centre"><Mascotte pose="lecture" /><p>{texte}</p></div></main>;

export function Rejoindre({ code }: { code: string }) {
  const { vue, fin, statut } = useNet();
  const [etape, setEtape] = useState<'charge' | 'identite' | Fin | 'hors-ligne'>('charge'), [pris, setPris] = useState<number[]>([]), [essai, setEssai] = useState(0);
  useEffect(() => {
    // Déjà en route (salon tout juste créé) : ne rien relancer.
    if (net.lire().statut !== 'repos') return;
    const jeton = place.lire(code);
    if (jeton) { net.ouvrir(code, 'joueur', jeton); return; }
    let la = true;
    void api.resume(code).then((r) => {
      if (!la) return;
      if (!r.ok) setEtape(r.statut === 404 ? 'introuvable' : r.statut === 429 ? 'bloque' : 'hors-ligne');
      else if (!r.d.ouvert) setEtape('lancee'); else if (r.d.complet) setEtape('complet');
      else { setPris(r.d.pris); setEtape('identite'); }
    });
    return () => { la = false; };
  }, [code, essai]);
  if (vue?.moi) return <Jeu v={vue} />;
  // Une ancienne place que le serveur ne connaît plus : on redemande simplement un prénom.
  if (fin === 'inconnu') { return <Attente2 relance={() => { net.fermer(); setEtape('charge'); setEssai((x) => x + 1); }} />; }
  if (fin) return <EcranFin raison={fin} code={code} />;
  if (etape === 'hors-ligne') return <main className="ecran message"><div className="corps centre"><Mascotte pose="sueur" /><h2 className="titre">Pas de réseau</h2><Bouton onClick={() => { setEtape('charge'); setEssai(essai + 1); }}>Réessayer</Bouton></div></main>;
  if (statut !== 'repos' || etape === 'charge') return <Attente texte={statut === 'perdu' ? 'Connexion perdue, on te reconnecte…' : 'On ouvre le dossier…'} />;
  if (etape !== 'identite') return <EcranFin raison={etape} code={code} />;
  return <Identite pris={pris} titre={`Salon ${code}`} action="Rejoindre la partie" valider={(nom, avatar) => { net.ouvrir(code, 'joueur', nouveauJeton(), nom, avatar); }} />;
}
function Attente2({ relance }: { relance: () => void }) { useEffect(relance, []); return <Attente texte="On ouvre le dossier…" />; }
