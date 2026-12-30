const V = 'japan-plan-7', FILES = ['./', 'index.html', 'app.js', 'config.js', 'sync.js', 'ideas.js', 'plan.lock', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('japan-plan-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
// Fresh copy first, saved copy when there is no signal.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin !== location.origin && !/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return;
  e.respondWith((u.origin === location.origin ? fetch(e.request, { cache: 'no-cache' }) : fetch(e.request)).then(r => { const c = r.clone(); if (r.ok) caches.open(V).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
