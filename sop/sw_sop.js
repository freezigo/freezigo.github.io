/* SOP Builder build 73 (spec/example_fix_73.md part 1): the SOP Builder's own service worker, scope /sop/ on the Freezigo site. It holds
   no files and answers no request: every file comes from the network, as without it. It only takes the SOP Builder's pages, so the
   Freezigo app's worker (scope /, sw-reload.js: "reload every open Freezigo page once" when a new Freezigo build takes over) no longer
   holds them: a new Freezigo build does not send an open SOP Builder page away, and a page opened at that moment does not wait on it.
   The page joins it on its first load online (ui/app.js joinOwnWorker); the SOP Builder on a PC (file://) never loads this file. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
