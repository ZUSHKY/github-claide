// Ambiance : palettes de couleurs, cycle jour/nuit, lumières, brouillard, ciel peint.
//
// Direction artistique « Estampe au crépuscule » : papier chaud, encre, vermillon,
// heure dorée sur des monts lointains, lanternes qui s'allument quand la nuit tombe.
// Le temps avance avec la distance parcourue : heure dorée → crépuscule → nuit → aube → …
import * as THREE from 'three';

const col = (hex) => new THREE.Color(hex);

// ---------- Palettes (couleurs sRGB, converties automatiquement) ----------
const KEYS = [
  { // Heure dorée
    top: 0x7d9cc4, mid: 0xf0c6a0, horizon: 0xffd8a8, fog: 0xf4d2ae,
    sun: 0xe8532f, sunGlow: 0xffb066, streak: 0xfff1de, sunSize: 0.9975, sunElev: 0.2,
    light: 0xffd4a3, lightI: 2.4, hemiSky: 0xffe9cf, hemiGround: 0x8f7d9c, hemiI: 1.5,
    mLit: 0xf2b88a, mShade: 0x737096, mSnow: 0xfff4e8, cLit: 0xfff3e0, cShade: 0xd6bfcf,
    glow: 0.55, night: 0,
  },
  { // Crépuscule
    top: 0x3c4878, mid: 0xc77d8e, horizon: 0xf7a374, fog: 0xd99c8c,
    sun: 0xff5a32, sunGlow: 0xff7a59, streak: 0xf7b5a3, sunSize: 0.997, sunElev: 0.04,
    light: 0xff9878, lightI: 1.5, hemiSky: 0xd9a2b3, hemiGround: 0x4b4663, hemiI: 1.25,
    mLit: 0xe98d78, mShade: 0x4b4a72, mSnow: 0xffd9cf, cLit: 0xf9c4b5, cShade: 0x8e7fa2,
    glow: 1.0, night: 0.25,
  },
  { // Nuit (la lune remplace le soleil)
    top: 0x0a1430, mid: 0x1d2a54, horizon: 0x3b4b7a, fog: 0x2f3b64,
    sun: 0xf6f1df, sunGlow: 0x8fa6d8, streak: 0x3d4b78, sunSize: 0.9992, sunElev: 0.42,
    light: 0xa3b6e8, lightI: 0.7, hemiSky: 0x3d5288, hemiGround: 0x1b1b2c, hemiI: 1.0,
    mLit: 0x6f82b2, mShade: 0x1f2444, mSnow: 0xd2dcf6, cLit: 0x7083ad, cShade: 0x2b3254,
    glow: 2.3, night: 1,
  },
  { // Aube
    top: 0x6e88ba, mid: 0xeab9c6, horizon: 0xffd2b8, fog: 0xefcabf,
    sun: 0xff7c5c, sunGlow: 0xffc4a1, streak: 0xffeee6, sunSize: 0.9975, sunElev: 0.08,
    light: 0xffc7b0, lightI: 1.9, hemiSky: 0xf3d2da, hemiGround: 0x6e6b8c, hemiI: 1.35,
    mLit: 0xf3b4a2, mShade: 0x6b6d98, mSnow: 0xfff1ed, cLit: 0xffe9e1, cShade: 0xc4b4cd,
    glow: 0.8, night: 0.1,
  },
].map(parse);

