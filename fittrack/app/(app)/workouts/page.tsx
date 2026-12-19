import type { Metadata } from 'next'
import Link from 'next/link'
import { Play } from 'lucide-react'
import { getOnboardedContext } from '@/lib/data/context'
import { getActivePlan } from '@/lib/data/queries'
import { dayOfWeek } from '@/lib/dates'
import type { Exercise } from '@/lib/types'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { PlanEditor } from '@/components/workout/plan-editor'
import { EmptyState } from '@/components/ui/empty-state'
import { CalendarDays } from 'lucide-react'
import { RebuildPlanButton } from '@/components/workout/rebuild-plan'

export const metadata: Metadata = { title: 'Weekly planner' }

export default async function WorkoutsPage() {
  const { user, supabase, today, profile } = await getOnboardedContext()
  const [plan, { data: library }] = await Promise.all([
    getActivePlan(supabase, user.id),
    supabase.from('exercises').select('*').order('name'),
  ])
  const order = [1, 2, 3, 4, 5, 6, 0]
  const days = [...plan.days].sort((a, b) => order.indexOf(a.day_of_week) - order.indexOf(b.day_of_week))
  const training = plan.days.filter((d) => !d.is_rest_day).map((d) => d.day_of_week)

  return (
    <div>
      <PageHeader title="Weekly planner" description={`${plan.template?.name ?? 'No active plan'} · ${training.length} training days. Everything here is editable — templates are a starting point, not a prescription.`}
        actions={<>
          <RebuildPlanButton current={training} />
          <Button asChild><Link href="/workouts/today"><Play /> Today</Link></Button>
        </>} />
      <p className="mb-4 rounded-xl bg-info/10 p-3 text-sm text-info">
        Adjust for your recovery, equipment and any injuries: swap painful movements for alternatives, and drop a set when sleep or energy is poor.
        {profile.injuries.length > 0 && ` Your profile lists: ${profile.injuries.join(', ').replace('_', ' ')}.`}
      </p>
      {days.length === 0 ? (
        <EmptyState icon={CalendarDays} title="No plan yet" description="Generate the 5-day template to get started." action={<RebuildPlanButton current={[1, 2, 3, 4, 5]} label="Generate plan" />} />
      ) : (
        <PlanEditor days={days} library={(library ?? []) as Exercise[]} todayDow={dayOfWeek(today)} />
      )}
    </div>
  )
}
