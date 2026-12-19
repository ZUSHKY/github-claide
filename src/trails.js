// Traînées de la boutique : 15 effets qui suivent la trajectoire réelle de Kõra.
// Chaque traînée combine au plus deux rubans (bandes de triangles qui épousent le chemin parcouru,
// motif calculé par un petit shader) et trois couches de particules (sprites dessinés sur une toile).
// Tout est créé une seule fois puis réutilisé (aucune allocation pendant la course) ; le nombre de
// particules et de segments suit le niveau de qualité du rendu. Purement cosmétique.
import * as THREE from 'three';
import { U } from './atmosphere.js';

const TAU = Math.PI * 2;
const rr = (a, b) => a + Math.random() * (b - a);
const pick = (r) => (Array.isArray(r) ? rr(r[0], r[1]) : r);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const PARTS = [45, 80, 130];   // particules par couche selon la qualité (0 basse, 1 moyenne, 2 haute)
const SEGS = [18, 28, 40];     // segments par ruban
const MAXP = PARTS[2], MAXS = SEGS[2];

// ---------- Sprites (planche de 2 × 2 images de 64 px) ----------
function radial(g, r, stops, x = 0, y = 0) {
  const grd = g.createRadialGradient(x, y, 0, x, y, r);
  for (const [o, c] of stops) grd.addColorStop(o, c);
  g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
}
function glow(g, r, rgb, core = '255,255,255') {
  radial(g, r, [[0, `rgba(${core},1)`], [0.22, `rgba(${rgb},.9)`], [0.55, `rgba(${rgb},.3)`], [1, `rgba(${rgb},0)`]]);
}
function star4(g, r, fill, inner = 4) {
  g.fillStyle = fill; g.beginPath();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, d = i % 2 ? inner : r; g.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
  g.fill();
}
function lumps(g, rgb, a, seed) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 6; i++) {
    const x = (rnd() - 0.5) * 22, y = (rnd() - 0.5) * 22, r = 12 + rnd() * 10;
    radial(g, r, [[0, `rgba(${rgb},${a})`], [1, `rgba(${rgb},0)`]], x, y);
  }
}
function crescent(g, r, color, glowColor) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const h = c.getContext('2d');
  h.fillStyle = color; h.beginPath(); h.arc(32, 32, r, 0, TAU); h.fill();
  h.globalCompositeOperation = 'destination-out';
  h.beginPath(); h.arc(32 + r * 0.45, 32 - r * 0.3, r * 0.85, 0, TAU); h.fill();
  g.shadowColor = glowColor; g.shadowBlur = 10;
  g.drawImage(c, -32, -32);
  g.shadowBlur = 0;
}

