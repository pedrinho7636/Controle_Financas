// Service worker: guarda os arquivos do app para funcionar sem internet.
// Só arquivos do próprio site. Os dados ficam no IndexedDB, não aqui.
const CACHE = 'gastos-v1';
const BASE = new URL('./', self.location).pathname;

self.addEventListener('install', (ev) => {
  ev.waitUntil(caches.open(CACHE).then((c) => c.addAll([BASE, BASE + 'manifest.webmanifest', BASE + 'icons/apple-touch-icon.png'])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (ev) => {
  const req = ev.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    // Página: tenta a rede (para pegar atualizações) e cai no cache offline.
    ev.respondWith(fetch(req).then((r) => { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(BASE, copia)); return r; }).catch(() => caches.match(BASE)));
    return;
  }
  // Arquivos com hash no nome: cache primeiro.
  ev.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => {
    if (r.ok) { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(req, copia)); }
    return r;
  })));
});
