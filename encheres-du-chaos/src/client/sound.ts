/**
 * Son. Tout est synthétisé en direct : aucune musique ni aucun bruitage enregistré, donc aucune licence à gérer.
 * Le contexte audio ne démarre qu'au premier geste, comme l'exigent iOS et Android.
 */
import { prefSon, type PrefSon } from './store.ts';

let ctx: AudioContext | null = null;
let master: GainNode, music: GainNode, sfx: GainNode;
let pref: PrefSon = prefSon.get();
let musicDefault = false;
let track: Track | null = null;
let step = 0, nextAt = 0, clock: number | undefined;
let noise: AudioBuffer;
const subs = new Set<() => void>();

export const son = {
  subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; },
  pref: () => pref,
  debloque: () => ctx?.state === 'running',
  musicOn: () => pref.musique ?? musicDefault,
  set(p: Partial<PrefSon>) { pref = { ...pref, ...p }; prefSon.set(pref); mix(); subs.forEach((f) => f()); },
  /** Par défaut, un seul appareil joue la musique : la télé, sinon le téléphone de l'hôte. */
  defaultMusic(on: boolean) { if (on !== musicDefault) { musicDefault = on; mix(); subs.forEach((f) => f()); } },
  track(t: Track | null) { if (t !== track) { track = t; step = 0; if (ctx) nextAt = ctx.currentTime + 0.08; } },
  play(n: keyof typeof SFX) { if (ctx?.state === 'running' && !pref.muet) SFX[n](ctx.currentTime + 0.005); },
};

function mix() {
  if (!ctx) return;
  master.gain.setTargetAtTime(pref.muet ? 0 : pref.volume, ctx.currentTime, 0.03);
  music.gain.setTargetAtTime(son.musicOn() ? 0.34 : 0, ctx.currentTime, 0.15);
}

function unlock() {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); music = ctx.createGain(); sfx = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 5;
    music.gain.value = 0; sfx.gain.value = 0.85; master.gain.value = pref.muet ? 0 : pref.volume;
    music.connect(master); sfx.connect(master); master.connect(comp).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    clock = window.setInterval(schedule, 40);
    mix();
  }
  if (ctx.state !== 'running') void ctx.resume().then(() => subs.forEach((f) => f()));
}
for (const e of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(e, unlock, { passive: true, capture: true });
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) void ctx.suspend(); else { nextAt = ctx.currentTime + 0.1; void ctx.resume(); }
});

// ─────────── Briques ───────────
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
interface Note { at: number; f: number; to?: number; dur: number; type?: OscillatorType; vol?: number; out?: GainNode; attack?: number; cut?: number }
function tone({ at, f, to, dur, type = 'square', vol = 0.2, out = sfx, attack = 0.004, cut }: Note) {
  const o = ctx!.createOscillator(), g = ctx!.createGain();
  o.type = type; o.frequency.setValueAtTime(f, at);
  if (to) o.frequency.exponentialRampToValueAtTime(to, at + dur);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  if (cut) { const l = ctx!.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = cut; o.connect(l).connect(g); } else o.connect(g);
  g.connect(out); o.start(at); o.stop(at + dur + 0.02);
}
function hiss(at: number, dur: number, vol: number, freq: number, type: BiquadFilterType = 'highpass', out = sfx, to?: number) {
  const s = ctx!.createBufferSource(), g = ctx!.createGain(), l = ctx!.createBiquadFilter();
  s.buffer = noise; l.type = type; l.frequency.setValueAtTime(freq, at); if (to) l.frequency.exponentialRampToValueAtTime(to, at + dur);
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  s.connect(l).connect(g).connect(out); s.start(at, Math.random() * 0.4); s.stop(at + dur + 0.02);
}
const seq = (at: number, notes: number[], gap: number, o: Partial<Note> = {}) => notes.forEach((n, i) => n && tone({ at: at + i * gap, f: hz(n), dur: gap * 1.7, ...o }));

