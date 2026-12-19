// Identité sonore de Kõra : de vrais instruments enregistrés (banque VCSL, CC0) et des bruitages
// Kenney (CC0), joués par un petit moteur Web Audio maison (même principe que howler.js :
// sons décodés en mémoire et lancés sans délai, mais avec le séquenceur musical en plus).
//
// • Musique : séquenceur qui compose en direct avec les échantillons (koto, shamisen, shakuhachi,
//   taiko, carillons). Les couches s'ajoutent avec la difficulté et chaque dimension a sa gamme,
//   son tempo et ses instruments.
// • Bruitages : variantes tirées au hasard, hauteur et volume légèrement variés, nombre de voix
//   limité par son, limiteur en sortie : pas de saturation, même quand tout joue en même temps.
// • Musique de course : un morceau enregistré (assets/audio/music/partie.mp3) joué en boucle pendant
//   les parties. La boucle repart du début une mesure avant la fin, calée sur le tempo (128 BPM) :
//   l'ouverture du morceau monte pendant que sa fin s'efface, sans blanc ni coupure.
// • Mobile : contexte audio débloqué au premier toucher (iOS et Android), suspendu en arrière-plan.

const DIR = 'assets/audio/';
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// Échantillons à hauteur définie : note MIDI mesurée de chaque fichier.
const PITCHED = {
  koto: { 'koto-fs3': 54.16, 'koto-b3': 59.31, 'koto-ds4': 63.14, 'koto-fs4': 65.97, 'koto-b4': 71, 'koto-ds5': 75.03, 'koto-fs5': 77.92, 'koto-b5': 82.91 },
  shamisen: { 'shamisen-c5': 72, 'shamisen-e5': 76, 'shamisen-gs5': 80, 'shamisen-c6': 84 },
  shaku: { 'shaku-d4': 61.9, 'shaku-fs4': 65.89, 'shaku-a4': 68.96, 'shaku-d5': 73.87, 'shaku-fs5': 77.93 },
  chime: { 'chime-e5': 76.08, 'chime-gs5': 80, 'chime-c6': 83.93 },
};
const ONESHOTS = [
  'koto-gliss-up', 'koto-gliss-down', 'gong', 'taiko-o-ff', 'taiko-o-mf', 'taiko-roll', 'taiko-chu', 'taiko-chu2',
  'taiko-shime', 'taiko-tom', 'wood-hi', 'wood-lo', 'woosh1', 'woosh2', 'woosh3', 'woosh4', 'woosh5', 'woosh6',
  'cloth2', 'cloth4', 'slide1', 'land1', 'land2', 'step-wood', 'hit-wood', 'hit-wood2', 'hit-body', 'ui-select', 'ui-confirm',
];
const NAMES = [...Object.values(PITCHED).flatMap(Object.keys), ...ONESHOTS];
export const AUDIO_FILES = NAMES.map((n) => `${DIR}${n}.mp3`);

// Musique des parties. 128 BPM : une mesure = 1,875 s. La copie suivante démarre à la 72ᵉ mesure
// (135 s), pendant le fondu de sortie du morceau ; l'ancienne copie s'efface entre 135,6 s et 138,4 s.
const TRACK = { url: `${DIR}music/partie.mp3`, loopAt: 72 * 1.875, fadeFrom: 135.6, fadeTo: 138.4, vol: 0.42 };

// Gammes pentatoniques japonaises (demi-tons depuis la tonique).
const SCALES = {
  in: [0, 1, 5, 7, 8],        // miyako-bushi : mélancolique
  yo: [0, 2, 5, 7, 9],        // lumineuse, populaire
  hira: [0, 2, 3, 7, 8],      // hirajōshi
  kumoi: [0, 2, 3, 7, 9],     // douce, aquatique
};

// Caractère musical de chaque dimension (0 : temples, 1 : nuages, 2 : océan, 3 : automne,
// 4 : marché nocturne, 5 : neige, 6 : bambouseraie).
export const DIM_MUSIC = [
  { scale: 'in', root: 50, tempo: 1, melody: 'koto', shami: 1, shaku: 0.5, chime: 0.1, drums: 1, wood: 1, verb: 0.3, lp: 9000 },
  { scale: 'yo', root: 52, tempo: 0.96, melody: 'koto', shami: 0.5, shaku: 0.6, chime: 0.7, drums: 0.8, wood: 0.5, verb: 0.5, lp: 11000 },
  { scale: 'kumoi', root: 48, tempo: 0.9, melody: 'shaku', shami: 0.3, shaku: 1, chime: 0.6, drums: 0.7, wood: 0.2, verb: 0.65, lp: 2600 },
  { scale: 'hira', root: 50, tempo: 1.04, melody: 'koto', shami: 1.3, shaku: 0.4, chime: 0, drums: 1.1, wood: 1, verb: 0.3, lp: 8000 },
  { scale: 'yo', root: 53, tempo: 1.08, melody: 'shamisen', shami: 1.4, shaku: 0.3, chime: 0.2, drums: 1.2, wood: 1.6, verb: 0.35, lp: 9000 },
  { scale: 'kumoi', root: 51, tempo: 0.92, melody: 'shaku', shami: 0.4, shaku: 1, chime: 0.9, drums: 0.7, wood: 0.3, verb: 0.6, lp: 7000 },
  { scale: 'in', root: 49, tempo: 0.95, melody: 'shaku', shami: 0.7, shaku: 1, chime: 0.1, drums: 0.9, wood: 1.3, verb: 0.45, lp: 6000 },
  { scale: 'in', root: 47, tempo: 1.1, melody: 'koto', shami: 1.2, shaku: 0.6, chime: 0.4, drums: 1.4, wood: 0.8, verb: 0.55, lp: 7000 },   // 7 : Cœur de la Tempête
];

