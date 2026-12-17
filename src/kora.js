// Kõra : un masque de papier washi sculpté, habité par une petite flamme d'esprit.
// Vu de dos pendant la course : l'intérieur du masque laqué vermillon et doré,
// le cœur lumineux, le cordon noué et un corps de bandelettes de papier (shide) que le vent emporte.
import * as THREE from 'three';
import { C } from './palette.js';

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
    this.ribbons = [
      new Ribbon(scene, ribbonMat, 13, 0.19, (t) => 0.15 * (1 - t * 0.45)),
      new Ribbon(scene, ribbonMat, 11, 0.19, (t) => 0.12 * (1 - t * 0.45)),
    ];
    this._wind = new THREE.Vector3();
    this._a = new THREE.Vector3();
    this.reset();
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
    const targetYaw = pose.faceCamera ? Math.PI : 0;
    b.rotation.y += (targetYaw - b.rotation.y) * Math.min(1, dt * 4);
    const sq = pose.squash || 1;
    b.scale.y += (sq - b.scale.y) * Math.min(1, dt * 14);
    b.scale.x = b.scale.z = 1 + (1 - b.scale.y) * 0.5;
    b.position.y = Math.sin(time * 5) * 0.06;
    // La flamme intérieure respire
    const flick = 1 + Math.sin(time * 9) * 0.08 + Math.sin(time * 23) * 0.05;
    this.core.scale.setScalar(flick);
    this.coreLight.intensity = 0.5 * flick;
    this.root.updateMatrixWorld(true);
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

  setShadow(x, z, visible, height, groundY = 0) {
    this.shadow.visible = visible;
    this.shadow.position.set(x, groundY + 0.02, z);
    const s = Math.max(0.4, 1.1 - height * 0.25);
    this.shadow.scale.set(s, s, s);
  }
}
