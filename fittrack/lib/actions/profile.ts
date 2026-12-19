'use server'
import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { requireUser } from '@/lib/supabase/server'
import { calculateTargets } from '@/lib/fitness/calculations'
import { createPlanForUser, ensureDefaultHabits } from '@/lib/server/plan-builder'
import { onboardingSchema, preferencesSchema, profileSchema, targetsSchema } from '@/lib/validation'
import { normalizeProfile } from '@/lib/data/context'
import type { ActionResult, Profile } from '@/lib/types'

const fail = (e: unknown): { ok: false; error: string } => ({ ok: false, error: e instanceof Error ? e.message : 'Something went wrong' })

export async function completeOnboarding(input: unknown): Promise<ActionResult> {
  const parsed = onboardingSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Check the form' }
  const v = parsed.data
  try {
    const { user, supabase } = await requireUser()
    const t = calculateTargets({
      weightKg: v.weight_kg, heightCm: v.height_cm, age: v.age, gender: v.gender,
      activity: v.activity_level, goal: v.goal, proteinPerKg: v.protein_per_kg,
    })
    const water = Math.min(4500, Math.max(2000, Math.round((v.weight_kg * 35) / 250) * 250))

    const { data: profile, error: pErr } = await supabase
      .from('profiles')
      .update({
        full_name: v.full_name || null, age: v.age, height_cm: v.height_cm, weight_kg: v.weight_kg, gender: v.gender,
        activity_level: v.activity_level, experience_level: v.experience_level, diet_preference: v.diet_preference,
        equipment: v.equipment, injuries: v.injuries, unit_system: v.unit_system, water_target_ml: water,
      })
      .eq('id', user.id)
      .select('*')
      .single()
    if (pErr) throw new Error(pErr.message)

    await supabase.from('user_goals').update({ is_active: false }).eq('user_id', user.id).eq('is_active', true)
    const { error: gErr } = await supabase.from('user_goals').insert({
      user_id: user.id, goal: v.goal, protein_per_kg: v.protein_per_kg, calorie_target: t.calories,
      protein_g: t.protein_g, carbs_g: t.carbs_g, fat_g: t.fat_g, fibre_g: t.fibre_g, is_active: true,
    })
    if (gErr) throw new Error(gErr.message)

    const { data: existingPlan } = await supabase.from('workout_templates').select('id').eq('user_id', user.id).eq('is_active', true).maybeSingle()
    if (!existingPlan) await createPlanForUser(supabase, user.id, normalizeProfile(profile as Profile), v.training_days)
    await ensureDefaultHabits(supabase, user.id, v.training_days)

    // First body-weight entry so the progress chart has a starting point.
    const { count } = await supabase.from('body_measurements').select('id', { count: 'exact', head: true }).eq('user_id', user.id)
    if (!count) await supabase.from('body_measurements').insert({ user_id: user.id, weight_kg: v.weight_kg, notes: 'Starting weight' })

    const { error: oErr } = await supabase.from('profiles').update({ onboarded: true }).eq('id', user.id)
    if (oErr) throw new Error(oErr.message)
  } catch (e) {
    return fail(e)
  }
  revalidatePath('/', 'layout')
  return { ok: true }
}

export async function updateProfile(input: unknown): Promise<ActionResult> {
  const parsed = profileSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Check the form' }
  try {
    const { user, supabase } = await requireUser()
    const { error } = await supabase.from('profiles').update({ ...parsed.data, full_name: parsed.data.full_name || null }).eq('id', user.id)
    if (error) throw new Error(error.message)
    await recalcActiveGoal(user.id)
  } catch (e) {
    return fail(e)
  }
  revalidatePath('/', 'layout')
  return { ok: true, message: 'Profile saved. Calculated targets were refreshed (custom targets are kept).' }
}

/** Recalculate the active goal's numbers from the profile unless the user set custom targets. */
async function recalcActiveGoal(userId: string) {
  const { supabase } = await requireUser()
  const [{ data: p }, { data: g }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).single(),
    supabase.from('user_goals').select('*').eq('user_id', userId).eq('is_active', true).maybeSingle(),
  ])
  if (!p || !g || g.is_custom || !p.age || !p.height_cm || !p.weight_kg) return
  const t = calculateTargets({
    weightKg: Number(p.weight_kg), heightCm: Number(p.height_cm), age: p.age, gender: p.gender,
    activity: p.activity_level, goal: g.goal, proteinPerKg: Number(g.protein_per_kg),
  })
  await supabase.from('user_goals').update({
    calorie_target: t.calories, protein_g: t.protein_g, carbs_g: t.carbs_g, fat_g: t.fat_g, fibre_g: t.fibre_g,
  }).eq('id', g.id)
}

