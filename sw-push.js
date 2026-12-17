// w305 (Vishal 17 Dec 2026, Inventory Agent brief 5.1): phone notifications. The relay sends a short message sealed for
// this phone (title, body, the app page to open); tapping it opens that page in the app, or brings the open app forward.
self.addEventListener('push', (e) => {
  let m = { title: 'Freezigo', body: '', url: '#/', tag: '' }
  try { m = { ...m, ...(e.data ? e.data.json() : {}) } } catch { m.body = e.data ? e.data.text() : '' }
  e.waitUntil(self.registration.showNotification(m.title || 'Freezigo', {
    body: m.body, tag: m.tag || undefined, renotify: !!m.tag, icon: 'icon-192.png', badge: 'icon-64.png', data: { url: m.url || '#/' },
  }))
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const hash = String((e.notification.data && e.notification.data.url) || '#/')
  const base = self.registration.scope
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    const app = cs.find((c) => c.url.startsWith(base) && !/\/(sop|testlog|freezigo-iot-dashboard)\//.test(new URL(c.url).pathname))
    if (app) return app.focus().then((c) => c.navigate(base + hash)).catch(() => self.clients.openWindow(base + hash))
    return self.clients.openWindow(base + hash)
  }))
})
