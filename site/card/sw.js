// Keeps the card working with no signal: answer from the cache, then refresh it for next time.
const CACHE = 'qr-business-card-5';
const FILES = ['./', 'qrcode.js', 'vcard.js', 'styles.js', 'link.js', 'photo.js', 'jsqr.js', 'icon.svg', 'icon-180.png', 'icon-512.png', 'manifest.webmanifest',
  ...['recursive', 'friendly', 'classic', 'classic-ext', 'modern', 'modern-ext', 'typewriter', 'typewriter-ext'].map((f) => `fonts/${f}.woff2`)];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('qr-business-card-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async (cache) => {
    const hit = await cache.match(e.request, { ignoreSearch: true });
    const fresh = fetch(e.request).then((res) => { if (res.ok) cache.put(e.request, res.clone()); return res; });
    if (!hit) return fresh;
    e.waitUntil(fresh.catch(() => {}));
    return hit;
  }));
});
