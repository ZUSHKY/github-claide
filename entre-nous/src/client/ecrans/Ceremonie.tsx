/** Fin de soirée : podium général, remise de prix, carte souvenir. */
import { useEffect, useState } from 'react';
import { ETAPES } from '../../shared/config.ts';
import { podium } from '../../shared/classement.ts';
import type { Vue } from '../../shared/protocol.ts';
import { liste, nVoix, pluriel } from '../../shared/texte.ts';
import { Icone, Tampon, Trophee } from '../art/Icones.tsx';
import { Mascotte } from '../art/Mascotte.tsx';
import { net } from '../net.ts';
import { son } from '../son.ts';
import { Bouton, Confettis, Nom, Photo, Rayons } from '../ui/commun.tsx';
import { Podium } from '../ui/Podium.tsx';
import { Souvenir } from './Souvenir.tsx';
import { joueur } from './Tour.tsx';

export function Ceremonie({ v }: { v: Vue }) {
  const p = v.palmares!, hote = v.moi?.hote, n = p.prix.length, fin = v.etape > n;
  const [souvenir, setSouvenir] = useState(false);
  useEffect(() => { if (v.etape > 0) son.joue(fin ? 'marteau' : 'triomphe'); }, [v.etape]);
  const suite = () => net.envoyer({ t: 'etape', n: v.etape + 1 });
  return (
    <>
      {v.etape === 0 ? <General v={v} /> : !fin ? <UnPrix key={v.etape} v={v} /> : <Bilan v={v} />}
      {v.moi && <div className="pied">
        {!fin ? (hote ? <Bouton id="etape" onClick={suite}>{v.etape === 0 ? (n ? 'Remettre les prix' : 'Conclure') : v.etape < n ? 'Prix suivant' : 'Clore l’audience'}</Bouton> : <p className="patience">{joueur(v, v.hoteId)?.nom} mène la cérémonie.</p>)
          : <><Bouton genre="or" icone="image" id="souvenir" onClick={() => setSouvenir(true)}>Ma carte souvenir</Bouton>{hote ? <Bouton id="rejouer" icone="relance" onClick={() => net.envoyer({ t: 'rejouer' })}>Rejouer avec le même groupe</Bouton> : <p className="patience">{joueur(v, v.hoteId)?.nom} peut relancer une partie.</p>}</>}
      </div>}
      {souvenir && <Souvenir v={v} fermer={() => setSouvenir(false)} />}
    </>
  );
}

function General({ v }: { v: Vue }) {
  const p = v.palmares!, marches = podium(p.classement), reste = p.classement.filter((m) => m.rang > 3);
  const [vues, set] = useState(0);
  useEffect(() => { if (vues >= marches.length) return; const t = setTimeout(() => set(vues + 1), vues ? ETAPES.marche : ETAPES.avantPodium); return () => clearTimeout(t); }, [vues, marches.length]);
  if (!marches.length) return <div className="corps centre"><Mascotte pose="lecture" /><h2 className="titre geant">Affaire classée</h2><p>Aucune voix de la soirée. Vous êtes irréprochables, ou très prudents.</p></div>;
  const premiers = marches[0]!.ids.map((id) => joueur(v, id)?.nom ?? '').filter(Boolean), cestMoi = marches[0]!.ids.includes(v.moi?.id ?? '');
  return (
    <div className="corps verdict general"><div className="entete"><p className="numero">{pluriel(p.questions, 'question jugée', 'questions jugées')} · {nVoix(p.voix)}</p><h2 className="titre geant">Podium général</h2></div>
      <Podium marches={marches} vues={vues} joueurs={v.joueurs} tampon="LÉGENDE" />
      {vues >= marches.length && <div className="sentence"><h2 className="titre" id="verdict-general">{cestMoi ? 'Personne n’a été plus soupçonné que toi.' : `${liste(premiers)} ${premiers.length > 1 ? 'remportent' : 'remporte'} la soirée.`}</h2>
        {reste.length > 0 && <ol className="suite">{reste.map((m) => m.ids.map((id) => <li key={id}><b>{m.rang}e</b> {joueur(v, id)?.nom}<span>{nVoix(m.voix)}</span></li>))}</ol>}</div>}
    </div>
  );
}
function UnPrix({ v }: { v: Vue }) {
  const p = v.palmares!.prix[v.etape - 1]!, gens = p.ids.map((id) => joueur(v, id)).filter((j) => !!j);
  return (
    <div className="corps centre prix"><Rayons n={16} /><Confettis n={24} /><p className="numero">Prix {v.etape} sur {v.palmares!.prix.length}</p><Trophee /><h2 className="titre geant">{p.titre}</h2><p className="motif">{p.motif}</p>
      <div className="gens" data-n={Math.min(9, gens.length)}>{gens.map((j) => <div className="laureat" key={j.id}><Photo j={j} /><Nom>{j.nom}</Nom></div>)}</div><Tampon>{p.valeur}</Tampon>{gens.length > 1 && <p className="note">Ex æquo. Le trophée ne se partage pas, débrouillez-vous.</p>}</div>
  );
}
function Bilan({ v }: { v: Vue }) {
  const p = v.palmares!;
  return (
    <div className="corps centre bilan"><Mascotte pose="marteau" /><h2 className="titre geant">L’audience est levée</h2><p>Ce qui s’est dit ici reste entre nous. Bonne année quand même !</p>
      {p.prix.length > 0 && <ul className="palmares">{p.prix.map((x) => <li key={x.cle}><Icone n="coche" /><b>{x.titre}</b><span>{liste(x.ids.map((id) => joueur(v, id)?.nom ?? '').filter(Boolean))}</span></li>)}</ul>}</div>
  );
}
