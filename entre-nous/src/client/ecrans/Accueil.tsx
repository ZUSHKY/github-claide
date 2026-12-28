import { useEffect, useState } from 'react';
import { nettoieCode } from '../../shared/texte.ts';
import { Icone, Tampon } from '../art/Icones.tsx';
import { Mascotte, Socle } from '../art/Mascotte.tsx';
import { api } from '../api.ts';
import { place } from '../memoire.ts';
import { aller } from '../route.ts';
import { Bouton, BoutonSon, Halo } from '../ui/commun.tsx';
import { Regles } from '../ui/Regles.tsx';

export const Logo = () => (
  <h1 className="logo" aria-label="Ça reste entre nous"><span aria-hidden="true">ÇA RESTE</span><span aria-hidden="true">ENTRE NOUS</span><Tampon className="confidentiel">CONFIDENTIEL</Tampon></h1>
);

/** La mascotte sur son plateau lumineux. */
export const Vedette = () => <div className="vedette"><Socle /><Mascotte pose="dossier" /></div>;

export function Accueil() {
  const [regles, setRegles] = useState(false), [reprise, setReprise] = useState<string | null>(null);
  useEffect(() => { const c = place.derniere(); if (c) void api.resume(c).then((r) => { if (r.ok) setReprise(c); else if (r.statut === 404) place.oublier(c); }); }, []);
  return (
    <main className="ecran accueil">
      <Halo />
      <header className="barre"><span className="mention">Édition réveillon 2027</span><BoutonSon /></header>
      <div className="affiche"><Logo /><Vedette /><p className="slogan">Des potes, des votes et beaucoup trop de dossiers.</p></div>
      <nav className="pied">
        {reprise && <Bouton genre="or" onClick={() => aller(`/j/${reprise}`)}>Reprendre la partie {reprise}</Bouton>}
        <Bouton id="creer" onClick={() => aller('/creer')}>Créer une partie</Bouton>
        <Bouton id="rejoindre" genre="creme" onClick={() => aller('/j')}>Rejoindre une partie</Bouton>
        <button type="button" className="lien" onClick={() => setRegles(true)}>Comment jouer ?</button>
        <small>De 3 à 16 joueurs, chacun son téléphone. Entre adultes consentants.</small>
      </nav>
      {regles && <Regles fermer={() => setRegles(false)} />}
    </main>
  );
}

export function SaisieCode() {
  const [code, setCode] = useState(''), [erreur, setErreur] = useState(''), [attente, setAttente] = useState(false);
  const verifier = async (c: string) => {
    if (c.length < 4 || attente) return;
    setAttente(true); setErreur('');
    const r = await api.resume(c);
    setAttente(false);
    if (r.ok) aller(`/j/${c}`, true); else { setErreur(r.erreur); setCode(''); }
  };
  return (
    <main className="ecran saisie">
      <header className="barre"><button type="button" className="rond" aria-label="Retour" onClick={() => aller('/', true)}><Icone n="retour" /></button><BoutonSon /></header>
      <form className="corps centre" onSubmit={(e) => { e.preventDefault(); void verifier(code); }}>
        <h2 className="titre">Le mot de passe ?</h2>
        <p>Les 4 chiffres affichés chez la personne qui a créé la partie.</p>
        <label className="code"><span className="sr">Code du salon</span>
          <input id="code" autoFocus inputMode="numeric" autoComplete="off" pattern="\d{4}" maxLength={4} value={code} aria-invalid={!!erreur} onChange={(e) => { const c = nettoieCode(e.target.value); setCode(c); if (c.length === 4) void verifier(c); }} />
          <span aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i} className={i === code.length ? 'ici' : ''}>{code[i] ?? ''}</i>)}</span>
        </label>
        <p className="erreur" role="alert">{erreur}</p>
        <Bouton type="submit" disabled={code.length < 4 || attente}>{attente ? 'On vérifie…' : 'Entrer'}</Bouton>
      </form>
    </main>
  );
}
