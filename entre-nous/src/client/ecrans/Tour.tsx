/** Les étapes d'un tour, hors vote : manche, choix de la carte, lecture, règle surprise, décompte, verdict. */
import { useEffect, useRef, useState } from 'react';
import { ETAPES, FUITE, MANCHES, REACTIONS, SURPRISES, dureeRevelation, type Reaction } from '../../shared/config.ts';
import { podium } from '../../shared/classement.ts';
import type { JoueurVue, Vue } from '../../shared/protocol.ts';
import { de, liste, nVoix, pluriel, pourcent } from '../../shared/texte.ts';
import { Icone, Intensite, Tampon } from '../art/Icones.tsx';
import { Mascotte } from '../art/Mascotte.tsx';
import { net } from '../net.ts';
import { son } from '../son.ts';
import { Bouton, Chrono, Photo, Question, Rayons, useMaintenant } from '../ui/commun.tsx';
import { Podium } from '../ui/Podium.tsx';

export const joueur = (v: Vue, id: string | null | undefined): JoueurVue | undefined => v.joueurs.find((j) => j.id === id);
const nomLecteur = (v: Vue) => joueur(v, v.lecteurId)?.nom ?? 'Quelqu’un';

export function Manche({ v }: { v: Vue }) {
  const m = v.manche === null ? FUITE : MANCHES[v.manche]!;
  return (
    <div className="corps centre annonce-manche" key={m.nom}><Rayons n={16} />
      <div className="paquet" aria-hidden="true">{[0, 1, 2, 3, 4].map((i) => <i key={i} className="dos" style={{ '--i': i } as React.CSSProperties} />)}</div>
      <p className="numero">{v.manche === null ? 'Tour bonus' : `Manche ${v.manche + 1} sur 5`}</p><h2 className="titre geant">{m.nom}</h2><p className="mot">{m.mot}</p>
    </div>
  );
}

export function Choix({ v }: { v: Vue }) {
  const moi = v.moi, choix = moi?.choix, [pris, setPris] = useState<number | null>(null);
  // Si le message s'est perdu, on peut rechoisir.
  useEffect(() => { if (pris === null) return; const t = setTimeout(() => setPris(null), 2500); return () => clearTimeout(t); }, [pris]);
  if (!choix) return <Patience v={v} titre={`${nomLecteur(v)} prépare un mauvais coup…`} texte="Une carte est en train d’être choisie. Avec beaucoup trop de sourires." />;
  const seule = choix.length === 1;
  return (
    <div className="corps choix-carte"><div className="entete"><h2 className="titre geant">À toi de lire !</h2><p>{seule ? 'Il ne reste qu’une carte. Tu n’as plus qu’à la retourner.' : 'Choisis une carte. Personne d’autre ne verra la question.'}</p></div>
      <div className="main" data-n={choix.length}>{choix.map((c, i) => (
        <button key={i} type="button" className={`carte dos ${pris === i ? 'prise' : ''}`} style={{ '--i': i } as React.CSSProperties} disabled={pris !== null} onClick={() => { son.joue('carte'); setPris(i); net.envoyer({ t: 'choisir', tour: v.tour!.id, i }); }}>
          <span className="etiquette"><b>{c.categorie}</b><Intensite n={c.intensite} /></span></button>
      ))}</div>
      {seule && <div className="pied"><Bouton onClick={() => net.envoyer({ t: 'choisir', tour: v.tour!.id, i: 0 })}>Retourner la carte</Bouton></div>}
    </div>
  );
}

/** Écran d'attente des autres joueurs et de la TV : jamais la question. */
export function Patience({ v, titre, texte, children }: { v: Vue; titre: string; texte: string; children?: React.ReactNode }) {
  const l = joueur(v, v.lecteurId);
  return <div className="corps centre patience-tour"><Rayons n={16} /><div className="duo-mascotte"><Mascotte pose={v.phase === 'lecture' ? 'lecture' : 'dossier'} />{l && <Photo j={l} />}</div><h2 className="titre">{titre}</h2><p>{texte}</p>{l && !l.connecte && <p className="note">{l.nom} a décroché. Quelqu’un prendra le relais dans quelques secondes.</p>}{children}</div>;
}

