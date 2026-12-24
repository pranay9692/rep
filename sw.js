const CACHE = 'rezo-studio-v6';
const SHELL = ['./', './index.html', './styles.css', './manifest.json', './js/data.js', './js/api.js', './js/poster.js', './js/lyrics.js', './js/app.js'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const u = e.request.url;
  if (u.includes('/api/') || u.includes('saavncdn.com') || u.includes('saavn.sumit.co') || u.includes('lrclib.net') || u.includes('clients5.google.com') || u.includes('mymemory.translated.net')) return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html'))));
});
