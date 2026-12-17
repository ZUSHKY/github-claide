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
