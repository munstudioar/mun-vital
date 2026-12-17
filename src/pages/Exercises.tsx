import { useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Pencil, Plus, Trash2, Dumbbell } from 'lucide-react'
import { useData } from '../hooks/useData'
import {
  deleteExercise, deleteRoutine, deleteSession, ensureSession, listRoutines, routinesForDay, saveExercise,
  saveRoutine, sessionHistory, sessionsForDate, setSessionCompleted, toggleExerciseLog, SessionWithLogs
} from '../lib/api'
import type { Routine, RoutineExercise } from '../lib/types'
import { addDays, longDate, shortDate, todayStr, WEEKDAYS_LETTER, WEEKDAYS_SHORT, weekdayOf } from '../lib/time'
import { Bar, Button, Card, Empty, ErrorNote, Field, IconButton, Loading, Orb, PageHeader, Section, Segmented, Sheet, cx } from '../components/ui'
import { useToast } from '../components/Toast'
import { friendlyError } from '../lib/errors'

type R = Routine & { routine_exercises: RoutineExercise[] }
type Tab = 'hoy' | 'rutinas' | 'historial'

export default function Exercises() {
  const [tab, setTab] = useState<Tab>('hoy')
  return (
    <div>
      <PageHeader eyebrow="Ejercicios" title="Entrenamiento" />
      <div className="rise mb-6">
        <Segmented value={tab} onChange={setTab} options={[{ value: 'hoy', label: 'Día' }, { value: 'rutinas', label: 'Rutinas' }, { value: 'historial', label: 'Historial' }]} />
      </div>
      {tab === 'hoy' && <DayView />}
      {tab === 'rutinas' && <RoutinesView />}
      {tab === 'historial' && <HistoryView />}
    </div>
  )
}

