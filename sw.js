// Service Worker: hält die App offline verfügbar.
// Strategie: erst Netz (damit Änderungen sofort ankommen), nach 4 s oder ohne Netz aus dem Speicher.
// Gespeichert wird alles von der eigenen Seite plus das Firebase-SDK (gstatic), damit der
// Anmeldezustand auch offline geladen werden kann. Firestore-Anfragen laufen nie über den Speicher.
const CACHE = 'schachtrainer-v1';
const CORE = ['./', 'index.html', 'css/style.css', 'manifest.webmanifest', 'icon.svg',
  'js/app.js', 'js/board.js', 'js/chess.min.js', 'js/content.js', 'js/coach.js', 'js/engine.js',
  'js/srs.js', 'js/cloud.js', 'js/firebase-config.js'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

function cacheable(url) {
  return url.origin === self.location.origin
    || url.hostname === 'www.gstatic.com'
    || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (!cacheable(url)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const net = fetch(req).then(res => {
      if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
      return res;
    });
    net.catch(() => {});
    const timeout = new Promise(r => setTimeout(r, 4000));
    try {
      const res = await Promise.race([net, timeout]);
      if (res) return res;
    } catch {}
    const hit = await cache.match(req, { ignoreSearch: url.origin === self.location.origin });
    if (hit) return hit;
    return net; // nichts im Speicher: auf das Netz warten (oder dessen Fehler)
  })());
});
