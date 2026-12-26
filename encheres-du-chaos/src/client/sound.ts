/**
 * Son. Trois couches :
 *  - la musique, « Boogie Party » de Kevin MacLeod, jouée par un élément audio et baissée selon l'étape ;
 *  - les effets Mixkit, réunis dans une seule piste découpée à la volée (voir scripts/sons.mjs) ;
 *  - des sons synthétisés, pour les gestes très rapides et en secours si la piste d'effets manque.
 * Rien ne démarre avant le premier geste, comme l'exigent iOS et Android.
 */
import SONS from './sons.json';
import { prefSon, type PrefSon } from './store.ts';

const MUSIQUE = '/sons/boogie-party-1.mp3';
/** Force de la musique à chaque étape. `calme` : quelqu'un parle, chante ou réfléchit. */
const AMBIANCE = { salon: 1, encheres: 0.8, defi: 0.42, calme: 0.12, podium: 1, fond: 0.4 } as const;
export type Track = keyof typeof AMBIANCE;

let ctx: AudioContext | null = null;
let master: GainNode, music: GainNode, sfx: GainNode;
let pref: PrefSon = prefSon.get();
let musicDefault = false;
let track: Track = 'salon';
let noise: AudioBuffer;
let effets: AudioBuffer | null = null;
let el: HTMLAudioElement | null = null, source: 'vide' | 'charge' | 'prete' = 'vide';
let baisse = 0;
const subs = new Set<() => void>();

export const son = {
  subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; },
  pref: () => pref,
  debloque: () => ctx?.state === 'running',
  musicOn: () => pref.musique ?? musicDefault,
  set(p: Partial<PrefSon>) { pref = { ...pref, ...p }; prefSon.set(pref); mix(); subs.forEach((f) => f()); },
  /** Par défaut, un seul appareil joue la musique : la télé, sinon le téléphone de l'hôte. */
  defaultMusic(on: boolean) { if (on !== musicDefault) { musicDefault = on; mix(); subs.forEach((f) => f()); } },
  track(t: Track) { if (t !== track) { track = t; mix(); } },
  play(n: Nom) { if (ctx?.state === 'running' && !pref.muet) (effets && VRAIS[n] ? VRAIS[n] : SFX[n])(ctx.currentTime + 0.005); },
};

const veutMusique = () => ctx !== null && !document.hidden && son.musicOn() && !pref.muet && pref.volume > 0;
function mix() {
  if (!ctx) return;
  const t = ctx.currentTime;
  master.gain.setTargetAtTime(pref.muet ? 0 : pref.volume, t, 0.03);
  music.gain.setTargetAtTime(veutMusique() ? 0.5 * AMBIANCE[track] * (t < baisse ? 0.35 : 1) : 0, t, 0.25);
  if (!el) return;
  if (!veutMusique()) { if (source === 'prete' && !el.paused) setTimeout(() => { if (!veutMusique()) el?.pause(); }, 700); return; }
  if (source === 'vide') {
    // Téléchargée une fois, seulement sur l'appareil qui joue la musique.
    source = 'charge';
    fetch(MUSIQUE).then((r) => { if (!r.ok || !/audio|octet/.test(r.headers.get('content-type') ?? '')) throw new Error('musique'); return r.blob(); })
      .then((b) => { el!.src = URL.createObjectURL(b); el!.loop = true; source = 'prete'; mix(); })
      .catch(() => { setTimeout(() => { source = 'vide'; mix(); }, 15_000); });
  } else if (source === 'prete' && el.paused) el.play().catch(() => { /* attend le prochain geste */ });
}
/** Baisse la musique le temps d'un jingle. */
function place(s: number) { if (!ctx) return; baisse = ctx.currentTime + s; mix(); setTimeout(mix, s * 1000 + 60); }

const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
function unlock() {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); music = ctx.createGain(); sfx = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12; comp.ratio.value = 5;
    music.gain.value = 0; sfx.gain.value = 0.9; master.gain.value = pref.muet ? 0 : pref.volume;
    music.connect(master); sfx.connect(master); master.connect(comp).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Un lecteur démarré pendant un geste garde ensuite le droit de jouer : on lui donne d'abord du silence.
    el = new Audio(); el.src = SILENCE; el.preload = 'auto';
    ctx.createMediaElementSource(el).connect(music);
    void el.play().catch(() => {});
    void piste?.then((b) => ctx!.decodeAudioData(b)).then((b) => { effets = b; }).catch(() => { /* sons synthétisés */ });
    mix();
  }
  if (ctx.state !== 'running') void ctx.resume().then(() => { mix(); subs.forEach((f) => f()); });
  else if (source === 'prete' && el?.paused) mix();
}
/** La piste d'effets se télécharge dès l'ouverture, pour être prête au premier geste. */
const piste = typeof fetch === 'undefined' ? null : fetch(SONS.url).then((r) => { if (!r.ok) throw new Error('effets'); return r.arrayBuffer(); });
piste?.catch(() => {});
for (const e of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(e, unlock, { passive: true, capture: true });
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) { el?.pause(); void ctx.suspend(); } else void ctx.resume().then(mix);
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

