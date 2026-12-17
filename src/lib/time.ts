// Toda la app razona fechas en la zona horaria del usuario (por defecto Mendoza).
export const DEFAULT_TZ = 'America/Argentina/Mendoza'
let TZ = DEFAULT_TZ
export const setTimezone = (tz: string) => { TZ = tz || DEFAULT_TZ }
export const getTimezone = () => TZ

const parts = (d: Date) => {
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  })
  const o: Record<string, string> = {}
  for (const p of f.formatToParts(d)) o[p.type] = p.value
  return o
}

/** YYYY-MM-DD local */
export const localDate = (d: Date = new Date()) => {
  const p = parts(d)
  return `${p.year}-${p.month}-${p.day}`
}
/** HH:MM local */
export const localTime = (d: Date = new Date()) => {
  const p = parts(d)
  return `${p.hour}:${p.minute}`
}
export const todayStr = () => localDate()

/** minutos de diferencia entre la zona y UTC en ese instante */
const offsetMinutes = (d: Date) => {
  const p = parts(d)
  const asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second)
  return (asUTC - d.getTime()) / 60000
}
/** fecha local + hora local → Date (instante real) */
export const zonedToDate = (date: string, time: string) => {
  const [y, m, d] = date.split('-').map(Number)
  const [hh, mm] = time.split(':').map(Number)
  const guess = Date.UTC(y, m - 1, d, hh, mm)
  const off = offsetMinutes(new Date(guess))
  return new Date(guess - off * 60000)
}

export const addDays = (date: string, n: number) => {
  const [y, m, d] = date.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + n))
  return dt.toISOString().slice(0, 10)
}
export const weekdayOf = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}
/** Lunes de la semana de esa fecha */
export const startOfWeek = (date: string) => addDays(date, -((weekdayOf(date) + 6) % 7))
export const startOfMonth = (date: string) => date.slice(0, 8) + '01'
export const daysInMonth = (date: string) => {
  const [y, m] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m, 0)).getUTCDate()
}
export const rangeDays = (from: string, to: string) => {
  const out: string[] = []
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d)
  return out
}

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', ...opts })
export const longDate = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  const s = fmt({ weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(Date.UTC(y, m - 1, d)))
  return s.charAt(0).toUpperCase() + s.slice(1)
}
export const shortDate = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  return fmt({ day: 'numeric', month: 'short' }).format(new Date(Date.UTC(y, m - 1, d))).replace('.', '')
}
export const monthLabel = (date: string) => {
  const [y, m] = date.split('-').map(Number)
  const s = fmt({ month: 'long', year: 'numeric' }).format(new Date(Date.UTC(y, m - 1, 1)))
  return s.charAt(0).toUpperCase() + s.slice(1)
}
export const WEEKDAYS_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
export const WEEKDAYS_LETTER = ['D', 'L', 'M', 'X', 'J', 'V', 'S']

export const fmtDuration = (ms: number) => {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return { h, m, s, hhmmss: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` }
}
export const fmtHoursMin = (minutes: number) => {
  const h = Math.floor(minutes / 60)
  const m = Math.round(minutes % 60)
  return m ? `${h} h ${m} min` : `${h} h`
}
export const greeting = (d = new Date()) => {
  const h = +parts(d).hour
  if (h < 6) return 'Buenas noches'
  if (h < 13) return 'Buen día'
  if (h < 20) return 'Buenas tardes'
  return 'Buenas noches'
}
/** ¿hora HH:MM dentro del rango [start, end) que puede cruzar medianoche? */
export const inTimeRange = (t: string, start: string, end: string) =>
  start <= end ? t >= start && t < end : t >= start || t < end
export const hhmm = (t: string | null | undefined) => (t ?? '').slice(0, 5)
