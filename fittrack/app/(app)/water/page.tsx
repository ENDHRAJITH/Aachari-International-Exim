import type { Metadata } from 'next'
import { Droplets } from 'lucide-react'
import { getOnboardedContext } from '@/lib/data/context'
import { formatTimeInTz, isIsoDay, prettyDate, rangeDays, shiftDay } from '@/lib/dates'
import { pct, sum } from '@/lib/utils'
import type { WaterLog } from '@/lib/types'
import { PageHeader } from '@/components/ui/page-header'
import { Card, CardTitle } from '@/components/ui/card'
import { ProgressRing } from '@/components/ui/progress'
import { DateNav } from '@/components/ui/date-nav'
import { EmptyState } from '@/components/ui/empty-state'
import { WaterButtons } from '@/components/tracking/water-buttons'
import { BarSeries } from '@/components/charts/charts'
import { DeleteWaterButton, WaterTargetForm } from '@/components/water/water-controls'

export const metadata: Metadata = { title: 'Water' }

export default async function WaterPage({ searchParams }: PageProps<'/water'>) {
  const sp = await searchParams
  const { user, supabase, profile, today, tz } = await getOnboardedContext()
  const date = typeof sp.date === 'string' && isIsoDay(sp.date) && sp.date <= today ? sp.date : today
  const from = shiftDay(date, -13)
  const { data, error } = await supabase.from('water_logs').select('*').eq('user_id', user.id).gte('log_date', from).lte('log_date', date).order('logged_at', { ascending: false })
  if (error) throw new Error(error.message)
  const logs = (data ?? []) as WaterLog[]
  const dayLogs = logs.filter((l) => l.log_date === date)
  const total = sum(dayLogs, (l) => l.amount_ml)
  const target = profile.water_target_ml
  const chart = rangeDays(from, 14).map((d) => ({ label: prettyDate(d, 'd MMM'), ml: sum(logs.filter((l) => l.log_date === d), (l) => l.amount_ml) }))
  const metDays = chart.filter((c) => c.ml >= target).length

  return (
    <div className="space-y-5">
      <PageHeader title="Water" description="Hydration through the day." actions={<DateNav date={date} today={today} basePath="/water" />} />
      <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <Card className="flex flex-col items-center gap-4">
          <ProgressRing value={pct(total, target)} size={170} stroke={14} color="var(--info)">
            <div><p className="text-3xl font-bold">{(total / 1000).toFixed(2)}<span className="text-base text-muted"> L</span></p><p className="text-xs text-muted">{pct(total, target)}% of {(target / 1000).toFixed(1)} L</p></div>
          </ProgressRing>
          <p className="text-sm text-muted">{total >= target ? 'Goal reached — nice work.' : `${target - total} ml to go`}</p>
          <div className="w-full"><WaterButtons date={date} /></div>
          <WaterTargetForm current={target} />
        </Card>
        <Card>
          <div className="mb-3 flex items-baseline justify-between"><CardTitle>Last 14 days</CardTitle><span className="text-xs text-muted">Goal met {metDays}/14 days</span></div>
          <BarSeries data={chart} series={[{ key: 'ml', name: 'Water', color: 'var(--info)', unit: ' ml' }]} target={target} />
        </Card>
      </div>
      <Card>
        <CardTitle className="mb-3">Entries · {prettyDate(date, 'EEE d MMM')}</CardTitle>
        {dayLogs.length === 0 ? <EmptyState icon={Droplets} title="No water logged" description="Use the buttons above to add a glass or bottle." className="py-6" /> : (
          <ul className="divide-y divide-border">
            {dayLogs.map((l) => (
              <li key={l.id} className="flex items-center justify-between py-2.5 text-sm">
                <span><span className="font-semibold">{l.amount_ml} ml</span><span className="ml-2 text-muted">{formatTimeInTz(l.logged_at, tz)}</span></span>
                <DeleteWaterButton id={l.id} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