const DRAW = {
  petal(g, f) {
    const c = [['#e86a98', '#f7a8c4', '#ffe4ee'], ['#f08cb0', '#fbc4d6', '#fff0f5'], ['#d9608c', '#f49ab8', '#ffd8e6'], ['#f5b6cc', '#ffd6e4', '#ffffff']][f];
    g.rotate(f * 0.6);
    const grd = g.createRadialGradient(0, 8, 2, 0, 0, 24);
    grd.addColorStop(0, c[0]); grd.addColorStop(0.5, c[1]); grd.addColorStop(1, c[2]);
    g.fillStyle = grd; g.beginPath(); g.moveTo(0, 22);
    g.bezierCurveTo(-22, 7, -16, -20, -5, -22); g.lineTo(0, -15); g.lineTo(5, -22);
    g.bezierCurveTo(16, -20, 22, 7, 0, 22); g.fill();
  },
  ember(g, f) {
    const s = [[30, '255,190,80', '255,250,220'], [24, '255,110,30', '255,220,160'], [20, '220,40,10', '255,170,120'], [14, '255,220,140', '255,255,240']][f];
    glow(g, s[0], s[1], s[2]);
  },
  drop(g, f) {
    const r = [18, 14, 10, 22][f];
    radial(g, r + 8, [[0, 'rgba(120,200,255,.35)'], [1, 'rgba(120,200,255,0)']]);
    const grd = g.createRadialGradient(-r * 0.3, -r * 0.35, 1, 0, 0, r);
    grd.addColorStop(0, '#f2fbff'); grd.addColorStop(0.45, '#8fd0f6'); grd.addColorStop(1, '#2a78c8');
    g.fillStyle = grd; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.ellipse(-r * 0.35, -r * 0.4, r * 0.28, r * 0.18, -0.6, 0, TAU); g.fill();
  },
  leaf(g, f) {
    const c = ['#6fae3a', '#8cc24c', '#4f8f2c', '#a7cf5a'][f];
    g.rotate(-0.5 + f * 0.45);
    g.fillStyle = c; g.beginPath(); g.moveTo(-28, 3);
    g.quadraticCurveTo(-4, -11, 28, -1); g.quadraticCurveTo(0, 9, -28, 3); g.fill();
    g.strokeStyle = 'rgba(230,255,190,.7)'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(-26, 3); g.quadraticCurveTo(0, -2, 26, -1); g.stroke();
  },
  puff(g, f) { lumps(g, '236,239,243', 0.5, 11 + f * 7); },
  cloud(g, f) { lumps(g, '255,228,150', 0.45, 5 + f * 13); },
  smoke(g, f) { lumps(g, f === 3 ? '60,10,20' : '18,10,14', 0.55, 3 + f * 17); },
  ink(g, f) {
    g.fillStyle = '#15121a';
    g.beginPath(); g.arc(0, 0, 9 + f * 2.5, 0, TAU); g.fill();
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + f, d = 14 + (i % 2) * 6;
      g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, 2.5 + (i % 3), 0, TAU); g.fill();
    }
  },
  foxfire(g, f) {
    if (f === 3) { glow(g, 18, '60,220,255', '220,255,255'); return; }
    radial(g, 30, [[0, 'rgba(40,210,255,.45)'], [1, 'rgba(40,210,255,0)']], 0, 6);
    g.rotate((f - 1) * 0.25);
    const grd = g.createRadialGradient(0, 10, 1, 0, 4, 26);
    grd.addColorStop(0, '#ffffff'); grd.addColorStop(0.3, '#b8fbff'); grd.addColorStop(0.7, '#22c8ff'); grd.addColorStop(1, 'rgba(10,120,255,0)');
    g.fillStyle = grd; g.beginPath(); g.moveTo(0, -27);
    g.bezierCurveTo(10, -14, 17, 2, 13, 13); g.bezierCurveTo(9, 24, -9, 24, -13, 13);
    g.bezierCurveTo(-16, 3, -6, -8, 0, -27); g.fill();
  },
  foam(g, f) {
    if (f === 3) { for (let i = 0; i < 5; i++) radial(g, 6 + i, [[0, 'rgba(255,255,255,.95)'], [1, 'rgba(220,240,255,0)']], (i - 2) * 6, Math.sin(i * 2) * 6); return; }
    const r = [9, 13, 7][f];
    radial(g, r * 1.8, [[0, 'rgba(255,255,255,1)'], [0.5, f === 2 ? 'rgba(150,215,255,.8)' : 'rgba(235,248,255,.85)'], [1, 'rgba(200,235,255,0)']]);
  },
  kanji(g, f) {
    const ch = ['守', '魂', '祝', '風'][f];
    g.font = 'bold 40px "Noto Serif JP", "Hiragino Mincho ProN", serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = 'rgba(255,180,40,1)'; g.shadowBlur = 12;
    g.fillStyle = '#ffc94a'; g.fillText(ch, 0, 2);
    g.shadowBlur = 0; g.fillStyle = 'rgba(255,248,210,.75)'; g.fillText(ch, 0, 2);
  },
  maple(g, f) {
    const c = ['#e0321c', '#f0642a', '#f59a2e', '#c21f2a'][f];
    g.rotate(f * 0.8);
    radial(g, 28, [[0, 'rgba(255,140,60,.25)'], [1, 'rgba(255,140,60,0)']]);
    g.fillStyle = c; g.beginPath();
    const N = 60;
    for (let i = 0; i <= N; i++) {
      const a = i / N * TAU - Math.PI / 2;
      // Cinq lobes pointus et une fine dentelure
      const lobe = Math.pow(Math.abs(Math.cos(a * 2.5)), 0.6), saw = 1 + 0.08 * Math.sin(a * 25);
      const d = (10 + 16 * lobe) * saw * (a > Math.PI * 0.35 && a < Math.PI * 0.65 ? 0.6 : 1);
      g.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    }
    g.fill();
    g.strokeStyle = 'rgba(120,20,10,.6)'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 26); g.stroke();
  },
  dust(g, f) {
    if (f === 2) { glow(g, 16, '255,210,110'); star4(g, 26, 'rgba(255,240,190,.95)'); return; }
    glow(g, [18, 14, 0, 20][f], ['255,210,110', '255,240,200', '', '255,170,70'][f]);
  },
  spark(g, f) {
    if (f === 0) { glow(g, 18, '170,110,255', '250,240,255'); star4(g, 28, 'rgba(240,225,255,.95)', 3); return; }
    if (f === 2) {
      g.strokeStyle = 'rgba(235,215,255,1)'; g.lineWidth = 2.5; g.shadowColor = '#a060ff'; g.shadowBlur = 8;
      g.beginPath(); g.moveTo(-20, -18); g.lineTo(-4, -4); g.lineTo(-10, 2); g.lineTo(8, 12); g.lineTo(2, 16); g.lineTo(20, 22); g.stroke();
      g.shadowBlur = 0; return;
    }
    glow(g, f === 1 ? 22 : 14, f === 1 ? '150,80,255' : '220,200,255');
  },
  shard(g, f) {
    g.rotate(f * 1.3);
    g.shadowColor = '#ff2a10'; g.shadowBlur = 10;
    const grd = g.createLinearGradient(-10, -20, 10, 20);
    grd.addColorStop(0, '#fff0b0'); grd.addColorStop(0.4, '#ff5a1e'); grd.addColorStop(1, '#8a0008');
    g.fillStyle = grd; g.beginPath();
    if (f % 2) { g.moveTo(0, -24); g.lineTo(9, 4); g.lineTo(2, 22); g.lineTo(-8, 2); }
    else { g.moveTo(-6, -20); g.lineTo(14, -6); g.lineTo(4, 20); g.lineTo(-12, 6); }
    g.fill(); g.shadowBlur = 0;
  },
  star(g, f) {
    if (f === 0) { glow(g, 14, '200,190,255'); star4(g, 28, 'rgba(255,255,255,.95)', 3.5); return; }
    if (f === 1) { glow(g, 12, '110,150,255'); star4(g, 22, 'rgba(200,220,255,.95)', 3); return; }
    crescent(g, 20, f === 2 ? '#fff2c0' : '#efe4ff', f === 2 ? '#ffd870' : '#b080ff');
  },
};

function atlas(name) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  for (let f = 0; f < 4; f++) {
    g.save(); g.translate((f % 2) * 64 + 32, Math.floor(f / 2) * 64 + 32);
    DRAW[name](g, f);
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;   // pas de mélange entre images voisines
  return t;
}

// Tête du dragon (Ryū ancestral), de profil, tournée vers la droite.
function dragonHead() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.translate(64, 64); g.lineJoin = 'round';
  radial(g, 60, [[0, 'rgba(255,214,110,.45)'], [1, 'rgba(255,214,110,0)']]);
  // Crinière en flammes, vers l'arrière
  g.fillStyle = '#e8a52a';
  for (let i = 0; i < 6; i++) {
    const a = 2.3 + i * 0.28;
    g.beginPath(); g.moveTo(-6, -4 + i * 3);
    g.quadraticCurveTo(Math.cos(a) * 30 - 10, Math.sin(a) * 30, Math.cos(a) * 52 - 4, Math.sin(a) * 44 + 4);
    g.quadraticCurveTo(Math.cos(a) * 24 - 6, Math.sin(a) * 18 + 8, -2, 10 + i * 2); g.fill();
  }
  // Cornes
  g.fillStyle = '#fff0b8'; g.strokeStyle = '#7a4a08'; g.lineWidth = 1.6;
  for (const o of [0, 8]) {
    g.beginPath(); g.moveTo(-4 + o, -14); g.quadraticCurveTo(-22 + o, -30, -46 + o, -42);
    g.quadraticCurveTo(-24 + o, -24, -12 + o, -10); g.closePath(); g.fill(); g.stroke();
  }
  // Tête et mâchoire
  const grd = g.createLinearGradient(0, -26, 0, 22);
  grd.addColorStop(0, '#fff3b8'); grd.addColorStop(0.5, '#f0b53a'); grd.addColorStop(1, '#9a5a10');
  g.fillStyle = grd; g.lineWidth = 2;
  g.beginPath(); g.moveTo(-22, -12);
  g.quadraticCurveTo(-2, -28, 20, -15); g.lineTo(50, -9);
  g.quadraticCurveTo(60, -5, 53, 2); g.lineTo(30, 4); g.lineTo(47, 13);
  g.quadraticCurveTo(28, 23, -6, 19); g.quadraticCurveTo(-28, 12, -22, -12);
  g.fill(); g.stroke();
  // Dents
  g.fillStyle = '#fffaf0';
  for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(34 + i * 5, 4.5); g.lineTo(36 + i * 5, 9); g.lineTo(38 + i * 5, 5.5); g.fill(); }
  // Œil d'esprit
  g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(9, -11, 6, 3.6, -0.2, 0, TAU); g.fill();
  g.fillStyle = '#a02800'; g.beginPath(); g.arc(10.5, -11, 2.2, 0, TAU); g.fill();
  // Moustaches
  g.strokeStyle = '#ffe08a'; g.lineWidth = 2.2;
  g.beginPath(); g.moveTo(50, -5); g.bezierCurveTo(30, 18, 0, 30, -40, 42); g.stroke();
  g.beginPath(); g.moveTo(46, 2); g.bezierCurveTo(32, 30, 4, 44, -30, 56); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- Rubans ----------
