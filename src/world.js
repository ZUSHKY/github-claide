// Le monde : une passerelle de bois laqué suspendue au-dessus d'une mer de nuages,
// générée à l'infini, segment par segment, avec un virage au bout de chaque segment.
import * as THREE from 'three';
import { U } from './atmosphere.js';
import { MAT } from './materials.js';
import {
  Batch, T, G, COL, rand, torii, stoneLantern, chochin, sacredRope, island, cloudPuff,
} from './scenery.js';

export const W = 5.4;                 // largeur de la passerelle
export const LANES = [-1.7, 0, 1.7];  // trois voies
export const DIRS = [
  new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0),
  new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0),
];
export const rightOf = (d) => DIRS[(d + 1) % 4];
export const yawOf = (d) => -d * Math.PI / 2;

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// Bobine de fil doré (objet à ramasser)
const spoolGeo = new THREE.TorusGeometry(0.26, 0.1, 8, 18);
const spoolCore = new THREE.CylinderGeometry(0.17, 0.17, 0.22, 12);
function makeSpool() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(spoolGeo, MAT.gold));
  const core = new THREE.Mesh(spoolCore, MAT.red);
  core.rotation.x = Math.PI / 2;
  g.add(core);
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
    if (Math.random() < 0.6) {
      const l = pick(LANES);
      for (let i = 0; i < 5; i++) this._spool(stop - 6 + i * 1.8, l, 0.9);
    }
  }

  _spool(s, lx, y) { this.items.push({ s, lx, y, taken: false, mesh: null }); }

  onGap(s) { return this.gaps.some(([a, b]) => s > a && s < b); }
  _inGap(s, margin = 0.6) { return this.gaps.some(([a, b]) => s > a - margin && s < b + margin); }

  _build(first) {
    const b = new Batch();
    const s0 = first ? -12 : W / 2, s1 = this.len + W / 2;
    const r0 = first ? -12 : W / 2, r1 = this.len - W / 2;   // zone des rambardes (hors carré du virage)

    // Plancher découpé autour des trous
    const pieces = [];
    let a = s0;
    for (const [ga, gb] of [...this.gaps].sort((x, y) => x[0] - y[0])) { pieces.push([a, ga]); a = gb; }
    pieces.push([a, s1]);

    for (const [p0, p1] of pieces) {
      const L = p1 - p0, mid = -(p0 + p1) / 2;
      const top = new THREE.PlaneGeometry(W, L);
      const uv = top.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * L / 3.2);
      b.add('floor', top, T(0, 0, mid, 0, 1, 1, 1, -Math.PI / 2));
      top.dispose();
      b.add('decor', G.box, T(0, -0.28, mid, 0, W - 0.1, 0.5, L), COL.woodDark);
      for (const k of [-1, 1]) {
        b.add('decor', G.box, T(k * (W / 2 - 0.02), -0.18, mid, 0, 0.2, 0.42, L), COL.lacquer);   // bord laqué
        b.add('decor', G.box, T(k * (W / 2 - 0.7), -0.7, mid, 0, 0.4, 0.4, L), COL.ink);          // poutres
      }
      // Rambardes
      const q0 = Math.max(p0, r0), q1 = Math.min(p1, r1);
      if (q1 - q0 > 0.5) {
        for (const k of [-1, 1]) {
          const x = k * (W / 2 - 0.05), m = -(q0 + q1) / 2;
          b.add('decor', G.box, T(x, 0.12, m, 0, 0.16, 0.12, q1 - q0), COL.lacquer);
          b.add('decor', G.box, T(x, 0.82, m, 0, 0.14, 0.1, q1 - q0), COL.lacquer);
          for (let s = q0; s <= q1; s += 2.5) {
            b.add('decor', G.box, T(x, 0.45, -s, 0, 0.16, 0.9, 0.16), COL.ink);
            b.add('decor', G.ball, T(x, 0.97, -s, 0, 0.17, 0.2, 0.17), COL.gold);
          }
        }
      }
    }

    // Piliers qui plongent dans les nuages (style temple à flanc de falaise)
    for (let s = r0 + 6; s < this.len; s += 18) {
      if (this._inGap(s, 1.5)) continue;
      for (const k of [-1, 1]) b.add('decor', G.box, T(k * (W / 2 - 0.7), -24, -s, 0, 0.75, 47, 0.75), COL.woodDark);
      for (const y of [-5, -15, -27]) b.add('decor', G.box, T(0, y, -s, 0, W - 0.4, 0.45, 0.5), COL.wood);
    }

    // Lanternes de papier le long des rambardes
    let side = Math.random() < 0.5 ? -1 : 1;
    for (let s = r0 + 7; s < r1 - 2; s += 11) {
      if (this._inGap(s)) continue;
      chochin(b, T(side * (W / 2 + 0.15), 0, -s), side);
      side = -side;
    }

    // Portique à l'entrée
    torii(b, T(0, 0, -(first ? 8 : W / 2 + 3)), W);

    // Obstacles
    for (const o of this.obstacles) {
      if (o.type === 'lantern') stoneLantern(b, T(LANES[o.lane], 0, -o.s));
      else if (o.type === 'rope') sacredRope(b, T(0, 0, -o.s), W);
    }

    // Îles flottantes et nuages de part et d'autre
    for (let s = rand(0, 20); s < this.len; s += rand(22, 40)) {
      const k = Math.random() < 0.5 ? -1 : 1;
      island(b, T(k * rand(21, 48), rand(-12, 2), -s, rand(0, 6)), rand(3, 8));
    }
    for (let i = 0; i < Math.ceil(this.len / 18); i++) {
      const k = Math.random() < 0.5 ? -1 : 1;
      cloudPuff(b, T(k * rand(8, 30), rand(-14, -4), -rand(0, this.len), rand(0, 3)), rand(0.8, 1.6));
    }

    this.meshes = b.build(this.group);
    this.group.updateMatrixWorld(true);
    this.lights = b.lights.map((v) => v.applyMatrix4(this.group.matrixWorld));

    for (const it of this.items) {
      it.mesh = makeSpool();
      it.mesh.position.set(it.lx, it.y, -it.s);
      this.group.add(it.mesh);
    }
  }

  dispose() {
    this.group.removeFromParent();
    this.meshes.forEach((m) => m.geometry.dispose());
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

// ---------- Lumières des lanternes ----------
// Quelques vraies lumières (coûteuses) sont déplacées vers les lanternes les plus proches de Kõra ;
// toutes les autres brillent grâce aux halos et aux flaques de lumière (gratuits).
export class LanternLights {
  constructor(scene, n = 4) {
    this.lights = Array.from({ length: n }, () => {
      const l = new THREE.PointLight(0xff9a48, 0, 9, 1.6);
      scene.add(l);
      return l;
    });
  }

  update(track, focus) {
    const cands = [];
    for (const seg of track.segs) for (const v of seg.lights) {
      const d = v.distanceToSquared(focus);
      if (d < 900) cands.push([d, v]);
    }
    cands.sort((a, b) => a[0] - b[0]);
    this.lights.forEach((l, i) => {
      const c = cands[i];
      if (c) { l.position.copy(c[1]); l.intensity = 5 * U.uGlow.value; } else l.intensity = 0;
    });
  }
}

// ---------- La Grande Tempête qui poursuit Kõra ----------
export class Storm {
  constructor(scene) {
    this.group = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({ color: 0x2a2430, flatShading: true });
    this.puffs = [];
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(G.blob, mat);
      const s = rand(0.9, 2.0);
      m.scale.setScalar(s);
      m.position.set(rand(-3.8, 3.8), rand(0.5, 4.2), rand(0, 2.5));
      m.userData = { base: m.position.clone(), ph: rand(0, 6) };
      this.group.add(m);
      this.puffs.push(m);
    }
    this.light = new THREE.PointLight(0xd8e4ff, 0, 22);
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
    this.light.intensity = Math.random() < 0.04 ? 80 : this.light.intensity * 0.8;
  }
}
