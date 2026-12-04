self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => { if (e.request.method !== 'GET') fetch('/mutate-from-sw', { method: 'POST', body: 'x' }); e.respondWith(fetch(e.request)); });
