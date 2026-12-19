// Obstacles de la passerelle (hors lanternes de pierre, cordes sacrées et trous, dans world.js).
//
// Obstacles communs à toutes les dimensions :
//   • barrière de bambou (à sauter)        • porte shōji suspendue (à passer en glissant)
//   • lions-gardiens komainu (voies bloquées) • tonneaux de saké qui roulent vers Kõra
// Un obstacle propre à chaque dimension :
//   • nuages : éclairs qui frappent une voie marquée à l'avance
//   • océan : bancs de poissons qui traversent (bas : sauter, haut : glisser)
//   • automne : tas de feuilles, dont certains cachent un trou (signalé par un tourbillon)
//   • marché nocturne : étals qui débordent sur la piste, lanternes volantes à hauteur de tête
//   • neige : plaques de glace (impossible de changer de voie dessus)
//   • bambouseraie : bambous qui s'abattent en travers de la piste
//
// Les obstacles fixes sont ajoutés au regroupement du segment (Batch) ; les obstacles animés
// (« acteurs ») ont leur propre petit maillage et sont mis à jour à chaque image.
import * as THREE from 'three';
import { Batch, T, G, COL, rand } from './scenery.js';
import { MAT } from './materials.js';
import { koiModel } from './fauna.js';

const mul = (P, M) => P.clone().multiply(M);
const at = (P, x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(P);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const LANE_X = [-1.7, 0, 1.7];

// ---------- Obstacles fixes ----------

// Barrière de bambou (yotsume-gaki) : piquets et deux perches liées par des cordelettes noires.
export function bambooFence(b, P, lanes, W) {
  const spans = lanes.length === 3 ? [[-(W / 2 - 0.15), W / 2 - 0.15]] : lanes.map((l) => [LANE_X[l] - 0.82, LANE_X[l] + 0.82]);
  const green = [0x9aa84a, 0x8a9a40, 0xb0b060];
  for (const [x0, x1] of spans) {
    const L = x1 - x0, mx = (x0 + x1) / 2;
    for (const y of [0.34, 0.68]) b.add('decor', G.cylLow, mul(P, T(mx, y, 0, 0, 0.09, L, 0.09, 0, Math.PI / 2)), 0xc8b46a);
    const n = Math.max(2, Math.round(L / 0.55));
    for (let i = 0; i <= n; i++) {
      const x = x0 + (L * i) / n, h = 0.82 + (i % 2) * 0.08;
      b.add('decor', G.cylLow, mul(P, T(x, h / 2, 0.04, 0, 0.08, h, 0.08)), pick(green));
      for (const y of [0.34, 0.68]) b.add('decor', G.box, mul(P, T(x, y, 0.08, 0, 0.1, 0.07, 0.05, 0, 0.6)), COL.ink);
    }
    for (const x of [x0, x1]) b.add('wood', G.box, mul(P, T(x, 0.5, 0, 0, 0.14, 1.0, 0.14)), COL.woodDark);
  }
}

// Porte shōji suspendue : une poutre au-dessus de la piste, des panneaux de papier sur une ou deux voies.
// On passe dessous en glissant (le bas du panneau est à 1,05 m).
export function shojiDoor(b, P, lanes, W, th) {
  for (const k of [-1, 1]) b.add('wood', G.box, mul(P, T(k * (W / 2 + 0.05), 1.55, 0, 0, 0.18, 3.1, 0.18)), th.post);
  b.add('wood', G.box, mul(P, T(0, 3.08, 0, 0, W + 0.4, 0.2, 0.22)), th.rail);
  b.add('wood', G.box, mul(P, T(0, 2.98, 0.12, 0, W + 0.1, 0.06, 0.06)), COL.ink);   // rail du panneau
  for (const l of lanes) {
    const x = LANE_X[l], y0 = 1.05, y1 = 2.95, h = y1 - y0, w = 1.6;
    b.add('emissive', G.box, mul(P, T(x, (y0 + y1) / 2, 0, 0, w - 0.08, h - 0.08, 0.03)), 0xf6e8cc);   // papier washi
    for (const [dx, dy, sx, sy] of [[0, h / 2, w, 0.08], [0, -h / 2, w, 0.1], [-w / 2, 0, 0.08, h], [w / 2, 0, 0.08, h]]) {
      b.add('wood', G.box, mul(P, T(x + dx, (y0 + y1) / 2 + dy, 0, 0, sx, sy, 0.1)), 0x5a3a26);
    }
    // Treillis kumiko
    for (const f of [-1 / 3, 0, 1 / 3]) b.add('wood', G.box, mul(P, T(x + f * w, (y0 + y1) / 2, 0, 0, 0.03, h, 0.05)), 0x6a4a30);
    for (let i = 1; i < 5; i++) b.add('wood', G.box, mul(P, T(x, y0 + (h * i) / 5, 0, 0, w, 0.03, 0.05)), 0x6a4a30);
    b.add('wood', G.box, mul(P, T(x, y0 + h * 0.5, 0.07, 0, 0.12, 0.05, 0.04)), COL.gold);   // poignée
    b.glow(at(P, x, (y0 + y1) / 2, 0.1), 2.2, 0xffd9a0);
  }
}

// Lion-gardien (komainu) en pierre, assis sur son socle. face : orientation (radians).
export function komainu(b, P, face, th) {
  const M = mul(P, T(0, 0, 0, face));
  const s = th.stone, d = th.stoneDark;
  b.add('stone', G.box, mul(M, T(0, 0.17, 0, 0, 1.0, 0.34, 0.9)), d);           // socle
  b.add('stone', G.box, mul(M, T(0, 0.38, 0, 0, 0.86, 0.08, 0.78)), s);
  b.add('stone', G.blob, mul(M, T(0, 0.74, -0.08, 0, 0.36, 0.34, 0.42)), s);    // corps assis
  b.add('stone', G.blob, mul(M, T(0, 0.95, 0.1, 0, 0.34, 0.36, 0.3)), s);       // poitrail
  for (const k of [-1, 1]) {
    b.add('stone', G.box, mul(M, T(k * 0.18, 0.62, 0.26, 0, 0.13, 0.48, 0.14)), s);   // pattes avant
    b.add('stone', G.ball, mul(M, T(k * 0.18, 0.44, 0.33, 0, 0.18, 0.1, 0.2)), d);
    b.add('stone', G.blob, mul(M, T(k * 0.27, 0.56, -0.22, 0, 0.16, 0.2, 0.26)), s);  // cuisses
  }
  b.add('stone', G.ball, mul(M, T(0, 1.3, 0.18, 0, 0.46, 0.42, 0.42)), s);      // tête
  for (let i = 0; i < 7; i++) {                                                 // crinière bouclée
    const a = (i / 6 - 0.5) * 2.6;
    b.add('stone', G.blob, mul(M, T(Math.sin(a) * 0.27, 1.32 + Math.cos(a) * 0.2, 0.02, 0, 0.13, 0.13, 0.13)), d);
  }
  b.add('stone', G.box, mul(M, T(0, 1.2, 0.39, 0, 0.26, 0.12, 0.08)), d);        // museau
  for (const k of [-1, 1]) {
    b.add('stone', G.ball, mul(M, T(k * 0.1, 1.36, 0.38, 0, 0.09, 0.07, 0.05)), d);   // yeux ronds
    b.add('stone', G.cone4, mul(M, T(k * 0.17, 1.52, 0.12, 0, 0.1, 0.14, 0.08)), d);  // oreilles
  }
  b.add('stone', G.blob, mul(M, T(0, 1.02, -0.4, 0, 0.16, 0.3, 0.14)), d);       // queue en flamme
  b.add('moss', G.blob, mul(M, T(0.2, 0.36, 0.3, 0, 0.18, 0.05, 0.14)), th.moss || COL.moss);
}

// Étal du marché qui déborde sur une voie du bord : caisses, paniers, sacs et une petite lanterne.
export function overflowStall(b, P, lane, W, th, stall) {
  const side = lane === 0 ? -1 : 1, x = LANE_X[lane];
  stall(b, mul(P, T(side * (W / 2 + 1.5), 0, 0, -side * Math.PI / 2)), th);
  b.add('wood', G.box, mul(P, T(x, 0.35, 0.1, 0.2, 0.9, 0.7, 0.7)), 0x7a4a2a);
  b.add('wood', G.box, mul(P, T(x - side * 0.2, 0.95, 0, -0.15, 0.7, 0.5, 0.6)), 0x8a5a32);
  b.add('decor', G.cyl, mul(P, T(x + side * 0.55, 0.3, 0.45, 0, 0.6, 0.6, 0.6)), 0xc89a50);       // panier
  b.add('decor', G.blob, mul(P, T(x + side * 0.55, 0.62, 0.45, 0, 0.26, 0.12, 0.26)), 0xff7a30);   // fruits
  b.add('decor', G.blob, mul(P, T(x - side * 0.5, 0.3, 0.5, 0.6, 0.38, 0.3, 0.3)), 0xd8c8a0);      // sac de riz
  b.add('emissive', G.ball, mul(P, T(x, 1.45, 0, 0, 0.3, 0.4, 0.3)), th.chochin);
  b.glow(at(P, x, 1.45, 0), 2.6, th.chochinGlow);
  b.add('pool', G.plane, mul(P, T(x, 0.03, 0.4, 0, 2.4, 2.4, 1, -Math.PI / 2)), th.chochinPool);
}

// Lanternes volantes du marché : une rangée qui flotte à hauteur de tête. On glisse dessous.
export function flyingLanterns(b, P, W, th) {
  for (let i = 0; i < 4; i++) {
    const x = -W / 2 + 0.75 + (i * (W - 1.5)) / 3, y = 1.55 + (i % 2) * 0.16;
    b.add('emissive', G.ball, mul(P, T(x, y, 0, 0, 0.6, 0.72, 0.6)), i % 2 ? 0xffc070 : th.chochin);
    b.add('wood', G.cylLow, mul(P, T(x, y + 0.39, 0, 0, 0.32, 0.07, 0.32)), COL.ink);
    b.add('wood', G.cylLow, mul(P, T(x, y - 0.39, 0, 0, 0.32, 0.07, 0.32)), COL.ink);
    b.add('decor', G.box, mul(P, T(x, y - 0.62, 0, 0, 0.04, 0.4, 0.04)), 0xd8302a);   // gland
    b.glow(at(P, x, y, 0), 3.6, th.chochinGlow);
  }
  b.light(at(P, 0, 1.6, 0));
}

// Plaque de glace sur toute la largeur, de s à s + len (dans le repère local : z de 0 à −len).
export function icePatch(b, P, len, W) {
  b.add('decor', G.plane, mul(P, T(0, 0.03, -len / 2, 0, W - 0.25, len, 1, -Math.PI / 2)), 0xcfe6ff);
  b.add('pool', G.plane, mul(P, T(0, 0.05, -len / 2, 0, W - 0.4, len * 0.92, 1, -Math.PI / 2)), 0x4aa8e8);
  for (let i = 0; i < 9; i++) {   // fissures
    b.add('decor', G.box, mul(P, T(rand(-2, 2), 0.045, -rand(0.5, len - 0.5), rand(0, 3), rand(0.6, 1.6), 0.01, 0.035)), 0x8ab8e0);
  }
  for (let i = 0; i < 7; i++) {   // reflets
    const x = rand(-2.2, 2.2), z = -rand(0.5, len - 0.5);
    b.add('emissive', G.box, mul(P, T(x, 0.05, z, rand(0, 3), 0.5, 0.01, 0.05)), 0xffffff);
    b.glow(at(P, x, 0.1, z), 0.9, 0xd8f0ff);
  }
  for (const k of [-1, 1]) b.add('decor', G.blob, mul(P, T(k * (W / 2 - 0.25), 0.04, -len / 2, 0, 0.22, 0.1, len / 2)), 0xf4f8ff);
}

const LEAVES = [0xd8642a, 0xe8963a, 0xb8442a, 0xf0b850, 0xc85a30];
// Tas de feuilles mortes sur une voie (inoffensif, ou couvrant un trou).
export function leafPile(b, P, x) {
  for (let i = 0; i < 9; i++) {
    const a = rand(0, 6.28), r = rand(0, 0.55);
    b.add('foliage', G.leaf, mul(P, T(x + Math.cos(a) * r, 0.08 + rand(0, 0.18), Math.sin(a) * r * 1.2, rand(0, 3), rand(0.35, 0.55), rand(0.12, 0.22), rand(0.35, 0.55))), pick(LEAVES));
  }
  for (let i = 0; i < 8; i++) {
    const a = rand(0, 6.28), r = rand(0.6, 1.1);
    b.add('decor', G.box, mul(P, T(x + Math.cos(a) * r * 0.8, 0.03, Math.sin(a) * r, rand(0, 3), 0.18, 0.01, 0.12)), pick(LEAVES));
  }
}

// ---------- Acteurs (obstacles animés) ----------
// Chaque acteur a : update(dt, time, ahead, events) où ahead est la distance (m) qui le sépare de Kõra
// le long du parcours. Il peut déplacer son obstacle (o.s) et signaler des événements (sons, éclats).

function buildGroup(fn) {
  const b = new Batch(), g = new THREE.Group();
  fn(b);
  b.build(g).forEach((m) => { m.userData.own = true; });
  return g;
}

// Tonneau de saké (komodaru) : enveloppe de paille, cordes, étiquette rouge. Il roule vers Kõra.
export class Barrel {
  constructor(parent, o) {
    this.o = o; this.s0 = o.s; this.rolled = 0; this.on = false;
    this.root = new THREE.Group();
    this.spin = buildGroup((b) => {
      const R = 0.56, L = 1.1;
      b.add('decor', G.cyl, T(0, 0, 0, 0, R * 2, L, R * 2, 0, Math.PI / 2), 0xe6d8b0);
      for (const x of [-0.42, 0, 0.42]) b.add('decor', G.cylLow, T(x, 0, 0, 0, R * 2.04, 0.05, R * 2.04, 0, Math.PI / 2), 0x3a2a1e);
      for (const k of [-1, 1]) b.add('wood', G.cyl, T(k * (L / 2 + 0.01), 0, 0, 0, R * 1.7, 0.03, R * 1.7, 0, Math.PI / 2), 0x8a6238);
      for (const z of [1, -1]) {   // étiquettes, devant et derrière
        b.add('emissive', G.box, T(0, 0, z * (R + 0.01), 0, 0.5, 0.5, 0.02), 0xc8302a);
        b.add('decor', G.box, T(0, 0, z * (R + 0.025), 0, 0.14, 0.34, 0.01), 0x1a1210);
      }
    });
    this.spin.position.y = 0.56;
    this.root.add(this.spin);
    this.root.position.set(LANE_X[o.lanes[0]], 0, -o.s);
    parent.add(this.root);
  }
  update(dt, time, ahead, events, seg) {
    const o = this.o;
    if (o.off) return;
    if (!this.on && ahead < 55) { this.on = true; events.push({ kind: 'barrel', at: seg.worldOf(this.root.position.x, 0.5, o.s) }); }
    if (!this.on) return;
    const v = 6.5 * dt;
    o.s -= v; this.rolled += v;
    this.root.position.z = -o.s;
    this.spin.rotation.x = this.rolled / 0.56;
    this.spin.position.y = 0.56 + Math.abs(Math.sin(this.rolled * 2.1)) * 0.04;   // petits cahots
    if (o.s < 1) { o.off = true; this.root.visible = false; }
  }
}

// Éclair des nuages : la voie visée s'illumine d'un cercle doré, puis la foudre tombe.
const markTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), grd = g.createRadialGradient(32, 32, 4, 32, 32, 31);
  grd.addColorStop(0, 'rgba(255,255,255,0.15)'); grd.addColorStop(0.6, 'rgba(255,255,255,0.35)');
  grd.addColorStop(0.8, 'rgba(255,255,255,1)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
// Cercle violet électrique (bien visible sur le plancher blanc des nuages comme sur les planchers sombres)
const markMat = new THREE.MeshBasicMaterial({ map: markTex, color: 0x5a3cff, transparent: true, depthWrite: false, fog: false });
const boltMat = new THREE.MeshBasicMaterial({ color: 0xf4f6ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
export class Lightning {
  constructor(parent, o) {
    this.o = o; this.t = -1; this.marks = []; this.bolts = [];
    for (const l of o.lanes) {
      const m = new THREE.Mesh(G.plane, markMat);
      m.rotation.x = -Math.PI / 2; m.scale.setScalar(2.1);
      m.position.set(LANE_X[l], 0.06, -o.s); m.visible = false;
      parent.add(m); this.marks.push(m);
      // Éclair : ligne brisée de fins prismes lumineux, du ciel jusqu'à la voie.
      const bolt = new THREE.Group();
      let x = 0, y = 14;
      while (y > 0) {
        const nx = x + rand(-0.6, 0.6), ny = Math.max(0, y - rand(1.2, 2.2));
        const seg = new THREE.Mesh(G.box, boltMat), dx = nx - x, dy = ny - y, len = Math.hypot(dx, dy);
        seg.position.set((x + nx) / 2, (y + ny) / 2, 0);
        seg.scale.set(0.16, len, 0.16);
        seg.rotation.z = Math.atan2(-dx, dy) + Math.PI;
        bolt.add(seg); x = nx; y = ny;
      }
      bolt.position.set(LANE_X[l], 0, -o.s); bolt.visible = false;
      parent.add(bolt); this.bolts.push(bolt);
    }
  }
  update(dt, time, ahead, events, seg) {
    const show = ahead < 70 && ahead > -6;
    this.marks.forEach((m) => {
      m.visible = show;
      if (show) m.material.opacity = this.t >= 0 ? 1 : 0.6 + 0.4 * Math.sin(time * 14);
    });
    if (this.t < 0 && ahead < 15) {
      this.t = 0;
      const x = this.bolts[0].position.x;
      events.push({ kind: 'strike', at: seg.worldOf(x, 0.3, this.o.s) });
    }
    if (this.t >= 0) {
      this.t += dt;
      const on = this.t < 0.45 && Math.sin(this.t * 60) > -0.4;
      this.bolts.forEach((b) => { b.visible = on; b.scale.x = 1 + Math.sin(this.t * 90) * 0.3; });
    }
  }
}

// Bambou qui s'abat en travers de la piste quand Kõra approche : il faut sauter par-dessus.
export class FallingBamboo {
  constructor(parent, o, W) {
    this.o = o; this.t = -1; this.side = Math.random() < 0.5 ? -1 : 1;
    this.pivot = new THREE.Group();
    this.pivot.position.set(this.side * (W / 2 + 0.55), 0.16, -o.s);
    const H = W + 2.6;
    this.pivot.add(buildGroup((b) => {
      b.add('decor', G.cyl, T(0, H / 2, 0, 0, 0.3, H, 0.3), 0x7a9a44);
      for (let y = 0.9; y < H - 0.3; y += 1.15) b.add('decor', G.cyl, T(0, y, 0, 0, 0.34, 0.07, 0.34), 0x4e6a2c);
      for (let i = 0; i < 3; i++) b.add('foliage', G.blob, T(rand(-0.4, 0.4), H - i * 0.5, rand(-0.3, 0.3), rand(0, 3), 0.7, 0.2, 0.35), i % 2 ? 0x4f7a34 : 0x6a8f3c);
    }));
    this.pivot.rotation.z = this.side * 0.06;
    parent.add(this.pivot);
  }
  update(dt, time, ahead, events, seg) {
    if (this.t < 0 && ahead < 34) { this.t = 0; events.push({ kind: 'creak', at: seg.worldOf(this.pivot.position.x, 3, this.o.s) }); }
    if (this.t < 0) { this.pivot.rotation.z = this.side * (0.06 + Math.sin(time * 1.3) * 0.015); return; }
    const before = this.t;
    this.t += dt;
    const k = Math.min(1, (this.t / 0.75) ** 2);
    const bounce = this.t > 0.75 ? Math.exp(-(this.t - 0.75) * 9) * Math.sin((this.t - 0.75) * 30) * 0.05 : 0;
    this.pivot.rotation.z = this.side * (0.06 + (Math.PI / 2 - 0.06) * k - Math.abs(bounce));
    if (before < 0.75 && this.t >= 0.75) events.push({ kind: 'thud', at: seg.worldOf(0, 0.2, this.o.s) });
  }
}

// Banc de poissons (koï et poissons-lanternes) qui traverse la piste : bas → sauter, haut → glisser.
// Banc de carpes koï sculptées (même modèle que les koï du décor) : corps + queue qui balaie l'eau.
const FISH_TINT = [0xffffff, 0xffffff, 0xffe2a8, 0xfff0e0, 0xffc870];
export class FishSchool {
  constructor(parent, o, W) {
    this.o = o; this.W = W;
    const n = 16, koi = koiModel();
    this.body = new THREE.InstancedMesh(koi.body, koi.mat, n);
    this.tail = new THREE.InstancedMesh(koi.tail, koi.mat, n);
    this.group = new THREE.Group();
    for (const m of [this.body, this.tail]) { m.frustumCulled = false; this.group.add(m); }
    this.fish = Array.from({ length: n }, () => ({
      x: rand(-W / 2 - 2.5, W / 2 + 2.5), y: rand(-0.16, 0.16), z: rand(-0.45, 0.45), v: rand(3.2, 4.2), ph: rand(0, 6), s: rand(0.75, 1.0),
    }));
    const c = new THREE.Color();
    this.fish.forEach((f, i) => { c.set(FISH_TINT[i % FISH_TINT.length]); this.body.setColorAt(i, c); this.tail.setColorAt(i, c); });
    this.dir = Math.random() < 0.5 ? -1 : 1;
    this.group.position.set(0, o.band, -o.s);
    parent.add(this.group);
    this._m = new THREE.Matrix4(); this._w = new THREE.Matrix4(); this._t = new THREE.Matrix4().makeTranslation(0, 0, -0.55);
    this._r = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(); this._e = new THREE.Euler();
  }
  update(dt, time, ahead) {
    if (ahead > 90 || ahead < -8) { this.group.visible = false; return; }
    this.group.visible = true;
    const span = this.W + 5;
    this.fish.forEach((f, i) => {
      f.x += this.dir * f.v * dt;
      if (f.x * this.dir > span / 2) f.x -= this.dir * span;
      // Le modèle regarde vers +z : un quart de tour pour nager le long de x.
      const wig = Math.sin(time * 7 + f.ph) * 0.14;
      this._q.setFromEuler(this._e.set(0, this.dir * Math.PI / 2 + wig, 0));
      this._p.set(f.x, f.y + Math.sin(time * 2 + f.ph) * 0.08, f.z);
      this.body.setMatrixAt(i, this._m.compose(this._p, this._q, this._s.setScalar(f.s)));
      this._r.makeRotationY(Math.sin(time * 9 + f.ph) * 0.6);
      this.tail.setMatrixAt(i, this._w.multiplyMatrices(this._m, this._t).multiply(this._r));
    });
    this.body.instanceMatrix.needsUpdate = this.tail.instanceMatrix.needsUpdate = true;
  }
}

// Tourbillon de feuilles au-dessus d'un tas qui cache un trou : le signal à repérer.
export class LeafSwirl {
  constructor(parent, o) {
    this.o = o;
    this.g = buildGroup((b) => {
      for (let i = 0; i < 18; i++) {
        const a = i * 2.4, r = 0.35 + (i / 18) * 0.6, y = 0.2 + i * 0.12;
        b.add('emissive', G.box, T(Math.cos(a) * r, y, Math.sin(a) * r, -a, 0.3, 0.03, 0.19, 0.5, 0.3), pick([0xff9a3a, 0xffc04a, 0xff6a2a]));
      }
    });
    this.g.position.set(LANE_X[o.lanes[0]], 0, -o.s);
    parent.add(this.g);
  }
  update(dt, time) {
    this.g.rotation.y = time * 3.2;
    this.g.position.y = Math.sin(time * 2.4) * 0.08;
  }
}

// ---------- Pont suspendu ----------
// Trois passerelles de cordes, une par voie, sans plancher dessous. Celles des côtés se balancent
// vers l'intérieur puis vers l'extérieur : elles ne touchent celle du milieu que par moments, et c'est
// là qu'on peut changer de voie sans tomber. Une des trois a perdu quelques planches (on saute ou on change de voie).
// sp : { s0, s1, amp (balancement actuel, mis à jour ici), A, w, ph, broken: { lane, a, b } }
export class SwingBridge {
  constructor(parent, sp) {
    this.o = sp;
    const L = sp.s1 - sp.s0;
    const sag = (s) => Math.sin(Math.PI * (s - sp.s0) / L);
    this.moving = [];
    for (const lane of [0, 1, 2]) {
      const x = LANE_X[lane];
      const g = buildGroup((b) => {
        for (let s = sp.s0 + 0.25; s < sp.s1; s += 0.5) {
          if (sp.broken.lane === lane && s > sp.broken.a && s < sp.broken.b) continue;
          b.add('wood', G.box, T(x + rand(-0.03, 0.03), -0.05 - 0.28 * sag(s), -s, rand(-0.05, 0.05), 1.18, 0.07, 0.36), pick([0x8a6038, 0x7a5232, 0x9a6c40]));
        }
        // Planches cassées qui pendent au bord du trou
        if (sp.broken.lane === lane) {
          for (const [s, k] of [[sp.broken.a, 1], [sp.broken.b, -1]]) {
            b.add('wood', G.box, T(x + 0.2, -0.32 - 0.28 * sag(s), -(s + k * 0.12), 0.2, 0.5, 0.06, 0.32, k * 0.9, 0.3), 0x6a4428);
          }
        }
        // Mains courantes en corde (qui s'affaissent au milieu) et suspentes
        for (const k of [-1, 1]) {
          const rx = x + k * 0.62, ry = (s) => 0.85 - 0.5 * sag(s);
          for (let s = sp.s0; s < sp.s1 - 0.01; s += 1) {
            const y0 = ry(s), y1 = ry(s + 1);
            b.add('wood', G.box, T(rx, (y0 + y1) / 2, -(s + 0.5), 0, 0.05, 0.05, 1.03, Math.atan2(y1 - y0, 1)), COL.rope);
          }
          for (let s = sp.s0 + 1.5; s < sp.s1 - 1; s += 1.5) {
            const top = ry(s), bot = -0.05 - 0.28 * sag(s);
            b.add('wood', G.box, T(rx, (top + bot) / 2, -s, 0, 0.03, top - bot, 0.03), COL.rope);
          }
          // Poteaux d'ancrage aux deux bouts, coiffés d'or
          for (const s of [sp.s0, sp.s1]) {
            b.add('wood', G.box, T(rx, 0.45, -s, 0, 0.16, 1.1, 0.16), COL.lacquer);
            b.add('metal', G.ball, T(rx, 1.04, -s, 0, 0.18, 0.18, 0.18), COL.gold);
          }
        }
      });
      g.traverse((m) => { if (m.isMesh) m.frustumCulled = false; });
      parent.add(g);
      // Les passerelles des côtés se déforment : chaque sommet se décale selon sa place le long du pont.
      if (lane !== 1) {
        const meshes = [];
        g.traverse((m) => {
          if (!m.isMesh) return;
          const pos = m.geometry.attributes.position, n = pos.count;
          const x0 = new Float32Array(n), w = new Float32Array(n);
          for (let i = 0; i < n; i++) { x0[i] = pos.getX(i); w[i] = Math.max(0, sag(-pos.getZ(i))); }
          meshes.push({ pos, x0, w });
        });
        this.moving.push({ dir: lane === 0 ? 1 : -1, meshes });
      }
    }
  }
  update(dt, time) {
    const sp = this.o;
    sp.amp = sp.A * Math.sin(time * sp.w + sp.ph);
    for (const { dir, meshes } of this.moving) {
      const a = sp.amp * dir;
      for (const { pos, x0, w } of meshes) {
        for (let i = 0; i < pos.count; i++) pos.setX(i, x0[i] + a * w[i]);
        pos.needsUpdate = true;
      }
    }
  }
}
