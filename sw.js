/* Service worker: guarda la app en caché para usarla sin conexión.
   IMPORTANTE: cada vez que modifiques cualquier archivo de la app, cambia el número de VERSION
   para que los teléfonos descarguen la versión nueva. Los datos del usuario NO se tocan. */
const VERSION = 'life-dashboard-v1.0.0';
const FILES = [
  './', './index.html', './manifest.webmanifest', './css/styles.css',
  './js/app.js', './js/store.js',
  './js/data/db.js', './js/data/backup.js',
  './js/domain/domain.js', './js/domain/seed.js',
  './js/ui/helpers.js', './js/ui/components.js', './js/ui/charts.js', './js/ui/registro.js', './js/ui/items.js',
  './js/ui/hoy.js', './js/ui/habitos.js', './js/ui/rito.js', './js/ui/progreso.js', './js/ui/yo.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('message', (e) => { if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(r, { ignoreSearch: true }).then((hit) => hit || fetch(r).catch(() => (r.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
  );
});
