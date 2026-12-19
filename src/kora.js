// Kõra : un masque de papier washi sculpté, habité par une petite flamme d'esprit.
// Vu de dos pendant la course : l'intérieur du masque laqué vermillon et doré,
// le cœur lumineux, le cordon noué et un corps de bandelettes de papier (shide) que le vent emporte.
import * as THREE from 'three';
import { C } from './palette.js';
import { U } from './atmosphere.js';
import { paintSkin } from './skins.js';

// ---------- Textures peintes (papier washi, visage, laque) ----------
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }

// Fibres de papier : sert de couleur et de relief.
function washi(w, h, base, fiber) {
  const [c, g] = canvas(w, h);
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * w, y = Math.random() * h, a = Math.random() * Math.PI, l = 4 + Math.random() * 22;
    g.strokeStyle = fiber + (0.05 + Math.random() * 0.12).toFixed(2) + ')';
    g.lineWidth = 0.5 + Math.random();
    g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + Math.random() * 4, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  return [c, g];
}

// Visage peint (sur la face avant), en coordonnées UV planes du masque.
function faceCanvas() {
  const [c, g] = washi(512, 640, '#fbf6ec', 'rgba(170,150,120,');
  const cx = 256, cy = 320, s = 300;
  g.lineCap = 'round';
  // Marque au front
  g.fillStyle = '#c8301f';
  g.beginPath(); g.ellipse(cx, cy - s * 0.62, s * 0.07, s * 0.15, 0, 0, 7); g.fill();
  g.fillStyle = '#e0a83a';
  g.beginPath(); g.ellipse(cx, cy - s * 0.62, s * 0.025, s * 0.07, 0, 0, 7); g.fill();
  // Sourcils à l'encre
  g.strokeStyle = '#1d1a17'; g.lineWidth = s * 0.035;
  for (const k of [-1, 1]) {
    g.beginPath(); g.moveTo(cx + k * s * 0.1, cy - s * 0.3);
    g.quadraticCurveTo(cx + k * s * 0.25, cy - s * 0.42, cx + k * s * 0.42, cy - s * 0.3); g.stroke();
  }
  // Contour des yeux (les fentes sont découpées dans le masque)
  g.lineWidth = s * 0.03;
  for (const k of [-1, 1]) {
    g.beginPath(); g.moveTo(cx + k * s * 0.1, cy - s * 0.08);
    g.quadraticCurveTo(cx + k * s * 0.27, cy - s * 0.24, cx + k * s * 0.44, cy - s * 0.04); g.stroke();
  }
  // Joues et bouche
  const grd = (x, y, r) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(214,70,50,0.45)'); q.addColorStop(1, 'rgba(214,70,50,0)'); return q; };
  for (const k of [-1, 1]) { g.fillStyle = grd(cx + k * s * 0.36, cy + s * 0.2, s * 0.16); g.fillRect(0, 0, 512, 640); }
  g.strokeStyle = '#1d1a17'; g.lineWidth = s * 0.025;
  g.beginPath(); g.arc(cx, cy + s * 0.36, s * 0.07, 0.25, Math.PI - 0.25); g.stroke();
  g.fillStyle = '#c8301f';
  g.beginPath(); g.ellipse(cx, cy + s * 0.45, s * 0.035, s * 0.018, 0, 0, 7); g.fill();
  return c;
}

// Fentes des yeux : alpha (blanc = plein, noir = trou)
function eyeAlpha() {
  const [c, g] = canvas(256, 320);
  g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 320);
  const cx = 128, cy = 160, s = 150;
  g.fillStyle = '#000';
  for (const k of [-1, 1]) {
    g.beginPath();
    g.moveTo(cx + k * s * 0.12, cy - s * 0.07);
    g.quadraticCurveTo(cx + k * s * 0.27, cy - s * 0.21, cx + k * s * 0.42, cy - s * 0.04);
    g.quadraticCurveTo(cx + k * s * 0.27, cy - s * 0.12, cx + k * s * 0.12, cy - s * 0.07);
    g.fill();
  }
  return c;
}

