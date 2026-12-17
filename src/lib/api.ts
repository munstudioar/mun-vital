import { supabase } from './supabase'
import { emit } from './bus'
import { localDate, todayStr, weekdayOf } from './time'
import type {
  ExerciseLog, FastingSession, HydrationSettings, Meal, Routine, RoutineExercise,
  SleepLog, UserSettings, WaterLog, WorkoutSession
} from './types'

const must = <T>(r: { data: T | null; error: { message: string } | null }): T => {
  if (r.error) throw r.error
  return r.data as T
}
const uid = async () => {
  const { data } = await supabase.auth.getSession()
  const id = data.session?.user.id
  if (!id) throw new Error('not authenticated')
  return id
}

/* ---------------- Configuración ---------------- */
export async function getSettings(): Promise<UserSettings> {
  const user_id = await uid()
  const r = await supabase.from('user_settings').select('*').eq('user_id', user_id).maybeSingle()
  if (r.error) throw r.error
  if (r.data) return r.data as UserSettings
  return must(await supabase.from('user_settings').insert({ user_id }).select().single()) as UserSettings
}
export async function saveSettings(patch: Partial<UserSettings>) {
  const user_id = await uid()
  must(await supabase.from('user_settings').update(patch).eq('user_id', user_id).select().single())
  emit('settings')
}
export async function getHydrationSettings(): Promise<HydrationSettings> {
  const user_id = await uid()
  const r = await supabase.from('hydration_settings').select('*').eq('user_id', user_id).maybeSingle()
  if (r.error) throw r.error
  if (r.data) return r.data as HydrationSettings
  return must(await supabase.from('hydration_settings').insert({ user_id }).select().single()) as HydrationSettings
}
export async function saveHydrationSettings(patch: Partial<HydrationSettings>) {
  const user_id = await uid()
  must(await supabase.from('hydration_settings').update(patch).eq('user_id', user_id).select().single())
  emit('settings'); emit('water')
}
export async function getProfile() {
  const user_id = await uid()
  return must(await supabase.from('profiles').select('display_name').eq('id', user_id).maybeSingle()) as { display_name: string | null } | null
}
export async function saveProfile(display_name: string) {
  const user_id = await uid()
  must(await supabase.from('profiles').upsert({ id: user_id, display_name: display_name.trim() || null }).select().single())
  emit('settings')
}

/* ---------------- Hidratación ---------------- */
export async function waterForDate(date: string): Promise<WaterLog[]> {
  return must(await supabase.from('water_logs').select('*').eq('log_date', date).order('logged_at')) as WaterLog[]
}
export async function addWater(amount_ml: number) {
  const now = new Date()
  must(await supabase.from('water_logs').insert({ amount_ml, logged_at: now.toISOString(), log_date: localDate(now) }).select().single())
  emit('water')
}
export async function deleteWater(id: string) {
  must(await supabase.from('water_logs').delete().eq('id', id).select())
  emit('water')
}
export async function waterTotals(from: string, to: string) {
  const rows = must(await supabase.from('water_logs').select('log_date, amount_ml').gte('log_date', from).lte('log_date', to)) as { log_date: string; amount_ml: number }[]
  const map: Record<string, number> = {}
  for (const r of rows) map[r.log_date] = (map[r.log_date] ?? 0) + r.amount_ml
  return map
}

/* ---------------- Ayuno ---------------- */
export async function activeFast(): Promise<FastingSession | null> {
  return must(await supabase.from('fasting_sessions').select('*').is('ended_at', null).maybeSingle()) as FastingSession | null
}
export async function startFast(protocol: string, target_hours: number, started_at = new Date()) {
  must(await supabase.from('fasting_sessions').insert({ protocol, target_hours, started_at: started_at.toISOString() }).select().single())
  emit('fasting')
}
export async function endFast(id: string, ended_at = new Date()) {
  must(await supabase.from('fasting_sessions').update({ ended_at: ended_at.toISOString() }).eq('id', id).select().single())
  emit('fasting')
}
export async function updateFast(id: string, patch: Partial<FastingSession>) {
  must(await supabase.from('fasting_sessions').update(patch).eq('id', id).select().single())
  emit('fasting')
}
export async function deleteFast(id: string) {
  must(await supabase.from('fasting_sessions').delete().eq('id', id).select())
  emit('fasting')
}
export async function fastHistory(limit = 30): Promise<FastingSession[]> {
  return must(await supabase.from('fasting_sessions').select('*').not('ended_at', 'is', null).order('started_at', { ascending: false }).limit(limit)) as FastingSession[]
}
export async function fastsBetween(fromIso: string, toIso: string): Promise<FastingSession[]> {
  return must(await supabase.from('fasting_sessions').select('*').not('ended_at', 'is', null).gte('started_at', fromIso).lt('started_at', toIso).order('started_at')) as FastingSession[]
}

