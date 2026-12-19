import 'server-only'
import { cache } from 'react'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { requireUser } from '@/lib/supabase/server'
import { DEFAULT_TZ, isoDateInTz, isValidTimeZone } from '@/lib/dates'
import type { Profile, UserGoal } from '@/lib/types'

export const getTimeZone = cache(async () => {
  const tz = (await cookies()).get('tz')?.value
  return isValidTimeZone(tz) ? tz : DEFAULT_TZ
})

/**
 * Everything most pages need: the verified user, an RLS-bound client, the profile, the active goal,
 * the user's time zone and today's local date. Sends users who haven't finished onboarding there.
 */
export const getAppContext = cache(async (allowNotOnboarded: boolean = false) => {
  const { user, supabase } = await requireUser()
  const tz = await getTimeZone()
  const [{ data: profile, error }, { data: goal }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase.from('user_goals').select('*').eq('user_id', user.id).eq('is_active', true).maybeSingle(),
  ])
  if (error) throw new Error(`Could not load your profile: ${error.message}`)
  if (!profile?.onboarded && !allowNotOnboarded) redirect('/onboarding')

  return {
    user,
    supabase,
    profile: profile ? normalizeProfile(profile as Profile) : null,
    goal: goal ? normalizeGoal(goal as UserGoal) : null,
    tz,
    today: isoDateInTz(new Date(), tz),
  }
})

export type AppContext = Awaited<ReturnType<typeof getAppContext>>

export function normalizeProfile(p: Profile): Profile {
  return {
    ...p,
    height_cm: p.height_cm === null ? null : Number(p.height_cm),
    weight_kg: p.weight_kg === null ? null : Number(p.weight_kg),
    sleep_target_hours: Number(p.sleep_target_hours),
    injuries: p.injuries ?? [],
  }
}

export function normalizeGoal(g: UserGoal): UserGoal {
  return { ...g, protein_per_kg: Number(g.protein_per_kg) }
}

/** Use in pages that need a fully onboarded profile. */
export async function getOnboardedContext() {
  const ctx = await getAppContext()
  if (!ctx.profile) redirect('/onboarding')
  return ctx as AppContext & { profile: Profile }
}
