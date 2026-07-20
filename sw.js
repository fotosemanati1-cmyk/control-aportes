/* Service Worker — funcionamiento 100% sin internet (cache-first) */
"use strict";

const CACHE = "aportes-v13";
const ARCHIVOS = [
  "./",
  "./index.html",
  "./css/estilos.css",
  "./js/datos.js",
  "./js/utilidades.js",
  "./js/app.js",
  "./vendor/xlsx.full.min.js",
  "./manifest.webmanifest",
  "./iconos/icono-192.png",
  "./iconos/icono-512.png",
  "./iconos/logo-iglesia.png",
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(claves =>
      Promise.all(claves.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

/* Red primero (para recibir actualizaciones), caché como respaldo (offline). */
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request).then(r => {
      const copia = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copia));
      return r;
    }).catch(() =>
      caches.match(e.request, { ignoreSearch: true })
        .then(resp => resp || caches.match("./index.html"))
    )
  );
});
