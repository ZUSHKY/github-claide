// Décors : constructeurs d'éléments (portiques, lanternes, îles flottantes, pins, pagodes…),
// regroupement des géométries pour de bonnes performances sur téléphone,
// et décor lointain (montagnes, mer de nuages, cerfs-volants, pétales).
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { MAT, cloudMat, glowMat, mountainMat, seaMat, rainbowMat } from './materials.js';
import { U } from './atmosphere.js';
import { staticParts } from './assets.js';

export const rand = (a, b) => a + Math.random() * (b - a);

// ---------- Couleurs du décor (sRGB) ----------
export const COL = {
  lacquer: 0xc8361f, lacquerDark: 0x8e2414, ink: 0x1f1b18, woodDark: 0x4a2f1f, wood: 0x7a5136,
  gold: 0xd2a24c, stone: 0x9a948a, stoneDark: 0x6f6a62, moss: 0x7b8f57, rock: 0x6f625a, rockDark: 0x4a4048,
  pine: 0x355640, pineLight: 0x4f7451, rope: 0xd9c59b, paper: 0xfbf4e6, roof: 0x2a2a33, wall: 0xe9dcc4,
  lanternWarm: 0xffb45c, chochin: 0xf0643c,
};

// ---------- Regroupement ----------
const LIT = ['position', 'normal', 'color'];
const PBR_KEYS = ['wood', 'stone', 'granite', 'rock', 'moss', 'foliage', 'bark', 'sakuraBark', 'roof', 'plaster', 'metal'];
const FLOORS = ['floor', 'floorCloud', 'floorSea', 'floorAutumn', 'floorMarket', 'floorSnow', 'floorBamboo'];
const ATTRS = {
  decor: LIT,
  emissive: ['position', 'color'],
  pool: ['position', 'uv', 'color'],
  cloud: ['position', 'normal'],
};
for (const k of PBR_KEYS) ATTRS[k] = LIT;
for (const k of FLOORS) ATTRS[k] = ['position', 'normal', 'uv'];
const MATERIAL = { decor: MAT.decor, emissive: MAT.emissive, pool: MAT.pool, cloud: cloudMat };
for (const k of FLOORS) MATERIAL[k] = MAT[k];
for (const k of PBR_KEYS) MATERIAL[k] = MAT[k];
const SHADOW = new Set(['decor', ...PBR_KEYS]);
const _c = new THREE.Color();

export class Batch {
  constructor() { this.parts = {}; this.glows = []; this.lights = []; }

  add(key, geo, matrix, color) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(matrix);
    for (const name of Object.keys(g.attributes)) if (!ATTRS[key].includes(name)) g.deleteAttribute(name);
    if (ATTRS[key].includes('color')) {
      _c.set(color);
      const n = g.attributes.position.count, arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { arr[i * 3] = _c.r; arr[i * 3 + 1] = _c.g; arr[i * 3 + 2] = _c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    }
    // Le décor lointain est regroupé à part : il ne projette pas d'ombre.
    (this.parts[this.far && SHADOW.has(key) ? key + '|far' : key] ||= []).push(g);
  }

  // Pièces d'un modèle glTF (normalisé : hauteur 1, posé au sol) ; faux si le modèle manque.
  model(name, matrix) {
    const parts = staticParts(name);
    if (!parts) return false;
    parts.forEach((part, i) => {
      const key = `m:${name}:${i}`;
      ATTRS[key] ||= ['position', 'normal', 'uv'];
      if (!MATERIAL[key]) { MATERIAL[key] = part.material; SHADOW.add(key); }
      this.add(key, part.geometry, matrix);
    });
    return true;
  }

  glow(v, size, color) { this.glows.push({ v: v.clone(), size, color: new THREE.Color(color) }); }
  light(v) { this.lights.push(v.clone()); }

  build(group) {
    const out = [];
    for (const [id, list] of Object.entries(this.parts)) {
      const [key, far] = id.split('|');
      const geo = mergeGeometries(list);
      list.forEach((g) => g.dispose());
      const m = new THREE.Mesh(geo, MATERIAL[key]);
      if (key === 'pool') m.renderOrder = 2;
      m.castShadow = !far && SHADOW.has(key);
      m.receiveShadow = !far && (SHADOW.has(key) || FLOORS.includes(key));
      group.add(m); out.push(m);
    }
    if (this.glows.length) {
      const n = this.glows.length;
      const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n);
      this.glows.forEach((g, i) => {
        g.v.toArray(pos, i * 3); col[i * 3] = g.color.r; col[i * 3 + 1] = g.color.g; col[i * 3 + 2] = g.color.b; size[i] = g.size;
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
      geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
      const pts = new THREE.Points(geo, glowMat);
      pts.renderOrder = 3;
      group.add(pts); out.push(pts);
    }
    return out;
  }
}

// ---------- Outils ----------
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
export function T(x = 0, y = 0, z = 0, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) {
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
}
const mul = (P, M) => P.clone().multiply(M);
const at = (P, x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(P);

export const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
  cylLow: new THREE.CylinderGeometry(0.5, 0.5, 1, 6),
  cone4: new THREE.ConeGeometry(0.5, 1, 4),
  cone8: new THREE.ConeGeometry(0.5, 1, 8),
  ball: new THREE.SphereGeometry(0.5, 12, 8),
  puff: new THREE.IcosahedronGeometry(1, 2),
  blob: new THREE.IcosahedronGeometry(1, 1),
  plane: new THREE.PlaneGeometry(1, 1),
  rope: new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-2.8, 1.55, 0), new THREE.Vector3(0, 1.15, 0), new THREE.Vector3(2.8, 1.55, 0)), 16, 0.09, 6, false),
};

