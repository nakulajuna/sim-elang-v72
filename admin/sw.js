/* V7.2.6: cache only exact public assets. Never cache pages, config, API or session data. */
'use strict';
const scope = new URL(self.registration.scope);
const CACHE_PREFIX = 'simguru-v71-admin-' + encodeURIComponent(scope.href) + '-';
const CACHE = CACHE_PREFIX + '10';
const absolute = path => new URL(path, scope).href;
const staticURLs = new Set([
  'style.css?v=7.2.4',
  'app.js?v=7.2.6-merge.1',
  'test-data.js?v=7.2.6-merge.1',
  'export-schema.js?v=7.2.6-merge.1',
  'export-core.js?v=7.2.6-merge.1',
  'export-page.js?v=7.2.6-merge.1',
  '../js/session.js?v=7.2.1',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png'
].map(absolute));
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache =>
    cache.addAll([...staticURLs].map(url => new Request(url, {
      cache:'reload', credentials:'omit', redirect:'error'
    })))));
  // Avoid activating while an archive or reset operation is open in another tab.
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request, {cache:'no-store'}).catch(() =>
      new Response('Panel administrator memerlukan koneksi internet. Sambungkan internet dan muat ulang.', {
        status:503, headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}
      })));
    return;
  }
  if (staticURLs.has(url.href)) {
    event.respondWith(caches.open(CACHE).then(async cache =>
      (await cache.match(url.href)) || fetch(request)));
  }
});
