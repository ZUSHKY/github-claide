// Vie dans le ciel : hirondelles, grues du Japon en V, carpes koï sous l'eau,
// et parfois un grand dragon (ryū) qui poursuit sa perle enflammée.
// Tout est sculpté en vraie 3D : géométries fusionnées, couleurs peintes sur les sommets,
// ailes articulées (bras + main) et matériaux PBR qui prennent la lumière du ciel.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';

const rand = (a, b) => a + Math.random() * (b - a);
const UP = new THREE.Vector3(0, 1, 0);
const Y = new THREE.Vector3(0, 1, 0);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- Petits outils de sculpture ----------
const _c = new THREE.Color();
// Peint les sommets : une couleur, ou une fonction (x, y, z) -> couleur, évaluée dans les coordonnées actuelles.
function paint(geo, c) {
  const pos = geo.attributes.position, arr = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const h = typeof c === 'function' ? c(pos.getX(i), pos.getY(i), pos.getZ(i)) : c;
    if (h instanceof THREE.Color) _c.copy(h); else _c.set(h);
    arr[i * 3] = _c.r; arr[i * 3 + 1] = _c.g; arr[i * 3 + 2] = _c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, t)));

function M(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
}
// Matrice qui pose un objet orienté +y le long d'une direction (cônes, épines…).
function along(x, y, z, dx, dy, dz, sx = 1, sy = 1, sz = 1) {
  const d = new THREE.Vector3(dx, dy, dz).normalize();
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromUnitVectors(Y, d), new THREE.Vector3(sx, sy, sz));
}

// Prépare une pièce : peinture (coordonnées locales), placement, et attributs communs pour la fusion.
function part(list, geo, color, m) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  paint(g, color);
  if (m) g.applyMatrix4(m);
  list.push(g);
  return g;
}
const merge = (list) => mergeGeometries(list);

