/** Bruitages synthétisés et musique de fond. Rien ne démarre avant le premier geste, et tout se coupe d'un bouton. */
import { muet, musique as choixMusique } from './memoire.ts';
import fichierMusique from './sons/musique.mp3';
let ctx: AudioContext | null = null, sortie: GainNode, bruit: AudioBuffer, silence = muet.lire();
const abonnes = new Set<() => void>();
const prevenir = () => abonnes.forEach((f) => f());

// ─────────── Musique de fond ───────────
/** Points de boucle calculés par scripts/musique.py : à ces deux instants, le morceau est identique. */
const DEBUT = 9, FIN = 153.4;
/** Discrète : les bruitages et les voix passent toujours devant. */
const VOLUME = 0.34;
let voix: GainNode, morceau: AudioBuffer | null = null, lecture: AudioBufferSourceNode | null = null, chargement = false, parDefaut = false, choix = choixMusique.lire();
const veut = () => (choix ?? parDefaut) && !silence;
function regler() {
  if (!ctx) return;
  const t = ctx.currentTime;
  voix.gain.cancelScheduledValues(t);
  voix.gain.setTargetAtTime(veut() ? VOLUME : 0, t, veut() ? 0.7 : 0.12);
  if (!veut()) { const l = lecture; if (l) setTimeout(() => { if (!veut() && lecture === l) { l.stop(); lecture = null; } }, 700); return; }
  if (!morceau) {
    // Téléchargée une seule fois, et seulement par l'appareil qui la joue.
    if (chargement) return;
    chargement = true;
    fetch(fichierMusique).then((r) => { if (!r.ok) throw new Error('musique'); return r.arrayBuffer(); }).then((b) => ctx!.decodeAudioData(b)).then((b) => { morceau = b; chargement = false; regler(); }).catch(() => { setTimeout(() => { chargement = false; regler(); }, 10_000); });
    return;
  }
  if (lecture) return;
  lecture = ctx.createBufferSource(); lecture.buffer = morceau; lecture.loop = true; lecture.loopStart = DEBUT; lecture.loopEnd = FIN;
  lecture.connect(voix); lecture.start();
}
/** La musique s'efface un instant sous les bruitages importants. */
function baisser(s: number) {
  if (!ctx || !veut()) return;
  const t = ctx.currentTime;
  voix.gain.cancelScheduledValues(t); voix.gain.setTargetAtTime(VOLUME * 0.4, t, 0.05); voix.gain.setTargetAtTime(VOLUME, t + s, 0.5);
}

function debloquer() {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    ctx.onstatechange = prevenir;
    sortie = ctx.createGain(); sortie.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 5;
    sortie.connect(comp).connect(ctx.destination);
    // La musique a sa propre sortie : elle ne passe pas par le compresseur des bruitages, qui la ferait respirer.
    voix = ctx.createGain(); voix.gain.value = 0; voix.connect(ctx.destination);
    bruit = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = bruit.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== 'running') void ctx.resume().then(prevenir).catch(() => {});
  regler();
}
for (const e of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(e, debloquer, { passive: true, capture: true });

// Écran éteint ou autre application : tout s'arrête, et la musique reprend où elle en était.
document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) void ctx.suspend(); else void ctx.resume().then(prevenir).catch(() => {}); });

