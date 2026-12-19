'use server'
import { refresh, revalidatePath } from 'next/cache'
import { z } from 'zod'
import type { SupabaseClient } from '@supabase/supabase-js'
import { requireUser } from '@/lib/supabase/server'
import { customExerciseSchema, isoDay, planExerciseSchema, setLogSchema, uuid } from '@/lib/validation'
import { sessionBests, setVolume, type RecordCandidate } from '@/lib/fitness/overload'
import { getLastSetsByExercise } from '@/lib/data/queries'
import type { ActionResult, Exercise, WorkoutSet } from '@/lib/types'

const fail = (e: unknown): { ok: false; error: string } => ({ ok: false, error: e instanceof Error ? e.message : 'Something went wrong' })
const firstIssue = (e: z.ZodError) => e.issues[0]?.message ?? 'Invalid input'

// ── Sessions ─────────────────────────────────────────

const startSchema = z.object({
  workout_day_id: uuid.nullable(),
  title: z.string().trim().min(1).max(80),
  session_date: isoDay,
  readiness: z.number().int().min(1).max(5).nullable(),
  is_lighter_session: z.boolean(),
})

export async function startWorkout(input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = startSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) }
  try {
    const { user, supabase } = await requireUser()
    const { data: existing } = await supabase.from('workout_sessions').select('id').eq('user_id', user.id).eq('status', 'in_progress').maybeSingle()
    if (existing) return { ok: true, data: { id: existing.id }, message: 'Resumed your workout in progress' }
    const { data, error } = await supabase.from('workout_sessions')
      .insert({ user_id: user.id, ...parsed.data, started_at: new Date().toISOString() })
      .select('id').single()
    if (error) throw new Error(error.message)
    refresh()
    return { ok: true, data: { id: data.id }, message: 'Workout started — good luck!' }
  } catch (e) { return fail(e) }
}

export async function logSet(input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = setLogSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) }
  try {
    const { user, supabase } = await requireUser()
    const v = parsed.data
    const { data: session } = await supabase.from('workout_sessions').select('status').eq('id', v.session_id).eq('user_id', user.id).maybeSingle()
    if (!session) throw new Error('Workout not found')
    if (session.status !== 'in_progress') throw new Error('This workout is already finished.')
    const { data, error } = await supabase.from('workout_sets')
      .upsert({ user_id: user.id, ...v, completed_at: v.completed ? new Date().toISOString() : null }, { onConflict: 'session_id,exercise_id,set_number' })
      .select('id').single()
    if (error) throw new Error(error.message)
    return { ok: true, data: { id: data.id } }
  } catch (e) { return fail(e) }
}

export async function deleteSet(sessionId: unknown, exerciseId: unknown, setNumber: unknown): Promise<ActionResult> {
  const p = z.tuple([uuid, uuid, z.number().int().min(1).max(20)]).safeParse([sessionId, exerciseId, setNumber])
  if (!p.success) return { ok: false, error: 'Invalid set' }
  try {
    const { user, supabase } = await requireUser()
    const { error } = await supabase.from('workout_sets').delete()
      .eq('user_id', user.id).eq('session_id', p.data[0]).eq('exercise_id', p.data[1]).eq('set_number', p.data[2])
    if (error) throw new Error(error.message)
    return { ok: true }
  } catch (e) { return fail(e) }
}