// Basse sur 8 mesures (degrés de la gamme) et rythmes de mélodie (positions en doubles croches).
const BASS = [0, 0, -1, -2, 0, 2, -2, 0];
const RHYTHMS = [[0, 6, 8, 12], [0, 4, 10, 12], [0, 3, 6, 8, 12], [0, 8, 10, 14], [0, 2, 4, 8]];
const SHAMI_STEPS = [0, 3, 6, 8, 10, 12, 14], SHAMI_DEGS = [0, 0, 2, 0, 3, 2, 0];

export class Sound {
  constructor() {
    this.muted = localStorage.getItem('kora.muted') === '1';
    this.intensity = 0;  // 0 : menu, 0.3 → 1 : course
    this.level = 0;      // intensité lissée qui pilote les couches
    this.night = 0;
    this.world = 0;
    this.dim = 0;
    this.mode = 'menu';  // menu | play | over
    this.buf = {};
    this.voices = new Map();
    this.ctx = null;
    try { this._init(); } catch { this.ctx = null; }
  }

  _init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* rien */ }
    const c = this.ctx = new AC({ latencyHint: 'interactive' });

    // Limiteur final : empêche toute saturation quand de nombreux sons se superposent.
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -8; limiter.knee.value = 6; limiter.ratio.value = 12;
    limiter.attack.value = 0.002; limiter.release.value = 0.2;
    this.master = c.createGain();
    this.master.gain.value = this.muted ? 0 : 0.95;
    limiter.connect(this.master); this.master.connect(c.destination);

    // Musique : filtre de couleur (dimension) puis bus avec « ducking » quand un gros bruitage joue.
    this.musicTone = c.createBiquadFilter(); this.musicTone.type = 'lowpass'; this.musicTone.frequency.value = 9000;
    this.music = c.createGain(); this.music.gain.value = 0.55;
    this.musicTone.connect(this.music); this.music.connect(limiter);
    this.trackBus = c.createGain(); this.trackBus.gain.value = 0; this.trackBus.connect(this.musicTone);
    this.track = null;        // morceau décodé
    this.trackOn = false;     // en cours de lecture
    this.trackVoices = [];
    this.sfx = c.createGain(); this.sfx.gain.value = 0.85; this.sfx.connect(limiter);

    // Réverbération partagée (salle de temple), dosée par dimension.
    this.verb = c.createConvolver(); this.verb.buffer = this._impulse(2.8);
    this.verbOut = c.createGain(); this.verbOut.gain.value = 0.3;
    this.verb.connect(this.verbOut); this.verbOut.connect(limiter);

    // Couches musicales, chacune avec un volume qui suit l'intensité.
    this.layers = {};
    for (const k of ['koto', 'melody', 'shami', 'drums', 'perc', 'chime', 'shaku']) {
      const g = c.createGain(); g.gain.value = 0;
      g.connect(this.musicTone); g.connect(this.verb);
      this.layers[k] = g;
    }

    // Bruit rose-ish partagé : vent continu et souffle du shakuhachi.
    const noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = noise.getChannelData(0);
    for (let i = 0, b = 0; i < d.length; i++) { b = 0.97 * b + 0.03 * (Math.random() * 2 - 1); d[i] = b * 6; }
    this.noise = noise;
    this.windF = c.createBiquadFilter(); this.windF.type = 'bandpass'; this.windF.Q.value = 0.6; this.windF.frequency.value = 400;
    this.windG = c.createGain(); this.windG.gain.value = 0;
    const src = c.createBufferSource(); src.buffer = noise; src.loop = true;
    src.connect(this.windF); this.windF.connect(this.windG); this.windG.connect(this.sfx); src.start();

    this.step = 0; this.bar = 0;
    this.nextTime = c.currentTime + 0.2;
    this.motif = null;
    this.cfg = DIM_MUSIC[0];
    this.pending = null;
    this.ready = this._load();
    this.timer = setInterval(() => this._schedule(), 50);
  }

  async _load() {
    const c = this.ctx;
    await Promise.all(NAMES.map(async (n) => {
      try {
        const ab = await (await fetch(`${DIR}${n}.mp3`)).arrayBuffer();
        // Forme à rappels : compatible avec les anciens Safari.
        this.buf[n] = await new Promise((res, rej) => c.decodeAudioData(ab, res, rej));
      } catch { /* son manquant : on continue sans lui */ }
    }));
    // Le morceau (plus lourd) se charge après les bruitages.
    try {
      const ab = await (await fetch(TRACK.url)).arrayBuffer();
      this.track = await new Promise((res, rej) => c.decodeAudioData(ab, res, rej));
    } catch { /* sans le morceau, le séquenceur joue la musique de course */ }
  }

  // ---------- Morceau des parties ----------
  _trackStart() {
    const c = this.ctx;
    if (!this.track || this.trackOn || c.state !== 'running') return;
    this.trackOn = true;
    this.trackSince = c.currentTime;
    const g = this.trackBus.gain, now = c.currentTime;
    g.cancelScheduledValues(now); g.setValueAtTime(TRACK.vol, now);
    this.trackNext = now + 0.05;
    this._trackQueue();
  }

  // Programme la copie suivante dès qu'elle approche (appelé par le séquenceur toutes les 50 ms).
  _trackQueue() {
    const c = this.ctx, when = this.trackNext;
    if (when > c.currentTime + 1) return;
    const src = c.createBufferSource(), g = c.createGain();
    src.buffer = this.track;
    // Fondu de sortie de cette copie, pendant que la suivante démarre.
    g.gain.setValueAtTime(1, when + TRACK.fadeFrom);
    g.gain.linearRampToValueAtTime(0, when + TRACK.fadeTo);
    src.connect(g); g.connect(this.trackBus);
    src.start(when);
    src.stop(when + TRACK.fadeTo + 0.1);
    const v = { src, g };
    this.trackVoices.push(v);
    src.onended = () => { const i = this.trackVoices.indexOf(v); if (i >= 0) this.trackVoices.splice(i, 1); };
    this.trackNext = when + TRACK.loopAt;
  }

  _trackStop(fade = 0.5) {
    if (!this.trackOn) return;
    this.trackOn = false;
    const c = this.ctx, now = c.currentTime;
    this.trackBus.gain.cancelScheduledValues(now);
    this.trackBus.gain.setTargetAtTime(0, now, fade / 3);
    for (const { src } of this.trackVoices) { try { src.stop(now + fade + 0.2); } catch { /* déjà arrêtée */ } }
    this.trackVoices = [];
  }

  // À appeler lors d'un geste de l'utilisateur (obligatoire sur iPhone et Android).
  unlock() {
    const c = this.ctx; if (!c) return;
    if (c.state !== 'running' && !this.hidden) c.resume();
    if (!this.primed) {   // ancien iOS : il faut jouer un son pendant le geste
      this.primed = true;
      const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start(0);
    }
  }

  setMuted(m) {
    this.muted = m;
    localStorage.setItem('kora.muted', m ? '1' : '0');
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.95, this.ctx.currentTime, 0.05);
  }

  pause(on) {
    if (!this.ctx) return;
    this.hidden = on;
    if (on) this.ctx.suspend(); else this.ctx.resume();
  }

  setMode(m) {
    if (!this.ctx || this.mode === m) return;
    this.mode = m;
    if (m !== 'play') { this.windG.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4); this._trackStop(m === 'over' ? 1.2 : 0.5); }
    else if (this.ctx.state === 'running') this._trackStart();
  }

  // Change d'univers musical (appliqué à la mesure suivante, avec une transition).
  setDimension(i, flourish = true) {
    if (!this.ctx || i === this.dim) return;
    this.dim = i;
    this.pending = DIM_MUSIC[i] || DIM_MUSIC[0];
    if (flourish) this.transition();
  }

  _impulse(sec) {
    const c = this.ctx, len = Math.floor(c.sampleRate * sec), buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3) * (i < 400 ? i / 400 : 1);
    }
    return buf;
  }

  // ---------- Lecture d'un échantillon ----------
  // vary : variation de hauteur aléatoire en cents. max : voix simultanées pour ce son.
  _play(name, { t = 0, rate = 1, vol = 1, pan = 0, vary = 0, out = this.sfx, max = 4, dur = 0, attack = 0, verb = 0 } = {}) {
    const c = this.ctx, b = this.buf[name];
    if (!c || !b || c.state !== 'running') return null;
    const when = Math.max(t, c.currentTime);
    const src = c.createBufferSource(); src.buffer = b;
    src.playbackRate.value = rate * Math.pow(2, (vary ? rand(-vary, vary) : 0) / 1200);
    const g = c.createGain();
    const v = vol * (vary ? rand(0.88, 1) : 1);
    if (attack) { g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(v, when + attack); } else g.gain.value = v;
    if (dur) g.gain.setTargetAtTime(0.0001, when + dur, 0.08);
    let node = g;
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); node = p; }
    src.connect(g); node.connect(out);
    if (verb) { const s = c.createGain(); s.gain.value = verb; node.connect(s); s.connect(this.verb); }
    src.start(when);
    if (dur) src.stop(when + dur + 0.5);
    // Limite de polyphonie : on coupe en douceur la plus ancienne voix de ce son.
    const list = this.voices.get(name) || [];
    const voice = { src, g };
    list.push(voice);
    if (list.length > max) {
      const old = list.shift();
      old.g.gain.cancelScheduledValues(c.currentTime);
      old.g.gain.setTargetAtTime(0.0001, c.currentTime, 0.015);
      try { old.src.stop(c.currentTime + 0.1); } catch { /* déjà arrêtée */ }
    }
    this.voices.set(name, list);
    src.onended = () => { const i = list.indexOf(voice); if (i >= 0) list.splice(i, 1); };
    return src;
  }

  // Joue une note MIDI sur un instrument échantillonné (choisit l'échantillon le plus proche).
  _note(inst, midi, opts = {}) {
    const set = PITCHED[inst];
    let best = null, bd = 1e9;
    for (const n in set) { const d = Math.abs(set[n] - midi); if (d < bd) { bd = d; best = n; } }
    return this._play(best, { max: 8, ...opts, rate: (opts.rate || 1) * Math.pow(2, (midi - set[best]) / 12) });
  }

  _deg(d, cfg = this.cfg, base = cfg.root) {
    const sc = SCALES[cfg.scale], n = sc.length;
    return base + sc[((d % n) + n) % n] + 12 * Math.floor(d / n);
  }

  // ---------- Séquenceur ----------
  _schedule() {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    const play = this.mode === 'play', now = c.currentTime;
    this.level += ((play ? this.intensity : 0) - this.level) * 0.03;
    const L = this.level, cfg = this.cfg;
    // Pendant la course, le morceau remplace le séquenceur (qui reprend s'il n'a pas pu être chargé).
    if (play && !this.trackOn && this.track) this._trackStart();
    if (this.trackOn) this._trackQueue();
    const seq = this.trackOn ? 0 : 1;
    const set = (k, v) => this.layers[k].gain.setTargetAtTime(v * seq, now, this.trackOn ? 0.3 : 0.6);
    set('koto', play ? 0.5 : 0.75);
    set('melody', play ? 0.32 + L * 0.1 : 0.6);
    set('shaku', (play ? 0.3 : 0.5) * Math.max(cfg.shaku, play ? 0 : 0.8));
    set('shami', play ? clamp((L - 0.4) * 2.5, 0, 1) * 0.34 * cfg.shami : 0);
    set('drums', play ? (0.55 + L * 0.35) * cfg.drums : 0.3);
    set('perc', play ? clamp((L - 0.5) * 2.5, 0, 1) * 0.3 * cfg.wood : 0);
    set('chime', 0.25 * cfg.chime + (play ? 0 : 0.2));
    if (play) {
      this.windG.gain.setTargetAtTime(0.012 + L * 0.03, now, 0.5);
      this.windF.frequency.setTargetAtTime(350 + L * 900, now, 0.5);
    }
    const bpm = (play ? 92 + L * 26 : 62) * cfg.tempo;
    const spb = 60 / bpm / 4;   // double croche
    if (this.nextTime < now - 0.2) this.nextTime = now + 0.05;   // reprise après une pause
    while (this.nextTime < now + 0.25) {
      this._tick(this.step % 16, this.nextTime, spb);
      // Au menu, léger balancement (rubato) entre les doubles croches.
      this.nextTime += play ? spb : spb * (this.step % 2 ? 0.94 : 1.06);
      this.step++;
      if (this.step % 16 === 0) this.bar++;
    }
  }

  _tick(s, t, spb) {
    if (s === 0 && this.pending) {
      this.cfg = this.pending; this.pending = null; this.motif = null;
      this.musicTone.frequency.setTargetAtTime(this.cfg.lp, t, 0.8);
      this.verbOut.gain.setTargetAtTime(this.cfg.verb, t, 0.8);
    }
    if (this.mode === 'play') { if (!this.trackOn || t < this.trackSince + 1.5) this._tickPlay(s, t, spb); }
    else if (this.mode === 'menu') this._tickMenu(s, t, spb);
  }

  // Mélodie : motif de 4 à 5 notes, question sur 1 mesure, réponse variée 2 mesures plus loin.
  _melody(s, t, spb, inst, base, out) {
    const phrase = this.bar % 4;
    if (!this.motif || (s === 0 && this.bar % 8 === 0 && this.motifBar !== this.bar)) {
      let d = Math.floor(rand(6, 10));
      this.motif = { rhythm: pick(RHYTHMS), degs: Array.from({ length: 5 }, () => (d += pick([-2, -1, -1, 1, 1, 2]))) };
      this.motifBar = this.bar;
    }
    if (phrase === 1 || phrase === 3) {   // la mesure suivante respire
      if (phrase === 3 && s === 0) this._noteFor(inst, this._deg(5, this.cfg, base), t, spb * 12, out, 0.8);
      return;
    }
    const i = this.motif.rhythm.indexOf(s);
    if (i < 0) return;
    let d = this.motif.degs[i];
    if (phrase === 2) d += i === this.motif.rhythm.length - 1 ? -1 : 1;   // réponse
    const len = (this.motif.rhythm[i + 1] ?? 16) - s;
    this._noteFor(inst, this._deg(d, this.cfg, base), t, spb * len, out, 1);
  }

  _noteFor(inst, midi, t, dur, out, vol) {
    if (inst === 'shaku') this._shaku(midi, t, Math.max(dur, 0.6), out, vol);
    else if (inst === 'shamisen') this._shami(midi, t, out, vol);
    else this._note('koto', midi, { t, vol: vol * 0.9, out, vary: 6 });
  }

  // Shakuhachi : attaque soufflée, note glissée par en dessous (meri-kari), souffle audible.
  _shaku(midi, t, dur, out = this.layers.shaku, vol = 1) {
    const src = this._note('shaku', midi - 0.35, { t, vol: vol * 0.85, out, attack: 0.12, dur: Math.min(dur, 2.4), max: 3 });
    if (!src) return;
    src.playbackRate.setTargetAtTime(src.playbackRate.value * Math.pow(2, 0.35 / 12), t + 0.05, 0.08);
    const c = this.ctx, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    n.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = Math.min(9000, 440 * Math.pow(2, (midi - 69) / 12) * 3); f.Q.value = 2;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05 * vol, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    n.connect(f); f.connect(g); g.connect(out); n.start(t, rand(0, 1)); n.stop(t + 0.5);
  }

  // Shamisen : corde pincée sèche, attaque de plectre (bachi) et léger glissé.
  _shami(midi, t, out = this.layers.shami, vol = 1) {
    const src = this._note('shamisen', midi + 0.25, { t, vol: vol * 0.8, out, dur: 0.22, vary: 8, max: 6 });
    if (src) src.playbackRate.setTargetAtTime(src.playbackRate.value * Math.pow(2, -0.25 / 12), t + 0.01, 0.03);
    this._play('wood-hi', { t, vol: 0.12 * vol, rate: 1.8, out, max: 4 });
  }

  _tickPlay(s, t, spb) {
    const L = this.level, cfg = this.cfg, Ly = this.layers, bar = this.bar % 8;
    const bass = BASS[bar], hi = cfg.root + 12;
    // Koto : ostinato en croches (arpège sur la basse) + basse pincée
    if (s % 2 === 0) {
      const d = bass + [0, 2, 4, 5, 7, 5, 4, 2][s / 2];
      this._note('koto', this._deg(d, cfg, hi), { t, vol: 0.45 * (s % 8 === 0 ? 1 : 0.65), out: Ly.koto, vary: 5 });
    }
    if (s === 0 || (s === 10 && L > 0.5)) this._note('koto', this._deg(bass, cfg, cfg.root), { t, vol: 0.8, out: Ly.koto });
    // Mélodie
    this._melody(s, t, spb, cfg.melody, hi + (cfg.melody === 'koto' ? 12 : 0), cfg.melody === 'shaku' ? Ly.shaku : Ly.melody);
    // Shamisen : riff rythmique (audible à partir d'une intensité moyenne, via le volume de sa couche)
    const si = SHAMI_STEPS.indexOf(s);
    if (si >= 0 && L > 0.35) this._shami(this._deg(bass + SHAMI_DEGS[si], cfg, cfg.root + 12), t, Ly.shami, s % 8 === 0 ? 1 : 0.7);
    // Taiko
    const fill = bar === 7 && L > 0.4 && s >= 8;
    if (s === 0) this._play(L > 0.6 ? 'taiko-o-ff' : 'taiko-o-mf', { t, rate: 0.78, vol: 0.9, out: Ly.drums, vary: 20, max: 3 });
    if (s === 8 && L > 0.3 && !fill) this._play('taiko-o-mf', { t, rate: 0.82, vol: 0.7, out: Ly.drums, vary: 20, max: 3 });
    if ((s === 4 || s === 12 || (s === 14 && L > 0.55)) && !fill) this._play(pick(['taiko-chu', 'taiko-chu2']), { t, vol: 0.5, out: Ly.drums, vary: 30, max: 4 });
    if (fill && [8, 10, 12, 13, 14, 15].includes(s)) this._play(s < 14 ? 'taiko-chu' : 'taiko-tom', { t, vol: 0.35 + (s - 8) * 0.07, rate: 0.9 + (s - 8) * 0.02, out: Ly.drums, vary: 20, max: 4 });
    if (L > 0.7 && s % 2 === 0) this._play('taiko-shime', { t, vol: s % 4 === 0 ? 0.3 : 0.16, out: Ly.drums, vary: 25, max: 4 });
    // Bois (kakko / hyōshigi)
    if (s % 4 === 2) this._play('wood-hi', { t, vol: 0.4, out: Ly.perc, vary: 30, max: 3 });
    // Carillons
    if (s === 0 && Math.random() < 0.35 * cfg.chime) this._note('chime', this._deg(pick([10, 12, 13]), cfg, cfg.root), { t, vol: 0.5, out: Ly.chime, max: 3 });
  }

  _tickMenu(s, t, spb) {
    const cfg = this.cfg, Ly = this.layers, bass = BASS[this.bar % 8], hi = cfg.root + 12;
    // Koto : accords brisés lents, cordes pincées doucement
    if (s === 0) this._note('koto', this._deg(bass, cfg, cfg.root), { t, vol: 0.7, out: Ly.koto });
    if (s % 4 === 0 && Math.random() < 0.85) {
      const d = bass + [0, 2, 4, 7][s / 4] + (Math.random() < 0.2 ? 1 : 0);
      this._note('koto', this._deg(d, cfg, hi), { t: t + rand(0, 0.03), vol: 0.45, out: Ly.koto, vary: 6 });
    }
    // Shakuhachi : longues phrases toutes les 4 mesures
    if (this.bar % 4 === 1 && (s === 0 || s === 8)) {
      const d = s === 0 ? pick([7, 8, 9]) : pick([5, 6]);
      this._shaku(this._deg(d, cfg, cfg.root), t, spb * 7, Ly.shaku, 0.9);
    }
    // Ō-daiko lointain, carillons
    if (s === 0 && this.bar % 4 === 0) this._play('taiko-o-mf', { t, rate: 0.7, vol: 0.5, out: Ly.drums, max: 2 });
    if (s === 8 && Math.random() < 0.3) this._note('chime', this._deg(pick([10, 12]), cfg, cfg.root), { t, vol: 0.4, out: Ly.chime, max: 2 });
  }

  // ---------- Bruitages ----------
  _duck(amount = 0.5, len = 0.6) {
    if (!this.ctx) return;
    const g = this.music.gain, now = this.ctx.currentTime;
    g.cancelScheduledValues(now); g.setTargetAtTime(0.55 * amount, now, 0.03); g.setTargetAtTime(0.55, now + len, 0.3);
  }

  // Fil récupéré : note de la gamme courante, plus aiguë à chaque fil enchaîné.
  coin(combo) {
    if (!this.ctx) return;
    const d = 8 + Math.min(combo, 9);
    this._note('koto', this._deg(d, this.cfg, this.cfg.root + 12), { vol: 0.42, vary: 4, max: 5, verb: 0.3 });
    this._note('chime', this._deg(d + 5, this.cfg, this.cfg.root), { vol: 0.1 + Math.min(combo, 8) * 0.012, max: 3, verb: 0.3 });
    if (combo > 0 && combo % 10 === 0) this.bonus();
  }

  // Petite fanfare (enchaînement de fils, palier de distance).
  bonus() {
    const t = this.ctx?.currentTime; if (t == null) return;
    [0, 2, 4, 7].forEach((d, i) => this._note('koto', this._deg(10 + d, this.cfg, this.cfg.root), { t: t + 0.06 + i * 0.07, vol: 0.38, vary: 4, max: 8, verb: 0.3 }));
    this._play('taiko-chu', { t, vol: 0.5, vary: 20 });
    this._note('chime', this._deg(15, this.cfg, this.cfg.root), { t: t + 0.32, vol: 0.25, verb: 0.5 });
  }

  lane(dir = 0) {
    this._play(pick(['woosh4', 'woosh6', 'woosh5']), { rate: 1.15, vol: 0.32, pan: dir * 0.45, vary: 120, max: 3 });
  }

  turn(dir = 0) {
    this._play(pick(['woosh2', 'woosh3']), { rate: 0.92, vol: 0.5, pan: dir * 0.6, vary: 100, max: 2 });
    this._play('cloth4', { vol: 0.25, vary: 150, max: 2 });
  }

  jump() {
    this._play(pick(['woosh1', 'woosh5']), { rate: 1.3, vol: 0.42, vary: 120, max: 3 });
    this._play('cloth2', { vol: 0.3, rate: 1.1, vary: 150, max: 2 });
  }

  land() {
    const soft = this.dim === 1 || this.dim === 2 || this.dim === 5;   // nuages, eau, neige : atterrissage feutré
    this._play(pick(['land1', 'land2']), { vol: soft ? 0.25 : 0.4, rate: soft ? 0.8 : 1, vary: 120, max: 2 });
    if (!soft) this._play('step-wood', { vol: 0.25, vary: 150, max: 2 });
  }

  slide() {
    this._play('slide1', { vol: 0.4, rate: 0.85, vary: 120, max: 2 });
    this._play('woosh3', { vol: 0.3, rate: 0.7, vary: 80, max: 2 });
  }

  stumble() {
    this._duck(0.45, 0.5);
    this._play(pick(['hit-wood', 'hit-wood2']), { vol: 0.85, vary: 120, max: 2 });
    this._play('hit-body', { vol: 0.6, rate: 0.85, vary: 80, max: 2 });
    this._play('taiko-o-ff', { vol: 0.55, rate: 0.6, max: 2 });
    this.thunder(0.5);
  }

  // Grondement de la tempête : roulement de grosse caisse ralenti et assourdi.
  thunder(vol = 0.6) {
    this._play('taiko-roll', { vol, rate: 0.42, vary: 60, max: 2, verb: 0.5 });
  }

  // Au moment de la chute ou de l'impact fatal : la musique se tait.
  death() {
    this._duck(0.2, 1.4);
    this._play('hit-body', { vol: 0.8, rate: 0.7 });
    this._play('taiko-o-ff', { vol: 0.9, rate: 0.55 });
    this._play('koto-gliss-down', { vol: 0.5, rate: 0.9, verb: 0.4 });
    this.thunder(0.5);
    this.setMode('over');
  }

  // Écran de fin de partie.
  gameOver(record) {
    const t = this.ctx?.currentTime; if (t == null) return;
    if (record) this.record(true);
    else {
      this._play('gong', { vol: 0.55, verb: 0.5, max: 1 });
      [7, 5, 4, 2, 0].forEach((d, i) => this._note('koto', this._deg(d, DIM_MUSIC[0], 62), { t: t + 0.3 + i * 0.22, vol: 0.35, verb: 0.4 }));
    }
    this.setDimension(0, false);
    setTimeout(() => { if (this.mode === 'over') this.setMode('menu'); }, 2600);
  }

  // Nouveau record : glissando, carillons et grand coup de taiko.
  record(final = false) {
    const t = this.ctx?.currentTime; if (t == null) return;
    this._duck(0.35, 1.6);
    this._play('koto-gliss-up', { vol: 0.6, verb: 0.4, max: 1 });
    this._play('taiko-o-ff', { t: t + 0.9, vol: 0.9, rate: 0.7, max: 2 });
    [0, 2, 4].forEach((d, i) => this._note('chime', this._deg(12 + d, DIM_MUSIC[1], 64), { t: t + 0.95 + i * 0.12, vol: 0.32, verb: 0.6 }));
    if (final) this._play('gong', { t: t + 0.9, vol: 0.4, verb: 0.5, max: 1 });
  }

  // Passage d'une dimension à l'autre.
  transition() {
    const t = this.ctx?.currentTime; if (t == null) return;
    this._duck(0.4, 2);
    this._play('koto-gliss-up', { vol: 0.55, verb: 0.5, max: 1 });
    this._play('taiko-roll', { vol: 0.35, rate: 0.8, max: 2 });
    this._play('gong', { t: t + 1.2, vol: 0.35, verb: 0.6, max: 1 });
  }

  // Rugissement lointain du dragon : gong grave et souffle.
  roar() {
    this._play('gong', { vol: 0.35, rate: 0.5, verb: 0.8, max: 2 });
    this._play('woosh3', { vol: 0.4, rate: 0.35, verb: 0.6, max: 2 });
  }

  // ---------- Obstacles ----------
  // Tonneau de saké qui se met à rouler : grondement sourd et coup de bois.
  barrel() {
    this._play('taiko-roll', { vol: 0.45, rate: 0.55, vary: 40, max: 2 });
    this._play('wood-lo', { vol: 0.4, rate: 0.7, max: 2 });
  }
  // Foudre qui frappe une voie : craquement sec puis tonnerre.
  lightning() {
    const t = this.ctx?.currentTime; if (t == null) return;
    this._play('hit-wood2', { vol: 0.7, rate: 1.6, max: 2 });
    this._play('woosh2', { vol: 0.5, rate: 1.8, max: 2 });
    this.thunder(0.75);
  }
  // Bambou qui commence à tomber : grincement, puis souffle.
  creak() {
    this._play('wood-lo', { vol: 0.5, rate: 0.55, vary: 60, max: 2 });
    this._play('woosh3', { vol: 0.4, rate: 0.6, max: 2 });
  }
  // Bambou qui touche le sol, barrière ou tonneau heurtés.
  crack() {
    this._play(pick(['hit-wood', 'hit-wood2']), { vol: 0.7, rate: 0.8, vary: 100, max: 3 });
  }
  // Papier du shōji ou d'une lanterne déchiré.
  tear() {
    this._play('cloth4', { vol: 0.6, rate: 1.3, vary: 80, max: 2 });
    this._play('slide1', { vol: 0.35, rate: 1.6, max: 2 });
  }
  // Traversée d'un tas de feuilles.
  leaves() {
    this._play('slide1', { vol: 0.4, rate: 1.2, vary: 120, max: 2 });
    this._play('cloth2', { vol: 0.3, rate: 0.8, max: 2 });
  }
  // Sur la glace, Kõra glisse sans pouvoir changer de voie.
  slip() {
    this._play('slide1', { vol: 0.35, rate: 1.8, vary: 120, max: 2 });
    this._note('chime', this._deg(13, DIM_MUSIC[5], 62), { vol: 0.12, max: 2 });
  }

  // ---------- Scène d'ouverture ----------
  // Les kitsune sortent de la tempête : grondement et souffle qui monte.
  introApproach() {
    const t = this.ctx?.currentTime; if (t == null) return;
    this.thunder(0.55);
    this._play('woosh3', { t: t + 0.25, vol: 0.4, rate: 0.5, verb: 0.5, max: 2 });
    this._play('taiko-chu', { t: t + 0.55, vol: 0.35, rate: 0.8, max: 2 });
  }

  // Kõra les aperçoit : coup sec de bois, note aiguë du shamisen, la musique se retient.
  introAlert() {
    const t = this.ctx?.currentTime; if (t == null) return;
    this._duck(0.3, 0.9);
    this._play('taiko-shime', { vol: 0.8, max: 2 });
    this._play('wood-hi', { vol: 0.6, rate: 1.3, max: 3 });
    this._note('chime', this._deg(14, DIM_MUSIC[0], 62), { t: t + 0.02, vol: 0.3, verb: 0.4, max: 3 });
    this._play('cloth2', { t: t + 0.05, vol: 0.35, rate: 1.3, max: 2 });
  }

  // Il détale : glissando, souffle et grand coup de taiko qui lance la course.
  introDash() {
    const t = this.ctx?.currentTime; if (t == null) return;
    this._play('koto-gliss-up', { vol: 0.45, rate: 1.25, verb: 0.3, max: 1 });
    this._play(pick(['woosh1', 'woosh2']), { vol: 0.55, rate: 0.9, max: 2 });
    this._play('taiko-o-ff', { t: t + 0.12, vol: 0.75, rate: 0.85, max: 2 });
  }

  // ---------- Boutique ----------
  shopOpen() {
    this._play('wood-hi', { vol: 0.5, vary: 60, max: 3 });
    this._play('koto-gliss-up', { vol: 0.28, rate: 1.2, verb: 0.4, max: 1 });
  }

  // Sélection d'un masque : petit coup de bois et note plus aiguë selon la rareté.
  select(level = 1) {
    const t = this.ctx?.currentTime; if (t == null) return;
    this._play('wood-lo', { vol: 0.45, vary: 80, max: 3 });
    this._note('koto', this._deg(7 + level * 2, DIM_MUSIC[0], 62), { t: t + 0.02, vol: 0.32, vary: 4, max: 3, verb: 0.25 });
  }

  // Achat : pièces qui tintent, puis tampon (taiko shime).
  buy() {
    const t = this.ctx?.currentTime; if (t == null) return;
    this._duck(0.5, 1);
    this._play('ui-confirm', { vol: 0.35, max: 2 });
    [0, 2, 4, 7, 9].forEach((d, i) => this._note('chime', this._deg(10 + d, DIM_MUSIC[0], 62), { t: t + 0.05 + i * 0.06, vol: 0.26, vary: 6, max: 6, verb: 0.35 }));
    this._play('taiko-shime', { t: t + 0.38, vol: 0.7, max: 2 });
    this._play('taiko-chu', { t: t + 0.38, vol: 0.45, max: 2 });
  }

  // Masque légendaire : glissando, gong, carillons en cascade et grand coup d'ō-daiko.
  legendary() {
    const t = this.ctx?.currentTime; if (t == null) return;
    this._duck(0.25, 3);
    this._play('taiko-roll', { vol: 0.5, rate: 0.9, max: 2 });
    this._play('koto-gliss-up', { t: t + 0.15, vol: 0.6, verb: 0.5, max: 1 });
    this._play('taiko-o-ff', { t: t + 1.0, vol: 1, rate: 0.75, max: 2 });
    this._play('gong', { t: t + 1.0, vol: 0.55, verb: 0.6, max: 1 });
    [0, 2, 4, 7, 9, 12, 14].forEach((d, i) => this._note('chime', this._deg(10 + d, DIM_MUSIC[1], 64), { t: t + 1.05 + i * 0.09, vol: 0.3, verb: 0.6, max: 8 }));
    [0, 4, 7].forEach((d, i) => this._note('koto', this._deg(7 + d, DIM_MUSIC[1], 64), { t: t + 1.7 + i * 0.12, vol: 0.4, verb: 0.5, max: 6 }));
  }

  equip() {
    const t = this.ctx?.currentTime; if (t == null) return;
    this._play('cloth2', { vol: 0.4, vary: 120, max: 2 });
    this._play('wood-hi', { vol: 0.5, vary: 60, max: 3 });
    this._note('chime', this._deg(12, DIM_MUSIC[0], 62), { t: t + 0.08, vol: 0.3, verb: 0.4, max: 3 });
    this._note('koto', this._deg(9, DIM_MUSIC[0], 62), { t: t + 0.08, vol: 0.35, verb: 0.3, max: 3 });
  }

  // Solde insuffisant : deux notes graves, sourdes.
  denied() {
    const t = this.ctx?.currentTime; if (t == null) return;
    this._play('wood-lo', { vol: 0.6, rate: 0.8, max: 2 });
    this._note('koto', this._deg(2, DIM_MUSIC[0], 50), { t, vol: 0.4, max: 2 });
    this._note('koto', this._deg(1, DIM_MUSIC[0], 50), { t: t + 0.14, vol: 0.4, max: 2 });
  }

  // ---------- Bonus, trouvailles, missions ----------
  // Bonus ramassé : petit glissando et carillon.
  powerUp() {
    const t = this.ctx?.currentTime; if (t == null) return;
    this._play('koto-gliss-up', { vol: 0.45, rate: 1.3, verb: 0.3, max: 2 });
    [0, 4, 7].forEach((d, i) => this._note('chime', this._deg(12 + d, this.cfg, this.cfg.root), { t: t + 0.05 + i * 0.06, vol: 0.28, verb: 0.4, max: 6 }));
  }
  // L'omamori encaisse un choc.
  shieldBreak() {
    this._play('hit-wood2', { vol: 0.5, rate: 1.3, max: 2 });
    this._play('chime-c6', { vol: 0.35, rate: 0.8, verb: 0.6, max: 2 });
  }
  // Envol en cerf-volant : souffle qui monte.
  fly() {
    this._play('woosh5', { vol: 0.6, rate: 0.7, max: 2 });
    this._play('koto-gliss-up', { vol: 0.35, rate: 0.9, verb: 0.5, max: 1 });
  }
  // Fin d'un bonus.
  powerEnd() { this._play('woosh2', { vol: 0.35, rate: 1.4, max: 2 }); }
  // Cerf-volant sacré retrouvé.
  sacred() { this.legendary(); }
  // Rouleau de légende.
  scroll() {
    const t = this.ctx?.currentTime; if (t == null) return;
    this._play('cloth4', { vol: 0.5, max: 2 });
    [0, 2, 4, 7].forEach((d, i) => this._note('shaku', this._deg(7 + d, this.cfg, this.cfg.root), { t: t + 0.1 + i * 0.12, vol: 0.3, verb: 0.6, max: 4 }));
  }
  // Mission accomplie / multiplicateur qui monte.
  mission(big = false) {
    const t = this.ctx?.currentTime; if (t == null) return;
    this._play('taiko-shime', { vol: 0.6, max: 2 });
    [0, 4, 7, 12].forEach((d, i) => this._note('chime', this._deg(10 + d, this.cfg, this.cfg.root), { t: t + 0.08 + i * 0.07, vol: 0.28, verb: 0.4, max: 6 }));
    if (big) this._play('taiko-o-ff', { t: t + 0.4, vol: 0.8, rate: 0.85, max: 2 });
  }
  // Palier (1 000 m, 2 000 m…) : grand gong et carillon qui monte.
  milestone() {
    const t = this.ctx?.currentTime; if (t == null) return;
    this._play('gong', { vol: 0.5, verb: 0.7, max: 1 });
    [0, 2, 4, 7, 9, 12].forEach((d, i) => this._note('chime', this._deg(7 + d, this.cfg, this.cfg.root), { t: t + 0.15 + i * 0.08, vol: 0.26, verb: 0.5, max: 8 }));
  }
  // Seconde chance : le vent repart.
  revive() {
    this._play('koto-gliss-up', { vol: 0.5, rate: 1.1, verb: 0.5, max: 2 });
    this._play('woosh5', { vol: 0.5, rate: 0.9, max: 2 });
    this._play('chime-c6', { vol: 0.35, verb: 0.6, max: 2 });
  }

  click() {
    this._play('wood-hi', { vol: 0.55, vary: 60, max: 3 });
    this._play('ui-select', { vol: 0.2, vary: 60, max: 2 });
  }
}