// Touffe de feuillage : icosaèdre déformé par un bruit 3D (silhouette organique, pas une sphère)
G.leaf = (() => {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 5.1 + 1.3) * Math.sin(v.y * 4.7 + 0.4) * Math.sin(v.z * 5.3 + 2.1)
      + 0.5 * Math.sin(v.x * 11.3 + v.z * 9.1) * Math.sin(v.y * 10.7);
    v.multiplyScalar(1 + n * 0.22 - (v.y < -0.3 ? 0.18 : 0));   // dessous un peu aplati
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
})();

// ---------- Thèmes : monde des temples et monde des nuages ----------
export const THEMES = {
  temple: {
    floor: 'floor', body: COL.woodDark, edge: COL.lacquer, beam: COL.ink, rail: COL.lacquer, post: COL.ink, cap: COL.gold,
    toriiMain: COL.lacquer, toriiTop: COL.ink, stone: COL.stone, stoneDark: COL.stoneDark, fire: COL.lanternWarm,
    fireGlow: 0xffa94d, pool: 0xff9a40, chochin: COL.chochin, chochinGlow: 0xff7a3d, chochinPool: 0xff6a30, posts: true,
    rope: COL.rope, ropePost: COL.ink, pillars: true, sakura: 1 / 3,
    wall: COL.wall, band: COL.lacquer, roof: COL.roof, windowC: COL.lanternWarm,
  },
  cloud: {
    floor: 'floorCloud', body: 0xe9e1d6, edge: 0xd8b25a, beam: 0xe2d6c6, rail: 0xf6f1e8, post: 0xd8b25a, cap: 0xfff0b8,
    toriiMain: 0xe0b04a, toriiTop: 0xfbf7ef, stone: 0x8fd1c0, stoneDark: 0x5fae9c, fire: 0xe6fdff,
    fireGlow: 0x9fe8ff, pool: 0x9fdcff, chochin: 0xfff0f4, chochinGlow: 0xff9fc8, chochinPool: 0xffa8d0, posts: false,
    rope: 0xe8c66a, ropePost: 0xd8b25a, pillars: false, sakura: 2 / 3,
    wall: 0xfbf7f0, band: 0xd8b25a, roof: 0x6a7fc0, windowC: 0xfff3c4,
  },
};

// Les cinq autres dimensions. Chaque thème choisit ses couleurs, son plancher, ses arbres,
// le style de ses îles et le décor qui borde la passerelle.
THEMES.temple.tree = 'temple'; THEMES.temple.island = 'temple'; THEMES.temple.side = 'none';
THEMES.cloud.tree = 'temple'; THEMES.cloud.island = 'cloud'; THEMES.cloud.side = 'none';
THEMES.ocean = {
  ...THEMES.temple, floor: 'floorSea', body: 0x24484e, edge: 0xe0705a, beam: 0x14303a, rail: 0xe0705a, post: 0x14303a, cap: 0xf4ead0,
  toriiMain: 0xd65a46, toriiTop: 0x1a4446, stone: 0x6fa89a, stoneDark: 0x3f7268, fire: 0xb8fdff,
  fireGlow: 0x5fe0ff, pool: 0x40c0e0, chochin: 0xa8f4ff, chochinGlow: 0x5fd8ff, chochinPool: 0x40b8e8, posts: false,
  rope: 0xd8c89b, ropePost: 0x1a4446, pillar: 0x2a5656, pillarBeam: 0x386a66, moss: 0xd8c8a0,
  wall: 0xd8e0d0, band: 0xd65a46, roof: 0x1e4050, windowC: 0xb8fdff, tree: 'coral', island: 'reef', side: 'kelp', sakura: 0,
};
THEMES.autumn = {
  ...THEMES.temple, floor: 'floorAutumn', moss: 0xb86e34, chochin: 0xf08a3c, chochinGlow: 0xff9a4a,
  tree: 'maple', island: 'autumn', side: 'none', sakura: 0,
};
THEMES.market = {
  ...THEMES.temple, floor: 'floorMarket', body: 0x2a1418, edge: 0xd8302a, beam: 0x140a0c, rail: 0xd8302a, post: 0x140a0c,
  toriiMain: 0xd8302a, toriiTop: 0x140a0c, stone: 0x7a6a66, stoneDark: 0x4a3e3c, chochin: 0xff5a34, chochinGlow: 0xff6a3a,
  chochinPool: 0xff5a2a, pillar: 0x2a1418, pillarBeam: 0x401c1c, moss: 0x3a2a2a, wall: 0x3a2420, band: 0xd8302a, roof: 0x1a1418,
  tree: 'none', island: 'market', side: 'garland', lanternGap: 6.5, sakura: 0,
};
THEMES.snow = {
  ...THEMES.temple, floor: 'floorSnow', body: 0x4a3a34, cap: 0xf4f8ff, toriiTop: 0xf4f8ff, stone: 0xb8bcc4, stoneDark: 0xeef3fb,
  pillar: 0x3a2e2a, pillarBeam: 0x5a4a40, moss: 0xf2f6fc, roof: 0xf2f6fc, tree: 'snow', island: 'snow', side: 'snowbank', sakura: 0,
};
THEMES.bamboo = {
  ...THEMES.temple, floor: 'floorBamboo', body: 0x3a3020, edge: 0x6a7a3a, beam: 0x1a1a14, rail: 0x7a8a40, post: 0x3a4a24, cap: 0xd8c890,
  stone: 0x8a9088, stoneDark: 0x5a6058, fire: 0xffd08a, fireGlow: 0xffc070, chochin: 0xfff2dc, chochinGlow: 0xffe0a0, chochinPool: 0xffd890,
  pillar: 0x3a4a24, pillarBeam: 0x4a5a2c, moss: 0x3a5a34, tree: 'bamboo', island: 'bamboo', side: 'bamboo', sakura: 0,
};
// Dimension secrète (débloquée avec les 7 cerfs-volants sacrés) : le Cœur de la Tempête.
// Laque violet nuit, or terni, lanternes aux flammes électriques.
THEMES.tempest = {
  ...THEMES.temple, floor: 'floorMarket', body: 0x221a30, edge: 0xb89a4a, beam: 0x0e0a16, rail: 0x4a2a6a, post: 0x120c1c, cap: 0xd8c070,
  toriiMain: 0x5a2a8a, toriiTop: 0x120c1c, stone: 0x5a5470, stoneDark: 0x2a2640, fire: 0xd8c8ff,
  fireGlow: 0x9a7aff, pool: 0x8a6aff, chochin: 0xc8b0ff, chochinGlow: 0xa080ff, chochinPool: 0x8060ff,
  rope: 0xb89a4a, ropePost: 0x120c1c, pillar: 0x1a1426, pillarBeam: 0x2a2040, moss: 0x3a3450,
  wall: 0x2a2236, band: 0x5a2a8a, roof: 0x120c1c, windowC: 0xc8b0ff, tree: 'none', island: 'temple', side: 'none', sakura: 0,
};
// Thème de chaque dimension (0 : temples, 1 : nuages, 2 : océan, 3 : automne, 4 : marché, 5 : neige, 6 : bambous,
// 7 : Cœur de la Tempête, secret)
export const DIM_THEME = ['temple', 'cloud', 'ocean', 'autumn', 'market', 'snow', 'bamboo', 'tempest'];

