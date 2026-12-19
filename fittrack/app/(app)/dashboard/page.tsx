import type { Metadata } from 'next'
import Link from 'next/link'
import {
  Activity, BedDouble, CalendarCheck, Droplets, Dumbbell, Flame, Moon, Play, Ruler, Salad, Scale, Target, TrendingUp, Trophy, Wheat, Beef, Droplet, CheckCircle2, Coffee,
} from 'lucide-react'
import { getOnboardedContext } from '@/lib/data/context'
import {
  getActivePlan, getDayNutrition, getDayWater, getLatestMeasurement, getSessionsBetween, getSleepFor, getStreak, planDayFor, plannedDaysInWeek,
} from '@/lib/data/queries'
import { completionFor, getHabitsForRange } from '@/lib/data/habits'
import { bmi, bmiCategory, GOALS } from '@/lib/fitness/calculations'
import { formatHeight, formatWeight } from '@/lib/fitness/units'
import { DAY_NAMES, dayOfWeek, greeting, hourInTz, prettyDate, shiftDay, weekStart } from '@/lib/dates'
import { formatMinutes, pct } from '@/lib/utils'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { StatCard } from '@/components/ui/stat-card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ProgressBar } from '@/components/ui/progress'
import { WaterButtons } from '@/components/tracking/water-buttons'
import { RecordWeightDialog } from '@/components/tracking/weight-dialog'
import { HabitChecklist } from '@/components/habits/habit-checklist'

export const metadata: Metadata = { title: 'Dashboard' }