const MODES = { wind: 0, ink: 1, wave: 2, cosmic: 3, flame: 4, bolt: 5, dragon: 6, glow: 7 };

const RIBBON_VS = `attribute vec3 aT; varying vec3 vT; varying float vNear;
void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
  vT = aT; vNear = smoothstep(1.2, 3.2, -mv.z); }`;

const RIBBON_FS = `uniform float uTime, uAlpha, uI, uReveal, uDissolve, uFlash; uniform vec3 uA, uB;
varying vec3 vT; varying float vNear;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  float u = vT.x, v = vT.y, s = vT.z;
  float head = smoothstep(0.0, 0.1, u), tail = pow(1.0 - u, 1.4);
  vec3 col; float a;
#if MODE == 0
  // Souffle du vent : trois filets blancs qui ondulent et se coupent
  a = 0.0;
  for (int i = 0; i < 3; i++) { float fi = float(i);
    float c = (fi - 1.0) * 0.5 + 0.22 * sin(s * 1.1 + fi * 2.3 + uTime * 1.7);
    a += smoothstep(0.14, 0.0, abs(v - c)) * smoothstep(0.3, 0.6, noise(vec2(s * 0.9 - uTime * 0.6, fi * 5.0))); }
  col = mix(uB, uA, clamp(a, 0.0, 1.0)); a = min(a, 1.0) * head * tail;
#elif MODE == 1
  // Encre sumi : bord déchiqueté, traits de pinceau sec, s'amincit vers la queue
  float n = noise(vec2(s * 2.2, v * 2.5 + 3.0)), n2 = noise(vec2(s * 0.7, v * 16.0));
  float th = 0.05 + u * 0.6 + (n - 0.5) * 0.35;
  a = smoothstep(th, th + 0.08, (1.0 - abs(v)) * (0.75 + 0.5 * n));
  a *= 0.55 + 0.45 * smoothstep(0.25, 0.6, n2);
  col = mix(uA, uB, smoothstep(0.4, 0.8, n2) * 0.6);
  a *= head * (1.0 - smoothstep(0.75, 1.0, u));
#elif MODE == 2
  // Vague impériale : eau rayée, crête d'écume qui roule
  float y = v * 0.5 + 0.5;
  float crest = 0.72 + 0.12 * sin(s * 3.0 - uTime * 4.0) + 0.08 * noise(vec2(s * 4.0, uTime));
  float body = smoothstep(crest + 0.02, crest - 0.05, y);
  float stripes = 0.5 + 0.5 * sin(s * 6.0 - y * 9.0 + uTime * 3.0);
  col = mix(uA, uB, y * 0.8 + stripes * 0.2);
  float foam = clamp(smoothstep(0.1, 0.0, abs(y - crest)) + step(0.62, noise(vec2(s * 9.0 - uTime * 2.0, y * 9.0))) * smoothstep(crest - 0.25, crest, y) * 0.8, 0.0, 1.0);
  col = mix(col, vec3(1.0), foam);
  a = max(body * 0.85, foam) * head * tail * smoothstep(0.0, 0.2, y);
#elif MODE == 3
  // Tsukuyomi : nébuleuse violette et bleue, étoiles qui scintillent
  float n = noise(vec2(s * 1.3 - uTime * 0.4, v * 1.8 + uTime * 0.2));
  float band = pow(1.0 - abs(v), 1.6);
  col = mix(uA, uB, 0.5 + 0.5 * sin(s * 0.8 + v * 1.5 + uTime)) * (0.5 + 0.8 * n);
  vec2 g = vec2(s * 7.0, v * 3.5), id = floor(g); float h = hash(id);
  float d = length(fract(g) - 0.5 - (vec2(hash(id + 1.3), hash(id + 7.1)) - 0.5) * 0.6);
  float st = step(0.8, h) * smoothstep(0.13, 0.0, d) * (0.5 + 0.5 * sin(uTime * 6.0 + h * 40.0));
  col += vec3(1.0, 0.95, 1.0) * st * 3.0;
  a = (band * 0.75 + st) * head * tail;
#elif MODE == 4
  // Oni : flammes qui lèchent le ruban, cœur jaune, bords rouge sombre
  float n = noise(vec2(s * 2.5 + uTime * 5.0, v * 2.0)), n2 = noise(vec2(s * 5.0 + uTime * 8.0, v * 4.0 + 9.0));
  float f = clamp((1.0 - abs(v)) * (0.55 + 0.7 * n) - u * 0.55 + n2 * 0.25, 0.0, 1.0);
  col = mix(uA, uB, smoothstep(0.35, 0.85, f)) * (0.6 + f * 1.6);
  a = smoothstep(0.08, 0.4, f) * head;
#elif MODE == 5
  // Foudre : cœur blanc, halo violet
  float core = smoothstep(0.35, 0.0, abs(v));
  col = mix(uA, uB, core) * (1.0 + core * 2.5);
  a = (pow(1.0 - abs(v), 2.0) * 0.6 + core) * head * tail * uFlash;
#elif MODE == 6
  // Dragon : écailles en quinconce, crête dorsale, apparition puis dissolution
  vec2 g = vec2(s * 6.0, v * 2.2); g.x += mod(floor(g.y), 2.0) * 0.5;
  float sc = smoothstep(0.55, 0.3, length(fract(g) - vec2(0.5, 0.2)));
  float belly = smoothstep(-0.2, -0.9, v);
  float tri = 1.0 - abs(fract(s * 4.0) * 2.0 - 1.0);
  float lim = v > 0.0 ? 0.7 + 0.3 * tri : 0.7;
  float body = smoothstep(lim, lim - 0.08, abs(v));
  col = mix(uA, uB, sc * 0.6 + belly * 0.5);
  col = mix(col, uB * 1.2, step(0.7, v));
  col += uB * smoothstep(lim - 0.3, lim, abs(v)) * 0.5;
  float n = noise(vec2(s * 3.0, v * 3.0));
  col += uB * smoothstep(0.1, 0.0, n - uDissolve) * 2.0;
  a = body * smoothstep(uReveal, uReveal - 0.08, u) * step(uDissolve, n) * smoothstep(0.0, 0.04, u);
#else
  // Halo doux qui accompagne les traînées rares
  float n = noise(vec2(s * 1.6 - uTime * 1.2, v * 2.0));
  col = mix(uA, uB, n);
  a = pow(1.0 - abs(v), 2.2) * (0.55 + 0.6 * n) * head * tail;
#endif
  a *= uAlpha * vNear;
  if (a < 0.004) discard;
  gl_FragColor = vec4(col * uI, a);
}`;

