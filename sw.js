const CACHE = 'nighthunt-v22-20270102-shared-signs';
const CORE = ['/', '/play/', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png', '/og.png', '/logo.png', '/play/avatar.png', '/play/buttons.css?v=12316055', '/play/nh-a.js?v=20270102b', '/play/nh-b.js', '/play/nh-c.js?v=20270102b', '/play/nh-fx.js'];
// shared Dawn libs the game loads by URL: saved for offline play, but never a reason for the install to fail
const SHARED = ['https://dawnstudio.app/lib/dawn-glyph/v1/dawn-glyph.js?v=1.18.0', 'https://dawnstudio.app/lib/dawn-map/v1/dawn-map.js?v=1.1.0'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE).then(() => c.addAll(SHARED).catch(() => {}))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  const shared = SHARED.includes(url.href);
  if (e.request.method !== 'GET' || (url.origin !== location.origin && !shared)) return;
  if (shared || e.request.mode === 'navigate' || url.pathname.startsWith('/play')) {
    // network-first for the game page so new builds land immediately; cache is the offline fallback
    e.respondWith(fetch(e.request).then(r => {
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request)));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
    const copy = r.clone();
    caches.open(CACHE).then(c => c.put(e.request, copy));
    return r;
  })));
});
