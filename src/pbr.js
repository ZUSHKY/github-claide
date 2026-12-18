// Matériaux PBR texturés (textures photoscannées Poly Haven, CC0).
//
// Les décors sont fusionnés par segment pour la performance : ils n'ont pas de coordonnées UV.
// On projette donc les textures selon les trois axes (« triplanaire »), et la couleur du sommet
// (la palette de la direction artistique) teinte la texture : on garde le relief, le grain et
// la rugosité du vrai matériau, avec les couleurs de l'estampe.
import * as THREE from 'three';

const loader = new THREE.TextureLoader();
const cache = {};
const pending = [];

function tex(id, kind, srgb) {
  const key = id + kind;
  if (cache[key]) return cache[key];
  let t;
  pending.push(new Promise((ok) => {
    t = loader.load(`assets/textures/${id}_${kind}.webp`, ok, undefined, (e) => { console.warn('Texture indisponible :', id, kind, e); ok(); });
  }));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return (cache[key] = t);
}

// Image simple (pièces, etc.), comptée dans le chargement.
export function image(path, srgb = true) {
  let t;
  pending.push(new Promise((ok) => { t = loader.load(path, ok, undefined, () => ok()); }));
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Couleur moyenne (sRGB) de chaque texture : sert à la « normaliser » pour que la teinte vienne de la palette.
const MEAN = {
  clay_plaster: [0.448, 0.353, 0.235], granite_wall: [0.446, 0.374, 0.286], grey_roof_tiles: [0.379, 0.361, 0.294],
  hinoki_planks: [0.599, 0.465, 0.322], japanese_cedar_planks: [0.674, 0.382, 0.042], leafy_grass: [0.592, 0.515, 0.35],
  mossy_rock: [0.425, 0.418, 0.34], pine_bark: [0.402, 0.325, 0.252], rock_face: [0.38, 0.273, 0.194],
  sakura_bark: [0.483, 0.411, 0.346],
};

// id : texture ; scale : répétitions par mètre ; detail : 0 → couleur unie, 1 → texture pleine ;
// keepHue : 0 → la palette donne la teinte, 1 → la teinte de la photo est conservée
export function triplanar(id, { scale = 0.5, rough = 0.8, metal = 0, detail = 0.85, keepHue = 0.15, normal = 1 } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal });
  const mean = new THREE.Color().setRGB(...MEAN[id], THREE.SRGBColorSpace);
  const lum = mean.r * 0.299 + mean.g * 0.587 + mean.b * 0.114;
  const uniforms = {
    tCol: { value: tex(id, 'col', true) }, tNor: { value: tex(id, 'nor', false) },
    uScale: { value: scale }, uDetail: { value: detail }, uNormalK: { value: normal },
    // diviseur : couleur moyenne (pour neutraliser la teinte) ou luminance moyenne (pour la garder)
    uMean: { value: new THREE.Vector3(mean.r, mean.g, mean.b).lerp(new THREE.Vector3(lum, lum, lum), keepHue) },
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTriP;\nvarying vec3 vTriN;\nuniform float uScale;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTriP = position * uScale;\nvTriN = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vTriP; varying vec3 vTriN;
        uniform sampler2D tCol, tNor; uniform vec3 uMean; uniform float uDetail, uNormalK;
        uniform mat3 normalMatrix;`)
      .replace('#include <map_fragment>', `
        vec3 triN = normalize(vTriN);
        vec3 bw = pow(abs(triN), vec3(4.0)); bw /= (bw.x + bw.y + bw.z);
        vec3 tc = texture2D(tCol, vTriP.zy).rgb * bw.x + texture2D(tCol, vTriP.xz).rgb * bw.y + texture2D(tCol, vTriP.xy).rgb * bw.z;
        diffuseColor.rgb *= mix(vec3(1.0), tc / uMean, uDetail);`)
      .replace('#include <normal_fragment_maps>', `
        vec3 nX = texture2D(tNor, vTriP.zy).xyz * 2.0 - 1.0;
        vec3 nY = texture2D(tNor, vTriP.xz).xyz * 2.0 - 1.0;
        vec3 nZ = texture2D(tNor, vTriP.xy).xyz * 2.0 - 1.0;
        nX.xy *= uNormalK; nY.xy *= uNormalK; nZ.xy *= uNormalK;
        // Mélange « whiteout » des trois projections, en espace objet
        nX = vec3(nX.xy + triN.zy, abs(nX.z) * triN.x);
        nY = vec3(nY.xy + triN.xz, abs(nY.z) * triN.y);
        nZ = vec3(nZ.xy + triN.xy, abs(nZ.z) * triN.z);
        vec3 objN = normalize(nX.zyx * bw.x + nY.xzy * bw.y + nZ.xyz * bw.z);
        normal = normalize(normalMatrix * objN) * faceDirection;`);
  };
  m.customProgramCacheKey = () => 'tri-' + id;
  return m;
}

// Plancher de la passerelle : vraies UV (planches de hinoki dans le sens de la marche).
export function planks(color = 0xffffff) {
  return new THREE.MeshStandardMaterial({
    color, map: tex('hinoki_planks', 'col', true), normalMap: tex('hinoki_planks', 'nor', false),
    roughnessMap: tex('hinoki_planks', 'arm', false), aoMap: tex('hinoki_planks', 'arm', false),
    aoMapIntensity: 0.8, normalScale: new THREE.Vector2(1.2, 1.2),
  });
}

// Promesse résolue quand toutes les textures demandées sont chargées (ou en échec : le jeu reste jouable).
export function texturesLoaded(onProgress = () => {}) {
  let done = 0;
  return Promise.all(pending.map((p) => p.then(() => onProgress(++done / pending.length))));
}