class Ribbon {
  constructor(scene) {
    const nv = (MAXS + 1) * 2;
    this.pos = new Float32Array(nv * 3); this.t = new Float32Array(nv * 3);
    this.P = new Float32Array((MAXS + 1) * 3);   // points du chemin
    this.C = new Float32Array((MAXS + 1) * 3);   // centre du ruban après décalage (pour semer des particules)
    this.jit = new Float32Array((MAXS + 1) * 2); // zigzag de la foudre
    this.count = 0; this.jitT = 0; this.flash = 1;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('aT', new THREE.BufferAttribute(this.t, 3));
    const idx = [];
    for (let k = 0; k < MAXS; k++) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    geo.setIndex(idx);
    this.mesh = new THREE.Mesh(geo);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.visible = false;
    scene.add(this.mesh);
  }
}

// ---------- Couches de particules ----------
const POINTS_VS = `attribute vec4 aData; varying float vA; varying float vR; varying float vF; uniform float uScale;
void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
  gl_PointSize = min(aData.x * uScale / -mv.z, 220.0);
  vA = aData.y * smoothstep(1.0, 2.6, -mv.z); vR = aData.z; vF = aData.w; }`;
const POINTS_FS = `uniform sampler2D map; uniform float uI; varying float vA; varying float vR; varying float vF;
void main() { vec2 p = gl_PointCoord - 0.5; float c = cos(vR), s = sin(vR);
  vec2 q = vec2(c * p.x - s * p.y, s * p.x + c * p.y) + 0.5;
  if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) discard;
  vec4 t = texture2D(map, vec2((mod(vF, 2.0) + q.x) * 0.5, 1.0 - (floor(vF / 2.0) + q.y) * 0.5));
  gl_FragColor = vec4(t.rgb * uI, t.a * vA); if (gl_FragColor.a < 0.01) discard; }`;

class Layer {
  constructor(scene) {
    this.pos = new Float32Array(MAXP * 3); this.data = new Float32Array(MAXP * 4);
    this.life = new Float32Array(MAXP); this.max = new Float32Array(MAXP); this.size = new Float32Array(MAXP);
    this.rot = new Float32Array(MAXP); this.spin = new Float32Array(MAXP); this.ph = new Float32Array(MAXP);
    this.vel = new Float32Array(MAXP * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('aData', new THREE.BufferAttribute(this.data, 4));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: null }, uScale: U.uPointScale, uI: { value: 1 } },
      vertexShader: POINTS_VS, fragmentShader: POINTS_FS, transparent: true, depthWrite: false,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false; this.points.renderOrder = 4; this.points.visible = false;
    scene.add(this.points);
    this.cfg = null; this.acc = 0; this.next = 0;
  }
  clear() { this.life.fill(0); this.data.fill(0); this.acc = 0; this.next = 0; }
}