// Laque intérieure : vermillon profond, motif de nuages dorés (kumo)
function lacquerCanvas() {
  const [c, g] = canvas(256, 320);
  const grd = g.createRadialGradient(128, 150, 10, 128, 160, 190);
  grd.addColorStop(0, '#b3301c'); grd.addColorStop(1, '#4a0c06');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 320);
  g.strokeStyle = 'rgba(232,184,90,0.9)'; g.lineWidth = 3;
  for (let i = 0; i < 7; i++) {
    const x = 40 + Math.random() * 176, y = 50 + Math.random() * 220, r = 10 + Math.random() * 14;
    g.beginPath();
    for (let j = 0; j < 3; j++) g.arc(x + j * r * 0.9, y - (j % 2) * r * 0.5, r * (j === 1 ? 1 : 0.7), Math.PI, 0);
    g.stroke();
  }
  g.strokeStyle = '#e8b85a'; g.lineWidth = 6;
  g.beginPath(); g.ellipse(128, 160, 124, 156, 0, 0, 7); g.stroke();   // liseré d'or sur le bord
  return c;
}

// ---------- Petites bulles d'émotion (au-dessus de la tête, visibles de dos comme de face) ----------
// joy : yeux plissés et grand sourire ; fear : yeux ronds et goutte de sueur ; dizzy : yeux en spirale ;
// wow : yeux en étoile et bouche ronde.
function emoteCanvas(kind) {
  const [c, g] = canvas(128, 128);
  g.fillStyle = '#fbf6ec'; g.strokeStyle = '#1d1a17'; g.lineWidth = 5; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.arc(64, 62, 52, 0, 7); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(52, 112); g.lineTo(64, 126); g.lineTo(72, 111); g.fill();   // pointe de la bulle
  g.lineWidth = 5.5;
  const cheeks = (a) => { g.fillStyle = `rgba(214,70,50,${a})`; for (const x of [34, 94]) { g.beginPath(); g.ellipse(x, 72, 10, 6, 0, 0, 7); g.fill(); } };
  if (kind === 'joy') {
    for (const x of [44, 84]) { g.beginPath(); g.arc(x, 56, 10, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
    g.fillStyle = '#c8301f'; g.beginPath(); g.arc(64, 70, 18, 0.1, Math.PI - 0.1); g.closePath(); g.fill(); g.stroke();
    cheeks(0.5);
  } else if (kind === 'fear') {
    for (const x of [44, 84]) { g.beginPath(); g.arc(x, 52, 11, 0, 7); g.fillStyle = '#fff'; g.fill(); g.stroke(); g.fillStyle = '#1d1a17'; g.beginPath(); g.arc(x, 54, 4, 0, 7); g.fill(); }
    g.beginPath(); g.moveTo(46, 84); for (let i = 1; i <= 6; i++) g.lineTo(46 + i * 6, 84 + (i % 2 ? -5 : 0)); g.stroke();
    g.fillStyle = '#6ab4ff'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(104, 20); g.quadraticCurveTo(118, 40, 104, 46); g.quadraticCurveTo(92, 40, 104, 20); g.fill(); g.stroke();
  } else if (kind === 'dizzy') {
    g.lineWidth = 4;
    for (const x of [44, 84]) { g.beginPath(); for (let a = 0; a < 14; a += 0.3) g.lineTo(x + Math.cos(a) * a * 0.85, 54 + Math.sin(a) * a * 0.85); g.stroke(); }
    g.lineWidth = 5; g.beginPath(); g.moveTo(48, 88); g.quadraticCurveTo(56, 80, 64, 88); g.quadraticCurveTo(72, 96, 80, 88); g.stroke();
  } else {   // wow
    g.fillStyle = '#e8b030';
    for (const x of [44, 84]) {
      g.beginPath();
      for (let i = 0; i < 10; i++) { const r = i % 2 ? 5 : 13, a = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(x + Math.cos(a) * r, 54 + Math.sin(a) * r); }
      g.closePath(); g.fill(); g.lineWidth = 3; g.stroke();
    }
    g.lineWidth = 5; g.fillStyle = '#c8301f'; g.beginPath(); g.ellipse(64, 84, 9, 11, 0, 0, 7); g.fill(); g.stroke();
    cheeks(0.4);
  }
  return c;
}

// ---------- Géométrie du masque ----------
// Grille polaire sur une ellipse : surface bombée, nez, arcades, pommettes, orbites.
const MA = 0.5, MB = 0.68;
function relief(x, y) {
  const r2 = (x / MA) ** 2 + (y / MB) ** 2;
  let z = 0.24 * Math.sqrt(Math.max(0, 1 - r2));
  const gauss = (dx, dy, sx, sy) => Math.exp(-((dx / sx) ** 2) - ((dy / sy) ** 2));
  z += 0.075 * gauss(x, y + 0.02, 0.045, 0.16);                          // nez
  z += 0.02 * (gauss(x - 0.16, y - 0.12, 0.12, 0.04) + gauss(x + 0.16, y - 0.12, 0.12, 0.04)); // arcades
  z -= 0.03 * (gauss(x - 0.15, y - 0.03, 0.09, 0.05) + gauss(x + 0.15, y - 0.03, 0.09, 0.05)); // orbites
  z += 0.03 * (gauss(x - 0.2, y + 0.16, 0.1, 0.08) + gauss(x + 0.2, y + 0.16, 0.1, 0.08));     // pommettes
  z += 0.015 * gauss(x, y + 0.34, 0.1, 0.05);                            // menton
  return z;
}

function maskGeometry(rings = 22, segs = 56, thick = 0.035) {
  const pos = [], uv = [], idx = [];
  for (const side of [0, 1]) {   // face avant (le visage regarde vers −z) puis face arrière
    for (let i = 0; i <= rings; i++) {
      const r = i / rings;
      for (let j = 0; j <= segs; j++) {
        const a = j / segs * Math.PI * 2, x = MA * r * Math.cos(a), y = MB * r * Math.sin(a);
        pos.push(x, y, -relief(x, y) + (side ? thick + 0.05 * r * r : 0));
        uv.push(0.5 + x / (2 * MA), 0.5 + y / (2 * MB));
      }
    }
  }
  const row = segs + 1, half = (rings + 1) * row;
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
    const a = i * row + j, b = a + row;
    idx.push(a, a + 1, b, a + 1, b + 1, b);
  }
  const n0 = idx.length;
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
    const a = half + i * row + j, b = a + row;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const o = rings * row;   // tranche (bord du masque), rattachée à la laque
  for (let j = 0; j < segs; j++) {
    const a = o + j, b = half + o + j;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.addGroup(0, n0, 0);
  geo.addGroup(n0, idx.length - n0, 1);
  geo.computeVertexNormals();
  return geo;
}

// ---------- Bandelettes de papier et rubans (Verlet) ----------
class Ribbon {
  // material partagé ; width(t) : largeur selon la position le long du ruban (0 → 1)
  constructor(parent, material, n, seg, width) {
    this.n = n; this.seg = seg; this.width = width;
    this.p = Array.from({ length: n }, () => new THREE.Vector3());
    this.o = Array.from({ length: n }, () => new THREE.Vector3());
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3));
    const uv = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) uv.set([0, 1 - i / (n - 1), 1, 1 - i / (n - 1)], i * 4);
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const idx = [];
    for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    geo.setIndex(idx);
    this.mesh = new THREE.Mesh(geo, material);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    parent.add(this.mesh);
    this._t = new THREE.Vector3(); this._side = new THREE.Vector3(); this._d = new THREE.Vector3();
  }

  reset(anchor) {
    this.p.forEach((v, i) => v.copy(anchor).add(new THREE.Vector3(0, -i * 0.05, i * 0.01)));
    this.o.forEach((v, i) => v.copy(this.p[i]));
  }

  // wind : accélération du vent relatif (l'air qui file vers l'arrière quand Kõra avance).
  update(anchor, dt, time, phase, wind, flutterK = 1) {
    const { p, o, seg } = this;
    p[0].copy(anchor); o[0].copy(anchor);
    const k = dt * dt;
    for (let i = 1; i < p.length; i++) {
      const vx = (p[i].x - o[i].x) * 0.82, vy = (p[i].y - o[i].y) * 0.82, vz = (p[i].z - o[i].z) * 0.82;
      o[i].copy(p[i]);
      const sway = Math.sin(time * 6 + i * 0.5 + phase) * 6;
      p[i].x += vx + (wind.x + sway * wind.z * 0.05) * k;
      p[i].y += vy + (wind.y - 3) * k;
      p[i].z += vz + (wind.z - sway * wind.x * 0.05) * k;
    }
    for (let it = 0; it < 4; it++) {
      for (let i = 1; i < p.length; i++) {
        const d = this._d.subVectors(p[i], p[i - 1]);
        const len = d.length() || 1;
        p[i].addScaledVector(d, -(len - seg) / len);
      }
    }
    const pos = this.mesh.geometry.attributes.position;
    for (let i = 0; i < p.length; i++) {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)];
      this._t.subVectors(b, a).normalize();
      this._side.set(0, 1, 0).cross(this._t).normalize();
      this._side.y += Math.sin(time * 14 + i * 0.7 + phase) * 0.6 * flutterK;
      this._side.normalize().multiplyScalar(this.width(i / (p.length - 1)) * 0.5);
      pos.setXYZ(i * 2, p[i].x + this._side.x, p[i].y + this._side.y, p[i].z + this._side.z);
      pos.setXYZ(i * 2 + 1, p[i].x - this._side.x, p[i].y - this._side.y, p[i].z - this._side.z);
    }
    pos.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
}

