// Textures et matériaux partagés, dont les shaders « peints » (nuages, montagnes, mer de nuages, halos).
import * as THREE from 'three';
import { U, NOISE_GLSL } from './atmosphere.js';

U.uPointScale = { value: 500 };

// ---------- Textures dessinées en code ----------
function canvasTex(w, h, draw, repeat = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// Planches de bois patinées, posées en travers de la passerelle.
const plankTex = canvasTex(256, 512, (g, w, h) => {
  const plankH = 64;
  for (let y = 0; y < h; y += plankH) {
    const tone = 0.85 + Math.random() * 0.3;
    g.fillStyle = `rgb(${158 * tone | 0},${108 * tone | 0},${70 * tone | 0})`;
    g.fillRect(0, y, w, plankH);
    // veines
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = `rgba(${Math.random() < .5 ? '70,40,20' : '215,170,120'},${0.05 + Math.random() * 0.12})`;
      g.lineWidth = 1 + Math.random() * 1.5;
      const yy = y + 4 + Math.random() * (plankH - 8);
      g.beginPath(); g.moveTo(0, yy);
      for (let x = 0; x <= w; x += 32) g.lineTo(x, yy + Math.sin(x * 0.05 + i) * 2);
      g.stroke();
    }
    // joints et clous
    g.fillStyle = 'rgba(35,20,10,.85)'; g.fillRect(0, y, w, 4);
    g.fillStyle = 'rgba(255,230,190,.12)'; g.fillRect(0, y + 4, w, 2);
    g.fillStyle = 'rgba(40,30,25,.8)';
    for (const x of [22, w - 22]) { g.beginPath(); g.arc(x, y + plankH / 2, 3, 0, 7); g.fill(); }
  }
  // Bords plus sombres (occlusion près des rambardes)
  const ao = g.createLinearGradient(0, 0, w, 0);
  ao.addColorStop(0, 'rgba(30,15,5,.55)'); ao.addColorStop(.12, 'rgba(30,15,5,0)');
  ao.addColorStop(.88, 'rgba(30,15,5,0)'); ao.addColorStop(1, 'rgba(30,15,5,.55)');
  g.fillStyle = ao; g.fillRect(0, 0, w, h);
}, true);

// Marbre nacré incrusté d'or, motif de vagues japonaises (seigaiha), pour le monde des nuages.
const cloudFloorTex = canvasTex(256, 512, (g, w, h) => {
  g.fillStyle = '#f7f1ea'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 400; i++) {
    g.fillStyle = `rgba(${Math.random() < .5 ? '200,190,215' : '255,255,255'},${Math.random() * .25})`;
    g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 2 + Math.random() * 10, 0, 7); g.fill();
  }
  const r = 32;
  for (let row = -1; row < h / (r / 2) + 2; row++) {
    for (let x = (row % 2) * r - r; x < w + r; x += r * 2) {
      const y = row * r / 2;
      for (let k = 4; k >= 1; k--) {
        g.beginPath(); g.arc(x, y, r * k / 4, Math.PI, 0);
        g.fillStyle = k % 2 ? 'rgba(247,241,234,1)' : 'rgba(236,228,238,1)';
        g.fill();
        g.strokeStyle = 'rgba(205,165,80,.55)'; g.lineWidth = 1.6; g.stroke();
      }
    }
  }
  const edge = g.createLinearGradient(0, 0, w, 0);
  edge.addColorStop(0, 'rgba(210,170,80,.9)'); edge.addColorStop(.04, 'rgba(210,170,80,0)');
  edge.addColorStop(.96, 'rgba(210,170,80,0)'); edge.addColorStop(1, 'rgba(210,170,80,.9)');
  g.fillStyle = edge; g.fillRect(0, 0, w, h);
}, true);

const radialTex = canvasTex(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
});

