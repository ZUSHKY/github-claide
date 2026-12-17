// Vie dans le ciel : vols d'oiseaux à l'encre, grues blanches, et parfois un grand dragon coloré.
import * as THREE from 'three';

const rand = (a, b) => a + Math.random() * (b - a);
const UP = new THREE.Vector3(0, 1, 0);

// ---------- Oiseaux ----------
// Trois maillages instanciés (corps, aile gauche, aile droite) pour tous les oiseaux : 3 appels de dessin.
function wingGeometry(side) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, 0.35, 0, 0, -0.3, side * 1.3, 0, -0.15,
  ], 3));
  g.computeVertexNormals();
  return g;
}

export class Birds {
  constructor(scene, flocks = 4, perFlock = 7) {
    const n = flocks * perFlock;
    const body = new THREE.ConeGeometry(0.16, 0.9, 5).rotateX(Math.PI / 2); // pointe vers +z
    const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    this.body = new THREE.InstancedMesh(body, mat, n);
    this.wingL = new THREE.InstancedMesh(wingGeometry(-1), mat, n);
    this.wingR = new THREE.InstancedMesh(wingGeometry(1), mat, n);
    const ink = new THREE.Color(0x2a2622);
    for (const m of [this.body, this.wingL, this.wingR]) {
      m.frustumCulled = false;
      for (let i = 0; i < n; i++) m.setColorAt(i, ink); // couleurs par oiseau dès le départ
      scene.add(m);
    }
    this.flocks = Array.from({ length: flocks }, (_, f) => ({
      birds: Array.from({ length: perFlock }, (_, i) => ({ idx: f * perFlock + i, off: new THREE.Vector3(), ph: rand(0, 6) })),
      pos: new THREE.Vector3(), vel: new THREE.Vector3(), crane: false, scale: 1, alive: false, wait: rand(0, 8),
    }));
    this._m = new THREE.Matrix4(); this._w = new THREE.Matrix4(); this._q = new THREE.Quaternion();
    this._s = new THREE.Vector3(); this._p = new THREE.Vector3(); this._r = new THREE.Matrix4();
    this.hideAll();
  }

  hideAll() {
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.body.count; i++) for (const m of [this.body, this.wingL, this.wingR]) m.setMatrixAt(i, zero);
  }

  _spawn(f, cam, fwd) {
    const right = new THREE.Vector3().crossVectors(fwd, UP).normalize();
    const side = Math.random() < 0.5 ? -1 : 1;
    const dist = rand(45, 110);
    f.crane = Math.random() < 0.3;
    f.scale = f.crane ? 2.2 : 1;
    f.pos.copy(cam).addScaledVector(fwd, dist).addScaledVector(right, -side * rand(70, 110));
    f.pos.y = cam.y + (this.fish ? rand(-6, 14) : rand(6, 30));
    f.vel.copy(right).multiplyScalar(side * (f.crane ? 7 : 11)).addScaledVector(fwd, rand(-3, 3));
    // Formation en V (grues) ou nuée lâche (petits oiseaux)
    f.birds.forEach((b, i) => {
      const k = Math.ceil(i / 2) * (i % 2 ? 1 : -1);
      if (f.crane) b.off.set(k * 2.6, rand(-0.3, 0.3), -Math.abs(k) * 2.2);
      else b.off.set(rand(-5, 5), rand(-2, 2), rand(-5, 5));
      let c = f.crane ? (i % 2 ? 0xffffff : 0xf4f0ea) : 0x2a2622;
      if (this.fish) c = [0xff6a2a, 0xfff4ea, 0xe8402a, 0xffa040][i % 4];   // carpes koï
      const color = new THREE.Color(c);
      this.body.setColorAt(b.idx, f.crane && !this.fish ? new THREE.Color(0xf6f2ea) : color);
      this.wingL.setColorAt(b.idx, color); this.wingR.setColorAt(b.idx, color);
    });
    for (const m of [this.body, this.wingL, this.wingR]) m.instanceColor.needsUpdate = true;
    f.alive = true;
  }

  update(dt, time, cam, fwd) {
    for (const f of this.flocks) {
      if (!f.alive) {
        f.wait -= dt;
        if (f.wait <= 0) this._spawn(f, cam, fwd);
        else { f.birds.forEach((b) => this._hide(b.idx)); continue; }
      }
      f.pos.addScaledVector(f.vel, dt);
      if (f.pos.distanceTo(cam) > 170) { f.alive = false; f.wait = rand(2, 9); continue; }
      // Les oiseaux regardent dans le sens de leur vol (l'avant du corps est +z).
      this._q.setFromAxisAngle(UP, Math.atan2(f.vel.x, f.vel.z));
      for (const b of f.birds) {
        const flap = Math.sin(time * (f.crane ? 4 : 11) + b.ph) * (f.crane ? 0.5 : 0.8);
        this._p.copy(b.off).applyQuaternion(this._q).add(f.pos);
        this._p.y += Math.sin(time * 1.3 + b.ph) * 0.4;
        this._m.compose(this._p, this._q, this._s.setScalar(f.scale));
        this.body.setMatrixAt(b.idx, this._m);
        this.wingL.setMatrixAt(b.idx, this._w.multiplyMatrices(this._m, this._r.makeRotationZ(-flap)));
        this.wingR.setMatrixAt(b.idx, this._w.multiplyMatrices(this._m, this._r.makeRotationZ(flap)));
      }
    }
    for (const m of [this.body, this.wingL, this.wingR]) m.instanceMatrix.needsUpdate = true;
  }

  _hide(i) {
    this._m.makeScale(0, 0, 0);
    this.body.setMatrixAt(i, this._m); this.wingL.setMatrixAt(i, this._m); this.wingR.setMatrixAt(i, this._m);
  }
}

