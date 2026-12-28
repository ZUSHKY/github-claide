/** Le salon : tableau de fiches de suspects, invitation, réglages. */
import { useEffect, useState } from 'react';
import { DUREES, FORMATS, REGLE_GORGEE, REGLES } from '../../shared/config.ts';
import type { Reglages, Vue } from '../../shared/protocol.ts';
import { pluriel } from '../../shared/texte.ts';
import { Icone, Tampon } from '../art/Icones.tsx';
import { net, useNet } from '../net.ts';
import { son } from '../son.ts';
import { Bouton, Dialogue, Nom, Photo, Qr } from '../ui/commun.tsx';

const sansProtocole = (u: string) => u.replace(/^https?:\/\//, '');
async function copier(texte: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(texte); return true; } catch {
    // Page ouverte sans HTTPS (test sur le même Wi-Fi) : la méthode d'avant.
    const z = document.createElement('textarea'); z.value = texte; z.style.position = 'fixed'; z.style.opacity = '0'; (document.querySelector('dialog[open]') ?? document.body).append(z); z.select();
    const ok = document.execCommand('copy'); z.remove(); return ok;
  }
}
export function useCopie() {
  const [fait, set] = useState(false);
  useEffect(() => { if (!fait) return; const t = setTimeout(() => set(false), 2000); return () => clearTimeout(t); }, [fait]);
  return [fait, (t: string) => void copier(t).then(set)] as const;
}

export function Invitation({ v, fermer }: { v: Vue; fermer: () => void }) {
  const { base } = useNet(), lien = `${base}/j/${v.code}`, tv = `${base}/tv/${v.code}`;
  const [copie, copierLien] = useCopie(), [copieTv, copierTv] = useCopie();
  return (
    <Dialogue titre={v.phase === 'salon' ? 'Fais scanner ce code' : 'Écran TV'} fermer={fermer} classe="plein">
      {v.phase === 'salon' && <><Qr texte={lien} /><p className="grand-code" aria-label={`Code ${v.code}`}>{v.code}</p><p className="adresse">{sansProtocole(lien)}</p>
        {/\/\/(localhost|127\.)/.test(base) && <p className="erreur">Cette adresse ne marche que sur cet appareil. Ouvre le jeu avec l’adresse réseau de la machine.</p>}
        <Bouton genre="creme" icone={copie ? 'coche' : 'copier'} onClick={() => copierLien(lien)}>{copie ? 'Lien copié' : 'Copier le lien'}</Bouton></>}
      <div className="encart"><h3><Icone n="tv" /> Sur une télé ou un ordinateur</h3><p>Facultatif. Ouvre <b>{sansProtocole(tv)}</b> : l’écran suit la partie sans rien révéler et ne compte pas comme joueur.</p>
        <Bouton genre="discret" icone={copieTv ? 'coche' : 'copier'} onClick={() => copierTv(tv)}>{copieTv ? 'Lien TV copié' : 'Copier le lien TV'}</Bouton></div>
    </Dialogue>
  );
}