// Tube effilé le long d'une courbe (cornes, moustaches, cous, pattes, griffes).
function taper(points, r0, r1, radial = 7, seg = 14) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const fr = curve.computeFrenetFrames(seg, false);
  const pos = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, c = curve.getPointAt(t), r = r0 + (r1 - r0) * t;
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const n = fr.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a));
      pos.push(c.x + n.x * r, c.y + n.y * r, c.z + n.z * r);
    }
  }
  const tip = curve.getPointAt(1), base = curve.getPointAt(0);
  const iTip = pos.length / 3; pos.push(tip.x, tip.y, tip.z);
  const iBase = iTip + 1; pos.push(base.x, base.y, base.z);
  const W = radial + 1;
  for (let i = 0; i < seg; i++) for (let j = 0; j < radial; j++) {
    const a = i * W + j, b = a + W;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  for (let j = 0; j < radial; j++) { idx.push(seg * W + j, iTip, seg * W + j + 1); idx.push(j, j + 1, iBase); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Plume / aile plate épaisse dessinée dans le plan horizontal : points [x, z] (z vers l'avant).
function flat(pts, depth = 0.02) {
  const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.translate(0, -depth / 2, 0);
  return g;
}
// Version miroir (gauche/droite) avec l'ordre des triangles corrigé pour garder la lumière juste.
function mirrorX(geo) {
  const g = geo.clone();
  g.scale(-1, 1, 1);
  for (const att of Object.values(g.attributes)) {
    const a = att.array, s = att.itemSize;
    for (let t = 0; t < att.count; t += 3) for (let k = 0; k < s; k++) {
      const i1 = (t + 1) * s + k, i2 = (t + 2) * s + k, v = a[i1]; a[i1] = a[i2]; a[i2] = v;
    }
  }
  return g;
}
const bend = (geo, f) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + f(p.getX(i), p.getZ(i))); geo.computeVertexNormals(); return geo; };

const BALL = new THREE.SphereGeometry(1, 16, 12);
const BALL_LO = new THREE.SphereGeometry(1, 10, 8);

// ---------- Grue du Japon (tancho) ----------
const INK = 0x16130f, WHITE = 0xf7f4ee;
function craneParts() {
  const b = [];
  part(b, BALL, (x, y) => mix(WHITE, 0xd9d4cc, -y * 1.6), M(0, 0, 0, 0, 0, 0, 0.2, 0.19, 0.5));        // corps
  part(b, taper([[0, 0.04, 0.32], [0, 0.11, 0.62], [0, 0.17, 0.9], [0, 0.17, 1.06]], 0.075, 0.045, 7, 10), INK); // long cou noir
  part(b, BALL, WHITE, M(0, 0.18, 1.1, 0, 0, 0, 0.065, 0.06, 0.08));                                   // tête
  part(b, BALL_LO, 0xd8202a, M(0, 0.225, 1.11, 0, 0, 0, 0.04, 0.022, 0.05));                            // calotte rouge
  part(b, BALL_LO, INK, M(0, 0.16, 1.13, 0, 0, 0, 0.055, 0.045, 0.06));                                 // joues noires
  part(b, new THREE.ConeGeometry(0.022, 0.24, 6), 0xb7a777, M(0, 0.17, 1.27, Math.PI / 2));             // bec
  for (const k of [-1, 1]) {
    part(b, BALL_LO, INK, M(k * 0.06, 0.19, 1.15, 0, 0, 0, 0.012));                                     // yeux
    part(b, taper([[k * 0.05, -0.1, -0.3], [k * 0.05, -0.13, -0.7], [k * 0.05, -0.15, -1.08]], 0.02, 0.015, 5, 4), 0x3b3632); // pattes tendues
  }
  for (let i = 0; i < 5; i++) {                                                                          // « jupe » de plumes noires
    const a = (i - 2) * 0.32;
    part(b, BALL_LO, INK, M(Math.sin(a) * 0.12, 0.04, -0.46, 0.15, a, 0, 0.07, 0.04, 0.22));
  }
  const inner = flat([[0, 0.17], [0.3, 0.16], [0.62, 0.12],
    ...Array.from({ length: 6 }, (_, k) => { const x = 0.62 - k * 0.124; return [[x, -0.34], [x - 0.07, -0.27]]; }).flat(),
    [0, -0.22]]);
  bend(inner, (x) => 0.04 * x);
  paint(inner, (x, y, z) => (z < -0.13 ? INK : mix(WHITE, 0xe4ded4, -y * 20)));
  const fingers = [[0.76, -0.06], [0.68, -0.19], [0.58, -0.27], [0.47, -0.31], [0.35, -0.32], [0.22, -0.32]];
  const outer = flat([[0, 0.12], [0.3, 0.1], [0.55, 0.05], ...fingers.flatMap(([x, z], i) => i ? [[x + 0.05, z + 0.06], [x, z]] : [[x, z]]), [0, -0.3]]);
  bend(outer, (x) => 0.04 * x - 0.08 * x * x);
  paint(outer, (x, y, z) => (z < -0.12 + x * 0.02 ? INK : WHITE));
  return { body: merge(b), inner, outer, shoulder: [0.13, 0.07, 0.1], joint: 0.62 };
}

// ---------- Hirondelle ----------
const NAVY = 0x1a2240;
function swallowParts() {
  const b = [];
  part(b, BALL, (x, y) => (y > -0.012 ? mix(NAVY, 0x2c3a68, y * 12) : 0xf3eadb), M(0, 0, 0, 0, 0, 0, 0.075, 0.07, 0.2));
  part(b, BALL, (x, y, z) => (z > 0.21 && y < 0.01 ? 0xb8482a : NAVY), M(0, 0.022, 0.19, 0, 0, 0, 0.066, 0.062, 0.072));
  part(b, new THREE.ConeGeometry(0.018, 0.06, 6), 0x111111, M(0, 0.02, 0.28, Math.PI / 2));
  for (const k of [-1, 1]) part(b, BALL_LO, 0x050505, M(k * 0.048, 0.04, 0.225, 0, 0, 0, 0.012));
  const tail = flat([[0, -0.12], [0.045, -0.15], [0.09, -0.48], [0.055, -0.21], [0, -0.23]], 0.012);
  part(b, tail, NAVY); part(b, mirrorX(tail), NAVY);
  const inner = flat([[0, 0.07], [0.12, 0.075], [0.22, 0.06], [0.22, -0.06], [0.1, -0.08], [0, -0.09]], 0.016);
  paint(inner, (x, y) => (y > 0 ? NAVY : 0x2a3150));
  const outer = flat([[0, 0.06], [0.18, 0.045], [0.33, -0.04], [0.43, -0.2], [0.3, -0.11], [0.15, -0.075], [0, -0.06]], 0.014);
  bend(outer, (x) => -0.05 * x * x);
  paint(outer, (x, y) => (y > -0.005 ? NAVY : 0x2a3150));
  return { body: merge(b), inner, outer, shoulder: [0.055, 0.03, 0.05], joint: 0.22 };
}

// ---------- Carpe koï ----------
function koiPattern(x, y, z) {
  if (z > 0.38 && y > 0.04 && Math.abs(x) < 0.09) return 0xe0281e;                  // tache rouge sur la tête (tanchō)
  const n = Math.sin(x * 11 + z * 7.3) + Math.sin(z * 13.1 - y * 6) + Math.sin(y * 9 + x * 4);
  return n > 0.55 && z < 0.36 ? (n > 1.5 ? 0xd8301c : 0xff6a1e) : (y < -0.06 ? 0xfaf3ea : 0xfff8f0);
}
function koiParts() {
  const b = [];
  const prof = [[0, 0.62], [0.06, 0.6], [0.12, 0.54], [0.16, 0.42], [0.18, 0.22], [0.17, 0.0], [0.14, -0.22], [0.095, -0.4], [0.06, -0.52], [0.045, -0.57], [0, -0.58]];
  const lathe = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 18).rotateX(Math.PI / 2);
  lathe.scale(0.82, 1, 1);
  part(b, lathe, koiPattern);
  for (const k of [-1, 1]) {
    part(b, BALL_LO, 0x0b0b0b, M(k * 0.1, 0.05, 0.5, 0, 0, 0, 0.022));                       // yeux
    part(b, taper([[k * 0.05, -0.04, 0.6], [k * 0.1, -0.08, 0.62], [k * 0.13, -0.12, 0.56]], 0.01, 0.004, 4, 4), 0xf2d2a8); // barbillons
    const pec = flat([[0, 0.05], [0.16, -0.02], [0.2, -0.12], [0.08, -0.08], [0, -0.04]], 0.01);
    part(b, k > 0 ? pec : mirrorX(pec), (x, y, z) => mix(0xfff6ee, 0xff8a3a, Math.abs(x) * 4), M(k * 0.12, -0.08, 0.28, 0, 0, k * -0.45));
  }
  const dorsal = flat([[0, 0.22], [0.11, 0.12], [0.09, -0.12], [0.03, -0.3], [0, -0.28]], 0.012).rotateZ(Math.PI / 2);
  part(b, dorsal, (x, y) => mix(0xfff4ea, 0xff7a2a, y * 7), M(0, 0.13, 0));
  const tail = flat([[0, 0.02], [0.1, -0.08], [0.24, -0.4], [0.1, -0.3], [0, -0.24], [-0.1, -0.3], [-0.24, -0.4], [-0.1, -0.08]], 0.012).rotateZ(Math.PI / 2);
  paint(tail, (x, y, z) => mix(0xfff4ea, 0xff6a1e, -z * 2.6 + Math.abs(y) * 1.2));
  tail.deleteAttribute('uv');
  return { body: merge(b), tail };
}

