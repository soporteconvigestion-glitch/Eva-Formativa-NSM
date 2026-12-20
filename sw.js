const CACHE_NAME = 'eval-formativa-v19';
const APP_SHELL = [
  './',
  './index.html',
  './docente.html',
  './escenaescolar.html',
  './manifest.json',
  './icons/icon.svg',
  './css/base.css',
  './css/student.css',
  './css/teacher.css',
  './css/print.css',
  './js/config.js',
  './js/escena_library.js',
  './js/api.js',
  './js/auth.js',
  './js/student.js',
  './js/teacher.js',
  './js/superuser.js',
  './js/app.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then((res) => {
        const clone = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        return res;
      })
      .catch(() => caches.match(req))
  );
});
