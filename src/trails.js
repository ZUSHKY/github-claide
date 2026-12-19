// Traînées achetées dans la boutique : pétales de sakura, lucioles ou flammes qui suivent Kõra.
// Un seul nuage de points (une texture dessinée par traînée), mis à jour sur le processeur.
import * as THREE from 'three';
import { U } from './atmosphere.js';

function sprite(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  if (kind === 'sakura') {
    // Pétale : goutte échancrée, rose clair au cœur plus soutenu
    g.translate(32, 34);
    const grd = g.createRadialGradient(0, 8, 2, 0, 0, 26);
    grd.addColorStop(0, '#e86a98'); grd.addColorStop(0.5, '#f7a8c4'); grd.addColorStop(1, '#ffe4ee');
    g.fillStyle = grd;
    g.beginPath(); g.moveTo(0, 24);
    g.bezierCurveTo(-24, 8, -18, -22, -5, -24); g.lineTo(0, -17); g.lineTo(5, -24);
    g.bezierCurveTo(18, -22, 24, 8, 0, 24); g.fill();
  } else {
    // Lueur ronde (lucioles) ou flamme (cœur clair, bord orangé)
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 31);
    if (kind === 'hotarubi') { grd.addColorStop(0, 'rgba(255,255,230,1)'); grd.addColorStop(0.18, 'rgba(230,250,140,.95)'); grd.addColorStop(0.45, 'rgba(180,230,80,.35)'); grd.addColorStop(1, 'rgba(120,200,40,0)'); }
    else { grd.addColorStop(0, 'rgba(255,250,220,1)'); grd.addColorStop(0.3, 'rgba(255,200,90,.95)'); grd.addColorStop(0.65, 'rgba(255,100,30,.45)'); grd.addColorStop(1, 'rgba(200,40,10,0)'); }
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// rate : particules par seconde en course ; life : durée de vie ; size : taille (m)
const KIND = {
  sakura: { rate: 34, life: [1.4, 2.2], size: [0.16, 0.26], additive: false },
  hotarubi: { rate: 22, life: [1.2, 2.0], size: [0.14, 0.24], additive: true },
  honoo: { rate: 46, life: [0.45, 0.8], size: [0.28, 0.46], additive: true },
};

export class Trail {
  constructor(scene) {
    const N = 120;
    this.pos = new Float32Array(N * 3); this.data = new Float32Array(N * 3);   // taille, opacité, angle
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('aData', new THREE.BufferAttribute(this.data, 3));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: null }, uScale: U.uPointScale },
      vertexShader: `attribute vec3 aData; varying float vA; varying float vR; uniform float uScale;
        void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
          gl_PointSize = aData.x * uScale / -mv.z; vA = aData.y; vR = aData.z; }`,
      fragmentShader: `uniform sampler2D map; varying float vA; varying float vR;
        void main() { vec2 p = gl_PointCoord - 0.5; float c = cos(vR), s = sin(vR);
          vec4 t = texture2D(map, vec2(c * p.x - s * p.y, s * p.x + c * p.y) + 0.5);
          gl_FragColor = vec4(t.rgb, t.a * vA); if (gl_FragColor.a < 0.01) discard; }`,
      transparent: true, depthWrite: false,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 4;
    this.points.visible = false;
    scene.add(this.points);
    this.p = Array.from({ length: N }, () => ({ life: 0, max: 1, size: 0, rot: 0, spin: 0, ph: 0, v: new THREE.Vector3() }));
    this.maps = {};
    this.kind = null; this.id = 'notrail'; this.acc = 0; this.next = 0;
  }

  set(id) {
    if (id === this.id) return;
    this.id = id;
    this.kind = KIND[id] || null;
    this.points.visible = !!this.kind;
    this.p.forEach((q) => { q.life = 0; });
    if (!this.kind) return;
    this.maps[id] ||= sprite(id);
    this.mat.uniforms.map.value = this.maps[id];
    this.mat.blending = this.kind.additive ? THREE.AdditiveBlending : THREE.NormalBlending;
    this.mat.needsUpdate = true;
  }

  // pos : position de Kõra ; yaw : sens de course ; speed : vitesse (0 au menu et dans la boutique)
  update(dt, time, pos, yaw, speed) {
    if (!this.kind) return;
    const k = this.kind, r = (a, b) => a + Math.random() * (b - a);
    const bx = Math.sin(yaw), bz = Math.cos(yaw);   // vers l'arrière de Kõra
    this.acc += dt * k.rate * (speed > 0 ? 1 : 0.45);
    while (this.acc >= 1) {
      this.acc -= 1;
      const i = this.next, q = this.p[i]; this.next = (i + 1) % this.p.length;
      q.max = q.life = r(...k.life); q.size = r(...k.size); q.rot = r(0, 6.28); q.spin = r(-3, 3); q.ph = r(0, 6.28);
      const side = r(-0.4, 0.4), up = r(-0.25, 0.25), back = r(0.15, 0.45);
      this.pos.set([pos.x + bx * back + bz * side, pos.y + up, pos.z + bz * back - bx * side], i * 3);
      if (this.id === 'sakura') q.v.set(r(-0.5, 0.5), r(-0.2, 0.5), r(-0.5, 0.5));
      else if (this.id === 'hotarubi') q.v.set(r(-0.6, 0.6), r(-0.2, 0.6), r(-0.6, 0.6));
      else q.v.set(r(-0.25, 0.25), r(0.9, 1.6), r(-0.25, 0.25));
      // Au repos (menu, boutique), les particules tournent autour de Kõra au lieu de rester derrière.
      if (!speed) q.v.add(new THREE.Vector3(r(-0.6, 0.6), 0.2, r(-0.6, 0.6)));
    }
    for (let i = 0; i < this.p.length; i++) {
      const q = this.p[i];
      if (q.life <= 0) { this.data[i * 3 + 1] = 0; continue; }
      q.life -= dt;
      const t = 1 - q.life / q.max;
      if (this.id === 'sakura') { q.v.y -= dt * 0.9; q.v.x += Math.sin(time * 3 + q.ph) * dt * 1.2; q.rot += q.spin * dt; }
      else if (this.id === 'hotarubi') { q.v.x += Math.sin(time * 2.3 + q.ph) * dt * 1.5; q.v.z += Math.cos(time * 1.9 + q.ph) * dt * 1.5; q.v.multiplyScalar(1 - dt * 0.8); }
      else { q.v.y += dt * 0.8; }
      this.pos[i * 3] += q.v.x * dt; this.pos[i * 3 + 1] += q.v.y * dt; this.pos[i * 3 + 2] += q.v.z * dt;
      const fade = this.id === 'hotarubi' ? Math.sin(Math.PI * t) * (0.6 + 0.4 * Math.sin(time * 9 + q.ph))
        : this.id === 'honoo' ? (1 - t) : Math.min(1, t * 6) * (1 - t * t);
      this.data[i * 3] = q.size * (this.id === 'honoo' ? 1 - t * 0.7 : 1);
      this.data[i * 3 + 1] = Math.max(0, fade);
      this.data[i * 3 + 2] = q.rot;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.aData.needsUpdate = true;
  }
}
