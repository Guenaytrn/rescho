const CACHE = 'rescho-v1';
const ASSETS = [
  '/rescho.html',
  '/manifest.json',
  '/icon.svg'
];

// Kurulum: tüm dosyaları önbelleğe al
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

// Aktivasyon: eski cache'leri temizle
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Fetch: önce cache, yoksa network
self.addEventListener('fetch', e => {
  // Gmail / Claude / Google API isteklerini bypass et (her zaman network)
  const url = e.request.url;
  if (
    url.includes('googleapis.com') ||
    url.includes('anthropic.com') ||
    url.includes('accounts.google.com') ||
    url.includes('fonts.googleapis.com') ||
    url.includes('fonts.gstatic.com')
  ) {
    e.respondWith(fetch(e.request).catch(() => new Response('Offline', {status: 503})));
    return;
  }

  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(response => {
        // Başarılı yanıtları cache'e ekle
        if (response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE).then(cache => cache.put(e.request, clone));
        }
        return response;
      }).catch(() => {
        // Offline ve cache'de de yoksa
        if (e.request.destination === 'document') {
          return caches.match('/rescho.html');
        }
      });
    })
  );
});