// Monde des nuages : mêmes moments de la journée, en plus clair et plus pastel.
const CLOUD_KEYS = [
  { // Heure dorée céleste
    top: 0x8fb8e8, mid: 0xf6d6e6, horizon: 0xfff0dc, fog: 0xfbe6e4,
    sun: 0xffb03a, sunGlow: 0xffd27a, streak: 0xffffff, sunSize: 0.9975, sunElev: 0.3,
    light: 0xfff0d8, lightI: 2.6, hemiSky: 0xffffff, hemiGround: 0xc9b6d6, hemiI: 1.8,
    mLit: 0xffe0c8, mShade: 0x9aa0cf, mSnow: 0xffffff, cLit: 0xffffff, cShade: 0xe3d3ea,
    glow: 0.5, night: 0,
  },
  { // Crépuscule céleste
    top: 0x5a5fa0, mid: 0xe7a0c0, horizon: 0xffc4a0, fog: 0xefb8c0,
    sun: 0xff7a52, sunGlow: 0xffa07a, streak: 0xffd6e0, sunSize: 0.997, sunElev: 0.05,
    light: 0xffb8a0, lightI: 1.8, hemiSky: 0xf0c0d8, hemiGround: 0x6a5f90, hemiI: 1.5,
    mLit: 0xffb0a0, mShade: 0x6a6aa0, mSnow: 0xffe6ee, cLit: 0xffe0e6, cShade: 0xb0a0c8,
    glow: 1.0, night: 0.2,
  },
  { // Nuit céleste
    top: 0x141a48, mid: 0x34397a, horizon: 0x6a64a8, fog: 0x4e4f8e,
    sun: 0xfffbe8, sunGlow: 0xb8b0ff, streak: 0x5c5ca0, sunSize: 0.999, sunElev: 0.45,
    light: 0xc8c8ff, lightI: 0.9, hemiSky: 0x6a70c0, hemiGround: 0x2a2850, hemiI: 1.2,
    mLit: 0x9a9ad8, mShade: 0x2e2e60, mSnow: 0xe6e6ff, cLit: 0xb8b8f0, cShade: 0x4a4a88,
    glow: 2.2, night: 1,
  },
  { // Aube céleste
    top: 0x86a6dc, mid: 0xf7cfe0, horizon: 0xffe0d0, fog: 0xf8dcdc,
    sun: 0xff9a7a, sunGlow: 0xffd0b8, streak: 0xffffff, sunSize: 0.9975, sunElev: 0.1,
    light: 0xffd8c8, lightI: 2.2, hemiSky: 0xfff0f4, hemiGround: 0x9a90b8, hemiI: 1.6,
    mLit: 0xffd0c0, mShade: 0x8a8cc0, mSnow: 0xffffff, cLit: 0xffffff, cShade: 0xd8cce4,
    glow: 0.8, night: 0.1,
  },
].map(parse);

// Les nouvelles dimensions : une palette de « jour » et une de « nuit », les quatre moments
// de la journée en sont des mélanges (crépuscule et aube un peu plus chauds).
function cycle(day, night) {
  const [d, n] = [parse(day), parse(night)];
  const mix = (k) => {
    const o = {};
    for (const key in d) o[key] = d[key].isColor ? d[key].clone().lerp(n[key], k) : d[key] + (n[key] - d[key]) * k;
    return o;
  };
  return [d, mix(0.42), n, mix(0.18)];
}

