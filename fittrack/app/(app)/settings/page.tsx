import type { Metadata } from 'next'
import Link from 'next/link'
import { CalendarDays, LogOut, User } from 'lucide-react'
import { getOnboardedContext } from '@/lib/data/context'
import { getActivePlan } from '@/lib/data/queries'
import { suggestedWaterMl } from '@/lib/fitness/calculations'
import { DAY_SHORT } from '@/lib/dates'
import { signOut } from '@/lib/actions/auth'
import { PageHeader } from '@/components/ui/page-header'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { PreferencesForm } from '@/components/settings/preferences-form'
import { RebuildPlanButton } from '@/components/workout/rebuild-plan'

export const metadata: Metadata = { title: 'Settings' }

export default async function SettingsPage() {
  const { user, supabase, profile } = await getOnboardedContext()
  const plan = await getActivePlan(supabase, user.id)
  const trainingDays = plan.days.filter((d) => !d.is_rest_day).map((d) => d.day_of_week)
  const ordered = [1, 2, 3, 4, 5, 6, 0].filter((d) => trainingDays.includes(d))

  return (
    <div className="space-y-5">
      <PageHeader title="Settings" description={user.email} />
      <Card><CardTitle>Preferences</CardTitle><CardDescription className="mb-4">Data is stored in metric and converted for display.</CardDescription>
        <PreferencesForm profile={profile} suggestedWater={profile.weight_kg ? suggestedWaterMl(profile.weight_kg) : 3000} /></Card>
      <Card>
        <CardTitle className="flex items-center gap-2"><CalendarDays className="size-4" aria-hidden /> Workout days</CardTitle>
        <CardDescription className="mb-4">Currently training {ordered.length ? ordered.map((d) => DAY_SHORT[d]).join(', ') : 'no days'}. Non-training days are rest days and never count as missed.</CardDescription>
        <div className="flex flex-wrap gap-2">
          <RebuildPlanButton current={trainingDays} label="Change days & rebuild plan" />
          <Button asChild variant="ghost"><Link href="/workouts">Edit days individually</Link></Button>
        </div>
      </Card>
      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div><CardTitle className="flex items-center gap-2"><User className="size-4" aria-hidden /> Profile, goal and targets</CardTitle><CardDescription>Height, weight, age, goal, calories and protein.</CardDescription></div>
        <Button asChild variant="secondary"><Link href="/profile">Open profile</Link></Button>
      </Card>
      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div><CardTitle>Account</CardTitle><CardDescription>Password changes use the reset email flow.</CardDescription></div>
        <div className="flex gap-2">
          <Button asChild variant="ghost"><Link href="/forgot-password">Change password</Link></Button>
          <form action={signOut}><Button type="submit" variant="destructive"><LogOut /> Log out</Button></form>
        </div>
      </Card>
    </div>
  )
}
