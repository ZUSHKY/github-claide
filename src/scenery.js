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
const ATTRS = {
  floor: ['position', 'normal', 'uv'],
  floorCloud: ['position', 'normal', 'uv'],
  decor: LIT,
  emissive: ['position', 'color'],
  pool: ['position', 'uv', 'color'],
  cloud: ['position', 'normal'],
};
for (const k of PBR_KEYS) ATTRS[k] = LIT;
const MATERIAL = { floor: MAT.floor, floorCloud: MAT.floorCloud, decor: MAT.decor, emissive: MAT.emissive, pool: MAT.pool, cloud: cloudMat };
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
      m.receiveShadow = !far && (SHADOW.has(key) || key === 'floor' || key === 'floorCloud');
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
  if (Math.random() < th.sakura) sakura(b, P, s); else pine(b, P, s);
}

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
    b.add('moss', G.blob, mul(P, T(0, 0, 0, rand(0, 3), size, size * 0.28, size)), COL.moss);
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
  const n = Math.floor(rand(1, 3.5));
  for (let i = 0; i < n; i++) {
    const a = rand(0, 6.28), r = rand(0, size * 0.55);
    tree(b, mul(P, T(Math.cos(a) * r, size * 0.2, Math.sin(a) * r, rand(0, 6))), size * 0.32, th);
  }
  if (size > 5 && Math.random() < 0.45) pagoda(b, mul(P, T(-size * 0.3, size * 0.2, 0, rand(0, 6), 0.8, 0.8, 0.8)), th);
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

  update(camera, time) {
    this.group.position.set(camera.position.x, 0, camera.position.z);
    this.sea.position.y = U.uSeaY.value;
    this.cumulus.position.y = U.uSeaY.value + 34;
    this.cumulus.rotation.y = time * 0.004;
    for (const k of this.kites) {
      const { ph, y } = k.userData;
      k.lookAt(camera.position.x, k.position.y, camera.position.z);
      k.rotateZ(Math.sin(time * 0.8 + ph) * 0.25);
      k.position.y = y + Math.sin(time * 0.5 + ph) * 3;
      k.children[1].rotation.z = Math.sin(time * 2 + ph) * 0.12;
    }
  }
}

// ---------- Pétales portés par le vent ----------
export class Petals {
  constructor(scene, n = 140) {
    const geo = new THREE.PlaneGeometry(0.16, 0.11);
    this.mesh = new THREE.InstancedMesh(geo, MAT.petal, n);
    this.mesh.frustumCulled = false;
    this.p = [];
    const tints = [0xf7c3cc, 0xfbe3e3, 0xf3a9b8, 0xffffff];
    for (let i = 0; i < n; i++) {
      this.p.push({
        pos: new THREE.Vector3(rand(-22, 22), rand(-3, 12), rand(-22, 22)),
        rot: new THREE.Euler(rand(0, 6), rand(0, 6), rand(0, 6)), spin: rand(1, 4), ph: rand(0, 6),
      });
      this.mesh.setColorAt(i, new THREE.Color(tints[i % tints.length]));
    }
    scene.add(this.mesh);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._one = new THREE.Vector3(1, 1, 1);
  }

  update(dt, time, center) {
    for (let i = 0; i < this.p.length; i++) {
      const q = this.p[i];
      q.pos.x += (1.2 + Math.sin(time + q.ph)) * dt;
      q.pos.y += (-0.6 + Math.sin(time * 2 + q.ph) * 0.4) * dt;
      q.pos.z += Math.cos(time * 0.7 + q.ph) * 0.8 * dt;
      // Enroulement autour du joueur
      for (const ax of ['x', 'z']) {
        const d = q.pos[ax] - center[ax];
        if (d > 22) q.pos[ax] -= 44; else if (d < -22) q.pos[ax] += 44;
      }
      if (q.pos.y < center.y - 3) q.pos.y += 15;
      q.rot.x += q.spin * dt; q.rot.y += q.spin * 0.7 * dt;
      this.mesh.setMatrixAt(i, this._m.compose(q.pos, this._q.setFromEuler(q.rot), this._one));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