const OCEAN = cycle({ // Palais du Dragon des mers : sous l'eau, la lumière tombe de la surface
  top: 0x6fd2e2, mid: 0x1f86a4, horizon: 0x0f557e, fog: 0x135d7e,
  sun: 0xe6fdff, sunGlow: 0x7fe0f0, streak: 0xbff4ff, sunSize: 0.992, sunElev: 0.9,
  light: 0xc4ecff, lightI: 1.7, hemiSky: 0x86d6ea, hemiGround: 0x1a3a56, hemiI: 1.5,
  mLit: 0x2f8098, mShade: 0x143a5c, mSnow: 0x6fc0c8, cLit: 0x2a92aa, cShade: 0x0c3050, glow: 1.5, night: 0.15,
}, {
  top: 0x0f4064, mid: 0x0a2a4a, horizon: 0x061c36, fog: 0x082642,
  sun: 0x9fe8ff, sunGlow: 0x3f90c4, streak: 0x3f80aa, sunSize: 0.994, sunElev: 0.9,
  light: 0x80b4e4, lightI: 0.85, hemiSky: 0x306c9c, hemiGround: 0x0a1a2c, hemiI: 1.05,
  mLit: 0x1a4c72, mShade: 0x08203a, mSnow: 0x3f80a0, cLit: 0x165270, cShade: 0x061830, glow: 2.4, night: 0.8,
});
const AUTUMN = cycle({ // Monts d'automne : érables flamboyants, lumière d'octobre
  top: 0x6f9fd0, mid: 0xf2b47c, horizon: 0xffc48a, fog: 0xf0b68c,
  sun: 0xff6a2a, sunGlow: 0xffa050, streak: 0xffe6c8, sunSize: 0.9975, sunElev: 0.18,
  light: 0xffc890, lightI: 2.4, hemiSky: 0xffdcb0, hemiGround: 0x8a5a4a, hemiI: 1.4,
  mLit: 0xe2743c, mShade: 0x7a4a5a, mSnow: 0xfff0e0, cLit: 0xfff0dc, cShade: 0xd8a8a0, glow: 0.6, night: 0,
}, {
  top: 0x141a3a, mid: 0x3a2a4a, horizon: 0x6a3a40, fog: 0x4a3040,
  sun: 0xfff0d0, sunGlow: 0xd08060, streak: 0x6a4a50, sunSize: 0.9988, sunElev: 0.4,
  light: 0xd0a8a0, lightI: 0.8, hemiSky: 0x6a4a60, hemiGround: 0x241820, hemiI: 1.0,
  mLit: 0x8a4a40, mShade: 0x2a1a2a, mSnow: 0xd8c8d0, cLit: 0x8a6a70, cShade: 0x3a2a3a, glow: 2.2, night: 1,
});
const MARKET = cycle({ // Marché nocturne des esprits : toujours la nuit, ciel rougi par les lanternes
  top: 0x1c1440, mid: 0x3e2050, horizon: 0x8e3c3c, fog: 0x4c2438,
  sun: 0xffe8c0, sunGlow: 0xff7a4a, streak: 0x5a2a48, sunSize: 0.9988, sunElev: 0.35,
  light: 0xffb89a, lightI: 0.95, hemiSky: 0x8e4c6c, hemiGround: 0x2a1020, hemiI: 1.25,
  mLit: 0x4c2a4c, mShade: 0x1a0c20, mSnow: 0x8a6a8a, cLit: 0x7c3c52, cShade: 0x2a1228, glow: 2.6, night: 0.85,
}, {
  top: 0x0e0a24, mid: 0x26123c, horizon: 0x6c2a30, fog: 0x36182c,
  sun: 0xfff0d8, sunGlow: 0xff6a3a, streak: 0x3a1a34, sunSize: 0.9988, sunElev: 0.4,
  light: 0xd89a8a, lightI: 0.75, hemiSky: 0x6a3a58, hemiGround: 0x1a0a14, hemiI: 1.05,
  mLit: 0x3a1e3a, mShade: 0x120814, mSnow: 0x6a5070, cLit: 0x5a2a40, cShade: 0x1a0a1c, glow: 2.8, night: 1,
});
const SNOW = cycle({ // Temple sous la neige
  top: 0x9ab8dc, mid: 0xdfe8f2, horizon: 0xf4f2f0, fog: 0xe6ecf4,
  sun: 0xfff2d8, sunGlow: 0xffe0c0, streak: 0xffffff, sunSize: 0.998, sunElev: 0.22,
  light: 0xfff2e4, lightI: 2.2, hemiSky: 0xf0f6ff, hemiGround: 0x9aa8c0, hemiI: 1.6,
  mLit: 0xf6f8fc, mShade: 0x8a9ac0, mSnow: 0xffffff, cLit: 0xf4f8ff, cShade: 0xa8bcd8, glow: 0.6, night: 0,
}, {
  top: 0x08142e, mid: 0x1a2c50, horizon: 0x3a5080, fog: 0x2a3c60,
  sun: 0xf4f8ff, sunGlow: 0x8ab0e0, streak: 0x3a5078, sunSize: 0.9992, sunElev: 0.45,
  light: 0xa8c0f0, lightI: 0.9, hemiSky: 0x4a6aa0, hemiGround: 0x1a2238, hemiI: 1.1,
  mLit: 0x8aa0d0, mShade: 0x2a3658, mSnow: 0xd8e4ff, cLit: 0x6a88b8, cShade: 0x1e2c4c, glow: 2.2, night: 1,
});
const BAMBOO = cycle({ // Bambouseraie au clair de lune : grande lune bleue
  top: 0x0c1c38, mid: 0x1c3a58, horizon: 0x3a6a78, fog: 0x24465a,
  sun: 0xe8f4ff, sunGlow: 0x7ab0e0, streak: 0x2a4a68, sunSize: 0.9955, sunElev: 0.28,
  light: 0xa8d0ff, lightI: 1.15, hemiSky: 0x4a7a9a, hemiGround: 0x142420, hemiI: 1.25,
  mLit: 0x2a5a6a, mShade: 0x0e2030, mSnow: 0x8ab0c8, cLit: 0x3a6a7a, cShade: 0x12283a, glow: 2.0, night: 0.8,
}, {
  top: 0x060e22, mid: 0x10243e, horizon: 0x24485a, fog: 0x183244,
  sun: 0xf0f8ff, sunGlow: 0x6a9ad0, streak: 0x1e3a54, sunSize: 0.9955, sunElev: 0.32,
  light: 0x90b8ef, lightI: 0.9, hemiSky: 0x3a6488, hemiGround: 0x0e1a18, hemiI: 1.0,
  mLit: 0x1e4656, mShade: 0x0a1828, mSnow: 0x6a90a8, cLit: 0x2a5464, cShade: 0x0c1e2e, glow: 2.3, night: 1,
});