// Carpes koï partagées (bancs de poissons-obstacles du monde sous-marin) : même modèle que les koï du décor.
let koiShared = null;
export function koiModel() {
  if (!koiShared) {
    const k = koiParts();
    koiShared = { ...k, mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.05, emissive: 0x2a1408 }) };
  }
  return koiShared;
}

// ---------- Oiseaux ----------
// Trois espèces, chacune en maillages instanciés (corps, bras et mains des ailes) : un appel de dessin par pièce.
const SPECIES = {
  crane: { scale: 1.7, speed: 7, flapF: 3.6, flapA: 0.42, glide: true },
  swallow: { scale: 1.7, speed: 11, flapF: 9, flapA: 0.6 },
  koi: { scale: 1.7, speed: 6 },
};

export class Birds {
  constructor(scene, flocks = 4, perFlock = 7) {
    const n = flocks * perFlock;
    this.n = n;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0 });
    const mk = (geo, m = mat) => { const im = new THREE.InstancedMesh(geo, m, n); im.frustumCulled = false; scene.add(im); return im; };
    const winged = (p) => ({
      ...p, body: mk(p.body), inR: mk(p.inner), outR: mk(p.outer), inL: mk(mirrorX(p.inner)), outL: mk(mirrorX(p.outer)),
    });
    const crane = craneParts(), swallow = swallowParts(), koi = koiModel();
    this.kinds = {
      crane: winged(crane),
      swallow: winged(swallow),
      koi: { body: mk(koi.body, koi.mat), tail: mk(koi.tail, koi.mat) },
    };
    this.meshes = [];
    for (const k of Object.values(this.kinds)) for (const v of Object.values(k)) if (v && v.isInstancedMesh) this.meshes.push(v);
    const white = new THREE.Color(0xffffff);
    for (const m of this.meshes) for (let i = 0; i < n; i++) m.setColorAt(i, white);

    this.flocks = Array.from({ length: flocks }, (_, f) => ({
      birds: Array.from({ length: perFlock }, (_, i) => ({ idx: f * perFlock + i, off: new THREE.Vector3(), ph: rand(0, 6), s: 1 })),
      pos: new THREE.Vector3(), vel: new THREE.Vector3(), kind: 'swallow', alive: false, wait: rand(0, 8),
    }));
    this._m = new THREE.Matrix4(); this._w = new THREE.Matrix4(); this._v = new THREE.Matrix4(); this._q = new THREE.Quaternion();
    this._s = new THREE.Vector3(); this._p = new THREE.Vector3(); this._r = new THREE.Matrix4(); this._t = new THREE.Matrix4();
    this._q2 = new THREE.Quaternion(); this._zero = new THREE.Matrix4().makeScale(0, 0, 0);
    this.hideAll();
  }

  hideAll() {
    for (const m of this.meshes) { for (let i = 0; i < this.n; i++) m.setMatrixAt(i, this._zero); m.instanceMatrix.needsUpdate = true; }
  }

  _spawn(f, cam, fwd) {
    const right = new THREE.Vector3().crossVectors(fwd, UP).normalize();
    const side = Math.random() < 0.5 ? -1 : 1;
    const dist = rand(30, 75);
    f.kind = this.fish ? 'koi' : Math.random() < 0.35 ? 'crane' : 'swallow';
    f.fish = !!this.fish;
    const sp = SPECIES[f.kind];
    f.pos.copy(cam).addScaledVector(fwd, dist).addScaledVector(right, -side * rand(38, 65));   // assez près pour voir les détails
    f.pos.y = cam.y + (this.fish ? rand(-4, 10) : rand(4, 16));
    f.vel.copy(right).multiplyScalar(side * sp.speed).addScaledVector(fwd, rand(-3, 3));
    const kind = this.kinds[f.kind];
    const tint = new THREE.Color();
    f.birds.forEach((b, i) => {
      const k = Math.ceil(i / 2) * (i % 2 ? 1 : -1);
      if (f.kind === 'crane') b.off.set(k * 3.4, rand(-0.3, 0.3), -Math.abs(k) * 2.8);   // formation en V
      else if (f.kind === 'koi') b.off.set(rand(-6, 6), rand(-2.5, 2.5), rand(-6, 6));
      else b.off.set(rand(-6, 6), rand(-2.5, 2.5), rand(-6, 6));
      b.s = rand(0.85, 1.12);
      if (f.kind === 'koi') tint.set([0xffffff, 0xffffff, 0xffe2a8, 0xfff0e0, 0xffc870][i % 5]);   // blanc, ogon doré…
      else tint.setScalar(rand(0.92, 1));
      for (const m of Object.values(kind)) if (m && m.isInstancedMesh) m.setColorAt(b.idx, tint);
      this._hide(b.idx);
    });
    for (const m of this.meshes) if (m.instanceColor) m.instanceColor.needsUpdate = true;
    f.alive = true;
  }

  update(dt, time, cam, fwd) {
    for (const f of this.flocks) {
      if (f.alive && f.fish !== !!this.fish) { f.alive = false; f.wait = rand(0.5, 3); f.birds.forEach((b) => this._hide(b.idx)); }
      if (!f.alive) {
        f.wait -= dt;
        if (f.wait <= 0) this._spawn(f, cam, fwd);
        else continue;
      }
      f.pos.addScaledVector(f.vel, dt);
      if (f.pos.distanceTo(cam) > 130) { f.alive = false; f.wait = rand(2, 9); f.birds.forEach((b) => this._hide(b.idx)); continue; }
      const sp = SPECIES[f.kind], kind = this.kinds[f.kind];
      // Les animaux regardent dans le sens de leur déplacement (l'avant du corps est +z).
      this._q.setFromAxisAngle(UP, Math.atan2(f.vel.x, f.vel.z));
      for (const b of f.birds) {
        this._p.copy(b.off).applyQuaternion(this._q).add(f.pos);
        this._p.y += Math.sin(time * 1.3 + b.ph) * 0.4;
        const s = sp.scale * b.s;
        if (f.kind === 'koi') {
          // Nage : le corps ondule, la queue balaie l'eau.
          this._q2.setFromAxisAngle(UP, Math.sin(time * 3 + b.ph) * 0.16).premultiply(this._q);
          this._m.compose(this._p, this._q2, this._s.setScalar(s));
          kind.body.setMatrixAt(b.idx, this._m);
          this._t.makeTranslation(0, 0, -0.55);
          this._r.makeRotationY(Math.sin(time * 6 + b.ph) * 0.55);
          kind.tail.setMatrixAt(b.idx, this._w.multiplyMatrices(this._m, this._t).multiply(this._r));
          continue;
        }
        // Battement : le bras monte, la main suit avec un léger retard ; les grues planent par moments.
        let amp = sp.flapA;
        if (sp.glide) amp *= 0.25 + 0.75 * smooth(-0.3, 0.4, Math.sin(time * 0.7 + b.ph));
        const ph = time * sp.flapF + b.ph;
        const a1 = Math.sin(ph) * amp + 0.05, a2 = Math.sin(ph - 0.7) * amp * 0.9 - 0.04;
        this._p.y -= Math.sin(ph) * amp * 0.12 * s;
        this._m.compose(this._p, this._q, this._s.setScalar(s));
        kind.body.setMatrixAt(b.idx, this._m);
        const [sx, sy, sz] = kind.shoulder;
        for (const side of [1, -1]) {
          this._t.makeTranslation(side * sx, sy, sz);
          this._r.makeRotationZ(side * a1);
          this._w.multiplyMatrices(this._m, this._t).multiply(this._r);
          (side > 0 ? kind.inR : kind.inL).setMatrixAt(b.idx, this._w);
          this._t.makeTranslation(side * kind.joint, 0, 0);
          this._r.makeRotationZ(side * a2);
          this._v.multiplyMatrices(this._w, this._t).multiply(this._r);
          (side > 0 ? kind.outR : kind.outL).setMatrixAt(b.idx, this._v);
        }
      }
    }
    for (const m of this.meshes) m.instanceMatrix.needsUpdate = true;
  }

  _hide(i) { for (const m of this.meshes) m.setMatrixAt(i, this._zero); }
}

