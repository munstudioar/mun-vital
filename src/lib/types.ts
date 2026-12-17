export type MealType = 'desayuno' | 'almuerzo' | 'merienda' | 'cena' | 'snack'
export type FastingProtocol = '12:12' | '14:10' | '16:8' | 'custom'

export interface UserSettings {
  user_id: string
  timezone: string
  notifications_enabled: boolean
  quiet_start: string
  quiet_end: string
  bedtime_reminder: boolean
  bedtime_time: string
  wake_reminder: boolean
  wake_time: string
  habit_reminder: boolean
  habit_reminder_time: string
  fasting_protocol: FastingProtocol
  fasting_target_hours: number
  fasting_start_time: string
}
export interface HydrationSettings {
  user_id: string
  daily_goal_ml: number
  reminders_enabled: boolean
  interval_minutes: number
  start_time: string
  end_time: string
}
export interface Routine {
  id: string
  name: string
  notes: string | null
  weekdays: number[]
  archived: boolean
  created_at: string
}
export interface RoutineExercise {
  id: string
  routine_id: string
  name: string
  sets: number | null
  reps: number | null
  weight_kg: number | null
  rest_seconds: number | null
  notes: string | null
  position: number
}
export interface WorkoutSession {
  id: string
  routine_id: string | null
  routine_name: string
  session_date: string
  completed: boolean
  completed_at: string | null
  notes: string | null
}
export interface ExerciseLog {
  id: string
  session_id: string
  routine_exercise_id: string | null
  exercise_name: string
  sets: number | null
  reps: number | null
  weight_kg: number | null
  rest_seconds: number | null
  done: boolean
  done_at: string | null
}
export interface FastingSession {
  id: string
  protocol: FastingProtocol
  target_hours: number
  started_at: string
  ended_at: string | null
  notes: string | null
}
export interface WaterLog { id: string; amount_ml: number; logged_at: string; log_date: string }
export interface Meal {
  id: string
  description: string
  meal_type: MealType
  meal_date: string
  meal_time: string
  notes: string | null
  photo_path: string | null
}
export interface SleepLog { id: string; bed_at: string; wake_at: string; wake_date: string; notes: string | null }
