/** Carte souvenir au format story 1080 × 1920, dessinée sur l'appareil. Aucun détail des votes : seulement ses propres totaux. */
import { useEffect, useRef, useState } from 'react';
import type { Vue } from '../../shared/protocol.ts';
import { nVoix, pluriel } from '../../shared/texte.ts';
import { Mascotte } from '../art/Mascotte.tsx';
import { Portrait } from '../art/Portrait.tsx';
import { Bouton, Dialogue } from '../ui/commun.tsx';

const L = 1080, H = 1920, ENCRE = '#191516', CREME = '#FFF1D2', ROUGE = '#C62D32', OR = '#E7B653', BORDEAUX = '#591526';
async function image(svg: SVGElement, w: number, h: number): Promise<HTMLImageElement> {
  const c = svg.cloneNode(true) as SVGElement;
  c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); c.setAttribute('width', String(w)); c.setAttribute('height', String(h)); c.removeAttribute('class');
  const i = new Image();
  i.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(c))}`;
  await i.decode();
  return i;
}
/** Écrit en réduisant la taille jusqu'à tenir dans la largeur. */
function ecrire(g: CanvasRenderingContext2D, t: string, x: number, y: number, taille: number, max: number, police = '800 $px "Barlow Condensed", Impact, sans-serif') {
  let s = taille;
  do { g.font = police.replace('$', String(s)); s -= 2; } while (g.measureText(t).width > max && s > 16);
  g.fillText(t, x, y);
}
export async function dessiner(cv: HTMLCanvasElement, v: Vue, portrait: SVGElement, mascotte: SVGElement): Promise<void> {
  await Promise.all(['800 100px "Barlow Condensed"', '600 40px "DM Sans Variable"', '600 30px "IBM Plex Mono"'].map((f) => document.fonts.load(f, 'ÇAœ0'))).catch(() => {});
  const [ip, im] = await Promise.all([image(portrait, 460, 561), image(mascotte, 380, 351)]);
  const g = cv.getContext('2d')!, moi = v.joueurs.find((j) => j.id === v.moi!.id)!, p = v.palmares!;
  const place = p.classement.find((c) => c.ids.includes(moi.id)), titres = p.prix.filter((x) => x.ids.includes(moi.id)).map((x) => x.titre), couronnes = p.couronnes[moi.id] ?? 0;
  cv.width = L; cv.height = H;
  g.fillStyle = BORDEAUX; g.fillRect(0, 0, L, H);
  g.fillStyle = '#6b1c30';
  for (let i = 0; i < 20; i++) { const a = (i * Math.PI) / 10; g.beginPath(); g.moveTo(L / 2, 860); g.arc(L / 2, 860, 1700, a, a + Math.PI / 20); g.fill(); }
  g.textAlign = 'center';
  const ombre = (t: string, y: number, s: number, c: string) => { g.fillStyle = ENCRE; ecrire(g, t, 8, y + 9, s, 980); g.fillStyle = c; ecrire(g, t, 0, y, s, 980); };
  g.save(); g.translate(L / 2, 0); g.rotate(-0.045); ombre('ÇA RESTE', 215, 190, CREME); ombre('ENTRE NOUS', 385, 190, OR); g.restore();
  // Fiche ivoire
  g.save(); g.translate(L / 2, 1010); g.rotate(0.018);
  g.fillStyle = ENCRE; g.fillRect(-424, -526, 872, 1096); g.fillStyle = CREME; g.strokeStyle = ENCRE; g.lineWidth = 9; g.fillRect(-440, -545, 872, 1096); g.strokeRect(-440, -545, 872, 1096);
  g.fillStyle = ROUGE; ecrire(g, 'FICHE DE SUSPECT · RÉVEILLON 2027', -4, -482, 32, 780, '600 $px "IBM Plex Mono", monospace');
  g.fillStyle = ENCRE; g.fillRect(-222, -448, 460, 500); g.save(); g.beginPath(); g.rect(-236, -462, 460, 500); g.clip(); g.drawImage(ip, -236, -500); g.restore(); g.strokeRect(-236, -462, 460, 500);
  g.fillStyle = ENCRE; ecrire(g, moi.nom.toLocaleUpperCase('fr'), -4, 172, 150, 800);
  g.fillStyle = ROUGE; ecrire(g, place ? `Nº ${place.rang} de la soirée · ${nVoix(place.voix)}` : 'Casier vierge : aucune voix', -4, 246, 62, 800);
  g.fillStyle = ENCRE; ecrire(g, couronnes ? `${pluriel(couronnes, 'fois coupable', 'fois coupable')} en ${pluriel(p.questions, 'question')}` : `Jamais coupable en ${pluriel(p.questions, 'question')}`, -4, 300, 38, 800, '600 $px "DM Sans Variable", sans-serif');
  g.fillRect(-380, 332, 752, 5);
  const l = titres.slice(0, 3);
  if (!l.length) l.push('Témoin silencieux');
  l.forEach((t, i) => { g.fillStyle = i ? ENCRE : BORDEAUX; ecrire(g, `« ${t} »`, -4, 398 + i * 58, 56, 800); });
  g.restore();
  // Tampon
  g.save(); g.translate(806, 925); g.rotate(-0.26); g.strokeStyle = g.fillStyle = ROUGE; g.globalAlpha = 0.93; g.lineWidth = 11; g.strokeRect(-190, -62, 380, 124); ecrire(g, place?.rang === 1 ? 'LÉGENDE' : couronnes ? 'COUPABLE' : 'INNOCENT ?', 0, 34, 104, 350); g.restore();
  g.drawImage(im, 40, 1545);
  g.fillStyle = CREME; g.textAlign = 'left'; ecrire(g, 'Des potes, des votes', 450, 1720, 76, 580); ecrire(g, 'et beaucoup trop de dossiers.', 450, 1790, 76, 580);
}
export function Souvenir({ v, fermer }: { v: Vue; fermer: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null), src = useRef<HTMLDivElement>(null), [pret, setPret] = useState(false), [etat, setEtat] = useState('');
  const moi = v.joueurs.find((j) => j.id === v.moi!.id)!;
  useEffect(() => { const [p, m] = src.current!.querySelectorAll('svg'); dessiner(cv.current!, v, p!, m!).then(() => setPret(true), () => setEtat('Impossible de dessiner la carte sur cet appareil.')); }, []);
  const exporter = () => cv.current!.toBlob(async (b) => {
    if (!b) { setEtat('Impossible d’enregistrer la carte.'); return; }
    const f = new File([b], `ca-reste-entre-nous-${v.code}.png`, { type: 'image/png' });
    // Sur iPhone, la feuille de partage propose « Enregistrer l'image ».
    if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ files: [f] }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  }, 'image/png');
  return (
    <Dialogue titre="Ta carte souvenir" fermer={fermer} classe="plein">
      <canvas ref={cv} className="souvenir" width={L} height={H} role="img" aria-label={`Carte souvenir de ${moi.nom}`} data-pret={pret} />
      <div ref={src} hidden><Portrait n={moi.avatar} /><Mascotte pose="marteau" /></div>
      <p className="erreur" role="alert">{etat}</p><Bouton id="exporter" icone="partager" disabled={!pret} onClick={exporter}>Enregistrer ou partager</Bouton><p className="note">Aucun vote individuel n’y figure.</p>
    </Dialogue>
  );
}
