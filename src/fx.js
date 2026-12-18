// Étincelles dorées, légères, quand Kõra ramasse une bobine de fil.
import * as THREE from 'three';
import { sparkMat } from './materials.js';

const rand = (a, b) => a + Math.random() * (b - a);

export class Sparkles {
  constructor(scene, n = 96) {
    this.n = n;
    this.pos = new Float32Array(n * 3);
    this.col = new Float32Array(n * 3);
    this.size = new Float32Array(n);
    this.p = Array.from({ length: n }, () => ({ life: 0, max: 1, base: 1, v: new THREE.Vector3() }));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    this.points = new THREE.Points(geo, sparkMat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 4;
    scene.add(this.points);
    this.next = 0;
  }

  _emit(at, vel, size, life, color) {
    const i = this.next; this.next = (this.next + 1) % this.n;
    const q = this.p[i];
    q.life = q.max = life; q.base = size; q.v.copy(vel);
    at.toArray(this.pos, i * 3);
    this.col[i * 3] = color.r; this.col[i * 3 + 1] = color.g; this.col[i * 3 + 2] = color.b;
  }

  burst(at) {
    const gold = new THREE.Color(0xffd27a), white = new THREE.Color(0xfff6e0);
    this._emit(at, new THREE.Vector3(), 1.6, 0.22, white);              // petit éclat central
    for (let i = 0; i < 7; i++) {
      const v = new THREE.Vector3(rand(-1, 1), rand(-0.3, 1), rand(-1, 1)).normalize().multiplyScalar(rand(1.5, 3));
      v.y += 1.2;
      this._emit(at, v, rand(0.35, 0.6), rand(0.35, 0.6), i % 3 ? gold : white);
    }
  }

  // Éclats colorés (papier déchiré, feuilles, échardes de bambou)
  puff(at, hex, n = 10) {
    const c = new THREE.Color(hex);
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(rand(-1, 1), rand(0, 1.2), rand(-1, 1)).normalize().multiplyScalar(rand(2, 4.5));
      this._emit(at, v, rand(0.35, 0.65), rand(0.4, 0.8), c);
    }
  }

  // Bouffée d'air et de poussière dorée quand Kõra se pose ou glisse
  dust(at, strength = 1) {
    const c = new THREE.Color(0xffe2b8).multiplyScalar(0.45);
    for (let i = 0; i < 8 * strength; i++) {
      const a = (i / 8) * Math.PI * 2 + rand(-0.3, 0.3);
      const v = new THREE.Vector3(Math.cos(a) * rand(1.5, 3), rand(0.2, 0.8), Math.sin(a) * rand(1.5, 3));
      this._emit(at, v, rand(0.5, 0.9), rand(0.25, 0.45), c);
    }
  }

  update(dt) {
    for (let i = 0; i < this.n; i++) {
      const q = this.p[i];
      if (q.life <= 0) { this.size[i] = 0; continue; }
      q.life -= dt;
      q.v.multiplyScalar(1 - dt * 3);
      this.pos[i * 3] += q.v.x * dt; this.pos[i * 3 + 1] += q.v.y * dt; this.pos[i * 3 + 2] += q.v.z * dt;
      const k = Math.max(0, q.life / q.max);
      // Scintillement : la taille pulse en s'éteignant
      this.size[i] = q.base * k * (0.75 + 0.25 * Math.sin(q.life * 60));
    }
    const a = this.points.geometry.attributes;
    a.position.needsUpdate = a.size.needsUpdate = a.aColor.needsUpdate = true;
  }
}

// Traînées de vent qui filent autour de la caméra : elles traduisent la vitesse.
export class WindStreaks {
  constructor(camera, n = 40) {
    this.n = n;
    this.s = Array.from({ length: n }, () => this._spawn({}, true));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    this.lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    }));
    this.lines.frustumCulled = false;
    this.lines.renderOrder = 5;
    camera.add(this.lines);
    this.color = new THREE.Color(0xfff1dc);
  }

  _spawn(q, anywhere = false) {
    // Jamais au centre de l'écran : la piste reste lisible.
    let x, y;
    do { x = rand(-6, 6); y = rand(-4, 4); } while (Math.abs(x) < 2.6 && Math.abs(y) < 2.2);
    return Object.assign(q, { x, y, z: anywhere ? rand(-34, -2) : rand(-34, -26), k: rand(0.5, 1) });
  }

  // speed : vitesse de course ; amount : 0 → 1
  update(dt, speed, amount, tint) {
    const pos = this.lines.geometry.attributes.position, col = this.lines.geometry.attributes.color;
    const len = 1.2 + speed * 0.12;
    if (tint) this.color.copy(tint);
    this.lines.visible = amount > 0.01;
    if (!this.lines.visible) return;
    this.s.forEach((q, i) => {
      q.z += speed * 1.6 * dt * q.k;
      if (q.z > -1) this._spawn(q);
      const fade = Math.min(1, (q.z + 34) / 6) * Math.min(1, -q.z / 4) * amount * q.k;
      pos.setXYZ(i * 2, q.x, q.y, q.z);
      pos.setXYZ(i * 2 + 1, q.x, q.y, q.z - len);
      col.setXYZ(i * 2, this.color.r * fade, this.color.g * fade, this.color.b * fade);
      col.setXYZ(i * 2 + 1, 0, 0, 0);
    });
    pos.needsUpdate = col.needsUpdate = true;
  }
}