/** Recomputes personal records for the given exercises from all completed sessions. Returns new/improved PRs from `sessionId`. */
async function recomputeRecords(supabase: SupabaseClient, userId: string, exerciseIds: string[], sessionId?: string) {
  if (!exerciseIds.length) return [] as (RecordCandidate & { exercise_id: string })[]
  const { data: before } = await supabase.from('personal_records').select('*').eq('user_id', userId).in('exercise_id', exerciseIds)
  const prev = new Map((before ?? []).map((r: { exercise_id: string; record_type: string; value: number }) => [`${r.exercise_id}:${r.record_type}`, Number(r.value)]))

  const { data: sets, error } = await supabase
    .from('workout_sets')
    .select('exercise_id, session_id, weight_kg, reps, rir, completed, session:workout_sessions!inner(status, ended_at)')
    .eq('user_id', userId).in('exercise_id', exerciseIds).eq('completed', true).eq('session.status', 'completed')
    .limit(10000)
  if (error) throw new Error(error.message)

  type Row = { exercise_id: string; session_id: string; weight_kg: number; reps: number; rir: number | null; completed: boolean; session: { ended_at: string | null } }
  const best = new Map<string, RecordCandidate & { exercise_id: string; session_id: string; achieved_at: string }>()
  const bySession = new Map<string, Row[]>()
  for (const r of (sets ?? []) as unknown as Row[]) {
    const k = `${r.exercise_id}:${r.session_id}`
    bySession.set(k, [...(bySession.get(k) ?? []), { ...r, weight_kg: Number(r.weight_kg) }])
  }
  for (const rows of bySession.values()) {
    for (const c of sessionBests(rows)) {
      const key = `${rows[0].exercise_id}:${c.record_type}`
      const cur = best.get(key)
      if (!cur || c.value > cur.value) {
        best.set(key, { ...c, exercise_id: rows[0].exercise_id, session_id: rows[0].session_id, achieved_at: rows[0].session.ended_at ?? new Date().toISOString() })
      }
    }
  }

  const upserts = [...best.values()].map((b) => ({
    user_id: userId, exercise_id: b.exercise_id, record_type: b.record_type, value: b.value, weight_kg: b.weight_kg, reps: b.reps,
    session_id: b.session_id, achieved_at: b.achieved_at,
  }))
  if (upserts.length) {
    const { error: uErr } = await supabase.from('personal_records').upsert(upserts, { onConflict: 'user_id,exercise_id,record_type' })
    if (uErr) throw new Error(uErr.message)
  }
  // Remove records whose supporting history no longer exists.
  for (const r of (before ?? []) as { id: string; exercise_id: string; record_type: string }[]) {
    if (!best.has(`${r.exercise_id}:${r.record_type}`)) await supabase.from('personal_records').delete().eq('id', r.id)
  }
  return [...best.values()].filter((b) => sessionId && b.session_id === sessionId && b.value > (prev.get(`${b.exercise_id}:${b.record_type}`) ?? 0))
}

const finishSchema = z.object({
  session_id: uuid,
  perceived_difficulty: z.number().int().min(1).max(10).nullable(),
  notes: z.string().max(1000).optional().or(z.literal('')),
})

export async function finishWorkout(input: unknown): Promise<ActionResult<{ id: string; newRecords: number }>> {
  const parsed = finishSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) }
  const { session_id, perceived_difficulty, notes } = parsed.data
  try {
    const { user, supabase } = await requireUser()
    const { data: session } = await supabase.from('workout_sessions').select('*').eq('id', session_id).eq('user_id', user.id).single()
    if (!session) throw new Error('Workout not found')
    const { data: sets } = await supabase.from('workout_sets').select('*').eq('session_id', session_id).eq('user_id', user.id)
    const completed = ((sets ?? []) as WorkoutSet[]).filter((s) => s.completed)
    if (completed.length === 0) throw new Error('Complete at least one set before finishing, or discard the workout.')

    // Drop sets that were never completed so history only contains real work.
    await supabase.from('workout_sets').delete().eq('session_id', session_id).eq('user_id', user.id).eq('completed', false)

    const ended = new Date()
    const duration = Math.max(0, Math.round((ended.getTime() - new Date(session.started_at).getTime()) / 1000))
    const volume = setVolume(completed.map((s) => ({ ...s, weight_kg: Number(s.weight_kg) })))
    const { error } = await supabase.from('workout_sessions').update({
      status: 'completed', ended_at: ended.toISOString(), duration_seconds: Math.min(duration, 6 * 3600),
      total_volume_kg: Math.round(volume * 10) / 10, perceived_difficulty, notes: notes || null,
    }).eq('id', session_id).eq('user_id', user.id)
    if (error) throw new Error(error.message)

    const newRecords = await recomputeRecords(supabase, user.id, [...new Set(completed.map((s) => s.exercise_id))], session_id)

    // Tick the "Complete workout" habit for that day if the user has it.
    const { data: habit } = await supabase.from('habits').select('id').eq('user_id', user.id).eq('name', 'Complete workout').eq('archived', false).maybeSingle()
    if (habit) await supabase.from('habit_logs').upsert({ user_id: user.id, habit_id: habit.id, log_date: session.session_date, completed: true }, { onConflict: 'habit_id,log_date' })

    revalidatePath('/', 'layout')
    return { ok: true, data: { id: session_id, newRecords: newRecords.length }, message: 'Workout saved' }
  } catch (e) { return fail(e) }
}

export async function discardWorkout(sessionId: unknown): Promise<ActionResult> {
  const p = uuid.safeParse(sessionId)
  if (!p.success) return { ok: false, error: 'Invalid workout' }
  try {
    const { user, supabase } = await requireUser()
    const { error } = await supabase.from('workout_sessions').delete().eq('id', p.data).eq('user_id', user.id).eq('status', 'in_progress')
    if (error) throw new Error(error.message)
  } catch (e) { return fail(e) }
  revalidatePath('/', 'layout')
  return { ok: true, message: 'Workout discarded' }
}