// ---------- Éléments ----------
// ---------- Formes sculptées (profils tournés, poutres cintrées) ----------
const V2 = (x, y) => new THREE.Vector2(x, y);
const lathe = (pts, n) => new THREE.LatheGeometry(pts.map(([x, y]) => V2(x, y)), n);
// Lanterne de pierre de style Kasuga : socle, fût, plateau, chambre du feu, toit aux coins relevés, joyau.
const TORO = {
  base: lathe([[0, 0], [0.46, 0], [0.46, 0.1], [0.38, 0.16], [0.3, 0.2], [0.2, 0.24], [0, 0.24]], 6),
  post: lathe([[0, 0.22], [0.15, 0.22], [0.12, 0.3], [0.12, 0.42], [0.155, 0.45], [0.12, 0.48], [0.11, 0.78], [0.14, 0.82], [0, 0.84]], 10),
  table: lathe([[0, 0.8], [0.16, 0.8], [0.34, 0.9], [0.37, 0.9], [0.37, 0.97], [0.3, 0.99], [0, 0.99]], 6),
  roof: lathe([[0, 1.38], [0.52, 1.38], [0.6, 1.43], [0.56, 1.46], [0.42, 1.52], [0.2, 1.66], [0.12, 1.7], [0, 1.71]], 6),
  jewel: lathe([[0, 1.68], [0.08, 1.7], [0.08, 1.74], [0.12, 1.79], [0.1, 1.86], [0.05, 1.92], [0, 1.95]], 10),
  fire: new THREE.CylinderGeometry(0.2, 0.2, 0.34, 6),
};
// Poutre faîtière cintrée (kasagi) : les extrémités se relèvent comme des ailes.
function curvedBeam(len, h, d, lift) {
  const g = new THREE.BoxGeometry(len, h, d, 28, 1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getX(i) / (len / 2);
    p.setY(i, p.getY(i) * (1 - 0.25 * t * t) + lift * Math.pow(Math.abs(t), 3.2));
  }
  g.computeVertexNormals();
  return g;
}
const TORII = {
  kasagi: curvedBeam(8.8, 0.3, 0.72, 0.55),
  shimaki: curvedBeam(8.2, 0.3, 0.58, 0.42),
  pillar: new THREE.CylinderGeometry(0.21, 0.26, 1, 16),
  foot: new THREE.CylinderGeometry(0.32, 0.36, 1, 16),
};

// ---------- Éléments ----------
// Portique torii (myōjin) : piliers légèrement fuselés, linteaux cintrés, plaque centrale.
export function torii(b, P, W, th = THEMES.temple) {
  const x = W / 2 + 0.5, k0 = (W + 3.4) / 8.8;
  for (const k of [-1, 1]) {
    b.add('wood', TORII.pillar, mul(P, T(k * x, 2.2, 0, 0, 1, 6.4, 1)), th.toriiMain);
    b.add('wood', TORII.foot, mul(P, T(k * x, -0.75, 0, 0, 1, 0.9, 1)), th.toriiTop);
    b.add('wood', G.box, mul(P, T(k * x, 4.3, 0.22, 0, 0.16, 0.28, 0.1)), th.toriiTop);   // cales (kusabi)
  }
  b.add('wood', G.box, mul(P, T(0, 4.3, 0, 0, W + 2.2, 0.32, 0.3)), th.toriiMain);        // nuki
  b.add('wood', TORII.shimaki, mul(P, T(0, 5.02, 0, 0, k0, 1, 1)), th.toriiMain);
  b.add('wood', TORII.kasagi, mul(P, T(0, 5.34, 0, 0, k0, 1, 1)), th.toriiTop);
  b.add('wood', G.box, mul(P, T(0, 4.66, 0, 0, 0.3, 0.58, 0.26)), th.toriiMain);         // gakuzuka
  b.add('wood', G.box, mul(P, T(0, 4.7, 0.08, 0, 0.5, 0.62, 0.12)), th.toriiTop);         // plaque
  b.add('metal', G.box, mul(P, T(0, 4.7, 0.15, 0, 0.36, 0.48, 0.02)), COL.gold);
}