type Nom = keyof typeof SFX;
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
  juste: (t: number) => seq(t, [79, 84], 0.09, { vol: 0.13 }),
  personne: (t: number) => tone({ at: t, f: 900, to: 180, dur: 0.9, type: 'triangle', vol: 0.18 }),
  jackpot: (t: number) => { for (let i = 0; i < 18; i++) tone({ at: t + i * 0.09, f: hz(i % 2 ? 88 : 84), dur: 0.09, vol: 0.1 }); },
  vol: (t: number) => tone({ at: t, f: 700, to: 200, dur: 0.4, type: 'triangle', vol: 0.2 }),
  blocage: (t: number) => tone({ at: t, f: 140, dur: 0.35, type: 'sawtooth', vol: 0.18, cut: 900 }),
  sabotage: (t: number) => { tone({ at: t, f: 130, to: 34, dur: 0.4, type: 'sine', vol: 0.7 }); hiss(t, 0.35, 0.4, 900, 'lowpass'); },
  miroir: (t: number) => seq(t, [96, 91, 96], 0.07, { vol: 0.12 }),
  roulement: (t: number) => { for (let i = 0; i < 40; i++) hiss(t + i * 0.05, 0.05, 0.05 + i * 0.004, 1600, 'bandpass'); },
  rire: (t: number) => seq(t, [79, 76, 79, 76], 0.08, { vol: 0.1, type: 'triangle' }),
  bravo: (t: number) => { for (let i = 0; i < 8; i++) hiss(t + i * 0.09, 0.05, 0.2, 1800, 'bandpass'); },
  choc: (t: number) => tone({ at: t, f: 400, to: 900, dur: 0.22, type: 'triangle', vol: 0.18 }),
  photo: (t: number) => { hiss(t, 0.05, 0.3, 3000); hiss(t + 0.1, 0.05, 0.25, 2200); },
  splat: (t: number) => { hiss(t, 0.16, 0.4, 700, 'lowpass'); tone({ at: t, f: 260, to: 70, dur: 0.16, type: 'sine', vol: 0.3 }); },
};

// ─────────── Effets Mixkit ───────────
type Clip = keyof typeof SONS.clips;
const enCours = new Map<Clip, number>();
function clip(c: Clip, at: number, vol = 1, vitesse = 1) {
  const [debut, duree] = SONS.clips[c] as [number, number];
  // Le même effet ne s'empile pas : une rafale de réactions reste supportable.
  if (at - (enCours.get(c) ?? -9) < 0.045) return;
  enCours.set(c, at);
  const s = ctx!.createBufferSource(), g = ctx!.createGain();
  s.buffer = effets!; s.playbackRate.value = vitesse; g.gain.value = vol;
  s.connect(g).connect(sfx);
  // Selon le navigateur, le décodage MP3 décale la piste de quelques centièmes : la marge évite de couper la fin.
  s.start(at, debut, duree + 0.06);
}
const VRAIS: Partial<Record<Nom, (t: number) => void>> = {
  clic: (t) => clip('clic', t, 0.5),
  piece: (t) => clip('piece', t, 0.7),
  pieces: (t) => { for (let i = 0; i < 5; i++) clip('etoile', t + i * 0.13, 0.7, 0.8 + i * 0.12); clip('magie', t + 0.1, 0.5); },
  enchere: (t) => { clip('bulle', t, 0.8, 1.1); clip('etoile', t + 0.06, 0.8); },
  passe: (t) => clip('passe', t, 0.6),
  refus: (t) => clip('refus', t, 0.7),
  depart: (t) => { place(0.8); clip('depart', t, 0.9); },
  // Une fois, deux fois… adjugé ! Calé sur l'animation du marteau.
  marteau: (t) => { place(2.2); clip('bois', t, 0.7); clip('bois', t + 0.26, 0.85, 0.96); clip('bois', t + 0.62, 1.2, 0.82); clip('grave', t + 0.62, 0.9); },
  reussite: (t) => { place(3.4); clip('niveau', t, 0.9); clip('bravo', t + 0.35, 0.6); },
  echec: (t) => { place(2.6); clip('trombone', t); },
  personne: (t) => { place(2.2); clip('chute', t, 0.6); },
  evenement: (t) => { place(1.8); clip('fanfare', t); clip('grave', t, 0.5); },
  jackpot: (t) => { place(3.4); clip('jackpot', t, 0.9); },
  pouvoir: (t) => { place(1.4); clip('magie', t); },
  vol: (t) => { place(1.4); clip('magie', t, 0.6, 1.2); clip('pieces', t + 0.35); clip('rire', t + 0.6, 0.8); },
  blocage: (t) => { place(1.2); clip('boing', t + 0.2); clip('refus', t + 0.35, 0.5); },
  sabotage: (t) => { place(1.6); clip('magie', t, 0.6, 1.3); clip('boum', t + 0.4, 0.8); },
  miroir: (t) => { clip('metal', t, 1.1); clip('magie', t + 0.05, 0.7, 1.35); },
  carte: (t) => clip('carte', t),
  etoile: (t) => clip('etoile', t, 0.7),
  juste: (t) => clip('juste', t, 0.8),
  boum: (t) => clip('boum', t, 0.8),
  roulement: (t) => { place(5); clip('roulement', t, 0.8); },
  victoire: (t) => { place(4); clip('tambours', t); clip('foule', t + 0.7, 0.75); clip('fusee', t + 1.6, 0.6); clip('fusee', t + 3.1, 0.6, 0.9); },
  arrive: (t) => clip('bulle', t, 0.8),
  splat: (t) => clip('splat', t),
  rire: (t) => clip('rire', t, 0.9), bravo: (t) => clip('claps', t, 0.8), choc: (t) => clip('oh', t),
  photo: (t) => clip('photo', t),
};

export function vibre(p: number | number[]) { try { navigator.vibrate?.(p); } catch { /* non géré */ } }