/** Le joker, discret : personne ne saura qui l'a joué. */
export function Joker({ v }: { v: Vue }) {
  const [sur, set] = useState(false);
  if (!v.moi?.joker) return null;
  return sur
    ? <div className="confirme"><p>Passer cette question ? Ni podium ni gorgée, et personne ne saura que ça vient de toi.</p><div><Bouton genre="discret" onClick={() => set(false)}>Non</Bouton><Bouton id="joker-oui" onClick={() => net.envoyer({ t: 'joker', tour: v.tour!.id })}>Passer</Bouton></div></div>
    : <button type="button" className="lien joker" onClick={() => set(true)}><Icone n="joker" />Mon joker</button>;
}

export function Lecture({ v }: { v: Vue }) {
  const q = v.moi?.carte;
  if (!q) return <><Patience v={v} titre={`${nomLecteur(v)} te lit un dossier`} texte="Écoute bien. Le vote s’ouvre juste après." />{v.moi && <div className="pied"><Joker v={v} /></div>}</>;
  return (
    <><div className="corps lecture">
      <p className="consigne">{q.duo === 2 ? 'Et ce n’est pas fini. Lis la suite !' : 'Lis à voix haute, en les regardant dans les yeux.'}</p>
      <div className="retourne"><div className="face-dos dos" aria-hidden="true" /><Question q={q} /></div></div>
      <div className="pied"><Bouton id="ouvrir-vote" onClick={() => net.envoyer({ t: 'ouvrirVote', tour: v.tour!.id })}>Lancer les votes</Bouton><Joker v={v} /></div></>
  );
}

export function Surprise({ v }: { v: Vue }) {
  const s = v.tour!.surprise!, d = SURPRISES[s], avocat = joueur(v, v.tour!.avocatId);
  return (
    <div className={`corps centre surprise s-${s}`}><Rayons n={12} /><p className="numero">Règle surprise</p><span className="medaillon"><Icone n={s} /></span><h2 className="titre geant">{d.nom}</h2><p className="mot">{d.regle}</p>
      {avocat && <div className="designe"><Photo j={avocat} /><p>{avocat.id === v.moi?.id ? 'C’est toi, cher maître.' : `Maître ${avocat.nom}, préparez votre plaidoirie.`}</p></div>}</div>
  );
}

export function Decompte({ v }: { v: Vue }) {
  const t = useMaintenant(80, v.echeance !== null), reste = v.echeance === null ? v.duree : Math.max(0, v.echeance - t);
  const n = Math.min(3, Math.max(1, Math.ceil((reste / (v.duree || 1)) * 3)));
  useEffect(() => { son.joue('decompte'); }, [n]);
  return <div className="corps decompte">{v.tour?.question && <Question q={v.tour.question} />}<div className="compte"><b key={n}>{n}</b></div><p className="mot">Le jury a délibéré…</p></div>;
}

export function Passee({ v }: { v: Vue }) {
  return <div className="corps centre"><Mascotte pose="sueur" /><Tampon className="grand">SANS SUITE</Tampon><h2 className="titre">Question passée</h2><p>Quelqu’un a joué son joker. Les votes sont détruits, personne ne boit, et on ne cherche pas qui.</p>{v.moi && !v.moi.joker && <p className="note">Rappel : tu as déjà utilisé ton joker.</p>}</div>;
}

// ─────────── Verdict ───────────

/** Nombre de marches déjà dévoilées, déduit de l'horloge du serveur : tous les écrans avancent ensemble. */
export function useDevoile(v: Vue, n: number): number {
  const actif = v.phase === 'revelation' && v.echeance !== null, t = useMaintenant(90, actif);
  if (!actif) return v.phase === 'revelation' && v.echeance === null && !v.pause ? 0 : n;
  const echelle = v.duree / dureeRevelation(n), ecoule = (t - (v.echeance! - v.duree)) / (echelle || 1);
  return Math.max(0, Math.min(n, Math.floor((ecoule - ETAPES.avantPodium) / ETAPES.marche) + 1));
}

