const CACHE = 'dessert-run-shell-v1';
const ASSETS = ['/', '/web-app.js', '/manifest.webmanifest',
  '/icons/cookie-180.png', '/icons/cookie-192.png', '/icons/cookie-512.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(
    ASSETS.map(path => new Request(path, { cache: 'reload' }))
  )));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('dessert-run-shell-') && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  const path = url.pathname === '/index.html' ? '/' : url.pathname;
  if (!ASSETS.includes(path)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    let response;
    try {
      response = await fetch(request);
      if (response.ok) {
        if (!response.redirected) {
          try { await cache.put(path, response.clone()); } catch {}
        }
        return response;
      }
      if (response.status < 500) return response;
    } catch {}
    return (await cache.match(path)) || response || Response.error();
  })());
});
