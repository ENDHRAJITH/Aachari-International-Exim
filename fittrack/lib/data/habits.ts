import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { dayOfWeek } from '@/lib/dates'
import type { Habit, HabitLog } from '@/lib/types'

export async function getHabitsForRange(supabase: SupabaseClient, userId: string, from: string, to: string) {
  const [{ data: habits }, { data: logs }] = await Promise.all([
    supabase.from('habits').select('*').eq('user_id', userId).order('position'),
    supabase.from('habit_logs').select('*').eq('user_id', userId).gte('log_date', from).lte('log_date', to),
  ])
  return { habits: (habits ?? []) as Habit[], logs: (logs ?? []) as HabitLog[] }
}

export function habitsDueOn(habits: Habit[], isoDay: string) {
  const dow = dayOfWeek(isoDay)
  return habits.filter((h) => !h.archived && h.days.includes(dow))
}

export function completionFor(habits: Habit[], logs: HabitLog[], isoDay: string) {
  const due = habitsDueOn(habits, isoDay)
  const done = new Set(logs.filter((l) => l.log_date === isoDay && l.completed).map((l) => l.habit_id))
  const completed = due.filter((h) => done.has(h.id)).length
  return { due, done, completed, total: due.length, pct: due.length ? Math.round((completed / due.length) * 100) : 0 }
}