export function Verdict({ v }: { v: Vue }) {
  const r = v.tour!.resultat!, marches = podium(r.marches), vues = useDevoile(v, marches.length), fini = vues >= marches.length;
  const peutPasser = v.phase === 'defense' && !!v.moi && (v.moi.lecteur || v.moi.hote);
  const suite = v.tour!.question?.duo === 1 ? 'Question suivante' : 'Passer la main';
  const [envoye, setEnvoye] = useState(false);
  useEffect(() => { if (!envoye) return; const t = setTimeout(() => setEnvoye(false), 2000); return () => clearTimeout(t); }, [envoye]);
  useEffect(() => { if (!marches.length) son.joue('tampon'); }, []);
  // Sur un petit écran, le verdict ne doit pas rester caché sous les boutons.
  useEffect(() => { if (!fini || !v.moi) return; const t = setTimeout(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), v.phase === 'defense' ? 150 : 900); return () => clearTimeout(t); }, [fini, v.phase]);
  const passer = peutPasser && <Bouton id="passer" disabled={envoye} onClick={() => { setEnvoye(true); net.envoyer({ t: 'passerMain', tour: v.tour!.id }); }}>{suite}</Bouton>;
  const attente = v.phase === 'defense' && !peutPasser && v.moi && <p className="patience">{v.tour!.question?.duo === 1 ? `${nomLecteur(v)} enchaîne quand vous êtes prêts.` : `${nomLecteur(v)} passera la main.`}</p>;
  return (
    <>
      <div className="corps verdict">
        {v.tour!.question && <Question q={v.tour!.question} />}
        {marches.length ? <Podium marches={marches} vues={vues} joueurs={v.joueurs} /> : <div className="classee"><Mascotte pose="lecture" /><Tampon className="grand">CLASSÉE</Tampon></div>}
        {fini ? <Sentence v={v} /> : <p className="suspense" key={vues}>{['La marche la plus haute…', 'Deuxième marche…', 'Troisième marche…'][Math.min(2, marches.length - vues - 1)]}</p>}
      </div>
      {v.phase === 'defense' && v.moi && <div className="pied"><Chrono echeance={v.echeance} duree={v.duree} />{marches.length > 0 && <Reactions v={v} />}{passer}{attente}</div>}
      <Bulles v={v} />
    </>
  );
}