// ---------- Les 15 traînées ----------
// Rubans : mode (motif), add (lumière additive), w (demi-largeur, m), len (part de la longueur),
//   a / b (couleurs), alpha, up (hauteur), start (recul de la tête, m), off ('bolt' | 'serpent' | 'wave').
// Couches : spr (sprites), add, rate (par seconde à pleine vitesse), life, size (m), grow (croissance),
//   fade ('inout' | 'out' | 'flicker' | 'twinkle' | 'soft'), alpha, frames, at (point d'apparition),
//   v (vitesse), grav, drag, wobble (flottement), spin, along (le long du ruban), burst (suit le cycle du dragon).
// i : intensité lumineuse (les communes restent sobres, les rares et légendaires brillent davantage).
const FX = {
  kaze: { i: 1, ribbons: [{ mode: 'wind', w: 0.48, len: 1.1, a: 0xffffff, b: 0xc4d6e6, alpha: 0.95 }] },
  sakura: { i: 1, layers: [{ spr: 'petal', rate: 30, life: [1.3, 2.0], size: [0.15, 0.24], fade: 'inout',
    at: { back: [0.15, 0.45], side: 0.35, up: [-0.2, 0.25] }, v: { side: 0.5, up: [-0.2, 0.45], back: [-0.2, 0.4] }, grav: -0.9, wobble: 1.2, spin: 3 }] },
  hinoko: { i: 1.5, layers: [{ spr: 'ember', add: true, rate: 55, life: [0.5, 0.9], size: [0.09, 0.2], grow: -0.6, fade: 'flicker',
    v: { side: 0.35, up: [0.4, 1.0], back: [0, 0.3] }, grav: 0.5, wobble: 0.6 }] },
  sumi: { i: 1, ribbons: [{ mode: 'ink', w: 0.32, len: 0.85, a: 0x141018, b: 0x3a3440, alpha: 0.9 }],
    layers: [{ spr: 'ink', rate: 9, life: [0.5, 0.8], size: [0.06, 0.12], fade: 'out', v: { side: 0.4, up: [0.2, 0.6], back: [0, 0.3] }, grav: -3 }] },
  tsuyu: { i: 1, layers: [{ spr: 'drop', rate: 26, life: [0.8, 1.3], size: [0.06, 0.12], fade: 'inout',
    v: { side: 0.3, up: [0, 0.4], back: [0, 0.3] }, grav: -1.4, drag: 0.5 }] },
  take: { i: 1, layers: [{ spr: 'leaf', rate: 24, life: [1.2, 1.8], size: [0.2, 0.32], fade: 'inout',
    v: { side: 0.7, up: [-0.1, 0.5], back: [0, 0.4] }, grav: -0.3, wobble: 1.8, spin: 4.5 }] },
  asagiri: { i: 1, layers: [{ spr: 'puff', rate: 14, life: [1.4, 2.2], size: [0.4, 0.65], grow: 1.4, fade: 'soft', alpha: 0.4, spin: 0.4,
    v: { side: 0.15, up: [0, 0.2], back: [0, 0.2] } }] },

  kitsunebi: { i: 1.6, ribbons: [{ mode: 'glow', add: true, w: 0.26, len: 0.8, a: 0x1ec8ff, b: 0x9ffcff, alpha: 0.35 }],
    layers: [
      { spr: 'foxfire', add: true, rate: 18, frames: [0, 1, 2], life: [0.7, 1.2], size: [0.18, 0.3], grow: -0.4, fade: 'flicker',
        at: { back: [0.2, 0.6], side: 0.4, up: [-0.15, 0.25] }, v: { side: 0.3, up: [0.2, 0.6], back: [0, 0.2] }, wobble: 1.4 },
      { spr: 'foxfire', add: true, rate: 22, frames: [3], life: [0.4, 0.9], size: [0.04, 0.08], fade: 'twinkle', along: true,
        v: { side: 0.5, up: [0, 0.6], back: [0, 0.2] } }] },
  oonami: { i: 1.2, ribbons: [{ mode: 'wave', w: 0.36, len: 1.0, a: 0x1d5fae, b: 0x7fd4ff, alpha: 0.9, off: 'wave' }],
    layers: [{ spr: 'foam', rate: 28, life: [0.5, 0.9], size: [0.05, 0.12], fade: 'out', along: true,
      v: { side: 0.5, up: [0.4, 1.1], back: [0, 0.2] }, grav: -3 }] },
  shodo: { i: 1.5, ribbons: [{ mode: 'glow', add: true, w: 0.22, len: 0.9, a: 0xffa020, b: 0xffe9a0, alpha: 0.3 }],
    layers: [
      { spr: 'kanji', add: true, rate: 3.4, life: [1.4, 2.0], size: [0.3, 0.42], grow: 0.6, fade: 'inout', along: true,
        v: { side: 0.1, up: [0.1, 0.3], back: [0, 0.1] }, spin: 0.3 },
      { spr: 'dust', add: true, rate: 24, life: [0.6, 1.2], size: [0.03, 0.07], fade: 'twinkle', along: true,
        v: { side: 0.3, up: [0, 0.4], back: [0, 0.2] } }] },
  raijin: { i: 1.8, ribbons: [
      { mode: 'bolt', add: true, w: 0.12, len: 0.9, a: 0x7a3cff, b: 0xf2e6ff, off: 'bolt' },
      { mode: 'bolt', add: true, w: 0.09, len: 0.75, a: 0x9a5cff, b: 0xffffff, off: 'bolt', up: 0.12 }],
    layers: [{ spr: 'spark', add: true, rate: 26, life: [0.2, 0.45], size: [0.05, 0.12], fade: 'flicker', along: true, spin: 6,
      v: { side: 0.8, up: [-0.3, 0.8], back: [0, 0.3] } }] },
  momiji: { i: 1.3, ribbons: [{ mode: 'glow', add: true, w: 0.3, len: 0.8, a: 0xff5a1a, b: 0xffc060, alpha: 0.18 }],
    layers: [
      { spr: 'maple', rate: 20, life: [1.3, 2.0], size: [0.17, 0.27], fade: 'inout',
        v: { side: 0.6, up: [-0.1, 0.5], back: [0, 0.4] }, grav: -0.7, wobble: 1.3, spin: 3 },
      { spr: 'dust', add: true, rate: 26, life: [0.6, 1.2], size: [0.03, 0.07], fade: 'twinkle',
        v: { side: 0.4, up: [0, 0.5], back: [0, 0.3] } }] },

  ryu: { i: 1.6, head: true, cycle: 5.5, ribbons: [
      { mode: 'dragon', w: 0.17, len: 1.35, start: 0.45, a: 0xc8901e, b: 0xffe7a0, up: 0.15, off: 'serpent' },
      { mode: 'glow', add: true, w: 0.4, len: 1.0, a: 0xffb43a, b: 0xfff0b0, alpha: 0.22 }],
    layers: [
      { spr: 'dust', add: true, rate: 30, life: [0.6, 1.3], size: [0.04, 0.09], fade: 'twinkle', along: true, burst: true,
        v: { side: 0.5, up: [0, 0.6], back: [0, 0.2] } },
      { spr: 'cloud', rate: 6, life: [1.2, 1.8], size: [0.3, 0.5], grow: 1, fade: 'soft', alpha: 0.4, along: true,
        v: { side: 0.2, up: [0, 0.2], back: [0, 0.2] }, spin: 0.3 },
      { spr: 'dust', add: true, rate: 4, frames: [2], life: [0.6, 1.0], size: [0.12, 0.2], fade: 'twinkle', along: true, spin: 1 }] },
  oni: { i: 1.7, ribbons: [{ mode: 'flame', add: true, w: 0.34, len: 1.0, a: 0x6a0008, b: 0xff7a1e }],
    layers: [
      { spr: 'smoke', rate: 14, life: [1.0, 1.6], size: [0.3, 0.55], grow: 1.2, fade: 'soft', alpha: 0.55, along: true, spin: 0.5,
        v: { side: 0.2, up: [0.2, 0.6], back: [0, 0.2] } },
      { spr: 'shard', add: true, rate: 14, life: [0.4, 0.8], size: [0.08, 0.16], fade: 'out', spin: 6,
        v: { side: 1.0, up: [0.2, 0.9], back: [0, 0.4] }, grav: -1 },
      { spr: 'ember', add: true, rate: 24, frames: [1, 2], life: [0.4, 0.8], size: [0.06, 0.12], fade: 'flicker', along: true,
        v: { side: 0.4, up: [0.4, 1.0], back: [0, 0.2] } }] },
  tsukuyomi: { i: 1.8, ribbons: [{ mode: 'cosmic', add: true, w: 0.36, len: 1.2, a: 0x6a2cff, b: 0x2f7bff }],
    layers: [
      { spr: 'star', add: true, rate: 24, frames: [0, 1], life: [0.7, 1.4], size: [0.06, 0.14], fade: 'twinkle', along: true, spin: 1,
        v: { side: 0.3, up: [0, 0.3], back: [0, 0.2] } },
      { spr: 'star', add: true, rate: 2.5, frames: [2, 3], life: [1.4, 2.0], size: [0.2, 0.3], fade: 'inout', along: true, spin: 0.6,
        v: { side: 0.15, up: [0.05, 0.25], back: [0, 0.1] } }] },
};
export const TRAIL_FX = FX;

const Y = new THREE.Vector3(0, 1, 0);
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpC = new THREE.Vector3(), tmpD = new THREE.Vector3();