/* ------------------------------ Día ------------------------------ */
function DayView() {
  const toast = useToast()
  const [date, setDate] = useState(todayStr())
  const [extra, setExtra] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const { data, loading, error, reload } = useData(async () => {
    const [routines, sessions] = await Promise.all([listRoutines(), sessionsForDate(date)])
    return { routines, sessions }
  }, [date], ['workout', 'routines'])

  if (loading && !data) return <Loading />
  if (error && !data) return <ErrorNote error={error} onRetry={reload} />
  if (!data) return null

  const scheduled = routinesForDay(data.routines, date)
  // rutinas no asignadas a ese día pero entrenadas igual
  const others = data.sessions.filter(s => !scheduled.some(r => r.id === s.routine_id))
  const isFuture = date > todayStr()

  const run = async (key: string, fn: () => Promise<unknown>, okMsg?: string) => {
    setBusy(key)
    try { await fn(); if (okMsg) toast.ok(okMsg) } catch (e) { toast.error(friendlyError(e)) } finally { setBusy(null) }
  }

  const toggle = (r: R, ex: RoutineExercise | null, logId: string | null, done: boolean) =>
    run(`ex-${ex?.id ?? logId}`, async () => {
      if (logId) return toggleExerciseLog(logId, done)
      const s = await ensureSession(r, date)
      const log = s.exercise_logs.find(l => l.routine_exercise_id === ex!.id)
      if (log) await toggleExerciseLog(log.id, done)
    })

  const complete = (r: R | null, session: SessionWithLogs | undefined, value: boolean) =>
    run(`done-${r?.id ?? session?.id}`, async () => {
      const s = session ?? await ensureSession(r!, date)
      await setSessionCompleted(s.id, value)
    }, value ? 'Rutina completada' : 'Rutina reabierta')

  return (
    <div className="space-y-6">
      <div className="rise flex items-center justify-between">
        <IconButton label="Día anterior" onClick={() => setDate(addDays(date, -1))}><ChevronLeft className="h-4 w-4" /></IconButton>
        <div className="text-center">
          <p className="text-[17px]">{date === todayStr() ? 'Hoy' : longDate(date)}</p>
          {date === todayStr() && <p className="text-[12px] text-ink-mute">{longDate(date)}</p>}
        </div>
        <IconButton label="Día siguiente" onClick={() => setDate(addDays(date, 1))}><ChevronRight className="h-4 w-4" /></IconButton>
      </div>

      {data.routines.length === 0 ? (
        <Empty title="Todavía no tenés rutinas" text="Creá tu primera rutina en la pestaña Rutinas y asignala a los días que entrenás." />
      ) : scheduled.length === 0 && others.length === 0 ? (
        <Empty title="Día libre" text={`No hay rutinas asignadas a los ${WEEKDAYS_SHORT[weekdayOf(date)].toLowerCase()}.`}
          action={!isFuture && <Button variant="glass" onClick={() => setExtra(true)}><Plus className="h-4 w-4" /> Entrenar otra rutina</Button>} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {scheduled.map(r => {
            const s = data.sessions.find(x => x.routine_id === r.id)
            return <RoutineDayCard key={r.id} routine={r} session={s} busy={busy} disabled={isFuture}
              onToggle={(ex, logId, done) => toggle(r, ex, logId, done)} onComplete={v => complete(r, s, v)} />
          })}
          {others.map(s => {
            const r = data.routines.find(x => x.id === s.routine_id) ?? null
            return <RoutineDayCard key={s.id} routine={r} session={s} busy={busy} disabled={false} extraLabel="Fuera de agenda"
              onToggle={(_ex, logId, done) => logId && run(`ex-${logId}`, () => toggleExerciseLog(logId, done))}
              onComplete={v => complete(r, s, v)} />
          })}
        </div>
      )}
      {!isFuture && data.routines.length > 0 && (scheduled.length > 0 || others.length > 0) && (
        <Button variant="ghost" onClick={() => setExtra(true)}><Plus className="h-4 w-4" /> Entrenar otra rutina este día</Button>
      )}

      <Sheet open={extra} onClose={() => setExtra(false)} title="Elegí una rutina">
        <div className="grid gap-2">
          {data.routines.map(r => (
            <button key={r.id} className="glass flex items-center justify-between rounded-2xl px-4 py-4 text-left"
              onClick={() => run('extra', async () => { await ensureSession(r, date); setExtra(false) }, 'Rutina agregada al día')}>
              <span>{r.name}</span><span className="text-[13px] text-ink-mute">{r.routine_exercises.length} ejercicios</span>
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  )
}

function RoutineDayCard({ routine, session, busy, disabled, extraLabel, onToggle, onComplete }: {
  routine: R | null; session?: SessionWithLogs; busy: string | null; disabled: boolean; extraLabel?: string
  onToggle: (ex: RoutineExercise | null, logId: string | null, done: boolean) => void
  onComplete: (v: boolean) => void
}) {
  // si hay registro del día se muestra ese (queda fijo aunque cambie la rutina); si no, la rutina
  const items = session
    ? session.exercise_logs.map(l => ({ key: l.id, ex: routine?.routine_exercises.find(e => e.id === l.routine_exercise_id) ?? null, logId: l.id, name: l.exercise_name, sets: l.sets, reps: l.reps, weight: l.weight_kg, rest: l.rest_seconds, done: l.done }))
    : (routine?.routine_exercises ?? []).map(e => ({ key: e.id, ex: e, logId: null, name: e.name, sets: e.sets, reps: e.reps, weight: e.weight_kg, rest: e.rest_seconds, done: false }))
  const done = items.filter(i => i.done).length
  const completed = !!session?.completed

  return (
    <Orb tone={completed ? 'lime' : 'pearl'} className="rise p-5">
      <div className="mb-1 flex items-start justify-between gap-3">
        <div>
          {extraLabel && <p className="label mb-1">{extraLabel}</p>}
          <h3 className="text-[24px] leading-tight tracking-tight">{session?.routine_name ?? routine?.name}</h3>
        </div>
        <span className="num text-[28px] leading-none">{done}<span className="text-ink-mute">/{items.length}</span></span>
      </div>
      <Bar value={items.length ? done / items.length : 0} className="mb-4 mt-3" />
      {items.length === 0 ? (
        <p className="py-4 text-[14px] text-ink-soft">Esta rutina no tiene ejercicios. Agregalos en Rutinas.</p>
      ) : (
        <ul className="space-y-1.5">
          {items.map(i => (
            <li key={i.key}>
              <button disabled={disabled || completed || busy === `ex-${i.ex?.id ?? i.logId}`} onClick={() => onToggle(i.ex, i.logId, !i.done)}
                className="flex w-full items-center gap-3 rounded-2xl bg-white/60 px-4 py-3 text-left transition hover:bg-white disabled:opacity-60">
                <span className={cx('grid h-6 w-6 shrink-0 place-items-center rounded-full border transition',
                  i.done ? 'border-ink bg-ink' : 'border-black/20')}>
                  {i.done && <Check className="h-3.5 w-3.5 text-[#d4ff1f]" strokeWidth={3} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cx('block truncate text-[15px]', i.done && 'text-ink-soft')}>{i.name}</span>
                  <span className="block text-[12px] text-ink-mute">{exerciseMeta(i.sets, i.reps, i.weight, i.rest)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!disabled && items.length > 0 && (
        <Button className="mt-4 w-full" variant={completed ? 'glass' : 'primary'} loading={busy === `done-${routine?.id ?? session?.id}`}
          onClick={() => onComplete(!completed)}>
          {completed ? 'Reabrir rutina' : 'Marcar rutina completada'}
        </Button>
      )}
    </Orb>
  )
}

export const exerciseMeta = (sets: number | null, reps: number | null, weight: number | null, rest: number | null) =>
  [sets && reps ? `${sets} × ${reps}` : sets ? `${sets} series` : reps ? `${reps} reps` : null,
   weight != null ? `${Number(weight)} kg` : null,
   rest ? `${rest >= 60 ? `${Math.floor(rest / 60)}′${rest % 60 ? ` ${rest % 60}″` : ''}` : `${rest}″`} desc.` : null
  ].filter(Boolean).join(' · ') || 'Sin detalle'

/* ------------------------------ Rutinas ------------------------------ */
function RoutinesView() {
  const toast = useToast()
  const { data, loading, error, reload } = useData(listRoutines, [], ['routines'])
  const [editRoutine, setEditRoutine] = useState<Partial<R> | null>(null)
  const [editEx, setEditEx] = useState<Partial<RoutineExercise> & { routine_id: string } | null>(null)

  if (loading && !data) return <Loading />
  if (error && !data) return <ErrorNote error={error} onRetry={reload} />

  const removeRoutine = async (r: R) => {
    if (!confirm(`¿Eliminar la rutina "${r.name}"? El historial de días entrenados se conserva.`)) return
    try { await deleteRoutine(r.id); toast.ok('Rutina eliminada') } catch (e) { toast.error(friendlyError(e)) }
  }
  const removeEx = async (e: RoutineExercise) => {
    if (!confirm(`¿Eliminar "${e.name}" de la rutina?`)) return
    try { await deleteExercise(e.id); toast.ok('Ejercicio eliminado') } catch (err) { toast.error(friendlyError(err)) }
  }

  return (
    <div className="space-y-4">
      <Button onClick={() => setEditRoutine({ name: '', notes: '', weekdays: [] })}><Plus className="h-4 w-4" /> Nueva rutina</Button>
      {!data?.length ? (
        <Empty title="Sin rutinas" text="Creá rutinas con tus propios ejercicios y asignalas a los días de la semana." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.map(r => (
            <Card key={r.id} className="rise">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate text-[22px] tracking-tight">{r.name}</h3>
                  <div className="mt-2 flex gap-1">
                    {[1, 2, 3, 4, 5, 6, 0].map(d => (
                      <span key={d} className={cx('grid h-6 w-6 place-items-center rounded-full text-[11px]', r.weekdays.includes(d) ? 'bg-ink text-white' : 'bg-black/5 text-ink-mute')}>{WEEKDAYS_LETTER[d]}</span>
                    ))}
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <IconButton label="Editar rutina" onClick={() => setEditRoutine(r)}><Pencil className="h-4 w-4" strokeWidth={1.5} /></IconButton>
                  <IconButton label="Eliminar rutina" onClick={() => removeRoutine(r)}><Trash2 className="h-4 w-4" strokeWidth={1.5} /></IconButton>
                </div>
              </div>
              {r.notes && <p className="mt-3 text-[13px] text-ink-soft">{r.notes}</p>}
              <ul className="mt-4 divide-y divide-black/5">
                {r.routine_exercises.map(e => (
                  <li key={e.id} className="flex items-center gap-2 py-2.5">
                    <Dumbbell className="h-4 w-4 shrink-0 text-ink-mute" strokeWidth={1.5} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px]">{e.name}</p>
                      <p className="text-[12px] text-ink-mute">{exerciseMeta(e.sets, e.reps, e.weight_kg, e.rest_seconds)}{e.notes ? ` · ${e.notes}` : ''}</p>
                    </div>
                    <button aria-label="Editar ejercicio" onClick={() => setEditEx(e)} className="rounded-full p-2 text-ink-soft hover:bg-black/5"><Pencil className="h-3.5 w-3.5" /></button>
                    <button aria-label="Eliminar ejercicio" onClick={() => removeEx(e)} className="rounded-full p-2 text-ink-soft hover:bg-black/5"><Trash2 className="h-3.5 w-3.5" /></button>
                  </li>
                ))}
              </ul>
              <Button size="sm" variant="glass" className="mt-3" onClick={() => setEditEx({ routine_id: r.id, position: r.routine_exercises.length })}>
                <Plus className="h-3.5 w-3.5" /> Agregar ejercicio
              </Button>
            </Card>
          ))}
        </div>
      )}
      {editRoutine && <RoutineForm initial={editRoutine} onClose={() => setEditRoutine(null)} />}
      {editEx && <ExerciseForm initial={editEx} onClose={() => setEditEx(null)} />}
    </div>
  )
}

function RoutineForm({ initial, onClose }: { initial: Partial<R>; onClose: () => void }) {
  const toast = useToast()
  const [name, setName] = useState(initial.name ?? '')
  const [notes, setNotes] = useState(initial.notes ?? '')
  const [days, setDays] = useState<number[]>(initial.weekdays ?? [])
  const [saving, setSaving] = useState(false)
  const submit = async () => {
    if (!name.trim()) return toast.error('Poné un nombre a la rutina')
    setSaving(true)
    try {
      await saveRoutine({ id: initial.id, name: name.trim(), notes: notes.trim() || null, weekdays: [...days].sort() })
      toast.ok(initial.id ? 'Rutina actualizada' : 'Rutina creada'); onClose()
    } catch (e) { toast.error(friendlyError(e)) } finally { setSaving(false) }
  }
  return (
    <Sheet open onClose={onClose} title={initial.id ? 'Editar rutina' : 'Nueva rutina'}>
      <div className="space-y-4">
        <Field label="Nombre"><input className="field" autoFocus maxLength={80} value={name} onChange={e => setName(e.target.value)} placeholder="Ej.: Tren superior" /></Field>
        <Field label="Días asignados">
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5, 6, 0].map(d => (
              <button key={d} type="button" onClick={() => setDays(s => s.includes(d) ? s.filter(x => x !== d) : [...s, d])}
                className={cx('h-11 w-11 rounded-full text-[13px] transition', days.includes(d) ? 'bg-ink text-white' : 'glass text-ink-soft')}>
                {WEEKDAYS_SHORT[d].slice(0, 2)}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Observaciones (opcional)"><textarea className="field min-h-[84px]" maxLength={1000} value={notes} onChange={e => setNotes(e.target.value)} /></Field>
        <Button className="w-full" loading={saving} onClick={submit}>Guardar rutina</Button>
      </div>
    </Sheet>
  )
}

const numOrNull = (v: string) => (v.trim() === '' ? null : Number(v.replace(',', '.')))

function ExerciseForm({ initial, onClose }: { initial: Partial<RoutineExercise> & { routine_id: string }; onClose: () => void }) {
  const toast = useToast()
  const [f, setF] = useState({
    name: initial.name ?? '', sets: initial.sets?.toString() ?? '', reps: initial.reps?.toString() ?? '',
    weight: initial.weight_kg?.toString() ?? '', rest: initial.rest_seconds?.toString() ?? '', notes: initial.notes ?? ''
  })
  const [saving, setSaving] = useState(false)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF(s => ({ ...s, [k]: e.target.value }))
  const submit = async () => {
    if (!f.name.trim()) return toast.error('Poné el nombre del ejercicio')
    const vals = [numOrNull(f.sets), numOrNull(f.reps), numOrNull(f.weight), numOrNull(f.rest)]
    if (vals.some(v => v !== null && (Number.isNaN(v) || v < 0))) return toast.error('Revisá los números cargados')
    setSaving(true)
    try {
      await saveExercise({ id: initial.id, routine_id: initial.routine_id, position: initial.position, name: f.name.trim(),
        sets: vals[0], reps: vals[1], weight_kg: vals[2], rest_seconds: vals[3], notes: f.notes.trim() || null })
      toast.ok(initial.id ? 'Ejercicio actualizado' : 'Ejercicio agregado'); onClose()
    } catch (e) { toast.error(friendlyError(e)) } finally { setSaving(false) }
  }
  return (
    <Sheet open onClose={onClose} title={initial.id ? 'Editar ejercicio' : 'Nuevo ejercicio'}>
      <div className="space-y-4">
        <Field label="Ejercicio"><input className="field" autoFocus maxLength={80} value={f.name} onChange={set('name')} placeholder="Ej.: Press de banca" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Series"><input className="field" inputMode="numeric" value={f.sets} onChange={set('sets')} placeholder="4" /></Field>
          <Field label="Repeticiones"><input className="field" inputMode="numeric" value={f.reps} onChange={set('reps')} placeholder="10" /></Field>
          <Field label="Peso (kg)"><input className="field" inputMode="decimal" value={f.weight} onChange={set('weight')} placeholder="40" /></Field>
          <Field label="Descanso (seg)"><input className="field" inputMode="numeric" value={f.rest} onChange={set('rest')} placeholder="90" /></Field>
        </div>
        <Field label="Observaciones (opcional)"><input className="field" maxLength={500} value={f.notes} onChange={set('notes')} /></Field>
        <Button className="w-full" loading={saving} onClick={submit}>Guardar ejercicio</Button>
      </div>
    </Sheet>
  )
}

/* ------------------------------ Historial ------------------------------ */
function HistoryView() {
  const toast = useToast()
  const { data, loading, error, reload } = useData(() => sessionHistory(60), [], ['workout'])
  if (loading && !data) return <Loading />
  if (error && !data) return <ErrorNote error={error} onRetry={reload} />
  if (!data?.length) return <Empty title="Sin entrenamientos anteriores" text="Acá vas a ver cada día entrenado, con lo que completaste." />
  const remove = async (s: SessionWithLogs) => {
    if (!confirm(`¿Eliminar el registro de ${s.routine_name} del ${shortDate(s.session_date)}?`)) return
    try { await deleteSession(s.id); toast.ok('Registro eliminado') } catch (e) { toast.error(friendlyError(e)) }
  }
  return (
    <Section title="Días anteriores">
      <div className="space-y-2">
        {data.map(s => {
          const done = s.exercise_logs.filter(l => l.done).length
          return (
            <Card key={s.id} className="flex items-center gap-4 !p-4">
              <div className="w-14 text-center">
                <p className="num text-[24px] leading-none">{s.session_date.slice(8)}</p>
                <p className="text-[11px] text-ink-mute">{shortDate(s.session_date).split(' ')[1]}</p>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[16px]">{s.routine_name}</p>
                <p className="text-[12px] text-ink-mute">{s.completed ? 'Completada' : 'Incompleta'} · {done}/{s.exercise_logs.length} ejercicios</p>
              </div>
              <button aria-label="Eliminar registro" onClick={() => remove(s)} className="rounded-full p-2 text-ink-soft hover:bg-black/5"><Trash2 className="h-4 w-4" strokeWidth={1.5} /></button>
            </Card>
          )
        })}
      </div>
    </Section>
  )
}