export const kiteTex = canvasTex(128, 160, (g) => {
  g.beginPath(); g.moveTo(64, 4); g.lineTo(124, 70); g.lineTo(64, 156); g.lineTo(4, 70); g.closePath();
  g.fillStyle = '#fbf3e2'; g.fill();
  g.lineWidth = 5; g.strokeStyle = '#1d1a17'; g.stroke();
  g.save(); g.clip();
  g.fillStyle = '#d23a26'; g.beginPath(); g.arc(64, 70, 30, 0, 7); g.fill();
  g.strokeStyle = '#1d1a17'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(64, 4); g.lineTo(64, 156); g.moveTo(4, 70); g.lineTo(124, 70); g.stroke();
  g.restore();
});

// ---------- Matériaux simples ----------
export const MAT = {
  floor: new THREE.MeshLambertMaterial({ map: plankTex }),
  floorCloud: new THREE.MeshLambertMaterial({ map: cloudFloorTex }),
  decor: new THREE.MeshLambertMaterial({ vertexColors: true }),
  emissive: new THREE.MeshBasicMaterial({ vertexColors: true }),
  pool: new THREE.MeshBasicMaterial({
    map: radialTex, vertexColors: true, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2,
  }),
  gold: new THREE.MeshLambertMaterial({ color: 0xd9a441, emissive: 0x7a4f10 }),
  red: new THREE.MeshLambertMaterial({ color: 0xd23a26 }),
  kite: new THREE.MeshBasicMaterial({ map: kiteTex, transparent: true, side: THREE.DoubleSide, fog: false }),
  petal: new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }),
};

// ---------- Shaders ----------
const fogUniforms = () => THREE.UniformsUtils.clone(THREE.UniformsLib.fog);

// Halos lumineux (points additifs) : lanternes, bobines…
export const glowMat = new THREE.ShaderMaterial({
  uniforms: { ...fogUniforms(), uGlow: U.uGlow, uPointScale: U.uPointScale, uTime: U.uTime },
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true,
  vertexShader: /* glsl */`
    attribute float size; attribute vec3 aColor;
    uniform float uPointScale, uGlow, uTime, fogNear, fogFar;
    varying vec3 vC;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.);
      gl_Position = projectionMatrix * mv;
      float flicker = .9 + .1 * sin(uTime * 9. + position.x * 3. + position.z * 2.);
      gl_PointSize = size * uPointScale / -mv.z;
      vC = aColor * uGlow * flicker * (1. - smoothstep(fogNear, fogFar, -mv.z));
    }`,
  fragmentShader: /* glsl */`
    varying vec3 vC;
    void main() {
      vec2 q = gl_PointCoord * 2. - 1.;
      float r2 = dot(q, q);
      if (r2 > 1.) discard;
      float a = exp(-r2 * 5.) * .9 + exp(-r2 * 40.) * .6;
      gl_FragColor = vec4(vC * a * (1. - r2), 1.);
    }`,
});

// Nuages « cotonneux » : ombre lavande, lumière chaude, liseré doré à contre-jour.
export const cloudMat = new THREE.ShaderMaterial({
  uniforms: { ...fogUniforms(), uSunDir: U.uSunDir, uCLit: U.uCLit, uCShade: U.uCShade, uSunGlow: U.uSunGlow },
  fog: true,
  vertexShader: /* glsl */`
    #include <fog_pars_vertex>
    varying vec3 vN; varying vec3 vW;
    void main() {
      vN = normalize(mat3(modelMatrix) * normal);
      vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz;
      vec4 mvPosition = viewMatrix * w;
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`,
  fragmentShader: /* glsl */`
    #include <fog_pars_fragment>
    uniform vec3 uSunDir, uCLit, uCShade, uSunGlow;
    varying vec3 vN; varying vec3 vW;
    void main() {
      vec3 n = normalize(vN);
      float l = smoothstep(-.2, .8, dot(n, uSunDir));
      vec3 c = mix(uCShade, uCLit, l);
      float rim = pow(1. - max(dot(n, normalize(cameraPosition - vW)), 0.), 3.);
      c += uSunGlow * rim * .45;
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`,
});

