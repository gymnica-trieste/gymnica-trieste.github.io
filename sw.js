// Service worker Gymnica: notifiche push + funzionamento offline di base
const CACHE = 'gymnica-v3'
const BASE = new URL(self.registration.scope).pathname
self.addEventListener('install', (e) => { self.skipWaiting() })
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})
// Navigazione: rete prima, copia in cache come riserva
self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== location.origin) return
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put(BASE, c)); return r }).catch(() => caches.match(BASE)))
  } else if (url.pathname.startsWith(BASE + 'assets/')) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put(req, c)); return r })))
  }
})
self.addEventListener('push', (e) => {
  let d = {}
  try { d = e.data ? e.data.json() : {} } catch { d = { title: 'Gymnica', body: e.data && e.data.text() } }
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.title || 'Gymnica 2.0', {
      body: d.body || '',
      icon: BASE + 'icon-192.png',
      badge: BASE + 'badge-96.png',
      tag: d.tag,
      renotify: !!d.tag,
      timestamp: d.ts || Date.now(),
      vibrate: d.urgent ? [120, 60, 120] : [80],
      requireInteraction: !!d.urgent && /^🔔/.test(d.title || ''),
      data: { url: d.url || '' },
    }),
    // pallino sull'icona dell'app
    (self.navigator && 'setAppBadge' in self.navigator) ? self.navigator.setAppBadge().catch(() => {}) : null,
  ]))
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const target = new URL((e.notification.data?.url || '').replace(/^\//, ''), self.registration.scope).href
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    for (const c of cs) { if ('focus' in c) { c.navigate(target).catch(() => {}); return c.focus() } }
    return self.clients.openWindow(target)
  }))
})
