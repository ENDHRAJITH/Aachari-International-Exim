import type { Metadata } from 'next'
import { getOnboardedContext } from '@/lib/data/context'
import { getActivePlan, getLastSetsByExercise, getSleepFor, planDayFor } from '@/lib/data/queries'
import type { Exercise, WorkoutSession, WorkoutSet } from '@/lib/types'
import { WorkoutStarter } from '@/components/workout/workout-starter'
import { LiveWorkout, type SessionExercise } from '@/components/workout/live-workout'

export const metadata: Metadata = { title: "Today's workout" }

export default async function TodayWorkoutPage() {
  const { user, supabase, profile, today } = await getOnboardedContext()
  const [plan, sleep, { data: inProgress }, { data: library }] = await Promise.all([
    getActivePlan(supabase, user.id),
    getSleepFor(supabase, user.id, today),
    supabase.from('workout_sessions').select('*').eq('user_id', user.id).eq('status', 'in_progress').maybeSingle(),
    supabase.from('exercises').select('*').order('name'),
  ])
  const exercises = (library ?? []) as Exercise[]
  const todayPlan = planDayFor(plan.days, today)

  if (!inProgress) {
    const { data: doneToday } = await supabase.from('workout_sessions').select('id, title').eq('user_id', user.id).eq('session_date', today).eq('status', 'completed')
    return (
      <WorkoutStarter
        today={today}
        todayDayId={todayPlan?.id ?? null}
        days={plan.days.map((d) => ({ id: d.id, title: d.title, dayOfWeek: d.day_of_week, isRest: d.is_rest_day, count: d.exercises.length, names: d.exercises.map((e) => e.exercise.name) }))}
        sleepMinutes={sleep?.duration_minutes ?? null}
        sleepQuality={sleep?.quality ?? null}
        completedToday={(doneToday ?? []) as { id: string; title: string }[]}
      />
    )
  }

  const session = inProgress as WorkoutSession
  const day = plan.days.find((d) => d.id === session.workout_day_id)
  const { data: setRows } = await supabase.from('workout_sets').select('*').eq('session_id', session.id).order('set_number')
  const sets = ((setRows ?? []) as WorkoutSet[]).map((s) => ({ ...s, weight_kg: Number(s.weight_kg) }))

  const planned: SessionExercise[] = (day?.exercises ?? []).map((we) => ({
    exerciseId: we.exercise_id,
    targetSets: session.is_lighter_session ? Math.max(1, we.target_sets - 1) : we.target_sets,
    repMin: we.rep_min, repMax: we.rep_max, rest: we.rest_seconds, perSide: we.per_side, note: we.notes,
  }))
  const exerciseIds = [...new Set([...planned.map((p) => p.exerciseId), ...sets.map((s) => s.exercise_id)])]
  const previous = await getLastSetsByExercise(supabase, user.id, exerciseIds, session.id)

  return (
    <LiveWorkout
      session={{ id: session.id, title: session.title, startedAt: session.started_at, lighter: session.is_lighter_session }}
      planned={planned}
      savedSets={sets}
      library={exercises}
      previous={Object.fromEntries([...previous.entries()].map(([k, v]) => [k, { date: v.date, difficulty: v.difficulty, sets: v.sets.map((s) => ({ weight_kg: Number(s.weight_kg), reps: s.reps, rir: s.rir, completed: s.completed, set_number: s.set_number })) }]))}
      unit={profile.unit_system}
    />
  )
}
