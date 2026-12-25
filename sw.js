// B13 Bingo service worker
const CACHE = 'b13-v1';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', e => e.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(k => k.startsWith('b13-') && k !== CACHE).map(k => caches.delete(k)));
  await self.clients.claim();
})()));

// app page: always try the network first, use the saved copy only when offline
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(e.request, { cache: 'no-store' });
      if (res.ok) await cache.put(e.request, res.clone());
      return res;
    } catch (err) {
      return (await cache.match(e.request)) || Response.error();
    }
  })());
});

// push message from the server
self.addEventListener('push', e => {
  let d = {};
  if (e.data) {
    try { d = e.data.json() || {}; } catch (err) { d = { body: e.data.text() }; }
  }
  e.waitUntil(self.registration.showNotification(d.title || 'B13 Bingo', {
    body: d.body || '',
    vibrate: [200, 100, 200],
    data: { url: d.url || './' }
  }));
});

// tapping the notification opens the app
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || './', self.registration.scope).href;
  e.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = list.find(c => c.url.startsWith(self.registration.scope));
    return open ? open.focus() : self.clients.openWindow(url);
  })());
});
