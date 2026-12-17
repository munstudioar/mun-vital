import { useState } from 'react'
import { LogOut, Moon, Sun, ListChecks, BedDouble, Smartphone } from 'lucide-react'
import { useSession } from '../lib/session'
import { saveProfile, saveSettings } from '../lib/api'
import { supabase } from '../lib/supabase'
import type { UserSettings } from '../lib/types'
import { DEFAULT_TZ, hhmm } from '../lib/time'
import { Button, Card, Field, Loading, PageHeader, Section, Toggle, cx } from '../components/ui'
import { NotificationsCard } from '../components/NotificationsCard'
import { useToast } from '../components/Toast'
import { friendlyError } from '../lib/errors'

export default function Settings() {
  const { settings, session, displayName } = useSession()
  const toast = useToast()
  const [name, setName] = useState(displayName ?? '')
  if (!settings) return <Loading />

  const save = async (patch: Partial<UserSettings>, msg = 'Guardado') => {
    try { await saveSettings(patch); toast.ok(msg) } catch (e) { toast.error(friendlyError(e)) }
  }

  return (
    <div>
      <PageHeader eyebrow="Configuración" title="Ajustes" />
      <div className="space-y-8">
        <Section title="Perfil">
          <Card className="space-y-4">
            <Field label="¿Cómo querés que te salude?">
              <div className="flex gap-2">
                <input className="field" maxLength={60} value={name} onChange={e => setName(e.target.value)} placeholder="Tu nombre" />
                <Button variant="glass" onClick={async () => { try { await saveProfile(name); toast.ok('Nombre guardado') } catch (e) { toast.error(friendlyError(e)) } }}>Guardar</Button>
              </div>
            </Field>
            <p className="text-[13px] text-ink-mute">Sesión iniciada como {session?.user.email}</p>
          </Card>
        </Section>

        <Section title="Recordatorios">
          <div className="space-y-3">
            <NotificationsCard />
            <div className={cx('space-y-3', !settings.notifications_enabled && 'pointer-events-none opacity-45')}>
              <ReminderRow icon={<BedDouble className="h-5 w-5" strokeWidth={1.5} />} title="Hora de acostarse" text="Te avisa para empezar a desconectarte."
                enabled={settings.bedtime_reminder} time={settings.bedtime_time}
                onToggle={v => save({ bedtime_reminder: v })} onTime={t => save({ bedtime_time: t })} />
              <ReminderRow icon={<Sun className="h-5 w-5" strokeWidth={1.5} />} title="Hora de levantarse" text="Y te recuerda registrar tu descanso."
                enabled={settings.wake_reminder} time={settings.wake_time}
                onToggle={v => save({ wake_reminder: v })} onTime={t => save({ wake_time: t })} />
              <ReminderRow icon={<ListChecks className="h-5 w-5" strokeWidth={1.5} />} title="Hábitos del día" text="Un repaso de lo que te queda pendiente."
                enabled={settings.habit_reminder} time={settings.habit_reminder_time}
                onToggle={v => save({ habit_reminder: v })} onTime={t => save({ habit_reminder_time: t })} />
              <p className="px-1 text-[12px] text-ink-mute">Los recordatorios de agua se configuran en Hidratación.</p>
            </div>
          </div>
        </Section>

        <Section title="Horario de sueño (sin avisos)">
          <Card>
            <div className="flex items-center gap-3"><Moon className="h-5 w-5 text-ink-soft" strokeWidth={1.5} /><p className="text-[14px] text-ink-soft">Durante este rango no se muestran recordatorios de agua ni de hábitos.</p></div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <Field label="Desde"><input key={settings.quiet_start} className="field" type="time" defaultValue={hhmm(settings.quiet_start)} onBlur={e => e.target.value && e.target.value !== hhmm(settings.quiet_start) && save({ quiet_start: e.target.value })} /></Field>
              <Field label="Hasta"><input key={settings.quiet_end} className="field" type="time" defaultValue={hhmm(settings.quiet_end)} onBlur={e => e.target.value && e.target.value !== hhmm(settings.quiet_end) && save({ quiet_end: e.target.value })} /></Field>
            </div>
          </Card>
        </Section>

        <Section title="Zona horaria">
          <Card className="flex items-center justify-between gap-3">
            <div><p className="text-[15px]">{settings.timezone.replace(/_/g, ' ')}</p><p className="text-[12px] text-ink-mute">Fechas, días y horarios se calculan con esta zona.</p></div>
            {settings.timezone !== DEFAULT_TZ && <Button size="sm" variant="glass" onClick={() => save({ timezone: DEFAULT_TZ }, 'Zona horaria actualizada')}>Usar Mendoza</Button>}
          </Card>
        </Section>

        <Section title="App">
          <Card className="flex gap-3">
            <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-ink-soft" strokeWidth={1.5} />
            <div className="text-[14px] text-ink-soft">
              <p className="text-ink">Instalala en tu celular</p>
              <p className="mt-1"><b className="font-medium">iPhone:</b> abrila en Safari → Compartir → “Agregar a inicio”.<br /><b className="font-medium">Android:</b> en Chrome → menú ⋮ → “Instalar app”.</p>
              <p className="mt-2 text-[12px] text-ink-mute">En iPhone, las notificaciones solo funcionan con la app instalada en la pantalla de inicio.</p>
            </div>
          </Card>
        </Section>

        <Button variant="danger" onClick={async () => { await supabase.auth.signOut() }}><LogOut className="h-4 w-4" /> Cerrar sesión</Button>
        <p className="pb-4 text-[11px] tracking-[0.2em] text-ink-mute">MUN VITAL · PERSONAL WELLNESS · MUN STUDIO</p>
      </div>
    </div>
  )
}

function ReminderRow({ icon, title, text, enabled, time, onToggle, onTime }: {
  icon: React.ReactNode; title: string; text: string; enabled: boolean; time: string; onToggle: (v: boolean) => void; onTime: (t: string) => void
}) {
  return (
    <Card className="flex flex-wrap items-center gap-4 !py-4">
      <span className="text-ink-soft">{icon}</span>
      <div className="min-w-[160px] flex-1"><p className="text-[15px]">{title}</p><p className="text-[12px] text-ink-mute">{text}</p></div>
      <input key={time} type="time" aria-label={`Hora · ${title}`} className={cx('field !w-[120px] !py-2', !enabled && 'opacity-50')} defaultValue={hhmm(time)}
        onBlur={e => e.target.value && e.target.value !== hhmm(time) && onTime(e.target.value)} />
      <Toggle label={title} checked={enabled} onChange={onToggle} />
    </Card>
  )
}
