const SHELL_CACHE = 'ds-deck-shell-jWQ0DgWJ-DCggbOoP';
const CORE_CACHE = 'ds-deck-core-v4.2.3';

const PRECACHE_URLS = [
  './assets/index-jWQ0DgWJ.js', './assets/index-DCggbOoP.css',
  './',
  './index.html',
  './emulator-frame.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

const CORE_CDN_PREFIX = 'https://cdn.emulatorjs.org/4.2.3/data/';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  const allowed = new Set([SHELL_CACHE, CORE_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key.startsWith('ds-deck-') && !allowed.has(key)).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) {
    return cached;
  }
  const response = await fetch(request);
  if (response && (response.ok || response.type === 'opaque')) {
    cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}

async function networkFirstNavigation(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  } catch {
    const exact = await cache.match(request, { ignoreSearch: true });
    if (exact) return exact;
    const fallback = await cache.match('./index.html');
    if (fallback) return fallback;
    throw new Error('Offline und nicht im Cache.');
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = request.url;

  // Cache-First for pinned EmulatorJS core, WASM, and data files (offline flight mode)
  if (url.startsWith(CORE_CDN_PREFIX)) {
    event.respondWith(cacheFirst(request, CORE_CACHE));
    return;
  }

  const parsed = new URL(url);
  if (parsed.origin !== self.location.origin) {
    return;
  }

  // Navigation requests (index.html & emulator-frame.html)
  if (request.mode === 'navigate') {
    event.respondWith(networkFirstNavigation(request));
    return;
  }

  // Same-origin app shell & hashed Vite assets (Cache-First)
  event.respondWith(cacheFirst(request, SHELL_CACHE));
});
