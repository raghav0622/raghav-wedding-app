// Offline support: pages and app files are served from the network when online,
// and from this cache when the signal is weak. Data itself is cached by the app.
const CACHE = 'mr-wedding-v43';
const SHELL = ['/', '/today', '/schedule', '/rooms', '/checklists', '/contacts', '/messages', '/print', '/admins', '/guest', '/debug',
  '/assets/app.css', '/assets/store.js', '/assets/shell.js', '/assets/ui.js', '/assets/venues.js', '/assets/audit.js', '/assets/touch.js', '/assets/firebase-config.js', '/hosting/bridge.mjs', '/manifest.webmanifest',
  '/img/couple-1.jpg', '/img/couple-2.jpg', '/img/couple-3.jpg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(SHELL.map(u => c.add(u)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === location.origin;
  const sdk = url.hostname === 'www.gstatic.com' || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com' || url.hostname === 'cdn.jsdelivr.net';
  if (!sameOrigin && !sdk) return;
  // Google sign-in: never cache or swallow /__/auth/handler, or the redirect back to the app.
  if (sameOrigin && (url.pathname.startsWith('/__/') || /(?:^|[?&#])(authType|firebaseError)=/.test(url.search + url.hash))) return;
  if (sdk) {                                  // versioned files: cache first
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return res; })));
    return;
  }
  e.respondWith(fetch(req).then(res => {      // own files: network first
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match('/'))));
});