const TEMPEST = cycle({ // Cœur de la Tempête : ciel d'orage violet, éclairs lointains
  top: 0x1a1030, mid: 0x3a2a5a, horizon: 0x7a5a9a, fog: 0x3a2a52,
  sun: 0xd8c8ff, sunGlow: 0x9a7aff, streak: 0x6a5aa0, sunSize: 0.9975, sunElev: 0.3,
  light: 0xb8a8ff, lightI: 1.2, hemiSky: 0x6a5a9a, hemiGround: 0x1a1426, hemiI: 1.2,
  mLit: 0x5a4a8a, mShade: 0x1a1430, mSnow: 0xb8b0e0, cLit: 0x6a5a8a, cShade: 0x241a3a, glow: 2.4, night: 0.7,
}, {
  top: 0x0a0618, mid: 0x1e1438, horizon: 0x4a3a70, fog: 0x241a3a,
  sun: 0xe8e0ff, sunGlow: 0x8060ff, streak: 0x3a2a60, sunSize: 0.9985, sunElev: 0.4,
  light: 0x9a8ae0, lightI: 0.85, hemiSky: 0x4a3a7a, hemiGround: 0x0e0a18, hemiI: 1.0,
  mLit: 0x3a2e60, mShade: 0x0e0a1e, mSnow: 0x8a80c0, cLit: 0x4a3e6a, cShade: 0x16102a, glow: 2.8, night: 1,
});

// Réglages propres à chaque dimension, communs à toute la journée :
// brouillard, ligne de neige des montagnes, aurore, effet sous-marin, arc-en-ciel,
// hauteur de la mer (par rapport à la passerelle) et des montagnes, étalonnage, décor lointain.
const EXTRA = [
  { fogNear: 40, fogFar: 240, snowLine: 30, aurora: 0, under: 0, rainbow: 0, seaOff: -34, hOff: 0, sat: 1.1, tintR: 0, tintB: 0, cumulus: 1, kites: 1 },
  { fogNear: 40, fogFar: 240, snowLine: 30, aurora: 0, under: 0, rainbow: 1, seaOff: -10, hOff: 26, sat: 1.14, tintR: 0, tintB: 0.03, cumulus: 1, kites: 1 },
  { fogNear: 12, fogFar: 150, snowLine: 999, aurora: 0, under: 1, rainbow: 0, seaOff: -60, hOff: 6, sat: 1.06, tintR: -0.03, tintB: 0.04, cumulus: 0, kites: 0 },
  { fogNear: 40, fogFar: 230, snowLine: 58, aurora: 0, under: 0, rainbow: 0, seaOff: -34, hOff: 0, sat: 1.14, tintR: 0.02, tintB: -0.02, cumulus: 1, kites: 1 },
  { fogNear: 30, fogFar: 210, snowLine: 999, aurora: 0, under: 0, rainbow: 0, seaOff: -40, hOff: 0, sat: 1.15, tintR: 0.03, tintB: 0, cumulus: 0, kites: 0 },
  { fogNear: 30, fogFar: 200, snowLine: -90, aurora: 1, under: 0, rainbow: 0, seaOff: -22, hOff: 0, sat: 0.96, tintR: -0.02, tintB: 0.04, cumulus: 1, kites: 0.6 },
  { fogNear: 25, fogFar: 190, snowLine: 999, aurora: 0, under: 0, rainbow: 0, seaOff: -30, hOff: 0, sat: 1.0, tintR: -0.02, tintB: 0.02, cumulus: 0, kites: 0 },
  { fogNear: 30, fogFar: 210, snowLine: 40, aurora: 0.6, under: 0, rainbow: 0, seaOff: -38, hOff: 0, sat: 1.08, tintR: 0.01, tintB: 0.05, cumulus: 1, kites: 0 },
];

