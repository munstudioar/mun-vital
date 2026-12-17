import { useState } from 'react'
import { Pencil, Plus, Trash2, Moon, Sun } from 'lucide-react'
import { useData } from '../hooks/useData'
import { deleteSleep, saveSleep, sleepBetween, sleepHistory, sleepMinutes } from '../lib/api'
import { useSession } from '../lib/session'
import type { SleepLog } from '../lib/types'
import { addDays, fmtHoursMin, localDate, localTime, rangeDays, shortDate, todayStr, zonedToDate, WEEKDAYS_LETTER, weekdayOf, hhmm } from '../lib/time'
import { Button, Card, Empty, ErrorNote, Field, IconButton, Loading, Orb, PageHeader, Section, Sheet, cx } from '../components/ui'
import { useToast } from '../components/Toast'
import { friendlyError } from '../lib/errors'

export default function Sleep() {
  const toast = useToast()
  const [editing, setEditing] = useState<SleepLog | 'new' | null>(null)
  const from = addDays(todayStr(), -6)
  const { data, loading, error, reload } = useData(async () => {
    const [history, week] = await Promise.all([sleepHistory(30), sleepBetween(from, todayStr())])
    return { history, week }
  }, [from], ['sleep'])

  if (loading && !data) return <Loading />
  if (error && !data) return <ErrorNote error={error} onRetry={reload} />
  if (!data) return null

  const last = data.history[0]
  const perDay = rangeDays(from, todayStr()).map(d => ({ d, min: data.week.filter(s => s.wake_date === d).reduce((a, s) => a + sleepMinutes(s), 0) }))
  const withData = perDay.filter(p => p.min > 0)
  const avg = withData.length ? withData.reduce((a, p) => a + p.min, 0) / withData.length : 0
  const maxMin = Math.max(9 * 60, ...perDay.map(p => p.min))

  return (
    <div>
      <PageHeader eyebrow="Sueño y descanso" title="Descanso" action={<Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> <span className="hidden sm:inline">Registrar</span></Button>} />
      <div className="grid gap-4 md:grid-cols-5">
        <Orb tone="indigo" className="rise p-7 md:col-span-3">
          <p className="text-[15px] leading-tight">último descanso<br /><span className="text-white/60">{last ? `${shortDate(localDate(new Date(last.bed_at)))} → ${shortDate(last.wake_date)}` : 'sin registros'}</span></p>
          {last ? (
            <>
              <p className="num mt-8 text-[84px] leading-none">{(sleepMinutes(last) / 60).toFixed(1)}<span className="text-[28px] text-white/60"> h</span></p>
              <div className="mt-6 flex gap-6 text-[14px] text-white/80">
                <span className="flex items-center gap-2"><Moon className="h-4 w-4" strokeWidth={1.5} /> {localTime(new Date(last.bed_at))}</span>
                <span className="flex items-center gap-2"><Sun className="h-4 w-4" strokeWidth={1.5} /> {localTime(new Date(last.wake_at))}</span>
                <span>{fmtHoursMin(sleepMinutes(last))}</span>
              </div>
            </>
          ) : (
            <div className="mt-8">
              <p className="text-[22px] leading-tight">Registrá a qué hora te acostaste y te levantaste.</p>
              <Button onClick={() => setEditing('new')} className="mt-6 !bg-white !text-ink">Registrar descanso</Button>
            </div>
          )}
        </Orb>
        <Card className="rise md:col-span-2">
          <div className="flex items-baseline justify-between">
            <p className="label">Promedio · 7 días</p>
            <p className="num text-[28px]">{avg ? (avg / 60).toFixed(1) : '0'}<span className="text-[14px] text-ink-mute"> h</span></p>
          </div>
          <div className="mt-5 flex h-32 items-end justify-between gap-2">
            {perDay.map(p => (
              <div key={p.d} className="flex flex-1 flex-col items-center gap-1.5" title={p.min ? fmtHoursMin(p.min) : 'Sin registro'}>
                <div className="flex h-28 w-full items-end">
                  <div className={cx('w-full rounded-full', p.min ? 'bg-gradient-to-t from-[#2c2090] to-[#b59cff]' : 'bg-black/5')} style={{ height: `${Math.max(6, (p.min / maxMin) * 100)}%` }} />
                </div>
                <span className={cx('text-[11px]', p.d === todayStr() ? 'text-ink' : 'text-ink-mute')}>{WEEKDAYS_LETTER[weekdayOf(p.d)]}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[12px] text-ink-mute">{withData.length} de 7 noches registradas</p>
        </Card>
      </div>

      <Section title="Historial" className="mt-8">
        {data.history.length === 0 ? <Empty title="Sin registros" text="Cada descanso que registres aparece acá." /> : (
          <div className="space-y-2">
            {data.history.map(s => (
              <Card key={s.id} className="flex items-center gap-4 !p-4">
                <div className="w-16"><p className="num text-[24px] leading-none">{(sleepMinutes(s) / 60).toFixed(1)}</p><p className="text-[11px] text-ink-mute">horas</p></div>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px]">{shortDate(localDate(new Date(s.bed_at)))} {localTime(new Date(s.bed_at))} → {shortDate(s.wake_date)} {localTime(new Date(s.wake_at))}</p>
                  {s.notes && <p className="truncate text-[12px] text-ink-mute">{s.notes}</p>}
                </div>
                <IconButton label="Editar" onClick={() => setEditing(s)}><Pencil className="h-4 w-4" strokeWidth={1.5} /></IconButton>
                <IconButton label="Eliminar" onClick={async () => {
                  if (!confirm('¿Eliminar este registro de descanso?')) return
                  try { await deleteSleep(s.id); toast.ok('Registro eliminado') } catch (e) { toast.error(friendlyError(e)) }
                }}><Trash2 className="h-4 w-4" strokeWidth={1.5} /></IconButton>
              </Card>
            ))}
          </div>
        )}
      </Section>
      {editing && <SleepForm initial={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

function SleepForm({ initial, onClose }: { initial: SleepLog | null; onClose: () => void }) {
  const toast = useToast()
  const { settings } = useSession()
  const today = todayStr()
  const defBed = hhmm(settings?.bedtime_time) || '23:00'
  const defWake = hhmm(settings?.wake_time) || '07:30'
  const [bd, setBd] = useState(initial ? localDate(new Date(initial.bed_at)) : defBed > defWake ? addDays(today, -1) : today)
  const [bt, setBt] = useState(initial ? localTime(new Date(initial.bed_at)) : defBed)
  const [wd, setWd] = useState(initial ? initial.wake_date : today)
  const [wt, setWt] = useState(initial ? localTime(new Date(initial.wake_at)) : defWake)
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [saving, setSaving] = useState(false)

  const bed = zonedToDate(bd, bt)
  const wake = zonedToDate(wd, wt)
  const minutes = (wake.getTime() - bed.getTime()) / 60000
  const valid = minutes > 0 && minutes <= 24 * 60 && wake.getTime() <= Date.now() + 60000

  // si cambiás la hora de acostarte, la fecha se ajusta sola (antes o después de medianoche)
  const changeBedTime = (t: string) => { setBt(t); if (!initial) setBd(t > wt ? addDays(wd, -1) : wd) }

  const submit = async () => {
    if (!valid) return toast.error(minutes <= 0 ? 'La hora de levantarte tiene que ser posterior a la de acostarte' : 'Revisá las fechas: el descanso no puede superar 24 h ni ser futuro')
    setSaving(true)
    try { await saveSleep({ id: initial?.id, bed_at: bed, wake_at: wake, notes: notes.trim() || null }); toast.ok('Descanso guardado'); onClose() }
    catch (e) { toast.error(friendlyError(e)) } finally { setSaving(false) }
  }
  return (
    <Sheet open onClose={onClose} title={initial ? 'Editar descanso' : 'Registrar descanso'}>
      <div className="space-y-4">
        <p className="label">Me acosté</p>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Fecha"><input className="field" type="date" value={bd} max={today} onChange={e => setBd(e.target.value)} /></Field>
          <Field label="Hora"><input className="field" type="time" value={bt} onChange={e => changeBedTime(e.target.value)} /></Field>
        </div>
        <p className="label pt-2">Me levanté</p>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Fecha"><input className="field" type="date" value={wd} max={today} onChange={e => setWd(e.target.value)} /></Field>
          <Field label="Hora"><input className="field" type="time" value={wt} onChange={e => setWt(e.target.value)} /></Field>
        </div>
        <div className={cx('rounded-2xl px-4 py-3 text-center', valid ? 'orb-indigo' : 'bg-[#ffe9e6] text-[#b3261e]')}>
          <p className="num text-[30px] leading-none">{valid ? fmtHoursMin(minutes) : '—'}</p>
          <p className="mt-1 text-[12px] opacity-75">{valid ? 'dormidos' : 'Revisá horarios y fechas'}</p>
        </div>
        <Field label="Observaciones (opcional)"><textarea className="field min-h-[72px]" maxLength={500} value={notes} onChange={e => setNotes(e.target.value)} placeholder="¿Cómo dormiste?" /></Field>
        <Button className="w-full" loading={saving} onClick={submit}>Guardar descanso</Button>
      </div>
    </Sheet>
  )
}
