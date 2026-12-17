// Kõra en 3D : un masque de papier vu de dos pendant la course (le visage regarde la route),
// noué par un cordon vermillon dont les deux rubans flottent derrière lui.
import * as THREE from 'three';
import { C } from './palette.js';

// Visage dessiné sur une texture (yeux en fente, marque au front, joues, bouche).
function faceTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 360;
  const g = c.getContext('2d');
  const cx = 128, s = 150; // s ≈ demi-hauteur du masque en pixels
  g.lineCap = 'round';
  g.fillStyle = '#d23a26';
  g.beginPath(); g.ellipse(cx, 180 - s * 0.55, s * 0.09, s * 0.17, 0, 0, 7); g.fill();
  g.strokeStyle = '#1d1a17'; g.lineWidth = s * 0.1;
  for (const k of [-1, 1]) {
    g.beginPath();
    g.moveTo(cx + k * s * 0.15, 180 - s * 0.1);
    g.quadraticCurveTo(cx + k * s * 0.3, 180 - s * 0.24, cx + k * s * 0.45, 180 - s * 0.05);
    g.stroke();
  }
  g.fillStyle = 'rgba(210,58,38,0.35)';
  for (const k of [-1, 1]) {
    g.beginPath(); g.ellipse(cx + k * s * 0.38, 180 + s * 0.22, s * 0.12, s * 0.07, 0, 0, 7); g.fill();
  }
  g.lineWidth = s * 0.06;
  g.beginPath(); g.arc(cx, 180 + s * 0.4, s * 0.08, 0.2, Math.PI - 0.2); g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Ruban simulé (intégration de Verlet) et dessiné comme une bande plate.
class Ribbon {
  constructor(scene, n = 14, seg = 0.2, width = 0.16) {
    this.n = n; this.seg = seg; this.width = width;
    this.p = Array.from({ length: n }, () => new THREE.Vector3());
    this.o = Array.from({ length: n }, () => new THREE.Vector3());
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3));
    const idx = [];
    for (let i = 0; i < n - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    geo.setIndex(idx);
    this.mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: C.vermilion, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this._t = new THREE.Vector3(); this._side = new THREE.Vector3(); this._d = new THREE.Vector3();
  }

  reset(anchor) {
    this.p.forEach((v, i) => v.copy(anchor).add(new THREE.Vector3(0, -i * 0.05, i * 0.01)));
    this.o.forEach((v, i) => v.copy(this.p[i]));
  }

  // wind : accélération du vent relatif (l'air qui file vers l'arrière quand Kõra avance).
  update(anchor, dt, time, phase, wind) {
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
    for (let k = 0; k < 4; k++) {
      for (let i = 1; i < p.length; i++) {
        const d = this._d.subVectors(p[i], p[i - 1]);
        const len = d.length() || 1;
        p[i].addScaledVector(d, -(len - seg) / len);
      }
    }
    // Construit la bande
    const pos = this.mesh.geometry.attributes.position;
    for (let i = 0; i < p.length; i++) {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)];
      this._t.subVectors(b, a).normalize();
      this._side.set(0, 1, 0).cross(this._t).normalize();
      const flutter = Math.sin(time * 14 + i * 0.7 + phase) * 0.6;
      this._side.y += flutter;
      this._side.normalize().multiplyScalar(this.width * 0.5 * (1 - i / p.length * 0.4));
      pos.setXYZ(i * 2, p[i].x + this._side.x, p[i].y + this._side.y, p[i].z + this._side.z);
      pos.setXYZ(i * 2 + 1, p[i].x - this._side.x, p[i].y - this._side.y, p[i].z - this._side.z);
    }
    pos.needsUpdate = true;
  }
}

export class Kora {
  constructor(scene) {
    this.root = new THREE.Group();   // position + orientation de course
    this.body = new THREE.Group();   // animations (inclinaison, écrasement)
    this.root.add(this.body);
    scene.add(this.root);

    const sphere = new THREE.SphereGeometry(1, 32, 20);
    const mask = new THREE.Mesh(sphere, new THREE.MeshLambertMaterial({ color: C.mask }));
    mask.scale.set(0.5, 0.7, 0.24);
    const outline = new THREE.Mesh(sphere, new THREE.MeshBasicMaterial({ color: C.ink, side: THREE.BackSide }));
    outline.scale.set(0.56, 0.76, 0.28);
    this.body.add(outline, mask);

    // Visage vers l'avant (−z local)
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(0.96, 1.35),
      new THREE.MeshBasicMaterial({ map: faceTexture(), transparent: true, depthWrite: false })
    );
    face.position.z = -0.245;
    face.rotation.y = Math.PI;
    this.body.add(face);

    // Cordon et nœud à l'arrière (+z local, côté caméra)
    const red = new THREE.MeshLambertMaterial({ color: C.vermilion });
    const cord = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.035, 6, 32, Math.PI), red);
    cord.position.set(0, 0.12, 0.02);
    cord.rotation.x = Math.PI / 2;
    cord.scale.set(1.05, 0.52, 1);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), red);
    knot.position.set(0, 0.12, 0.27);
    this.body.add(cord, knot);
    this.knot = knot;

    // Ombre douce au sol
    const shadowTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d');
      const grd = g.createRadialGradient(32, 32, 2, 32, 32, 30);
      grd.addColorStop(0, 'rgba(29,26,23,0.45)'); grd.addColorStop(1, 'rgba(29,26,23,0)');
      g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(c);
    })();
    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 1.3),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
    );
    this.shadow.rotation.x = -Math.PI / 2;
    scene.add(this.shadow);

    this.ribbons = [new Ribbon(scene, 12, 0.19, 0.17), new Ribbon(scene, 10, 0.19, 0.14)];
    this._wind = new THREE.Vector3();
    this._a = new THREE.Vector3();
    this.reset();
  }

  anchor(i, out) {
    return this.knot.getWorldPosition(out).add(
      new THREE.Vector3(i ? 0.06 : -0.06, -0.02, 0).applyQuaternion(this.root.quaternion)
    );
  }

  reset() {
    this.root.updateMatrixWorld(true);
    this.ribbons.forEach((r, i) => r.reset(this.anchor(i, this._a)));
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
    this.root.updateMatrixWorld(true);
    // Vent relatif : vers l'arrière de Kõra, plus fort quand il va vite, avec une légère portance.
    const yaw = this.root.rotation.y, v = (pose.speed || 0) * 6 + 30;
    this.ribbons.forEach((r, i) => {
      const side = (i ? 1 : -1) * 9; // les deux rubans s'écartent un peu
      this._wind.set(Math.sin(yaw) * v + Math.cos(yaw) * side, 4, Math.cos(yaw) * v - Math.sin(yaw) * side);
      r.update(this.anchor(i, this._a), dt, time, i * 1.9, this._wind);
    });
  }

  setShadow(x, z, visible, height, groundY = 0) {
    this.shadow.visible = visible;
    this.shadow.position.set(x, groundY + 0.02, z);
    const s = Math.max(0.4, 1.1 - height * 0.25);
    this.shadow.scale.set(s, s, s);
  }
}