const SFX = {
  clic: (t: number) => tone({ at: t, f: 520, to: 780, dur: 0.06, type: 'triangle', vol: 0.22 }),
  piece: (t: number) => { tone({ at: t, f: hz(83), dur: 0.08, vol: 0.13 }); tone({ at: t + 0.07, f: hz(88), dur: 0.32, vol: 0.13 }); },
  pieces: (t: number) => { for (let i = 0; i < 9; i++) { tone({ at: t + i * 0.075, f: hz(83 + (i % 3) * 2 + i * 0.7), dur: 0.12, vol: 0.09 }); tone({ at: t + i * 0.075 + 0.03, f: hz(90 + i * 0.6), dur: 0.14, vol: 0.06, type: 'triangle' }); } },
  enchere: (t: number) => { tone({ at: t, f: 330, to: 660, dur: 0.12, type: 'sawtooth', vol: 0.12, cut: 2600 }); tone({ at: t + 0.09, f: 880, dur: 0.16, vol: 0.1 }); },
  passe: (t: number) => tone({ at: t, f: 300, to: 140, dur: 0.2, type: 'triangle', vol: 0.2 }),
  refus: (t: number) => { tone({ at: t, f: 150, dur: 0.1, type: 'sawtooth', vol: 0.14, cut: 900 }); tone({ at: t + 0.12, f: 120, dur: 0.16, type: 'sawtooth', vol: 0.14, cut: 900 }); },
  tic: (t: number) => tone({ at: t, f: 1250, dur: 0.045, vol: 0.1 }),
  tac: (t: number) => { tone({ at: t, f: 880, dur: 0.09, vol: 0.17 }); tone({ at: t, f: 220, dur: 0.12, type: 'triangle', vol: 0.25 }); },
  depart: (t: number) => { tone({ at: t, f: hz(72), dur: 0.45, vol: 0.16 }); tone({ at: t, f: hz(79), dur: 0.45, vol: 0.12 }); hiss(t, 0.25, 0.12, 4000); },
  marteau: (t: number) => {
    for (const [d, v] of [[0, 0.55], [0.26, 0.6], [0.62, 1]] as const) {
      tone({ at: t + d, f: 190, to: 52, dur: 0.22, type: 'sine', vol: 0.9 * v }); tone({ at: t + d, f: 760, to: 310, dur: 0.05, vol: 0.2 * v }); hiss(t + d, 0.09, 0.5 * v, 1500, 'bandpass');
    }
    hiss(t + 0.62, 0.8, 0.16, 900, 'lowpass');
  },
  reussite: (t: number) => { seq(t, [72, 76, 79, 84, 88], 0.085, { vol: 0.13 }); [72, 76, 79, 84].forEach((n) => tone({ at: t + 0.45, f: hz(n), dur: 0.8, type: 'triangle', vol: 0.12 })); hiss(t + 0.45, 0.7, 0.09, 6000); },
  echec: (t: number) => { [[67, 0], [66, 0.24], [65, 0.48], [64, 0.72]].forEach(([n, d]) => tone({ at: t + d!, f: hz(n! - 7), to: hz(n! - 7) * (d === 0.72 ? 0.75 : 0.98), dur: d === 0.72 ? 0.9 : 0.22, type: 'sawtooth', vol: 0.16, cut: 1100 })); },
  evenement: (t: number) => { for (let i = 0; i < 12; i++) tone({ at: t + i * 0.055, f: hz(60 + i * 2), dur: 0.09, vol: 0.1 }); [60, 67, 72, 76].forEach((n) => tone({ at: t + 0.7, f: hz(n), dur: 0.9, type: 'sawtooth', vol: 0.09, cut: 2800 })); hiss(t + 0.7, 0.9, 0.16, 3000); },
  pouvoir: (t: number) => { tone({ at: t, f: 200, to: 1700, dur: 0.38, type: 'sawtooth', vol: 0.13, cut: 3400 }); hiss(t, 0.45, 0.14, 700, 'bandpass', sfx, 6000); seq(t + 0.36, [84, 91, 96], 0.06, { vol: 0.1 }); },
  carte: (t: number) => { hiss(t, 0.14, 0.24, 2600, 'bandpass'); tone({ at: t + 0.1, f: hz(76), dur: 0.2, type: 'triangle', vol: 0.16 }); },
  etoile: (t: number) => { tone({ at: t, f: hz(88), dur: 0.09, vol: 0.12 }); tone({ at: t + 0.04, f: hz(95), dur: 0.12, vol: 0.1 }); },
  boum: (t: number) => { tone({ at: t, f: 130, to: 34, dur: 0.4, type: 'sine', vol: 0.7 }); hiss(t, 0.35, 0.4, 900, 'lowpass'); },
  tape: (t: number) => tone({ at: t, f: 240 + Math.random() * 120, to: 160, dur: 0.05, type: 'triangle', vol: 0.3 }),
  c0: (t: number) => tone({ at: t, f: hz(60), dur: 0.3, vol: 0.16 }), c1: (t: number) => tone({ at: t, f: hz(64), dur: 0.3, vol: 0.16 }),
  c2: (t: number) => tone({ at: t, f: hz(67), dur: 0.3, vol: 0.16 }), c3: (t: number) => tone({ at: t, f: hz(72), dur: 0.3, vol: 0.16 }),
  victoire: (t: number) => {
    seq(t, [67, 67, 67, 72, 0, 70, 72, 76, 0, 79], 0.13, { vol: 0.15, type: 'sawtooth', cut: 3600 }); seq(t, [55, 0, 55, 60, 0, 58, 60, 64, 0, 67], 0.13, { vol: 0.14, type: 'triangle' });
    [60, 64, 67, 72, 76, 84].forEach((n) => tone({ at: t + 1.3, f: hz(n), dur: 1.9, type: 'triangle', vol: 0.1 })); hiss(t + 1.3, 1.6, 0.12, 5000);
  },
  arrive: (t: number) => seq(t, [72, 79], 0.08, { vol: 0.12, type: 'triangle' }),
  splat: (t: number) => { hiss(t, 0.16, 0.4, 700, 'lowpass'); tone({ at: t, f: 260, to: 70, dur: 0.16, type: 'sine', vol: 0.3 }); },
};