// Les valeurs écrites en hexadécimal sont des couleurs ; les autres (intensités, tailles…) des nombres.
function parse(k) {
  if (k._parsed) return k;
  const NUM = ['sunSize', 'sunElev', 'lightI', 'hemiI', 'glow', 'night'];
  const o = {};
  for (const [key, v] of Object.entries(k)) o[key] = NUM.includes(key) ? v : col(v);
  Object.defineProperty(o, '_parsed', { value: true });
  return o;
}

// Palettes de chaque dimension (0 : temples, 1 : nuages, 2 : océan, 3 : automne, 4 : marché, 5 : neige, 6 : bambous)
const DIM_KEYS = [KEYS, CLOUD_KEYS, OCEAN, AUTUMN, MARKET, SNOW, BAMBOO, TEMPEST];

const PHASE_M = 650;   // mètres par phase de la journée

// ---------- Uniforms partagés par tous les shaders ----------
export const U = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3() },
  uTop: { value: col(0) }, uMid: { value: col(0) }, uHorizon: { value: col(0) }, uFog: { value: col(0) },
  uSun: { value: col(0) }, uSunGlow: { value: col(0) }, uStreak: { value: col(0) },
  uSunSize: { value: 0.998 },
  uMLit: { value: col(0) }, uMShade: { value: col(0) }, uMSnow: { value: col(0) },
  uCLit: { value: col(0) }, uCShade: { value: col(0) },
  uGlow: { value: 1 }, uNight: { value: 0 },
  uWorld: { value: 0 },        // présence de l'arc-en-ciel (monde des nuages)
  uSeaY: { value: -34 },       // hauteur de la mer de nuages
  uSnowLine: { value: 30 },    // altitude de la neige sur les montagnes
  uAurora: { value: 0 },       // aurore boréale (temple sous la neige, la nuit)
  uUnder: { value: 0 },        // 1 : sous l'eau (Palais du Dragon des mers)
};

// ---------- Ciel ----------
export const NOISE_GLSL = /* glsl */`
  float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
    return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
`;

function makeSky() {
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        gl_Position = p.xyww; // toujours au fond
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uTop, uMid, uHorizon, uFog, uSun, uSunGlow, uStreak, uSunDir;
      uniform float uSunSize, uTime, uNight, uAurora, uUnder;
      varying vec3 vDir;
      ${NOISE_GLSL}
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 c = mix(uHorizon, uMid, smoothstep(0.0, 0.22, h));
        c = mix(c, uTop, smoothstep(0.18, 0.75, h));
        c = mix(c, uFog, smoothstep(0.0, -0.12, h));
        float sd = max(dot(d, uSunDir), 0.);
        c += uSunGlow * (pow(sd, 5.) * .35 + pow(sd, 40.) * .45);
        // Nuages étirés, peints sur un plan céleste
        vec2 sp = d.xz / (h + .12);
        float n = fbm(sp * vec2(.9, 2.6) + vec2(uTime * .01, 0.));
        float band = smoothstep(0.0, .08, h) * smoothstep(.55, .1, h);
        vec3 cloud = uStreak + uSunGlow * pow(sd, 3.) * .6;
        c = mix(c, cloud, smoothstep(.52, .78, n) * band * .75 * (1. - uUnder));
        // Étoiles
        vec3 g = floor(d * 260.);
        float st = step(.9978, hash12(g.xy + g.z * 7.13)) * smoothstep(.04, .35, h);
        c += st * uNight * (.6 + .4 * sin(uTime * 3. + g.x)) * (1. - uUnder);
        float ang = atan(d.x, d.z);
        // Aurore boréale : rideaux verts et violets qui ondulent
        if (uAurora > 0.) {
          float cur = vnoise(vec2(ang * 5. + uTime * .05, uTime * .03)) * .25 + .28;
          float curtain = smoothstep(.12, 0., abs(h - cur)) + .5 * smoothstep(.3, 0., h - cur) * step(cur, h);
          float rays = pow(vnoise(vec2(ang * 40. + uTime * .2, 1.)), 2.);
          vec3 ac = mix(vec3(.2, 1., .55), vec3(.6, .3, 1.), smoothstep(cur, cur + .25, h));
          c += ac * curtain * rays * uAurora * uNight * .55 * smoothstep(.02, .15, h);
        }
        // Sous l'eau : rayons de lumière depuis la surface et reflets mouvants
        if (uUnder > 0.) {
          float shafts = pow(vnoise(vec2(ang * 9. + uTime * .08, uTime * .05)), 3.) * smoothstep(-.1, .8, h);
          float caust = smoothstep(.55, .9, fbm(d.xz / (h + .25) * 3. + uTime * .15)) * smoothstep(.3, .9, h);
          c += (uSunGlow * shafts * .7 + uSun * caust * .35) * uUnder;
        }
        // Disque du soleil (ou de la lune)
        float disc = smoothstep(uSunSize, uSunSize + .0006, dot(d, uSunDir));
        c = mix(c, uSun, disc);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), mat);
  m.frustumCulled = false;
  m.renderOrder = -10;
  return m;
}

