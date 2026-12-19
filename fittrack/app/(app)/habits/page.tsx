import type { Metadata } from 'next'
import { ListChecks } from 'lucide-react'
import { getOnboardedContext } from '@/lib/data/context'
import { completionFor, getHabitsForRange, habitsDueOn } from '@/lib/data/habits'
import { dayOfWeek, isIsoDay, prettyDate, rangeDays, shiftDay } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { PageHeader } from '@/components/ui/page-header'
import { Card, CardTitle } from '@/components/ui/card'
import { ProgressRing } from '@/components/ui/progress'
import { DateNav } from '@/components/ui/date-nav'
import { EmptyState } from '@/components/ui/empty-state'
import { HabitChecklist } from '@/components/habits/habit-checklist'
import { HabitManager } from '@/components/habits/habit-manager'

export const metadata: Metadata = { title: 'Habits' }

export default async function HabitsPage({ searchParams }: PageProps<'/habits'>) {
  const sp = await searchParams
  const { user, supabase, today } = await getOnboardedContext()
  const date = typeof sp.date === 'string' && isIsoDay(sp.date) && sp.date <= today ? sp.date : today
  const from = shiftDay(date, -6)
  const { habits, logs } = await getHabitsForRange(supabase, user.id, from, date)
  const day = completionFor(habits, logs, date)
  const week = rangeDays(from, 7)
  const active = habits.filter((h) => !h.archived)
  const doneSet = new Set(logs.filter((l) => l.completed).map((l) => `${l.habit_id}:${l.log_date}`))
  const weekStats = week.map((d) => completionFor(habits, logs, d))
  const weekPct = (() => {
    const total = weekStats.reduce((a, s) => a + s.total, 0)
    return total ? Math.round((weekStats.reduce((a, s) => a + s.completed, 0) / total) * 100) : 0
  })()
  const dow = dayOfWeek(date)

  return (
    <div className="space-y-5">
      <PageHeader title="Habits" description="Small daily actions that add up." actions={<DateNav date={date} today={today} basePath="/habits" />} />
      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Card>
          <div className="mb-3 flex items-center gap-4">
            <ProgressRing value={day.pct} size={72} stroke={7}><span className="text-sm font-bold">{day.pct}%</span></ProgressRing>
            <div>
              <CardTitle>{date === today ? 'Today' : prettyDate(date, 'EEEE, d MMM')}</CardTitle>
              <p className="text-sm text-muted">{day.completed} of {day.total} done{dow === 6 ? ' · Recovery day' : dow === 0 ? ' · Rest & plan day' : ''}</p>
            </div>
          </div>
          {day.due.length === 0
            ? <EmptyState icon={ListChecks} title="Nothing scheduled" description="No habits are set for this weekday." className="py-6" />
            : <HabitChecklist date={date} items={day.due.map((h) => ({ id: h.id, name: h.name, done: day.done.has(h.id) }))} />}
        </Card>
        <Card className="overflow-x-auto">
          <div className="mb-3 flex items-baseline justify-between"><CardTitle>Last 7 days</CardTitle><span className="text-sm font-semibold text-primary">{weekPct}%</span></div>
          <table className="w-full min-w-[340px] text-xs">
            <thead><tr><th className="sr-only">Habit</th>{week.map((d) => <th key={d} className="pb-2 font-medium text-muted">{prettyDate(d, 'EEEEE')}<br />{prettyDate(d, 'd')}</th>)}</tr></thead>
            <tbody>
              {active.map((h) => (
                <tr key={h.id}>
                  <td className="max-w-32 truncate py-1 pr-2 text-left" title={h.name}>{h.name}</td>
                  {week.map((d) => {
                    const due = habitsDueOn([h], d).length > 0
                    const done = doneSet.has(`${h.id}:${d}`)
                    return (
                      <td key={d} className="py-1 text-center">
                        <span className={cn('mx-auto block size-5 rounded-md', !due ? 'bg-transparent' : done ? 'bg-primary' : 'border border-border bg-card-2')}
                          title={!due ? 'Not scheduled' : done ? 'Done' : 'Not done'} aria-label={`${h.name} ${d}: ${!due ? 'not scheduled' : done ? 'done' : 'not done'}`} />
                      </td>
                    )
                  })}
                </tr>
              ))}
              <tr><td className="pt-2 text-left font-medium text-muted">Daily %</td>{weekStats.map((s, i) => <td key={week[i]} className="pt-2 text-center text-muted">{s.total ? `${s.pct}` : '–'}</td>)}</tr>
            </tbody>
          </table>
        </Card>
      </div>
      <Card>
        <CardTitle className="mb-3">Manage habits</CardTitle>
        <HabitManager habits={habits} />
      </Card>
    </div>
  )
}
