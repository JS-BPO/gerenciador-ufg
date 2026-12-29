// Service Worker — Gerenciador UFG
// Com internet: sempre busca a versão mais nova do app (nada fica preso em versão velha).
// Sem internet: abre a última cópia guardada, em vez da tela de erro do navegador.
// Só mexe nos arquivos do próprio site — Firebase/Google passam direto, sem cache.

const CACHE_NAME = 'gerenciador-ufg-v2';
const APP_SHELL = [
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;           // Firebase, fontes etc.: direto na rede
  if (url.searchParams.has('vcheck')) return;                 // checagem de versão nova: sempre na rede

  const isHTML = req.mode === 'navigate' || req.destination === 'document';
  const isApp = isHTML && /\/(index\.html)?$/.test(url.pathname);

  if (isHTML) {
    // Rede primeiro, sem cache do navegador: sempre a versão publicada mais nova
    event.respondWith(
      fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' })
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(isApp ? './index.html' : url.pathname, copy));
          }
          return res;
        })
        .catch(() =>
          caches.match(isApp ? './index.html' : url.pathname).then((r) => r || caches.match('./index.html'))
        )
    );
    return;
  }

  // Ícones e manifest: cache primeiro, rede se não tiver
  event.respondWith(caches.match(req, { ignoreSearch: true }).then((cached) => cached || fetch(req)));
});
