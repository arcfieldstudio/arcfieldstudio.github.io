/* Normwerk Offline Service Worker — leichtgewichtig, 0 Abhängigkeiten */
const CACHE_PREFIX = 'arcfield-normwerk-';
const CACHE_NAME = CACHE_PREFIX + 'v2';
const SCOPE = new URL('./', self.location.href);
const INDEX = new URL('index.html', SCOPE).href;
const CORE_URLS = ['', 'index.html', 'manifest.webmanifest'].map((path) => new URL(path, SCOPE).href);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_URLS)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME).map((k) => caches.delete(k))),
    ).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (!url.href.startsWith(SCOPE.href)) return;

  // Statische gebündelte Assets (/assets/*): Cache-First
  if (url.pathname.startsWith(SCOPE.pathname + 'assets/')) {
    event.respondWith(
      caches.match(req, { cacheName: CACHE_NAME }).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((resp) => {
          if (resp.ok) {
            const copy = resp.clone();
            void caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return resp;
        });
      }),
    );
    return;
  }

  // HTML-Routen: Network-First mit Offline-Cache-Fallback
  event.respondWith(
    fetch(req)
      .then((resp) => {
        if (resp.ok) {
          const copy = resp.clone();
          void caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return resp;
      })
      .catch(() => caches.match(req, { cacheName: CACHE_NAME }).then((cached) => cached || (req.mode === 'navigate' ? caches.match(INDEX, { cacheName: CACHE_NAME }) : Response.error()))),
  );
});
