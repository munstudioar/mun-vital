import { useState } from 'react'
import { Info, Pencil, Trash2 } from 'lucide-react'
import { useData, useNow } from '../hooks/useData'
import { activeFast, deleteFast, endFast, fastHistory, fastsBetween, saveSettings, startFast, updateFast } from '../lib/api'
import { useSession } from '../lib/session'
import type { FastingProtocol, FastingSession } from '../lib/types'
import { FAST_PROTOCOLS } from '../lib/constants'
import { addDays, fmtDuration, fmtHoursMin, localDate, localTime, rangeDays, shortDate, startOfWeek, todayStr, zonedToDate, WEEKDAYS_LETTER, weekdayOf, hhmm } from '../lib/time'
import { Button, Card, Empty, ErrorNote, Field, IconButton, Loading, Orb, PageHeader, Ring, Section, Sheet, cx } from '../components/ui'
import { useToast } from '../components/Toast'
import { friendlyError } from '../lib/errors'

export default function Fasting() {
  const toast = useToast()
  const now = useNow(1000)
  const { settings } = useSession()
  const weekStart = startOfWeek(todayStr())
  const { data, loading, error, reload } = useData(async () => {
    const [active, history, week] = await Promise.all([
      activeFast(), fastHistory(30),
      fastsBetween(zonedToDate(weekStart, '00:00').toISOString(), zonedToDate(addDays(weekStart, 7), '00:00').toISOString())
    ])
    return { active, history, week }
  }, [weekStart], ['fasting'])
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState<FastingSession | null>(null)
  const [customStart, setCustomStart] = useState(false)

  if (loading && !data) return <Loading />
  if (error && !data) return <ErrorNote error={error} onRetry={reload} />
  if (!data || !settings) return <Loading />

  const protocol = settings.fasting_protocol
  const target = Number(settings.fasting_target_hours)

  const pickProtocol = async (p: FastingProtocol) => {
    const hours = FAST_PROTOCOLS.find(x => x.value === p)!.hours || target
    try { await saveSettings({ fasting_protocol: p, fasting_target_hours: hours }) } catch (e) { toast.error(friendlyError(e)) }
  }
  const setTarget = async (h: number) => {
    if (!(h >= 1 && h <= 48)) return toast.error('El objetivo debe estar entre 1 y 48 horas')
    try { await saveSettings({ fasting_target_hours: h }) } catch (e) { toast.error(friendlyError(e)) }
  }

  const start = async (at?: Date) => {
    setBusy(true)
    try { await startFast(protocol, target, at); toast.ok('Ayuno iniciado') } catch (e) { toast.error(friendlyError(e)) } finally { setBusy(false) }
  }
  const finish = async () => {
    if (!data.active) return
    setBusy(true)
    try { await endFast(data.active.id); toast.ok('Ayuno finalizado y guardado') } catch (e) { toast.error(friendlyError(e)) } finally { setBusy(false) }
  }

  const a = data.active
  const elapsed = a ? now - new Date(a.started_at).getTime() : 0
  const targetMs = a ? a.target_hours * 3600000 : target * 3600000
  const remaining = targetMs - elapsed
  const eatHours = 24 - target

  // estadísticas de la semana (lunes a domingo)
  const weekDur = data.week.map(f => (new Date(f.ended_at!).getTime() - new Date(f.started_at).getTime()) / 60000)
  const reached = data.week.filter((f, i) => weekDur[i] >= f.target_hours * 60).length
  const avg = weekDur.length ? weekDur.reduce((x, y) => x + y, 0) / weekDur.length : 0
  const perDay = rangeDays(weekStart, addDays(weekStart, 6)).map(d => ({
    d, min: data.week.filter(f => localDate(new Date(f.started_at)) === d).reduce((s, f) => s + (new Date(f.ended_at!).getTime() - new Date(f.started_at).getTime()) / 60000, 0)
  }))
  const maxMin = Math.max(target * 60, ...perDay.map(p => p.min))

  return (
    <div>
      <PageHeader eyebrow="Ayuno intermitente" title="Ayuno" />

      <div className="grid gap-4 md:grid-cols-5">
        <Orb tone="violet" className="rise flex flex-col items-center p-7 md:col-span-3">
          <p className="self-start text-[15px] leading-tight">{a ? 'en curso' : 'listo para empezar'}<br /><span className="text-white/65">protocolo {a ? a.protocol.replace(':', '/') : protocol === 'custom' ? `${target} h` : protocol.replace(':', '/')}</span></p>
          <div className="my-6">
            <Ring value={a ? elapsed / targetMs : 0} size={236} stroke={12}>
              <div className="text-center">
                <p className="num text-[46px] leading-none">{fmtDuration(elapsed).hhmmss}</p>
                <p className="mt-2 text-[13px] text-white/75">
                  {a ? (remaining > 0 ? `faltan ${fmtDuration(remaining).hhmmss}` : `objetivo cumplido · +${fmtDuration(-remaining).hhmmss}`) : `objetivo ${target} h`}
                </p>
              </div>
            </Ring>
          </div>
          {a ? (
            <>
              <p className="mb-5 text-[13px] text-white/75">Inicio {shortDate(localDate(new Date(a.started_at)))} · {localTime(new Date(a.started_at))} h
                <button onClick={() => setEditing(a)} className="ml-2 underline decoration-white/40 underline-offset-2">editar</button></p>
              <Button onClick={finish} loading={busy} className="w-full max-w-xs !bg-white !text-ink">Finalizar ayuno</Button>
              <p className="mt-3 text-[12px] text-white/65">Podés finalizar cuando quieras, sin penalizaciones.</p>
            </>
          ) : (
            <>
              <Button onClick={() => start()} loading={busy} className="w-full max-w-xs !bg-white !text-ink">Iniciar ayuno</Button>
              <button onClick={() => setCustomStart(true)} className="mt-3 text-[13px] text-white/80 underline decoration-white/40 underline-offset-2">Empecé antes · indicar hora</button>
            </>
          )}
        </Orb>

        <div className="space-y-4 md:col-span-2">
          <Card className="rise">
            <p className="label mb-3">Protocolo</p>
            <div className="grid grid-cols-2 gap-2">
              {FAST_PROTOCOLS.map(p => (
                <button key={p.value} disabled={!!a} onClick={() => pickProtocol(p.value)}
                  className={cx('h-11 rounded-full text-[14px] transition disabled:opacity-50', protocol === p.value ? 'bg-ink text-white' : 'bg-white/70 text-ink-soft hover:text-ink')}>
                  {p.label}
                </button>
              ))}
            </div>
            {protocol === 'custom' && !a && (
              <Field label="Horas de ayuno">
                <input className="field mt-1" type="number" min={1} max={48} step={0.5} defaultValue={target} onBlur={e => setTarget(Number(e.target.value))} />
              </Field>
            )}
            <div className="mt-4">
              <Field label="Horario habitual de inicio" hint={`Ventana de alimentación aprox.: ${eatHours > 0 ? `${eatHours} h` : '—'} · de ${addHours(hhmm(settings.fasting_start_time), target)} a ${hhmm(settings.fasting_start_time)}`}>
                <input className="field" type="time" defaultValue={hhmm(settings.fasting_start_time)} key={settings.fasting_start_time}
                  onBlur={async e => { if (e.target.value && e.target.value !== hhmm(settings.fasting_start_time)) { try { await saveSettings({ fasting_start_time: e.target.value }); toast.ok('Horario guardado') } catch (err) { toast.error(friendlyError(err)) } } }} />
              </Field>
            </div>
          </Card>

          <Card className="rise">
            <p className="label mb-3">Esta semana</p>
            <div className="grid grid-cols-3 gap-2 text-center">
              <Stat value={String(data.week.length)} label="ayunos" />
              <Stat value={avg ? (avg / 60).toFixed(1) : '0'} label="h promedio" />
              <Stat value={`${reached}`} label="objetivos" />
            </div>
            <div className="mt-5 flex h-24 items-end justify-between gap-2">
              {perDay.map(p => (
                <div key={p.d} className="flex flex-1 flex-col items-center gap-1.5">
                  <div className="flex h-20 w-full items-end">
                    <div className={cx('w-full rounded-full', p.min ? 'bg-gradient-to-t from-[#7b4dff] to-[#f0a6ff]' : 'bg-black/5')} style={{ height: `${Math.max(8, (p.min / maxMin) * 100)}%` }} title={p.min ? fmtHoursMin(p.min) : 'Sin ayuno'} />
                  </div>
                  <span className={cx('text-[11px]', p.d === todayStr() ? 'text-ink' : 'text-ink-mute')}>{WEEKDAYS_LETTER[weekdayOf(p.d)]}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <p className="rise mt-4 flex gap-2.5 rounded-2xl bg-white/50 px-4 py-3 text-[13px] leading-relaxed text-ink-soft">
        <Info className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
        El ayuno intermitente no es adecuado para todas las personas. Los objetivos son una referencia personal, no una indicación médica. Ante cualquier duda, consultá con un profesional de la salud.
      </p>

      <Section title="Historial" className="mt-8">
        {data.history.length === 0 ? <Empty title="Sin ayunos registrados" text="Cuando finalices un ayuno, queda guardado acá con sus horarios." /> : (
          <div className="space-y-2">
            {data.history.map(f => {
              const min = (new Date(f.ended_at!).getTime() - new Date(f.started_at).getTime()) / 60000
              const ok = min >= f.target_hours * 60
              return (
                <Card key={f.id} className="flex items-center gap-4 !p-4">
                  <span className={cx('h-10 w-10 shrink-0 rounded-full', ok ? 'orb-violet' : 'bg-black/5')} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[16px]">{fmtHoursMin(min)} <span className="text-[13px] text-ink-mute">/ {Number(f.target_hours)} h</span></p>
                    <p className="text-[12px] text-ink-mute">{shortDate(localDate(new Date(f.started_at)))} {localTime(new Date(f.started_at))} → {shortDate(localDate(new Date(f.ended_at!)))} {localTime(new Date(f.ended_at!))}</p>
                  </div>
                  <IconButton label="Editar ayuno" onClick={() => setEditing(f)}><Pencil className="h-4 w-4" strokeWidth={1.5} /></IconButton>
                  <IconButton label="Eliminar ayuno" onClick={async () => {
                    if (!confirm('¿Eliminar este ayuno del historial?')) return
                    try { await deleteFast(f.id); toast.ok('Ayuno eliminado') } catch (e) { toast.error(friendlyError(e)) }
                  }}><Trash2 className="h-4 w-4" strokeWidth={1.5} /></IconButton>
                </Card>
              )
            })}
          </div>
        )}
      </Section>

      {editing && <FastEditor fast={editing} onClose={() => setEditing(null)} />}
      {customStart && <StartAtSheet onClose={() => setCustomStart(false)} onStart={async d => { await start(d); setCustomStart(false) }} />}
    </div>
  )
}

const addHours = (t: string, h: number) => {
  const [hh, mm] = t.split(':').map(Number)
  const total = (hh * 60 + mm + Math.round(h * 60)) % 1440
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

function Stat({ value, label }: { value: string; label: string }) {
  return <div className="rounded-2xl bg-white/60 py-3"><p className="num text-[26px] leading-none">{value}</p><p className="mt-1 text-[11px] text-ink-mute">{label}</p></div>
}

function StartAtSheet({ onClose, onStart }: { onClose: () => void; onStart: (d: Date) => Promise<void> }) {
  const toast = useToast()
  const [date, setDate] = useState(todayStr())
  const [time, setTime] = useState(localTime())
  return (
    <Sheet open onClose={onClose} title="¿Cuándo empezaste?">
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Fecha"><input className="field" type="date" value={date} max={todayStr()} onChange={e => setDate(e.target.value)} /></Field>
          <Field label="Hora"><input className="field" type="time" value={time} onChange={e => setTime(e.target.value)} /></Field>
        </div>
        <Button className="w-full" onClick={() => {
          const d = zonedToDate(date, time)
          if (d.getTime() > Date.now()) return toast.error('La hora de inicio no puede ser futura')
          onStart(d)
        }}>Iniciar ayuno</Button>
      </div>
    </Sheet>
  )
}

function FastEditor({ fast, onClose }: { fast: FastingSession; onClose: () => void }) {
  const toast = useToast()
  const s = new Date(fast.started_at)
  const e = fast.ended_at ? new Date(fast.ended_at) : null
  const [sd, setSd] = useState(localDate(s)); const [st, setSt] = useState(localTime(s))
  const [ed, setEd] = useState(e ? localDate(e) : ''); const [et, setEt] = useState(e ? localTime(e) : '')
  const [hours, setHours] = useState(String(fast.target_hours))
  const [saving, setSaving] = useState(false)
  const save = async () => {
    const start = zonedToDate(sd, st)
    const end = e ? zonedToDate(ed, et) : null
    if (start.getTime() > Date.now()) return toast.error('El inicio no puede ser futuro')
    if (end && end <= start) return toast.error('El fin tiene que ser posterior al inicio')
    const th = Number(hours)
    if (!(th >= 1 && th <= 48)) return toast.error('Objetivo entre 1 y 48 horas')
    setSaving(true)
    try {
      await updateFast(fast.id, { started_at: start.toISOString(), ...(end ? { ended_at: end.toISOString() } : {}), target_hours: th })
      toast.ok('Ayuno actualizado'); onClose()
    } catch (err) { toast.error(friendlyError(err)) } finally { setSaving(false) }
  }
  return (
    <Sheet open onClose={onClose} title="Editar ayuno">
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Inicio · fecha"><input className="field" type="date" value={sd} onChange={x => setSd(x.target.value)} /></Field>
          <Field label="Inicio · hora"><input className="field" type="time" value={st} onChange={x => setSt(x.target.value)} /></Field>
          {e && <>
            <Field label="Fin · fecha"><input className="field" type="date" value={ed} onChange={x => setEd(x.target.value)} /></Field>
            <Field label="Fin · hora"><input className="field" type="time" value={et} onChange={x => setEt(x.target.value)} /></Field>
          </>}
        </div>
        <Field label="Objetivo (horas)"><input className="field" type="number" min={1} max={48} step={0.5} value={hours} onChange={x => setHours(x.target.value)} /></Field>
        <Button className="w-full" loading={saving} onClick={save}>Guardar cambios</Button>
      </div>
    </Sheet>
  )
}
