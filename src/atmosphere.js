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

// Les valeurs écrites en hexadécimal sont des couleurs ; les autres (intensités, tailles…) des nombres.
function parse(k) {
  const NUM = ['sunSize', 'sunElev', 'lightI', 'hemiI', 'glow', 'night'];
  const o = {};
  for (const [key, v] of Object.entries(k)) o[key] = NUM.includes(key) ? v : col(v);
  return o;
}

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
  uWorld: { value: 0 },        // 0 : monde des temples, 1 : monde des nuages
  uSeaY: { value: -34 },       // hauteur de la mer de nuages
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
      uniform float uSunSize, uTime, uNight;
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
        c = mix(c, cloud, smoothstep(.52, .78, n) * band * .75);
        // Étoiles
        vec3 g = floor(d * 260.);
        float st = step(.9978, hash12(g.xy + g.z * 7.13)) * smoothstep(.04, .35, h);
        c += st * uNight * (.6 + .4 * sin(uTime * 3. + g.x));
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
    this.set(0);
  }

  // t : position dans le cycle (0 = heure dorée, 1 = crépuscule, 2 = nuit, 3 = aube)
  // world : 0 = temples, 1 = nuages (mélange progressif pendant la transition)
  set(t, world = 0) {
    const i = Math.floor(t) % 4, f = t - Math.floor(t);
    const k = THREE.MathUtils.smoothstep(f, 0.6, 1); // longue tenue, puis transition
    const L = (x, y, k) => (x.isColor ? x.clone().lerp(y, k) : x + (y - x) * k);
    const P = {};
    for (const key in KEYS[0]) {
      const a = L(KEYS[i][key], KEYS[(i + 1) % 4][key], k);
      const c = L(CLOUD_KEYS[i][key], CLOUD_KEYS[(i + 1) % 4][key], k);
      P[key] = L(a, c, world);
    }
    U.uWorld.value = world;
    U.uSeaY.value = -34 + world * 50;   // la mer de nuages remonte juste sous la passerelle céleste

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

  update(time, distance, camera, world = 0) {
    U.uTime.value = time;
    this.set(distance / PHASE_M, world);
    this.sky.position.copy(camera.position);
    // La lumière directionnelle suit la caméra (utile si on ajoute des ombres plus tard)
    this.sun.position.copy(camera.position).addScaledVector(U.uSunDir.value, 100);
    this.sun.target.position.copy(camera.position);
  }
}
