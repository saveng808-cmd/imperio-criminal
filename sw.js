// Imperio Criminal — sw.js
// Guarda el juego en el móvil para poder jugar sin conexión. Solo lo activa la app de Android (android/), no la web.
// Con conexión siempre manda la última versión publicada; sin ella, la última que se bajó entera.
'use strict';

const CACHE = 'imperio-criminal';
const HOME = new URL('./', self.location).href;
const plain = (url) => url.split(/[?#]/)[0];
const isPage = (url) => plain(url) === HOME || plain(url) === `${HOME}index.html`;
const isImage = (url) => /\.(png|jpe?g|webp|svg)$/.test(plain(url));

let refreshing = null;

// Con mala cobertura no se espera eternamente: se abre lo que ya hay guardado
const within = (ms, job) => Promise.race([job, new Promise((_, no) => setTimeout(() => no(new Error('tarda')), ms))]);

// Baja una versión completa antes de darla por buena: así nunca se queda a medias
function refresh() {
  refreshing =
    refreshing ||
    (async () => {
      const cache = await caches.open(CACHE);
      const res = await fetch(HOME, { cache: 'no-cache' });
      if (!res.ok) return;
      const html = await res.clone().text();
      const code = [...html.matchAll(/(?:src|href)="([^":]+\.(?:js|css)(?:\?v=\d+)?)"/g)].map((m) => new URL(m[1], HOME).href);
      const texts = await Promise.all(
        code.map(async (url) => {
          let hit = await cache.match(url);
          if (!hit) {
            hit = await fetch(url);
            if (!hit.ok) throw new Error(url);
            await cache.put(url, hit.clone());
          }
          return hit.text();
        })
      );
      await cache.put(HOME, res);
      // Lo que ya no usa esta versión
      for (const req of await cache.keys()) if (/\.(js|css)$/.test(plain(req.url)) && !code.includes(req.url)) await cache.delete(req);

      // Las imágenes que nombra el juego, de una en una y sin prisa
      const all = [html, ...texts].join('\n');
      const faces = [...all.matchAll(/\['([\w-]+)', \d, \d, '/g)].map((m) => `assets/caras/${m[1]}.png`);
      const images = new Set([...(all.match(/assets\/[\w./-]+\.(?:png|jpe?g|webp|svg)/g) || []), ...faces]);
      for (const path of images) {
        const url = new URL(path, HOME).href;
        if (await cache.match(url)) continue;
        const img = await fetch(url).catch(() => null);
        if (img && img.ok) await cache.put(url, img);
      }
    })()
      .catch(() => {})
      .finally(() => {
        refreshing = null;
      });
  return refreshing;
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(self.clients.claim());
  refresh();
});

async function page(event) {
  try {
    const res = await within(6000, fetch(HOME, { cache: 'no-cache' }));
    if (!res.ok) throw new Error(res.status);
    event.waitUntil(refresh());
    return res;
  } catch (err) {
    const hit = await caches.match(HOME);
    if (hit) return hit;
    throw err;
  }
}

async function image(event, url) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(url);
  const net = fetch(url).then((res) => {
    if (res.ok) cache.put(url, res.clone());
    return res;
  });
  if (!hit) return net;
  event.waitUntil(net.catch(() => {}));
  return hit;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(HOME)) return;
  if (isPage(request.url)) event.respondWith(page(event));
  else if (isImage(request.url)) event.respondWith(image(event, plain(request.url)));
  else event.respondWith(caches.match(request.url).then((hit) => hit || fetch(request)));
});
