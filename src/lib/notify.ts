// Notificaciones locales: usa el service worker si está disponible (se ven aunque la pestaña esté de fondo).
export const notifySupported = () => typeof window !== 'undefined' && 'Notification' in window
export const notifyPermission = (): NotificationPermission | 'unsupported' => notifySupported() ? Notification.permission : 'unsupported'

export async function requestNotifyPermission() {
  if (!notifySupported()) return 'unsupported' as const
  return Notification.requestPermission()
}

export async function showNotification(title: string, body: string, tag: string) {
  if (!notifySupported() || Notification.permission !== 'granted') return false
  const opts: NotificationOptions = { body, tag, icon: `${import.meta.env.BASE_URL}icon-192.png`, badge: `${import.meta.env.BASE_URL}icon-192.png` }
  try {
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined
    if (reg) await reg.showNotification(title, opts)
    else new Notification(title, opts)
    return true
  } catch { return false }
}
