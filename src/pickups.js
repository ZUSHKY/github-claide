// Objets à ramasser sur la passerelle (en plus des pièces) :
// - bonus : éventail (attire les pièces), omamori (protège d'un choc), cerf-volant (Kõra s'envole) ;
// - cerfs-volants sacrés (un caché dans chaque dimension) et rouleaux de légende.
// Chaque objet est sculpté en 3D (géométries fusionnées, couleurs peintes sur les sommets) et entouré d'un halo.
import * as THREE from 'three';
import { mix, M, part, merge, taper, flat, BALL_LO } from './fauna.js';
import { KITES } from './story.js';

export const POWER = {
  fan: { name: 'Éventail', jp: '扇', time: 10, color: 0xffb040 },
  omamori: { name: 'Omamori', jp: '守', time: 0, color: 0xff5a4a },
  kite: { name: 'Envol', jp: '凧', time: 6, color: 0x8fd8ff },
};

// ---------- Modèles ----------
// Éventail plié en papier : éventail en arc, bord doré, soleil rouge et vagues.
function fanGeometry() {
  const L = [];
  const R = 0.62, r = 0.13, a0 = Math.PI * 0.12, a1 = Math.PI * 0.88, N = 14;
  const pts = [];
  for (let i = 0; i <= N; i++) { const a = a0 + (a1 - a0) * i / N; pts.push([Math.cos(a) * R, Math.sin(a) * R]); }
  for (let i = N; i >= 0; i--) { const a = a0 + (a1 - a0) * i / N; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
  // Plis : on décale un sommet sur deux d'avant en arrière.
  const sheet = flat(pts.map(([x, y]) => [x, -y]), 0.02).rotateX(Math.PI / 2);
  const p = sheet.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getY(i), p.getX(i)), k = Math.round((a - a0) / ((a1 - a0) / N));
    p.setZ(i, p.getZ(i) + (k % 2 ? 0.035 : -0.035) * Math.min(1, Math.hypot(p.getX(i), p.getY(i)) / R));
  }
  sheet.computeVertexNormals();
  part(L, sheet, (x, y) => {
    const d = Math.hypot(x, y - 0.0);
    if (d > R - 0.07) return 0xe8b040;                                   // bord doré
    if (Math.hypot(x, y - 0.38) < 0.13) return 0xd8302a;                  // soleil rouge
    if (y < 0.26 && Math.sin(x * 30 + y * 8) > 0.6) return 0x3a6ab0;      // vagues
    return mix(0xfff6e6, 0xf2e2c4, d);
  });
  for (let i = 0; i <= N; i += 2) {                                       // baguettes de bois
    const a = a0 + (a1 - a0) * i / N;
    part(L, taper([[0, 0, 0], [Math.cos(a) * R * 0.98, Math.sin(a) * R * 0.98, 0]], 0.012, 0.008, 4, 2), 0x5a3420);
  }
  part(L, BALL_LO, 0xe8b040, M(0, 0, 0, 0, 0, 0, 0.045));                 // rivet
  const g = merge(L); g.translate(0, -0.3, 0);
  return g;
}

// Omamori : petit sachet de soie brodé, cordon doré noué et pompon.
function omamoriGeometry() {
  const L = [];
  const bag = new THREE.BoxGeometry(0.42, 0.56, 0.1, 4, 6, 1);
  const p = bag.attributes.position;
  for (let i = 0; i < p.count; i++) {   // coins du haut arrondis, sachet bombé
    const x = p.getX(i), y = p.getY(i);
    if (y > 0.1) p.setX(i, x * (1 - (y - 0.1) * 0.7));
    p.setZ(i, p.getZ(i) * (1.4 - (x * x) * 3));
  }
  bag.computeVertexNormals();
  part(L, bag, (x, y, z) => {
    if (Math.abs(x) < 0.12 && y > -0.18 && y < 0.18 && Math.abs(z) > 0.04) return 0xfff2d0;   // étiquette
    if (Math.abs(y + 0.22) < 0.03 || Math.abs(y - 0.22) < 0.02) return 0xe8b040;               // broderie dorée
    return (Math.sin(x * 40) * Math.sin(y * 40) > 0.3) ? 0xc02a2a : 0xd8382a;                   // brocart
  });
  part(L, taper([[-0.06, 0.28, 0], [-0.1, 0.42, 0], [0, 0.5, 0], [0.1, 0.42, 0], [0.06, 0.28, 0]], 0.018, 0.018, 5, 10), 0xe8b040);
  part(L, BALL_LO, 0xe8b040, M(0, 0.3, 0, 0, 0, 0, 0.05));
  for (const k of [-1, 1]) part(L, taper([[0, 0.3, 0.02], [k * 0.08, 0.12, 0.05], [k * 0.1, -0.05, 0.06]], 0.014, 0.01, 4, 6), 0xe8b040);
  return merge(L);
}