export class Trail {
  // tier() : niveau de qualité du rendu (0 à 2), relu à chaque image (il peut baisser en cours de partie).
  constructor(scene, camera, tier = () => 2) {
    this.camera = camera; this.tier = tier;
    this.ribbons = [new Ribbon(scene), new Ribbon(scene)];
    this.layers = [new Layer(scene), new Layer(scene), new Layer(scene)];
    this.mats = {}; this.tex = {};
    this.H = 200;
    this.hist = new Float32Array(this.H * 3); this.hn = 0; this.hh = 0;
    this.ex = 0; this.ey = 0; this.ez = 0; this.odo = 0; this.len = 0; this.orb = 0; this.clock = 0;
    this.back = new THREE.Vector3(); this.side = new THREE.Vector3();
    this.mode = null; this.burst = 1; this.speed = 0;
    this.id = 'notrail'; this.fx = null;
    this.head = null; this.scene = scene;
  }

  set(id) {
    if (id === this.id) return;
    this.id = id;
    this.fx = FX[id] || null;
    for (const r of this.ribbons) { r.mesh.visible = false; r.count = 0; r.cfg = null; }
    for (const l of this.layers) { l.points.visible = false; l.cfg = null; l.clear(); }
    if (this.head) this.head.visible = false;
    if (!this.fx) return;
    const fx = this.fx;
    (fx.ribbons || []).forEach((c, j) => {
      const key = `${id}:${j}`;
      this.mats[key] ||= new THREE.ShaderMaterial({
        defines: { MODE: MODES[c.mode] },
        uniforms: {
          uTime: { value: 0 }, uAlpha: { value: c.alpha ?? 1 }, uI: { value: fx.i }, uReveal: { value: 2 }, uDissolve: { value: 0 },
          uFlash: { value: 1 }, uA: { value: new THREE.Color(c.a) }, uB: { value: new THREE.Color(c.b) },
        },
        vertexShader: RIBBON_VS, fragmentShader: RIBBON_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide,
        blending: c.add ? THREE.AdditiveBlending : THREE.NormalBlending,
      });
      this.ribbons[j].mesh.material = this.mats[key];
      this.ribbons[j].cfg = c;
    });
    (fx.layers || []).forEach((c, j) => {
      const l = this.layers[j];
      l.cfg = c;
      this.tex[c.spr] ||= atlas(c.spr);
      l.mat.uniforms.map.value = this.tex[c.spr];
      l.mat.uniforms.uI.value = c.add ? fx.i : 1;
      const b = c.add ? THREE.AdditiveBlending : THREE.NormalBlending;
      if (l.mat.blending !== b) { l.mat.blending = b; l.mat.needsUpdate = true; }
      l.points.visible = true;
    });
    if (fx.head && !this.head) {
      this.head = new THREE.Sprite(new THREE.SpriteMaterial({ map: dragonHead(), transparent: true, depthWrite: false }));
      this.head.renderOrder = 5; this.head.visible = false;
      this.scene.add(this.head);
    }
  }

  reset() { this.hn = 0; this.len = 0; for (const r of this.ribbons) r.count = 0; }

  push(x, y, z) {
    const h = this.hist;
    if (this.hn) { const i = this.hh * 3; if (Math.hypot(x - h[i], y - h[i + 1], z - h[i + 2]) < 0.05) return; }
    this.hh = (this.hh + 1) % this.H;
    h[this.hh * 3] = x; h[this.hh * 3 + 1] = y; h[this.hh * 3 + 2] = z;
    this.hn = Math.min(this.hn + 1, this.H);
  }

  // Longueur de chemin disponible derrière l'émetteur (bornée par L).
  avail(L) {
    const h = this.hist, H = this.H;
    let ax = this.ex, ay = this.ey, az = this.ez, acc = 0, i = this.hh;
    for (let n = 0; n < this.hn && acc < L; n++) {
      const bx = h[i * 3], by = h[i * 3 + 1], bz = h[i * 3 + 2];
      acc += Math.hypot(bx - ax, by - ay, bz - az);
      ax = bx; ay = by; az = bz; i = (i - 1 + H) % H;
    }
    return Math.min(acc, L);
  }

  // n + 1 points régulièrement espacés de start à L le long du chemin (de la tête vers la queue).
  sample(P, L, start, n) {
    const h = this.hist, H = this.H;
    let ax = this.ex, ay = this.ey, az = this.ez, bx = ax, by = ay, bz = az, seg = 0, acc = 0;
    let i = this.hh, left = this.hn;
    const next = () => {
      if (!left) return false;
      bx = h[i * 3]; by = h[i * 3 + 1]; bz = h[i * 3 + 2];
      i = (i - 1 + H) % H; left--;
      seg = Math.hypot(bx - ax, by - ay, bz - az);
      return true;
    };
    if (!next()) return 0;
    for (let k = 0; k <= n; k++) {
      const td = start + (L - start) * k / n;
      while (acc + seg < td - 1e-6) { acc += seg; ax = bx; ay = by; az = bz; if (!next()) return k; }
      const f = seg > 1e-5 ? Math.min(1, (td - acc) / seg) : 0;
      P[k * 3] = ax + (bx - ax) * f; P[k * 3 + 1] = ay + (by - ay) * f; P[k * 3 + 2] = az + (bz - az) * f;
    }
    return n + 1;
  }