// Montagnes : facettes nettes, versants au soleil chauds, ombres bleutées, neige, brume à la base.
export const mountainMat = new THREE.ShaderMaterial({
  uniforms: {
    uSunDir: U.uSunDir, uMLit: U.uMLit, uMShade: U.uMShade, uMSnow: U.uMSnow,
    uFog: U.uFog, uSunGlow: U.uSunGlow, uSeaY: U.uSeaY,
  },
  vertexShader: /* glsl */`
    varying vec3 vW;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 uSunDir, uMLit, uMShade, uMSnow, uFog, uSunGlow;
    uniform float uSeaY;
    varying vec3 vW;
    ${NOISE_GLSL}
    void main() {
      vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
      if (n.y < 0.) n = -n;
      float l = dot(n, uSunDir);
      float lit = smoothstep(-.1, .5, l);
      vec3 c = mix(uMShade, uMLit, lit);
      // Neige sur les sommets, plutôt sur les pentes douces
      float line = 30. + vnoise(vW.xz * .05) * 30.;
      float snow = smoothstep(line, line + 8., vW.y) * smoothstep(.3, .7, n.y);
      c = mix(c, mix(uMShade * 1.6, uMSnow, lit), snow);
      // Liseré doré sur les arêtes face au soleil
      c += uSunGlow * pow(max(l, 0.), 6.) * .25;
      // Perspective atmosphérique + brume au pied
      vec3 rel = vW - cameraPosition;
      float haze = smoothstep(180., 900., length(rel.xz)) * .85;
      float mist = 1. - smoothstep(uSeaY - 14., uSeaY + 52., vW.y);
      c = mix(c, uFog, clamp(haze + mist, 0., 1.));
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`,
});

// Mer de nuages : bruit qui dérive lentement, reflets dorés vers le soleil.
export const seaMat = new THREE.ShaderMaterial({
  uniforms: { uTime: U.uTime, uSunDir: U.uSunDir, uCLit: U.uCLit, uCShade: U.uCShade, uSunGlow: U.uSunGlow, uFog: U.uFog },
  vertexShader: /* glsl */`
    varying vec3 vW;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 uSunDir, uCLit, uCShade, uSunGlow, uFog;
    uniform float uTime;
    varying vec3 vW;
    ${NOISE_GLSL}
    void main() {
      vec2 p = vW.xz;
      float m = fbm(p * .012 + vec2(uTime * .012, 0.)) * .7 + fbm(p * .045 - vec2(0., uTime * .02)) * .3;
      vec3 c = mix(uCShade, uCLit, smoothstep(.32, .72, m));
      vec3 v = normalize(vW - cameraPosition);
      float sd = max(dot(normalize(v.xz), normalize(uSunDir.xz)), 0.);
      c += uSunGlow * pow(sd, 10.) * .45 * smoothstep(.4, .8, m);
      c = mix(c, uFog, smoothstep(60., 850., length(vW.xz - cameraPosition.xz)) * .92);
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`,
});

// Étincelles (ramassage des bobines) : mêmes halos, intensité indépendante de l'heure.
export const sparkMat = glowMat.clone();
sparkMat.uniforms.uPointScale = U.uPointScale;
sparkMat.uniforms.uTime = U.uTime;
sparkMat.uniforms.uGlow = { value: 1.3 };

// Arc-en-ciel du monde des nuages
export const rainbowMat = new THREE.ShaderMaterial({
  uniforms: { uWorld: U.uWorld, uNight: U.uNight },
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: /* glsl */`
    uniform float uWorld, uNight;
    varying vec2 vUv;
    vec3 hue(float h) { return clamp(abs(mod(h * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); }
    void main() {
      float v = vUv.y;                       // tour du tube : 0 → 1
      float band = smoothstep(.0, .5, v) * smoothstep(1., .5, v);
      float ends = smoothstep(0., .12, vUv.x) * smoothstep(1., .88, vUv.x);
      vec3 c = mix(vec3(1.), hue(v * .8), .55);
      float a = band * ends * uWorld * (1. - uNight * .8) * .38;
      gl_FragColor = vec4(c, a);
      #include <colorspace_fragment>
    }`,
});