// Cerf-volant en losange : papier tendu sur des baguettes, emblème au centre, longue queue de rubans.
function kiteGeometry(emblem = 0xd8302a, size = 1, gold = false) {
  const L = [];
  const W = 0.42 * size, H = 0.56 * size;
  const sheet = flat([[0, H], [W, 0.08 * size], [0, -H], [-W, 0.08 * size]], 0.015).rotateX(Math.PI / 2);
  part(L, sheet, (x, y) => {
    const d = Math.hypot(x, y - 0.04 * size);
    if (d < 0.17 * size) return emblem;
    if (gold && d < 0.21 * size) return 0xf2c14e;
    const edge = Math.abs(x) / W + Math.abs(y) / H;
    return edge > 0.86 ? (gold ? 0xe8b040 : 0x2a2420) : 0xfbf4e6;
  });
  part(L, taper([[0, H, 0.02], [0, -H, 0.02]], 0.012 * size, 0.012 * size, 4, 2), 0x5a3420);           // baguettes
  part(L, taper([[-W, 0.08 * size, 0.02], [W, 0.08 * size, 0.02]], 0.012 * size, 0.012 * size, 4, 2), 0x5a3420);
  const tail = [];
  for (let i = 0; i <= 8; i++) tail.push([Math.sin(i * 0.9) * 0.08 * size, -H - i * 0.12 * size, 0.02]);
  part(L, taper(tail, 0.012 * size, 0.008 * size, 4, 16), 0x2a2420);
  for (let i = 1; i <= 4; i++) {                                                                       // nœuds de ruban
    const y = -H - i * 0.22 * size, x = Math.sin(i * 1.8) * 0.08 * size;
    for (const k of [-1, 1]) part(L, flat([[0, 0], [k * 0.11 * size, 0.05 * size], [k * 0.11 * size, -0.05 * size]], 0.01).rotateX(Math.PI / 2), i % 2 ? emblem : 0xf2c14e, M(x, y, 0.02));
  }
  return merge(L);
}

// Rouleau de légende : papier enroulé, baguettes de bois laqué, ruban rouge.
function scrollGeometry() {
  const L = [];
  part(L, new THREE.CylinderGeometry(0.11, 0.11, 0.62, 18), (x, y) => mix(0xfff4dc, 0xe8d6b0, Math.abs(y) * 2), M(0, 0, 0, 0, 0, Math.PI / 2));
  for (const k of [-1, 1]) {
    part(L, new THREE.CylinderGeometry(0.06, 0.06, 0.12, 12), 0x3a1a14, M(k * 0.36, 0, 0, 0, 0, Math.PI / 2));
    part(L, BALL_LO, 0xe8b040, M(k * 0.43, 0, 0, 0, 0, 0, 0.055));
  }
  part(L, new THREE.TorusGeometry(0.115, 0.018, 6, 18), 0xd8302a, M(0, 0, 0, 0, Math.PI / 2, 0));
  part(L, taper([[0, -0.1, 0.04], [0.03, -0.26, 0.06], [0.07, -0.36, 0.05]], 0.016, 0.01, 4, 6), 0xd8302a);
  part(L, taper([[0, -0.1, 0.04], [-0.04, -0.24, 0.06], [-0.08, -0.32, 0.04]], 0.016, 0.01, 4, 6), 0xd8302a);
  return merge(L);
}

const GEO = {};
const geo = (kind, dim) => {
  const key = kind === 'sacred' ? `sacred${dim}` : kind;
  if (!GEO[key]) {
    GEO[key] = kind === 'fan' ? fanGeometry() : kind === 'omamori' ? omamoriGeometry() : kind === 'kite' ? kiteGeometry(0xd8302a, 1)
      : kind === 'scroll' ? scrollGeometry() : kiteGeometry(KITES[dim]?.color ?? 0x8a3ad8, 1.7, true);
  }
  return GEO[key];
};
export const pickupMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.08, emissive: 0xffffff, emissiveIntensity: 0.14, side: THREE.DoubleSide });

// Halo lumineux (sprite additif)
function haloTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), grd = g.createRadialGradient(32, 32, 1, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,0.95)'); grd.addColorStop(0.35, 'rgba(255,255,255,0.35)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
const HALO = haloTexture();
const haloMats = {};
export function haloMaterial(color) {
  if (!haloMats[color]) haloMats[color] = new THREE.SpriteMaterial({ map: HALO, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false });
  return haloMats[color];
}

const HALO_COL = { fan: 0xffc060, omamori: 0xff7060, kite: 0x9fe0ff, scroll: 0xffe6a0 };

