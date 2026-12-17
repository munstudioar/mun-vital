/// <reference lib="webworker" />
import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching'
declare const self: ServiceWorkerGlobalScope

cleanupOutdatedCaches()
precacheAndRoute(self.__WB_MANIFEST)

self.addEventListener('message', e => { if (e.data?.type === 'SKIP_WAITING') self.skipWaiting() })

// Push en segundo plano (Etapa 4: requiere la Edge Function de envío + claves VAPID)
self.addEventListener('push', e => {
  const data = (() => { try { return e.data?.json() } catch { return { title: 'MUN VITAL', body: e.data?.text() } } })() ?? {}
  e.waitUntil(self.registration.showNotification(data.title ?? 'MUN VITAL', {
    body: data.body ?? '', tag: data.tag ?? 'mun-vital', icon: self.registration.scope + 'icon-192.png', badge: self.registration.scope + 'icon-192.png', data: { url: data.url ?? self.registration.scope }
  }))
})

self.addEventListener('notificationclick', e => {
  e.notification.close()
  const url = (e.notification.data?.url as string) ?? self.registration.scope
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const open = all.find(c => 'focus' in c)
    if (open) return (open as WindowClient).focus()
    return self.clients.openWindow(url)
  })())
})
