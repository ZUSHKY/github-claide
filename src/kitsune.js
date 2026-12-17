// Kitsune de l'orage : renards-esprits animés (modèle glTF riggé) qui poursuivent Kõra
// au cœur de la tempête. Ils n'apparaissent qu'au premier choc, comme une menace.
import * as THREE from 'three';
import { cloneSkinned } from '../vendor/extras.module.min.js';
import { models } from './assets.js';
import { glowMat } from './materials.js';

// Teinte « esprit » : pelage pâle, liseré lumineux bleu-violet sur les contours.
function spiritMaterial(src) {
  const m = new THREE.MeshStandardMaterial({
    map: src.map, color: 0xfff4ec, roughness: 0.75, metalness: 0, flatShading: true,
  });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRim = { value: new THREE.Color(0x9fb8ff).multiplyScalar(2.6) };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRim;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float rim = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 2.5);
        totalEmissiveRadiance += uRim * rim;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.33))) * vec3(1.05, 1.0, 1.1), 0.55);`);
  };
  return m;
}

const SLOTS = [   // position dans le repère de la tempête (x latéral, z vers l'arrière)
  { x: -1.7, z: -2.4, ph: 0.0, s: 1.0 },
  { x: 1.8, z: -2.0, ph: 0.31, s: 0.92 },
  { x: 0.0, z: 0.4, ph: 0.67, s: 1.0 },
];

export class Kitsune {
  constructor(parent) {
    this.ok = !!models.fox;
    this.foxes = [];
    if (!this.ok) return;
    const gltf = models.fox;
    const run = gltf.animations.find((a) => /run/i.test(a.name)) || gltf.animations[0];
    let mat = null;
    for (const slot of SLOTS) {
      const root = cloneSkinned(gltf.scene);
      root.traverse((o) => {
        if (!o.isMesh) return;
        mat ||= spiritMaterial(o.material);
        o.material = mat; o.castShadow = true; o.frustumCulled = false;
      });
      const holder = new THREE.Group();
      const k = 0.0135 * slot.s;
      root.scale.setScalar(k);
      root.rotation.y = Math.PI;   // le modèle regarde vers +z ; la course va vers −z
      holder.add(root);
      holder.position.set(slot.x, 0, slot.z);
      const mixer = new THREE.AnimationMixer(root);
      const action = mixer.clipAction(run);
      action.play();
      action.time = slot.ph * run.duration;
      parent.add(holder);
      this.foxes.push({ holder, mixer, action, slot });
    }
    // Kitsune-bi : feux follets qui flottent autour des renards
    const n = 9, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n);
    const c = new THREE.Color(0x8fb2ff);
    for (let i = 0; i < n; i++) { c.toArray(col, i * 3); size[i] = 0.9 + (i % 3) * 0.35; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
    this.wisps = new THREE.Points(geo, glowMat);
    this.wisps.frustumCulled = false;
    this.wisps.renderOrder = 3;
    parent.add(this.wisps);
  }

  // menace : 0 (loin, invisibles) → 1 (sur les talons de Kõra) ; speed : vitesse de course
  update(dt, time, menace, speed) {
    if (!this.ok) return;
    const visible = menace > 0.02;
    this.wisps.visible = visible;
    const pos = this.wisps.geometry.attributes.position;
    this.foxes.forEach((f, i) => {
      f.holder.visible = visible;
      if (!visible) return;
      f.mixer.update(dt * (0.6 + speed / 18));
      // Ils sortent de la tempête en bondissant, en se faufilant de gauche à droite.
      const { x, z, ph } = f.slot;
      f.holder.position.set(x + Math.sin(time * 1.7 + ph * 9) * 0.35, 0.05, z + (1 - menace) * 3 + Math.sin(time * 2.3 + ph * 5) * 0.3);
      f.holder.rotation.y = Math.sin(time * 1.7 + ph * 9) * 0.12;
      for (let j = 0; j < 3; j++) {
        const a = time * (1.3 + j * 0.4) + ph * 10 + j * 2.1;
        pos.setXYZ(i * 3 + j, f.holder.position.x + Math.cos(a) * 0.7, 0.9 + Math.sin(a * 1.7) * 0.35 + j * 0.2, f.holder.position.z + 0.8 + Math.sin(a) * 0.5);
      }
    });
    pos.needsUpdate = true;
  }
}
