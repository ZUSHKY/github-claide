// Le monde : une passerelle de bois laqué suspendue au-dessus d'une mer de nuages,
// générée à l'infini, segment par segment, avec un virage au bout de chaque segment.
import * as THREE from 'three';
import { U } from './atmosphere.js';
import { MAT } from './materials.js';
import { image } from './pbr.js';
import {
  Batch, T, G, COL, THEMES, DIM_THEME, rand, torii, stoneLantern, chochin, sacredRope, island, cloudPuff,
  bambooStalk, kelp, mask, stall,
} from './scenery.js';
import {
  bambooFence, shojiDoor, komainu, overflowStall, flyingLanterns, icePatch, leafPile,
  Barrel, Lightning, FallingBamboo, FishSchool, LeafSwirl, SwingBridge,
} from './obstacles.js';
import { SegmentPickups } from './pickups.js';
import { seededRandom } from './progress.js';

// Hasard « vrai » : utilisé pour ce qui dépend du joueur (cerfs-volants sacrés, rouleaux), même pendant
// le défi du jour où le reste du parcours suit une graine commune.
const realRandom = Math.random;

export const SKY_RISE = 26;   // hauteur gagnée par l'escalier vers le monde des nuages

export const W = 5.4;                 // largeur de la passerelle
export const LANES = [-1.7, 0, 1.7];  // trois voies
export const DIRS = [
  new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0),
  new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0),
];
export const rightOf = (d) => DIRS[(d + 1) % 4];
export const yawOf = (d) => -d * Math.PI / 2;

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = (arr) => arr.sort(() => Math.random() - 0.5);

// Obstacle propre à chaque dimension (le monde des temples n'a que les obstacles communs).
const SPECIAL = { cloud: 'lightning', ocean: 'fish', autumn: 'leaves', market: 'market', snow: 'ice', bamboo: 'fallbamboo', tempest: 'lightning' };
// Obstacles communs : [type, poids, difficulté à partir de laquelle il apparaît].
// La difficulté monte lentement avec la distance (≈ 0,05 à 150 m, 0,1 à 330 m, 0,15 à 520 m).
const COMMON = [
  ['lantern', 0.24, 0], ['komainu', 0.16, 0], ['gap', 0.15, 0.03], ['rope', 0.1, 0.06],
  ['fence', 0.13, 0.045], ['shoji', 0.11, 0.085], ['barrel', 0.1, 0.14],
];

// ---------- Ponts suspendus et bifurcations ----------
// Ces passages remplacent le plancher sur une longueur donnée (« span ») : on ne tient que là où il y a
// des planches, et la position des voies peut changer (passerelles qui se balancent, chemin qui s'écarte).
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// Bifurcation : écart du chemin risqué (0 au départ et à l'arrivée, 1 au milieu)
const forkF = (sp, s) => { const u = (s - sp.s0) / (sp.s1 - sp.s0); return smooth(0, 0.28, u) * (1 - smooth(0.72, 1, u)); };
export const forkX = (sp, s) => LANES[sp.lane] + sp.side * sp.D * forkF(sp, s);
function spanLaneX(sp, lane, s) {
  if (sp.type === 'bridge') {
    const w = Math.max(0, Math.sin(Math.PI * (s - sp.s0) / (sp.s1 - sp.s0)));
    return LANES[lane] + (lane === 0 ? sp.amp : lane === 2 ? -sp.amp : 0) * w;
  }
  return lane === sp.lane ? forkX(sp, s) : LANES[lane];
}
function spanSupports(sp, s, lx) {
  if (sp.type === 'bridge') {
    for (let l = 0; l < 3; l++) {
      if (sp.broken.lane === l && s > sp.broken.a && s < sp.broken.b) continue;
      if (Math.abs(lx - spanLaneX(sp, l, s)) < 0.7) return true;
    }
    return false;
  }
  if (!sp.breaks.some(([a, b]) => s > a && s < b) && Math.abs(lx - forkX(sp, s)) < 0.8) return true;
  return sp.side < 0 ? lx > LANES[1] - 0.9 : lx < LANES[1] + 0.9;   // le chemin principal (deux voies)
}