// Bandelette shide : papier plié en zigzag (alpha découpé)
function shideCanvas() {
  const [c, g] = washi(64, 256, '#fffaf0', 'rgba(160,140,110,');
  const img = g.getImageData(0, 0, 64, 256);
  const out = g.createImageData(64, 256);
  for (let y = 0; y < 256; y++) {
    const off = Math.floor(y / 42) % 2 ? 0 : 24;
    const shade = (y % 42) < 3 ? 0.8 : 1;   // pli
    for (let x = 0; x < 64; x++) {
      const i = (y * 64 + x) * 4;
      out.data[i] = img.data[i] * shade; out.data[i + 1] = img.data[i + 1] * shade; out.data[i + 2] = img.data[i + 2] * shade;
      out.data[i + 3] = x >= off && x < off + 40 ? 255 : 0;
    }
  }
  g.putImageData(out, 0, 0);
  return c;
}

export class Kora {
  constructor(scene) {
    this.root = new THREE.Group();   // position + orientation de course
    this.body = new THREE.Group();   // animations (inclinaison, écrasement)
    this.root.add(this.body);
    scene.add(this.root);

    // Masque
    const faceTex = new THREE.CanvasTexture(faceCanvas()); faceTex.colorSpace = THREE.SRGBColorSpace; faceTex.anisotropy = 4;
    const [fib] = washi(256, 256, '#808080', 'rgba(255,255,255,');
    const bump = new THREE.CanvasTexture(fib);
    const alpha = new THREE.CanvasTexture(eyeAlpha());
    const lacTex = new THREE.CanvasTexture(lacquerCanvas()); lacTex.colorSpace = THREE.SRGBColorSpace;
    const front = new THREE.MeshStandardMaterial({ map: faceTex, bumpMap: bump, bumpScale: 0.6, roughness: 0.82, alphaMap: alpha, alphaTest: 0.5 });
    const back = new THREE.MeshPhysicalMaterial({ map: lacTex, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12, alphaMap: alpha, alphaTest: 0.5 });
    const mask = new THREE.Mesh(maskGeometry(), [front, back]);
    this.mask = mask;
    this.bump = bump;
    this.original = [front, back];
    mask.castShadow = true;
    mask.position.y = 0.05;
    this.body.add(mask);

    // Cœur d'esprit : une petite flamme qui brille à travers les yeux et dans le creux du masque
    this.core = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd9a0).multiplyScalar(2.2) }));
    this.core.position.set(0, 0.07, 0.03);
    this.body.add(this.core);
    this.coreLight = new THREE.PointLight(0xffb070, 0.5, 1.6, 2);
    this.coreLight.position.set(0, 0.07, 0.2);
    this.body.add(this.coreLight);

    // Cordon laqué, nœud et gland doré (côté caméra)
    const red = new THREE.MeshStandardMaterial({ color: C.vermilion, roughness: 0.45 });
    const cord = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.03, 8, 48, Math.PI), red);
    cord.position.set(0, 0.17, 0.02);
    cord.rotation.x = Math.PI / 2;
    cord.scale.set(1.08, 0.62, 1);
    const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.06, 0.025, 48, 8, 2, 3), red);
    knot.position.set(0, 0.17, 0.3);
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 12), new THREE.MeshStandardMaterial({ color: 0xe0b04a, roughness: 0.35, metalness: 0.6 }));
    tassel.position.set(0, 0.05, 0.31);
    for (const m of [cord, knot, tassel]) m.castShadow = true;
    this.body.add(cord, knot, tassel);
    this.knot = knot;
    this.red = red;

    // Ombre de contact douce (complète l'ombre portée du soleil)
    const [sc, sg] = canvas(64, 64);
    const grd = sg.createRadialGradient(32, 32, 2, 32, 32, 30);
    grd.addColorStop(0, 'rgba(29,26,23,0.35)'); grd.addColorStop(1, 'rgba(29,26,23,0)');
    sg.fillStyle = grd; sg.fillRect(0, 0, 64, 64);
    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 1.1),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false })
    );
    this.shadow.rotation.x = -Math.PI / 2;
    scene.add(this.shadow);

    // Corps : bandelettes de papier shide et deux rubans vermillon
    const shideTex = new THREE.CanvasTexture(shideCanvas()); shideTex.colorSpace = THREE.SRGBColorSpace;
    const shideMat = new THREE.MeshStandardMaterial({ map: shideTex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9, emissive: 0x3a2a20 });
    const ribbonMat = new THREE.MeshStandardMaterial({ color: C.vermilion, side: THREE.DoubleSide, roughness: 0.55, emissive: 0x2a0500 });
    this.shide = [];
    this.shideAnchors = [];
    // Deux paires de bandelettes sur les côtés du masque : elles s'ouvrent comme des manches dans le vent.
    for (const [x, y] of [[-0.46, 0.1], [-0.4, -0.22], [0.46, 0.1], [0.4, -0.22]]) {
      this.shideAnchors.push(new THREE.Vector3(x, y, 0.06));
      this.shide.push(new Ribbon(scene, shideMat, 7, 0.16, (t) => 0.19 * (1 - t * 0.3)));
    }
    this.ribbonMat = ribbonMat;
    this.ribbons = [
      new Ribbon(scene, ribbonMat, 13, 0.19, (t) => 0.15 * (1 - t * 0.45)),
      new Ribbon(scene, ribbonMat, 11, 0.19, (t) => 0.12 * (1 - t * 0.45)),
    ];
    this._wind = new THREE.Vector3();
    this._a = new THREE.Vector3();
    this.fx = new SkinFX(scene, this.body);
    this.skinCache = new Map();
    this.skin = null;
    // Émotions : bulle au-dessus de la tête + petit mouvement (saut de joie, tremblement de peur)
    this.emote = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    this.emote.renderOrder = 10;
    this.emote.scale.setScalar(0.001);
    this.root.add(this.emote);
    this.emoteTex = {};
    this.mood = null; this.moodT = 0; this.moodDur = 0;
    this.reset();
  }

  // kind : 'joy' | 'fear' | 'dizzy' | 'wow' ; dur : durée en secondes
  express(kind, dur = 1.2) {
    if (this.mood === kind && this.moodT < this.moodDur * 0.5) return;
    if (!this.emoteTex[kind]) { const t = new THREE.CanvasTexture(emoteCanvas(kind)); t.colorSpace = THREE.SRGBColorSpace; this.emoteTex[kind] = t; }
    this.emote.material.map = this.emoteTex[kind];
    this.emote.material.needsUpdate = true;
    this.mood = kind; this.moodT = 0; this.moodDur = dur;
  }
  get feeling() { return this.moodT < this.moodDur ? this.mood : null; }
  calm() { this.moodT = this.moodDur = 0; this.emote.scale.setScalar(0.001); }

  // Change de masque : textures, couleur des rubans, lueur du cœur et effet légendaire.
  setSkin(skin) {
    if (this.skin === skin) return;
    this.skin = skin;
    if (skin.id === 'kora') {
      this.mask.material = this.original;
      this.red.color.set(C.vermilion); this.ribbonMat.color.set(C.vermilion);
      this.core.material.color.set(0xffd9a0).multiplyScalar(2.2); this.coreLight.color.set(0xffb070);
    } else {
      this.mask.material = this._skinMaterials(skin);
      this.red.color.set(skin.ribbon); this.ribbonMat.color.set(skin.ribbon);
      const core = skin.core ?? 0xffd9a0;
      this.core.material.color.set(core).multiplyScalar(2.2); this.coreLight.color.set(core);
    }
    this.fx.set(skin);
  }

  _skinMaterials(skin) {
    let m = this.skinCache.get(skin.id);
    if (m) { this.skinCache.delete(skin.id); this.skinCache.set(skin.id, m); return m; }
    const c = paintSkin(skin);
    const tex = (cv, srgb = true) => { const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
    const front = new THREE.MeshStandardMaterial({
      map: tex(c.front), bumpMap: this.bump, bumpScale: 0.25, roughness: 0.5,
      emissive: 0xffffff, emissiveMap: tex(c.emissive), emissiveIntensity: c.glow ? 1 : 0.6,
    });
    const back = new THREE.MeshPhysicalMaterial({
      map: tex(c.back), roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.15,
      emissive: 0xffffff, emissiveMap: tex(c.emissiveBack), emissiveIntensity: c.glow ? 1 : 0,
    });
    m = [front, back];
    m.glow = c.glow;
    this.skinCache.set(skin.id, m);
    // Garde au plus quatre masques en mémoire (aperçus de la boutique).
    for (const [id, old] of this.skinCache) {
      if (this.skinCache.size <= 4) break;
      if (old === this.mask.material) continue;
      old.forEach((mt) => { mt.map.dispose(); mt.emissiveMap.dispose(); mt.dispose(); });
      this.skinCache.delete(id);
    }
    return m;
  }

  anchor(i, out) {
    return this.knot.getWorldPosition(out).add(
      new THREE.Vector3(i ? 0.05 : -0.05, -0.02, 0).applyQuaternion(this.root.quaternion)
    );
  }

  shideAnchor(i, out) { return out.copy(this.shideAnchors[i]).applyMatrix4(this.body.matrixWorld); }

  reset() {
    this.root.updateMatrixWorld(true);
    this.ribbons.forEach((r, i) => r.reset(this.anchor(i, this._a)));
    this.shide.forEach((r, i) => r.reset(this.shideAnchor(i, this._a)));
  }

  // pose : { roll, pitch, squash, faceCamera, speed }
  update(dt, time, pose) {
    const b = this.body;
    b.rotation.z += ((pose.roll || 0) - b.rotation.z) * Math.min(1, dt * 10);
    b.rotation.x += ((pose.pitch || 0) - b.rotation.x) * Math.min(1, dt * 10);
    if (pose.spin != null) {   // aperçu de la boutique : rejoint l'angle demandé en douceur
      const d = THREE.MathUtils.euclideanModulo(pose.spin - b.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
      b.rotation.y += d * Math.min(1, dt * 7);
    }
    else {
      const targetYaw = pose.faceCamera ? Math.PI : 0;
      b.rotation.y = THREE.MathUtils.euclideanModulo(b.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
      b.rotation.y += (targetYaw - b.rotation.y) * Math.min(1, dt * 4);
    }
    const sq = pose.squash || 1;
    b.scale.y += (sq - b.scale.y) * Math.min(1, dt * 14);
    b.scale.x = b.scale.z = 1 + (1 - b.scale.y) * 0.5;
    b.position.y = Math.sin(time * 5) * 0.06;
    // Émotion en cours
    this.moodT += dt;
    const mood = this.feeling, mt = this.moodT, md = this.moodDur;
    b.position.x = mood === 'fear' ? Math.sin(time * 70) * 0.025 : 0;
    if (mood === 'joy' || mood === 'wow') b.position.y += Math.abs(Math.sin(mt * 13)) * 0.13 * Math.max(0, 1 - mt / md);
    if (mood) {
      const pop = mt < 0.18 ? Math.sin(mt / 0.18 * Math.PI * 0.75) / Math.sin(Math.PI * 0.75) : mt > md - 0.22 ? Math.max(0.001, (md - mt) / 0.22) : 1;
      this.emote.scale.setScalar(0.62 * Math.min(1.25, pop));
      this.emote.position.set(0.32, 0.78 + Math.sin(time * 4) * 0.03, 0);
    } else this.emote.scale.setScalar(0.001);
    // La flamme intérieure respire
    const flick = 1 + Math.sin(time * 9) * 0.08 + Math.sin(time * 23) * 0.05;
    this.core.scale.setScalar(flick);
    this.coreLight.intensity = 0.5 * flick;
    const mm = this.mask.material;
    if (mm.glow) mm[0].emissiveIntensity = mm[1].emissiveIntensity = 0.85 + Math.sin(time * 3.1) * 0.25 + Math.sin(time * 7.3) * 0.08;
    this.root.updateMatrixWorld(true);
    this.fx.update(dt, time, pose.speed || 0, this.root.rotation.y);
    // Vent relatif : vers l'arrière de Kõra, plus fort quand il va vite, avec une légère portance.
    const yaw = this.root.rotation.y, v = (pose.speed || 0) * 6 + 30;
    this.ribbons.forEach((r, i) => {
      const side = (i ? 1 : -1) * 9;
      this._wind.set(Math.sin(yaw) * v + Math.cos(yaw) * side, 4, Math.cos(yaw) * v - Math.sin(yaw) * side);
      r.update(this.anchor(i, this._a), dt, time, i * 1.9, this._wind);
    });
    this.shide.forEach((r, i) => {
      const side = (i < 2 ? -1 : 1) * (22 + (i % 2) * 10);
      this._wind.set(Math.sin(yaw) * v * 0.7 + Math.cos(yaw) * side, 6 - (i % 2) * 6, Math.cos(yaw) * v * 0.7 - Math.sin(yaw) * side);
      r.update(this.shideAnchor(i, this._a), dt, time, i * 1.3, this._wind, 0.35);
    });
  }

  // Gerbe d'éclats autour du masque (achat d'un masque légendaire).
  celebrate() { this.fx.celebrate(); }

  setShadow(x, z, visible, height, groundY = 0) {
    this.shadow.visible = visible;
    this.shadow.position.set(x, groundY + 0.02, z);
    const s = Math.max(0.4, 1.1 - height * 0.25);
    this.shadow.scale.set(s, s, s);
  }
}

// ---------- Effets des masques légendaires : aura et particules légères ----------
function spriteCanvas(kind) {
  const [c, g] = canvas(64, 64);
  if (kind === 'aura') {
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,0)'); grd.addColorStop(0.55, 'rgba(255,255,255,0.05)');
    grd.addColorStop(0.74, 'rgba(255,255,255,0.75)'); grd.addColorStop(0.86, 'rgba(255,255,255,0.25)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  } else if (kind === 'feathers') {
    g.translate(32, 32); g.rotate(-0.6);
    const grd = g.createLinearGradient(0, -28, 0, 28);
    grd.addColorStop(0, '#ffffff'); grd.addColorStop(1, '#d8c2ff');
    g.fillStyle = grd;
    g.beginPath(); g.moveTo(0, -28); g.bezierCurveTo(13, -14, 12, 14, 0, 26); g.bezierCurveTo(-12, 14, -13, -14, 0, -28); g.fill();
    g.strokeStyle = 'rgba(120,80,190,.8)'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(0, -24); g.lineTo(0, 30); g.stroke();
    g.lineWidth = 0.8;
    for (let y = -18; y < 20; y += 5) { g.beginPath(); g.moveTo(0, y); g.lineTo(-9, y - 4); g.moveTo(0, y); g.lineTo(9, y - 4); g.stroke(); }
  } else if (kind === 'frost') {
    g.translate(32, 32);
    const grd = g.createRadialGradient(0, 0, 0, 0, 0, 30);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.2, 'rgba(200,240,255,.6)'); grd.addColorStop(1, 'rgba(160,220,255,0)');
    g.fillStyle = grd; g.fillRect(-32, -32, 64, 64);
    g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 2.2; g.lineCap = 'round';
    for (let i = 0; i < 3; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(-26, 0); g.lineTo(26, 0); g.stroke(); }
  } else {
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 30);
    grd.addColorStop(0, 'rgba(255,250,220,1)'); grd.addColorStop(0.25, 'rgba(255,190,90,.9)'); grd.addColorStop(1, 'rgba(255,80,20,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const FX_KIND = {
  feathers: { n: 14, life: [1.6, 2.4], size: [0.22, 0.32], additive: false, rate: 5 },
  frost: { n: 26, life: [0.7, 1.2], size: [0.12, 0.24], additive: true, rate: 16 },
  embers: { n: 30, life: [0.8, 1.4], size: [0.08, 0.17], additive: true, rate: 20 },
};

class SkinFX {
  constructor(scene, body) {
    this.body = body;
    this.aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: spriteCanvas('aura'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.aura.scale.set(1.6, 2.05, 1);
    this.aura.position.set(0, 0.05, 0.05);
    this.aura.visible = false;
    body.add(this.aura);
    const N = 48;
    this.pos = new Float32Array(N * 3); this.data = new Float32Array(N * 2);   // data : taille, opacité
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('aData', new THREE.BufferAttribute(this.data, 2));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: null }, uScale: U.uPointScale, uColor: { value: new THREE.Color() } },
      vertexShader: `attribute vec2 aData; varying float vA; varying float vR; uniform float uScale;
        void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
          gl_PointSize = aData.x * uScale / -mv.z; vA = aData.y; vR = fract(float(gl_VertexID) * 0.618) * 6.28; }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 uColor; varying float vA; varying float vR;
        void main() { vec2 p = gl_PointCoord - 0.5; float c = cos(vR), s = sin(vR);
          vec4 t = texture2D(map, vec2(c * p.x - s * p.y, s * p.x + c * p.y) + 0.5);
          gl_FragColor = vec4(t.rgb * uColor, t.a * vA); if (gl_FragColor.a < 0.01) discard; }`,
      transparent: true, depthWrite: false,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
    this.p = Array.from({ length: N }, () => ({ life: 0, max: 1, size: 0, v: new THREE.Vector3() }));
    this.maps = {};
    this.kind = null; this.acc = 0; this.next = 0; this.burst = 0;
    this._o = new THREE.Vector3();
  }

  set(skin) {
    this.kind = skin.fx ? FX_KIND[skin.fx] : null;
    this.name = skin.fx;
    this.aura.visible = this.points.visible = !!this.kind;
    if (!this.kind) return;
    this.aura.material.color.set(skin.aura);
    this.maps[skin.fx] ||= spriteCanvas(skin.fx);
    this.mat.uniforms.map.value = this.maps[skin.fx];
    this.mat.uniforms.uColor.value.set(skin.fx === 'feathers' ? 0xffffff : skin.aura).lerp(new THREE.Color(1, 1, 1), 0.45);
    this.mat.blending = this.kind.additive ? THREE.AdditiveBlending : THREE.NormalBlending;
    this.mat.needsUpdate = true;
    this.p.forEach((q) => { q.life = 0; });
  }

  celebrate() { this.burst = 1.2; }

  _emit(o, yaw, speed) {
    const i = this.next, q = this.p[i]; this.next = (i + 1) % this.p.length;
    const k = this.kind, r = (a, b) => a + Math.random() * (b - a);
    q.max = q.life = r(...k.life); q.size = r(...k.size);
    const a = Math.random() * Math.PI * 2, rad = r(0.35, 0.6);
    const x = Math.cos(a) * rad, y = Math.sin(a) * rad * 1.25;
    // Autour du masque, dans son plan.
    const lx = Math.cos(yaw) * x, lz = -Math.sin(yaw) * x;
    this.pos.set([o.x + lx, o.y + y + 0.05, o.z + lz], i * 3);
    // Les particules restent en arrière quand Kõra file : elles tracent une traînée.
    const back = speed * 0.35;
    q.v.set(Math.sin(yaw) * back + lx * 0.8, 0, Math.cos(yaw) * back + lz * 0.8);
    if (this.name === 'feathers') q.v.y = r(-0.5, 0.1);
    else if (this.name === 'frost') q.v.y = r(-0.1, 0.4);
    else q.v.y = r(0.8, 1.8);
    if (this.burst > 0) q.v.multiplyScalar(1.5).add(new THREE.Vector3(x, y, 0).multiplyScalar(2.5));
  }

  update(dt, time, speed, yaw) {
    if (!this.kind) return;
    const pulse = 0.75 + Math.sin(time * 2.4) * 0.15 + Math.sin(time * 6.1) * 0.05;
    this.aura.material.opacity = pulse + this.burst * 0.5;
    const o = this.body.getWorldPosition(this._o);
    this.burst = Math.max(0, this.burst - dt);
    this.acc += dt * this.kind.rate * (this.burst > 0 ? 6 : 1);
    while (this.acc >= 1) { this.acc -= 1; this._emit(o, yaw, speed); }
    this.p.forEach((q, i) => {
      if (q.life <= 0) { this.data[i * 2 + 1] = 0; return; }
      q.life -= dt;
      const t = 1 - q.life / q.max;
      if (this.name === 'feathers') { this.pos[i * 3] += Math.sin(time * 3 + i) * dt * 0.4; }
      this.pos[i * 3] += q.v.x * dt; this.pos[i * 3 + 1] += q.v.y * dt; this.pos[i * 3 + 2] += q.v.z * dt;
      const fade = Math.min(1, t * 6) * Math.min(1, (1 - t) * 3);
      const tw = this.name === 'frost' ? 0.6 + 0.4 * Math.sin(time * 20 + i * 3) : 1;
      this.data[i * 2] = q.size * (this.name === 'embers' ? 1 - t * 0.6 : 1);
      this.data[i * 2 + 1] = fade * tw;
    });
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.aData.needsUpdate = true;
  }
}