// ---------- Objets d'un segment ----------
export class SegmentPickups {
  // list : [{ kind, s, lx, y, dim, taken }]
  constructor(group, list) {
    this.list = list;
    this.objs = list.map((it) => {
      const g = new THREE.Group();
      const mesh = new THREE.Mesh(geo(it.kind, it.dim), pickupMat);
      mesh.castShadow = true;
      const sacred = it.kind === 'sacred';
      const halo = new THREE.Sprite(haloMaterial(sacred ? (KITES[it.dim]?.color ?? 0xc070ff) : HALO_COL[it.kind]));
      halo.scale.setScalar(sacred ? 3.6 : 1.8);
      g.add(halo, mesh);
      if (sacred) {   // colonne de lumière pour le repérer de loin
        const beam = new THREE.Sprite(haloMaterial(0xfff0c0));
        beam.scale.set(0.9, 9, 1); beam.position.y = 4;
        g.add(beam);
      }
      g.position.set(it.lx, it.y, -it.s);
      group.add(g);
      return { g, mesh };
    });
  }
  update(time) {
    this.list.forEach((it, i) => {
      const { g, mesh } = this.objs[i];
      g.visible = !it.taken;
      if (it.taken) return;
      g.position.y = it.y + Math.sin(time * 2.4 + i) * 0.1;
      mesh.rotation.y = it.kind === 'sacred' ? Math.sin(time * 1.4) * 0.5 : time * 2.2 + i;
      mesh.rotation.z = it.kind === 'sacred' || it.kind === 'kite' ? Math.sin(time * 2 + i) * 0.15 : 0;
    });
  }
}

// ---------- Effets visibles sur Kõra ----------
export class PowerFx {
  constructor(scene) {
    // Cerf-volant d'envol au-dessus de Kõra, relié par un fil
    this.kite = new THREE.Group();
    // Matériau plus lumineux : le cerf-volant reste lisible même à contre-jour.
    const bright = pickupMat.clone(); bright.emissiveIntensity = 0.55;
    const k = new THREE.Mesh(kiteGeometry(0xd8302a, 1.7), bright);
    this.kite.add(k);
    this.line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.LineBasicMaterial({ color: 0x2a2420 }));
    this.line.frustumCulled = false;
    // Éventail qui tourne autour de Kõra
    this.fan = new THREE.Mesh(geo('fan'), pickupMat);
    this.fan.scale.setScalar(0.8);
    // Bouclier de l'omamori : halo rouge-or qui pulse
    this.shield = new THREE.Sprite(haloMaterial(0xff8a5a));
    this.shield.scale.setScalar(2.3);
    this.charm = new THREE.Mesh(geo('omamori'), pickupMat);
    this.charm.scale.setScalar(0.6);
    for (const o of [this.kite, this.line, this.fan, this.shield, this.charm]) { o.visible = false; scene.add(o); }
  }
  // pos : position de Kõra ; yaw : direction de course ; st : { fan, shield, fly } (secondes restantes / booléen)
  update(time, pos, yaw, st) {
    const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    this.kite.visible = this.line.visible = st.fly > 0;
    if (st.fly > 0) {
      this.kite.position.copy(pos).addScaledVector(fwd, 2.2).add(new THREE.Vector3(0, 3.0 + Math.sin(time * 3) * 0.2, 0));
      this.kite.rotation.set(-0.5, yaw, Math.sin(time * 2.5) * 0.2);
      const a = this.line.geometry.attributes.position;
      a.setXYZ(0, pos.x, pos.y + 0.4, pos.z); a.setXYZ(1, this.kite.position.x, this.kite.position.y - 0.7, this.kite.position.z);
      a.needsUpdate = true;
    }
    this.fan.visible = st.fan > 0;
    if (st.fan > 0) {
      const a = time * 4;
      this.fan.position.set(pos.x + Math.cos(a) * 0.9, pos.y + 0.6 + Math.sin(time * 6) * 0.1, pos.z + Math.sin(a) * 0.9);
      this.fan.rotation.set(0, -a, Math.sin(time * 18) * 0.4);
      this.fan.scale.setScalar(st.fan < 2 && Math.sin(time * 20) > 0 ? 0.001 : 0.8);   // clignote avant de disparaître
    }
    this.shield.visible = this.charm.visible = !!st.shield;
    if (st.shield) {
      this.shield.position.copy(pos);
      this.shield.material.opacity = 0.16 + Math.sin(time * 5) * 0.06;
      this.charm.position.set(pos.x, pos.y + 1.2 + Math.sin(time * 3) * 0.08, pos.z);
      this.charm.rotation.y = time * 2;
    }
  }
}
