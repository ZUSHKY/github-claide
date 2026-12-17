// Le monde : une passerelle de bois suspendue au-dessus d'une mer de nuages,
// générée à l'infini, segment par segment, avec un virage au bout de chaque segment.
import * as THREE from 'three';
import { C } from './palette.js';

export const W = 5.4;                 // largeur de la passerelle
export const LANES = [-1.7, 0, 1.7];  // trois voies
export const DIRS = [
  new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0),
  new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0),
];
export const rightOf = (d) => DIRS[(d + 1) % 4];
export const yawOf = (d) => -d * Math.PI / 2;

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// ---------- Matériaux et géométries partagés ----------
function plankTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#a0714a'; g.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 600; i++) {
    g.fillStyle = `rgba(${Math.random() < 0.5 ? '60,35,20' : '200,160,110'},${Math.random() * 0.12})`;
    g.fillRect(Math.random() * 128, Math.random() * 256, 20 + Math.random() * 40, 1.5);
  }
  g.fillStyle = 'rgba(40,24,14,0.75)';
  for (let y = 0; y < 256; y += 64) g.fillRect(0, y, 128, 4);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const M = {
  plank: new THREE.MeshLambertMaterial({ map: plankTexture() }),
  woodDark: new THREE.MeshLambertMaterial({ color: C.woodDark }),
  red: new THREE.MeshLambertMaterial({ color: C.vermilion }),
  ink: new THREE.MeshLambertMaterial({ color: C.ink }),
  stone: new THREE.MeshLambertMaterial({ color: C.stone, flatShading: true }),
  glow: new THREE.MeshBasicMaterial({ color: 0xf2c46b }),
  rope: new THREE.MeshLambertMaterial({ color: 0xd8c49a }),
  paper: new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }),
  gold: new THREE.MeshLambertMaterial({ color: C.gold, emissive: 0x6b4a10 }),
  cloud: new THREE.MeshLambertMaterial({ color: C.cloud, flatShading: true }),
};

const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  post: new THREE.BoxGeometry(0.16, 0.8, 0.16),
  pillar: new THREE.CylinderGeometry(0.22, 0.26, 1, 10),
  lanternBase: new THREE.BoxGeometry(0.8, 0.22, 0.8),
  lanternShaft: new THREE.CylinderGeometry(0.13, 0.17, 0.65, 8),
  lanternBox: new THREE.BoxGeometry(0.55, 0.45, 0.55),
  lanternRoof: new THREE.ConeGeometry(0.62, 0.38, 4),
  lanternTip: new THREE.SphereGeometry(0.09, 8, 6),
  spool: new THREE.TorusGeometry(0.26, 0.1, 8, 18),
  spoolCore: new THREE.CylinderGeometry(0.17, 0.17, 0.22, 12),
  shide: new THREE.PlaneGeometry(0.14, 0.5),
  puff: new THREE.IcosahedronGeometry(1, 1),
  rope: new THREE.TubeGeometry(
    new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-W / 2 - 0.1, 1.55, 0), new THREE.Vector3(0, 1.15, 0), new THREE.Vector3(W / 2 + 0.1, 1.55, 0)
    ), 16, 0.09, 6, false
  ),
};

function box(mat, sx, sy, sz, x, y, z) {
  const m = new THREE.Mesh(G.box, mat);
  m.scale.set(sx, sy, sz); m.position.set(x, y, z);
  return m;
}

// ---------- Éléments de décor et obstacles (en coordonnées locales du segment : avant = −z) ----------
function makeTorii() {
  const g = new THREE.Group();
  const x = W / 2 + 0.45;
  for (const k of [-1, 1]) {
    const p = new THREE.Mesh(G.pillar, M.red);
    p.scale.y = 5.2; p.position.set(k * x, 2.6 - 0.3, 0);
    g.add(p);
  }
  g.add(box(M.red, W + 1.6, 0.3, 0.35, 0, 4.2, 0));      // nuki
  g.add(box(M.ink, W + 2.8, 0.38, 0.6, 0, 5.0, 0));      // kasagi
  g.add(box(M.red, 0.3, 0.6, 0.3, 0, 4.6, 0));
  return g;
}

