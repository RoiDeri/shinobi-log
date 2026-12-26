// Paths are relative to this file, so the app works at a domain root or in a subfolder (GitHub Pages).
const CACHE = 'shinobi-v26';
const ASSETS = [
  './', './index.html', './tracker.html', './watch.html', './account.html', './friends.html', './privacy.html', './assets/css/app.css',
  './assets/dist/home.js', './assets/dist/tracker.js', './assets/dist/watch.js', './assets/dist/account.js', './assets/dist/friends.js',
  './assets/img/icon-512.png', './assets/img/icon-maskable-512.png', './assets/img/icon.svg', './manifest.webmanifest',
];
// Note: the supabase client (assets/dist/supabase.js) is NOT precached — it's loaded
// only when accounts are used, and runtime-cached on first use.

self.addEventListener('install', (e) => {
  // Fetch each asset fresh from the network (bypass the HTTP cache) so a new cache
  // version always picks up changed files (e.g. config.js) rather than stale copies.
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(ASSETS.map(u => fetch(u, { cache: 'reload' }).then(r => c.put(u, r)))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);

  // Cross-origin: only the Google Fonts are cached (stale-while-revalidate); everything
  // else (Supabase, shippuden.co.il, mp4upload) stays network-only.
  if (url.origin !== self.location.origin) {
    if (url.hostname.includes('fonts.g')) {
      e.respondWith(caches.open(CACHE).then(async (c) => {
        const hit = await c.match(e.request);
        const net = fetch(e.request).then(r => { c.put(e.request, r.clone()); return r; }).catch(() => hit);
        return hit || net;
      }));
    }
    return;
  }

  // Same-origin: cache-first with runtime caching; navigations fall back to the cached shell.
  e.respondWith(
    caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return r;
    }).catch(() => e.request.mode === 'navigate' ? caches.match('./index.html') : undefined))
  );
});