// Lanterne de pierre (obstacle, ou décor le long de l'escalier), avec feu, halo et flaque de lumière.
export function stoneLantern(b, P, th = THEMES.temple, withLight = true) {
  const r = rand(-0.2, 0.2);
  b.add('stone', TORO.base, mul(P, T(0, 0, 0, r)), th.stoneDark);
  b.add('stone', TORO.post, mul(P, T(0, 0, 0, r)), th.stone);
  b.add('stone', TORO.table, mul(P, T(0, 0, 0, r)), th.stone);
  for (let i = 0; i < 6; i++) {
    const a = r + i * Math.PI / 3;
    b.add('stone', G.box, mul(P, T(Math.sin(a) * 0.25, 1.18, Math.cos(a) * 0.25, a, 0.08, 0.4, 0.08)), th.stone);
  }
  b.add('emissive', TORO.fire, mul(P, T(0, 1.18, 0, r)), th.fire);
  b.add('stone', TORO.roof, mul(P, T(0, 0, 0, r)), th.stoneDark);
  for (let i = 0; i < 6; i++) {   // volutes aux coins du toit (warabite)
    const a = r + i * Math.PI / 3;
    b.add('stone', G.ball, mul(P, T(Math.sin(a) * 0.6, 1.47, Math.cos(a) * 0.6, a, 0.09, 0.11, 0.09)), th.stoneDark);
  }
  b.add('stone', TORO.jewel, mul(P, T(0, 0, 0, r)), th.stone);
  b.glow(at(P, 0, 1.2, 0), 4.2, th.fireGlow);
  b.add('pool', G.plane, mul(P, T(0, 0.03, 0, 0, 3.2, 3.2, 1, -Math.PI / 2)), th.pool);
  if (withLight) b.light(at(P, 0, 1.3, 0));
}

// Lanterne de papier : suspendue à une potence (temples) ou flottant dans l'air (nuages).
export function chochin(b, P, side, th = THEMES.temple) {
  const x = side * 0.55, y = th.posts ? 1.45 : 1.9;
  if (th.posts) {
    b.add('wood', G.box, mul(P, T(0, 0.95, 0, 0, 0.12, 1.9, 0.12)), COL.ink);
    b.add('wood', G.box, mul(P, T(x / 2, 1.85, 0, 0, Math.abs(x) + 0.1, 0.08, 0.08)), COL.ink);
  }
  b.add('emissive', G.ball, mul(P, T(x, y, 0, 0, 0.42, 0.56, 0.42)), th.chochin);
  b.add('wood', G.cylLow, mul(P, T(x, y + 0.3, 0, 0, 0.24, 0.07, 0.24)), th.posts ? COL.ink : th.post);
  b.add('wood', G.cylLow, mul(P, T(x, y - 0.3, 0, 0, 0.24, 0.07, 0.24)), th.posts ? COL.ink : th.post);
  b.glow(at(P, x, y, 0), 3.6, th.chochinGlow);
  b.add('pool', G.plane, mul(P, T(-side * 0.6, 0.03, 0, 0, 2.6, 2.6, 1, -Math.PI / 2)), th.chochinPool);
  b.light(at(P, x, y, 0));
}

export function sacredRope(b, P, W, th = THEMES.temple) {
  b.add('decor', G.rope, P, th.rope);
  for (const k of [-1, 1]) b.add('wood', G.box, mul(P, T(k * (W / 2 + 0.1), 0.95, 0, 0, 0.22, 1.9, 0.22)), th.ropePost);
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.95, y = 1.15 + (x / 2.8) ** 2 * 0.4 - 0.32;
    for (let j = 0; j < 3; j++) b.add('emissive', G.plane, mul(P, T(x + (j % 2) * 0.06, y - j * 0.14, 0.01, 0, 0.12, 0.15, 1, 0, (j % 2 ? .3 : -.3))), COL.paper);
  }
}

// Pin japonais : tronc tordu, coussins d'aiguilles.
export function pine(b, P, s = 1) {
  const top = trunk(b, P, s, COL.woodDark);
  for (let i = 0; i < 4; i++) {
    const px = top.x + rand(-1.4, 1.4) * s, py = top.y - i * 0.55 * s, pz = rand(-1, 1) * s;
    b.add('foliage', G.leaf, mul(P, T(px, py, pz, rand(0, 3), 1.3 * s, 0.45 * s, 1.1 * s)), i % 2 ? COL.pine : COL.pineLight);
  }
}

// Cerisier japonais (sakura) : nuages de fleurs roses.
export function sakura(b, P, s = 1) {
  const top = trunk(b, P, s, 0x5a3d35, 'sakuraBark');
  const pinks = [0xf4a6c0, 0xf9c9d8, 0xef8fb0, 0xfbd9e4];
  for (let i = 0; i < 9; i++) {
    const px = top.x + rand(-1.7, 1.7) * s, py = top.y + rand(-0.9, 0.6) * s, pz = rand(-1.4, 1.4) * s;
    const r = rand(0.6, 1.0) * s;
    b.add('foliage', G.leaf, mul(P, T(px, py, pz, rand(0, 3), r * 1.2, r * 0.85, r)), pinks[i % 4]);
  }
}

function trunk(b, P, s, color, key = 'bark') {
  let x = 0, y = 0;
  for (let i = 0; i < 3; i++) {
    const nx = x + rand(-0.5, 0.5) * s, ny = y + 1.4 * s;
    const len = Math.hypot(nx - x, ny - y);
    b.add(key, G.cylLow, mul(P, T((x + nx) / 2, (y + ny) / 2, 0, 0, 0.3 * s, len, 0.3 * s, 0, -Math.atan2(nx - x, ny - y))), color);
    x = nx; y = ny;
  }
  return { x, y };
}

export function tree(b, P, s, th) {
  switch (th.tree) {
    case 'maple': return maple(b, P, s);
    case 'snow': return snowCedar(b, P, s);
    case 'bamboo': return bambooClump(b, P, s * 1.6);
    case 'coral': return coral(b, P, s);
    case 'none': return null;
    default: if (Math.random() < th.sakura) sakura(b, P, s); else pine(b, P, s);
  }
}

// Érable japonais (momiji) : feuillage rouge, orange et or.
export function maple(b, P, s = 1) {
  const top = trunk(b, P, s, 0x4a3028);
  const reds = [0xd8402a, 0xe8662a, 0xf0a030, 0xc02a2a, 0xe05028];
  for (let i = 0; i < 8; i++) {
    const px = top.x + rand(-1.6, 1.6) * s, py = top.y + rand(-0.7, 0.7) * s, pz = rand(-1.3, 1.3) * s;
    const r = rand(0.55, 0.95) * s;
    b.add('foliage', G.leaf, mul(P, T(px, py, pz, rand(0, 3), r * 1.25, r * 0.8, r)), reds[i % reds.length]);
  }
}

