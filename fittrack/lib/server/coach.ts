import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { DAY_NAMES, dayOfWeek, shiftDay } from '@/lib/dates'
import { getActivePlan, planDayFor } from '@/lib/data/queries'
import { getWeeklySummary, weeklySuggestions, type WeeklySummary } from '@/lib/server/weekly'
import { bmi, calculateTargets } from '@/lib/fitness/calculations'
import type { Profile, UserGoal } from '@/lib/types'

export const coachModel = () => process.env.ANTHROPIC_MODEL?.trim() || 'claude-opus-5-5'
export const isCoachConfigured = () => Boolean(process.env.ANTHROPIC_API_KEY?.trim())

export const COACH_SYSTEM = `You are FitTrack Coach, a supportive, practical personal fitness coach inside the FitTrack app.

Ground every answer in the user's logged data, given in <user_data>. If the data needed for an answer is missing, say what's missing and suggest logging it; never invent numbers, workouts or meals. Refer to specific figures from the data when they matter.

Coaching approach:
- Favour sustainable lean transformation: maintenance, lean gain, recomposition or gradual fat loss. Never suggest crash diets, very-low-calorie diets, fasting protocols as weight-loss tools, dehydration, diuretics, laxatives or unregulated supplements. Do not recommend intakes below the user's estimated BMR.
- Treat single-day or single-week weight changes as normal fluctuation (water, salt, carbohydrate, digestion). Do not call them fat gain or muscle loss; point to multi-week trends and waist measurements instead.
- Progressive overload: suggest small increases only when the user hit the top of their rep range with good form and 1–2 reps in reserve. Suggest holding or reducing load when sessions felt very hard, sleep was poor, or form broke down. The user decides on every change; never tell them the app will change weights automatically.
- Respect rest days. Saturday and Sunday are scheduled recovery unless the plan says otherwise; missing them is not a failure.
- Food examples should fit the user's diet preference and Indian food habits where relevant.

Safety:
- You are not a doctor, physiotherapist or dietitian. Do not diagnose conditions or injuries, and do not prescribe medication.
- If the user mentions pain (especially sharp, joint, chest pain, numbness, dizziness), tell them to stop the exercise that causes it and get it checked by a qualified professional; offer pain-free alternatives only as an option once cleared. Never encourage training through pain.
- For signs of disordered eating, extreme fatigue, fainting or chest symptoms, respond with care and recommend professional help.

Style: concise and friendly. Lead with the answer. Use short paragraphs or bullet points; keep most replies under about 250 words unless the user asks for a full plan. Use the user's units (shown in the data) when giving weights and measurements.`

function summaryBlock(label: string, s: WeeklySummary) {
  return {
    label,
    week: `${s.weekStart} to ${s.weekEnd} (${s.elapsedDays} days elapsed)`,
    workouts: { planned_days_so_far: s.plannedDays.length, completed_planned: s.completedPlanned, completion_pct: s.workoutCompletionPct, extra_sessions_on_rest_days: s.extraSessions, total_volume_kg: s.totalVolumeKg, new_prs: s.prs,
      sessions: s.sessions.map((x) => ({ title: x.title, date: x.session_date, minutes: x.duration_seconds ? Math.round(x.duration_seconds / 60) : null, rpe: x.perceived_difficulty, volume_kg: Math.round(Number(x.total_volume_kg)) })) },
    sets_by_muscle: Object.fromEntries(s.muscleSets.map((m) => [m.muscle, m.sets])),
    nutrition: { days_logged: s.foodDaysLogged, avg_calories: s.avgCalories, avg_protein_g: s.avgProtein, protein_target_days_hit: s.proteinDaysHit, by_day: s.dailyNutrition.filter((d) => d.calories > 0) },
    sleep: { nights_logged: s.sleepNights, avg_minutes: s.avgSleepMin },
    water: { avg_ml_per_day: s.avgWaterMl, days_goal_met: s.waterDaysHit },
    weight: { weigh_ins: s.weighIns, avg_kg: s.weightAvgKg, previous_week_avg_kg: s.prevWeightAvgKg },
    habit_completion_pct: s.habitPct,
  }
}