// ---------- Dragon ----------
// Texture d'écailles (dos) et de plaques ventrales (u ≈ 0,75 = dessous du corps).
function scaleTexture() {
  const W = 256, H = 256, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  const rows = 8, cols = 16, cw = W / cols, rh = H / rows;
  for (let r = -1; r <= rows; r++) for (let c = -1; c <= cols; c++) {
    const x = (c + (r % 2 ? 0.5 : 0)) * cw, y = r * rh;
    const gr = g.createRadialGradient(x, y + rh * 0.2, 1, x, y + rh * 0.3, cw * 0.75);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.65, '#e6ece8'); gr.addColorStop(1, '#93a39d');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(x - cw * 0.55, y);
    g.quadraticCurveTo(x - cw * 0.55, y + rh * 1.1, x, y + rh * 1.15);
    g.quadraticCurveTo(x + cw * 0.55, y + rh * 1.1, x + cw * 0.55, y);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(40,60,55,0.55)'; g.lineWidth = 1.4; g.stroke();
  }
  // Plaques du ventre
  const x0 = W * 0.62, x1 = W * 0.88;
  const bg = g.createLinearGradient(x0, 0, x1, 0);
  bg.addColorStop(0, 'rgba(255,255,255,0)'); bg.addColorStop(0.15, '#fffaf0'); bg.addColorStop(0.85, '#fffaf0'); bg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = bg; g.fillRect(x0, 0, x1 - x0, H);
  g.strokeStyle = 'rgba(120,80,30,0.6)'; g.lineWidth = 2;
  for (let y = 0; y < H; y += rh / 2) { g.beginPath(); g.moveTo(x0 + 8, y); g.quadraticCurveTo((x0 + x1) / 2, y + 6, x1 - 8, y); g.stroke(); }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

