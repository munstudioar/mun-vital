import { useState } from 'react'
import { ChevronLeft, ChevronRight, Trash2, Bell } from 'lucide-react'
import { useData } from '../hooks/useData'
import { addWater, deleteWater, saveHydrationSettings, waterForDate, waterTotals } from '../lib/api'
import { useSession } from '../lib/session'
import { addDays, localTime, longDate, rangeDays, todayStr, WEEKDAYS_LETTER, weekdayOf, hhmm } from '../lib/time'
import { Button, Card, ErrorNote, Field, IconButton, Loading, Orb, PageHeader, Ring, Section, Toggle, cx } from '../components/ui'
import { useToast } from '../components/Toast'
import { friendlyError } from '../lib/errors'
import { NotificationsCard } from '../components/NotificationsCard'

export default function Hydration() {
  const toast = useToast()
  const { hydration } = useSession()
  const [date, setDate] = useState(todayStr())
  const [custom, setCustom] = useState('')
  const [adding, setAdding] = useState<number | null>(null)
  const from = addDays(todayStr(), -6)
  const { data, loading, error, reload } = useData(async () => {
    const [logs, totals] = await Promise.all([waterForDate(date), waterTotals(from, todayStr())])
    return { logs, totals }
  }, [date, from], ['water'])

  if (loading && !data) return <Loading />
  if (error && !data) return <ErrorNote error={error} onRetry={reload} />
  if (!data || !hydration) return <Loading />

  const goal = hydration.daily_goal_ml
  const total = data.logs.reduce((a, l) => a + l.amount_ml, 0)
  const isToday = date === todayStr()

  const add = async (ml: number) => {
    if (!(ml >= 1 && ml <= 5000)) return toast.error('Ingresá entre 1 y 5000 ml')
    setAdding(ml)
    try { await addWater(ml); toast.ok(`+${ml} ml guardados`); setCustom('') } catch (e) { toast.error(friendlyError(e)) } finally { setAdding(null) }
  }
  const save = async (patch: Parameters<typeof saveHydrationSettings>[0], msg = 'Configuración guardada') => {
    try { await saveHydrationSettings(patch); toast.ok(msg) } catch (e) { toast.error(friendlyError(e)) }
  }

  return (
    <div>
      <PageHeader eyebrow="Hidratación" title="Agua" />
      <div className="grid gap-4 md:grid-cols-5">
        <Orb tone="aqua" className="rise p-7 md:col-span-3">
          <div className="flex items-center justify-between">
            <IconButton dark label="Día anterior" onClick={() => setDate(addDays(date, -1))}><ChevronLeft className="h-4 w-4" /></IconButton>
            <p className="text-[15px]">{isToday ? 'Hoy' : longDate(date)}</p>
            <IconButton dark label="Día siguiente" onClick={() => !isToday && setDate(addDays(date, 1))} className={cx(isToday && 'opacity-30')}><ChevronRight className="h-4 w-4" /></IconButton>
          </div>
          <div className="my-7 flex justify-center">
            <Ring value={total / goal} size={220} stroke={12}>
              <div className="text-center">
                <p className="num text-[56px] leading-none">{Math.round((total / goal) * 100)}%</p>
                <p className="mt-2 text-[13px] text-white/75">{total} de {goal} ml</p>
              </div>
            </Ring>
          </div>
          <p className="text-center text-[15px] text-white/85">{total >= goal ? 'Objetivo cumplido' : `Te faltan ${goal - total} ml`}</p>
          {isToday && (
            <>
              <div className="mt-6 grid grid-cols-3 gap-2">
                {[150, 250, 500].map(ml => (
                  <button key={ml} onClick={() => add(ml)} disabled={adding !== null}
                    className="glass-dark h-14 rounded-2xl text-[16px] text-white transition active:scale-95 disabled:opacity-60">+{ml} ml</button>
                ))}
              </div>
              <form className="mt-3 flex gap-2" onSubmit={e => { e.preventDefault(); add(Number(custom)) }}>
                <input className="glass-dark h-12 min-w-0 flex-1 rounded-full px-5 text-[15px] text-white placeholder:text-white/60 outline-none"
                  inputMode="numeric" placeholder="Otra cantidad (ml)" value={custom} onChange={e => setCustom(e.target.value.replace(/\D/g, ''))} />
                <Button type="submit" disabled={!custom} className="!bg-white !text-ink">Agregar</Button>
              </form>
            </>
          )}
        </Orb>

        <div className="space-y-4 md:col-span-2">
          <Card className="rise">
            <p className="label mb-3">Registros {isToday ? 'de hoy' : 'del día'}</p>
            {data.logs.length === 0 ? <p className="py-3 text-[14px] text-ink-soft">Sin registros.</p> : (
              <ul className="max-h-72 divide-y divide-black/5 overflow-y-auto">
                {[...data.logs].reverse().map(l => (
                  <li key={l.id} className="flex items-center justify-between py-2.5">
                    <span className="text-[15px]">{l.amount_ml} ml</span>
                    <span className="flex items-center gap-2 text-[13px] text-ink-mute">{localTime(new Date(l.logged_at))}
                      <button aria-label="Eliminar registro" className="rounded-full p-1.5 hover:bg-black/5" onClick={async () => {
                        try { await deleteWater(l.id); toast.ok('Registro eliminado') } catch (e) { toast.error(friendlyError(e)) }
                      }}><Trash2 className="h-3.5 w-3.5" /></button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="rise">
            <p className="label mb-4">Últimos 7 días</p>
            <div className="flex h-28 items-end justify-between gap-2">
              {rangeDays(from, todayStr()).map(d => {
                const v = data.totals[d] ?? 0
                return (
                  <button key={d} onClick={() => setDate(d)} className="flex flex-1 flex-col items-center gap-1.5" title={`${v} ml`}>
                    <div className="relative flex h-24 w-full items-end">
                      <div className="absolute inset-x-0 border-t border-dashed border-black/15" style={{ bottom: `${Math.min(100, 100 * goal / Math.max(goal, ...Object.values(data.totals)))}%` }} />
                      <div className={cx('w-full rounded-full transition', v ? 'bg-gradient-to-t from-[#1f5bff] to-[#8ff3ff]' : 'bg-black/5', d === date && 'ring-2 ring-ink ring-offset-2 ring-offset-[#f3f3f1]')}
                        style={{ height: `${Math.max(6, (v / Math.max(goal, ...Object.values(data.totals))) * 100)}%` }} />
                    </div>
                    <span className={cx('text-[11px]', d === date ? 'text-ink' : 'text-ink-mute')}>{WEEKDAYS_LETTER[weekdayOf(d)]}</span>
                  </button>
                )
              })}
            </div>
          </Card>
        </div>
      </div>

      <Section title="Objetivo y recordatorios" className="mt-8">
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <Field label="Objetivo diario (ml)" hint="Entre 250 y 10.000 ml">
              <input key={goal} className="field" type="number" min={250} max={10000} step={50} defaultValue={goal}
                onBlur={e => { const v = Number(e.target.value); if (v !== goal) { if (v >= 250 && v <= 10000) save({ daily_goal_ml: v }, 'Objetivo actualizado'); else toast.error('El objetivo debe estar entre 250 y 10.000 ml') } }} />
            </Field>
          </Card>
          <Card>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Bell className="h-5 w-5 text-ink-soft" strokeWidth={1.5} />
                <div><p className="text-[15px]">Recordatorios de agua</p><p className="text-[12px] text-ink-mute">No suenan en tu horario de sueño</p></div>
              </div>
              <Toggle label="Recordatorios de agua" checked={hydration.reminders_enabled} onChange={v => save({ reminders_enabled: v }, v ? 'Recordatorios activados' : 'Recordatorios desactivados')} />
            </div>
            <div className={cx('mt-4 grid grid-cols-3 gap-3', !hydration.reminders_enabled && 'pointer-events-none opacity-40')}>
              <Field label="Cada (min)">
                <input key={hydration.interval_minutes} className="field" type="number" min={15} max={480} step={5} defaultValue={hydration.interval_minutes}
                  onBlur={e => { const v = Number(e.target.value); if (v !== hydration.interval_minutes) { if (v >= 15 && v <= 480) save({ interval_minutes: v }); else toast.error('Intervalo entre 15 y 480 min') } }} />
              </Field>
              <Field label="Desde">
                <input key={hydration.start_time} className="field" type="time" defaultValue={hhmm(hydration.start_time)}
                  onBlur={e => e.target.value && e.target.value !== hhmm(hydration.start_time) && save({ start_time: e.target.value })} />
              </Field>
              <Field label="Hasta">
                <input key={hydration.end_time} className="field" type="time" defaultValue={hhmm(hydration.end_time)}
                  onBlur={e => e.target.value && e.target.value !== hhmm(hydration.end_time) && save({ end_time: e.target.value })} />
              </Field>
            </div>
          </Card>
        </div>
        <div className="mt-4"><NotificationsCard compact /></div>
      </Section>
    </div>
  )
}
