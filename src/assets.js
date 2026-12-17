// Chargement des modèles 3D (glTF / GLB), optimisés avec glTF-Transform (meshopt + WebP).
// Si un modèle ne se charge pas, le jeu reste jouable : les décors construits en code prennent le relais.
import * as THREE from 'three';
import { GLTFLoader, MeshoptDecoder } from '../vendor/extras.module.min.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

// nom → fichier. Les crédits et licences sont listés dans assets/CREDITS.md.
export const MODEL_FILES = {
  fox: 'assets/models/fox.glb',
};

export const models = {};   // nom → gltf chargé (scene, animations)

export async function loadAssets(onProgress = () => {}) {
  const names = Object.keys(MODEL_FILES);
  let done = 0;
  await Promise.all(names.map(async (name) => {
    try {
      models[name] = await loader.loadAsync(MODEL_FILES[name]);
    } catch (e) {
      console.warn('Modèle indisponible :', name, e);
    }
    onProgress(++done / names.length);
  }));
  return models;
}

// Pièces statiques d'un modèle (géométrie + matériau, transformations aplaties),
// normalisées : posées au sol (y = 0), centrées, d'une hauteur de 1.
export function staticParts(name) {
  const gltf = models[name];
  if (!gltf) return null;
  if (gltf.parts) return gltf.parts;
  gltf.scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(gltf.scene);
  const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const k = 1 / size.y;
  const norm = new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-c.x, -box.min.y, -c.z));
  const parts = [];
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const geometry = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(norm, o.matrixWorld));
    parts.push({ geometry, material: o.material });
  });
  gltf.parts = parts;
  gltf.aspect = { w: size.x * k, d: size.z * k };
  return parts;
}