// ---------- Ambiance complète ----------
export class Atmosphere {
  constructor(scene) {
    this.scene = scene;
    this.sky = makeSky();
    scene.add(this.sky);
    scene.fog = new THREE.Fog(0xffffff, 40, 240);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 1);
    this.sun = new THREE.DirectionalLight(0xffffff, 1);
    scene.add(this.hemi, this.sun, this.sun.target);
    this.azimuth = -0.45;
    this.set(0, 0);
  }

  // t : position dans le cycle (0 = heure dorée, 1 = crépuscule, 2 = nuit, 3 = aube)
  // from → to : dimensions, blend : avancement de la transition (0 → 1)
  // baseY : hauteur de la passerelle (la mer et les montagnes se placent par rapport à elle)
  set(t, from = 0, to = from, blend = 0, baseY = 0) {
    const i = Math.floor(t) % 4, f = t - Math.floor(t);
    const k = THREE.MathUtils.smoothstep(f, 0.6, 1); // longue tenue, puis transition
    const L = (x, y, k) => (x.isColor ? x.clone().lerp(y, k) : x + (y - x) * k);
    const A = DIM_KEYS[from], B = DIM_KEYS[to];
    const P = {};
    for (const key in KEYS[0]) {
      const a = L(A[i][key], A[(i + 1) % 4][key], k);
      const c = L(B[i][key], B[(i + 1) % 4][key], k);
      P[key] = L(a, c, blend);
    }
    for (const key in EXTRA[0]) P[key] = L(EXTRA[from][key], EXTRA[to][key], blend);
    U.uWorld.value = P.rainbow;
    U.uSeaY.value = baseY + P.seaOff;
    U.uSnowLine.value = P.snowLine;
    U.uAurora.value = P.aurora;
    U.uUnder.value = P.under;
    this.scene.fog.near = P.fogNear; this.scene.fog.far = P.fogFar;

    U.uTop.value.copy(P.top); U.uMid.value.copy(P.mid); U.uHorizon.value.copy(P.horizon);
    U.uFog.value.copy(P.fog); U.uSun.value.copy(P.sun); U.uSunGlow.value.copy(P.sunGlow);
    U.uStreak.value.copy(P.streak); U.uSunSize.value = P.sunSize;
    U.uMLit.value.copy(P.mLit); U.uMShade.value.copy(P.mShade); U.uMSnow.value.copy(P.mSnow);
    U.uCLit.value.copy(P.cLit); U.uCShade.value.copy(P.cShade);
    U.uGlow.value = P.glow; U.uNight.value = P.night;

    const e = P.sunElev;
    U.uSunDir.value.set(Math.sin(this.azimuth), e, -Math.cos(this.azimuth)).normalize();
    this.scene.fog.color.copy(P.fog);
    this.hemi.color.copy(P.hemiSky); this.hemi.groundColor.copy(P.hemiGround); this.hemi.intensity = P.hemiI;
    this.sun.color.copy(P.light); this.sun.intensity = P.lightI;
    this.palette = P;
  }

  update(time, distance, camera, from = 0, to = from, blend = 0, baseY = 0) {
    U.uTime.value = time;
    this.set(distance / PHASE_M, from, to, blend, baseY);
    this.sky.position.copy(camera.position);
    // La lumière directionnelle suit la caméra (utile si on ajoute des ombres plus tard)
    this.sun.position.copy(camera.position).addScaledVector(U.uSunDir.value, 100);
    this.sun.target.position.copy(camera.position);
  }
}