// Cèdre sous la neige : étages coniques vert sombre coiffés de blanc.
export function snowCedar(b, P, s = 1) {
  b.add('bark', G.cylLow, mul(P, T(0, 0.7 * s, 0, 0, 0.3 * s, 1.4 * s, 0.3 * s)), 0x4a3428);
  for (let i = 0; i < 4; i++) {
    const w = (2.3 - i * 0.5) * s, y = (1.3 + i * 1.05) * s;
    b.add('foliage', G.cone8, mul(P, T(0, y, 0, rand(0, 3), w, 1.5 * s, w)), i % 2 ? 0x2f4a40 : 0x264036);
    b.add('decor', G.cone8, mul(P, T(0, y + 0.3 * s, 0, rand(0, 3), w * 0.86, 1.0 * s, w * 0.86)), 0xf4f8ff);
  }
}

// Bambous : tiges segmentées, légèrement penchées, plumets de feuilles au sommet.
const STALK = new THREE.CylinderGeometry(0.5, 0.5, 1, 5, 1, true);   // tube ouvert, peu de triangles
// minY : hauteur (dans le repère de la tige) en dessous de laquelle on ne dessine pas les nœuds.
export function bambooStalk(b, P, h, r = 0.11, lean = 0, color = 0x7a9a44, minY = 0.8) {
  const M = mul(P, T(0, 0, 0, rand(0, 6), 1, 1, 1, 0, lean));
  b.add('decor', STALK, mul(M, T(0, h / 2, 0, 0, r * 2, h, r * 2)), color);
  for (let y = minY + rand(0, 0.6); y < h - 0.3; y += rand(1.8, 2.4)) b.add('decor', STALK, mul(M, T(0, y, 0, 0, r * 2.3, 0.08, r * 2.3)), 0x4e6a2c);
  for (let i = 0; i < 2; i++) {
    const a = rand(0, 6.28), y = h - rand(0, 2.2);
    b.add('foliage', G.blob, mul(M, T(Math.cos(a) * 0.7, y, Math.sin(a) * 0.7, a, 0.9, 0.22, 0.4)), i % 2 ? 0x4f7a34 : 0x6a8f3c);
  }
}
export function bambooClump(b, P, s = 1) {
  const n = 4 + Math.floor(rand(0, 4));
  for (let i = 0; i < n; i++) {
    const a = rand(0, 6.28), d = rand(0, 0.8) * s;
    bambooStalk(b, mul(P, T(Math.cos(a) * d, 0, Math.sin(a) * d)), rand(5, 9) * s, 0.09 * s, rand(-0.12, 0.12), pick([0x7a9a44, 0x8aa84c, 0x6a8a3a]));
  }
}

// Corail : branches colorées et éventails.
const CORALS = [0xff7a6a, 0xff9ab8, 0xb07ae0, 0xffb060, 0xff5a7a];
export function coral(b, P, s = 1) {
  const c = pick(CORALS);
  for (let i = 0; i < 6; i++) {
    const a = rand(0, 6.28), lean = rand(0.2, 0.7), h = rand(0.8, 1.6) * s;
    const M = mul(P, T(0, 0, 0, a, 1, 1, 1, lean));
    b.add('decor', G.cylLow, mul(M, T(0, h / 2, 0, 0, 0.16 * s, h, 0.16 * s)), c);
    b.add('decor', G.ball, mul(M, T(0, h, 0, 0, 0.26 * s, 0.26 * s, 0.26 * s)), c);
  }
  b.add('decor', G.blob, mul(P, T(rand(-0.6, 0.6) * s, 0.9 * s, 0, rand(0, 3), 0.1 * s, 0.9 * s, 0.7 * s)), pick(CORALS));   // éventail
}

// Algue géante : ruban ondulé.
export function kelp(b, P, h, color = 0x3f7a46) {
  const n = Math.max(3, Math.round(h / 1.6)), ph = rand(0, 6);
  for (let i = 0; i < n; i++) {
    const y = (i + 0.5) * h / n, x = Math.sin(i * 0.9 + ph) * 0.35;
    b.add('foliage', G.box, mul(P, T(x, y, 0, i * 0.5 + ph, 0.42, h / n + 0.15, 0.06, 0, Math.sin(i + ph) * 0.2)), i % 2 ? color : 0x568a44);
  }
}

// Échoppe du marché des esprits (yatai) : comptoir, toit, rideaux et lanternes.
export function stall(b, P, th) {
  b.add('wood', G.box, mul(P, T(0, 0.55, 0, 0, 2.2, 1.1, 1.2)), 0x4a2a1e);
  for (const k of [-1, 1]) b.add('wood', G.box, mul(P, T(k * 1.05, 1.5, -0.5, 0, 0.1, 3, 0.1)), COL.ink);
  b.add('roof', G.box, mul(P, T(0, 3.05, -0.1, 0, 2.7, 0.14, 1.7, -0.25)), th.roof);
  for (let i = -2; i <= 2; i++) b.add('decor', G.plane, mul(P, T(i * 0.44, 2.55, 0.55, 0, 0.4, 0.7, 1)), i % 2 ? 0x2a2440 : 0xd8302a);   // noren
  for (const k of [-1, 1]) {
    b.add('emissive', G.ball, mul(P, T(k * 0.8, 2.2, 0.75, 0, 0.36, 0.48, 0.36)), th.chochin);
    b.glow(at(P, k * 0.8, 2.2, 0.75), 3, th.chochinGlow);
  }
}

