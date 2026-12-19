import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronRight, History } from 'lucide-react'
import { getOnboardedContext } from '@/lib/data/context'
import { prettyDate } from '@/lib/dates'
import { toDisplayWeight, weightUnit } from '@/lib/fitness/units'
import { formatDuration } from '@/lib/utils'
import type { WorkoutSession } from '@/lib/types'
import { PageHeader } from '@/components/ui/page-header'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'

export const metadata: Metadata = { title: 'Workout history' }
const PAGE = 20

export default async function HistoryPage({ searchParams }: PageProps<'/workouts/history'>) {
  const sp = await searchParams
  const page = Math.max(0, Number(sp.page) || 0)
  const { user, supabase, profile } = await getOnboardedContext()
  const { data, count } = await supabase.from('workout_sessions')
    .select('*, sets:workout_sets(count)', { count: 'exact' })
    .eq('user_id', user.id).neq('status', 'abandoned')
    .order('session_date', { ascending: false }).order('started_at', { ascending: false })
    .range(page * PAGE, page * PAGE + PAGE - 1)
  const sessions = (data ?? []) as (WorkoutSession & { sets: { count: number }[] })[]
  const total = count ?? 0

  return (
    <div>
      <PageHeader title="Workout history" description={`${total} logged workout${total === 1 ? '' : 's'}`} actions={<Button asChild><Link href="/workouts/today">Start workout</Link></Button>} />
      {sessions.length === 0 ? (
        <EmptyState icon={History} title="No workouts yet" description="Finish your first workout and it will show up here with volume, PRs and comparisons."
          action={<Button asChild><Link href="/workouts/today">Start today&apos;s workout</Link></Button>} />
      ) : (
        <Card className="p-0 sm:p-0">
          <ul className="divide-y divide-border">
            {sessions.map((s) => (
              <li key={s.id}>
                <Link href={`/workouts/history/${s.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-card-2 sm:px-5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{s.title} {s.status === 'in_progress' && <Badge variant="warning" className="ml-1">In progress</Badge>}</p>
                    <p className="text-xs text-muted">{prettyDate(s.session_date)} · {s.sets?.[0]?.count ?? 0} sets{s.duration_seconds ? ` · ${formatDuration(s.duration_seconds)}` : ''}</p>
                  </div>
                  <p className="text-right text-sm font-semibold">{Math.round(toDisplayWeight(Number(s.total_volume_kg), profile.unit_system, 0) ?? 0).toLocaleString('en-IN')}<span className="ml-1 text-xs text-muted">{weightUnit(profile.unit_system)}</span></p>
                  <ChevronRight className="size-4 text-muted" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {total > PAGE && (
        <div className="mt-4 flex justify-between">
          <Button asChild variant="secondary" size="sm" className={page === 0 ? 'pointer-events-none opacity-50' : ''}><Link href={`/workouts/history?page=${page - 1}`} aria-disabled={page === 0}>Newer</Link></Button>
          <Button asChild variant="secondary" size="sm" className={(page + 1) * PAGE >= total ? 'pointer-events-none opacity-50' : ''}><Link href={`/workouts/history?page=${page + 1}`}>Older</Link></Button>
        </div>
      )}
    </div>
  )
}
