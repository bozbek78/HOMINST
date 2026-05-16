// v3: HTML navigasyonları önbellekten verme — eski Next sayfası / JS takılı kalmasın
const CACHE_NAME = 'hominst-v3';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

function isHtmlNavigation(request) {
  if (request.mode === 'navigate') return true;
  const accept = request.headers.get('accept');
  return Boolean(accept && accept.includes('text/html'));
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const req = event.request;
  if (isHtmlNavigation(req)) {
    event.respondWith(fetch(req));
    return;
  }
  event.respondWith(fetch(req).catch(() => caches.match(req)));
});