function makeLantern() {
  const g = new THREE.Group();
  const add = (geo, mat, y, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.rotation.y = ry; g.add(m); };
  add(G.lanternBase, M.stone, 0.11);
  add(G.lanternShaft, M.stone, 0.55);
  add(G.lanternBox, M.glow, 1.1);
  add(G.lanternRoof, M.stone, 1.5, Math.PI / 4);
  add(G.lanternTip, M.stone, 1.72);
  return g;
}

function makeRope() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(G.rope, M.rope));
  for (const k of [-1, 1]) g.add(box(M.ink, 0.22, 1.9, 0.22, k * (W / 2 + 0.1), 0.95, 0));
  for (let i = -2; i <= 2; i++) {
    const s = new THREE.Mesh(G.shide, M.paper);
    const x = i * 0.95;
    s.position.set(x, 1.25 - (1 - (x / (W / 2)) ** 2) * 0.35 - 0.1, 0);
    s.rotation.z = (i % 2 ? 0.15 : -0.15);
    g.add(s);
  }
  return g;
}

function makeSpool() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(G.spool, M.gold));
  const core = new THREE.Mesh(G.spoolCore, M.red);
  core.rotation.x = Math.PI / 2;
  g.add(core);
  return g;
}

function makeCloud() {
  const g = new THREE.Group();
  const n = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(G.puff, M.cloud);
    const s = rand(1.2, 2.6);
    m.scale.set(s * 1.4, s * 0.8, s);
    m.position.set(i * 1.8 - n, rand(-0.4, 0.4), rand(-0.8, 0.8));
    g.add(m);
  }
  return g;
}

// ---------- Segment ----------
class Segment {
  constructor(start, dir, len, turn, difficulty, first) {
    this.start = start.clone();
    this.dir = dir;
    this.len = len;
    this.turn = turn;           // +1 : virage à droite au bout, −1 : à gauche
    this.obstacles = [];        // { type, s, lane?, half, hit }
    this.items = [];            // { s, lx, y, mesh, taken }
    this.gaps = [];             // [s0, s1]
    this.group = new THREE.Group();
    this.group.position.copy(start);
    this.group.rotation.y = yawOf(dir);
    this._populate(difficulty, first);
    this._build(first);
  }

  end() { return this.start.clone().addScaledVector(DIRS[this.dir], this.len); }

  _populate(diff, first) {
    let s = first ? 45 : 22;
    const stop = this.len - 16;
    const spacing = () => rand(13, 22) * (1.15 - diff * 0.35);
    while (s < stop) {
      const r = Math.random();
      if (r < 0.2 && diff > 0.03) {
        const half = 1.6;
        this.obstacles.push({ type: 'gap', s, half });
        this.gaps.push([s - half, s + half]);
        // Arc de fils au-dessus du trou
        for (let i = -2; i <= 2; i++) this._spool(s + i * 1.4, LANES[1], 1.2 + (2 - Math.abs(i)) * 0.5);
      } else if (r < 0.42 && diff > 0.06) {
        this.obstacles.push({ type: 'rope', s, half: 0.35 });
      } else {
        const lanes = [0, 1, 2].sort(() => Math.random() - 0.5).slice(0, Math.random() < 0.45 + diff * 0.3 ? 2 : 1);
        for (const l of lanes) this.obstacles.push({ type: 'lantern', s, lane: l, half: 0.45 });
        const free = [0, 1, 2].find((l) => !lanes.includes(l));
        if (Math.random() < 0.6) for (let i = 1; i <= 4; i++) this._spool(s - 10 + i * 2, LANES[free], 0.9);
      }
      s += spacing();
    }
    // Ligne de fils dans la dernière ligne droite
    if (Math.random() < 0.6) {
      const l = pick(LANES);
      for (let i = 0; i < 5; i++) this._spool(stop - 6 + i * 1.8, l, 0.9);
    }
  }

  _spool(s, lx, y) { this.items.push({ s, lx, y, taken: false, mesh: null }); }

