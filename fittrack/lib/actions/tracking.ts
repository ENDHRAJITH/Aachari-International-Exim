'use server'
import { refresh } from 'next/cache'
import { z } from 'zod'
import { requireUser } from '@/lib/supabase/server'
import { habitSchema, isoDay, measurementSchema, sleepSchema, uuid, waterSchema } from '@/lib/validation'
import type { ActionResult } from '@/lib/types'

const fail = (e: unknown): { ok: false; error: string } => ({ ok: false, error: e instanceof Error ? e.message : 'Something went wrong' })
const firstIssue = (e: z.ZodError) => e.issues[0]?.message ?? 'Invalid input'

// ── Water ──────────────────────────────────────────────
export async function addWater(input: unknown): Promise<ActionResult> {
  const parsed = waterSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) }
  try {
    const { user, supabase } = await requireUser()
    const { error } = await supabase.from('water_logs').insert({ user_id: user.id, ...parsed.data })
    if (error) throw new Error(error.message)
  } catch (e) { return fail(e) }
  refresh()
  return { ok: true, message: `Added ${parsed.data.amount_ml} ml` }
}

export async function deleteWater(id: unknown): Promise<ActionResult> {
  const parsed = uuid.safeParse(id)
  if (!parsed.success) return { ok: false, error: 'Invalid entry' }
  try {
    const { user, supabase } = await requireUser()
    const { error } = await supabase.from('water_logs').delete().eq('id', parsed.data).eq('user_id', user.id)
    if (error) throw new Error(error.message)
  } catch (e) { return fail(e) }
  refresh()
  return { ok: true, message: 'Entry removed' }
}

// ── Sleep ──────────────────────────────────────────────
export async function saveSleep(input: unknown, id?: string): Promise<ActionResult> {
  const parsed = sleepSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) }
  const v = parsed.data
  try {
    const { user, supabase } = await requireUser()
    const row = { user_id: user.id, sleep_date: v.sleep_date, bedtime: v.bedtime, wake_time: v.wake_time, quality: v.quality ?? null, notes: v.notes || null }
    const { error } = id
      ? await supabase.from('sleep_logs').update(row).eq('id', uuid.parse(id)).eq('user_id', user.id)
      : await supabase.from('sleep_logs').upsert(row, { onConflict: 'user_id,sleep_date' })
    if (error) throw new Error(error.message)
  } catch (e) { return fail(e) }
  refresh()
  return { ok: true, message: 'Sleep saved' }
}

export async function deleteSleep(id: unknown): Promise<ActionResult> {
  const parsed = uuid.safeParse(id)
  if (!parsed.success) return { ok: false, error: 'Invalid entry' }
  try {
    const { user, supabase } = await requireUser()
    const { error } = await supabase.from('sleep_logs').delete().eq('id', parsed.data).eq('user_id', user.id)
    if (error) throw new Error(error.message)
  } catch (e) { return fail(e) }
  refresh()
  return { ok: true, message: 'Sleep entry deleted' }
}

// ── Body measurements ─────────────────────────────────
export async function addMeasurement(input: unknown): Promise<ActionResult> {
  const parsed = measurementSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) }
  const v = parsed.data
  try {
    const { user, supabase } = await requireUser()
    const { error } = await supabase.from('body_measurements').insert({
      user_id: user.id, measured_on: v.measured_on, weight_kg: v.weight_kg ?? null, waist_cm: v.waist_cm ?? null,
      chest_cm: v.chest_cm ?? null, arms_cm: v.arms_cm ?? null, thigh_cm: v.thigh_cm ?? null, hip_cm: v.hip_cm ?? null,
      body_fat_pct: v.body_fat_pct ?? null, notes: v.notes || null,
    })
    if (error) throw new Error(error.message)
    // Keep the profile's current weight in sync with the newest weigh-in.
    if (v.weight_kg !== undefined) {
      const { data: latest } = await supabase.from('body_measurements').select('measured_on').eq('user_id', user.id)
        .not('weight_kg', 'is', null).order('measured_on', { ascending: false }).limit(1).single()
      if (latest && latest.measured_on <= v.measured_on) {
        await supabase.from('profiles').update({ weight_kg: v.weight_kg }).eq('id', user.id)
      }
    }
  } catch (e) { return fail(e) }
  refresh()
  return { ok: true, message: 'Measurement saved' }
}

export async function deleteMeasurement(id: unknown): Promise<ActionResult> {
  const parsed = uuid.safeParse(id)
  if (!parsed.success) return { ok: false, error: 'Invalid entry' }
  try {
    const { user, supabase } = await requireUser()
    const { error } = await supabase.from('body_measurements').delete().eq('id', parsed.data).eq('user_id', user.id)
    if (error) throw new Error(error.message)
  } catch (e) { return fail(e) }
  refresh()
  return { ok: true, message: 'Measurement deleted' }
}

