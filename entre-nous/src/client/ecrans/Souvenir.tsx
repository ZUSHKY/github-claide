/** Carte souvenir au format story 1080 × 1920, dessinée sur l'appareil. Aucun détail des votes : seulement ses propres totaux. */
import { useEffect, useRef, useState } from 'react';
import type { Vue } from '../../shared/protocol.ts';
import { nVoix, pluriel } from '../../shared/texte.ts';
import { imageMascotte } from '../art/Mascotte.tsx';
import { imagePortrait } from '../art/Portrait.tsx';
import { Bouton, Dialogue } from '../ui/commun.tsx';

const L = 1080, H = 1920, CREME = '#FFF4E6', OR = '#FFD583', ROSE = '#F7A8BF';
async function image(src: string): Promise<HTMLImageElement> { const i = new Image(); i.src = src; await i.decode(); return i; }
const TITRE = '700 $px Poppins, sans-serif', TEXTE = '700 $px "Nunito Variable", sans-serif', CHIFFRE = '700 $px "Space Grotesk", monospace';
/** Écrit en réduisant la taille jusqu'à tenir dans la largeur. */
function ecrire(g: CanvasRenderingContext2D, t: string, x: number, y: number, taille: number, max: number, police = TITRE) {
  let s = taille;
  do { g.font = police.replace('$', String(s)); s -= 2; } while (g.measureText(t).width > max && s > 16);
  g.fillText(t, x, y);
}
const degrade = (g: CanvasRenderingContext2D, y0: number, y1: number, ...c: string[]) => { const d = g.createLinearGradient(0, y0, 0, y1); c.forEach((x, i) => d.addColorStop(i / (c.length - 1), x)); return d; };
const lueur = (g: CanvasRenderingContext2D, x: number, y: number, r: number, c: string) => { const d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, c); d.addColorStop(1, 'transparent'); g.fillStyle = d; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
export async function dessiner(cv: HTMLCanvasElement, v: Vue): Promise<void> {
  const moi = v.joueurs.find((j) => j.id === v.moi!.id)!, p = v.palmares!;
  await Promise.all(['800 100px Poppins', '700 40px Poppins', '700 40px "Nunito Variable"', '700 30px "Space Grotesk"'].map((f) => document.fonts.load(f, 'ÇAœ0'))).catch(() => {});
  const [ip, im] = await Promise.all([image(imagePortrait(moi.avatar)), image(imageMascotte('marteau'))]);
  const g = cv.getContext('2d')!, place = p.classement.find((c) => c.ids.includes(moi.id)), titres = p.prix.filter((x) => x.ids.includes(moi.id)).map((x) => x.titre), couronnes = p.couronnes[moi.id] ?? 0;
  cv.width = L; cv.height = H;
  g.fillStyle = degrade(g, 0, H, '#4B1124', '#7a1d3b', '#4a1128', '#210C1C'); g.fillRect(0, 0, L, H);
  lueur(g, L / 2, 800, 900, 'rgba(255,80,140,.38)');
  // Projecteur
  g.fillStyle = degrade(g, 0, 1000, 'rgba(255,190,190,.4)', 'rgba(255,140,160,0)'); g.beginPath(); g.moveTo(480, 0); g.lineTo(600, 0); g.lineTo(980, 1000); g.lineTo(100, 1000); g.fill();
  g.textAlign = 'center';
  const logo = (t: string, y: number, c: string) => { const f = '800 $px Poppins, sans-serif'; g.fillStyle = '#6b2337'; ecrire(g, t, 0, y + 13, 150, 960, f); g.fillStyle = '#8E3B4D'; ecrire(g, t, 0, y + 8, 150, 960, f); g.fillStyle = c; ecrire(g, t, 0, y, 150, 960, f); };
  g.save(); g.translate(L / 2, 0); g.rotate(-0.06); logo('ÇA RESTE', 220, '#FFF4DF'); logo('ENTRE NOUS', 370, '#FFD07C'); g.restore();
  // Carte
  g.save(); g.shadowColor = 'rgba(16,3,12,.6)'; g.shadowBlur = 60; g.shadowOffsetY = 24; g.fillStyle = degrade(g, 460, 1530, '#6a1a38', '#3f1026'); g.beginPath(); g.roundRect(100, 460, 880, 1090, 64); g.fill(); g.restore();
  g.strokeStyle = 'rgba(247,168,191,.5)'; g.lineWidth = 3; g.beginPath(); g.roundRect(100, 460, 880, 1090, 64); g.stroke();
  g.fillStyle = OR; ecrire(g, 'Fiche de suspect · Réveillon 2027', L / 2, 535, 34, 780, CHIFFRE);
  lueur(g, L / 2, 800, 330, 'rgba(255,205,110,.45)');
  g.save(); g.beginPath(); g.arc(L / 2, 800, 220, 0, Math.PI * 2); g.clip(); g.drawImage(ip, L / 2 - 220, 580, 440, 440); g.restore();
  g.strokeStyle = OR; g.lineWidth = 9; g.beginPath(); g.arc(L / 2, 800, 222, 0, Math.PI * 2); g.stroke();
  g.save(); g.translate(L / 2 + 120, 985); g.rotate(-0.13); const mot = place?.rang === 1 ? 'LÉGENDE' : couronnes ? 'COUPABLE' : 'INNOCENT ?'; g.font = CHIFFRE.replace('$', '52'); const w = g.measureText(mot).width + 60;
  g.fillStyle = degrade(g, -45, 45, '#C41D4A', '#9A1137'); g.beginPath(); g.roundRect(-w / 2, -45, w, 90, 18); g.fill(); g.strokeStyle = CREME; g.lineWidth = 5; g.stroke(); g.fillStyle = CREME; g.fillText(mot, 0, 18); g.restore();
  g.fillStyle = CREME; ecrire(g, moi.nom, L / 2, 1155, 110, 780);
  g.fillStyle = OR; ecrire(g, place ? `Nº ${place.rang} de la soirée · ${nVoix(place.voix)}` : 'Casier vierge : aucune voix', L / 2, 1232, 50, 800);
  g.fillStyle = CREME; ecrire(g, couronnes ? `${pluriel(couronnes, 'fois coupable', 'fois coupable')} en ${pluriel(p.questions, 'question')}` : `Jamais coupable en ${pluriel(p.questions, 'question')}`, L / 2, 1290, 38, 800, TEXTE);
  g.fillStyle = 'rgba(247,168,191,.4)'; g.fillRect(180, 1326, 720, 3);
  const l = titres.slice(0, 3);
  if (!l.length) l.push('Témoin silencieux');
  g.fillStyle = ROSE; l.forEach((t, i) => ecrire(g, `« ${t} »`, L / 2, 1390 + i * 58, 42, 780));
  g.drawImage(im, 60, 1545, 330, 350);
  g.fillStyle = CREME; g.textAlign = 'left'; ecrire(g, 'Des potes, des votes', 430, 1715, 54, 590); ecrire(g, 'et beaucoup trop de dossiers.', 430, 1782, 54, 590);
}
export function Souvenir({ v, fermer }: { v: Vue; fermer: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null), [pret, setPret] = useState(false), [etat, setEtat] = useState('');
  const moi = v.joueurs.find((j) => j.id === v.moi!.id)!;
  useEffect(() => { dessiner(cv.current!, v).then(() => setPret(true), () => setEtat('Impossible de dessiner la carte sur cet appareil.')); }, []);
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
      <p className="erreur" role="alert">{etat}</p><Bouton id="exporter" icone="partager" disabled={!pret} onClick={exporter}>Enregistrer ou partager</Bouton><p className="note">Aucun vote individuel n’y figure.</p>
    </Dialogue>
  );
}