// ─────────── Musiques : quatre boucles originales de 32 doubles-croches ───────────
export type Track = 'salon' | 'encheres' | 'defi' | 'podium';
interface Loop { bpm: number; chords: number[][]; bass: string; lead: (number | null)[]; kick: string; snare: string; hat: string; tone: OscillatorType }
const _ = null;
const LOOPS: Record<Track, Loop> = {
  salon: { bpm: 108, tone: 'triangle', chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]],
    bass: 'x..x..x...x.x...', kick: 'x.......x.x.....', snare: '....x.......x..x', hat: 'x.x.x.x.x.x.x.xx',
    lead: [76, _, _, 79, _, 81, _, 79, 76, _, 72, _, 74, _, 76, _, 77, _, _, 76, _, 74, _, 72, 74, _, 71, _, 67, _, _, _] },
  encheres: { bpm: 126, tone: 'square', chords: [[50, 53, 57], [50, 53, 57], [46, 50, 53], [45, 49, 52]],
    bass: 'x.xx.xx.x.xx.xx.', kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...xx',
    lead: [74, _, 74, _, 77, _, 74, _, _, _, 69, _, 72, _, 74, _, 74, _, 74, _, 77, _, 81, _, 80, _, 77, _, 76, _, 73, _] },
  defi: { bpm: 142, tone: 'square', chords: [[52, 55, 59], [48, 52, 55], [50, 54, 57], [47, 51, 54]],
    bass: 'x.x.x.x.x.x.x.xx', kick: 'x...x...x...x.x.', snare: '....x.......x...', hat: 'x.xxx.xxx.xxx.xx',
    lead: [76, 79, 83, 79, _, _, 76, _, 72, 76, 79, 76, _, _, _, _, 74, 78, 81, 78, _, _, 81, _, 83, _, 81, 78, 75, _, _, _] },
  podium: { bpm: 118, tone: 'square', chords: [[48, 52, 55], [53, 57, 60], [55, 59, 62], [48, 52, 55]],
    bass: 'x..xx..xx..xx.x.', kick: 'x..x..x.x..x..x.', snare: '....x.......x.xx', hat: 'x.x.x.x.x.x.x.x.',
    lead: [79, _, 76, 79, _, 84, _, _, 81, _, 77, 81, _, 84, _, _, 83, _, 79, 83, _, 86, _, 83, 84, _, _, 79, 76, _, 72, _] },
};
function schedule() {
  if (!ctx || ctx.state !== 'running') return;
  if (!track || !son.musicOn() || pref.muet) { nextAt = ctx.currentTime + 0.1; return; }
  const l = LOOPS[track], dur = 60 / l.bpm / 4;
  if (nextAt < ctx.currentTime - 0.2) nextAt = ctx.currentTime + 0.05;
  while (nextAt < ctx.currentTime + 0.16) {
    const i = step % 16, bar = Math.floor(step / 16) % 4, chord = l.chords[bar]!, at = nextAt + (i % 2 ? dur * 0.14 : 0);
    if (l.kick[i] === 'x') tone({ at, f: 135, to: 42, dur: 0.16, type: 'sine', vol: 0.75, out: music });
    if (l.snare[i] === 'x') { hiss(at, 0.13, 0.3, 1900, 'bandpass', music); tone({ at, f: 210, to: 120, dur: 0.08, type: 'triangle', vol: 0.22, out: music }); }
    if (l.hat[i] === 'x') hiss(at, i % 4 === 2 ? 0.07 : 0.03, 0.1, 7500, 'highpass', music);
    if (l.bass[i] === 'x') tone({ at, f: hz(chord[0]! - 12 + (i % 8 === 6 ? 12 : 0)), dur: dur * 1.6, type: 'sawtooth', vol: 0.3, cut: 620, out: music });
    if (i % 4 === 2) chord.forEach((n) => tone({ at, f: hz(n + 12), dur: dur * 1.3, type: 'triangle', vol: 0.1, out: music }));
    const n = l.lead[step % 32];
    // La mélodie se tait une reprise sur deux : la boucle fatigue moins l'oreille.
    if (n && Math.floor(step / 64) % 2 === 0) tone({ at, f: hz(n), dur: dur * 1.8, type: l.tone, vol: l.tone === 'square' ? 0.07 : 0.17, cut: 3200, out: music });
    step++; nextAt += dur;
  }
}
export const stopSound = () => clearInterval(clock);
export function vibre(p: number | number[]) { try { navigator.vibrate?.(p); } catch { /* non géré */ } }
