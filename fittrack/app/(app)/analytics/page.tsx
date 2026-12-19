import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, CheckCircle2, Lightbulb, TriangleAlert } from 'lucide-react'
import { getOnboardedContext } from '@/lib/data/context'
import { getWeeklySummary, weeklySuggestions } from '@/lib/server/weekly'
import { isIsoDay, prettyDate, shiftDay, weekStart } from '@/lib/dates'
import { formatWeight, toDisplayWeight, weightUnit } from '@/lib/fitness/units'
import { formatMinutes, formatNumber, titleCase } from '@/lib/utils'
import { PageHeader } from '@/components/ui/page-header'
import { Card, CardTitle } from '@/components/ui/card'
import { StatCard } from '@/components/ui/stat-card'
import { BarSeries } from '@/components/charts/charts'

export const metadata: Metadata = { title: 'Weekly analytics' }

const TONE = {
  good: { icon: CheckCircle2, cls: 'text-secondary' },
  tip: { icon: Lightbulb, cls: 'text-info' },
  warn: { icon: TriangleAlert, cls: 'text-warning' },
}

export default async function AnalyticsPage({ searchParams }: PageProps<'/analytics'>) {
  const sp = await searchParams
  const { user, supabase, profile, goal, today } = await getOnboardedContext()
  const requested = typeof sp.week === 'string' && isIsoDay(sp.week) && sp.week <= today ? sp.week : today
  const s = await getWeeklySummary(supabase, user.id, requested, today, goal, profile)
  const tips = weeklySuggestions(s, goal, profile)
  const u = profile.unit_system
  const thisWeek = weekStart(today)
  const label = s.weekStart === thisWeek ? 'This week' : `${prettyDate(s.weekStart, 'd MMM')} – ${prettyDate(s.weekEnd, 'd MMM')}`
  const volDelta = s.prevVolumeKg ? Math.round(((s.totalVolumeKg - s.prevVolumeKg) / s.prevVolumeKg) * 100) : null
  const wDelta = s.weightAvgKg !== null && s.prevWeightAvgKg !== null ? s.weightAvgKg - s.prevWeightAvgKg : null
  const dayLabel = (d: string) => prettyDate(d, 'EEE')

  return (
    <div className="space-y-5">
      <PageHeader title="Weekly analytics" description="Monday to Sunday. Rest days never count as missed."
        actions={
          <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-card p-1">
            <Link href={`/analytics?week=${shiftDay(s.weekStart, -7)}`} className="rounded-lg p-2 hover:bg-card-2" aria-label="Previous week"><ChevronLeft className="size-4" /></Link>
            <span className="min-w-32 text-center text-sm font-semibold">{label}</span>
            {s.weekStart < thisWeek
              ? <Link href={`/analytics?week=${shiftDay(s.weekStart, 7)}`} className="rounded-lg p-2 hover:bg-card-2" aria-label="Next week"><ChevronRight className="size-4" /></Link>
              : <span className="p-2 opacity-30" aria-hidden><ChevronRight className="size-4" /></span>}
          </div>
        } />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Workout completion" value={s.workoutCompletionPct === null ? '—' : `${s.workoutCompletionPct}%`} progress={s.workoutCompletionPct ?? undefined}
          sub={`${s.completedPlanned}/${s.plannedDays.length} planned so far${s.extraSessions ? ` · +${s.extraSessions} extra` : ''}`} />
        <StatCard label="Training volume" value={formatNumber(toDisplayWeight(s.totalVolumeKg, u, 0) ?? 0)} unit={weightUnit(u)}
          sub={volDelta === null ? `${s.sessions.length} sessions` : `${volDelta >= 0 ? '+' : ''}${volDelta}% vs last week · ${s.sessions.length} sessions`} />
        <StatCard label="Avg calories" value={s.avgCalories ?? '—'} unit={s.avgCalories ? 'kcal' : undefined} sub={`${s.foodDaysLogged}/${s.elapsedDays} days logged${goal ? ` · target ${goal.calorie_target}` : ''}`} />
        <StatCard label="Avg protein" value={s.avgProtein ?? '—'} unit={s.avgProtein ? 'g' : undefined} sub={goal ? `Target ${goal.protein_g} g · hit ${s.proteinDaysHit} days` : undefined} />
        <StatCard label="Avg sleep" value={s.avgSleepMin ? formatMinutes(s.avgSleepMin) : '—'} sub={`${s.sleepNights} nights logged · target ${profile.sleep_target_hours} h`} />
        <StatCard label="Avg water" value={s.avgWaterMl ? (s.avgWaterMl / 1000).toFixed(1) : '—'} unit={s.avgWaterMl ? 'L' : undefined} sub={`Goal met ${s.waterDaysHit}/${s.elapsedDays} days`} />
        <StatCard label="Weight (week avg)" value={formatWeight(s.weightAvgKg, u)}
          sub={wDelta === null ? `${s.weighIns} weigh-ins` : Math.abs(wDelta) < 0.5 ? `${wDelta >= 0 ? '+' : ''}${toDisplayWeight(wDelta, u)} — normal fluctuation` : `${wDelta >= 0 ? '+' : ''}${toDisplayWeight(wDelta, u)} ${weightUnit(u)} vs last week`} />
        <StatCard label="Habits" value={s.habitPct === null ? '—' : `${s.habitPct}%`} progress={s.habitPct ?? undefined} sub={s.prs ? `${s.prs} new PRs this week` : 'Completion of scheduled habits'} />
      </div>

      <Card>
        <CardTitle className="mb-3">Suggestions</CardTitle>
        <ul className="space-y-2.5">
          {tips.map((t, i) => { const T = TONE[t.tone]; return (
            <li key={i} className="flex gap-2.5 text-sm"><T.icon className={`mt-0.5 size-4 shrink-0 ${T.cls}`} aria-hidden /><span>{t.text}</span></li>
          ) })}
        </ul>
        <p className="mt-3 text-xs text-muted">Rule-based guidance from your logs, not medical advice. <Link href="/ai-coach" className="text-primary hover:underline">Ask the AI coach</Link> for more detail.</p>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardTitle className="mb-3">Calories by day</CardTitle>
          <BarSeries data={s.dailyNutrition.map((d) => ({ label: dayLabel(d.date), kcal: d.calories }))} series={[{ key: 'kcal', name: 'Calories', unit: ' kcal' }]} target={goal?.calorie_target} /></Card>
        <Card><CardTitle className="mb-3">Protein by day</CardTitle>
          <BarSeries data={s.dailyNutrition.map((d) => ({ label: dayLabel(d.date), g: d.protein }))} series={[{ key: 'g', name: 'Protein', color: 'var(--secondary)', unit: ' g' }]} target={goal?.protein_g} /></Card>
        <Card><CardTitle className="mb-3">Volume by day ({weightUnit(u)})</CardTitle>
          <BarSeries data={s.dailyVolume.map((d) => ({ label: dayLabel(d.date), v: toDisplayWeight(d.volume, u, 0) }))} series={[{ key: 'v', name: 'Volume', color: 'var(--info)', unit: ` ${weightUnit(u)}` }]} /></Card>
        <Card><CardTitle className="mb-1">Muscle groups trained</CardTitle><p className="mb-3 text-xs text-muted">Completed working sets by primary muscle. ~10–20 weekly sets per muscle group suits most lifters.</p>
          {s.muscleSets.length === 0 ? <p className="py-8 text-center text-sm text-muted">No completed sets this week yet.</p> : (
            <ul className="space-y-2">
              {s.muscleSets.map((m) => (
                <li key={m.muscle} className="grid grid-cols-[7rem_1fr_2rem] items-center gap-2 text-sm">
                  <span className="truncate">{titleCase(m.muscle)}</span>
                  <span className="h-2 overflow-hidden rounded-full bg-card-2"><span className="block h-full rounded-full bg-primary" style={{ width: `${Math.min(100, (m.sets / 20) * 100)}%` }} /></span>
                  <span className="text-right text-muted">{m.sets}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card><CardTitle className="mb-3">Water by day (ml)</CardTitle>
          <BarSeries data={s.dailyWater.map((d) => ({ label: dayLabel(d.date), ml: d.ml }))} series={[{ key: 'ml', name: 'Water', color: 'var(--info)', unit: ' ml' }]} target={profile.water_target_ml} /></Card>
        <Card><CardTitle className="mb-3">Sessions</CardTitle>
          {s.sessions.length === 0 ? <p className="py-8 text-center text-sm text-muted">No completed workouts this week.</p> : (
            <ul className="divide-y divide-border">
              {s.sessions.map((x) => (
                <li key={x.id}><Link href={`/workouts/history/${x.id}`} className="flex items-center justify-between py-2.5 text-sm hover:text-primary">
                  <span><span className="font-medium">{x.title}</span><span className="ml-2 text-muted">{prettyDate(x.session_date, 'EEE d MMM')}</span></span>
                  <span className="text-xs text-muted">{x.duration_seconds ? formatMinutes(Math.round(x.duration_seconds / 60)) : ''}{x.perceived_difficulty ? ` · RPE ${x.perceived_difficulty}` : ''}</span>
                </Link></li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}