const TEAL = 0x13886f, JADE = 0x1fae86, TURQ = 0x2cc0b0, GOLD = 0xf2c14e, CREAM = 0xf7dc8e, RED = 0xd8352a, FLAME = 0xffb02e;

function dragonHead() {
  const h = [], glow = [];
  const skin = (x, y) => mix(TEAL, JADE, y * 0.8 + 0.3);
  part(h, BALL, skin, M(0, 0.25, 0.15, 0, 0, 0, 0.85, 0.75, 1.0));            // crâne
  part(h, BALL, skin, M(0, 0.62, 0.75, 0, 0, 0, 0.55, 0.3, 0.62));            // front
  part(h, BALL, skin, M(0, 0.18, 1.55, 0, 0, 0, 0.56, 0.42, 1.15));           // museau
  part(h, BALL, 0x0f7460, M(0, 0.34, 2.55, 0, 0, 0, 0.48, 0.32, 0.36));        // truffe
  part(h, BALL, GOLD, M(0, -0.12, 1.6, 0, 0, 0, 0.6, 0.16, 1.15));             // lèvre dorée
  part(h, BALL, 0x6e0d1c, M(0, -0.33, 1.55, 0, 0, 0, 0.5, 0.2, 1.0));          // gueule
  part(h, BALL, CREAM, M(0, -0.58, 1.3, 0.2, 0, 0, 0.5, 0.17, 1.1));           // mâchoire
  part(h, taper([[0, -0.42, 1.1], [0, -0.38, 1.8], [0, -0.5, 2.25]], 0.13, 0.05, 6, 6), 0xd84a5a); // langue
  for (const k of [-1, 1]) {
    part(h, BALL_LO, 0x0a0a0a, M(k * 0.2, 0.45, 2.78, 0, 0, 0, 0.08));                    // narines
    part(h, taper([[k * 0.2, 0.5, 2.68], [k * 0.36, 0.86, 2.58], [k * 0.3, 1.02, 2.32], [k * 0.18, 0.95, 2.18]], 0.07, 0.02), GOLD);
    part(h, BALL, skin, M(k * 0.6, -0.05, 0.6, 0, 0, 0, 0.36, 0.42, 0.56));               // joues
    for (let i = 0; i < 3; i++)                                                            // éventail des joues
      part(h, new THREE.ConeGeometry(0.1, 0.8, 5).translate(0, 0.4, 0), (x, y) => mix(GOLD, FLAME, y * 1.2), along(k * 0.8, -0.1 - i * 0.12, 0.45, k * 1, 0.3 - i * 0.35, -0.9));
    for (let i = 0; i < 5; i++) {                                                          // dents
      const z = 1.05 + i * 0.36;
      part(h, new THREE.ConeGeometry(0.05, 0.17, 5), 0xfffbef, M(k * (0.47 - i * 0.04), -0.27, z, Math.PI));
    }
    part(h, new THREE.ConeGeometry(0.07, 0.34, 6), 0xfffbef, M(k * 0.3, -0.36, 2.38, Math.PI));   // crocs
    part(h, new THREE.ConeGeometry(0.06, 0.28, 6), 0xfffbef, M(k * 0.28, -0.5, 2.15));
    // Bois de cerf dorés
    part(h, taper([[k * 0.35, 0.8, 0.4], [k * 0.55, 1.4, -0.2], [k * 0.66, 1.9, -1.0], [k * 0.6, 2.15, -1.9]], 0.14, 0.03, 8, 16), (x, y) => mix(GOLD, 0xfff3d0, (y - 1.4) * 1.2));
    part(h, taper([[k * 0.55, 1.42, -0.22], [k * 0.86, 1.95, -0.12], [k * 0.96, 2.22, 0.08]], 0.07, 0.02, 6, 8), (x, y) => mix(GOLD, 0xfff3d0, (y - 1.6) * 1.5));
    part(h, taper([[k * 0.64, 1.85, -0.95], [k * 0.98, 2.25, -0.9], [k * 1.1, 2.5, -0.7]], 0.06, 0.015, 6, 8), 0xfff0c8);
    // Sourcils enflammés
    part(h, taper([[k * 0.42, 0.78, 1.25], [k * 0.7, 0.98, 0.72], [k * 0.92, 1.05, 0.05], [k * 1.0, 1.0, -0.4]], 0.11, 0.02), (x, y, z) => mix(RED, FLAME, 0.6 - z * 0.6));
    // Longues moustaches
    part(h, taper([[k * 0.35, 0.25, 2.7], [k * 1.1, 0.15, 3.0], [k * 2.0, -0.2, 2.2], [k * 2.8, -0.8, 0.6], [k * 3.2, -1.5, -1.2]], 0.07, 0.012, 6, 24), (x) => mix(GOLD, 0xfff3d0, Math.abs(x) / 3));
    // Yeux dorés à pupille fendue (lumineux)
    part(glow, BALL, (x, y, z) => mix(0xfff1a0, 0xffb020, 1 - y * 0.8 + 0.4), M(k * 0.5, 0.58, 1.1, 0, 0, 0, 0.2, 0.17, 0.2));
    part(glow, BALL_LO, 0x120806, M(k * 0.665, 0.6, 1.16, 0, k * 0.5, 0, 0.04, 0.15, 0.06));
    part(glow, BALL_LO, 0xffffff, M(k * 0.64, 0.68, 1.22, 0, 0, 0, 0.03));
  }
  // Barbe sous le menton
  for (let i = 0; i < 5; i++) {
    const a = (i - 2) * 0.35;
    part(h, new THREE.ConeGeometry(0.12, 1.0, 5).translate(0, 0.5, 0), (x, y) => mix(RED, FLAME, y), along(Math.sin(a) * 0.3, -0.62, 1.2 - Math.abs(a) * 0.3, Math.sin(a) * 0.5, -1, -0.7));
  }
  // Crinière de flammes à l'arrière du crâne
  for (let i = 0; i < 13; i++) {
    const a = (i / 12 - 0.5) * Math.PI * 1.5;
    const len = 1.3 + Math.cos(a) * 0.9;
    part(h, new THREE.ConeGeometry(0.2, len, 6).translate(0, len / 2, 0), (x, y) => mix(RED, FLAME, y / len * 1.2),
      along(Math.sin(a) * 0.65, 0.35 + Math.cos(a) * 0.55, -0.45, Math.sin(a) * 0.55, Math.cos(a) * 0.45 + 0.15, -1));
  }
  return { head: merge(h), eyes: merge(glow) };
}