export async function updatePreferences(input: unknown): Promise<ActionResult> {
  const parsed = preferencesSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Check the form' }
  try {
    const { user, supabase } = await requireUser()
    const { error } = await supabase.from('profiles').update(parsed.data).eq('id', user.id)
    if (error) throw new Error(error.message)
    ;(await cookies()).set('theme', parsed.data.theme, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })
  } catch (e) {
    return fail(e)
  }
  revalidatePath('/', 'layout')
  return { ok: true, message: 'Preferences saved.' }
}

export async function updateTargets(input: unknown): Promise<ActionResult> {
  const parsed = targetsSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Check the form' }
  const v = parsed.data
  try {
    const { user, supabase } = await requireUser()
    const { data: p } = await supabase.from('profiles').select('*').eq('id', user.id).single()
    if (!p?.age || !p.height_cm || !p.weight_kg) throw new Error('Complete your profile first.')
    const calc = calculateTargets({
      weightKg: Number(p.weight_kg), heightCm: Number(p.height_cm), age: p.age, gender: p.gender,
      activity: p.activity_level, goal: v.goal, proteinPerKg: v.protein_per_kg,
    })
    const row = v.custom
      ? {
          calorie_target: v.calorie_target ?? calc.calories,
          protein_g: v.protein_g ?? calc.protein_g,
          carbs_g: v.carbs_g ?? calc.carbs_g,
          fat_g: v.fat_g ?? calc.fat_g,
          fibre_g: calc.fibre_g,
        }
      : { calorie_target: calc.calories, protein_g: calc.protein_g, carbs_g: calc.carbs_g, fat_g: calc.fat_g, fibre_g: calc.fibre_g }
    if (v.custom && row.calorie_target < Math.max(calc.bmr, 1300)) {
      throw new Error(`For safety, the calorie target can't be set below your estimated resting needs (~${calc.bmr} kcal). Talk to a professional for supervised plans.`)
    }
    await supabase.from('user_goals').update({ is_active: false }).eq('user_id', user.id).eq('is_active', true)
    const { error } = await supabase.from('user_goals').insert({
      user_id: user.id, goal: v.goal, protein_per_kg: v.protein_per_kg, is_custom: v.custom, is_active: true, ...row,
    })
    if (error) throw new Error(error.message)
  } catch (e) {
    return fail(e)
  }
  revalidatePath('/', 'layout')
  return { ok: true, message: 'Targets updated.' }
}

/** Builds a fresh plan from the template (keeps history; the old plan is deactivated). */
export async function rebuildPlan(trainingDays: number[]): Promise<ActionResult> {
  if (!Array.isArray(trainingDays) || !trainingDays.length || trainingDays.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) {
    return { ok: false, error: 'Pick at least one training day.' }
  }
  try {
    const { user, supabase } = await requireUser()
    const { data: p } = await supabase.from('profiles').select('*').eq('id', user.id).single()
    if (!p) throw new Error('Profile not found')
    await createPlanForUser(supabase, user.id, normalizeProfile(p as Profile), trainingDays)
  } catch (e) {
    return fail(e)
  }
  revalidatePath('/', 'layout')
  return { ok: true, message: 'A new plan was generated from the template.' }
}

/** Quick edit of the daily water goal from the Water page. */
export async function updateWaterTarget(ml: unknown): Promise<ActionResult> {
  const parsed = preferencesSchema.shape.water_target_ml.safeParse(ml)
  if (!parsed.success) return { ok: false, error: 'Water goal must be between 500 and 8000 ml' }
  try {
    const { user, supabase } = await requireUser()
    const { error } = await supabase.from('profiles').update({ water_target_ml: parsed.data }).eq('id', user.id)
    if (error) throw new Error(error.message)
  } catch (e) {
    return fail(e)
  }
  revalidatePath('/', 'layout')
  return { ok: true, message: 'Water goal updated' }
}