// Masque de yōkai flottant : kitsune blanc ou oni rouge.
export function mask(b, P, kind = Math.random() < 0.6 ? 'kitsune' : 'oni') {
  const face = kind === 'kitsune' ? 0xf6f0e6 : 0xc8302a;
  b.add('decor', G.blob, mul(P, T(0, 0, 0, 0, 0.9, 1.1, 0.35)), face);
  if (kind === 'kitsune') {
    for (const k of [-1, 1]) {
      b.add('decor', G.cone4, mul(P, T(k * 0.55, 1.05, 0, 0, 0.45, 0.7, 0.2, 0, -k * 0.35)), face);
      b.add('emissive', G.box, mul(P, T(k * 0.32, 0.15, 0.33, 0, 0.32, 0.07, 0.02, 0, k * 0.4)), 0xff3a2a);
    }
    b.add('emissive', G.box, mul(P, T(0, 0.62, 0.3, 0, 0.08, 0.3, 0.02)), 0xff3a2a);
  } else {
    for (const k of [-1, 1]) {
      b.add('decor', G.cone8, mul(P, T(k * 0.45, 1.15, 0, 0, 0.22, 0.6, 0.22, 0, -k * 0.3)), 0xf4ead0);
      b.add('emissive', G.ball, mul(P, T(k * 0.3, 0.2, 0.3, 0, 0.2, 0.14, 0.05)), 0xffd040);
    }
  }
  b.glow(at(P, 0, 0, 0.4), 2.2, kind === 'kitsune' ? 0xffb090 : 0xff6040);
}

// Cascade : rideau d'eau clair et nuage d'écume en bas.
export function waterfall(b, P, h) {
  b.add('cloud', G.box, mul(P, T(0, -h / 2, 0, 0, 1.4, h, 0.25)));
  cloudPuff(b, mul(P, T(0, -h, 0)), 0.5);
}

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export function pagoda(b, P, th = THEMES.temple) {
  b.add('granite', G.box, mul(P, T(0, 0.3, 0, 0, 3.4, 0.6, 3.4)), th.stoneDark);
  for (let i = 0; i < 3; i++) {
    const s = 1 - i * 0.22, y = 0.6 + i * 2.1;
    b.add('plaster', G.box, mul(P, T(0, y + 0.75, 0, 0, 2.3 * s, 1.5, 2.3 * s)), th.wall);
    b.add('wood', G.box, mul(P, T(0, y + 0.75, 0, 0, 2.35 * s, 0.25, 2.35 * s)), th.band);
    b.add('roof', G.cone4, mul(P, T(0, y + 1.85, 0, Math.PI / 4, 4.6 * s, 0.75, 4.6 * s)), th.roof);
    b.add('emissive', G.box, mul(P, T(0, y + 0.7, 1.16 * s, 0, 0.5, 0.6, 0.02)), th.windowC);
  }
  b.add('metal', G.cyl, mul(P, T(0, 7.6, 0, 0, 0.1, 1.6, 0.1)), COL.gold);
}

// Île flottante : plateau herbeux sur roche en pointe (temples), ou socle de nuages (monde céleste).
export function island(b, P, size, th = THEMES.temple) {
  if (th === THEMES.cloud) {
    // Socle de nuages compact (reste dans un rayon d'environ 1,2 × size autour de l'île)
    for (let i = 0; i < 5; i++) {
      const a = rand(0, 6.28), r = rand(0, size * 0.5), rr = size * rand(0.35, 0.5);
      b.add('cloud', G.puff, mul(P, T(Math.cos(a) * r, -size * 0.3 + rand(-0.5, 0.5), Math.sin(a) * r, 0, rr * 1.3, rr * 0.7, rr)));
    }
    b.add('granite', G.cyl, mul(P, T(0, 0, 0, 0, size * 1.5, size * 0.12, size * 1.5)), 0xf3ede6);
  } else {
    const style = th.island;
    if (style === 'snow') b.add('decor', G.blob, mul(P, T(0, 0, 0, rand(0, 3), size, size * 0.3, size)), th.moss);
    else if (style === 'reef') b.add('rock', G.blob, mul(P, T(0, 0, 0, rand(0, 3), size, size * 0.25, size)), th.moss);
    else if (style === 'market') b.add('wood', G.cyl, mul(P, T(0, 0.05, 0, 0, size * 1.6, size * 0.12, size * 1.6)), 0x3a1e1a);
    else b.add('moss', G.blob, mul(P, T(0, 0, 0, rand(0, 3), size, size * 0.28, size)), th.moss || COL.moss);
    // Socle : rocher photoscanné retourné (Poly Haven), sinon cônes de roche.
    const ry = rand(0, 6.28);
    if (b.model('boulder', mul(P, T(0, size * 0.15, 0, ry, size * 0.8, size * 2.2, size * 1.45, Math.PI)))) {
      b.model('boulder', mul(P, T(size * 0.25, -size * 1.1, -size * 0.1, ry + 2, size * 0.42, size * 1.3, size * 0.75, Math.PI)));
      for (let i = 0; i < 2; i++) {
        const a = rand(0, 6.28), r = size * rand(0.55, 0.8);
        b.model('rock', mul(P, T(Math.cos(a) * r, size * 0.05, Math.sin(a) * r, rand(0, 6), size * 0.3, size * 0.3, size * 0.3)));
      }
    } else {
      b.add('rock', G.cone8, mul(P, T(0, -size * 0.9, 0, rand(0, 3), size * 1.9, size * 1.8, size * 1.9, Math.PI)), COL.rock);
      b.add('rock', G.cone8, mul(P, T(size * 0.3, -size * 1.4, size * 0.2, rand(0, 3), size * 0.9, size * 1.6, size * 0.9, Math.PI)), COL.rockDark);
    }
  }
  const style = th.island;
  if (style === 'market') {
    // Échoppes et masques flottants au-dessus
    stall(b, mul(P, T(0, size * 0.12, 0, rand(0, 6), size * 0.35, size * 0.35, size * 0.35)), th);
    for (let i = 0; i < 2; i++) mask(b, mul(P, T(rand(-size, size) * 0.6, size * rand(0.8, 1.3), rand(-size, size) * 0.5, rand(-0.5, 0.5), size * 0.22, size * 0.22, size * 0.22)));
    return;
  }
  const n = style === 'bamboo' ? 3 : Math.floor(rand(1, 3.5));
  for (let i = 0; i < n; i++) {
    const a = rand(0, 6.28), r = rand(0, size * 0.55);
    tree(b, mul(P, T(Math.cos(a) * r, size * 0.2, Math.sin(a) * r, rand(0, 6))), size * 0.32, th);
  }
  if (style === 'reef') {
    for (let i = 0; i < 3; i++) {
      const a = rand(0, 6.28), r = rand(0.3, 0.9) * size;
      kelp(b, mul(P, T(Math.cos(a) * r, size * 0.1, Math.sin(a) * r, rand(0, 6))), rand(4, 9) * size * 0.25);
    }
    // Portique englouti, penché
    if (Math.random() < 0.35) torii(b, mul(P, T(0, size * 0.1, 0, rand(0, 6), size * 0.18, size * 0.18, size * 0.18, 0, rand(-0.35, 0.35))), 5.4, th);
  }
  if (style === 'autumn' && size > 4 && Math.random() < 0.6) {
    const a = rand(0, 6.28);
    waterfall(b, mul(P, T(Math.cos(a) * size * 0.85, size * 0.05, Math.sin(a) * size * 0.85, -a + Math.PI / 2)), size * 1.6);
  }
  if (size > 5 && Math.random() < 0.45) {
    const tilt = style === 'reef' ? rand(-0.3, 0.3) : 0;
    pagoda(b, mul(P, T(-size * 0.3, size * 0.2, 0, rand(0, 6), 0.8, 0.8, 0.8, tilt)), th);
  }
}

