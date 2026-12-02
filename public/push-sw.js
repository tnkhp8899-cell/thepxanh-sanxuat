// Thông báo đẩy từ máy chủ (Web Push): hiện thông báo khi app đóng, bấm vào → mở đúng màn hình.
self.addEventListener('push', (e) => {
  let m = {}; try { m = e.data ? e.data.json() : {} } catch { m = { title: 'Thép Xanh SX', body: e.data ? e.data.text() : '' } }
  const label = m.level === 'khan' ? 'Khẩn: ' : m.level === 'cao' ? '' : ''
  const icon = new URL('icon-192.png?v=5', self.registration.scope).href
  e.waitUntil(Promise.all([
    self.registration.showNotification(label + (m.title || 'Thép Xanh SX'), { body: m.body || '', tag: m.tag || m.title, icon, badge: icon, data: { url: m.url || '' }, renotify: true, requireInteraction: m.level === 'khan', vibrate: m.level === 'khan' ? [220, 90, 220, 90, 420] : [130, 80, 130] }),
    caches.open('fp-push-log').then((c) => c.put(new Request(new URL('__push/' + Date.now(), self.registration.scope).href), new Response(JSON.stringify(m)))).catch(() => {}),
  ]))
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const path = String((e.notification.data && e.notification.data.url) || '').replace(/^\//, ''), url = new URL(path, self.registration.scope).href
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ws) => { for (const w of ws) if (w.url.startsWith(self.registration.scope)) { w.navigate(url).catch(() => {}); return w.focus() } return self.clients.openWindow(url) }))
})
