/**
 * service-worker.js
 * Estrategia: cache-first para el "app shell" (HTML, CSS, JS propios) y
 * network-first con fallback a caché para recursos externos (CDN).
 * Los datos siempre viven en IndexedDB, nunca en este caché.
 */
const CACHE_NAME = 'mided-cache-v1';

const APP_SHELL = [
  '/',
  '/index.html',
  '/pages/cursos.html',
  '/pages/asignaturas.html',
  '/pages/estudiantes.html',
  '/pages/horario.html',
  '/pages/asistencia.html',
  '/pages/evaluacion.html',
  '/assets/css/main.css',
  '/assets/js/db.js',
  '/assets/js/utils.js',
  '/assets/js/app.js',
  '/assets/js/backup.js',
  '/assets/js/dashboard.js',
  '/assets/js/cursos.js',
  '/assets/js/asignaturas.js',
  '/assets/js/estudiantes.js',
  '/assets/js/horario.js',
  '/assets/js/asistencia.js',
  '/assets/js/evaluacion.js',
  '/manifest.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
  );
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

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const esRecursoPropio = url.origin === self.location.origin;

  if (esRecursoPropio) {
    // Cache-first para archivos propios del sistema
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request)
          .then((response) => {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
            return response;
          })
          .catch(() => caches.match('/index.html'));
      })
    );
  } else {
    // Network-first para CDN externos (fuentes, íconos, Chart.js)
    event.respondWith(
      fetch(request)
        .then((response) => {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          return response;
        })
        .catch(() => caches.match(request))
    );
  }
});