/* ---------------- Rutinas ---------------- */
export async function listRoutines(): Promise<(Routine & { routine_exercises: RoutineExercise[] })[]> {
  const rows = must(await supabase.from('routines').select('*, routine_exercises(*)').eq('archived', false).order('created_at')) as (Routine & { routine_exercises: RoutineExercise[] })[]
  for (const r of rows) r.routine_exercises.sort((a, b) => a.position - b.position)
  return rows
}
export async function saveRoutine(r: { id?: string; name: string; notes: string | null; weekdays: number[] }) {
  if (r.id) must(await supabase.from('routines').update({ name: r.name, notes: r.notes, weekdays: r.weekdays }).eq('id', r.id).select().single())
  else must(await supabase.from('routines').insert({ name: r.name, notes: r.notes, weekdays: r.weekdays }).select().single())
  emit('routines'); emit('workout')
}
export async function deleteRoutine(id: string) {
  must(await supabase.from('routines').delete().eq('id', id).select())
  emit('routines'); emit('workout')
}
export type ExerciseInput = Omit<RoutineExercise, 'id' | 'position'> & { id?: string; position?: number }
export async function saveExercise(e: ExerciseInput) {
  const row = { routine_id: e.routine_id, name: e.name, sets: e.sets, reps: e.reps, weight_kg: e.weight_kg, rest_seconds: e.rest_seconds, notes: e.notes }
  if (e.id) must(await supabase.from('routine_exercises').update(row).eq('id', e.id).select().single())
  else must(await supabase.from('routine_exercises').insert({ ...row, position: e.position ?? Date.now() % 2147483647 }).select().single())
  emit('routines'); emit('workout')
}
export async function deleteExercise(id: string) {
  must(await supabase.from('routine_exercises').delete().eq('id', id).select())
  emit('routines'); emit('workout')
}

/* ---------------- Sesiones de entrenamiento ---------------- */
export type SessionWithLogs = WorkoutSession & { exercise_logs: ExerciseLog[] }
export async function sessionsForDate(date: string): Promise<SessionWithLogs[]> {
  return must(await supabase.from('workout_sessions').select('*, exercise_logs(*)').eq('session_date', date).order('created_at')) as SessionWithLogs[]
}
/** Crea (o recupera) el registro del día para una rutina, copiando sus ejercicios. */
export async function ensureSession(routine: Routine & { routine_exercises: RoutineExercise[] }, date: string): Promise<SessionWithLogs> {
  const existing = must(await supabase.from('workout_sessions').select('*, exercise_logs(*)').eq('routine_id', routine.id).eq('session_date', date).maybeSingle()) as SessionWithLogs | null
  let session = existing
  if (!session) {
    session = { ...(must(await supabase.from('workout_sessions').insert({ routine_id: routine.id, routine_name: routine.name, session_date: date }).select().single()) as WorkoutSession), exercise_logs: [] }
  }
  // sincroniza ejercicios nuevos de la rutina que aún no estén en el registro del día
  const have = new Set(session.exercise_logs.map(l => l.routine_exercise_id))
  const missing = routine.routine_exercises.filter(e => !have.has(e.id))
  if (missing.length && !session.completed) {
    const inserted = must(await supabase.from('exercise_logs').insert(missing.map(e => ({
      session_id: session!.id, routine_exercise_id: e.id, exercise_name: e.name,
      sets: e.sets, reps: e.reps, weight_kg: e.weight_kg, rest_seconds: e.rest_seconds
    }))).select()) as ExerciseLog[]
    session.exercise_logs = [...session.exercise_logs, ...inserted]
  }
  return session
}
export async function toggleExerciseLog(id: string, done: boolean) {
  must(await supabase.from('exercise_logs').update({ done, done_at: done ? new Date().toISOString() : null }).eq('id', id).select().single())
  emit('workout')
}
export async function updateExerciseLog(id: string, patch: Partial<ExerciseLog>) {
  must(await supabase.from('exercise_logs').update(patch).eq('id', id).select().single())
  emit('workout')
}
export async function setSessionCompleted(id: string, completed: boolean, notes?: string | null) {
  const patch: Record<string, unknown> = { completed, completed_at: completed ? new Date().toISOString() : null }
  if (notes !== undefined) patch.notes = notes
  must(await supabase.from('workout_sessions').update(patch).eq('id', id).select().single())
  if (completed) await supabase.from('exercise_logs').update({ done: true, done_at: new Date().toISOString() }).eq('session_id', id).eq('done', false)
  emit('workout')
}
export async function deleteSession(id: string) {
  must(await supabase.from('workout_sessions').delete().eq('id', id).select())
  emit('workout')
}
export async function sessionHistory(limit = 40): Promise<SessionWithLogs[]> {
  return must(await supabase.from('workout_sessions').select('*, exercise_logs(*)').lt('session_date', todayStr()).order('session_date', { ascending: false }).limit(limit)) as SessionWithLogs[]
}
export async function sessionsBetween(from: string, to: string): Promise<SessionWithLogs[]> {
  return must(await supabase.from('workout_sessions').select('*, exercise_logs(*)').gte('session_date', from).lte('session_date', to)) as SessionWithLogs[]
}
export const routinesForDay = <R extends Routine>(routines: R[], date: string) => routines.filter(r => r.weekdays.includes(weekdayOf(date)))