  // mode : 'run' (course), 'idle' (menus et boutique : la traînée tourne autour de Kõra),
  // 'stop' (chute, fin de partie : plus rien n'apparaît, le reste s'efface), 'frozen' (pause).
  update(dt, time, pos, yaw, speed, mode = speed > 0 ? 'run' : 'idle') {
    if (!this.fx || mode === 'frozen') return;
    const fx = this.fx, tier = clamp(this.tier() | 0, 0, 2);
    this.clock += dt; this.speed = mode === 'run' ? speed : 0;
    if (mode !== this.mode) {
      if (mode === 'idle' || this.mode === 'idle' || this.mode === null) this.reset();
      this.mode = mode;
    }
    const B = this.back, S = this.side;
    let ex, ey, ez;
    if (mode === 'idle') {
      // Aperçu (menu, boutique) : l'émetteur décrit un anneau incliné autour de Kõra, face à la caméra :
      // la moitié avant passe sous le masque, la moitié arrière remonte derrière la tête.
      const a = (this.orb += dt * 2.2), R = 1.2, ca = Math.cos(a), sa = Math.sin(a);
      tmpA.setFromMatrixColumn(this.camera.matrixWorld, 0); tmpA.y = 0; tmpA.normalize();   // droite de l'écran
      tmpB.set(this.camera.position.x - pos.x, 0, this.camera.position.z - pos.z).normalize();   // vers la caméra
      ex = pos.x + (tmpA.x * ca + tmpB.x * sa * 0.75) * R;
      ey = pos.y + 0.05 - sa * 0.35 * R;
      ez = pos.z + (tmpA.z * ca + tmpB.z * sa * 0.75) * R;
      B.set(tmpA.x * sa - tmpB.x * ca * 0.75, ca * 0.35, tmpA.z * sa - tmpB.z * ca * 0.75).normalize();
      S.set(tmpA.x * ca + tmpB.x * sa, 0, tmpA.z * ca + tmpB.z * sa);
    } else {
      B.set(Math.sin(yaw), 0, Math.cos(yaw)); S.set(Math.cos(yaw), 0, -Math.sin(yaw));
      ex = pos.x + B.x * 0.25; ey = pos.y + 0.02; ez = pos.z + B.z * 0.25;
    }
    const moved = Math.hypot(ex - this.ex, ey - this.ey, ez - this.ez);
    if (moved > 5) this.reset(); else this.odo += moved;   // saut (nouvelle partie, seconde chance)
    this.ex = ex; this.ey = ey; this.ez = ez;
    this.push(ex, ey, ez);

    // La traînée s'allonge avec la vitesse et se rétracte doucement quand Kõra s'arrête.
    const L0 = mode === 'run' ? clamp(1 + speed * 0.2, 1.5, 5.4) : mode === 'idle' ? 3.2 : 0;
    this.len += (L0 - this.len) * (1 - Math.exp(-dt * (L0 > this.len ? 2.5 : 5)));
    const rateK = mode === 'run' ? 0.4 + 0.6 * Math.min(1, speed / 20) : mode === 'idle' ? 0.6 : 0;

    // Cycle du dragon : il se forme de la tête vers la queue, vole, puis se dissout en poussière d'or.
    let reveal = 2, dissolve = 0, headA = 0;
    if (fx.cycle) {
      const ph = (this.clock % fx.cycle) / fx.cycle, ss = THREE.MathUtils.smoothstep;
      reveal = ss(ph, 0, 0.3) * 1.12; dissolve = ss(ph, 0.7, 0.97) * 1.05;
      headA = ss(ph, 0, 0.06) * (1 - ss(ph, 0.78, 0.95));
      this.burst = 1 + 3 * Math.sin(Math.PI * ss(ph, 0.7, 1));
    }

    const n = SEGS[tier], cam = this.camera.position;
    (fx.ribbons || []).forEach((c, j) => this.updateRibbon(this.ribbons[j], c, n, dt, time, reveal, dissolve, cam));
    if (this.head) this.updateHead(fx, headA);
    (fx.layers || []).forEach((c, j) => this.updateLayer(this.layers[j], c, dt, time, rateK, PARTS[tier]));
  }

  updateRibbon(r, c, n, dt, time, reveal, dissolve, cam) {
    const start = c.start || 0;
    const L = this.avail(this.len * (c.len || 1));
    if (L - start < 0.12) { r.mesh.visible = false; r.count = 0; return; }
    const cnt = this.sample(r.P, L, start, n);
    if (cnt < 2) { r.mesh.visible = false; r.count = 0; return; }
    r.mesh.visible = true; r.count = cnt;
    const u = r.mesh.material.uniforms;
    u.uTime.value = time; u.uReveal.value = reveal; u.uDissolve.value = dissolve;
    if (c.off === 'bolt' && (r.jitT -= dt) <= 0) {
      // Nouvel arc : zigzag tiré au hasard, éclat variable, parfois un instant éteint
      r.jitT = rr(0.05, 0.11);
      for (let k = 0; k < r.jit.length; k++) r.jit[k] = rr(-1, 1);
      r.flash = Math.random() < 0.15 ? 0 : rr(0.6, 1.25);
      u.uFlash.value = r.flash;
    }
    const P = r.P, C = r.C, pos = r.pos, T = r.t, last = cnt - 1, ss = THREE.MathUtils.smoothstep;
    let psx = 0, psy = 0, psz = 0;
    for (let k = 0; k < cnt; k++) {
      const uu = k / last;
      const k0 = Math.max(0, k - 1), k1 = Math.min(last, k + 1);
      tmpA.set(P[k0 * 3] - P[k1 * 3], P[k0 * 3 + 1] - P[k1 * 3 + 1], P[k0 * 3 + 2] - P[k1 * 3 + 2]);   // vers la tête
      tmpB.set(cam.x - P[k * 3], cam.y - P[k * 3 + 1], cam.z - P[k * 3 + 2]);
      tmpC.crossVectors(tmpA, tmpB);   // ruban tourné vers la caméra
      if (tmpC.lengthSq() < 1e-6) tmpC.crossVectors(tmpA, Y);
      if (tmpC.lengthSq() < 1e-8) tmpC.copy(this.side);
      tmpC.normalize();
      if (k && tmpC.x * psx + tmpC.y * psy + tmpC.z * psz < 0) tmpC.negate();   // pas de vrille
      psx = tmpC.x; psy = tmpC.y; psz = tmpC.z;
      // Largeur selon le motif
      let w = c.w;
      if (c.mode === 'dragon') w *= (1 - 0.8 * Math.pow(uu, 1.5));
      else if (c.mode === 'bolt') w *= 0.6 + 0.4 * Math.sin(Math.PI * uu);
      else if (c.mode === 'wave' || c.mode === 'cosmic') w *= (0.35 + 0.65 * ss(uu, 0, 0.22)) * (1 - 0.25 * uu);
      else w *= (0.35 + 0.65 * ss(uu, 0, 0.18)) * (1 - 0.55 * uu);
      // Décalage du centre
      let ox = 0, oy = c.up || 0;
      if (c.off === 'serpent') { const ph = uu * 8 - time * 5; ox = Math.sin(ph) * 0.22 * Math.min(1, uu * 6); oy += Math.cos(ph) * 0.12; }
      else if (c.off === 'bolt') { const e = Math.sin(Math.PI * uu); ox = r.jit[k * 2] * 0.22 * e; oy += r.jit[k * 2 + 1] * 0.16 * e; }
      else if (c.off === 'wave') oy += Math.sin(uu * 5 - time * 3) * 0.06;
      const cx = P[k * 3] + tmpC.x * ox, cy = P[k * 3 + 1] + tmpC.y * ox + oy, cz = P[k * 3 + 2] + tmpC.z * ox;
      C[k * 3] = cx; C[k * 3 + 1] = cy; C[k * 3 + 2] = cz;
      const i = k * 6;
      pos[i] = cx - tmpC.x * w; pos[i + 1] = cy - tmpC.y * w; pos[i + 2] = cz - tmpC.z * w;
      pos[i + 3] = cx + tmpC.x * w; pos[i + 4] = cy + tmpC.y * w; pos[i + 5] = cz + tmpC.z * w;
      const s = this.odo - (start + (L - start) * uu);   // abscisse « monde » : le motif reste posé sur le chemin
      T[i] = uu; T[i + 1] = -1; T[i + 2] = s; T[i + 3] = uu; T[i + 4] = 1; T[i + 5] = s;
    }
    const g = r.mesh.geometry;
    g.setDrawRange(0, last * 6);
    g.attributes.position.needsUpdate = true; g.attributes.aT.needsUpdate = true;
  }

