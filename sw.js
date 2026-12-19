// Service worker : met le jeu en cache pour qu'il fonctionne hors ligne.
// Changez VERSION à chaque mise à jour pour forcer le rafraîchissement chez les joueurs.
const VERSION = 'kora-v22';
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
  'src/obstacles.js',
  'src/render.js',
  'src/assets.js',
  'src/kitsune.js',
  'src/pbr.js',
  'src/skins.js',
  'src/shop.js',
  'src/config.js',
  'src/leaderboard.js',
  'src/rankui.js',
  'vendor/three.module.min.js',
  'vendor/extras.module.min.js',
  'assets/logo.webp',
  'assets/ui-play.webp',
  'assets/ui-over.webp',
  'assets/ui-pause.webp',
  'assets/ui-shop.webp',
  'assets/ui-rank.webp',
  'assets/ui-coin.webp',
  'assets/textures/coin.webp',
  'assets/skins/kora.webp',
  'assets/skins/momo.webp',
  'assets/skins/matcha.webp',
  'assets/skins/ume.webp',
  'assets/skins/kinako.webp',
  'assets/skins/asagi.webp',
  'assets/skins/mikan.webp',
  'assets/skins/kohaku.webp',
  'assets/skins/tora.webp',
  'assets/skins/hannya.webp',
  'assets/skins/nami.webp',
  'assets/skins/hotaru.webp',
  'assets/skins/yatagarasu.webp',
  'assets/skins/byakko.webp',
  'assets/skins/kagutsuchi.webp',
  'assets/skins/daruma.webp',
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
  'assets/audio/music/partie.mp3',
  'assets/audio/chime-c6.mp3',
  'assets/audio/chime-e5.mp3',
  'assets/audio/chime-gs5.mp3',
  'assets/audio/cloth2.mp3',
  'assets/audio/cloth4.mp3',
  'assets/audio/gong.mp3',
  'assets/audio/hit-body.mp3',
  'assets/audio/hit-wood.mp3',
  'assets/audio/hit-wood2.mp3',
  'assets/audio/koto-b3.mp3',
  'assets/audio/koto-b4.mp3',
  'assets/audio/koto-b5.mp3',
  'assets/audio/koto-ds4.mp3',
  'assets/audio/koto-ds5.mp3',
  'assets/audio/koto-fs3.mp3',
  'assets/audio/koto-fs4.mp3',
  'assets/audio/koto-fs5.mp3',
  'assets/audio/koto-gliss-down.mp3',
  'assets/audio/koto-gliss-up.mp3',
  'assets/audio/land1.mp3',
  'assets/audio/land2.mp3',
  'assets/audio/shaku-a4.mp3',
  'assets/audio/shaku-d4.mp3',
  'assets/audio/shaku-d5.mp3',
  'assets/audio/shaku-fs4.mp3',
  'assets/audio/shaku-fs5.mp3',
  'assets/audio/shamisen-c5.mp3',
  'assets/audio/shamisen-c6.mp3',
  'assets/audio/shamisen-e5.mp3',
  'assets/audio/shamisen-gs5.mp3',
  'assets/audio/slide1.mp3',
  'assets/audio/step-wood.mp3',
  'assets/audio/taiko-chu.mp3',
  'assets/audio/taiko-chu2.mp3',
  'assets/audio/taiko-o-ff.mp3',
  'assets/audio/taiko-o-mf.mp3',
  'assets/audio/taiko-roll.mp3',
  'assets/audio/taiko-shime.mp3',
  'assets/audio/taiko-tom.mp3',
  'assets/audio/ui-confirm.mp3',
  'assets/audio/ui-select.mp3',
  'assets/audio/wood-hi.mp3',
  'assets/audio/wood-lo.mp3',
  'assets/audio/woosh1.mp3',
  'assets/audio/woosh2.mp3',
  'assets/audio/woosh3.mp3',
  'assets/audio/woosh4.mp3',
  'assets/audio/woosh5.mp3',
  'assets/audio/woosh6.mp3',
];

self.addEventListener('install', (e) => {
  // « reload » : les fichiers sont pris sur le serveur, jamais dans le cache du navigateur.
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Réseau d'abord (pour recevoir les mises à jour), cache si hors ligne.
// « no-cache » : le navigateur redemande toujours au serveur si le fichier a changé
// (sinon GitHub Pages laisse jusqu'à 10 minutes d'ancienne version).
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== location.origin) return;   // classement en ligne : jamais mis en cache
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