export function cloudPuff(b, P, s = 1, geo = G.puff) {
  const n = 3 + Math.floor(Math.random() * 4);
  for (let i = 0; i < n; i++) {
    const r = rand(1.2, 2.6) * s;
    b.add('cloud', geo, mul(P, T((i - n / 2) * 1.7 * s, rand(-0.3, 0.6) * s, rand(-1, 1) * s, 0, r * 1.25, r * 0.8, r)));
  }
}

// ---------- Décor lointain (suit la caméra) ----------
function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function noise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return (hash(ix, iy) * (1 - u) + hash(ix + 1, iy) * u) * (1 - v) + (hash(ix, iy + 1) * (1 - u) + hash(ix + 1, iy + 1) * u) * v;
}

function mountainGeometry(count, rMin, rMax, hMin, hMax, seed) {
  const list = [];
  for (let i = 0; i < count; i++) {
    const g = new THREE.ConeGeometry(1, 1, 14, 7);
    const pos = g.attributes.position, sd = seed + i * 13.7;
    const ridges = 3 + Math.floor(hash(sd, 1) * 4);
    for (let v = 0; v < pos.count; v++) {
      const x = pos.getX(v), y = pos.getY(v), z = pos.getZ(v);
      const a = Math.atan2(z, x), t = y + 0.5;               // 0 en bas, 1 au sommet
      const ridge = 1 + 0.28 * Math.sin(a * ridges + sd) + 0.35 * (noise(a * 2 + sd, t * 3) - 0.5);
      const f = ridge * (1 - 0.25 * t * noise(a * 4, sd));
      pos.setXYZ(v, x * f, y + (noise(a * 3 + sd, sd) - 0.5) * 0.15 * t, z * f);
    }
    const h = hMin + hash(sd, 2) * (hMax - hMin), w = h * (0.75 + hash(sd, 3) * 0.5);
    const a = (i / count) * Math.PI * 2 + (hash(sd, 4) - 0.5) * 0.25, r = rMin + hash(sd, 5) * (rMax - rMin);
    g.applyMatrix4(T(Math.cos(a) * r, h / 2 - 75, Math.sin(a) * r, hash(sd, 6) * 6, w, h, w));
    g.deleteAttribute('uv'); g.deleteAttribute('normal');
    list.push(g.toNonIndexed());
  }
  return mergeGeometries(list);
}

export class Distant {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);
    for (const [n, r0, r1, h0, h1, seed] of [[16, 240, 300, 80, 150, 1], [20, 400, 470, 130, 230, 2], [26, 640, 720, 200, 330, 3]]) {
      const m = new THREE.Mesh(mountainGeometry(n, r0, r1, h0, h1, seed * 100), mountainMat);
      m.frustumCulled = false;
      this.group.add(m);
    }
    const sea = new THREE.Mesh(new THREE.CircleGeometry(1100, 48), seaMat);
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -34;
    this.group.add(sea);
    this.sea = sea;

    // Arc-en-ciel (visible dans le monde des nuages)
    const rainbow = new THREE.Mesh(new THREE.TorusGeometry(380, 16, 8, 64, Math.PI), rainbowMat);
    rainbow.position.set(120, -60, -560);
    rainbow.renderOrder = 1;
    this.group.add(rainbow);

    // Grands cumulus lointains
    const b = new Batch();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + rand(-0.2, 0.2), r = rand(170, 220);
      cloudPuff(b, T(Math.cos(a) * r, rand(-10, 25), Math.sin(a) * r, rand(0, 3)), rand(5, 9));
    }
    this.cumulus = new THREE.Group();
    b.build(this.cumulus);
    this.group.add(this.cumulus);

    // Cerfs-volants sacrés au loin (ceux dont Kõra cherche les fils)
    this.kites = [];
    const kiteGeo = new THREE.PlaneGeometry(9, 11);
    const tailGeo = mergeGeometries([0, 1, 2, 3, 4].map((j) =>
      G.plane.clone().applyMatrix4(T(Math.sin(j * 0.9) * j * 0.35, -6.5 - j * 2.2, 0, 0, 1.6, 0.7, 1))));
    for (let i = 0; i < 7; i++) {
      const k = new THREE.Group();
      k.add(new THREE.Mesh(kiteGeo, MAT.kite));
      k.add(new THREE.Mesh(tailGeo, MAT.red));   // queue : 5 nœuds fusionnés en un seul maillage
      const a = rand(0, Math.PI * 2), r = rand(160, 280);
      k.position.set(Math.cos(a) * r, rand(35, 95), Math.sin(a) * r);
      k.userData = { ph: rand(0, 6), y: k.position.y };
      this.group.add(k);
      this.kites.push(k);
    }
  }

  // P : palette de l'ambiance (hOff, cumulus, kites) ; baseY : hauteur de la passerelle.
  update(camera, time, P = {}, baseY = 0) {
    const gy = baseY - (P.hOff || 0);
    this.group.position.set(camera.position.x, gy, camera.position.z);
    this.sea.position.y = U.uSeaY.value - gy;
    this.cumulus.position.y = U.uSeaY.value + 34 - gy;
    this.cumulus.rotation.y = time * 0.004;
    const cu = P.cumulus ?? 1, ki = P.kites ?? 1;
    this.cumulus.visible = cu > 0.02; this.cumulus.scale.setScalar(Math.max(0.001, cu));
    for (const k of this.kites) {
      k.visible = ki > 0.02; k.scale.setScalar(Math.max(0.001, ki));
      const { ph, y } = k.userData;
      k.lookAt(camera.position.x, k.position.y, camera.position.z);
      k.rotateZ(Math.sin(time * 0.8 + ph) * 0.25);
      k.position.y = y + Math.sin(time * 0.5 + ph) * 3;
      k.children[1].rotation.z = Math.sin(time * 2 + ph) * 0.12;
    }
  }
}

