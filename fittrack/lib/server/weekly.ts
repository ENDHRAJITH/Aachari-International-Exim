import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { dayOfWeek, rangeDays, shiftDay, weekStart } from '@/lib/dates'
import { getActivePlan, plannedDaysInWeek } from '@/lib/data/queries'
import { completionFor, getHabitsForRange } from '@/lib/data/habits'
import { round, sum } from '@/lib/utils'
import type { Profile, UserGoal, WorkoutSession } from '@/lib/types'

export interface WeeklySummary {
  weekStart: string
  weekEnd: string
  elapsedDays: number
  plannedDays: string[]
  completedPlanned: number
  workoutCompletionPct: number | null
  sessions: Pick<WorkoutSession, 'id' | 'title' | 'session_date' | 'duration_seconds' | 'total_volume_kg' | 'perceived_difficulty'>[]
  extraSessions: number
  totalVolumeKg: number
  prevVolumeKg: number
  muscleSets: { muscle: string; sets: number }[]
  dailyVolume: { date: string; volume: number }[]
  avgCalories: number | null
  avgProtein: number | null
  foodDaysLogged: number
  proteinDaysHit: number
  dailyNutrition: { date: string; calories: number; protein: number }[]
  avgSleepMin: number | null
  sleepNights: number
  avgWaterMl: number | null
  waterDaysHit: number
  dailyWater: { date: string; ml: number }[]
  weightAvgKg: number | null
  prevWeightAvgKg: number | null
  weighIns: number
  habitPct: number | null
  prs: number
}

