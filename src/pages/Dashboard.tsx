import { useNavigate } from 'react-router-dom'
import { ArrowUpRight, Check, Circle, Plus } from 'lucide-react'
import { useData, useNow } from '../hooks/useData'
import { useSession } from '../lib/session'
import {
  activeFast, addWater, listRoutines, mealsForDate, recentMeals, routinesForDay,
  sessionsForDate, sleepHistory, sleepMinutes, waterForDate
} from '../lib/api'
import { addDays, fmtDuration, fmtHoursMin, greeting, longDate, todayStr, shortDate, hhmm } from '../lib/time'
import { Bar, ErrorNote, Loading, Orb, Ring, cx } from '../components/ui'
import { useToast } from '../components/Toast'
import { friendlyError } from '../lib/errors'
import { MEAL_LABEL } from '../lib/constants'

export default function Dashboard() {
  const nav = useNavigate()
  const toast = useToast()
  const { hydration, displayName } = useSession()
  const today = todayStr()
  const now = useNow(1000)

  const { data, loading, error, reload } = useData(async () => {
    const [water, fast, routines, sessions, mealsToday, lastMeals, sleeps] = await Promise.all([
      waterForDate(today), activeFast(), listRoutines(), sessionsForDate(today),
      mealsForDate(today), recentMeals(3), sleepHistory(1)
    ])
    return { water, fast, routines, sessions, mealsToday, lastMeals, sleeps }
  }, [today], ['water', 'fasting', 'workout', 'routines', 'meals', 'sleep', 'settings'])

  if (loading && !data) return <Loading />
  if (error && !data) return <ErrorNote error={error} onRetry={reload} />
  if (!data) return null

  const goal = hydration?.daily_goal_ml ?? 2500
  const drank = data.water.reduce((a, w) => a + w.amount_ml, 0)
  const scheduled = routinesForDay(data.routines, today)
  const sessionFor = (id: string) => data.sessions.find(s => s.routine_id === id)
  const doneWorkouts = scheduled.filter(r => sessionFor(r.id)?.completed).length
  const lastSleep = data.sleeps[0]
  const sleptToday = lastSleep && (lastSleep.wake_date === today || lastSleep.wake_date === addDays(today, -1)) ? lastSleep : null
  const fastElapsed = data.fast ? now - new Date(data.fast.started_at).getTime() : 0
  const fastTarget = data.fast ? data.fast.target_hours * 3600000 : 0

  // Hábitos del día: se calculan con lo que realmente registraste hoy
  const habits = [
    { label: 'Hidratación completa', done: drank >= goal, to: '/hidratacion' },
    ...(scheduled.length ? [{ label: scheduled.length > 1 ? 'Entrenamientos del día' : `Entrenar · ${scheduled[0].name}`, done: doneWorkouts === scheduled.length, to: '/ejercicios' }] : []),
    { label: 'Comidas registradas', done: data.mealsToday.length > 0, to: '/alimentacion' },
    { label: 'Descanso registrado', done: lastSleep?.wake_date === today, to: '/sueno' }
  ]
  const habitsDone = habits.filter(h => h.done).length
  const pending = habits.filter(h => !h.done)

  const quickWater = async (ml: number) => {
    try { await addWater(ml); toast.ok(`+${ml} ml guardados`) } catch (e) { toast.error(friendlyError(e)) }
  }

  return (
    <div>
      <header className="rise mb-7">
        <p className="label mb-2">{longDate(today)}</p>
        <h1 className="text-[38px] font-normal leading-[1.02] tracking-[-0.035em] md:text-[48px]">
          {greeting()}{displayName ? `, ${displayName}` : ''}
        </h1>
      </header>

      <div className="grid gap-4 md:grid-cols-6">
        {/* Progreso de hábitos */}
        <Orb tone="pearl" className="rise p-6 md:col-span-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="label">Hábitos de hoy</p>
              <p className="num mt-3 text-[64px] leading-none">{habitsDone}<span className="text-ink-mute">/{habits.length}</span></p>
            </div>
            <span className="text-[13px] text-ink-soft">{Math.round((habitsDone / habits.length) * 100)}%</span>
          </div>
          <Bar value={habitsDone / habits.length} className="mt-5" />
          <ul className="mt-5 grid gap-2 sm:grid-cols-2">
            {habits.map(h => (
              <li key={h.label}>
                <button onClick={() => nav(h.to)} className="flex w-full items-center gap-3 rounded-2xl bg-white/60 px-4 py-3 text-left text-[14px] transition hover:bg-white">
                  {h.done
                    ? <span className="grid h-5 w-5 place-items-center rounded-full bg-ink"><Check className="h-3 w-3 text-[#d4ff1f]" strokeWidth={3} /></span>
                    : <Circle className="h-5 w-5 text-ink-mute" strokeWidth={1.4} />}
                  <span className={cx(h.done && 'text-ink-soft line-through decoration-black/20')}>{h.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </Orb>

        {/* Agua */}
        <Orb tone="aqua" className="rise p-6 md:col-span-2" onClick={() => nav('/hidratacion')}>
          <div className="flex items-start justify-between">
            <p className="text-[15px] leading-tight">agua<br /><span className="text-white/60">de hoy</span></p>
            <ArrowUpRight className="h-4 w-4 text-white/70" />
          </div>
          <div className="mt-4 flex justify-center">
            <Ring value={drank / goal} size={128}>
              <span className="num text-[30px]">{Math.round((drank / goal) * 100)}%</span>
            </Ring>
          </div>
          <p className="mt-4 text-center text-[13px] text-white/80">{drank} / {goal} ml</p>
          <div className="mt-4 flex justify-center gap-2" onClick={e => e.stopPropagation()}>
            {[150, 250, 500].map(ml => (
              <button key={ml} onClick={() => quickWater(ml)} className="glass-dark h-8 rounded-full px-3 text-[12px] text-white transition active:scale-95">+{ml}</button>
            ))}
          </div>
        </Orb>

        {/* Entrenamiento */}
        <Orb tone="lime" className="rise p-6 md:col-span-3" onClick={() => nav('/ejercicios')}>
          <div className="flex items-start justify-between">
            <p className="text-[15px] leading-tight">entrenamiento<br /><span className="text-ink-soft">programado</span></p>
            <ArrowUpRight className="h-4 w-4 text-ink-soft" />
          </div>
          {scheduled.length === 0 ? (
            <p className="mt-10 text-[22px] leading-tight tracking-tight">Día libre.<br /><span className="text-ink-soft">Nada asignado para hoy.</span></p>
          ) : (
            <ul className="mt-6 space-y-3">
              {scheduled.map(r => {
                const s = sessionFor(r.id)
                const total = r.routine_exercises.length
                const done = s ? s.exercise_logs.filter(l => l.done).length : 0
                return (
                  <li key={r.id}>
                    <div className="flex items-baseline justify-between">
                      <span className="text-[22px] tracking-tight">{r.name}</span>
                      <span className="text-[13px] text-ink-soft">{s?.completed ? 'Completada' : `${done}/${total}`}</span>
                    </div>
                    <Bar value={s?.completed ? 1 : total ? done / total : 0} className="mt-2 bg-black/10" />
                  </li>
                )
              })}
            </ul>
          )}
        </Orb>

        {/* Ayuno */}
        <Orb tone="violet" className="rise p-6 md:col-span-3" onClick={() => nav('/ayuno')}>
          <div className="flex items-start justify-between">
            <p className="text-[15px] leading-tight">ayuno<br /><span className="text-white/65">{data.fast ? `objetivo ${data.fast.target_hours} h` : 'sin iniciar'}</span></p>
            <ArrowUpRight className="h-4 w-4 text-white/70" />
          </div>
          {data.fast ? (
            <>
              <p className="num mt-6 text-[52px] leading-none">{fmtDuration(fastElapsed).hhmmss}</p>
              <Bar value={fastElapsed / fastTarget} className="mt-4 bg-white/25" fill="bg-white" />
              <p className="mt-2 text-[13px] text-white/75">
                {fastElapsed >= fastTarget ? 'Objetivo alcanzado' : `Faltan ${fmtDuration(fastTarget - fastElapsed).hhmmss.slice(0, 5)} h`}
              </p>
            </>
          ) : (
            <p className="mt-8 text-[22px] leading-tight tracking-tight">Sin ayuno en curso.<br /><span className="text-white/70">Iniciá cuando quieras.</span></p>
          )}
        </Orb>

        {/* Sueño */}
        <Orb tone="indigo" className="rise p-6 md:col-span-2" onClick={() => nav('/sueno')}>
          <div className="flex items-start justify-between">
            <p className="text-[15px] leading-tight">descanso<br /><span className="text-white/60">última noche</span></p>
            <ArrowUpRight className="h-4 w-4 text-white/70" />
          </div>
          {sleptToday ? (
            <>
              <p className="num mt-8 text-[48px] leading-none">{(sleepMinutes(sleptToday) / 60).toFixed(1)}<span className="text-[20px] text-white/60"> h</span></p>
              <p className="mt-2 text-[13px] text-white/70">{fmtHoursMin(sleepMinutes(sleptToday))}</p>
            </>
          ) : <p className="mt-8 text-[20px] leading-tight">Sin registro.<br /><span className="text-white/65">Anotá cómo dormiste.</span></p>}
        </Orb>

        {/* Comidas */}
        <Orb tone="coral" className="rise p-6 md:col-span-2" onClick={() => nav('/alimentacion')}>
          <div className="flex items-start justify-between">
            <p className="text-[15px] leading-tight">comidas<br /><span className="text-white/70">últimos registros</span></p>
            <ArrowUpRight className="h-4 w-4 text-white/80" />
          </div>
          {data.lastMeals.length ? (
            <ul className="mt-5 space-y-2.5">
              {data.lastMeals.map(m => (
                <li key={m.id} className="text-[14px] leading-snug">
                  <span className="block truncate">{m.description}</span>
                  <span className="text-[12px] text-white/75">{MEAL_LABEL[m.meal_type]} · {m.meal_date === today ? 'hoy' : shortDate(m.meal_date)} {hhmm(m.meal_time)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="mt-8 text-[20px] leading-tight">Todavía nada.<br /><span className="text-white/75">Registrá tu primera comida.</span></p>}
        </Orb>

        {/* Pendientes */}
        <div className="glass rise rounded-orb p-6 md:col-span-2">
          <p className="label">Pendiente hoy</p>
          {pending.length === 0 ? (
            <p className="mt-6 text-[22px] leading-tight tracking-tight">Todo al día.<br /><span className="text-ink-soft">Buen trabajo.</span></p>
          ) : (
            <ul className="mt-4 space-y-1">
              {pending.map(p => (
                <li key={p.label}>
                  <button onClick={() => nav(p.to)} className="flex w-full items-center justify-between rounded-xl py-2 text-left text-[15px] hover:opacity-70">
                    {p.label}<Plus className="h-4 w-4 text-ink-mute" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