/* ---------------- Comidas ---------------- */
export async function mealsForDate(date: string): Promise<Meal[]> {
  return must(await supabase.from('meals').select('*').eq('meal_date', date).order('meal_time')) as Meal[]
}
export async function mealsBetween(from: string, to: string): Promise<Meal[]> {
  return must(await supabase.from('meals').select('*').gte('meal_date', from).lte('meal_date', to).order('meal_date', { ascending: false }).order('meal_time', { ascending: false })) as Meal[]
}
export async function recentMeals(limit = 3): Promise<Meal[]> {
  return must(await supabase.from('meals').select('*').order('meal_date', { ascending: false }).order('meal_time', { ascending: false }).limit(limit)) as Meal[]
}
export async function uploadMealPhoto(file: File): Promise<string> {
  const user_id = await uid()
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
  const path = `${user_id}/${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from('meal-photos').upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw error
  return path
}
export async function photoUrl(path: string) {
  const { data, error } = await supabase.storage.from('meal-photos').createSignedUrl(path, 3600)
  if (error) throw error
  return data.signedUrl
}
export async function removePhoto(path: string) {
  await supabase.storage.from('meal-photos').remove([path])
}
export async function saveMeal(m: Omit<Meal, 'id'> & { id?: string }) {
  const row = { description: m.description, meal_type: m.meal_type, meal_date: m.meal_date, meal_time: m.meal_time, notes: m.notes, photo_path: m.photo_path }
  if (m.id) must(await supabase.from('meals').update(row).eq('id', m.id).select().single())
  else must(await supabase.from('meals').insert(row).select().single())
  emit('meals')
}
export async function deleteMeal(m: Meal) {
  must(await supabase.from('meals').delete().eq('id', m.id).select())
  if (m.photo_path) await removePhoto(m.photo_path)
  emit('meals')
}

/* ---------------- Sueño ---------------- */
export async function sleepHistory(limit = 30): Promise<SleepLog[]> {
  return must(await supabase.from('sleep_logs').select('*').order('wake_date', { ascending: false }).order('wake_at', { ascending: false }).limit(limit)) as SleepLog[]
}
export async function sleepBetween(from: string, to: string): Promise<SleepLog[]> {
  return must(await supabase.from('sleep_logs').select('*').gte('wake_date', from).lte('wake_date', to)) as SleepLog[]
}
export async function saveSleep(s: { id?: string; bed_at: Date; wake_at: Date; notes: string | null }) {
  const row = { bed_at: s.bed_at.toISOString(), wake_at: s.wake_at.toISOString(), wake_date: localDate(s.wake_at), notes: s.notes }
  if (s.id) must(await supabase.from('sleep_logs').update(row).eq('id', s.id).select().single())
  else must(await supabase.from('sleep_logs').insert(row).select().single())
  emit('sleep')
}
export async function deleteSleep(id: string) {
  must(await supabase.from('sleep_logs').delete().eq('id', id).select())
  emit('sleep')
}
export const sleepMinutes = (s: SleepLog) => (new Date(s.wake_at).getTime() - new Date(s.bed_at).getTime()) / 60000
