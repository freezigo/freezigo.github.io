/* SOP Builder build 73 (spec/example_fix_73.md part 1): the SOP Builder's own service worker, scope /sop/ on the Freezigo site. It only takes
   the SOP Builder's pages, so the Freezigo app's worker (scope /, sw-reload.js: "reload every open Freezigo page once" when a new Freezigo
   build takes over) no longer holds them: a new Freezigo build does not send an open SOP Builder page away, and a page opened at that moment
   does not wait on it. The page joins it on its first load online (ui/app.js joinOwnWorker); the SOP Builder on a PC (file://) never loads
   this file. The SOP Builder's own requests are never answered here: every file comes from the network, as without it.
   Build 79 (S3, spec/example_floor_79.md part 4): the Floor App (/sop/floor/) opens with no network. Its files (and the two it shares:
   config.js, engine/floor_run.js) come from the network first; each answer is kept; with no network the kept copy answers. Nothing else.
   Build 78d (the ERP chat's finding on erp_sop79c): the network is asked with cache 'no-cache', so the browser's own cache (GitHub Pages:
   max-age=600) never hands a floor page an older config.js or floor_run.js after a deploy; an unchanged file costs a 304.
   Build 88: the SOP Builder's own files are asked the same way (never kept): the page after a deploy is the new one at once.
   Build 91 (handover\FLOOR_PEOPLE.md part 12 A step 6): web push. Every push shows a notification, also while the app is open (the
   browser's rule for userVisibleOnly); its tag keeps one per call and a call that moved up the line rings again (renotify). A tap opens
   the Floor App: an open Floor App window is told the address, else a new one opens it. The address is always under /sop/floor/. */
const FLOOR_CACHE = 'sop-floor-v1';
/* build 82 (spec.md NEXT JOB 0t9): the Floor App installs like an app: its manifest and icons are kept too */
const FLOOR_FILES = /\/sop\/(floor\/(index\.html|floor\.js|floor\.css|manifest\.webmanifest|icons\/floor-(192|512)\.png)?|config\.js|engine\/floor_run\.js)$/;
/* build 84f (FROM_UI_CHAT_15DEC 2 g): the page that records a new SOP on the floor (/sop/record/) opens with no network too: its files and
   the ones it shares (config.js, the two schema files, the Supabase script, engine/online.js, store/online.js, engine/record.js) */
const RECORD_FILES = /\/sop\/(record\/(index\.html|record\.js|record\.css)?|config\.js|schema\/(sets|types)\.js|vendor\/supabase\.js|engine\/(select|rights|online|record)\.js|store\/online\.js|floor\/icons\/floor-192\.png)$/;
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (e) {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) { return; }
  const rec = RECORD_FILES.test(u.pathname) && (/\/sop\/record\//.test(u.pathname) || (e.request.referrer && /\/sop\/record\//.test(e.request.referrer)));
  if (!rec) {
    /* config.js and floor_run.js are kept only when a floor page asks for them; build 88 (erp_sop87's REPLY finding 1): every other SOP
       Builder file is asked of the network with cache 'no-cache' and kept nowhere, so an open PC never runs the old page for up to 10
       minutes after a deploy (GitHub Pages max-age=600; "View only: the database has data layout 1.17 and this page 1.16") */
    const floorAsk = FLOOR_FILES.test(u.pathname) && (/\/sop\/floor\//.test(u.pathname) || (e.request.referrer && /\/sop\/floor\//.test(e.request.referrer)));
    if (!floorAsk) {
      if (!/^\/sop\//.test(u.pathname) || /^\/sop\/(floor|record)\//.test(u.pathname)) { return; }
      const fresh = e.request.mode === 'navigate' ? new Request(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }) : new Request(e.request, { cache: 'no-cache' });
      e.respondWith(fetch(fresh).catch(function () { return fetch(e.request); }));
      return;
    }
  }
  /* a page load (mode navigate) cannot take new options: it is asked again by its address */
  const ask = e.request.mode === 'navigate' ? new Request(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }) : new Request(e.request, { cache: 'no-cache' });
  e.respondWith(fetch(ask).then(function (r) {
    if (r && r.ok) { const c = r.clone(); caches.open(FLOOR_CACHE).then(k => k.put(u.pathname, c)); }
    return r;
  }).catch(function () { return caches.open(FLOOR_CACHE).then(k => k.match(u.pathname)).then(m => m || Response.error()); }));
});

/* build 91: the push of the ERP's relay: { title, body, url, tag, kind } (kind: hold, help, machine, store or test) */
self.addEventListener('push', function (e) {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'Freezigo Floor', body: e.data ? e.data.text() : '' }; }
  const url = /^\/sop\/floor\//.test(String(d.url || '')) ? d.url : '/sop/floor/';
  e.waitUntil(self.registration.showNotification(d.title || 'Freezigo Floor', { body: d.body || '', tag: d.tag || undefined, renotify: !!d.tag,
    requireInteraction: d.kind !== 'test', icon: '/sop/floor/icons/floor-192.png', badge: '/sop/floor/icons/floor-192.png',
    vibrate: [400, 150, 400, 150, 400], data: { url: url } }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  const url = (e.notification.data && /^\/sop\/floor\//.test(String(e.notification.data.url || ''))) ? e.notification.data.url : '/sop/floor/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    const w = list.find(c => /\/sop\/floor\//.test(new URL(c.url).pathname));
    if (w) { w.postMessage({ floorRing: url }); return w.focus(); }
    return self.clients.openWindow(url);
  }));
});
