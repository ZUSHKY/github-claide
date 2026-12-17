// Rendu « cinéma » : post-traitement (pmndrs/postprocessing), ombres du soleil,
// étalonnage des couleurs selon l'heure, et qualité qui s'adapte au téléphone.
import * as THREE from 'three';
import {
  EffectComposer, RenderPass, EffectPass, Effect, BlendFunction,
  BloomEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect,
} from '../vendor/extras.module.min.js';

// Étalonnage maison : contraste en courbe en S, teinte froide dans les ombres,
// chaude dans les hautes lumières, saturation — réglé selon l'heure du jour.
const GRADE_FRAG = /* glsl */`
uniform vec3 uShadowTint;
uniform vec3 uHighTint;
uniform float uSat;
uniform float uContrast;
uniform float uExposure;
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = max(inputColor.rgb * uExposure, 0.0);
  vec3 p = sqrt(c);                                   // espace ≈ perceptuel
  float l = dot(p, vec3(0.299, 0.587, 0.114));
  p = mix(p, p * uShadowTint * 2.0, (1.0 - smoothstep(0.0, 0.55, l)) * 0.5);
  p = mix(p, p * uHighTint * 2.0, smoothstep(0.45, 1.0, l) * 0.5);
  p = (p - 0.5) * uContrast + 0.5;                    // contraste autour du gris moyen
  p = clamp(p, 0.0, 1.0);
  p = mix(p, p * p * (3.0 - 2.0 * p), 0.25);          // douce courbe en S
  float g = dot(p, vec3(0.299, 0.587, 0.114));
  p = mix(vec3(g), p, uSat);
  outputColor = vec4(p * p, inputColor.a);
}`;

class GradeEffect extends Effect {
  constructor() {
    super('GradeEffect', GRADE_FRAG, {
      blendFunction: BlendFunction.SRC,
      uniforms: new Map([
        ['uShadowTint', new THREE.Uniform(new THREE.Vector3(0.48, 0.5, 0.56))],
        ['uHighTint', new THREE.Uniform(new THREE.Vector3(0.53, 0.5, 0.46))],
        ['uSat', new THREE.Uniform(1.08)],
        ['uContrast', new THREE.Uniform(1.06)],
        ['uExposure', new THREE.Uniform(1.0)],
      ]),
    });
  }
}

// Niveaux de qualité : 2 = complet, 1 = allégé, 0 = minimal
const TIERS = [
  { ratio: 1, msaa: 0, bloom: false, shadow: 0 },
  { ratio: 1.5, msaa: 0, bloom: true, shadow: 1024 },
  { ratio: 2, msaa: 4, bloom: true, shadow: 2048 },
];

