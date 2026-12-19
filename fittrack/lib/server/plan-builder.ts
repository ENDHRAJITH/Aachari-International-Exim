import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { adaptExercise, DEFAULT_PLAN, defaultHabits, type PlanDay } from '@/lib/fitness/plan'
import type { Exercise, Profile } from '@/lib/types'

const REST_TEMPLATES: Record<number, Pick<PlanDay, 'title' | 'focus' | 'notes'>> = {
  6: DEFAULT_PLAN.find((d) => d.dayOfWeek === 6)!,
  0: DEFAULT_PLAN.find((d) => d.dayOfWeek === 0)!,
}

/** Map the 5 template sessions onto the user's chosen training days (in week order Mon→Sun). */
export function scheduleTemplate(trainingDays: number[]): PlanDay[] {
  const sessions = DEFAULT_PLAN.filter((d) => !d.isRest)
  const ordered = [...new Set(trainingDays)].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)) // Monday first
  const out: PlanDay[] = []
  ordered.forEach((dow, i) => {
    const s = sessions[i]
    out.push(s
      ? { ...s, dayOfWeek: dow }
      : { dayOfWeek: dow, title: 'Optional session', focus: 'Light technique work, cardio or mobility', isRest: false, exercises: [] })
  })
  for (let dow = 0; dow < 7; dow++) {
    if (ordered.includes(dow)) continue
    const t = REST_TEMPLATES[dow] ?? { title: 'Rest day', focus: 'Recovery', notes: 'Rest, walk, stretch and keep tracking nutrition and sleep.' }
    out.push({ dayOfWeek: dow, title: t.title, focus: t.focus, notes: t.notes, isRest: true, exercises: [] })
  }
  return out.sort((a, b) => a.dayOfWeek - b.dayOfWeek)
}

/** Creates a new active plan (deactivating any previous one) personalised to the profile. */
export async function createPlanForUser(supabase: SupabaseClient, userId: string, profile: Profile, trainingDays: number[]) {
  const { data: lib, error: libErr } = await supabase.from('exercises').select('*').is('user_id', null)
  if (libErr) throw new Error(libErr.message)
  const bySlug = new Map(((lib ?? []) as Exercise[]).map((e) => [e.slug, e]))
  if (bySlug.size === 0) throw new Error('The exercise library is empty. Run the seed migration first.')

  await supabase.from('workout_templates').update({ is_active: false }).eq('user_id', userId).eq('is_active', true)
  const { data: template, error: tErr } = await supabase
    .from('workout_templates').insert({ user_id: userId, name: '5-Day Lean Physique Plan', is_active: true }).select('id').single()
  if (tErr) throw new Error(tErr.message)

  const schedule = scheduleTemplate(trainingDays)
  const { data: days, error: dErr } = await supabase
    .from('workout_days')
    .insert(schedule.map((d) => ({
      user_id: userId, template_id: template.id, day_of_week: d.dayOfWeek, title: d.title, focus: d.focus,
      is_rest_day: d.isRest, notes: d.notes ?? null,
    })))
    .select('id, day_of_week')
  if (dErr) throw new Error(dErr.message)

  const dayId = new Map((days ?? []).map((d: { id: string; day_of_week: number }) => [d.day_of_week, d.id]))
  const rows: Record<string, unknown>[] = []
  for (const d of schedule) {
    const seen = new Set<string>()
    let position = 0
    d.exercises.forEach((item, idx) => {
      const adapted = adaptExercise(item, bySlug, {
        equipment: profile.equipment, injuries: profile.injuries, experience: profile.experience_level, positionInDay: idx,
      })
      if (!adapted || seen.has(adapted.exerciseId)) return
      seen.add(adapted.exerciseId)
      rows.push({
        user_id: userId, workout_day_id: dayId.get(d.dayOfWeek), exercise_id: adapted.exerciseId, position: position++,
        target_sets: adapted.sets, rep_min: adapted.repMin, rep_max: adapted.repMax, rest_seconds: adapted.rest ?? 90,
        per_side: adapted.perSide ?? false, notes: adapted.note,
      })
    })
  }
  if (rows.length) {
    const { error } = await supabase.from('workout_exercises').insert(rows)
    if (error) throw new Error(error.message)
  }
  return template.id as string
}

export async function ensureDefaultHabits(supabase: SupabaseClient, userId: string, trainingDays: number[]) {
  const { count } = await supabase.from('habits').select('id', { count: 'exact', head: true }).eq('user_id', userId)
  if (count && count > 0) return
  const { error } = await supabase.from('habits').insert(
    defaultHabits(trainingDays).map((h, i) => ({ user_id: userId, name: h.name, days: h.days, position: i, is_default: true })),
  )
  if (error) throw new Error(error.message)
}