// ---------- Particules portées par le vent ----------
// Une seule réserve de particules qui change d'allure selon la dimension :
// pétales de cerisier, feuilles d'érable, flocons, bulles ou lucioles.
const MODES = {
  petals: { tints: [0xf7c3cc, 0xfbe3e3, 0xf3a9b8, 0xffffff], size: 1, wind: 1.2, fall: -0.6, spin: 1, glow: false },
  leaves: { tints: [0xd8402a, 0xe8662a, 0xf0a030, 0xc02a2a], size: 1.9, wind: 1.6, fall: -0.9, spin: 1.3, glow: false },
  snow: { tints: [0xffffff, 0xf4f8ff, 0xe8f0ff, 0xffffff], size: 0.75, wind: 0.5, fall: -1.4, spin: 0.3, glow: false },
  bubbles: { tints: [0xd8fbff, 0xb8f0ff, 0xffffff, 0xa8e8f8], size: 0.8, wind: 0.2, fall: 1.3, spin: 0, glow: true, round: true },
  fireflies: { tints: [0xffe08a, 0xfff0a0, 0xffc860, 0xe8ff90], size: 0.55, wind: 0.3, fall: 0, spin: 0, glow: true, round: true },
  embers: { tints: [0xffb060, 0xff8040, 0xffd080, 0xff6a3a], size: 0.5, wind: 0.6, fall: 0.5, spin: 0, glow: true, round: true },
  sparks: { tints: [0xb8a0ff, 0x8fd8ff, 0xe0d0ff, 0x7a5aff], size: 0.5, wind: 2.4, fall: -0.2, spin: 0, glow: true, round: true },
};
export const DIM_PARTICLES = ['petals', 'petals', 'bubbles', 'leaves', 'embers', 'snow', 'fireflies', 'sparks'];

export class Petals {
  constructor(scene, n = 140) {
    this.flat = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.11), MAT.petal, n);
    this.round = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.06, 1),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }), n);
    for (const m of [this.flat, this.round]) { m.frustumCulled = false; scene.add(m); }
    this.p = [];
    for (let i = 0; i < n; i++) {
      this.p.push({
        pos: new THREE.Vector3(rand(-22, 22), rand(-3, 12), rand(-22, 22)),
        rot: new THREE.Euler(rand(0, 6), rand(0, 6), rand(0, 6)), spin: rand(1, 4), ph: rand(0, 6),
      });
    }
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3();
    this.setMode('petals');
  }

  setMode(name) {
    if (this.modeName === name) return;
    this.modeName = name;
    const M = this.mode = MODES[name] || MODES.petals;
    this.mesh = M.round ? this.round : this.flat;
    this.flat.visible = !M.round; this.round.visible = !!M.round;
    const c = new THREE.Color();
    for (let i = 0; i < this.p.length; i++) this.mesh.setColorAt(i, c.set(M.tints[i % M.tints.length]));
    this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt, time, center) {
    const M = this.mode;
    for (let i = 0; i < this.p.length; i++) {
      const q = this.p[i];
      q.pos.x += (M.wind + Math.sin(time + q.ph)) * dt * (M.round ? 0.4 : 1);
      q.pos.y += (M.fall + Math.sin(time * 2 + q.ph) * 0.4) * dt;
      q.pos.z += Math.cos(time * 0.7 + q.ph) * 0.8 * dt;
      // Enroulement autour du joueur
      for (const ax of ['x', 'z']) {
        const d = q.pos[ax] - center[ax];
        if (d > 22) q.pos[ax] -= 44; else if (d < -22) q.pos[ax] += 44;
      }
      if (q.pos.y < center.y - 3) q.pos.y += 15;
      else if (q.pos.y > center.y + 12) q.pos.y -= 15;
      q.rot.x += q.spin * M.spin * dt; q.rot.y += q.spin * 0.7 * M.spin * dt;
      let sc = M.size;
      if (this.modeName === 'fireflies') sc *= 0.5 + 0.5 * Math.max(0, Math.sin(time * 2.5 + q.ph * 3));   // clignotement
      this.mesh.setMatrixAt(i, this._m.compose(q.pos, this._q.setFromEuler(q.rot), this._s.setScalar(sc)));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