export async function deleteWorkoutSession(sessionId: unknown): Promise<ActionResult> {
  const p = uuid.safeParse(sessionId)
  if (!p.success) return { ok: false, error: 'Invalid workout' }
  try {
    const { user, supabase } = await requireUser()
    const { data: sets } = await supabase.from('workout_sets').select('exercise_id').eq('session_id', p.data).eq('user_id', user.id)
    const { error } = await supabase.from('workout_sessions').delete().eq('id', p.data).eq('user_id', user.id)
    if (error) throw new Error(error.message)
    await recomputeRecords(supabase, user.id, [...new Set((sets ?? []).map((s: { exercise_id: string }) => s.exercise_id))])
  } catch (e) { return fail(e) }
  revalidatePath('/', 'layout')
  return { ok: true, message: 'Workout deleted' }
}

/** Previous-session sets for exercises added or swapped in mid-workout. */
export async function getPreviousSets(exerciseIds: unknown, excludeSessionId?: unknown) {
  const ids = z.array(uuid).max(30).safeParse(exerciseIds)
  if (!ids.success) return {}
  const { user, supabase } = await requireUser()
  const map = await getLastSetsByExercise(supabase, user.id, ids.data, uuid.safeParse(excludeSessionId).success ? (excludeSessionId as string) : undefined)
  return Object.fromEntries([...map.entries()].map(([k, v]) => [k, { date: v.date, difficulty: v.difficulty, sets: v.sets.map((s) => ({ weight_kg: Number(s.weight_kg), reps: s.reps, rir: s.rir, completed: s.completed, set_number: s.set_number })) }]))
}

// ── Custom exercises ─────────────────────────────────

export async function createCustomExercise(input: unknown): Promise<ActionResult<Exercise>> {
  const parsed = customExerciseSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) }
  const v = parsed.data
  try {
    const { user, supabase } = await requireUser()
    const slug = `${v.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}-${Math.random().toString(36).slice(2, 6)}`
    const { data, error } = await supabase.from('exercises').insert({
      user_id: user.id, slug, name: v.name, primary_muscle: v.primary_muscle, equipment: v.equipment, categories: v.categories,
      instructions: v.instructions ? v.instructions.split('\n').map((s) => s.trim()).filter(Boolean) : [],
      media_url: v.media_url || null, rest_seconds: v.rest_seconds,
    }).select('*').single()
    if (error) throw new Error(error.message)
    revalidatePath('/exercises')
    return { ok: true, data: data as Exercise, message: 'Custom exercise created' }
  } catch (e) { return fail(e) }
}

export async function deleteCustomExercise(id: unknown): Promise<ActionResult> {
  const p = uuid.safeParse(id)
  if (!p.success) return { ok: false, error: 'Invalid exercise' }
  try {
    const { user, supabase } = await requireUser()
    const { count } = await supabase.from('workout_sets').select('id', { count: 'exact', head: true }).eq('user_id', user.id).eq('exercise_id', p.data)
    if (count) throw new Error('This exercise has logged sets. It stays so your history is kept.')
    const { error } = await supabase.from('exercises').delete().eq('id', p.data).eq('user_id', user.id)
    if (error) throw new Error(error.message)
  } catch (e) { return fail(e) }
  revalidatePath('/exercises')
  return { ok: true, message: 'Exercise deleted' }
}

// ── Plan editing ─────────────────────────────────────

const daySchema = z.object({
  title: z.string().trim().min(1, 'Give the day a name').max(60),
  focus: z.string().trim().max(120).optional().or(z.literal('')),
  is_rest_day: z.boolean(),
  notes: z.string().max(500).optional().or(z.literal('')),
})

export async function updatePlanDay(dayId: unknown, input: unknown): Promise<ActionResult> {
  const id = uuid.safeParse(dayId)
  const parsed = daySchema.safeParse(input)
  if (!id.success) return { ok: false, error: 'Invalid day' }
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) }
  try {
    const { user, supabase } = await requireUser()
    const { error } = await supabase.from('workout_days').update({ ...parsed.data, focus: parsed.data.focus || null, notes: parsed.data.notes || null })
      .eq('id', id.data).eq('user_id', user.id)
    if (error) throw new Error(error.message)
    // Keep the "Complete workout" habit aligned with training days.
    const { data: days } = await supabase.from('workout_days').select('day_of_week, is_rest_day, template:workout_templates!inner(is_active)')
      .eq('user_id', user.id).eq('template.is_active', true)
    const training = (days ?? []).filter((d: { is_rest_day: boolean }) => !d.is_rest_day).map((d: { day_of_week: number }) => d.day_of_week)
    if (training.length) await supabase.from('habits').update({ days: training }).eq('user_id', user.id).eq('name', 'Complete workout').eq('is_default', true)
  } catch (e) { return fail(e) }
  revalidatePath('/', 'layout')
  return { ok: true, message: 'Day updated' }
}