/** Aggregates one Monday–Sunday week from real logs. Days after `today` are ignored. */
export async function getWeeklySummary(supabase: SupabaseClient, userId: string, anyDay: string, today: string, goal: UserGoal | null, profile: Profile): Promise<WeeklySummary> {
  const ws = weekStart(anyDay)
  const we = shiftDay(ws, 6)
  const upTo = we < today ? we : today
  const days = rangeDays(ws, 7).filter((d) => d <= upTo)
  const prevWs = shiftDay(ws, -7)

  const plan = await getActivePlan(supabase, userId)
  const trainingDays = new Set(plan.days.filter((d) => !d.is_rest_day).map((d) => d.day_of_week))

  const [sessionsRes, setsRes, prevSessionsRes, foodRes, sleepRes, waterRes, weightRes, habitData, prRes] = await Promise.all([
    supabase.from('workout_sessions').select('id,title,session_date,duration_seconds,total_volume_kg,perceived_difficulty').eq('user_id', userId)
      .eq('status', 'completed').gte('session_date', ws).lte('session_date', upTo).order('session_date'),
    supabase.from('workout_sets').select('weight_kg,reps,exercise:exercises(primary_muscle,is_timed),session:workout_sessions!inner(session_date,status)')
      .eq('user_id', userId).eq('completed', true).eq('session.status', 'completed').gte('session.session_date', ws).lte('session.session_date', upTo).limit(3000),
    supabase.from('workout_sessions').select('total_volume_kg').eq('user_id', userId).eq('status', 'completed').gte('session_date', prevWs).lt('session_date', ws),
    supabase.from('food_logs').select('log_date,calories,protein_g').eq('user_id', userId).gte('log_date', ws).lte('log_date', upTo),
    supabase.from('sleep_logs').select('sleep_date,duration_minutes').eq('user_id', userId).gte('sleep_date', ws).lte('sleep_date', upTo),
    supabase.from('water_logs').select('log_date,amount_ml').eq('user_id', userId).gte('log_date', ws).lte('log_date', upTo),
    supabase.from('body_measurements').select('measured_on,weight_kg').eq('user_id', userId).not('weight_kg', 'is', null).gte('measured_on', prevWs).lte('measured_on', upTo),
    getHabitsForRange(supabase, userId, ws, upTo),
    supabase.from('personal_records').select('id, session:workout_sessions!inner(session_date)', { count: 'exact', head: true }).eq('user_id', userId)
      .gte('session.session_date', ws).lte('session.session_date', upTo),
  ])
  for (const r of [sessionsRes, setsRes, foodRes, sleepRes, waterRes, weightRes]) if (r.error) throw new Error(r.error.message)

  const sessions = (sessionsRes.data ?? []) as WeeklySummary['sessions']
  const planned = plannedDaysInWeek(trainingDays, ws, upTo)
  const doneDates = new Set(sessions.map((s) => s.session_date))
  const completedPlanned = planned.filter((d) => doneDates.has(d)).length
  const extraSessions = sessions.filter((s) => !trainingDays.has(dayOfWeek(s.session_date))).length

  type SetRow = { weight_kg: number; reps: number; exercise: { primary_muscle: string; is_timed: boolean } | null; session: { session_date: string } }
  const sets = (setsRes.data ?? []) as unknown as SetRow[]
  const muscle = new Map<string, number>()
  const vol = new Map<string, number>()
  for (const s of sets) {
    const m = s.exercise?.primary_muscle ?? 'other'
    muscle.set(m, (muscle.get(m) ?? 0) + 1)
    if (!s.exercise?.is_timed) vol.set(s.session.session_date, (vol.get(s.session.session_date) ?? 0) + Number(s.weight_kg) * s.reps)
  }

  const food = (foodRes.data ?? []) as { log_date: string; calories: number; protein_g: number }[]
  const dailyNutrition = days.map((d) => {
    const rows = food.filter((f) => f.log_date === d)
    return { date: d, calories: Math.round(sum(rows, (r) => r.calories)), protein: Math.round(sum(rows, (r) => r.protein_g)) }
  })
  const foodDays = dailyNutrition.filter((d) => d.calories > 0)
  const sleep = (sleepRes.data ?? []) as { duration_minutes: number }[]
  const water = (waterRes.data ?? []) as { log_date: string; amount_ml: number }[]
  const dailyWater = days.map((d) => ({ date: d, ml: sum(water.filter((w) => w.log_date === d), (w) => w.amount_ml) }))
  const weights = (weightRes.data ?? []) as { measured_on: string; weight_kg: number }[]
  const thisW = weights.filter((w) => w.measured_on >= ws)
  const prevW = weights.filter((w) => w.measured_on < ws)
  const avgW = (rows: typeof weights) => (rows.length ? sum(rows, (r) => r.weight_kg) / rows.length : null)

  const habitDays = days.map((d) => completionFor(habitData.habits, habitData.logs, d))
  const habitTotal = sum(habitDays, (h) => h.total)

  return {
    weekStart: ws,
    weekEnd: we,
    elapsedDays: days.length,
    plannedDays: planned,
    completedPlanned,
    workoutCompletionPct: planned.length ? Math.round((completedPlanned / planned.length) * 100) : null,
    sessions,
    extraSessions,
    totalVolumeKg: Math.round(sum(sessions, (s) => s.total_volume_kg)),
    prevVolumeKg: Math.round(sum((prevSessionsRes.data ?? []) as { total_volume_kg: number }[], (s) => s.total_volume_kg)),
    muscleSets: [...muscle.entries()].map(([m, n]) => ({ muscle: m, sets: n })).sort((a, b) => b.sets - a.sets),
    dailyVolume: days.map((d) => ({ date: d, volume: Math.round(vol.get(d) ?? 0) })),
    avgCalories: foodDays.length ? Math.round(sum(foodDays, (d) => d.calories) / foodDays.length) : null,
    avgProtein: foodDays.length ? Math.round(sum(foodDays, (d) => d.protein) / foodDays.length) : null,
    foodDaysLogged: foodDays.length,
    proteinDaysHit: goal ? foodDays.filter((d) => d.protein >= goal.protein_g * 0.9).length : 0,
    dailyNutrition,
    avgSleepMin: sleep.length ? Math.round(sum(sleep, (s) => s.duration_minutes) / sleep.length) : null,
    sleepNights: sleep.length,
    avgWaterMl: days.length ? Math.round(sum(dailyWater, (d) => d.ml) / days.length) : null,
    waterDaysHit: dailyWater.filter((d) => d.ml >= profile.water_target_ml).length,
    dailyWater,
    weightAvgKg: avgW(thisW) === null ? null : round(avgW(thisW)!, 2),
    prevWeightAvgKg: avgW(prevW) === null ? null : round(avgW(prevW)!, 2),
    weighIns: thisW.length,
    habitPct: habitTotal ? Math.round((sum(habitDays, (h) => h.completed) / habitTotal) * 100) : null,
    prs: prRes.count ?? 0,
  }
}

export interface Suggestion { tone: 'good' | 'tip' | 'warn'; text: string }

