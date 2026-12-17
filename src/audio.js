// Son : musique générative d'inspiration japonaise et bruitages, entièrement synthétisés
// (aucun fichier audio, aucun problème de droits).
//
// Musique : nappe grave, koto pincé sur une gamme pentatonique japonaise, flûte rare,
// tambours taiko dont l'intensité suit la vitesse. Gamme « In » (mélancolique) chez les temples,
// gamme « Yo » (lumineuse) et carillons dans le monde des nuages.

const IN = [0, 1, 5, 7, 8];   // miyako-bushi
const YO = [0, 2, 5, 7, 9];
const ROOT = 146.83;          // ré
const hz = (semi) => ROOT * Math.pow(2, semi / 12);
const note = (scale, deg) => {
  const o = Math.floor(deg / scale.length), i = ((deg % scale.length) + scale.length) % scale.length;
  return scale[i] + o * 12;
};
const rand = (a, b) => a + Math.random() * (b - a);

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem('kora.muted') === '1';
    this.intensity = 0;   // 0 : menu, 1 : course rapide
    this.world = 0;       // 0 : temples, 1 : nuages
    this.night = 0;
    this.deg = 7;         // position mélodique courante
  }

  // À appeler lors d'un geste de l'utilisateur (obligatoire sur iPhone).
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* rien */ }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(c.destination);
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    comp.connect(this.master);
    this.music = c.createGain(); this.music.gain.value = 0.5; this.music.connect(comp);
    this.sfx = c.createGain(); this.sfx.gain.value = 0.75; this.sfx.connect(comp);
    // Réverbération (un temple, de l'espace)
    this.verb = c.createConvolver();
    this.verb.buffer = this._impulse(3.2);
    const vg = c.createGain(); vg.gain.value = 0.32;
    this.verb.connect(vg); vg.connect(comp);
    // Bruit blanc partagé
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this._pad();
    this.step = 0;
    this.nextTime = c.currentTime + 0.1;
    this.timer = setInterval(() => this._schedule(), 80);
  }

  setMuted(m) {
    this.muted = m;
    localStorage.setItem('kora.muted', m ? '1' : '0');
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.05);
  }

  pause(on) {
    if (!this.ctx) return;
    if (on) this.ctx.suspend(); else this.ctx.resume();
  }

  _impulse(sec) {
    const c = this.ctx, len = c.sampleRate * sec, buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    return buf;
  }

  _env(g, t, a, peak, dec) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  }

  _out(node, verb = 0.4, bus = this.sfx) {
    node.connect(bus);
    if (verb) { const s = this.ctx.createGain(); s.gain.value = verb; node.connect(s); s.connect(this.verb); }
  }

  // ---------- Musique ----------
  _pad() {
    const c = this.ctx;
    this.padFilter = c.createBiquadFilter();
    this.padFilter.type = 'lowpass'; this.padFilter.frequency.value = 520; this.padFilter.Q.value = 0.7;
    this.padGain = c.createGain(); this.padGain.gain.value = 0.05;
    this.padFilter.connect(this.padGain);
    this._out(this.padGain, 0.5, this.music);
    this.padOsc = [hz(-12), hz(-12) * 1.004, hz(-5), hz(0) * 0.998].map((f) => {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
      o.connect(this.padFilter); o.start(); return o;
    });
    const lfo = c.createOscillator(), lg = c.createGain();
    lfo.frequency.value = 0.07; lg.gain.value = 180;
    lfo.connect(lg); lg.connect(this.padFilter.frequency); lfo.start();
  }

  _schedule() {
    const c = this.ctx;
    if (c.state !== 'running') return;
    const spb = 60 / (78 + this.intensity * 18) / 2; // croches
    while (this.nextTime < c.currentTime + 0.3) {
      this._beat(this.step, this.nextTime);
      this.nextTime += spb;
      this.step++;
    }
  }

  _beat(step, t) {
    const scale = this.world > 0.5 ? YO : IN;
    const s = step % 16;
    // Koto : promenade mélodique, plus clairsemée la nuit
    const density = 0.5 - this.night * 0.2 + this.intensity * 0.1;
    if (Math.random() < density) {
      this.deg += Math.floor(rand(-2, 3));
      this.deg = Math.max(3, Math.min(13, this.deg));
      const semi = note(scale, this.deg) + (this.world > 0.5 ? 12 : 0);
      if (this.world > 0.5 && Math.random() < 0.35) this._chime(hz(semi + 12), t, 0.05);
      else this._koto(hz(semi), t, 0.16);
      if (Math.random() < 0.15) this._koto(hz(semi - 12 + scale[2]), t + 0.01, 0.08);
    }
    // Basse pincée en début de mesure
    if (s === 0 || s === 8) this._koto(hz(note(scale, step % 64 < 32 ? 0 : 3) - 12), t, 0.2);
    // Taiko pendant la course
    if (this.intensity > 0) {
      if (s === 0 || s === 8) this._taiko(t, 0.5 + this.intensity * 0.4, 1);
      if ((s === 6 || s === 14) && this.intensity > 0.35) this._taiko(t, 0.25 + this.intensity * 0.3, 1.6);
      if (s % 2 === 1 && this.intensity > 0.7) this._taiko(t, 0.12, 2.6);
    }
    // Flûte, de temps en temps
    if (step % 64 === 32 && Math.random() < 0.6) this._flute(hz(note(scale, Math.floor(rand(5, 9)))), t, rand(1.6, 2.6));
  }

  _koto(f, t, vol) {
    const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
    o.type = 'triangle'; o2.type = 'sine';
    o.frequency.setValueAtTime(f * 1.012, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.06);
    o2.frequency.value = f * 2;
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(4200, t); lp.frequency.exponentialRampToValueAtTime(900, t + 0.8);
    const g2 = c.createGain(); g2.gain.value = 0.3;
    o.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g);
    this._env(g, t, 0.004, vol, 1.3);
    this._out(g, 0.45, this.music);
    o.start(t); o2.start(t); o.stop(t + 1.5); o2.stop(t + 1.5);
  }

  _chime(f, t, vol) {
    const c = this.ctx;
    [1, 2.76, 5.4].forEach((r, i) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = f * r;
      this._env(g, t, 0.003, vol / (i + 1), 1.8 / (i + 1));
      o.connect(g); this._out(g, 0.7, this.music);
      o.start(t); o.stop(t + 2);
    });
  }

  _taiko(t, vol, pitch = 1) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(120 * pitch, t); o.frequency.exponentialRampToValueAtTime(45 * pitch, t + 0.18);
    this._env(g, t, 0.003, vol, 0.45);
    o.connect(g); this._out(g, 0.25, this.music);
    o.start(t); o.stop(t + 0.6);
    this._noiseHit(t, 'lowpass', 900 * pitch, 400, 0.04, vol * 0.4, this.music);
  }

  _flute(f, t, dur) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), vib = c.createOscillator(), vg = c.createGain();
    o.type = 'sine'; o.frequency.value = f * 2;
    vib.frequency.value = 5; vg.gain.value = f * 0.012;
    vib.connect(vg); vg.connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07, t + 0.25);
    g.gain.setValueAtTime(0.07, t + dur - 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); this._out(g, 0.8, this.music);
    o.start(t); vib.start(t); o.stop(t + dur + 0.1); vib.stop(t + dur + 0.1);
    this._noiseHit(t, 'bandpass', f * 2, f * 2, 0.3, 0.02, this.music); // souffle
  }

  _noiseHit(t, type, f0, f1, dur, vol, bus = this.sfx, q = 1) {
    const c = this.ctx, src = c.createBufferSource(), flt = c.createBiquadFilter(), g = c.createGain();
    src.buffer = this.noise;
    flt.type = type; flt.Q.value = q;
    flt.frequency.setValueAtTime(f0, t); flt.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    this._env(g, t, Math.min(0.02, dur / 3), vol, dur);
    src.connect(flt); flt.connect(g); this._out(g, 0.2, bus);
    src.start(t); src.stop(t + dur + 0.05);
  }

  // ---------- Bruitages ----------
  _t() { return this.ctx ? this.ctx.currentTime + 0.005 : null; }

  coin(combo) {
    const t = this._t(); if (t === null) return;
    const scale = this.world > 0.5 ? YO : IN;
    const f = hz(note(scale, 10 + Math.min(combo, 9)));
    [1, 2.76, 5.4, 8.9].forEach((r, i) => {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'sine'; o.frequency.value = f * r;
      this._env(g, t, 0.002, 0.12 / (i + 1), 0.5 / (1 + i * 0.5));
      o.connect(g); this._out(g, 0.5);
      o.start(t); o.stop(t + 0.7);
    });
  }

  jump() { const t = this._t(); if (t !== null) this._noiseHit(t, 'bandpass', 500, 2400, 0.25, 0.22, this.sfx, 1.5); }
  slide() { const t = this._t(); if (t !== null) this._noiseHit(t, 'lowpass', 2200, 300, 0.35, 0.22); }
  lane() { const t = this._t(); if (t !== null) this._noiseHit(t, 'bandpass', 900, 1600, 0.12, 0.08, this.sfx, 2); }
  turn() { const t = this._t(); if (t !== null) this._noiseHit(t, 'bandpass', 1400, 500, 0.3, 0.2, this.sfx, 1.2); }

  stumble() {
    const t = this._t(); if (t === null) return;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.2);
    this._env(g, t, 0.003, 0.5, 0.3); o.connect(g); this._out(g, 0.2);
    o.start(t); o.stop(t + 0.4);
    this._noiseHit(t, 'bandpass', 1800, 900, 0.08, 0.3, this.sfx, 3); // bois
    this.thunder(0.5);
  }

  thunder(vol = 0.6) {
    const t = this._t(); if (t === null) return;
    this._noiseHit(t, 'lowpass', 600, 60, 1.8, vol);
    this._noiseHit(t + 0.1, 'lowpass', 300, 40, 2.2, vol * 0.7);
  }

  death() {
    const t = this._t(); if (t === null) return;
    [7, 5, 3, 0].forEach((d, i) => this._koto(hz(note(IN, d)), t + i * 0.16, 0.18));
    this._taiko(t, 0.8, 0.7);
    this.thunder(0.4);
  }

  // Glissando de harpe ascendant (escalier vers le monde des nuages)
  ascend() {
    const t = this._t(); if (t === null) return;
    for (let i = 0; i < 18; i++) this._koto(hz(note(YO, i + 2)), t + i * 0.09, 0.11);
    this._chime(hz(note(YO, 22)), t + 1.7, 0.12);
  }

  // Rugissement lointain du dragon
  roar() {
    const t = this._t(); if (t === null) return;
    const c = this.ctx, bp = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
    bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 1.6;
    lfo.frequency.value = 7; lg.gain.value = 9; lfo.connect(lg);
    for (const det of [1, 1.03, 0.5]) {
      const o = c.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(110 * det, t); o.frequency.linearRampToValueAtTime(150 * det, t + 0.5);
      o.frequency.exponentialRampToValueAtTime(70 * det, t + 2);
      lg.connect(o.frequency); o.connect(bp); o.start(t); o.stop(t + 2.2);
    }
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.1);
    bp.connect(g); this._out(g, 1.0);
    lfo.start(t); lfo.stop(t + 2.2);
  }

  click() { const t = this._t(); if (t !== null) this._koto(hz(12), t, 0.12); }
}
