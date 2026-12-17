// Service worker : met le jeu en cache pour qu'il fonctionne hors ligne.
// Changez VERSION à chaque mise à jour pour forcer le rafraîchissement chez les joueurs.
const VERSION = 'kora-v10';
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'src/style.css',
  'src/main.js',
  'src/input.js',
  'src/palette.js',
  'src/kora.js',
  'src/world.js',
  'src/atmosphere.js',
  'src/materials.js',
  'src/scenery.js',
  'src/fauna.js',
  'src/fx.js',
  'src/audio.js',
  'src/render.js',
  'src/assets.js',
  'src/kitsune.js',
  'src/pbr.js',
  'vendor/three.module.min.js',
  'vendor/extras.module.min.js',
  'assets/logo.webp',
  'assets/ui-play.webp',
  'assets/ui-over.webp',
  'assets/models/fox.glb',
  'assets/models/boulder.glb',
  'assets/models/rock.glb',
  'assets/textures/clay_plaster_arm.webp',
  'assets/textures/clay_plaster_col.webp',
  'assets/textures/clay_plaster_nor.webp',
  'assets/textures/granite_wall_arm.webp',
  'assets/textures/granite_wall_col.webp',
  'assets/textures/granite_wall_nor.webp',
  'assets/textures/grey_roof_tiles_arm.webp',
  'assets/textures/grey_roof_tiles_col.webp',
  'assets/textures/grey_roof_tiles_nor.webp',
  'assets/textures/hinoki_planks_arm.webp',
  'assets/textures/hinoki_planks_col.webp',
  'assets/textures/hinoki_planks_nor.webp',
  'assets/textures/japanese_cedar_planks_arm.webp',
  'assets/textures/japanese_cedar_planks_col.webp',
  'assets/textures/japanese_cedar_planks_nor.webp',
  'assets/textures/leafy_grass_arm.webp',
  'assets/textures/leafy_grass_col.webp',
  'assets/textures/leafy_grass_nor.webp',
  'assets/textures/mossy_rock_arm.webp',
  'assets/textures/mossy_rock_col.webp',
  'assets/textures/mossy_rock_nor.webp',
  'assets/textures/pine_bark_arm.webp',
  'assets/textures/pine_bark_col.webp',
  'assets/textures/pine_bark_nor.webp',
  'assets/textures/rock_face_arm.webp',
  'assets/textures/rock_face_col.webp',
  'assets/textures/rock_face_nor.webp',
  'assets/textures/sakura_bark_arm.webp',
  'assets/textures/sakura_bark_col.webp',
  'assets/textures/sakura_bark_nor.webp',
  'assets/fonts/mincho-600.woff2',
  'assets/fonts/mincho-800.woff2',
  'assets/fonts/gothic-500.woff2',
  'assets/fonts/gothic-700.woff2',
  'vendor/BufferGeometryUtils.js',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/favicon-48.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Réseau d'abord (pour recevoir les mises à jour), cache si hors ligne.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