// Pièces d'or (objets à ramasser) : une pièce percée d'un trou carré, une face au tourbillon de vent,
// l'autre au torii. Les deux faces viennent de l'illustration (atlas : face avant à gauche, revers à droite).
// Toutes les pièces d'un segment tiennent en un seul maillage instancié.
const COIN_R = 0.36, COIN_T = 0.085, COIN_HOLE = 0.058;
function coinGeometry() {
  const pos = [], nor = [], uv = [];
  const push = (p, n, u) => { pos.push(...p); nor.push(...n); uv.push(...u); };
  // Faces : disque percé (triangulé par ShapeGeometry), UV calculées sur l'atlas.
  const shape = new THREE.Shape().absarc(0, 0, COIN_R, 0, Math.PI * 2, false);
  const h = COIN_HOLE;
  shape.holes.push(new THREE.Path().moveTo(-h, -h).lineTo(-h, h).lineTo(h, h).lineTo(h, -h).lineTo(-h, -h));
  const cap = new THREE.ShapeGeometry(shape, 24).toNonIndexed();
  const cp = cap.attributes.position;
  for (const side of [1, -1]) {
    const order = side > 0 ? [0, 1, 2] : [0, 2, 1];
    for (let i = 0; i < cp.count; i += 3) for (const k of order) {
      const x = cp.getX(i + k), y = cp.getY(i + k);
      const u = side > 0 ? 0.25 + x / COIN_R * 0.25 : 0.75 - x / COIN_R * 0.25;
      push([x, y, side * COIN_T / 2], [0, 0, side], [u, 0.5 + y / COIN_R * 0.5]);
    }
  }
  // Tranche extérieure et parois du trou : or uni, pris dans le liseré de la face.
  const rim = [0.25, 0.965], wall = [0.25, 0.6];
  const quad = (a, b, n, t) => {
    const z = COIN_T / 2;
    const A = [a[0], a[1], z], B = [b[0], b[1], z], C = [b[0], b[1], -z], D = [a[0], a[1], -z];
    for (const q of [A, D, B, B, D, C]) push(q, n, t);
  };
  const N = 40;
  for (let i = 0; i < N; i++) {
    const a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2, am = (a0 + a1) / 2;
    quad([Math.cos(a0) * COIN_R, Math.sin(a0) * COIN_R], [Math.cos(a1) * COIN_R, Math.sin(a1) * COIN_R], [Math.cos(am), Math.sin(am), 0], rim);
  }
  const c = [[-h, -h], [h, -h], [h, h], [-h, h]];
  for (let i = 0; i < 4; i++) {
    const a = c[i], b = c[(i + 1) % 4];
    const n = [-(b[1] - a[1]) / (2 * h), (b[0] - a[0]) / (2 * h), 0];   // vers le centre du trou
    quad(b, a, n, wall);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeBoundingSphere();
  return g;
}
const coinGeo = coinGeometry();
const coinTex = image('assets/textures/coin.webp');
export const coinMat = new THREE.MeshStandardMaterial({
  map: coinTex, metalness: 0.55, roughness: 0.32,
  emissive: 0xffffff, emissiveMap: coinTex, emissiveIntensity: 0.32,
});
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
class Coins {
  constructor(group, items) {
    this.items = items;
    this.mesh = new THREE.InstancedMesh(coinGeo, coinMat, items.length);
    this.mesh.castShadow = true;
    group.add(this.mesh);
    this.update(0);
  }
  update(time) {
    this.items.forEach((it, i) => {
      _q.setFromAxisAngle(_up, time * 2.6 + i * 0.55);
      _m.compose(_v.set(it.lx, it.y + Math.sin(time * 2.5 + i) * 0.06, -it.s), _q, _s.setScalar(it.taken ? 0 : 1));
      this.mesh.setMatrixAt(i, _m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.mesh.dispose(); }
}

// ---------- Segment ----------
class Segment {
  // spec : { start, dir, len, turn, kind ('normal' | 'stairs' | 'portal'), theme, from, to, first }
  // clear(pointMonde, rayon) : faux si un décor à cet endroit gênerait la vue sur la piste.
  constructor(spec, difficulty, clear = () => true) {
    const { start, dir, len, turn, first, kind, theme } = spec;
    this.spec = spec;
    this.clear = clear;
    this.start = start.clone();
    this.dir = dir;
    this.len = len;
    this.turn = turn;           // +1 : virage à droite au bout, −1 : à gauche, 0 : tout droit
    this.kind = kind;
    this.theme = theme;
    this.th = THEMES[theme];
    this.rise = kind === 'stairs' ? SKY_RISE : 0;
    this.at = spec.at || 0;     // distance parcourue (le long du tracé) au début du segment
    // Obstacles : { type, s, lanes (null : toute la largeur), half (demi-longueur), top (hauteur à franchir
    // en sautant), slide (on passe dessous en glissant), kill (genre de chute fatale), ice, soft, hit }
    this.obstacles = [];
    this.holes = [];            // trous cachés sous les feuilles : { s0, s1, lane }
    this.actors = [];           // obstacles animés
    this.items = [];            // { s, lx, y, taken }
    this.pickups = [];          // bonus, cerf-volant sacré, rouleau : { kind, s, lx, y, dim, taken }
    this.gaps = [];             // [s0, s1]
    this.spans = [];            // ponts suspendus et bifurcations : { type: 'bridge' | 'fork', s0, s1, … }
    this.group = new THREE.Group();
    this.group.position.copy(start);
    this.group.rotation.y = yawOf(dir);
    if (kind === 'stairs') this._buildStairs();
    else if (kind === 'portal') this._buildPortal();
    else { this._populate(difficulty, first); this._build(first); }
  }

  // Position monde d'un point du repère local (x latéral, y hauteur, s distance le long du segment)
  worldOf(x, y, s) {
    return this.start.clone().addScaledVector(DIRS[this.dir], s).addScaledVector(rightOf(this.dir), x).setY(this.start.y + y);
  }

  end() { return this.start.clone().addScaledVector(DIRS[this.dir], this.len).setY(this.start.y + this.rise); }

  // Hauteur du sol à l'abscisse s (l'escalier monte entre W/2 et len).
  groundAt(s) {
    if (!this.rise) return this.start.y;
    return this.start.y + this.rise * Math.min(1, Math.max(0, (s - W / 2) / (this.len - W / 2)));
  }

  // Passage vers une autre dimension (escalier ou portail) ?
  get transition() { return this.kind === 'stairs' || this.kind === 'portal'; }

  // Avancement dans l'escalier ou le portail (0 → 1)
  stairsProgress(s) { return Math.min(1, Math.max(0, (s - W / 2) / (this.len - W / 2))); }

  _populate(diff, first) {
    let s = first ? 45 : 22;
    const stop = this.len - 16;
    const spacing = () => rand(13, 22) * (1.15 - diff * 0.35);
    const special = SPECIAL[this.theme];
    // Une fois sur trois environ, le segment commence par une bifurcation ou un pont suspendu.
    const roll = Math.random();
    if (!first && roll < 0.34) {
      const kind = roll < 0.17 ? 'fork' : diff >= 0.08 ? 'bridge' : null;
      if (kind) s = this._place(kind, s, diff, this.len - 9) + spacing();
    }
    while (s < stop) {
      let kind;
      if (special && Math.random() < 0.32) kind = special;
      else {
        const list = COMMON.filter(([, , d]) => diff >= d), total = list.reduce((a, [, w]) => a + w, 0);
        let r = Math.random() * total;
        kind = list.find(([, w]) => (r -= w) < 0)?.[0] || 'lantern';
      }
      s = this._place(kind, s, diff, stop);
      s += spacing();
    }
    if (Math.random() < 0.6 && !this._inGap(stop - 6, 2) && !this._inGap(stop + 2, 2)) {
      const l = pick(LANES);
      for (let i = 0; i < 5; i++) this._spool(stop - 6 + i * 1.8, l, 0.9);
    }
    // Bonus : environ un tous les 250 m (le tirage suit la graine du défi du jour).
    if (!first && Math.random() < 0.27) {
      const r = Math.random(), kind = r < 0.4 ? 'fan' : r < 0.75 ? 'omamori' : 'kite';
      const at = this._freeSpot(Math.random);
      if (at) this.pickups.push({ kind, s: at.s, lx: LANES[at.lane], y: 0.95, taken: false });
    }
    // Cerf-volant sacré (caché en hauteur : il faut sauter pour l'attraper) et rouleau de légende.
    const ex = this.spec.extra || {};
    if (ex.sacred != null) {
      const at = this._freeSpot(realRandom);
      if (at) this.pickups.push({ kind: 'sacred', dim: ex.sacred, s: at.s, lx: LANES[at.lane], y: 2.35, taken: false });
    }
    if (ex.scroll) {
      const at = this._freeSpot(realRandom);
      if (at) this.pickups.push({ kind: 'scroll', s: at.s, lx: LANES[at.lane], y: 0.95, taken: false });
    }
  }

  // Un endroit libre pour un objet : loin des obstacles, des trous et des autres objets.
  _freeSpot(rnd) {
    const stop = this.len - 14;
    for (let tries = 0; tries < 30; tries++) {
      const s = 20 + rnd() * Math.max(1, stop - 20), lane = Math.floor(rnd() * 3);
      if (this._inGap(s, 2.5)) continue;
      if (this.obstacles.some((o) => Math.abs(o.s - s) < o.half + 3)) continue;
      if (this.pickups.some((q) => Math.abs(q.s - s) < 6)) continue;
      if (this.spans.some((sp) => s > sp.s0 - 3 && s < sp.s1 + 3)) continue;
      if (this.items.some((it) => Math.abs(it.s - s) < 1.6 && Math.abs(it.lx - LANES[lane]) < 0.5)) continue;
      return { s, lane };
    }
    return null;
  }

  // Place un obstacle (ou un petit groupe) à la distance s ; renvoie la distance atteinte.
  _place(kind, s, diff, stop) {
    const O = (o) => { this.obstacles.push({ hit: false, lanes: null, ...o }); return o; };
    const lanesBlock = (n2) => shuffle([0, 1, 2]).slice(0, Math.random() < n2 ? 2 : 1);
    const freeOf = (lanes) => [0, 1, 2].filter((l) => !lanes.includes(l));
    const coinLine = (s0, lane, y = 0.9, n = 4) => { for (let i = 1; i <= n; i++) this._spool(s0 - 10 + i * 2, LANES[lane], y); };
    const coinArc = (s0, lane = 1) => { for (let i = -2; i <= 2; i++) this._spool(s0 + i * 1.4, LANES[lane], 1.2 + (2 - Math.abs(i)) * 0.5); };
    switch (kind) {
      case 'gap': {
        const half = 1.6;
        O({ type: 'gap', s, half });
        this.gaps.push([s - half, s + half]);
        coinArc(s);
        return s;
      }
      case 'bridge': {
        const L = 24;
        if (s + L + 4 > stop) return this._place('lantern', s, diff, stop);
        const bl = Math.floor(Math.random() * 3), a = s + L * rand(0.55, 0.64);
        this.spans.push({ type: 'bridge', s: s + L / 2, s0: s, s1: s + L, amp: 0, A: 0.74, w: rand(2.8, 3.3), ph: rand(0, 6), broken: { lane: bl, a, b: a + 2.6 } });
        // Pièces sur la passerelle du milieu (la seule qui ne bouge pas)
        const [c0, c1] = bl === 1 ? [a + 4, s + L - 2] : [s + 3, a - 1];
        for (let q = c0; q < c1; q += 2) this._spool(q, LANES[1], 0.9);
        return s + L + 2;
      }
      case 'fork': {
        const L = 32;
        if (s + L + 4 > stop) return this._place('lantern', s, diff, stop);
        const lane = Math.random() < 0.5 ? 0 : 2, side = lane === 0 ? -1 : 1;
        const sp = { type: 'fork', s: s + L / 2, s0: s, s1: s + L, lane, side, D: 3.4, breaks: [] };
        for (const k of [0.36, 0.6]) sp.breaks.push([s + L * k, s + L * k + 2.4]);
        this.spans.push(sp);
        // Le chemin risqué : planches manquantes à sauter, mais il regorge de pièces.
        for (let q = s + 5; q < s + L - 5; q += 1.5) {
          const br = sp.breaks.find(([a, b]) => q > a - 1.5 && q < b + 1.5);
          const y = br ? 0.9 + 1.3 * Math.sin(Math.PI * (q - br[0] + 1.5) / (br[1] - br[0] + 3)) : 0.9;
          this._spool(q, forkX(sp, q), y);
        }
        // Le chemin sûr : une lanterne à éviter et quelques pièces seulement.
        const main = [0, 1, 2].filter((l) => l !== lane), ml = pick(main), other = main.find((l) => l !== ml);
        O({ type: 'lantern', s: s + L * 0.5, lanes: [ml], half: 0.45, top: 1.6 });
        for (let i = 0; i < 4; i++) this._spool(s + L * 0.5 - 3 + i * 2, LANES[other], 0.9);
        return s + L + 2;
      }
      case 'rope':
        O({ type: 'rope', s, half: 0.35, top: 1.7, slide: true, kill: 'rope' });
        return s;
      case 'komainu': {
        const lanes = lanesBlock(0.6);
        O({ type: 'komainu', s, lanes, half: 0.55, top: 1.9 });
        if (Math.random() < 0.6) coinLine(s, pick(freeOf(lanes)));
        return s;
      }
      case 'fence': {
        const all = Math.random() < 0.6, lanes = all ? [0, 1, 2] : lanesBlock(1);
        O({ type: 'fence', s, lanes: all ? null : lanes, draw: lanes, half: 0.3, top: 0.85 });
        if (all) coinArc(s, pick([0, 1, 2])); else coinLine(s, freeOf(lanes)[0]);
        return s;
      }
      case 'shoji': {
        const lanes = diff > 0.3 && Math.random() < 0.25 ? [0, 1, 2] : lanesBlock(0.5);
        O({ type: 'shoji', s, lanes: lanes.length === 3 ? null : lanes, draw: lanes, half: 0.3, top: 9, slide: true });
        for (let i = 0; i < 3; i++) this._spool(s - 2 + i * 2, LANES[lanes[0]], 0.5);
        return s;
      }
      case 'barrel': {
        if (s + 16 > stop) return this._place('lantern', s, diff, stop);
        s += 16;   // le tonneau roule vers Kõra : on lui laisse de la place devant
        const lanes = lanesBlock(diff > 0.35 ? 0.35 : 0);
        lanes.forEach((l, i) => {
          const o = O({ type: 'barrel', s: s + i * 5, lanes: [l], half: 0.6, top: 1.0, actor: 'barrel' });
          o.s0 = o.s;
        });
        coinLine(s - 8, freeOf(lanes)[0]);
        return s + (lanes.length - 1) * 5;
      }
      case 'lightning': {
        const lanes = lanesBlock(0.45);
        O({ type: 'bolt', s, lanes, half: 0.9, top: 9, actor: 'bolt' });
        coinLine(s, pick(freeOf(lanes)));
        return s;
      }
      case 'fish': {
        const high = Math.random() < 0.5;
        O(high ? { type: 'fish', s, half: 0.6, top: 9, slide: true, band: 1.7, actor: 'fish' }
          : { type: 'fish', s, half: 0.6, top: 1.0, band: 0.55, actor: 'fish' });
        if (high) for (let i = 0; i < 3; i++) this._spool(s - 2 + i * 2, LANES[1], 0.5);
        else coinArc(s, pick([0, 1, 2]));
        return s;
      }
      case 'leaves': {
        // Un tas sur chaque voie ; un ou deux cachent un trou (tourbillon de feuilles au-dessus).
        const holes = lanesBlock(0.4);
        for (const l of [0, 1, 2]) {
          if (holes.includes(l)) {
            O({ type: 'hole', s, lanes: [l], half: 1.0, top: 0.5, kill: 'fall', actor: 'swirl' });
            this.holes.push({ s0: s - 1.0, s1: s + 1.0, lane: l });
          } else O({ type: 'pile', s, lanes: [l], half: 0.6, top: 0.6, soft: true });
        }
        coinLine(s, pick(freeOf(holes)), 0.9, 5);
        return s;
      }
      case 'market': {
        if (Math.random() < 0.5) {
          O({ type: 'flylant', s, half: 0.45, top: 9, slide: true });
          for (let i = 0; i < 3; i++) this._spool(s - 2 + i * 2, LANES[pick([0, 1, 2])], 0.5);
        } else {
          const lanes = Math.random() < 0.4 ? [0, 2] : [pick([0, 2])];
          for (const l of lanes) O({ type: 'stall', s, lanes: [l], half: 0.6, top: 1.6 });
          coinLine(s, 1);
        }
        return s;
      }
      case 'ice': {
        const len = rand(9, 13);
        if (s + len + 3 > stop) return this._place('lantern', s, diff, stop);
        O({ type: 'ice', s: s + len / 2, half: len / 2, ice: true, len });
        // À la sortie de la glace, deux voies bloquées : il faut avoir choisi la bonne avant d'y entrer.
        const blocked = lanesBlock(1), free = freeOf(blocked)[0];
        for (const l of blocked) O({ type: 'lantern', s: s + len + 1.4, lanes: [l], half: 0.45, top: 1.6 });
        for (let i = 0; i < 5; i++) this._spool(s + 1 + i * (len / 5), LANES[free], 0.9);
        return s + len + 1.4;
      }
      case 'fallbamboo':
        O({ type: 'bamboo', s, half: 0.35, top: 0.5, actor: 'bamboo' });
        coinArc(s, pick([0, 1, 2]));
        return s;
      default: {   // lanternes de pierre
        const lanes = lanesBlock(0.45 + diff * 0.3);
        for (const l of lanes) O({ type: 'lantern', s, lanes: [l], half: 0.45, top: 1.6 });
        if (Math.random() < 0.6) coinLine(s, freeOf(lanes)[0]);
        return s;
      }
    }
  }

  // Bifurcation : le chemin principal garde deux voies ; la troisième s'écarte sur une passerelle étroite
  // qui revient plus loin. Un panneau annonce le chemin risqué (rouge) et le chemin sûr (blanc).
  _buildFork(b, sp, floorStrip) {
    const th = this.th, { s0, s1, side } = sp, L = s1 - s0;
    const inner = LANES[1] + side * 0.85, outer = -side * (W / 2);   // bords du chemin principal
    const [x0, x1] = side < 0 ? [inner, W / 2] : [-W / 2, inner];
    floorStrip(s0, s1, x0, x1);
    const mid = -(s0 + s1) / 2;
    b.add('wood', G.box, T(outer + side * 0.02, -0.18, mid, 0, 0.2, 0.42, L), th.edge);
    b.add('wood', G.box, T(inner - side * 0.08, -0.18, mid, 0, 0.2, 0.42, L), th.edge);
    b.add('wood', G.box, T((x0 + x1) / 2, -0.7, mid, 0, x1 - x0 - 0.6, 0.4, L), th.beam);
    // Rambardes : côté extérieur sur toute la longueur, côté intérieur là où les chemins sont séparés
    const rail = (x, q0, q1) => {
      const m = -(q0 + q1) / 2;
      b.add('wood', G.box, T(x, 0.12, m, 0, 0.16, 0.12, q1 - q0), th.rail);
      b.add('wood', G.box, T(x, 0.82, m, 0, 0.14, 0.1, q1 - q0), th.rail);
      for (let q = q0; q <= q1; q += 2.5) {
        b.add('wood', G.box, T(x, 0.45, -q, 0, 0.16, 0.9, 0.16), th.post);
        b.add('metal', G.ball, T(x, 0.97, -q, 0, 0.17, 0.2, 0.17), th.cap);
      }
    };
    rail(outer + side * 0.05, s0, s1);
    rail(inner - side * 0.05, s0 + L * 0.2, s1 - L * 0.2);
    // Passerelle étroite du chemin risqué (planches orientées le long de la courbe)
    for (let q = s0 + 0.2; q < s1; q += 0.45) {
      if (sp.breaks.some(([a2, b2]) => q > a2 && q < b2)) continue;
      const x = forkX(sp, q), dx = (forkX(sp, q + 0.2) - forkX(sp, q - 0.2)) / 0.4;
      b.add('wood', G.box, T(x, -0.04, -q, -Math.atan(dx), 1.55, 0.08, 0.42), pick([0x8a6038, 0x7a5232, 0x9a6c40]));
    }
    // Main courante en corde côté vide, sur poteaux
    let prev = null;
    for (let q = s0 + 2; q <= s1 - 2; q += 2) {
      const x = forkX(sp, q) + side * 0.82;
      if (!sp.breaks.some(([a2, b2]) => q > a2 - 0.3 && q < b2 + 0.3)) {
        b.add('wood', G.box, T(x, 0.4, -q, 0, 0.12, 0.95, 0.12), th.post);
        if (prev) {
          const dx = x - prev[0], dz = -(q - prev[1]);
          b.add('wood', G.box, T((x + prev[0]) / 2, 0.8, -(q + prev[1]) / 2, Math.atan2(dx, dz), 0.05, 0.05, Math.hypot(dx, dz)), COL.rope);
        }
        prev = [x, q];
      } else prev = null;
    }
    // Piliers sous la passerelle étroite
    if (th.pillars) for (let q = s0 + 8; q < s1 - 4; q += 11) b.add('wood', G.box, T(forkX(sp, q), -12.5, -q, 0, 0.4, 24.5, 0.4), th.pillar || COL.woodDark);
    // Panneau à l'embranchement : flèche rouge vers le chemin risqué, blanche vers le chemin sûr
    const q = s0 + 7, px = (forkX(sp, q) + side * 0.75 + inner) / 2;
    b.add('wood', G.box, T(px, -2.2, -q, 0, 0.16, 6, 0.16), COL.woodDark);
    b.add('wood', G.box, T(px + side * 0.45, 1.55, -q, 0, 0.9, 0.3, 0.06), COL.lacquer);
    b.add('wood', G.box, T(px + side * 0.9, 1.55, -q, Math.PI / 4, 0.24, 0.3, 0.24), COL.lacquer);
    b.add('wood', G.box, T(px - side * 0.45, 1.15, -q, 0, 0.9, 0.3, 0.06), COL.paper);
    b.add('wood', G.box, T(px - side * 0.9, 1.15, -q, Math.PI / 4, 0.24, 0.3, 0.24), COL.paper);
  }

  _spool(s, lx, y) { this.items.push({ s, lx, y, taken: false }); }

  // Vide sous Kõra ? Sans lx, seuls les trous du plancher comptent ; avec lx, aussi les ponts suspendus
  // et les bifurcations (on tombe si l'on n'est sur aucune planche).
  onGap(s, lx = null) {
    if (this.gaps.some(([a, b]) => s > a && s < b)) return true;
    if (lx == null) return false;
    const sp = this.spanAt(s);
    return sp ? !spanSupports(sp, s, lx) : false;
  }
  _inGap(s, margin = 0.6) { return this.gaps.some(([a, b]) => s > a - margin && s < b + margin) || this.spans.some((sp) => s > sp.s0 - margin && s < sp.s1 + margin); }
  spanAt(s) { return this.spans.find((sp) => s > sp.s0 && s < sp.s1); }
  // Position latérale de la voie (les passerelles se balancent, le chemin risqué s'écarte)
  laneX(lane, s) { const sp = this.spanAt(s); return sp ? spanLaneX(sp, lane, s) : LANES[lane]; }
  // Dans une bifurcation, on ne passe pas d'un chemin à l'autre une fois qu'ils se sont écartés.
  canSwitch(s, from, to) {
    const sp = this.spanAt(s);
    return !sp || sp.type !== 'fork' || forkF(sp, s) < 0.12 || (from !== sp.lane && to !== sp.lane);
  }

  _build(first) {
    const b = new Batch(), th = this.th;
    const s0 = first ? -12 : W / 2, s1 = this.len + W / 2;
    // Zone des rambardes : hors du carré du virage (sauf si la piste continue tout droit)
    const r0 = first ? -12 : W / 2, r1 = this.turn === 0 ? s1 : this.len - W / 2;

    // Plancher découpé autour des trous
    const pieces = [];
    let a = s0;
    const cuts = [...this.gaps, ...this.spans.map((sp) => [sp.s0, sp.s1])];
    for (const [ga, gb] of cuts.sort((x, y) => x[0] - y[0])) { pieces.push([a, ga]); a = gb; }
    pieces.push([a, s1]);

    // Plancher : bandes en x, découpées là où un trou se cache sous les feuilles.
    const floorStrip = (p0, p1, x0, x1) => {
      const L = p1 - p0, w = x1 - x0, mid = -(p0 + p1) / 2;
      if (L <= 0.01 || w <= 0.01) return;
      const top = new THREE.PlaneGeometry(w, L);
      const uv = top.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (x0 + W / 2 + uv.getX(i) * w) / 2.2, uv.getY(i) * L / 2.2);   // ~2,2 m de texture
      b.add(th.floor, top, T((x0 + x1) / 2, 0, mid, 0, 1, 1, 1, -Math.PI / 2));
      top.dispose();
      b.add('wood', G.box, T((x0 + x1) / 2, -0.28, mid, 0, w - 0.1, 0.5, L), th.body);
    };
    const holes = [...this.holes].sort((x, y) => x.s0 - y.s0);
    for (const [p0, p1] of pieces) {
      const L = p1 - p0, mid = -(p0 + p1) / 2;
      let c = p0;
      for (const h of holes) {
        if (h.s1 <= p0 || h.s0 >= p1) continue;
        const a0 = Math.max(p0, h.s0), a1 = Math.min(p1, h.s1), hx = LANES[h.lane];
        floorStrip(c, a0, -W / 2, W / 2);
        floorStrip(a0, a1, -W / 2, hx - 0.85);
        floorStrip(a0, a1, hx + 0.85, W / 2);
        b.add('wood', G.box, T(hx, -0.9, -(a0 + a1) / 2, 0, 1.7, 0.1, a1 - a0), COL.ink);   // fond sombre du trou
        c = a1;
      }
      floorStrip(c, p1, -W / 2, W / 2);
      for (const k of [-1, 1]) {
        b.add('wood', G.box, T(k * (W / 2 - 0.02), -0.18, mid, 0, 0.2, 0.42, L), th.edge);   // bord
        b.add('wood', G.box, T(k * (W / 2 - 0.7), -0.7, mid, 0, 0.4, 0.4, L), th.beam);      // poutres
      }
      // Rambardes
      const q0 = Math.max(p0, r0), q1 = Math.min(p1, r1);
      if (q1 - q0 > 0.5) {
        for (const k of [-1, 1]) {
          const x = k * (W / 2 - 0.05), m = -(q0 + q1) / 2;
          b.add('wood', G.box, T(x, 0.12, m, 0, 0.16, 0.12, q1 - q0), th.rail);
          b.add('wood', G.box, T(x, 0.82, m, 0, 0.14, 0.1, q1 - q0), th.rail);
          for (let s = q0; s <= q1; s += 2.5) {
            b.add('wood', G.box, T(x, 0.45, -s, 0, 0.16, 0.9, 0.16), th.post);
            b.add('metal', G.ball, T(x, 0.97, -s, 0, 0.17, 0.2, 0.17), th.cap);
          }
        }
      }
    }

    for (const sp of this.spans) if (sp.type === 'fork') this._buildFork(b, sp, floorStrip);

    if (th.pillars) {
      // Piliers qui plongent dans les nuages (style temple à flanc de falaise)
      for (let s = r0 + 6; s < this.len; s += 18) {
        if (this._inGap(s, 1.5)) continue;
        for (const k of [-1, 1]) b.add('wood', G.box, T(k * (W / 2 - 0.7), -24, -s, 0, 0.75, 47, 0.75), th.pillar || COL.woodDark);
        for (const y of [-5, -15, -27]) b.add('wood', G.box, T(0, y, -s, 0, W - 0.4, 0.45, 0.5), th.pillarBeam || COL.wood);
      }
    } else {
      // Monde des nuages : la passerelle repose sur un lit de nuages
      for (let s = s0 + 2; s < s1; s += 5) {
        if (this._inGap(s, 1)) continue;
        cloudPuff(b, T(rand(-0.8, 0.8), -3.4, -s, rand(0, 3)), 0.9, G.blob);
      }
    }

    // Lanternes de papier le long des rambardes
    let side = Math.random() < 0.5 ? -1 : 1;
    for (let s = r0 + 7; s < r1 - 2; s += th.lanternGap || 11) {
      if (this._inGap(s)) continue;
      chochin(b, T(side * (W / 2 + 0.15), 0, -s), side, th);
      side = -side;
    }

    // Portique à l'entrée
    torii(b, T(0, 0, -(first ? 8 : W / 2 + 3)), W, th);

    // Obstacles fixes
    for (const o of this.obstacles) {
      const P = T(0, 0, -o.s);
      switch (o.type) {
        case 'lantern': stoneLantern(b, T(LANES[o.lanes[0]], 0, -o.s), th); break;
        case 'rope': sacredRope(b, P, W, th); break;
        case 'komainu':
          for (const l of o.lanes) komainu(b, T(LANES[l], 0, -o.s, 0, 1.15, 1.15, 1.15), o.lanes.length > 1 ? (l === Math.min(...o.lanes) ? 0.4 : -0.4) : rand(-0.2, 0.2), th);
          break;
        case 'fence': bambooFence(b, P, o.draw, W); break;
        case 'shoji': shojiDoor(b, P, o.draw, W, th); break;
        case 'stall': overflowStall(b, P, o.lanes[0], W, th, stall); break;
        case 'flylant': flyingLanterns(b, P, W, th); break;
        case 'ice': icePatch(b, T(0, 0, -(o.s - o.half)), o.len, W); break;
        case 'hole': case 'pile': leafPile(b, P, LANES[o.lanes[0]]); break;
      }
    }

    // Îles flottantes et nuages de part et d'autre
    // On ne garde que ce qui n'empiète sur aucun couloir de passage (actuel ou à venir) :
    // la vue sur la piste ne doit jamais être bouchée après un virage.
    b.far = true;
    for (let s = rand(0, 20); s < this.len; s += rand(22, 40)) {
      const k = Math.random() < 0.5 ? -1 : 1, x = k * rand(21, 48), y = rand(-12, 2), size = rand(3, 8);
      if (this.clear(this.worldOf(x, y, s), size * 1.7 + 3)) island(b, T(x, y, -s, rand(0, 6)), size, th);
    }
    for (let i = 0; i < Math.ceil(this.len / 18); i++) {
      const k = Math.random() < 0.5 ? -1 : 1, x = k * rand(8, 30), y = rand(-14, -4), s = rand(0, this.len), size = rand(0.8, 1.6);
      if (y < -9 || this.clear(this.worldOf(x, y, s), size * 4.5)) cloudPuff(b, T(x, y, -s, rand(0, 3)), size);
    }

    this._sides(b, r0, r1);
    b.far = false;
    this._finish(b);
    if (this.items.length) this.coins = new Coins(this.group, this.items);
    if (this.pickups.length) this.pickupView = new SegmentPickups(this.group, this.pickups);
    // Obstacles animés
    for (const o of this.obstacles) {
      if (o.actor === 'barrel') this.actors.push(new Barrel(this.group, o));
      else if (o.actor === 'bolt') this.actors.push(new Lightning(this.group, o));
      else if (o.actor === 'bamboo') this.actors.push(new FallingBamboo(this.group, o, W));
      else if (o.actor === 'fish') this.actors.push(new FishSchool(this.group, o, W));
      else if (o.actor === 'swirl') this.actors.push(new LeafSwirl(this.group, o));
    }
    for (const sp of this.spans) if (sp.type === 'bridge') this.actors.push(new SwingBridge(this.group, sp));
  }

  // pathPos : distance de Kõra le long du tracé ; events reçoit les sons et éclats à jouer.
  updateActors(dt, time, pathPos, events) {
    for (const a of this.actors) a.update(dt, time, this.at + a.o.s - pathPos, events, this);
  }

  // Décor qui borde la passerelle, propre à chaque dimension. Comme pour les îles, on écarte
  // tout ce qui empiéterait sur un couloir de passage : la vue sur la piste reste dégagée.
  _sides(b, r0, r1) {
    const th = this.th;
    if (th.side === 'bamboo' || th.side === 'kelp') {
      for (const k of [-1, 1]) {
        for (let s = rand(0, 3); s < this.len; s += rand(2.8, 4.5)) {
          const x = k * rand(5.4, 13);
          if (!this.clear(this.worldOf(x, 1, s), 0.5)) continue;
          if (th.side === 'bamboo') bambooStalk(b, T(x, -16, -s), rand(24, 31), 0.13, rand(-0.05, 0.05), rand(0, 1) < 0.5 ? 0x7a9a44 : 0x6a8a3a, 14);
          else kelp(b, T(x, -24, -s, rand(0, 6)), rand(18, 27));
        }
      }
    } else if (th.side === 'snowbank') {
      b.far = false;
      for (const k of [-1, 1]) {
        for (let s = r0 + rand(0, 1); s < r1; s += rand(2, 3)) {
          if (this._inGap(s)) continue;
          b.add('decor', G.blob, T(k * (W / 2 - 0.2), 0.02, -s, rand(0, 3), rand(0.14, 0.22), 0.1, rand(0.7, 1.1)), 0xe8eef8);
          b.add('decor', G.cone4, T(k * (W / 2 - 0.05), -0.62, -s, 0, 0.12, rand(0.3, 0.7), 0.12, Math.PI), 0xdff0ff);   // stalactites de glace
        }
      }
      b.far = true;
    } else if (th.side === 'garland') {
      // Guirlandes de lanternes tendues au-dessus de la passerelle (bien au-dessus de la caméra)
      b.far = false;
      for (let s = r0 + 9; s < r1 - 3; s += 16) {
        if (this._inGap(s, 1.5)) continue;
        for (const k of [-1, 1]) b.add('wood', G.box, T(k * (W / 2 + 0.3), 2.9, -s, 0, 0.16, 5.8, 0.16), COL.ink);
        b.add('decor', G.rope, T(0, 4.1, -s, 0, (W + 0.6) / 5.6, 1, 1), 0x2a2020);
        for (let i = -2; i <= 2; i++) {
          const x = i * 1.15, y = 5.05 + (x / 2.8) ** 2 * 0.4 - 0.32;
          b.add('emissive', G.ball, T(x, y, -s, 0, 0.3, 0.4, 0.3), i % 2 ? 0xffd08a : th.chochin);
          b.glow(new THREE.Vector3(x, y, -s).applyMatrix4(T()), 1.8, th.chochinGlow);
        }
      }
      // Masques qui flottent sur les côtés
      b.far = true;
      for (let s = rand(4, 12); s < this.len; s += rand(10, 18)) {
        const k = Math.random() < 0.5 ? -1 : 1, x = k * rand(6, 11), y = rand(1.5, 5);
        if (this.clear(this.worldOf(x, y, s), 1.2)) mask(b, T(x, y, -s, -k * 0.6 + rand(-0.3, 0.3), 0.8, 0.8, 0.8));
      }
    }
  }

  _finish(b) {
    this.meshes = b.build(this.group);
    this.group.updateMatrixWorld(true);
    this.lights = b.lights.map((v) => v.applyMatrix4(this.group.matrixWorld));
  }

  // Le grand escalier vers le monde des nuages, sous un tunnel de portiques
  // qui passent du vermillon à l'or. Pas d'obstacle : Kõra monte tout seul.
  _buildStairs() {
    const b = new Batch(), len = this.len, rise = this.rise;
    const a0 = W / 2, run = len - a0;
    const n = Math.round(rise / 0.45), d = run / n;
    const stoneA = new THREE.Color(0xb9b2a6), stoneB = new THREE.Color(0xf4efe8);
    for (let i = 0; i < n; i++) {
      const top = rise * i / n, s = a0 + (i + 0.5) * d;
      b.add('granite', G.box, T(0, top - 0.6, -s, 0, W, 1.2, d + 0.02), stoneA.clone().lerp(stoneB, i / n).getHex());
    }
    // Murets inclinés
    const slope = Math.atan2(rise, run), L = Math.hypot(rise, run);
    for (const k of [-1, 1]) b.add('granite', G.box, T(k * (W / 2 + 0.2), rise / 2 + 0.2, -(a0 + run / 2), 0, 0.5, 0.9, L, slope), 0xcfc6b8);
    // Palier en haut
    const top = new THREE.PlaneGeometry(W, W / 2 + 0.5);
    b.add('floorCloud', top, T(0, rise, -(len + W / 4 - 0.25), 0, 1, 1, 1, -Math.PI / 2));
    top.dispose();
    b.add('granite', G.box, T(0, rise - 0.6, -(len + W / 4), 0, W, 1.2, W / 2 + 0.6), 0xf4efe8);
    // Tunnel de portiques
    const red = new THREE.Color(COL.lacquer), gold = new THREE.Color(0xe0b04a);
    for (let s = a0 + 1; s < len - 1; s += 3.4) {
      const k = (s - a0) / run;
      const th = { ...THEMES.temple, toriiMain: red.clone().lerp(gold, k).getHex(), toriiTop: k > 0.6 ? 0xfbf7ef : COL.ink };
      // Portiques plus hauts que d'habitude : la caméra passe dessous
      torii(b, T(0, this.groundAt(s) - this.start.y, -s, 0, 1.3, 2.0, 1), W, th);
    }
    // Lanternes le long de l'escalier, et nuages de plus en plus denses vers le haut
    for (let s = a0 + 3; s < len; s += 7) {
      const y = this.groundAt(s) - this.start.y;
      for (const k of [-1, 1]) stoneLantern(b, T(k * (W / 2 + 1.3), y, -s), s / len > 0.5 ? THEMES.cloud : THEMES.temple, k === 1);
    }
    for (let i = 0; i < 16; i++) {
      // Nuages sur les côtés et sous l'escalier, jamais devant la caméra
      const s = rand(len * 0.3, len + 4), k = Math.random() < 0.5 ? -1 : 1;
      cloudPuff(b, T(k * rand(9, 16), this.groundAt(s) - this.start.y + rand(-8, -1), -s), rand(0.8, 1.4), G.blob);
    }
    this._finish(b);
  }

  // Portail vers une autre dimension : passerelle droite sous un tunnel de portiques qui prennent
  // peu à peu les couleurs du monde suivant. Pas d'obstacle : Kõra se laisse porter.
  _buildPortal() {
    const b = new Batch(), len = this.len, th = this.th, to = THEMES[DIM_THEME[this.spec.to]];
    const s0 = W / 2, s1 = len + W / 2;
    const top = new THREE.PlaneGeometry(W, s1 - s0);
    const uv = top.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * W / 2.2, uv.getY(i) * (s1 - s0) / 2.2);
    b.add(th.floor, top, T(0, 0, -(s0 + s1) / 2, 0, 1, 1, 1, -Math.PI / 2));
    top.dispose();
    b.add('wood', G.box, T(0, -0.28, -(s0 + s1) / 2, 0, W - 0.1, 0.5, s1 - s0), th.body);
    for (const k of [-1, 1]) {
      const x = k * (W / 2 - 0.05);
      b.add('wood', G.box, T(x, 0.12, -(s0 + s1) / 2, 0, 0.16, 0.12, s1 - s0), th.rail);
      b.add('wood', G.box, T(x, 0.82, -(s0 + s1) / 2, 0, 0.14, 0.1, s1 - s0), th.rail);
      for (let s = s0; s <= s1; s += 2.5) b.add('wood', G.box, T(x, 0.45, -s, 0, 0.16, 0.9, 0.16), th.post);
    }
    for (let s = s0 + 4; s < s1; s += 12) {
      for (const k of [-1, 1]) b.add('wood', G.box, T(k * (W / 2 - 0.7), -24, -s, 0, 0.75, 47, 0.75), th.pillar || COL.woodDark);
    }
    const a = new THREE.Color(th.toriiMain), z = new THREE.Color(to.toriiMain), glowA = new THREE.Color(th.fireGlow), glowZ = new THREE.Color(to.fireGlow);
    for (let s = s0 + 1; s < len - 1; s += 3.4) {
      const k = (s - s0) / (len - s0);
      const thk = { ...th, toriiMain: a.clone().lerp(z, k).getHex(), toriiTop: k > 0.5 ? to.toriiTop : th.toriiTop };
      torii(b, T(0, 0, -s, 0, 1.3, 2.0, 1), W, thk);
      b.glow(new THREE.Vector3(0, 9.3, -s), 5, glowA.clone().lerp(glowZ, k));
    }
    for (let s = s0 + 3; s < len; s += 7) {
      const k = s / len;
      for (const side of [-1, 1]) stoneLantern(b, T(side * (W / 2 + 1.3), 0, -s), k > 0.5 ? to : th, side === 1);
    }
    this._finish(b);
  }

  dispose() {
    this.group.removeFromParent();
    this.meshes.forEach((m) => m.geometry.dispose());
    this.group.traverse((o) => { if (o.userData.own) o.geometry.dispose(); });
    this.coins?.dispose();
  }
}

// ---------- Piste ----------
// Le tracé est planifié quelques segments à l'avance : chaque segment construit son décor
// en connaissant les couloirs de passage voisins, présents et à venir.

// Distance (dans le plan) d'un point au couloir d'un segment, junctions comprises.
function nearCorridor(c, p, r) {
  const yMin = Math.min(c.start.y, c.end.y) - 20, yMax = Math.max(c.start.y, c.end.y) + 25;
  if (p.y < yMin || p.y > yMax) return false;
  const d = DIRS[c.dir];
  const ax = c.start.x - d.x * W / 2, az = c.start.z - d.z * W / 2;
  const L = c.len + W;
  const t = Math.max(0, Math.min(L, (p.x - ax) * d.x + (p.z - az) * d.z));
  const dist = Math.hypot(p.x - (ax + d.x * t), p.z - (az + d.z * t));
  return dist < W / 2 + 2 + r;
}

export class Track {
  constructor(scene) {
    this.scene = scene;
    this.segs = [];
  }

  // startDist : distance au départ.
  // schedule : changements de dimension prévus [{ at, dim, kind: 'stairs' | 'portal' }], triés.
  // extras : { kites: [7 booléens déjà trouvés], scrolls: nombre de rouleaux encore à trouver }
  // rng : générateur à graine (défi du jour) ou null.
  reset(diff = 0, startDist = 0, schedule = [], extras = {}, rng = null) {
    // Défi du jour : chaque segment a sa propre graine (tirée de la graine du jour) : ce qui ne dépend que du joueur
    // (cerf-volant sacré, rouleau) ne décale jamais le tirage des segments suivants.
    this.rng = rng;
    this.seedBase = rng ? Math.floor(rng() * 1e9) : 0;
    this.buildCount = 0;
    this.kitesFound = extras.kites || [];
    this.scrollsLeft = extras.scrolls || 0;
    this.kitePlaced = {};
    this.dimSegs = 0;
    this.segs.forEach((s) => s.dispose());
    this.segs = [];
    this.history = [];
    this.schedule = schedule.filter((c) => c.at > startDist);
    const past = schedule.filter((c) => c.at <= startDist);
    this.dim = this.startDim = past.length ? past[past.length - 1].dim : 0;   // dim : tête de la planification
    this.baseY = past.some((c) => c.kind === 'stairs') ? SKY_RISE : 0;
    this.transNext = null;
    this.cum = startDist - 2;   // distance parcourue au début du prochain segment planifié
    this.plan = [];
    this.tail = null;
    this._build(diff);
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

  // Planifie le segment qui suit « prev » (ou le premier).
  _spec(prev) {
    const first = !prev;
    const start = first ? new THREE.Vector3(0, this.baseY, 0) : prev.end.clone();
    const dir = first ? 0 : (prev.dir + prev.turn + 4) % 4;
    let len = first ? 90 : rand(55, 85), turn, kind = 'normal', from = this.dim, to = this.dim;
    const theme = DIM_THEME[this.dim];
    const next = this.schedule[0];
    if (this.transNext) {
      // L'escalier (vers les nuages) ou le portail, tout droit, puis on change de dimension.
      kind = this.transNext.kind; len = 36; turn = 0; to = this.transNext.dim;
      this.transNext = null; this.dim = to;
    } else if (next && this.cum + len >= next.at) {
      // Ce segment s'arrête pile au point de départ du passage et continue tout droit.
      len = Math.max(first ? 90 : 34, next.at - this.cum);
      turn = 0; this.transNext = this.schedule.shift();
    } else turn = this._nextTurn();
    const at = this.cum;
    this.cum += len;
    const end = start.clone().addScaledVector(DIRS[dir], len);
    if (kind === 'stairs') end.y += SKY_RISE;
    // Cerf-volant sacré de la dimension (s'il n'a pas encore été trouvé) : caché dans le 2e, 3e ou 4e segment.
    const extra = {};
    if (kind !== 'normal') this.dimSegs = 0;
    else if (!first) {
      this.dimSegs++;
      const d = this.dim;
      if (d < 7 && this.kitesFound[d] === false && !this.kitePlaced[d] && this.dimSegs >= 2 && (realRandom() < 0.45 || this.dimSegs >= 4)) {
        this.kitePlaced[d] = true; extra.sacred = d;
      } else if (this.scrollsLeft > 0 && at > 300 && realRandom() < 0.05) {
        this.scrollsLeft--; extra.scroll = true;   // un rouleau de légende de temps en temps
      }
    }
    return (this.tail = { start, end, dir, len, turn, kind, theme, from, to, first, at, extra });
  }

  _build(diff) {
    // Défi du jour : tout le hasard de la construction suit la graine commune.
    if (!this.rng) return this._build1(diff);
    const saved = Math.random;
    Math.random = seededRandom(`${this.seedBase}:${this.buildCount++}`);
    try { return this._build1(diff); } finally { Math.random = saved; }
  }

  _build1(diff) {
    while (this.plan.length < 5) this.plan.push(this._spec(this.tail));
    const spec = this.plan.shift();
    this.plan.push(this._spec(this.tail));
    // Défi du jour : la difficulté dépend de la position du segment (et non du moment où il est construit),
    // pour que tout le monde ait exactement le même parcours.
    if (this.rng) diff = 1 - Math.exp(-Math.max(0, spec.at) / 1800);
    const corridors = [...this.segs.slice(-3).map((s) => s.spec), spec, ...this.plan];
    const clear = (p, r) => !corridors.some((c) => nearCorridor(c, p, r));
    const seg = new Segment(spec, diff, clear);
    this.segs.push(seg);
    this.scene.add(seg.group);
    return seg;
  }

  // Garde 3 segments devant le joueur et 1 derrière.
  ensure(currentIndex, diff) {
    while (this.segs.length - 1 - currentIndex < 3) this._build(diff);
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

  setColor(hex) {
    if (this.color === hex) return;
    this.color = hex;
    for (const l of this.lights) l.color.set(hex);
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
    const mat = new THREE.MeshStandardMaterial({ color: 0x2a2430, roughness: 1, flatShading: true });
    // Nuées basses sur les côtés et derrière la caméra : elles ne bouchent jamais la vue sur la piste.
    this.puffs = [];
    for (let i = 0; i < 16; i++) {
      const side = i % 2 ? 1 : -1;
      this.puffs.push({ base: new THREE.Vector3(side * rand(3.6, 5.5), rand(-0.6, 1.2), rand(0.5, 3.5)), s: rand(0.7, 1.4), ph: rand(0, 6) });
    }
    this.mesh = new THREE.InstancedMesh(G.blob, mat, this.puffs.length);
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
    this.light = new THREE.PointLight(0xd8e4ff, 0, 22);
    this.light.position.set(0, 3, 1);
    this.group.add(this.light);
    scene.add(this.group);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._v = new THREE.Vector3(); this._s = new THREE.Vector3();
  }

  update(dt, time, pos, yaw, dist) {
    // Derrière le joueur : l'avant vaut (−sin yaw, 0, −cos yaw).
    this.group.position.set(pos.x + Math.sin(yaw) * dist, this.groundY || 0, pos.z + Math.cos(yaw) * dist);
    this.group.rotation.y = yaw;
    this.puffs.forEach(({ base, s, ph }, i) => {
      this._v.set(base.x + Math.sin(time * 2 + ph) * 0.3, base.y + Math.sin(time * 3 + ph) * 0.25, base.z);
      this._m.compose(this._v, this._q, this._s.setScalar(s));
      this.mesh.setMatrixAt(i, this._m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.light.intensity = Math.random() < 0.04 ? 80 : this.light.intensity * 0.8;
  }
}
