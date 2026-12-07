self.addEventListener('push', (event) => {
  let message = {}
  try {
    message = event.data ? event.data.json() : {}
  } catch {
    message = { body: event.data?.text() ?? '' }
  }
  event.waitUntil(
    self.registration.showNotification(message.title || 'TGN ASSIGNMENTS', {
      body: message.body || 'There is new activity in your workspace.',
      icon: '/tgn_logo.png',
      data: { url: message.url || '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL(event.notification.data?.url || '/', self.location.origin)
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const existing = clients.find((client) => new URL(client.url).origin === target.origin)
      if (existing) {
        existing.navigate(target.href)
        return existing.focus()
      }
      return self.clients.openWindow(target.href)
    }),
  )
})
