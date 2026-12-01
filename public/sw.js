/**
 * Service Worker PWA untuk Undercover: Kasus Kejahatan Siber.
 * Sesuai spesifikasi proposal, gim berjalan secara online (tanpa mode offline),
 * sehingga fetch diteruskan langsung ke jaringan.
 */
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(fetch(event.request));
});
