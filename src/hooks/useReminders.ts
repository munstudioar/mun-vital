import { useEffect, useRef } from 'react'
import { useSession } from '../lib/session'
import { localDate, localTime, inTimeRange, hhmm } from '../lib/time'
import { showNotification } from '../lib/notify'
import { useToast } from '../components/Toast'
import { supabase } from '../lib/supabase'
import { subscribe } from '../lib/bus'

const KEY = 'mv_reminders_fired' // solo registro técnico de avisos ya mostrados (no datos personales)
const fired = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') } catch { return {} } }
const mark = (k: string, v: string) => { try { localStorage.setItem(KEY, JSON.stringify({ ...fired(), [k]: v })) } catch { /* */ } }

/** Recordatorios mientras la app está abierta (o en segundo plano reciente en el navegador). */
export function useReminders() {
  const { settings, hydration } = useSession()
  const toast = useToast()
  const lastWater = useRef<number>(0)

  // última toma de agua registrada (de cualquier dispositivo)
  useEffect(() => {
    const load = async () => {
      const { data } = await supabase.from('water_logs').select('logged_at').order('logged_at', { ascending: false }).limit(1).maybeSingle()
      if (data) lastWater.current = new Date(data.logged_at).getTime()
    }
    load()
    return subscribe(['water'], load)
  }, [])

  useEffect(() => {
    if (!settings || !hydration) return
    const tick = async () => {
      if (!settings.notifications_enabled) return
      const now = new Date()
      const t = localTime(now)
      const day = localDate(now)
      const quiet = inTimeRange(t, hhmm(settings.quiet_start), hhmm(settings.quiet_end))
      const f = fired()
      const send = async (key: string, stamp: string, title: string, body: string) => {
        if (f[key] === stamp) return
        mark(key, stamp)
        const shown = await showNotification(title, body, key)
        if (!shown) toast.ok(`${title} · ${body}`)
      }

      if (hydration.reminders_enabled && !quiet && inTimeRange(t, hhmm(hydration.start_time), hhmm(hydration.end_time))) {
        const interval = hydration.interval_minutes * 60000
        const lastFired = Number(f.water_ts || 0)
        const since = now.getTime() - Math.max(lastWater.current, lastFired)
        if (since >= interval) {
          mark('water_ts', String(now.getTime()))
          const shown = await showNotification('Hora de tomar agua', 'Un vaso ahora suma a tu objetivo del día.', 'water')
          if (!shown) toast.ok('Hora de tomar agua 💧')
        }
      }
      if (settings.bedtime_reminder && t === hhmm(settings.bedtime_time)) await send('bed', day, 'Hora de ir a descansar', 'Dejá el celular y preparate para dormir.')
      if (settings.wake_reminder && t === hhmm(settings.wake_time)) await send('wake', day, 'Buen día', 'Registrá tu descanso de anoche en MUN VITAL.')
      if (settings.habit_reminder && !quiet && t === hhmm(settings.habit_reminder_time)) await send('habit', day, 'Revisá tus hábitos', 'Mirá qué te queda pendiente hoy.')
    }
    tick()
    const id = setInterval(tick, 30000)
    return () => clearInterval(id)
  }, [settings, hydration, toast])
}
