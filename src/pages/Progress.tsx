import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useData } from '../hooks/useData'
import { fastsBetween, mealsBetween, sessionsBetween, sleepBetween, sleepMinutes, waterTotals } from '../lib/api'
import { useSession } from '../lib/session'
import {
  addDays, daysInMonth, fmtHoursMin, localDate, longDate, monthLabel, rangeDays, shortDate, startOfMonth,
  startOfWeek, todayStr, weekdayOf, zonedToDate, WEEKDAYS_LETTER
} from '../lib/time'
import { Card, ErrorNote, IconButton, Loading, Orb, PageHeader, Section, Segmented, Tone, cx } from '../components/ui'

type Period = 'dia' | 'semana' | 'mes'
const DOTS = [
  { key: 'train', label: 'Entrenamiento', color: '#c6ec00' },
  { key: 'water', label: 'Agua cumplida', color: '#2f7bff' },
  { key: 'fast', label: 'Ayuno', color: '#b77bff' },
  { key: 'meal', label: 'Comidas', color: '#ff7a2e' },
  { key: 'sleep', label: 'Descanso', color: '#3a2fb0' }
] as const

export default function Progress() {
  const { hydration } = useSession()
  const [period, setPeriod] = useState<Period>('semana')
  const [anchor, setAnchor] = useState(todayStr())
  const today = todayStr()

  const from = period === 'dia' ? anchor : period === 'semana' ? startOfWeek(anchor) : startOfMonth(anchor)
  const to = period === 'dia' ? anchor : period === 'semana' ? addDays(from, 6) : addDays(from, daysInMonth(anchor) - 1)
  // el calendario siempre muestra el mes del período
  const calFrom = startOfMonth(anchor)
  const calTo = addDays(calFrom, daysInMonth(anchor) - 1)
  const qFrom = from < calFrom ? from : calFrom
  const qTo = to > calTo ? to : calTo

  const { data, loading, error, reload } = useData(async () => {
    const [sessions, water, fasts, meals, sleeps] = await Promise.all([
      sessionsBetween(qFrom, qTo), waterTotals(qFrom, qTo),
      fastsBetween(zonedToDate(qFrom, '00:00').toISOString(), zonedToDate(addDays(qTo, 1), '00:00').toISOString()),
      mealsBetween(qFrom, qTo), sleepBetween(qFrom, qTo)
    ])
    return { sessions, water, fasts, meals, sleeps }
  }, [qFrom, qTo], ['workout', 'water', 'fasting', 'meals', 'sleep'])

  const shift = (dir: number) => setAnchor(a => period === 'dia' ? addDays(a, dir) : period === 'semana' ? addDays(a, 7 * dir) : (() => {
    const [y, m] = a.split('-').map(Number)
    const d = new Date(Date.UTC(y, m - 1 + dir, 1)); return d.toISOString().slice(0, 10)
  })())
  const canNext = to < today

  const title = period === 'dia' ? (anchor === today ? 'Hoy' : longDate(anchor))
    : period === 'semana' ? `${shortDate(from)} – ${shortDate(to)}` : monthLabel(anchor)

  if (loading && !data) return <><PageHeader eyebrow="Mi evolución" title="Evolución" /><Loading /></>
  if (error && !data) return <ErrorNote error={error} onRetry={reload} />
  if (!data) return null

  const goal = hydration?.daily_goal_ml ?? 2500
  const inRange = (d: string) => d >= from && d <= to
  const elapsedDays = rangeDays(from, to < today ? to : today).filter(d => d <= today)

  // por día (para gráficos y calendario)
  const byDay = (d: string) => {
    const ss = data.sessions.filter(s => s.session_date === d)
    return {
      exercises: ss.reduce((a, s) => a + s.exercise_logs.filter(l => l.done).length, 0),
      trained: ss.some(s => s.completed || s.exercise_logs.some(l => l.done)),
      water: data.water[d] ?? 0,
      fasts: data.fasts.filter(f => localDate(new Date(f.started_at)) === d).length,
      meals: data.meals.filter(m => m.meal_date === d).length,
      sleep: data.sleeps.filter(s => s.wake_date === d).reduce((a, s) => a + sleepMinutes(s), 0)
    }
  }
  const days = rangeDays(from, to)
  const stats = days.map(d => ({ d, ...byDay(d) }))
  const sum = (k: 'exercises' | 'water' | 'fasts' | 'meals') => stats.reduce((a, s) => a + s[k], 0)
  const sleepDays = stats.filter(s => s.sleep > 0)
  const waterAvg = elapsedDays.length ? Math.round(elapsedDays.reduce((a, d) => a + (data.water[d] ?? 0), 0) / elapsedDays.length) : 0
  const sleepAvg = sleepDays.length ? sleepDays.reduce((a, s) => a + s.sleep, 0) / sleepDays.length : 0
  const trainDays = stats.filter(s => s.trained).length

  const cards: { tone: Tone; label: string; value: string; unit?: string; sub: string }[] = [
    { tone: 'lime', label: 'ejercicios completados', value: String(sum('exercises')), sub: `${data.sessions.filter(s => inRange(s.session_date) && s.completed).length} rutinas completas` },
    { tone: 'green', label: 'días de entrenamiento', value: String(trainDays), unit: `/${days.length}`, sub: period === 'dia' ? (trainDays ? 'entrenaste' : 'sin entrenar') : 'en el período' },
    { tone: 'aqua', label: 'hidratación promedio', value: (waterAvg / 1000).toFixed(1), unit: ' L', sub: `objetivo ${(goal / 1000).toFixed(1)} L por día` },
    { tone: 'violet', label: 'ayunos registrados', value: String(sum('fasts')), sub: `${data.fasts.filter(f => inRange(localDate(new Date(f.started_at))) && (new Date(f.ended_at!).getTime() - new Date(f.started_at).getTime()) >= f.target_hours * 3600000).length} con objetivo cumplido` },
    { tone: 'indigo', label: 'sueño promedio', value: sleepAvg ? (sleepAvg / 60).toFixed(1) : '0', unit: ' h', sub: sleepDays.length ? `${sleepDays.length} noches · ${fmtHoursMin(sleepAvg)}` : 'sin registros' },
    { tone: 'coral', label: 'comidas registradas', value: String(sum('meals')), sub: period === 'dia' ? 'en el día' : `${(sum('meals') / Math.max(1, elapsedDays.length)).toFixed(1)} por día` }
  ]

  return (
    <div>
      <PageHeader eyebrow="Mi evolución" title="Evolución" />
      <div className="rise mb-6 flex flex-wrap items-center justify-between gap-3">
        <Segmented value={period} onChange={p => { setPeriod(p); setAnchor(today) }} options={[{ value: 'dia', label: 'Día' }, { value: 'semana', label: 'Semana' }, { value: 'mes', label: 'Mes' }]} />
        <div className="flex items-center gap-2">
          <IconButton label="Anterior" onClick={() => shift(-1)}><ChevronLeft className="h-4 w-4" /></IconButton>
          <span className="min-w-[150px] text-center text-[14px]">{title}</span>
          <IconButton label="Siguiente" onClick={() => canNext && shift(1)} className={cx(!canNext && 'opacity-30')}><ChevronRight className="h-4 w-4" /></IconButton>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
        {cards.map(c => (
          <Orb key={c.label} tone={c.tone} className="rise flex min-h-[168px] flex-col justify-between p-5">
            <p className="text-[14px] leading-tight">{c.label}</p>
            <div>
              <p className="num text-[46px] leading-none md:text-[56px]">{c.value}<span className="text-[18px] opacity-60">{c.unit}</span></p>
              <p className="mt-1.5 text-[12px] opacity-70">{c.sub}</p>
            </div>
          </Orb>
        ))}
      </div>

      {period !== 'dia' && (
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <MiniChart title="Agua (ml)" values={stats.map(s => s.water)} labels={days} goal={goal} from="#1f5bff" to="#8ff3ff" fmt={v => `${v} ml`} />
          <MiniChart title="Ejercicios hechos" values={stats.map(s => s.exercises)} labels={days} from="#9bc200" to="#eaff6a" fmt={v => `${v}`} />
          <MiniChart title="Sueño (h)" values={stats.map(s => +(s.sleep / 60).toFixed(1))} labels={days} from="#2c2090" to="#b59cff" fmt={v => `${v} h`} />
        </div>
      )}

      <Section title={`Calendario · ${monthLabel(anchor)}`} className="mt-8">
        <Card>
          <div className="mb-3 grid grid-cols-7 text-center text-[11px] text-ink-mute">
            {[1, 2, 3, 4, 5, 6, 0].map(d => <span key={d}>{WEEKDAYS_LETTER[d]}</span>)}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: (weekdayOf(calFrom) + 6) % 7 }).map((_, i) => <span key={`e${i}`} />)}
            {rangeDays(calFrom, calTo).map(d => {
              const s = byDay(d)
              const flags = { train: s.trained, water: s.water >= goal, fast: s.fasts > 0, meal: s.meals > 0, sleep: s.sleep > 0 }
              const sel = inRange(d)
              return (
                <button key={d} onClick={() => { setPeriod('dia'); setAnchor(d) }} disabled={d > today}
                  className={cx('flex h-14 flex-col md:h-[68px] items-center justify-center gap-1 rounded-2xl text-[13px] transition disabled:opacity-30',
                    d === today ? 'bg-ink text-white' : sel ? 'bg-white' : 'bg-white/40 hover:bg-white/80')}>
                  <span className="num">{Number(d.slice(8))}</span>
                  <span className="flex h-1.5 gap-[3px]">
                    {DOTS.filter(x => flags[x.key]).map(x => <span key={x.key} className="h-1.5 w-1.5 rounded-full" style={{ background: x.color }} />)}
                  </span>
                </button>
              )
            })}
          </div>
          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5">
            {DOTS.map(x => <span key={x.key} className="flex items-center gap-1.5 text-[12px] text-ink-soft"><span className="h-2 w-2 rounded-full" style={{ background: x.color }} />{x.label}</span>)}
          </div>
        </Card>
      </Section>
    </div>
  )
}