export class Renderer {
  constructor(canvas, scene, camera) {
    this.scene = scene; this.camera = camera;
    const r = this.renderer = new THREE.WebGLRenderer({
      canvas, antialias: false, stencil: false, depth: true, powerPreference: 'high-performance',
    });
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = true;

    const small = Math.min(screen.width, screen.height) < 500;
    const forced = new URLSearchParams(location.search).get('qualite');
    this.tier = forced != null ? Math.max(0, Math.min(2, +forced)) : (small ? 1 : 2);
    this.maxRatio = Math.min(devicePixelRatio || 1, 2);

    this.composer = new EffectComposer(r, { frameBufferType: THREE.HalfFloatType, multisampling: 0 });
    this.composer.addPass(new RenderPass(scene, camera));
    this.bloom = new BloomEffect({
      mipmapBlur: true, luminanceThreshold: 0.82, luminanceSmoothing: 0.22, intensity: 1.15, radius: 0.72, levels: 6,
    });
    this.tone = new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL });
    this.grade = new GradeEffect();
    this.vignette = new VignetteEffect({ offset: 0.32, darkness: 0.55 });
    this.pass = null;
    this.applyTier();
    this.perfTime = 0; this.perfFrames = 0; this.goodTime = 0;
  }

  // Ombres portées par le soleil : une boîte qui suit le joueur.
  attachSun(light) {
    this.sun = light;
    light.castShadow = true;
    const s = light.shadow;
    s.camera.left = -20; s.camera.right = 20; s.camera.top = 20; s.camera.bottom = -20;
    s.camera.near = 1; s.camera.far = 220;
    s.bias = -0.0006; s.normalBias = 0.04;
    s.radius = 2;
    this.applyTier();
  }

  applyTier() {
    const t = TIERS[this.tier];
    this.ratio = Math.min(this.maxRatio, t.ratio);
    this.composer.multisampling = t.msaa;
    if (!this.pass || this.passHasBloom !== t.bloom) {
      if (this.pass) this.composer.removePass(this.pass);   // (pas de dispose : les effets sont réutilisés)
      const fx = t.bloom ? [this.bloom, this.tone, this.grade, this.vignette] : [this.tone, this.grade, this.vignette];
      this.pass = new EffectPass(this.camera, ...fx);
      this.composer.addPass(this.pass);
      this.passHasBloom = t.bloom;
    }
    this.renderer.shadowMap.enabled = t.shadow > 0;
    if (this.sun) {
      this.sun.castShadow = t.shadow > 0;
      if (t.shadow && this.sun.shadow.mapSize.x !== t.shadow) {
        this.sun.shadow.mapSize.set(t.shadow, t.shadow);
        this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
      }
    }
    // Les matériaux doivent être recompilés quand les ombres changent.
    this.scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => { m.needsUpdate = true; }); });
    this.resize();
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // Place la boîte d'ombre autour de « center », alignée sur les texels (pas de scintillement).
  followShadow(center, dir) {
    if (!this.sun || !this.sun.castShadow) return;
    const size = this.sun.shadow.mapSize.x, texel = 40 / size;
    const c = center;
    this.sun.target.position.set(Math.round(c.x / texel) * texel, Math.round(c.y / texel) * texel, Math.round(c.z / texel) * texel);
    // Le soleil couchant donnerait des ombres interminables : on garde une hauteur minimale.
    const d = new THREE.Vector3(dir.x, Math.max(dir.y, 0.45), dir.z).normalize();
    this.sun.position.copy(this.sun.target.position).addScaledVector(d, 100);
    this.sun.target.updateMatrixWorld();
  }

  // Étalonnage selon l'ambiance (night : 0 → 1, dusk : crépuscule) et la dimension (P : sat, tintR, tintB)
  setGrade(night, dusk, P = {}) {
    const u = this.grade.uniforms;
    u.get('uShadowTint').value.set(0.47 - night * 0.03, 0.49, 0.56 + night * 0.04);
    u.get('uHighTint').value.set(0.535 + dusk * 0.02 + (P.tintR || 0), 0.5, 0.46 + (P.tintB || 0));
    u.get('uSat').value = (P.sat ?? 1.1) - night * 0.12;
    u.get('uContrast').value = 1.07 + night * 0.04;
    this.bloom.intensity = 1.0 + night * 0.9;
  }

  // Reflets du ciel sur les matériaux PBR : on « photographie » le ciel peint dans une carte
  // d'environnement filtrée (PMREM), rafraîchie de temps en temps pour suivre l'heure du jour.
  setupEnvironment(sky) {
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envScene = new THREE.Scene();
    this.envScene.add(new THREE.Mesh(sky.geometry, sky.material));
    this.envTimer = 0;
    this.scene.environmentIntensity = 0.55;
    this.updateEnvironment();
  }

  updateEnvironment() {
    const old = this.envRT;
    this.envRT = this.pmrem.fromScene(this.envScene, 0.02, 0.1, 2000);
    this.scene.environment = this.envRT.texture;
    old?.dispose();
  }

  render(dt) {
    if (this.envScene && (this.envTimer += dt) > 4) { this.envTimer = 0; this.updateEnvironment(); }
    this.composer.render(dt);
  }

  // Si le téléphone n'arrive pas à suivre, on descend d'un niveau ; s'il est très à l'aise, on remonte.
  adapt(dt) {
    this.perfTime += dt; this.perfFrames++;
    if (this.perfTime < 2.5) return;
    const fps = this.perfFrames / this.perfTime;
    this.perfTime = 0; this.perfFrames = 0;
    if (fps < 48) {
      this.goodTime = 0;
      if (this.ratio > 1 && this.ratio > TIERS[Math.max(0, this.tier - 1)].ratio) { this.ratio = Math.max(1, this.ratio - 0.25); this.resize(); }
      else if (this.tier > 0) { this.tier--; this.applyTier(); }
    } else if (fps > 58) {
      this.goodTime += 2.5;
    }
  }
}