/** Rule-based, conservative suggestions from the weekly summary. Also the AI coach's offline fallback. */
export function weeklySuggestions(s: WeeklySummary, goal: UserGoal | null, profile: Profile): Suggestion[] {
  const out: Suggestion[] = []
  const sleepTarget = profile.sleep_target_hours * 60

  if (s.workoutCompletionPct !== null) {
    if (s.workoutCompletionPct === 100) out.push({ tone: 'good', text: `All ${s.plannedDays.length} planned workouts done so far this week. Keep the same plan; consistency drives results.` })
    else if (s.workoutCompletionPct < 60 && s.plannedDays.length >= 2) out.push({ tone: 'tip', text: `${s.completedPlanned}/${s.plannedDays.length} planned workouts done. If time is the issue, a shorter session (first 3 exercises) still counts — or reduce to 4 training days in Settings.` })
  }
  if (s.prs > 0) out.push({ tone: 'good', text: `${s.prs} new personal record${s.prs > 1 ? 's' : ''} this week — progressive overload is working.` })
  const avgRpe = s.sessions.filter((x) => x.perceived_difficulty).map((x) => x.perceived_difficulty!)
  if (avgRpe.length >= 2 && avgRpe.reduce((a, b) => a + b, 0) / avgRpe.length >= 9) out.push({ tone: 'warn', text: 'Sessions felt very hard (RPE 9+ on average). Hold weights steady next week and leave 1–2 reps in reserve; if fatigue persists, take a lighter week.' })

  if (goal && s.avgProtein !== null) {
    if (s.avgProtein < goal.protein_g * 0.85) {
      const veg = profile.diet_preference === 'vegetarian'
      out.push({ tone: 'tip', text: `Average protein ${s.avgProtein} g vs ${goal.protein_g} g target. Easy adds: ${veg ? 'paneer, curd/Greek yogurt, soya chunks, dal, whey' : 'eggs, chicken, fish, curd, paneer, whey'} — spread across meals.` })
    } else if (s.proteinDaysHit >= Math.max(1, s.foodDaysLogged - 1)) out.push({ tone: 'good', text: `Protein target met on ${s.proteinDaysHit} of ${s.foodDaysLogged} logged days.` })
  }
  if (goal && s.avgCalories !== null && s.foodDaysLogged >= 3) {
    const diff = s.avgCalories - goal.calorie_target
    if (Math.abs(diff) > goal.calorie_target * 0.15) out.push({ tone: 'tip', text: `Average intake ${s.avgCalories} kcal is ${Math.abs(diff)} kcal ${diff > 0 ? 'above' : 'below'} target. Check whether every meal is being logged before changing the plan.` })
  }
  if (s.foodDaysLogged > 0 && s.foodDaysLogged < Math.min(4, s.elapsedDays)) out.push({ tone: 'tip', text: `Food was logged on ${s.foodDaysLogged} of ${s.elapsedDays} days — averages are less reliable with gaps.` })

  if (s.avgSleepMin !== null) {
    if (s.avgSleepMin < sleepTarget - 45) out.push({ tone: 'warn', text: `Average sleep ${Math.floor(s.avgSleepMin / 60)} h ${s.avgSleepMin % 60} m is below your ${profile.sleep_target_hours} h target. Sleep strongly affects recovery and appetite — try a fixed bedtime 30 min earlier.` })
    else if (s.avgSleepMin >= sleepTarget - 15) out.push({ tone: 'good', text: 'Sleep is on target — good for recovery.' })
  }
  if (s.avgWaterMl !== null && s.avgWaterMl < profile.water_target_ml * 0.7 && s.elapsedDays >= 2) out.push({ tone: 'tip', text: `Water averages ${Math.round(s.avgWaterMl)} ml/day. Keep a bottle at your desk and drink with each meal.` })

  if (s.weightAvgKg !== null && s.prevWeightAvgKg !== null) {
    const d = s.weightAvgKg - s.prevWeightAvgKg
    if (Math.abs(d) < 0.5) out.push({ tone: 'good', text: `Average weight changed ${d >= 0 ? '+' : ''}${d.toFixed(1)} kg vs last week — within normal day-to-day fluctuation (water, salt, carbs). Watch the multi-week trend and waist measurement.` })
    else if (goal?.goal === 'fat_loss' && d < -1) out.push({ tone: 'warn', text: `Weight average dropped ${Math.abs(d).toFixed(1)} kg in a week. Some early drop is water, but if this continues, eat a little more — slower loss protects muscle.` })
    else if (d > 0.5 && goal?.goal !== 'lean_gain') out.push({ tone: 'tip', text: `Average weight is up ${d.toFixed(1)} kg. One week can reflect water, salt or digestion, not fat. Keep logging; act only if the trend continues 2–3 weeks.` })
  } else if (s.weighIns === 0) out.push({ tone: 'tip', text: 'No weigh-in this week. A Sunday-morning weigh-in makes trends easier to read.' })

  if (s.habitPct !== null && s.habitPct < 50) out.push({ tone: 'tip', text: `Habit completion is ${s.habitPct}%. Pick the 2–3 habits that matter most and archive the rest for now.` })
  if (out.length === 0) out.push({ tone: 'tip', text: 'Log a few workouts, meals and nights of sleep to get personalised suggestions.' })
  return out
}