export async function updatePlanExercise(id: unknown, input: unknown): Promise<ActionResult> {
  const i = uuid.safeParse(id)
  const parsed = planExerciseSchema.safeParse(input)
  if (!i.success) return { ok: false, error: 'Invalid exercise' }
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) }
  try {
    const { user, supabase } = await requireUser()
    const { error } = await supabase.from('workout_exercises').update({ ...parsed.data, notes: parsed.data.notes || null }).eq('id', i.data).eq('user_id', user.id)
    if (error) throw new Error(error.message)
  } catch (e) { return fail(e) }
  refresh()
  return { ok: true, message: 'Exercise updated' }
}

export async function addPlanExercise(dayId: unknown, exerciseId: unknown): Promise<ActionResult> {
  const p = z.tuple([uuid, uuid]).safeParse([dayId, exerciseId])
  if (!p.success) return { ok: false, error: 'Invalid exercise' }
  try {
    const { user, supabase } = await requireUser()
    const [{ data: ex }, { data: last }] = await Promise.all([
      supabase.from('exercises').select('rest_seconds, is_timed').eq('id', p.data[1]).single(),
      supabase.from('workout_exercises').select('position').eq('workout_day_id', p.data[0]).order('position', { ascending: false }).limit(1).maybeSingle(),
    ])
    if (!ex) throw new Error('Exercise not found')
    const { error } = await supabase.from('workout_exercises').insert({
      user_id: user.id, workout_day_id: p.data[0], exercise_id: p.data[1], position: (last?.position ?? -1) + 1,
      target_sets: 3, rep_min: ex.is_timed ? 30 : 8, rep_max: ex.is_timed ? 60 : 12, rest_seconds: ex.rest_seconds,
    })
    if (error) throw new Error(error.message)
    // A day with exercises is a training day.
    await supabase.from('workout_days').update({ is_rest_day: false }).eq('id', p.data[0]).eq('user_id', user.id)
  } catch (e) { return fail(e) }
  revalidatePath('/', 'layout')
  return { ok: true, message: 'Exercise added' }
}

export async function replacePlanExercise(id: unknown, exerciseId: unknown): Promise<ActionResult> {
  const p = z.tuple([uuid, uuid]).safeParse([id, exerciseId])
  if (!p.success) return { ok: false, error: 'Invalid exercise' }
  try {
    const { user, supabase } = await requireUser()
    const { error } = await supabase.from('workout_exercises').update({ exercise_id: p.data[1], notes: null }).eq('id', p.data[0]).eq('user_id', user.id)
    if (error) throw new Error(error.message)
  } catch (e) { return fail(e) }
  refresh()
  return { ok: true, message: 'Exercise replaced' }
}

export async function removePlanExercise(id: unknown): Promise<ActionResult> {
  const p = uuid.safeParse(id)
  if (!p.success) return { ok: false, error: 'Invalid exercise' }
  try {
    const { user, supabase } = await requireUser()
    const { error } = await supabase.from('workout_exercises').delete().eq('id', p.data).eq('user_id', user.id)
    if (error) throw new Error(error.message)
  } catch (e) { return fail(e) }
  refresh()
  return { ok: true, message: 'Exercise removed' }
}

export async function movePlanExercise(id: unknown, direction: 'up' | 'down'): Promise<ActionResult> {
  const p = uuid.safeParse(id)
  if (!p.success || (direction !== 'up' && direction !== 'down')) return { ok: false, error: 'Invalid move' }
  try {
    const { user, supabase } = await requireUser()
    const { data: row } = await supabase.from('workout_exercises').select('id, workout_day_id').eq('id', p.data).eq('user_id', user.id).single()
    if (!row) throw new Error('Not found')
    const { data: list } = await supabase.from('workout_exercises').select('id, position').eq('workout_day_id', row.workout_day_id).order('position')
    const ids = (list ?? []).map((r: { id: string }) => r.id)
    const idx = ids.indexOf(p.data)
    const swap = direction === 'up' ? idx - 1 : idx + 1
    if (idx < 0 || swap < 0 || swap >= ids.length) return { ok: true }
    ;[ids[idx], ids[swap]] = [ids[swap], ids[idx]]
    for (let i = 0; i < ids.length; i++) {
      const { error } = await supabase.from('workout_exercises').update({ position: i }).eq('id', ids[i]).eq('user_id', user.id)
      if (error) throw new Error(error.message)
    }
  } catch (e) { return fail(e) }
  refresh()
  return { ok: true, message: 'Order updated' }
}