  onGap(s) { return this.gaps.some(([a, b]) => s > a && s < b); }

  _build(first) {
    const g = this.group;
    const s0 = first ? -12 : W / 2, s1 = this.len + W / 2;
    // Découpe du plancher autour des trous
    const pieces = [];
    let a = s0;
    for (const [ga, gb] of [...this.gaps].sort((x, y) => x[0] - y[0])) { pieces.push([a, ga]); a = gb; }
    pieces.push([a, s1]);

    for (const [p0, p1] of pieces) {
      const L = p1 - p0, mid = -(p0 + p1) / 2;
      const top = new THREE.PlaneGeometry(W, L);
      const uv = top.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * L / 2.2);
      const floor = new THREE.Mesh(top, M.plank);
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(0, 0, mid);
      g.add(floor);
      g.add(box(M.woodDark, W - 0.2, 0.5, L, 0, -0.26, mid));        // épaisseur
      g.add(box(M.ink, 0.35, 0.35, L, -W / 2 + 0.6, -0.65, mid));    // poutres
      g.add(box(M.ink, 0.35, 0.35, L, W / 2 - 0.6, -0.65, mid));
      // Bordures vermillon (pas dans le carré du virage)
      const r0 = Math.max(p0, first ? -12 : W / 2), r1 = Math.min(p1, this.len - W / 2);
      if (r1 > r0) {
        for (const k of [-1, 1]) {
          g.add(box(M.red, 0.18, 0.16, r1 - r0, k * (W / 2 - 0.05), 0.08, -(r0 + r1) / 2));
          g.add(box(M.red, 0.12, 0.1, r1 - r0, k * (W / 2 - 0.05), 0.78, -(r0 + r1) / 2));
        }
        const count = Math.floor((r1 - r0) / 2.5) + 1;
        const inst = new THREE.InstancedMesh(G.post, M.ink, count * 2);
        const m4 = new THREE.Matrix4();
        let n = 0;
        for (let i = 0; i < count; i++) {
          const s = r0 + i * 2.5;
          for (const k of [-1, 1]) inst.setMatrixAt(n++, m4.makeTranslation(k * (W / 2 - 0.05), 0.4, -s));
        }
        inst.count = n;
        g.add(inst);
        this.instanced = (this.instanced || []).concat(inst);
      }
    }

    // Portique à l'entrée du segment
    const t = makeTorii();
    t.position.z = -(first ? 8 : W / 2 + 3);
    g.add(t);

    for (const o of this.obstacles) {
      let m;
      if (o.type === 'lantern') { m = makeLantern(); m.position.set(LANES[o.lane], 0, -o.s); }
      else if (o.type === 'rope') { m = makeRope(); m.position.z = -o.s; }
      if (m) g.add(m);
    }
    for (const it of this.items) {
      it.mesh = makeSpool();
      it.mesh.position.set(it.lx, it.y, -it.s);
      g.add(it.mesh);
    }
    // Nuages flottants sous et à côté de la passerelle
    for (let i = 0; i < Math.ceil(this.len / 22); i++) {
      const c = makeCloud();
      const side = Math.random() < 0.5 ? -1 : 1;
      c.position.set(side * rand(9, 26), rand(-9, -3), -rand(0, this.len));
      c.rotation.y = rand(0, Math.PI);
      g.add(c);
    }
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => {
      if (o.isMesh && o.geometry.type === 'PlaneGeometry' && o.material === M.plank) o.geometry.dispose();
    });
    (this.instanced || []).forEach((i) => i.dispose());
  }
}

// ---------- Piste ----------
export class Track {
  constructor(scene) {
    this.scene = scene;
    this.segs = [];
  }

  reset(diff = 0) {
    this.segs.forEach((s) => s.dispose());
    this.segs = [];
    this.history = [];
    this._add(new THREE.Vector3(0, 0, 0), 0, diff, true);
    this.ensure(0, diff);
  }