function dragonLegs() {
  const l = [];
  for (const k of [-1, 1]) {
    const hip = [k * 0.7, -0.35, 0];
    part(l, taper([hip, [k * 1.0, -0.8, 0.25], [k * 1.15, -1.05, 0.45]], 0.36, 0.24, 8, 8), (x, y) => mix(JADE, CREAM, -y - 0.6));      // bras
    part(l, taper([[k * 1.15, -1.05, 0.45], [k * 1.25, -1.45, 0.75], [k * 1.3, -1.6, 1.0]], 0.24, 0.17, 8, 8), (x, y) => mix(JADE, CREAM, -y - 0.9)); // avant-bras
    for (let i = 0; i < 3; i++)                                                                                              // touffe du coude
      part(l, new THREE.ConeGeometry(0.1, 0.7, 5).translate(0, 0.35, 0), (x, y) => mix(RED, FLAME, y * 1.4), along(k * 1.12, -1.0, 0.4, k * 0.3, 0.2 - i * 0.3, -1));
    for (let i = 0; i < 4; i++) {                                                                                            // griffes
      const a = (i - 1.5) * 0.45;
      part(l, taper([[k * 1.3, -1.6, 1.0], [k * 1.3 + Math.sin(a) * 0.3, -1.7, 1.0 + Math.cos(a) * 0.32], [k * 1.3 + Math.sin(a) * 0.42, -1.92, 1.0 + Math.cos(a) * 0.38]], 0.07, 0.012, 5, 6), (x, y) => mix(GOLD, 0xfff6dc, -y - 1.7));
    }
  }
  return merge(l);
}

function dragonTail() {
  const t = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5) * 2.2, len = 2.2 + Math.cos(a) * 1.4;
    part(t, new THREE.ConeGeometry(0.3, len, 6).translate(0, len / 2, 0), (x, y) => mix(RED, FLAME, y / len * 1.3),
      along(0, 0, 0, Math.sin(a) * 0.6, Math.cos(a) * 0.5, -1, 1, 1, 0.35));
  }
  return merge(t);
}