  // Tête du dragon : au bout du corps, tournée dans le sens du vol (calculé à l'écran).
  updateHead(fx, a) {
    const r = this.ribbons[0], h = this.head;
    h.visible = !!fx.head && r.count > 3 && a > 0.01;
    if (!h.visible) return;
    const C = r.C;
    h.position.set(C[0], C[1] + 0.04, C[2]);
    tmpA.set(C[0], C[1], C[2]).project(this.camera);
    tmpB.set(C[9], C[10], C[11]).project(this.camera);
    const asp = this.camera.aspect || 1;
    const ang = Math.atan2(tmpA.y - tmpB.y, (tmpA.x - tmpB.x) * asp);
    const flip = Math.abs(ang) > Math.PI / 2, S = 0.62;
    h.scale.set(flip ? -S : S, S, 1);
    h.material.rotation = flip ? ang - Math.PI : ang;
    h.material.opacity = a;
  }

  updateLayer(l, c, dt, time, rateK, cap) {
    const B = this.back, S = this.side;
    if (rateK > 0) l.acc += dt * c.rate * rateK * (c.burst ? this.burst : 1);
    const along = c.along && this.ribbons[0].count > 1 ? this.ribbons[0] : null;
    while (l.acc >= 1) {
      l.acc -= 1;
      if (l.next >= cap) l.next = 0;
      const i = l.next++;
      l.max[i] = l.life[i] = pick(c.life); l.size[i] = pick(c.size);
      l.rot[i] = rr(0, TAU); l.spin[i] = rr(-1, 1) * (c.spin || 0); l.ph[i] = rr(0, TAU);
      l.data[i * 4 + 3] = c.frames ? c.frames[(Math.random() * c.frames.length) | 0] : (Math.random() * 4) | 0;
      if (along) {
        const k = (Math.random() * along.count) | 0;
        tmpD.set(along.C[k * 3] + rr(-0.12, 0.12), along.C[k * 3 + 1] + rr(-0.1, 0.1), along.C[k * 3 + 2] + rr(-0.12, 0.12));
      } else {
        const at = c.at || {}, sd = at.side ?? 0.3;
        tmpD.set(this.ex, this.ey, this.ez)
          .addScaledVector(B, pick(at.back || [0.1, 0.4])).addScaledVector(S, rr(-sd, sd)).addScaledVector(Y, pick(at.up || [-0.2, 0.2]));
      }
      l.pos[i * 3] = tmpD.x; l.pos[i * 3 + 1] = tmpD.y; l.pos[i * 3 + 2] = tmpD.z;
      const v = c.v || {}, vs = rr(-1, 1) * (v.side ?? 0.3), vu = pick(v.up || [-0.1, 0.3]), vb = pick(v.back || [0, 0.3]);
      // En course, l'air entraîné par Kõra emporte un moment les particules : elles restent dans son sillage
      // au lieu de disparaître aussitôt sous la caméra, puis ralentissent et décrochent.
      const carry = -this.speed * (c.carry ?? 0.72);
      l.vel[i * 3] = S.x * vs + B.x * (vb + carry); l.vel[i * 3 + 1] = vu; l.vel[i * 3 + 2] = S.z * vs + B.z * (vb + carry);
    }
    const slow = this.speed > 0 ? Math.exp(-1.3 * dt) : 1;
    const grav = c.grav || 0, drag = c.drag || 0, wob = c.wobble || 0, grow = c.grow || 0, alpha = c.alpha ?? 1;
    for (let i = 0; i < MAXP; i++) {
      if (l.life[i] <= 0) { l.data[i * 4 + 1] = 0; continue; }
      l.life[i] -= dt;
      const t = Math.min(1, 1 - l.life[i] / l.max[i]), j = i * 3;
      l.vel[j + 1] += grav * dt;
      if (wob) { l.vel[j] += Math.sin(time * 3 + l.ph[i]) * wob * dt; l.vel[j + 2] += Math.cos(time * 2.6 + l.ph[i]) * wob * dt; }
      if (drag) { const d = Math.max(0, 1 - drag * dt); l.vel[j] *= d; l.vel[j + 1] *= d; l.vel[j + 2] *= d; }
      l.vel[j] *= slow; l.vel[j + 2] *= slow;
      l.pos[j] += l.vel[j] * dt; l.pos[j + 1] += l.vel[j + 1] * dt; l.pos[j + 2] += l.vel[j + 2] * dt;
      l.rot[i] += l.spin[i] * dt;
      const ph = l.ph[i];
      const f = c.fade === 'out' ? 1 - t
        : c.fade === 'flicker' ? Math.sin(Math.PI * t) * (0.55 + 0.45 * Math.sin(time * 14 + ph * 3))
        : c.fade === 'twinkle' ? Math.sin(Math.PI * t) * (0.35 + 0.65 * Math.abs(Math.sin(time * 7 + ph * 5)))
        : c.fade === 'soft' ? Math.sin(Math.PI * t)
        : Math.min(1, t * 6) * (1 - t * t);
      l.data[i * 4] = l.size[i] * Math.max(0.05, 1 + grow * t);
      l.data[i * 4 + 1] = Math.max(0, f) * alpha;
      l.data[i * 4 + 2] = l.rot[i];
    }
    const g = l.points.geometry;
    g.attributes.position.needsUpdate = true; g.attributes.aData.needsUpdate = true;
  }

  // Pour les tests : objets affichés et particules vivantes.
  stats() {
    let live = 0;
    for (const l of this.layers) if (l.cfg) for (let i = 0; i < MAXP; i++) if (l.life[i] > 0) live++;
    return {
      id: this.id, live, len: +this.len.toFixed(2), mode: this.mode,
      ribbons: this.ribbons.filter((r) => r.mesh.visible).length,
      layers: this.layers.filter((l) => l.points.visible).length,
      head: !!this.head?.visible,
    };
  }
}
