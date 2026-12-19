import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { dayOfWeek, rangeDays, shiftDay, weekStart } from '@/lib/dates'
import { sum } from '@/lib/utils'
import type {
  BodyMeasurement, Exercise, FoodLog, SleepLog, WaterLog, WorkoutDay, WorkoutExercise, WorkoutSession, WorkoutSet,
} from '@/lib/types'

type DB = SupabaseClient

export interface PlanDayWithExercises extends WorkoutDay {
  exercises: (WorkoutExercise & { exercise: Exercise })[]
}

/** Active template with its 7 days (Sun–Sat) and ordered exercises. */
export async function getActivePlan(supabase: DB, userId: string) {
  const { data: template } = await supabase
    .from('workout_templates').select('id, name').eq('user_id', userId).eq('is_active', true).maybeSingle()
  if (!template) return { template: null, days: [] as PlanDayWithExercises[] }

  const { data: days, error } = await supabase
    .from('workout_days')
    .select('*, exercises:workout_exercises(*, exercise:exercises(*))')
    .eq('template_id', template.id)
    .order('day_of_week')
  if (error) throw new Error(error.message)

  const normalized = ((days ?? []) as PlanDayWithExercises[]).map((d) => ({
    ...d,
    exercises: [...(d.exercises ?? [])].sort((a, b) => a.position - b.position),
  }))
  return { template: template as { id: string; name: string }, days: normalized }
}

export function planDayFor(days: PlanDayWithExercises[], isoDay: string) {
  return days.find((d) => d.day_of_week === dayOfWeek(isoDay)) ?? null
}

export async function getDayNutrition(supabase: DB, userId: string, isoDay: string) {
  const { data, error } = await supabase
    .from('food_logs').select('*').eq('user_id', userId).eq('log_date', isoDay).order('logged_time', { nullsFirst: false }).order('created_at')
  if (error) throw new Error(error.message)
  const logs = (data ?? []) as FoodLog[]
  return {
    logs,
    totals: {
      calories: sum(logs, (l) => l.calories),
      protein_g: sum(logs, (l) => l.protein_g),
      carbs_g: sum(logs, (l) => l.carbs_g),
      fat_g: sum(logs, (l) => l.fat_g),
      fibre_g: sum(logs, (l) => l.fibre_g),
    },
  }
}

export async function getDayWater(supabase: DB, userId: string, isoDay: string) {
  const { data } = await supabase.from('water_logs').select('*').eq('user_id', userId).eq('log_date', isoDay).order('logged_at', { ascending: false })
  const logs = (data ?? []) as WaterLog[]
  return { logs, total: sum(logs, (l) => l.amount_ml) }
}

export async function getSleepFor(supabase: DB, userId: string, isoDay: string) {
  const { data } = await supabase.from('sleep_logs').select('*').eq('user_id', userId).eq('sleep_date', isoDay).maybeSingle()
  return (data as SleepLog | null) ?? null
}

export async function getLatestMeasurement(supabase: DB, userId: string) {
  const { data } = await supabase
    .from('body_measurements').select('*').eq('user_id', userId).not('weight_kg', 'is', null)
    .order('measured_on', { ascending: false }).order('created_at', { ascending: false }).limit(1).maybeSingle()
  return (data as BodyMeasurement | null) ?? null
}

export async function getSessionsBetween(supabase: DB, userId: string, from: string, to: string) {
  const { data } = await supabase
    .from('workout_sessions').select('*').eq('user_id', userId).gte('session_date', from).lte('session_date', to)
    .order('session_date')
  return (data ?? []) as WorkoutSession[]
}

/**
 * Consecutive scheduled training days with a completed workout, counting back from today.
 * Rest days neither break nor add to the streak; today only counts once it is done.
 */
export function computeStreak(trainingDays: Set<number>, completedDates: Set<string>, today: string, maxLookback = 365) {
  if (trainingDays.size === 0) return 0
  let streak = 0
  for (let i = 0; i < maxLookback; i++) {
    const d = shiftDay(today, -i)
    if (!trainingDays.has(dayOfWeek(d))) continue
    if (completedDates.has(d)) streak++
    else if (i === 0) continue // today not done yet — don't break
    else break
  }
  return streak
}

export async function getStreak(supabase: DB, userId: string, trainingDays: Set<number>, today: string) {
  const { data } = await supabase
    .from('workout_sessions').select('session_date').eq('user_id', userId).eq('status', 'completed')
    .gte('session_date', shiftDay(today, -365)).order('session_date', { ascending: false })
  const dates = new Set(((data ?? []) as { session_date: string }[]).map((r) => r.session_date))
  return computeStreak(trainingDays, dates, today)
}

/** Planned training days in the week of `isoDay` (Mon–Sun) up to and including `upTo`. */
export function plannedDaysInWeek(trainingDays: Set<number>, isoDay: string, upTo?: string) {
  const days = rangeDays(weekStart(isoDay), 7)
  return days.filter((d) => trainingDays.has(dayOfWeek(d)) && (!upTo || d <= upTo))
}

/** Completed sets of the most recent finished session containing each exercise (excluding a session). */
export async function getLastSetsByExercise(supabase: DB, userId: string, exerciseIds: string[], excludeSessionId?: string) {
  const result = new Map<string, { sets: WorkoutSet[]; date: string; difficulty: number | null }>()
  if (!exerciseIds.length) return result
  let q = supabase
    .from('workout_sets')
    .select('*, session:workout_sessions!inner(id, session_date, status, perceived_difficulty)')
    .eq('user_id', userId)
    .in('exercise_id', exerciseIds)
    .eq('session.status', 'completed')
    .order('created_at', { ascending: false })
    .limit(600)
  if (excludeSessionId) q = q.neq('session_id', excludeSessionId)
  const { data, error } = await q
  if (error) throw new Error(error.message)
  type Row = WorkoutSet & { session: { id: string; session_date: string; perceived_difficulty: number | null } }
  const latestSession = new Map<string, string>()
  for (const row of (data ?? []) as Row[]) {
    if (!latestSession.has(row.exercise_id)) latestSession.set(row.exercise_id, row.session_id)
    if (latestSession.get(row.exercise_id) !== row.session_id) continue
    const entry = result.get(row.exercise_id) ?? { sets: [], date: row.session.session_date, difficulty: row.session.perceived_difficulty }
    entry.sets.push({ ...row, weight_kg: Number(row.weight_kg) })
    result.set(row.exercise_id, entry)
  }
  for (const v of result.values()) v.sets.sort((a, b) => a.set_number - b.set_number)
  return result
}
