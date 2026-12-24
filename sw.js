// Ăn Gì service worker: makes the app open offline and pick up new versions on their own.
// The page (index.html) is fetched fresh whenever there is a connection; everything else is
// addressed by content hash, so it is served from the cache and never goes stale.
const VERSION = "0f82847baf95";
const SHELL = ["./index.html","./shim.js?v=94c715c0df","./fonts/fonts.css?v=79b048e7c0","./manifest.webmanifest","./fonts/inter-latin-ext.woff2","./fonts/inter-latin.woff2","./fonts/inter-vietnamese.woff2","./fonts/outfit-latin-ext.woff2","./fonts/outfit-latin.woff2","./icon-192-dial-blend.png","./icon-512-dial-blend.png","./favicon-dial-blend.png"];
const CACHE = 'fuel-' + VERSION;
const PAGE = './index.html';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('fuel-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function page() {
  const cache = await caches.open(CACHE);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 4000);
  try {
    const fresh = await fetch(PAGE, { cache: 'no-cache', signal: ctl.signal });
    if (!fresh.ok) throw new Error('status ' + fresh.status);
    await cache.put(PAGE, fresh.clone());
    return fresh;
  } catch (e) {
    return (await cache.match(PAGE)) || Response.error();
  } finally {
    clearTimeout(timer);
  }
}

async function asset(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) await cache.put(request, res.clone());
  return res;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Only this app's own files. Requests to api.anthropic.com go straight to the network.
  if (url.origin !== self.location.origin || !url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  event.respondWith(request.mode === 'navigate' ? page() : asset(request));
});