export default async function DashboardPage() {
  const { user, supabase, profile, goal, tz, today } = await getOnboardedContext()
  const unit = profile.unit_system
  const monday = weekStart(today)

  const [plan, nutrition, water, sleep, latest, weekSessions, habitData] = await Promise.all([
    getActivePlan(supabase, user.id),
    getDayNutrition(supabase, user.id, today),
    getDayWater(supabase, user.id, today),
    getSleepFor(supabase, user.id, today),
    getLatestMeasurement(supabase, user.id),
    getSessionsBetween(supabase, user.id, monday, shiftDay(monday, 6)),
    getHabitsForRange(supabase, user.id, today, today),
  ])

  const trainingDays = new Set(plan.days.filter((d) => !d.is_rest_day).map((d) => d.day_of_week))
  const streak = await getStreak(supabase, user.id, trainingDays, today)
  const todayPlan = planDayFor(plan.days, today)
  const isRestDay = !todayPlan || todayPlan.is_rest_day
  const todaySession = weekSessions.find((s) => s.session_date === today && s.status !== 'abandoned')
  const completedThisWeek = new Set(weekSessions.filter((s) => s.status === 'completed').map((s) => s.session_date))
  const plannedWeek = plannedDaysInWeek(trainingDays, today)
  const doneOnPlanned = plannedWeek.filter((d) => completedThisWeek.has(d)).length
  const extraSessions = [...completedThisWeek].filter((d) => !plannedWeek.includes(d)).length

  const weightKg = latest?.weight_kg !== null && latest?.weight_kg !== undefined ? Number(latest.weight_kg) : profile.weight_kg
  const bmiValue = weightKg && profile.height_cm ? bmi(weightKg, profile.height_cm) : 0
  const hour = hourInTz(new Date(), tz)
  const firstName = profile.full_name?.split(' ')[0]

  const habits = completionFor(habitData.habits, habitData.logs, today)
  const dow = dayOfWeek(today)

  const activity = todaySession?.status === 'completed'
    ? { label: 'Workout completed', variant: 'success' as const }
    : todaySession?.status === 'in_progress'
      ? { label: 'Workout in progress', variant: 'warning' as const }
      : isRestDay
        ? { label: 'Rest day — recovery', variant: 'info' as const }
        : { label: 'Workout pending', variant: 'secondary' as const }

  const targets = goal ?? { calorie_target: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fibre_g: 0, goal: 'recomp' as const }

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted">{prettyDate(today, 'EEEE, d MMMM yyyy')}</p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{greeting(hour)}{firstName ? `, ${firstName}` : ''}</h1>
        </div>
        <Badge variant={activity.variant} className="text-sm">{activity.label}</Badge>
      </div>

      {/* Today's workout */}
      <Card className="relative overflow-hidden border-primary/30">
        <div className="pointer-events-none absolute -right-10 -top-10 size-48 rounded-full bg-primary/10 blur-2xl" aria-hidden />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">Today · {DAY_NAMES[dow]}</p>
            <h2 className="mt-1 text-2xl font-bold">{todayPlan?.title ?? 'No plan for today'}</h2>
            <p className="mt-1 text-sm text-muted">
              {isRestDay
                ? todayPlan?.notes ?? 'Recovery day. All tracking stays available.'
                : `${todayPlan.exercises.length} exercises · ${todayPlan.exercises.reduce((a, e) => a + e.target_sets, 0)} sets · ${todayPlan.focus ?? ''}`}
            </p>
            {!isRestDay && (
              <p className="mt-2 line-clamp-2 text-sm">{todayPlan.exercises.map((e) => e.exercise.name).join(' · ')}</p>
            )}
          </div>
          {!isRestDay ? (
            todaySession?.status === 'completed' ? (
              <Button asChild variant="secondary"><Link href={`/workouts/history/${todaySession.id}`}><CheckCircle2 /> View summary</Link></Button>
            ) : (
              <Button asChild size="lg"><Link href="/workouts/today"><Play /> {todaySession ? 'Resume workout' : 'Start workout'}</Link></Button>
            )
          ) : (
            <Button asChild variant="secondary"><Link href="/workouts/today">Log an optional session</Link></Button>
          )}
        </div>
      </Card>

      {/* Quick actions */}
      <section aria-labelledby="qa">
        <h2 id="qa" className="sr-only">Quick actions</h2>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          <QuickLink href="/workouts/today" icon={<Play className="!size-5 text-primary" />} label="Start workout" sub="Live tracker" />
          <QuickLink href="/nutrition?add=1" icon={<Salad className="!size-5 text-secondary" />} label="Log food" sub="Meals & macros" />
          <WaterButtons date={today} compact />
          <RecordWeightDialog today={today} unit={unit} lastKg={weightKg} />
          <QuickLink href="/sleep?log=1" icon={<Moon className="!size-5 text-info" />} label="Log sleep" sub="Last night" />
          <QuickLink href="/progress#measure" icon={<Ruler className="!size-5 text-warning" />} label="Measurements" sub="Update" />
        </div>
      </section>

      {/* Metric grid */}
      <section aria-labelledby="metrics" className="space-y-3">
        <h2 id="metrics" className="sr-only">Today&apos;s metrics</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard icon={Scale} label="Body weight" value={formatWeight(weightKg, unit).split(' ')[0]} unit={unit === 'imperial' ? 'lb' : 'kg'}
            sub={latest ? `Last weigh-in ${prettyDate(latest.measured_on, 'd MMM')}` : 'From your profile'} accent="var(--primary)" />
          <StatCard icon={Ruler} label="Height" value={formatHeight(profile.height_cm, unit)} sub={`Age ${profile.age}`} />
          <StatCard icon={Activity} label="BMI" value={bmiValue ? bmiValue.toFixed(1) : '—'} sub={`${bmiCategory(bmiValue)} · BMI doesn't distinguish muscle from fat`} />
          <StatCard icon={Target} label="Goal" value={<span className="text-xl sm:text-2xl">{GOALS[targets.goal].label}</span>} sub={<Link className="text-primary hover:underline" href="/profile">Edit targets</Link>} />
          <StatCard icon={CalendarCheck} label="Weekly workouts" value={`${doneOnPlanned}/${plannedWeek.length}`}
            progress={pct(doneOnPlanned, plannedWeek.length)} sub={extraSessions ? `+${extraSessions} extra session(s). Rest days never count as missed.` : 'Rest days never count as missed.'} />
          <StatCard icon={Flame} label="Calories" value={Math.round(nutrition.totals.calories)} unit={`/ ${targets.calorie_target} kcal`}
            progress={pct(nutrition.totals.calories, targets.calorie_target)} accent="var(--warning)" sub={`Target ${targets.calorie_target} kcal`} />
          <StatCard icon={Beef} label="Protein" value={Math.round(nutrition.totals.protein_g)} unit={`/ ${targets.protein_g} g`} progress={pct(nutrition.totals.protein_g, targets.protein_g)} accent="var(--secondary)" />
          <StatCard icon={Wheat} label="Carbs" value={Math.round(nutrition.totals.carbs_g)} unit={`/ ${targets.carbs_g} g`} progress={pct(nutrition.totals.carbs_g, targets.carbs_g)} />
          <StatCard icon={Droplet} label="Fat" value={Math.round(nutrition.totals.fat_g)} unit={`/ ${targets.fat_g} g`} progress={pct(nutrition.totals.fat_g, targets.fat_g)} />
          <StatCard icon={Droplets} label="Water" value={(water.total / 1000).toFixed(2)} unit={`/ ${(profile.water_target_ml / 1000).toFixed(1)} L`}
            progress={pct(water.total, profile.water_target_ml)} accent="var(--info)" sub={<Link className="text-primary hover:underline" href="/water">Details</Link>} />
          <StatCard icon={BedDouble} label="Sleep" value={sleep ? formatMinutes(sleep.duration_minutes) : '—'}
            progress={sleep ? pct(sleep.duration_minutes, profile.sleep_target_hours * 60) : undefined}
            sub={sleep ? `Target ${profile.sleep_target_hours} h${sleep.quality ? ` · quality ${sleep.quality}/5` : ''}` : <Link className="text-primary hover:underline" href="/sleep?log=1">Log last night</Link>} accent="var(--info)" />
          <StatCard icon={Trophy} label="Streak" value={streak} unit={streak === 1 ? 'session' : 'sessions'} sub="Consecutive planned workouts" accent="var(--warning)" />
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-5">
        {/* Weekly schedule */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>This week&apos;s schedule</CardTitle>
            <Link href="/workouts" className="text-sm text-primary hover:underline">Edit plan</Link>
          </CardHeader>
          <ul className="divide-y divide-border">
            {[1, 2, 3, 4, 5, 6, 0].map((d, i) => {
              const day = plan.days.find((x) => x.day_of_week === d)
              const date = shiftDay(monday, i)
              const done = completedThisWeek.has(date)
              const isToday = date === today
              return (
                <li key={d} className={`flex items-center gap-3 py-2.5 ${isToday ? 'font-semibold' : ''}`}>
                  <span className={`w-10 text-xs uppercase ${isToday ? 'text-primary' : 'text-muted'}`}>{DAY_NAMES[d].slice(0, 3)}</span>
                  <span className="flex-1 truncate text-sm">{day?.title ?? '—'}</span>
                  {done ? <Badge variant="success">Done</Badge>
                    : day?.is_rest_day ? <Badge variant="info">Rest</Badge>
                      : date < today ? <Badge variant="secondary">Not logged</Badge>
                        : isToday ? <Badge>Today</Badge> : null}
                </li>
              )
            })}
          </ul>
        </Card>

        {/* Habits / rest-day checklist */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>{dow === 6 ? 'Recovery checklist' : dow === 0 ? 'Sunday reset' : "Today's habits"}</CardTitle>
              <p className="mt-0.5 text-xs text-muted">{habits.completed}/{habits.total} done</p>
            </div>
            <Link href="/habits" className="text-sm text-primary hover:underline">Manage</Link>
          </CardHeader>
          <ProgressBar value={habits.pct} className="mb-3" label="Habit completion" />
          {habits.total ? (
            <HabitChecklist date={today} items={habits.due.map((h) => ({ id: h.id, name: h.name, done: habits.done.has(h.id) }))} />
          ) : (
            <p className="text-sm text-muted">No habits scheduled for today.</p>
          )}
          {(dow === 0 || dow === 6) && (
            <div className="mt-4 flex flex-wrap gap-2">
              {dow === 0 && <Button asChild size="sm" variant="secondary"><Link href="/analytics"><TrendingUp /> Weekly report</Link></Button>}
              {dow === 0 && <Button asChild size="sm" variant="secondary"><Link href="/workouts"><Dumbbell /> Next week preview</Link></Button>}
              {dow === 0 && <Button asChild size="sm" variant="secondary"><Link href="/nutrition"><Coffee /> Meal planning</Link></Button>}
              {dow === 6 && <Button asChild size="sm" variant="secondary"><Link href="/sleep"><Moon /> Sleep & recovery</Link></Button>}
              {dow === 6 && <Button asChild size="sm" variant="secondary"><Link href="/nutrition"><Salad /> Track nutrition</Link></Button>}
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}

function QuickLink({ href, icon, label, sub }: { href: string; icon: React.ReactNode; label: string; sub: string }) {
  return (
    <Link href={href} className="flex flex-col items-center gap-1.5 rounded-xl border border-border bg-card-2 px-2 py-3 text-center text-sm font-semibold hover:bg-card-2/70">
      {icon}
      <span>{label}</span>
      <span className="text-[11px] font-normal text-muted">{sub}</span>
    </Link>
  )
}