export function Sentence({ v }: { v: Vue }) {
  const t = v.tour!, r = t.resultat!, tete = r.marches[0], moi = v.moi?.id;
  if (!tete) return <div className="sentence" aria-live="assertive"><h2 className="titre geant" data-long={2}>Affaire classée.{' '}<br />Personne ne boit !</h2><p>{pluriel(r.blancs, 'abstention ou absence de réponse', 'abstentions ou absences de réponse')}. Le jury n’a rien à dire.</p></div>;
  const premiers = tete.ids.map((id) => joueur(v, id)).filter((j) => !!j), noms = premiers.map((j) => j.nom), cestMoi = tete.ids.includes(moi ?? ''), plusieurs = tete.ids.length > 1;
  const avocat = joueur(v, t.avocatId);
  const taille = noms.join('').length + (plusieurs ? 12 : 0);
  return (
    <div className="sentence" aria-live="assertive">
      {r.unanimite && <Tampon className="unanime">UNANIMITÉ</Tampon>}
      <h2 className={`titre geant ${cestMoi ? 'moi' : ''}`} data-long={cestMoi ? 0 : taille > 40 ? 3 : taille > 22 ? 2 : taille > 11 ? 1 : 0} id="verdict">
        {cestMoi ? <>C’est toi !{' '}<br />Une gorgée !</> : plusieurs ? <>{liste(noms)}{' '}<br />Une gorgée chacun !</> : <>{noms[0] ?? 'Affaire réglée'},{' '}<br />une gorgée !</>}</h2>
      <p className="score">{nVoix(tete.voix)}{plusieurs ? ' chacun' : ''} sur {r.exprimes} · {pourcent(tete.voix, r.exprimes)}</p>
      {cestMoi && plusieurs && <p>{`À égalité avec ${liste(noms.filter((_, i) => tete.ids[i] !== moi))}. Une gorgée chacun !`}</p>}
      {r.blancs > 0 && <p className="note">{pluriel(r.blancs, 'abstention ou absence de réponse', 'abstentions ou absences de réponse')}</p>}
      {t.prediction && <p className="encart-mini"><Icone n={t.surprise ?? 'oeil'} />{t.surprise === 'sniper' ? (t.prediction.sniper === null ? 'Le sniper n’a pas tiré.' : t.prediction.sniper ? `Dans le mille ! ${nomLecteur(v)} avait prédit le verdict.` : `Manqué. ${nomLecteur(v)} avait misé sur un autre nom.`) : t.prediction.lucides.length ? `Nombre de voix deviné pile : ${liste(t.prediction.lucides.map((id) => joueur(v, id)?.nom ?? '').filter(Boolean))}.` : 'Personne n’a deviné son nombre de voix.'}</p>}
      {t.bulletins && <ul className="publics">{t.bulletins.map((b) => <li key={b.de}><b>{joueur(v, b.de)?.nom}</b> → {b.pour ? joueur(v, b.pour)?.nom : 'abstention'}</li>)}</ul>}
      {v.phase === 'defense' && <div className="plaidoirie">
        <p>{v.echeance === null ? 'Le temps de parole est écoulé.' : avocat && !tete.ids.includes(avocat.id) ? (avocat.id === moi ? `À toi, maître : 20 secondes pour défendre ${liste(noms)}.` : `Maître ${avocat.nom} a 20 secondes pour défendre ${cestMoi ? 'ton cas' : liste(noms)}.`)
          : cestMoi ? (plusieurs ? 'Vous avez 20 secondes pour défendre votre réputation.' : 'Tu as 20 secondes pour défendre ta réputation.') : plusieurs ? 'La défense a 20 secondes.' : `La réputation ${de(noms[0] ?? '')} se joue maintenant : 20 secondes de défense.`}</p>{!v.moi && <Chrono echeance={v.echeance} duree={v.duree} />}</div>}
      <p className="note">Une seule gorgée, de ce qu’on veut. Eau et softs bienvenus, chacun peut passer.</p>
    </div>
  );
}

function Reactions({ v }: { v: Vue }) {
  const [pause, set] = useState(false);
  const dire = (r: Reaction) => { if (pause) return; son.joue('bulle'); net.envoyer({ t: 'reagir', tour: v.tour!.id, r }); set(true); setTimeout(() => set(false), 1300); };
  return <div className="reactions">{(Object.keys(REACTIONS) as Reaction[]).map((r) => <button key={r} type="button" className={r} disabled={pause} onClick={() => dire(r)}>{REACTIONS[r]}</button>)}</div>;
}

/** Réactions qui s'envolent, et l'appel au récit quand quelqu'un a un dossier. */
export function Bulles({ v }: { v: Vue }) {
  const [l, set] = useState<{ k: number; de: string; r: Reaction; x: number }[]>([]), [conteur, setConteur] = useState<string | null>(null), k = useRef(0);
  useEffect(() => {
    const f = (qui: string, r: Reaction) => {
      const b = { k: ++k.current, de: qui, r, x: Math.random() }; son.joue('bulle');
      set((a) => [...a.slice(-7), b]); setTimeout(() => set((a) => a.filter((x) => x.k !== b.k)), 2600);
      if (r === 'dossier') setConteur(qui);
    };
    net.surReaction.add(f); return () => { net.surReaction.delete(f); };
  }, []);
  useEffect(() => { if (!conteur) return; const t = setTimeout(() => setConteur(null), 6000); return () => clearTimeout(t); }, [conteur]);
  const c = joueur(v, conteur);
  return <div className="bulles" aria-live="polite">{c && <p className="conteur" key={conteur}>{c.id === v.moi?.id ? 'La parole est à toi. Raconte !' : `${c.nom} a un dossier. On t’écoute…`}</p>}
    {l.map((b) => { const j = joueur(v, b.de); return j && <div key={b.k} className={`bulle ${b.r}`} style={{ left: `${6 + b.x * 52}%` }}><Photo j={j} /><span>{REACTIONS[b.r]}</span></div>; })}</div>;
}
