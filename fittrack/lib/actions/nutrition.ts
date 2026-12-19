'use server'
import { refresh } from 'next/cache'
import { z } from 'zod'
import { requireUser } from '@/lib/supabase/server'
import { foodItemSchema, foodLogSchema, isoDay, uuid } from '@/lib/validation'
import { MEAL_TYPES, type ActionResult, type FoodItem } from '@/lib/types'

const fail = (e: unknown): { ok: false; error: string } => ({ ok: false, error: e instanceof Error ? e.message : 'Something went wrong' })
const firstIssue = (e: z.ZodError) => e.issues[0]?.message ?? 'Invalid input'
const r1 = (n: number) => Math.round(n * 10) / 10

function scaled(item: FoodItem, quantity: number) {
  return {
    calories: r1(Number(item.calories) * quantity),
    protein_g: r1(Number(item.protein_g) * quantity),
    carbs_g: r1(Number(item.carbs_g) * quantity),
    fat_g: r1(Number(item.fat_g) * quantity),
    fibre_g: r1(Number(item.fibre_g) * quantity),
  }
}

export async function logFood(input: unknown): Promise<ActionResult> {
  const parsed = foodLogSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) }
  const v = parsed.data
  try {
    const { user, supabase } = await requireUser()
    const { data: item } = await supabase.from('food_items').select('*').eq('id', v.food_item_id).maybeSingle()
    if (!item) throw new Error('Food not found')
    const { error } = await supabase.from('food_logs').insert({
      user_id: user.id, food_item_id: item.id, log_date: v.log_date, meal_type: v.meal_type, logged_time: v.logged_time || null,
      food_name: item.name, serving_description: item.serving_description, quantity: v.quantity, ...scaled(item as FoodItem, v.quantity),
    })
    if (error) throw new Error(error.message)
  } catch (e) { return fail(e) }
  refresh()
  return { ok: true, message: 'Food logged' }
}

const updateLogSchema = z.object({
  quantity: z.coerce.number().positive().max(50),
  meal_type: z.enum(MEAL_TYPES.map((m) => m.value) as [string, ...string[]]),
  logged_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).optional().or(z.literal('')),
})

export async function updateFoodLog(id: unknown, input: unknown): Promise<ActionResult> {
  const i = uuid.safeParse(id)
  const parsed = updateLogSchema.safeParse(input)
  if (!i.success) return { ok: false, error: 'Invalid entry' }
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) }
  try {
    const { user, supabase } = await requireUser()
    const { data: log } = await supabase.from('food_logs').select('*').eq('id', i.data).eq('user_id', user.id).single()
    if (!log) throw new Error('Entry not found')
    // Rescale from the logged snapshot so edits work even if the food item was changed or deleted.
    const per = Number(log.quantity)
    const f = parsed.data.quantity / per
    const { error } = await supabase.from('food_logs').update({
      quantity: parsed.data.quantity, meal_type: parsed.data.meal_type, logged_time: parsed.data.logged_time || null,
      calories: r1(Number(log.calories) * f), protein_g: r1(Number(log.protein_g) * f), carbs_g: r1(Number(log.carbs_g) * f),
      fat_g: r1(Number(log.fat_g) * f), fibre_g: r1(Number(log.fibre_g) * f),
    }).eq('id', i.data).eq('user_id', user.id)
    if (error) throw new Error(error.message)
  } catch (e) { return fail(e) }
  refresh()
  return { ok: true, message: 'Entry updated' }
}

export async function deleteFoodLog(id: unknown): Promise<ActionResult> {
  const i = uuid.safeParse(id)
  if (!i.success) return { ok: false, error: 'Invalid entry' }
  try {
    const { user, supabase } = await requireUser()
    const { error } = await supabase.from('food_logs').delete().eq('id', i.data).eq('user_id', user.id)
    if (error) throw new Error(error.message)
  } catch (e) { return fail(e) }
  refresh()
  return { ok: true, message: 'Entry removed' }
}

export async function copyMeals(fromDate: unknown, toDate: unknown): Promise<ActionResult> {
  const p = z.tuple([isoDay, isoDay]).safeParse([fromDate, toDate])
  if (!p.success) return { ok: false, error: 'Invalid dates' }
  try {
    const { user, supabase } = await requireUser()
    const { data: logs } = await supabase.from('food_logs').select('*').eq('user_id', user.id).eq('log_date', p.data[0])
    if (!logs?.length) throw new Error('Nothing was logged on that day.')
    const rows = logs.map((l) => ({
      user_id: user.id, food_item_id: l.food_item_id, log_date: p.data[1], meal_type: l.meal_type, quantity: l.quantity, logged_time: l.logged_time,
      food_name: l.food_name, serving_description: l.serving_description, calories: l.calories, protein_g: l.protein_g, carbs_g: l.carbs_g,
      fat_g: l.fat_g, fibre_g: l.fibre_g,
    }))
    const { error } = await supabase.from('food_logs').insert(rows)
    if (error) throw new Error(error.message)
    return { ok: true, message: `Copied ${rows.length} item${rows.length === 1 ? '' : 's'}` }
  } catch (e) { return fail(e) } finally { refresh() }
}

// ── Food database ────────────────────────────────────

export async function createFood(input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = foodItemSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) }
  try {
    const { user, supabase } = await requireUser()
    const { data, error } = await supabase.from('food_items').insert({ ...parsed.data, serving_grams: parsed.data.serving_grams ?? null, user_id: user.id }).select('id').single()
    if (error) throw new Error(error.message)
    refresh()
    return { ok: true, data: { id: data.id }, message: 'Food added to your database' }
  } catch (e) { return fail(e) }
}

export async function updateFood(id: unknown, input: unknown): Promise<ActionResult> {
  const i = uuid.safeParse(id)
  const parsed = foodItemSchema.safeParse(input)
  if (!i.success) return { ok: false, error: 'Invalid food' }
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) }
  try {
    const { user, supabase } = await requireUser()
    const { data: existing } = await supabase.from('food_items').select('user_id').eq('id', i.data).single()
    if (!existing) throw new Error('Food not found')
    if (existing.user_id === null) {
      // Shared reference foods are read-only: save the user's corrected values as their own copy.
      const { error } = await supabase.from('food_items').insert({ ...parsed.data, serving_grams: parsed.data.serving_grams ?? null, user_id: user.id })
      if (error) throw new Error(error.message)
      refresh()
      return { ok: true, message: 'Saved as your own editable copy' }
    }
    const { error } = await supabase.from('food_items').update({ ...parsed.data, serving_grams: parsed.data.serving_grams ?? null }).eq('id', i.data).eq('user_id', user.id)
    if (error) throw new Error(error.message)
  } catch (e) { return fail(e) }
  refresh()
  return { ok: true, message: 'Food updated. Past log entries keep the values they were logged with.' }
}

export async function deleteFood(id: unknown): Promise<ActionResult> {
  const i = uuid.safeParse(id)
  if (!i.success) return { ok: false, error: 'Invalid food' }
  try {
    const { user, supabase } = await requireUser()
    const { error, count } = await supabase.from('food_items').delete({ count: 'exact' }).eq('id', i.data).eq('user_id', user.id)
    if (error) throw new Error(error.message)
    if (!count) throw new Error('Only your own foods can be deleted.')
  } catch (e) { return fail(e) }
  refresh()
  return { ok: true, message: 'Food deleted. Past log entries are kept.' }
}
