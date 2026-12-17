// Service worker : met le jeu en cache pour qu'il fonctionne hors ligne.
// Changez VERSION à chaque mise à jour pour forcer le rafraîchissement chez les joueurs.
const VERSION = 'kora-v6';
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
  'vendor/three.module.min.js',
  'vendor/extras.module.min.js',
  'assets/models/fox.glb',
  'assets/fonts/mincho-600.woff2',
  'assets/fonts/mincho-800.woff2',
  'assets/fonts/gothic-500.woff2',
  'assets/fonts/gothic-700.woff2',
  'vendor/BufferGeometryUtils.js',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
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
