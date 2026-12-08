const CACHE_NAME = 'pocket-core-v4';

function scopeUrl(path) {
  return new URL(path, self.location.href).href;
}

const ROOT_URL = scopeUrl('./');
const INDEX_URL = scopeUrl('./index.html');
const APP_SHELL = [
  ROOT_URL,
  INDEX_URL,
  scopeUrl('./manifest.webmanifest'),
  scopeUrl('./icons/icon-192.png'),
  scopeUrl('./icons/icon-512.png'),
];

function discoverAssetUrls(html) {
  const assets = [];
  const attributePattern = /(?:src|href)="([^"]+)"/g;
  let match;
  while ((match = attributePattern.exec(html)) !== null) {
    const value = match[1];
    if (!value) continue;
    const url = new URL(value, INDEX_URL);
    if (url.origin !== self.location.origin) continue;
    assets.push(url.href);
  }
  return assets;
}

async function precacheAppShell() {
  const cache = await caches.open(CACHE_NAME);
  await cache.addAll(APP_SHELL);

  // Vite emits content-hashed JS/CSS names. Discover them from the built shell
  // instead of shipping a generated manifest or relying on runtime first load.
  const cachedIndex = await cache.match(INDEX_URL);
  const html = cachedIndex ? await cachedIndex.text() : '';
  const alreadyCached = new Set(APP_SHELL);
  const discoveredAssets = [...new Set(discoverAssetUrls(html))].filter(
    (url) => !alreadyCached.has(url),
  );
  if (discoveredAssets.length > 0) {
    await cache.addAll(discoveredAssets);
  }
}

async function matchOfflineShell() {
  return (
    (await caches.match(INDEX_URL)) ||
    (await caches.match(ROOT_URL)) ||
    (await caches.match(scopeUrl('./')))
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(precacheAppShell().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('pocket-core-') && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Navigation requests: network-first with offline fallback to cached index.html
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);
          if (response && response.ok) {
            const copy = response.clone();
            try {
              const cache = await caches.open(CACHE_NAME);
              await cache.put(INDEX_URL, copy);
            } catch {
              // A valid network response must not fail because cache storage is full.
            }
            return response;
          }
          return (await matchOfflineShell()) || response;
        } catch {
          return (await matchOfflineShell()) || Response.error();
        }
      })(),
    );
    return;
  }

  // Same-origin static assets (Vite hashed bundles, icons, manifest): cache-first + runtime fill
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    }),
  );
});