  _nextTurn() {
    const h = this.history;
    let t = Math.random() < 0.5 ? -1 : 1;
    // Pas trois virages dans le même sens d'affilée (la piste ne se recroise pas).
    if (h.length >= 2 && h[h.length - 1] === t && h[h.length - 2] === t) t = -t;
    h.push(t);
    return t;
  }

  _add(start, dir, diff, first = false) {
    const len = first ? 90 : rand(55, 85);
    const seg = new Segment(start, dir, len, this._nextTurn(), diff, first);
    this.segs.push(seg);
    this.scene.add(seg.group);
    return seg;
  }

  // Garde 3 segments devant le joueur et 1 derrière.
  ensure(currentIndex, diff) {
    while (this.segs.length - 1 - currentIndex < 3) {
      const last = this.segs[this.segs.length - 1];
      this._add(last.end(), (last.dir + last.turn + 4) % 4, diff);
    }
    let removed = 0;
    while (currentIndex - removed > 1) { this.segs.shift().dispose(); removed++; }
    return removed;
  }
}

// ---------- Ciel : soleil et montagnes à l'encre, qui suivent la caméra ----------
export class Sky {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);
    this.sun = new THREE.Mesh(
      new THREE.CircleGeometry(38, 48),
      new THREE.MeshBasicMaterial({ color: C.vermilion, fog: false })
    );
    this.sun.position.set(-160, 90, -420);
    this.group.add(this.sun);

    const tiers = [
      { r: 520, color: 0xd9ccb4, n: 22, h: [90, 170] },
      { r: 440, color: 0xb9ab95, n: 18, h: [70, 140] },
      { r: 370, color: 0x6d655b, n: 16, h: [50, 110] },
    ];
    const cone = new THREE.ConeGeometry(1, 1, 5);
    for (const t of tiers) {
      const mat = new THREE.MeshBasicMaterial({ color: t.color, fog: false });
      for (let i = 0; i < t.n; i++) {
        const a = (i / t.n) * Math.PI * 2 + rand(-0.1, 0.1);
        const h = rand(...t.h), w = h * rand(0.7, 1.1);
        const m = new THREE.Mesh(cone, mat);
        m.scale.set(w, h, w);
        m.position.set(Math.cos(a) * t.r, h / 2 - 60, Math.sin(a) * t.r);
        m.rotation.y = rand(0, Math.PI);
        this.group.add(m);
      }
    }
    // Mer de nuages
    const sea = new THREE.Mesh(
      new THREE.CircleGeometry(700, 32),
      new THREE.MeshBasicMaterial({ color: C.cloud, fog: false })
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -40;
    this.group.add(sea);
  }

  update(camera) {
    this.group.position.set(camera.position.x, 0, camera.position.z);
    this.sun.lookAt(camera.position);
  }
}

// ---------- La Grande Tempête qui poursuit Kõra ----------
export class Storm {
  constructor(scene) {
    this.group = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({ color: C.storm, flatShading: true });
    this.puffs = [];
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(G.puff, mat);
      const s = rand(0.9, 1.9);
      m.scale.setScalar(s);
      m.position.set(rand(-3.5, 3.5), rand(0.5, 3.8), rand(0, 2.5));
      m.userData = { base: m.position.clone(), ph: rand(0, 6) };
      this.group.add(m);
      this.puffs.push(m);
    }
    this.light = new THREE.PointLight(0xfff3d0, 0, 18);
    this.light.position.set(0, 3, 1);
    this.group.add(this.light);
    scene.add(this.group);
  }

  update(dt, time, pos, yaw, dist) {
    // Derrière le joueur : l'avant vaut (−sin yaw, 0, −cos yaw).
    this.group.position.set(pos.x + Math.sin(yaw) * dist, 0, pos.z + Math.cos(yaw) * dist);
    this.group.rotation.y = yaw;
    for (const p of this.puffs) {
      const { base, ph } = p.userData;
      p.position.set(base.x + Math.sin(time * 2 + ph) * 0.3, base.y + Math.sin(time * 3 + ph) * 0.25, base.z);
    }
    // Éclairs
    this.light.intensity = Math.random() < 0.04 ? 60 : this.light.intensity * 0.8;
  }
}