const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
function ton(a: number, f: number, dur: number, vol: number, type: OscillatorType = 'triangle', vers?: number) {
  const o = ctx!.createOscillator(), g = ctx!.createGain();
  o.type = type; o.frequency.setValueAtTime(f, a); if (vers) o.frequency.exponentialRampToValueAtTime(vers, a + dur);
  g.gain.setValueAtTime(0.0001, a); g.gain.exponentialRampToValueAtTime(vol, a + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, a + dur);
  o.connect(g).connect(sortie); o.start(a); o.stop(a + dur + 0.02);
}
function souffle(a: number, dur: number, vol: number, f: number, type: BiquadFilterType = 'bandpass', vers?: number) {
  const s = ctx!.createBufferSource(), g = ctx!.createGain(), l = ctx!.createBiquadFilter();
  s.buffer = bruit; l.type = type; l.frequency.setValueAtTime(f, a); if (vers) l.frequency.exponentialRampToValueAtTime(vers, a + dur);
  g.gain.setValueAtTime(vol, a); g.gain.exponentialRampToValueAtTime(0.0001, a + dur);
  s.connect(l).connect(g).connect(sortie); s.start(a, Math.random() * 0.4); s.stop(a + dur + 0.02);
}
const coup = (a: number, v: number) => { ton(a, 190, 0.22, 0.9 * v, 'sine', 52); ton(a, 760, 0.05, 0.2 * v, 'square', 310); souffle(a, 0.09, 0.5 * v, 1500); };
const SONS = {
  clic: (t: number) => ton(t, 520, 0.08, 0.6, 'triangle', 760),
  carte: (t: number) => { souffle(t, 0.14, 0.75, 2400, 'bandpass', 5200); ton(t + 0.1, 210, 0.08, 0.4, 'sine', 120); },
  distribution: (t: number) => { for (let i = 0; i < 3; i++) souffle(t + i * 0.14, 0.11, 0.65, 2200 + i * 500, 'bandpass', 5000); },
  retourne: (t: number) => { souffle(t, 0.22, 0.26, 900, 'bandpass', 4200); ton(t + 0.24, 160, 0.09, 0.3, 'sine', 80); souffle(t + 0.24, 0.06, 0.24, 1800); },
  tampon: (t: number) => { ton(t, 120, 0.2, 0.85, 'sine', 42); souffle(t, 0.12, 0.5, 700, 'lowpass'); },
  marteau: (t: number) => { coup(t, 0.6); coup(t + 0.24, 0.65); coup(t + 0.6, 1); souffle(t + 0.6, 0.7, 0.14, 900, 'lowpass'); },
  tic: (t: number) => ton(t, 1250, 0.06, 0.32, 'square'),
  decompte: (t: number) => { ton(t, 880, 0.14, 0.28, 'square'); ton(t, 220, 0.18, 0.6); },
  marche: (t: number) => { ton(t, 95, 0.5, 0.5, 'sine', 160); souffle(t, 0.45, 0.16, 400, 'lowpass', 1600); ton(t + 0.42, 150, 0.12, 0.5, 'sine', 70); },
  triomphe: (t: number) => { [67, 72, 76, 79].forEach((n, i) => ton(t + i * 0.1, hz(n), 0.2, 0.13, 'sawtooth')); [72, 76, 79, 84].forEach((n) => ton(t + 0.42, hz(n), 1.1, 0.1)); souffle(t + 0.42, 1, 0.09, 6000, 'highpass'); },
  aToi: (t: number) => [76, 81, 88].forEach((n, i) => ton(t + i * 0.09, hz(n), 0.22, 0.3)),
  surprise: (t: number) => { for (let i = 0; i < 10; i++) ton(t + i * 0.05, hz(62 + i * 2), 0.08, 0.09, 'square'); coup(t + 0.55, 0.8); },
};
/** Bruitages qui méritent que la musique s'efface, et pendant combien de secondes. */
const FORTS: Partial<Record<keyof typeof SONS, number>> = { tampon: 0.4, marteau: 1.1, decompte: 0.5, marche: 0.7, triomphe: 1.5, aToi: 0.6, surprise: 1 };
export const son = {
  abonner: (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f); }; },
  muet: () => silence,
  basculer: () => { silence = !silence; muet.ecrire(silence); regler(); prevenir(); if (!silence) son.joue('clic'); },
  /** Le son est-il autorisé par le navigateur ? Il faut un premier geste. */
  debloque: () => ctx?.state === 'running',
  musique: () => choix ?? parDefaut,
  reglerMusique: (oui: boolean) => { choix = oui; choixMusique.ecrire(oui); regler(); prevenir(); },
  /** Un seul appareil joue par défaut : la télé, sinon le téléphone de l'hôte. Le choix de chacun l'emporte. */
  musiqueParDefaut: (oui: boolean) => { if (oui !== parDefaut) { parDefaut = oui; regler(); prevenir(); } },
  /** Vrai quand cet appareil fait réellement entendre la musique. */
  joueMusique: () => veut() && ctx?.state === 'running',
  joue: (n: keyof typeof SONS) => { if (ctx?.state !== 'running' || silence || document.hidden) return; SONS[n](ctx.currentTime + 0.005); if (FORTS[n]) baisser(FORTS[n]); },
};
export const vibrer = (m: number | number[]) => { try { navigator.vibrate?.(m); } catch { /* pas de vibreur */ } };
