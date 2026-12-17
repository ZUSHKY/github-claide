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
].map((k) => {
  const o = {};
  // Les valeurs écrites en hexadécimal sont des couleurs ; les autres (intensités, tailles…) des nombres.
  const NUM = ['sunSize', 'sunElev', 'lightI', 'hemiI', 'glow', 'night'];
  for (const [key, v] of Object.entries(k)) o[key] = NUM.includes(key) ? v : col(v);
  return o;
});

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
  set(t) {
    const i = Math.floor(t) % 4, f = t - Math.floor(t);
    const a = KEYS[i], b = KEYS[(i + 1) % 4];
    const k = THREE.MathUtils.smoothstep(f, 0.6, 1); // longue tenue, puis transition
    const L = (x, y) => (x.isColor ? x.clone().lerp(y, k) : x + (y - x) * k);
    const P = {};
    for (const key in a) P[key] = L(a[key], b[key]);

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

  update(time, distance, camera) {
    U.uTime.value = time;
    this.set(distance / PHASE_M);
    this.sky.position.copy(camera.position);
    // La lumière directionnelle suit la caméra (utile si on ajoute des ombres plus tard)
    this.sun.position.copy(camera.position).addScaledVector(U.uSunDir.value, 100);
    this.sun.target.position.copy(camera.position);
  }
}
