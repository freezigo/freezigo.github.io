/* SOP Builder build 73 (spec/example_fix_73.md part 1): the SOP Builder's own service worker, scope /sop/ on the Freezigo site. It only takes
   the SOP Builder's pages, so the Freezigo app's worker (scope /, sw-reload.js: "reload every open Freezigo page once" when a new Freezigo
   build takes over) no longer holds them: a new Freezigo build does not send an open SOP Builder page away, and a page opened at that moment
   does not wait on it. The page joins it on its first load online (ui/app.js joinOwnWorker); the SOP Builder on a PC (file://) never loads
   this file. The SOP Builder's own requests are never answered here: every file comes from the network, as without it.
   Build 79 (S3, spec/example_floor_79.md part 4): the Floor App (/sop/floor/) opens with no network. Its files (and the two it shares:
   config.js, engine/floor_run.js) come from the network first; each answer is kept; with no network the kept copy answers. Nothing else. */
const FLOOR_CACHE = 'sop-floor-v1';
const FLOOR_FILES = /\/sop\/(floor\/(index\.html|floor\.js|floor\.css)?|config\.js|engine\/floor_run\.js)$/;
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (e) {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin || !FLOOR_FILES.test(u.pathname)) { return; }
  /* config.js and floor_run.js are kept only when a floor page asks for them (the Builder's requests stay as they were) */
  if (!/\/sop\/floor\//.test(u.pathname) && !(e.request.referrer && /\/sop\/floor\//.test(e.request.referrer))) { return; }
  e.respondWith(fetch(e.request).then(function (r) {
    if (r && r.ok) { const c = r.clone(); caches.open(FLOOR_CACHE).then(k => k.put(u.pathname, c)); }
    return r;
  }).catch(function () { return caches.open(FLOOR_CACHE).then(k => k.match(u.pathname)).then(m => m || Response.error()); }));
});
