import type { Metadata } from 'next'
import { Suspense } from 'react'
import { BedDouble } from 'lucide-react'
import { getOnboardedContext } from '@/lib/data/context'
import { clockMinutes, formatTimeInTz, prettyDate, rangeDays, shiftDay } from '@/lib/dates'
import { formatMinutes, round } from '@/lib/utils'
import type { SleepLog } from '@/lib/types'
import { PageHeader } from '@/components/ui/page-header'
import { Card, CardTitle } from '@/components/ui/card'
import { StatCard } from '@/components/ui/stat-card'
import { EmptyState } from '@/components/ui/empty-state'
import { BarSeries } from '@/components/charts/charts'
import { SleepConsistencyChart } from '@/components/sleep/consistency-chart'
import { SleepLogButton, SleepRowActions } from '@/components/sleep/sleep-form'

export const metadata: Metadata = { title: 'Sleep' }

const QUALITY = ['', 'Very poor', 'Poor', 'Okay', 'Good', 'Great']

function stdDev(values: number[]) {
  if (values.length < 2) return null
  const mean = values.reduce((a, b) => a + b, 0) / values.length
  return Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length)
}

export default async function SleepPage() {
  const { user, supabase, profile, today, tz } = await getOnboardedContext()
  const from = shiftDay(today, -29)
  const { data, error } = await supabase.from('sleep_logs').select('*').eq('user_id', user.id).gte('sleep_date', from).lte('sleep_date', today).order('sleep_date', { ascending: false })
  if (error) throw new Error(error.message)
  const logs = (data ?? []) as SleepLog[]
  const byDate = new Map(logs.map((l) => [l.sleep_date, l]))
  const week = logs.filter((l) => l.sleep_date > shiftDay(today, -7))
  const avg = (arr: SleepLog[]) => (arr.length ? arr.reduce((a, l) => a + l.duration_minutes, 0) / arr.length : null)
  const weekAvg = avg(week)
  const monthAvg = avg(logs)
  const qualityAvg = week.filter((l) => l.quality).length ? week.reduce((a, l) => a + (l.quality ?? 0), 0) / week.filter((l) => l.quality).length : null
  const bedSpread = stdDev(week.map((l) => clockMinutes(l.bedtime, tz, true)))
  const targetMin = profile.sleep_target_hours * 60
  const daysOnTarget = week.filter((l) => l.duration_minutes >= targetMin - 15).length

  const days = rangeDays(from, 30)
  const trend = days.map((d) => ({ label: prettyDate(d, 'd MMM'), hours: byDate.has(d) ? round(byDate.get(d)!.duration_minutes / 60, 1) : null }))
  const consistency = days.slice(-14).map((d) => {
    const l = byDate.get(d)
    return { label: prettyDate(d, 'EEE d'), bed: l ? clockMinutes(l.bedtime, tz, true) : null, wake: l ? clockMinutes(l.wake_time, tz) : null }
  })
  const lastNight = byDate.get(today)

  return (
    <div className="space-y-5">
      <PageHeader title="Sleep" description="Duration, quality and consistency. Recovery happens here." actions={<Suspense><SleepLogButton today={today} existing={lastNight ?? null} /></Suspense>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={BedDouble} label="Last night" value={lastNight ? formatMinutes(lastNight.duration_minutes) : '—'} sub={lastNight?.quality ? QUALITY[lastNight.quality] : 'Not logged yet'} accent="var(--info)" />
        <StatCard label="7-day average" value={weekAvg ? formatMinutes(Math.round(weekAvg)) : '—'} sub={`Target ${profile.sleep_target_hours} h · ${daysOnTarget}/7 nights near target`} />
        <StatCard label="30-day average" value={monthAvg ? formatMinutes(Math.round(monthAvg)) : '—'} sub={`${logs.length} nights logged`} />
        <StatCard label="Bedtime consistency" value={bedSpread === null ? '—' : `±${Math.round(bedSpread)} min`} sub={qualityAvg ? `Avg quality ${qualityAvg.toFixed(1)}/5 this week` : 'Log 2+ nights to see this'} />
      </div>
      {logs.length === 0 ? (
        <EmptyState icon={BedDouble} title="No sleep logged yet" description="Log when you went to bed and woke up. A consistent schedule helps recovery and training." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card><CardTitle className="mb-3">Monthly trend (hours)</CardTitle><BarSeries data={trend} series={[{ key: 'hours', name: 'Sleep', color: 'var(--info)', unit: ' h' }]} target={profile.sleep_target_hours} /></Card>
          <Card><CardTitle className="mb-1">Consistency — last 14 nights</CardTitle><p className="mb-3 text-xs text-muted">Flatter lines mean a steadier schedule.</p><SleepConsistencyChart data={consistency} /></Card>
        </div>
      )}
      {logs.length > 0 && (
        <Card>
          <CardTitle className="mb-3">Log</CardTitle>
          <ul className="divide-y divide-border">
            {logs.map((l) => (
              <li key={l.id} className="flex items-center gap-3 py-2.5 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{prettyDate(l.sleep_date, 'EEE, d MMM')} · {formatMinutes(l.duration_minutes)}</p>
                  <p className="truncate text-xs text-muted">{formatTimeInTz(l.bedtime, tz)} → {formatTimeInTz(l.wake_time, tz)}{l.quality ? ` · ${QUALITY[l.quality]}` : ''}{l.notes ? ` · ${l.notes}` : ''}</p>
                </div>
                <SleepRowActions log={l} />
              </li>
            ))}
          </ul>
        </Card>
      )}
      <p className="text-xs text-muted">Most adults do best with 7–9 hours. If you regularly feel unrested despite enough sleep, talk to a doctor.</p>
    </div>
  )
}