// ── Progress photos (file is uploaded by the browser straight to Storage; RLS limits it to the user's folder) ──
const photoSchema = z.object({
  storage_path: z.string().min(3).max(300),
  taken_on: isoDay,
  pose: z.enum(['front', 'side', 'back', 'other']),
  notes: z.string().max(300).optional().or(z.literal('')),
})

export async function recordPhoto(input: unknown): Promise<ActionResult> {
  const parsed = photoSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) }
  try {
    const { user, supabase } = await requireUser()
    if (!parsed.data.storage_path.startsWith(`${user.id}/`)) throw new Error('Invalid file location')
    const { error } = await supabase.from('progress_photos').insert({ user_id: user.id, ...parsed.data, notes: parsed.data.notes || null })
    if (error) {
      await supabase.storage.from('progress-photos').remove([parsed.data.storage_path])
      throw new Error(error.message)
    }
  } catch (e) { return fail(e) }
  refresh()
  return { ok: true, message: 'Photo saved' }
}

export async function deletePhoto(id: unknown): Promise<ActionResult> {
  const parsed = uuid.safeParse(id)
  if (!parsed.success) return { ok: false, error: 'Invalid photo' }
  try {
    const { user, supabase } = await requireUser()
    const { data: photo } = await supabase.from('progress_photos').select('storage_path').eq('id', parsed.data).eq('user_id', user.id).single()
    if (!photo) throw new Error('Photo not found')
    const { error: sErr } = await supabase.storage.from('progress-photos').remove([photo.storage_path])
    if (sErr) throw new Error(sErr.message)
    const { error } = await supabase.from('progress_photos').delete().eq('id', parsed.data).eq('user_id', user.id)
    if (error) throw new Error(error.message)
  } catch (e) { return fail(e) }
  refresh()
  return { ok: true, message: 'Photo deleted' }
}

// ── Habits ────────────────────────────────────────────
export async function toggleHabit(habitId: unknown, date: unknown, completed: boolean): Promise<ActionResult> {
  const h = uuid.safeParse(habitId)
  const d = isoDay.safeParse(date)
  if (!h.success || !d.success) return { ok: false, error: 'Invalid habit' }
  try {
    const { user, supabase } = await requireUser()
    const { error } = completed
      ? await supabase.from('habit_logs').upsert({ user_id: user.id, habit_id: h.data, log_date: d.data, completed: true }, { onConflict: 'habit_id,log_date' })
      : await supabase.from('habit_logs').delete().eq('habit_id', h.data).eq('log_date', d.data).eq('user_id', user.id)
    if (error) throw new Error(error.message)
  } catch (e) { return fail(e) }
  refresh()
  return { ok: true }
}

export async function createHabit(input: unknown): Promise<ActionResult> {
  const parsed = habitSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) }
  try {
    const { user, supabase } = await requireUser()
    const { data: last } = await supabase.from('habits').select('position').eq('user_id', user.id).order('position', { ascending: false }).limit(1).maybeSingle()
    const { error } = await supabase.from('habits').insert({ user_id: user.id, name: parsed.data.name, days: parsed.data.days, position: (last?.position ?? 0) + 1 })
    if (error) throw new Error(error.message)
  } catch (e) { return fail(e) }
  refresh()
  return { ok: true, message: 'Habit added' }
}

export async function updateHabit(id: unknown, input: unknown): Promise<ActionResult> {
  const i = uuid.safeParse(id)
  const parsed = habitSchema.safeParse(input)
  if (!i.success) return { ok: false, error: 'Invalid habit' }
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) }
  try {
    const { user, supabase } = await requireUser()
    const { error } = await supabase.from('habits').update(parsed.data).eq('id', i.data).eq('user_id', user.id)
    if (error) throw new Error(error.message)
  } catch (e) { return fail(e) }
  refresh()
  return { ok: true, message: 'Habit updated' }
}

export async function archiveHabit(id: unknown, archived: boolean): Promise<ActionResult> {
  const i = uuid.safeParse(id)
  if (!i.success) return { ok: false, error: 'Invalid habit' }
  try {
    const { user, supabase } = await requireUser()
    const { error } = await supabase.from('habits').update({ archived }).eq('id', i.data).eq('user_id', user.id)
    if (error) throw new Error(error.message)
  } catch (e) { return fail(e) }
  refresh()
  return { ok: true, message: archived ? 'Habit archived' : 'Habit restored' }
}

export async function deleteHabit(id: unknown): Promise<ActionResult> {
  const i = uuid.safeParse(id)
  if (!i.success) return { ok: false, error: 'Invalid habit' }
  try {
    const { user, supabase } = await requireUser()
    const { error } = await supabase.from('habits').delete().eq('id', i.data).eq('user_id', user.id)
    if (error) throw new Error(error.message)
  } catch (e) { return fail(e) }
  refresh()
  return { ok: true, message: 'Habit deleted' }
}
