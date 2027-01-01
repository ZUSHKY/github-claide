/* Garde l'appli utilisable sans réseau : réseau d'abord, copie locale en secours. L'API n'est jamais mise en cache. */
const CACHE = 'poids-chiche-v11';
const COQUILLE = ['/', '/app.css', '/app.js', '/data.js', '/scan.js', '/manifest.webmanifest', '/icones/icone-192.png', '/fonts/space-grotesk-latin-700-normal.woff2', '/fonts/inter-latin-400-normal.woff2', '/fonts/inter-latin-600-normal.woff2'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(COQUILLE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const copie = r.clone(); caches.open(CACHE).then((c) => c.put(e.request.mode === 'navigate' ? '/' : e.request, copie)); }
    return r;
  }).catch(() => caches.match(e.request.mode === 'navigate' ? '/' : e.request).then((r) => r || caches.match('/'))));
});
