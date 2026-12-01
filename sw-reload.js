// w8: when a new build takes over from an older one, reload every open Freezigo page once,
// so nobody stays on the old screens (the old app code cannot do this by itself).
// w156: the pages are sent to their address after the take-over, not inside it. Inside activate's
// waitUntil, each page's reload waited for the take-over to finish and the take-over waited for the
// reloads, so open pages stopped answering and no Freezigo page opened for about 5 minutes (Chrome's
// limit), seen on 28 Nov and 1 Dec. The SOP Builder, Test Log and IoT dashboard pages are their own
// sites: they are left alone. (Fix from the SOP chat, handover erp_sop74b NOTE.)
let hadOld = false
self.addEventListener('install', () => { hadOld = !!self.registration.active })
self.addEventListener('activate', (e) => {
  const claimed = self.clients.claim()
  e.waitUntil(claimed)
  if (!hadOld) return
  const ownSite = /^\/(sop|testlog|freezigo-iot-dashboard)\//
  claimed
    .then(() => self.clients.matchAll({ type: 'window' }))
    .then((cs) => cs.forEach((c) => { if (!ownSite.test(new URL(c.url).pathname)) c.navigate(c.url).catch(() => null) }))
    .catch(() => null)
})