function MiniChart({ title, values, labels, goal, from, to, fmt }: { title: string; values: number[]; labels: string[]; goal?: number; from: string; to: string; fmt: (v: number) => string }) {
  const max = Math.max(goal ?? 0, ...values, 1)
  const dense = values.length > 10
  return (
    <Card className="rise">
      <p className="label mb-4">{title}</p>
      <div className="relative flex h-28 items-end gap-[3px]">
        {goal && <div className="absolute inset-x-0 border-t border-dashed border-black/15" style={{ bottom: `${(goal / max) * 100}%` }} />}
        {values.map((v, i) => (
          <div key={labels[i]} className="flex h-full flex-1 items-end" title={`${shortDate(labels[i])}: ${fmt(v)}`}>
            <div className="w-full rounded-full" style={{ height: `${Math.max(4, (v / max) * 100)}%`, background: v ? `linear-gradient(to top, ${from}, ${to})` : 'rgba(0,0,0,.05)' }} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[10px] text-ink-mute">
        {dense ? <><span>{shortDate(labels[0])}</span><span>{shortDate(labels[labels.length - 1])}</span></>
          : labels.map(l => <span key={l} className="flex-1 text-center">{WEEKDAYS_LETTER[weekdayOf(l)]}</span>)}
      </div>
    </Card>
  )
}
