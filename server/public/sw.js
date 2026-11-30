const CACHE_NAME = 'generus-x-kendel-v19';
const CORE = [
  '/login.html',
  '/dashboard.html',
  '/generus.html',
  '/kelas.html',
  '/akun.html',
  '/jadwal.html',
  '/cetak-qr.html',
  '/laporan.html',
  '/arsip.html',
  '/scan.html',
  '/materi.html',
  '/reset-password.html',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
  '/jsQR.js',
  '/nav-shell.js',
  '/app.css',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.allSettled(
        CORE.map((url) => cache.add(url))
      ))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(
        names
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  // Jangan intercept '/' (redirect 302) maupun endpoint '/api/'.
  if (url.pathname === '/' || url.pathname.startsWith('/api/')) return;

  if (event.request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(event.request);
        if (response.status === 200 && response.type === 'basic' && !response.redirected) {
          try {
            await cache.put(event.request, response.clone());
          } catch {
            // Abaikan gagal simpan cache; tetap kembalikan respons jaringan.
          }
        }
        return response;
      } catch (error) {
        const cached = await cache.match(event.request);
        if (cached && !cached.redirected) return cached;
        const fallback = await cache.match('/login.html');
        if (fallback && !fallback.redirected) return fallback;
        throw error;
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(event.request);
    if (cached && !cached.redirected) return cached;

    const response = await fetch(event.request);
    if (response.status === 200 && response.type === 'basic' && !response.redirected) {
      try {
        await cache.put(event.request, response.clone());
      } catch {
        // Respons jaringan tetap dikembalikan jika penyimpanan cache gagal.
      }
    }

    return response;
  })());
});
