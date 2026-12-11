// App Sport: service worker. Sorgente nel vault: 08-SPORT/APP/SITO/sw.js. L'app si apre anche senza rete; i dati non passano da qui.
const VERSIONE = 'app-sport-4';
const GUSCIO = ['./', './index.html', './manifest.webmanifest', './icona-192.png', './icona-512.png'];
const ATTESA_RETE_MS = 3000;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSIONE).then(c => c.addAll(GUSCIO)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSIONE).map(k => caches.delete(k)))));
  self.clients.claim();
});

function salva(req, res) {
  // «opaque»: il foglio di stile dei font arriva senza CORS, ma va salvato lo stesso.
  if (res && (res.ok || res.type === 'opaque')) {
    const copia = res.clone();
    caches.open(VERSIONE).then(c => c.put(req, copia));
  }
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin === location.origin) {
    // Prima la rete (aggiornamenti subito), con un limite di attesa; senza rete, la copia salvata.
    const rete = fetch(req).then(r => salva(req, r));
    const copia = () => caches.match(req, {ignoreSearch: true}).then(r => r || caches.match('./index.html'));
    e.respondWith(new Promise(resolve => {
      let fatto = false;
      const timer = setTimeout(() => copia().then(r => { if (r && !fatto) { fatto = true; resolve(r); } }), ATTESA_RETE_MS);
      rete.then(r => { if (!fatto) { fatto = true; clearTimeout(timer); resolve(r); } })
          .catch(() => copia().then(r => { if (!fatto) { fatto = true; clearTimeout(timer); resolve(r || Response.error()); } }));
    }));
  } else if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => salva(req, res))));
  }
  // Tutto il resto (lo script Google con i dati) va in rete senza passare dalla cache.
});