/** Builds the data the coach sees. Everything comes from the user's own rows (RLS-bound client). */
export async function buildCoachContext(supabase: SupabaseClient, userId: string, profile: Profile, goal: UserGoal | null, today: string) {
  const [thisWeek, lastWeek, plan, prs, recentSets] = await Promise.all([
    getWeeklySummary(supabase, userId, today, today, goal, profile),
    getWeeklySummary(supabase, userId, shiftDay(today, -7), today, goal, profile),
    getActivePlan(supabase, userId),
    supabase.from('personal_records').select('record_type,value,weight_kg,reps,achieved_at,exercise:exercises(name)').eq('user_id', userId).order('achieved_at', { ascending: false }).limit(15),
    supabase.from('workout_sets').select('weight_kg,reps,rir,set_number,exercise:exercises(name),session:workout_sessions!inner(session_date,status,title)')
      .eq('user_id', userId).eq('completed', true).eq('session.status', 'completed').gte('session.session_date', shiftDay(today, -21)).order('created_at', { ascending: false }).limit(150),
  ])
  const todayPlan = planDayFor(plan.days, today)
  const targets = profile.weight_kg && profile.height_cm && profile.age
    ? calculateTargets({ weightKg: profile.weight_kg, heightCm: profile.height_cm, age: profile.age, gender: profile.gender, activity: profile.activity_level, goal: goal?.goal ?? 'recomp', proteinPerKg: goal?.protein_per_kg ?? 1.8 })
    : null

  type SetRow = { weight_kg: number; reps: number; rir: number | null; set_number: number; exercise: { name: string } | null; session: { session_date: string; title: string } }
  const byExercise = new Map<string, string[]>()
  for (const r of (recentSets.data ?? []) as unknown as SetRow[]) {
    const k = `${r.exercise?.name ?? 'Exercise'}`
    const arr = byExercise.get(k) ?? []
    if (arr.length < 8) arr.push(`${r.session.session_date}: ${Number(r.weight_kg)}kg x ${r.reps}${r.rir !== null ? ` @RIR${r.rir}` : ''}`)
    byExercise.set(k, arr)
  }

  const data = {
    today: `${today} (${DAY_NAMES[dayOfWeek(today)]})`,
    profile: {
      name: profile.full_name || null, age: profile.age, gender: profile.gender, height_cm: profile.height_cm, weight_kg: profile.weight_kg,
      bmi: profile.weight_kg && profile.height_cm ? bmi(profile.weight_kg, profile.height_cm) : null,
      activity: profile.activity_level, experience: profile.experience_level, diet: profile.diet_preference, equipment: profile.equipment,
      injuries_or_limitations: profile.injuries, preferred_units: profile.unit_system, water_target_ml: profile.water_target_ml, sleep_target_hours: profile.sleep_target_hours,
    },
    goal: goal ? { goal: goal.goal, calories: goal.calorie_target, protein_g: goal.protein_g, carbs_g: goal.carbs_g, fat_g: goal.fat_g, custom_targets: goal.is_custom } : null,
    estimates: targets ? { bmr: targets.bmr, tdee: targets.tdee } : null,
    plan: plan.days.map((d) => ({ day: DAY_NAMES[d.day_of_week], title: d.title, rest: d.is_rest_day, exercises: d.exercises.map((e) => `${e.exercise.name} ${e.target_sets}x${e.rep_min}-${e.rep_max}`) })),
    today_plan: todayPlan ? { title: todayPlan.title, rest: todayPlan.is_rest_day } : null,
    this_week: summaryBlock('this week', thisWeek),
    last_week: summaryBlock('last week', lastWeek),
    recent_sets_last_3_weeks: Object.fromEntries(byExercise),
    personal_records: ((prs.data ?? []) as unknown as { record_type: string; value: number; weight_kg: number | null; reps: number | null; achieved_at: string; exercise: { name: string } | null }[])
      .map((p) => ({ exercise: p.exercise?.name, type: p.record_type, value: Number(p.value), weight_kg: p.weight_kg, reps: p.reps, date: p.achieved_at.slice(0, 10) })),
  }
  return { data, suggestions: weeklySuggestions(thisWeek, goal, profile) }
}