// ---------- Dragon ----------
// Un long corps ondulant (anneaux instanciés), une crinière de nageoires et une tête cornue.
// Il traverse le ciel devant le joueur, assez près pour attirer le regard.
export class Dragon {
  constructor(scene, n = 64) {
    this.n = n;
    this.group = new THREE.Group();
    scene.add(this.group);
    const mat = new THREE.MeshLambertMaterial({ emissive: 0x221008 });
    this.body = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), mat, n);
    this.fins = new THREE.InstancedMesh(new THREE.ConeGeometry(0.35, 1.3, 4), mat, n);
    this.body.frustumCulled = this.fins.frustumCulled = false;
    const palette = [0x1fb39a, 0x3fc5d0, 0xf2c14e, 0xf08a3c, 0xe4572e, 0xc23b7a].map((c) => new THREE.Color(c));
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1) * (palette.length - 1), k = Math.floor(t);
      const c = palette[k].clone().lerp(palette[Math.min(k + 1, palette.length - 1)], t - k);
      this.body.setColorAt(i, c);
      this.fins.setColorAt(i, i % 2 ? new THREE.Color(0xf6d25a) : new THREE.Color(0xe4572e));
    }
    this.group.add(this.body, this.fins);

    // Tête
    const head = new THREE.Group();
    const red = new THREE.MeshLambertMaterial({ color: 0xd8382a, emissive: 0x330a04 });
    const gold = new THREE.MeshLambertMaterial({ color: 0xf2c14e, emissive: 0x332000 });
    const white = new THREE.MeshBasicMaterial({ color: 0xfffbe8 });
    const black = new THREE.MeshBasicMaterial({ color: 0x111111 });
    const add = (geo, m, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => {
      const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(rx, ry, rz); head.add(o); return o;
    };
    const ball = new THREE.SphereGeometry(1, 14, 10), cone = new THREE.ConeGeometry(0.5, 1, 6), box = new THREE.BoxGeometry(1, 1, 1);
    add(ball, red, 0, 0, 0, 1.5, 1.2, 1.7);                       // crâne
    add(box, red, 0, -0.2, 1.7, 1.4, 0.7, 2.0);                   // museau (vers +z)
    add(box, gold, 0, -0.75, 1.4, 1.2, 0.3, 1.8, 0.25);           // mâchoire
    add(ball, white, -0.65, 0.45, 1.1, 0.32, 0.32, 0.32);          // yeux
    add(ball, white, 0.65, 0.45, 1.1, 0.32, 0.32, 0.32);
    add(ball, black, -0.72, 0.48, 1.3, 0.15, 0.18, 0.15);
    add(ball, black, 0.72, 0.48, 1.3, 0.15, 0.18, 0.15);
    add(cone, gold, -0.6, 1.4, -0.6, 0.35, 2.2, 0.35, -0.7);        // cornes
    add(cone, gold, 0.6, 1.4, -0.6, 0.35, 2.2, 0.35, -0.7);
    for (const k of [-1, 1]) {                                     // moustaches
      add(box, gold, k * 1.4, -0.3, 2.2, 2.4, 0.08, 0.08, 0, k * 0.5, k * -0.2);
    }
    for (let i = 0; i < 5; i++) add(cone, red, rand(-0.8, 0.8), 0.6 + rand(0, 0.6), -1 - i * 0.3, 0.5, 1.6, 0.5, -1.2 + rand(-.2, .2)); // crinière
    this.head = head;
    this.group.add(head);

    this.active = false;
    this.t = 0;
    this.group.visible = false;
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3();
    this._a = new THREE.Vector3(); this._b = new THREE.Vector3();
  }

  // Lance un passage devant la caméra. Renvoie true si un passage a commencé.
  launch(cam, fwd) {
    if (this.active) return false;
    const right = new THREE.Vector3().crossVectors(fwd, UP).normalize();
    const side = Math.random() < 0.5 ? -1 : 1;
    this.origin = cam.clone().addScaledVector(fwd, rand(38, 55)).addScaledVector(right, -side * 95);
    this.origin.y = cam.y + rand(7, 14);
    this.dir = right.multiplyScalar(side);
    this.fwd = fwd.clone();
    this.speed = 24;
    this.t = 0;
    this.active = true;
    this.group.visible = true;
    return true;
  }

  // Position de la tête au temps t : traversée + ondulations.
  path(t, out) {
    out.copy(this.origin).addScaledVector(this.dir, t * this.speed);
    out.y += Math.sin(t * 1.7) * 4 + Math.sin(t * 0.6) * 3;
    return out.addScaledVector(this.fwd, Math.sin(t * 0.9) * 8);
  }

  update(dt, time) {
    if (!this.active) return;
    this.t += dt;
    if (this.t * this.speed > 230) { this.active = false; this.group.visible = false; return; }
    const lag = 0.045;
    for (let i = 0; i < this.n; i++) {
      const t = this.t - i * lag;
      this.path(t, this._a);
      const r = 1.35 * (1 - (i / this.n) * 0.8);
      this._m.compose(this._a, this._q.identity(), this._s.set(r, r, r));
      this.body.setMatrixAt(i, this._m);
      const fin = i % 2 ? 0 : r; // une nageoire sur deux
      this._m.compose(this._b.copy(this._a).setY(this._a.y + r * 1.05), this._q.identity(), this._s.set(fin, fin * 0.9, fin));
      this.fins.setMatrixAt(i, this._m);
    }
    this.body.instanceMatrix.needsUpdate = this.fins.instanceMatrix.needsUpdate = true;
    this.path(this.t, this._a);
    this.path(this.t + 0.05, this._b);
    this.head.position.copy(this._a);
    this.head.lookAt(this._b);
  }

  hide() { this.active = false; this.group.visible = false; }
}
