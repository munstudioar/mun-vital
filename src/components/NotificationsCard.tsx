import { useState } from 'react'
import { BellRing } from 'lucide-react'
import { useSession } from '../lib/session'
import { saveSettings } from '../lib/api'
import { notifyPermission, requestNotifyPermission, showNotification } from '../lib/notify'
import { Button, Card, Toggle } from './ui'
import { useToast } from './Toast'
import { friendlyError } from '../lib/errors'

export function NotificationsCard({ compact }: { compact?: boolean }) {
  const { settings } = useSession()
  const toast = useToast()
  const [perm, setPerm] = useState(notifyPermission())
  if (!settings) return null

  const toggle = async (v: boolean) => {
    try {
      if (v && perm !== 'granted' && perm !== 'unsupported') {
        const p = await requestNotifyPermission()
        setPerm(p)
        if (p === 'denied') toast.error('El navegador bloqueó las notificaciones. Usaremos avisos dentro de la app.')
      }
      await saveSettings({ notifications_enabled: v })
      toast.ok(v ? 'Avisos activados' : 'Avisos desactivados')
    } catch (e) { toast.error(friendlyError(e)) }
  }

  const status = perm === 'granted' ? 'Notificaciones del sistema permitidas'
    : perm === 'denied' ? 'Bloqueadas en el navegador: los avisos se muestran dentro de la app'
    : perm === 'unsupported' ? 'Este navegador no admite notificaciones: avisos dentro de la app'
    : 'Al activarlos te vamos a pedir permiso'

  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BellRing className="h-5 w-5 text-ink-soft" strokeWidth={1.5} />
          <div>
            <p className="text-[15px]">Avisos {compact ? '(general)' : 'y recordatorios'}</p>
            <p className="text-[12px] text-ink-mute">{status}</p>
          </div>
        </div>
        <Toggle label="Activar avisos" checked={settings.notifications_enabled} onChange={toggle} />
      </div>
      {!compact && settings.notifications_enabled && perm === 'granted' && (
        <Button size="sm" variant="glass" className="mt-4" onClick={() => showNotification('MUN VITAL', 'Así se ven tus recordatorios.', 'test')}>Probar notificación</Button>
      )}
    </Card>
  )
}