export function Salon({ v }: { v: Vue }) {
  const { base } = useNet(), moi = v.moi!, lien = `${base}/j/${v.code}`, manque = REGLES.joueursMin - v.joueurs.filter((j) => j.connecte).length;
  const [qr, setQr] = useState(false), [fiche, setFiche] = useState<string | null>(null), [dossiers, setDossiers] = useState(false), [copie, copierLien] = useCopie();
  const n = v.joueurs.length;
  useEffect(() => { if (n > 1) son.joue('carte'); }, [n]);
  const partager = async () => {
    const texte = `On t’attend pour « Ça reste entre nous ». Code du salon : ${v.code}`;
    if (navigator.share) { try { await navigator.share({ title: 'Ça reste entre nous', text: texte, url: lien }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; } }
    copierLien(lien);
  };
  const suspect = v.joueurs.find((j) => j.id === fiche);
  return (
    <>
      <div className="corps salon">
        <section className="invite">
          <div><span className="numero">Code du salon</span><p className="grand-code" id="code-salon">{v.code}</p></div>
          <button type="button" className="mini-qr" id="ouvrir-qr" aria-label="Afficher le QR code en grand" onClick={() => setQr(true)}><Qr texte={lien} /><span>Agrandir</span></button>
          <div className="duo"><Bouton icone="partager" onClick={() => void partager()}>Inviter</Bouton><Bouton genre="creme" icone={copie ? 'coche' : 'copier'} onClick={() => copierLien(lien)}>{copie ? 'Copié' : 'Lien'}</Bouton></div>
        </section>
        <h2 className="titre">{n < 2 ? 'Un seul suspect pour l’instant' : `${n} suspects`} <small>{n}/{REGLES.joueursMax}</small></h2>
        <ul className="suspects">
          {v.joueurs.map((j, i) => (
            <li key={j.id} className={j.connecte ? '' : 'absent'} style={{ '--i': i } as React.CSSProperties}>
              <button type="button" disabled={!moi.hote || j.id === moi.id} aria-label={moi.hote && j.id !== moi.id ? `Retirer ${j.nom}` : j.nom} onClick={() => setFiche(j.id)}>
                <Photo j={j} couche={j.connecte ? null : <Tampon>ABSENT</Tampon>} /><Nom>{j.nom}</Nom><small>{[j.id === v.hoteId && 'Hôte', j.id === moi.id && 'Toi'].filter(Boolean).join(' · ') || `Suspect ${i + 1}`}</small>
              </button>
            </li>
          ))}
          {Array.from({ length: Math.max(0, REGLES.joueursMin - n) }, (_, i) => <li key={`v${i}`} className="vide"><span className="photo">?</span><small>Place libre</small></li>)}
        </ul>
        <section className="carnet"><h3><Icone n="verre" /> La règle de la gorgée</h3><p>{REGLE_GORGEE}</p></section>
        <ReglagesPartie v={v} />
        {v.reglages.balance && <section className="carnet"><h3><Icone n="balance" /> La balance</h3><p>Un vote peut exceptionnellement devenir public, seulement si tout le monde l’accepte. Ce sera annoncé avant de voter. Tu peux changer d’avis à tout moment.</p>
          <Interrupteur oui={moi.consent} change={(oui) => net.envoyer({ t: 'consent', oui })}>J’accepte les votes publics</Interrupteur><p className="note">{v.consentements} sur {n} {v.consentements > 1 ? 'acceptent' : 'accepte'}. Les noms restent cachés.</p></section>}
        {v.reglages.dossiers && <section className="carnet"><h3><Icone n="dossier" /> Fuite de dossier</h3><p>Glisse jusqu’à {REGLES.dossiersMax} questions anonymes, jouées avant la dernière manche. {v.nbDossiers > 0 && <b>{pluriel(v.nbDossiers, 'dossier déposé', 'dossiers déposés')}.</b>}</p>
          <Bouton genre="or" icone="dossier" id="mes-dossiers" onClick={() => setDossiers(true)}>{moi.dossiers.length ? `Mes dossiers (${moi.dossiers.length})` : 'Écrire une question'}</Bouton></section>}
      </div>
      <div className="pied">{moi.hote
        ? <Bouton id="lancer" disabled={manque > 0} onClick={() => net.envoyer({ t: 'lancer' })}>{manque > 0 ? `Encore ${pluriel(manque, 'personne')}` : 'Lancer la partie'}</Bouton>
        : <p className="patience">{`${v.joueurs.find((j) => j.id === v.hoteId)?.nom ?? 'L’hôte'} lancera la partie. Sers-toi un verre.`}</p>}</div>
      {qr && <Invitation v={v} fermer={() => setQr(false)} />}
      {suspect && <Dialogue titre={suspect.nom} fermer={() => setFiche(null)}><Photo j={suspect} /><p>Retirer {suspect.nom} du salon ? Cette personne ne pourra plus y revenir.</p><Bouton onClick={() => { net.envoyer({ t: 'exclure', id: suspect.id }); setFiche(null); }}>Retirer du salon</Bouton></Dialogue>}
      {dossiers && <Dossiers v={v} fermer={() => setDossiers(false)} />}
    </>
  );
}

function Interrupteur({ oui, change, children, disabled }: { oui: boolean; change: (o: boolean) => void; children: React.ReactNode; disabled?: boolean }) {
  return <button type="button" role="switch" aria-checked={oui} disabled={disabled} className="interrupteur" onClick={() => { son.joue('clic'); change(!oui); }}><span>{children}</span><i /></button>;
}

function ReglagesPartie({ v }: { v: Vue }) {
  const r = v.reglages, hote = v.moi!.hote, regle = (x: Partial<Reglages>) => net.envoyer({ t: 'reglages', r: x });
  if (!hote) return (
    <section className="carnet"><h3>Le programme</h3><ul className="programme">
      <li><b>{r.format}</b> questions en 5 manches</li><li><b>{r.duree} s</b> pour voter</li>
      <li>Règles surprises : <b>{r.surprises ? 'oui' : 'non'}</b></li><li>Votes publics si tout le monde accepte : <b>{r.balance ? 'oui' : 'non'}</b></li><li>Questions du groupe : <b>{r.dossiers ? 'oui' : 'non'}</b></li></ul></section>
  );
  return (
    <section className="carnet"><h3>Le programme</h3>
      <fieldset className="choix"><legend>Nombre de questions</legend>{FORMATS.map((f) => <button key={f} type="button" data-format={f} aria-pressed={f === r.format} onClick={() => regle({ format: f })}><b>{f}</b></button>)}</fieldset>
      <fieldset className="choix"><legend>Secondes pour voter</legend>{DUREES.map((d) => <button key={d} type="button" data-duree={d} aria-pressed={d === r.duree} onClick={() => regle({ duree: d })}><b>{d}</b></button>)}</fieldset>
      <Interrupteur oui={r.surprises} change={(surprises) => regle({ surprises })}>Règles surprises<small>Sniper, miroir, avocat du diable, toutes les 5 à 7 questions</small></Interrupteur>
      <Interrupteur oui={r.dossiers} change={(dossiers) => regle({ dossiers })}>Fuite de dossier<small>Vos propres questions, anonymes, en bonus</small></Interrupteur>
      <Interrupteur oui={r.balance && r.surprises} disabled={!r.surprises} change={(balance) => regle({ balance })}>La balance<small>De rares votes publics, si tout le monde accepte</small></Interrupteur>
    </section>
  );
}

function Dossiers({ v, fermer }: { v: Vue; fermer: () => void }) {
  const [l, set] = useState<string[]>(() => Array.from({ length: REGLES.dossiersMax }, (_, i) => v.moi!.dossiers[i] ?? ''));
  return (
    <Dialogue titre="Mes dossiers" fermer={fermer}>
      <p>Commence par « Qui parmi nous… ». Personne ne verra que ça vient de toi, pas même l’hôte.</p>
      {l.map((t, i) => <label key={i} className="champ"><span>Question {i + 1}</span><textarea rows={3} maxLength={REGLES.dossierLong} value={t} placeholder="Qui parmi nous…" onChange={(e) => set(l.map((x, k) => (k === i ? e.target.value : x)))} /><small>{t.length}/{REGLES.dossierLong}</small></label>)}
      <Bouton id="deposer" onClick={() => { if (net.envoyer({ t: 'dossiers', textes: l })) fermer(); }}>Déposer anonymement</Bouton>
    </Dialogue>
  );
}