function spineGeometry() {
  const g = new THREE.ConeGeometry(0.3, 1, 4, 3).translate(0, 0.5, 0);
  g.scale(0.4, 1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - p.getY(i) * p.getY(i) * 0.7);   // pointe recourbée vers l'arrière
  g.computeVertexNormals();
  const out = [];
  part(out, g, (x, y) => mix(RED, FLAME, y * 1.1));
  return out[0];
}

export class Dragon {
  constructor(scene, n = 64, radial = 14) {
    this.n = n; this.radial = radial;
    this.group = new THREE.Group();
    scene.add(this.group);

    // Corps : un tube continu recalculé chaque image le long de la trajectoire.
    const W = radial + 1, verts = n * W;
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(verts * 3); this.nor = new Float32Array(verts * 3);
    const uv = new Float32Array(verts * 2), col = new Float32Array(verts * 3), idx = [];
    // Vert de jade jusqu'au milieu du corps, puis multicolore jusqu'au bout de la queue.
    const stops = [[0, TEAL], [0.25, JADE], [0.45, TURQ], [0.56, GOLD], [0.66, 0xf08a3c], [0.76, 0xe4402e], [0.87, 0xd0307e], [1, 0x7a4ad8]];
    const back = stops.map(([, c]) => new THREE.Color(c)), belly = new THREE.Color(CREAM), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1);
      let kk = 0; while (kk < stops.length - 2 && f > stops[kk + 1][0]) kk++;
      const tt = kk + (f - stops[kk][0]) / (stops[kk + 1][0] - stops[kk][0]);
      for (let j = 0; j < W; j++) {
        const a = (j / radial) * Math.PI * 2, v = i * W + j;
        uv[v * 2] = j / radial; uv[v * 2 + 1] = i / (n - 1) * 30;
        c.copy(back[kk]).lerp(back[kk + 1], tt - kk).lerp(belly, smooth(-0.25, -0.75, Math.sin(a)));
        col[v * 3] = c.r; col[v * 3 + 1] = c.g; col[v * 3 + 2] = c.b;
      }
    }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < radial; j++) {
      const a = i * W + j, b = a + W;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setIndex(idx);
    this.bodyGeo = geo;
    const skinMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: scaleTexture(), roughness: 0.4, metalness: 0.25, emissive: 0x06140f });
    this.body = new THREE.Mesh(geo, skinMat);
    this.body.frustumCulled = false;

    const partMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.2, emissive: 0x0a0604 });
    // Épines dorsales
    this.spineAt = [];
    for (let i = 3; i < n - 6; i += 2) this.spineAt.push(i);
    this.spines = new THREE.InstancedMesh(spineGeometry(), partMat, this.spineAt.length);
    // Deux paires de pattes griffues
    this.legAt = [Math.round(n * 0.13), Math.round(n * 0.48)];
    this.legs = new THREE.InstancedMesh(dragonLegs(), partMat, 2);
    this.tail = new THREE.Mesh(dragonTail(), partMat);
    for (const o of [this.spines, this.legs, this.tail]) o.frustumCulled = false;
    this.tail.matrixAutoUpdate = false;

    // Tête
    const hd = dragonHead();
    this.head = new THREE.Group();
    this.head.add(new THREE.Mesh(hd.head, partMat), new THREE.Mesh(hd.eyes, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })));
    this.head.scale.setScalar(1.3);

    // Perle sacrée que le dragon poursuit
    const halo = document.createElement('canvas'); halo.width = halo.height = 64;
    const hg = halo.getContext('2d'), grd = hg.createRadialGradient(32, 32, 2, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.3, 'rgba(160,230,255,0.6)'); grd.addColorStop(1, 'rgba(120,200,255,0)');
    hg.fillStyle = grd; hg.fillRect(0, 0, 64, 64);
    this.pearl = new THREE.Group();
    this.pearl.add(new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 14), new THREE.MeshBasicMaterial({ color: 0xf4fbff, toneMapped: false })));
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(halo), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
    sprite.scale.setScalar(3.4);
    this.pearl.add(sprite);

    this.group.add(this.body, this.spines, this.legs, this.tail, this.head, this.pearl);

    this.active = false;
    this.t = 0;
    this.group.visible = false;
    this.C = Array.from({ length: n }, () => new THREE.Vector3());
    this.R = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1);
      this.R[i] = 1.75 * (0.55 + 0.42 * smooth(0, 0.14, f)) * (1 - 0.88 * Math.pow(f, 1.35));
    }
    this._m = new THREE.Matrix4(); this._r = new THREE.Matrix4(); this._s = new THREE.Vector3();
    this._a = new THREE.Vector3(); this._b = new THREE.Vector3();
    this._T = new THREE.Vector3(); this._S = new THREE.Vector3(); this._U = new THREE.Vector3(); this._o = new THREE.Vector3();
    this.frames = Array.from({ length: n }, () => ({ T: new THREE.Vector3(), S: new THREE.Vector3(), U: new THREE.Vector3() }));
  }

  // Lance un passage devant la caméra. Renvoie true si un passage a commencé.
  launch(cam, fwd) {
    if (this.active) return false;
    const right = new THREE.Vector3().crossVectors(fwd, UP).normalize();
    const side = Math.random() < 0.5 ? -1 : 1;
    this.origin = cam.clone().addScaledVector(fwd, rand(38, 55)).addScaledVector(right, -side * 95);
    this.origin.y = cam.y + rand(7, 14);
    this.dir = right.multiplyScalar(side);
    this.fwd = fwd.clone();
    this.speed = 24;
    this.t = 0;
    this.active = true;
    this.group.visible = true;
    return true;
  }

  // Position de la tête au temps t : traversée + ondulations.
  path(t, out) {
    out.copy(this.origin).addScaledVector(this.dir, t * this.speed);
    out.y += Math.sin(t * 1.7) * 4 + Math.sin(t * 0.6) * 3;
    return out.addScaledVector(this.fwd, Math.sin(t * 0.9) * 8);
  }

  _basis(fr, x, y, z, s) {
    this._m.makeBasis(fr.S, fr.U, fr.T).scale(this._s.setScalar(s));
    return this._m.setPosition(x, y, z);
  }

  update(dt, time) {
    if (!this.active) return;
    this.t += dt;
    if (this.t * this.speed > 250) { this.active = false; this.group.visible = false; return; }
    const n = this.n, lag = 0.042, W = this.radial + 1, C = this.C;
    for (let i = 0; i < n; i++) this.path(this.t - i * lag, C[i]);
    // Repères le long du corps : T vers la tête, S sur le côté, U vers le dos.
    for (let i = 0; i < n; i++) {
      const fr = this.frames[i];
      fr.T.subVectors(C[Math.max(0, i - 1)], C[Math.min(n - 1, i + 1)]).normalize();
      fr.S.crossVectors(fr.T, UP).normalize();
      fr.U.crossVectors(fr.S, fr.T);
      const r = this.R[i] * (1 + 0.04 * Math.sin(time * 4 - i * 0.5));   // respiration
      for (let j = 0; j < W; j++) {
        const a = (j / this.radial) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        this._o.copy(fr.S).multiplyScalar(ca).addScaledVector(fr.U, sa * 0.9);
        const v = (i * W + j) * 3;
        this.pos[v] = C[i].x + this._o.x * r; this.pos[v + 1] = C[i].y + this._o.y * r; this.pos[v + 2] = C[i].z + this._o.z * r;
        this._o.normalize();
        this.nor[v] = this._o.x; this.nor[v + 1] = this._o.y; this.nor[v + 2] = this._o.z;
      }
    }
    this.bodyGeo.attributes.position.needsUpdate = true;
    this.bodyGeo.attributes.normal.needsUpdate = true;

    this.spineAt.forEach((i, k) => {
      const fr = this.frames[i], r = this.R[i];
      const h = r * 1.15 * (1 + 0.15 * Math.sin(time * 5 - i * 0.4));
      this._m.makeBasis(fr.S, fr.U, fr.T).scale(this._s.set(r, h, r));
      this._m.setPosition(C[i].x + fr.U.x * r * 0.8, C[i].y + fr.U.y * r * 0.8, C[i].z + fr.U.z * r * 0.8);
      this.spines.setMatrixAt(k, this._m);
    });
    this.spines.instanceMatrix.needsUpdate = true;

    this.legAt.forEach((i, k) => {
      const fr = this.frames[i];
      this._basis(fr, C[i].x, C[i].y, C[i].z, this.R[i] * 1.15);
      this._m.multiply(this._r.makeRotationX(Math.sin(time * 3 + k * 1.6) * 0.45));   // les pattes « nagent »
      this.legs.setMatrixAt(k, this._m);
    });
    this.legs.instanceMatrix.needsUpdate = true;

    const last = this.frames[n - 1];
    this._basis(last, C[n - 1].x, C[n - 1].y, C[n - 1].z, 1.3);
    this._m.multiply(this._r.makeRotationY(Math.sin(time * 3.2) * 0.3));
    this.tail.matrix.copy(this._m);

    this.path(this.t, this._a);
    this.path(this.t + 0.05, this._b);
    this.head.position.copy(this._a);
    this.head.lookAt(this._b);

    // La perle file devant la gueule en tournoyant.
    const f0 = this.frames[0];
    this.pearl.position.copy(this._a).addScaledVector(f0.T, 5.5 + Math.sin(time * 2) * 0.8)
      .addScaledVector(f0.U, -0.6 + Math.sin(time * 3.1) * 0.5).addScaledVector(f0.S, Math.cos(time * 2.4) * 0.8);
  }

  hide() { this.active = false; this.group.visible = false; }
}

// Outils de sculpture partagés (objets à ramasser, gardiens des dimensions).
export { paint, mix, M, along, part, merge, taper, flat, mirrorX, bend, BALL, BALL_LO };
