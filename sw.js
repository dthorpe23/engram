// Engram service worker: app shell + data precached; photos/faces cached as they are used.
const VERSION = 'engram-v2';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css?v=1', 'js/main.js?v=1', 'js/events.js', 'js/store.js', 'js/data.js', 'js/trial.js', 'js/ui.js',
  'data/manifest.json', 'data/words-en.json', 'data/names/index.json', 'data/names/english.json', 'data/intl/index.json', 'data/intl/latin.json', 'data/img-groups.json',
  'icons/icon-192.png', 'icons/apple-touch-icon.png',
];
const MEDIA = 'engram-media-v1';
const MEDIA_MAX = 600;

self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('engram-') && k !== VERSION && k !== MEDIA).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

async function trimMedia() {
  const c = await caches.open(MEDIA); const keys = await c.keys();
  if (keys.length > MEDIA_MAX) await Promise.all(keys.slice(0, keys.length - MEDIA_MAX).map((k) => c.delete(k)));
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/assets/')) {
    e.respondWith(caches.open(MEDIA).then(async (c) => {
      const hit = await c.match(e.request); if (hit) return hit;
      const res = await fetch(e.request); if (res.ok) { c.put(e.request, res.clone()); trimMedia(); } return res;
    }));
    return;
  }
  // app shell + data: network first (so updates land), cache fallback (so the bath works offline)
  e.respondWith(fetch(e.request).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); } return res; })
    .catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))));
});
