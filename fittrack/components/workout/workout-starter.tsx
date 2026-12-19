'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AlertTriangle, BedDouble, CheckCircle2, Feather, Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { NativeSelect, Label } from '@/components/ui/input'
import { startWorkout } from '@/lib/actions/workouts'
import { runAction } from '@/lib/client/action'
import { DAY_NAMES, dayOfWeek } from '@/lib/dates'
import { formatMinutes } from '@/lib/utils'

interface DayOption { id: string; title: string; dayOfWeek: number; isRest: boolean; count: number; names: string[] }

const READINESS = [
  { v: 1, label: 'Exhausted' }, { v: 2, label: 'Tired / sore' }, { v: 3, label: 'Okay' }, { v: 4, label: 'Good' }, { v: 5, label: 'Great' },
]

export function WorkoutStarter({ today, todayDayId, days, sleepMinutes, sleepQuality, completedToday }: {
  today: string; todayDayId: string | null; days: DayOption[]; sleepMinutes: number | null; sleepQuality: number | null; completedToday: { id: string; title: string }[]
}) {
  const router = useRouter()
  const todayDay = days.find((d) => d.id === todayDayId)
  const isRest = !todayDay || todayDay.isRest
  const trainingDays = days.filter((d) => !d.isRest && d.count > 0)
  const [dayId, setDayId] = useState<string>(isRest ? trainingDays[0]?.id ?? '' : todayDayId ?? '')
  const [readiness, setReadiness] = useState<number | null>(null)
  const [loading, setLoading] = useState<'normal' | 'lighter' | null>(null)
  const chosen = days.find((d) => d.id === dayId)

  const poorSleep = sleepMinutes !== null && sleepMinutes < 6 * 60
  const lowReadiness = readiness !== null && readiness <= 2
  const recoveryFlag = poorSleep || lowReadiness || (sleepQuality !== null && sleepQuality <= 2)

  async function start(lighter: boolean, empty = false) {
    setLoading(lighter ? 'lighter' : 'normal')
    const res = await runAction(() => startWorkout({
      workout_day_id: empty ? null : dayId || null,
      title: empty ? 'Custom workout' : chosen?.title ?? 'Workout',
      session_date: today,
      readiness,
      is_lighter_session: lighter,
    }), { silent: true })
    setLoading(null)
    if (res.ok) router.refresh()
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <p className="text-sm text-muted">{DAY_NAMES[dayOfWeek(today)]}</p>
        <h1 className="text-2xl font-bold sm:text-3xl">{isRest ? 'Rest day' : todayDay.title}</h1>
      </div>

      {completedToday.length > 0 && (
        <Card className="flex items-center justify-between gap-3 border-secondary/40">
          <p className="flex items-center gap-2 text-sm"><CheckCircle2 className="size-5 text-secondary" aria-hidden /> You already completed {completedToday[0].title} today.</p>
          <Button asChild size="sm" variant="secondary"><Link href={`/workouts/history/${completedToday[0].id}`}>Summary</Link></Button>
        </Card>
      )}

      {isRest && (
        <Card>
          <CardTitle>Recovery comes first</CardTitle>
          <CardDescription className="mt-1">
            Rest days are part of the plan and never count as missed. A light walk, mobility and stretching are great.
            If you still want to train, pick a session below and keep it easy.
          </CardDescription>
        </Card>
      )}

      <Card className="space-y-4">
        {(isRest || trainingDays.length > 1) && (
          <div>
            <Label htmlFor="day">Session</Label>
            <NativeSelect id="day" value={dayId} onChange={(e) => setDayId(e.target.value)}>
              {trainingDays.map((d) => <option key={d.id} value={d.id}>{DAY_NAMES[d.dayOfWeek]} — {d.title}</option>)}
            </NativeSelect>
          </div>
        )}
        {chosen && (
          <div>
            <p className="text-sm font-semibold">{chosen.count} exercises</p>
            <p className="mt-1 text-sm text-muted">{chosen.names.join(' · ')}</p>
          </div>
        )}

        <div>
          <p className="mb-2 text-sm font-semibold">How recovered do you feel?</p>
          <div className="grid grid-cols-5 gap-1.5">
            {READINESS.map((r) => (
              <button key={r.v} type="button" aria-pressed={readiness === r.v} onClick={() => setReadiness(r.v)}
                className={`rounded-xl border px-1 py-2 text-xs font-medium ${readiness === r.v ? 'border-primary bg-primary/15 text-primary' : 'border-border bg-card-2 text-muted'}`}>
                <span className="block text-base font-bold">{r.v}</span>{r.label}
              </button>
            ))}
          </div>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-muted"><BedDouble className="size-3.5" aria-hidden />
            {sleepMinutes !== null ? `Last night: ${formatMinutes(sleepMinutes)} sleep${sleepQuality ? `, quality ${sleepQuality}/5` : ''}` : <>No sleep logged for last night. <Link className="text-primary" href="/sleep?log=1">Log it</Link></>}
          </p>
        </div>

        {recoveryFlag && (
          <div className="rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm">
            <p className="flex items-center gap-2 font-semibold text-warning"><AlertTriangle className="size-4" aria-hidden /> Recovery looks low today</p>
            <p className="mt-1 text-muted">Consider a lighter session (one fewer set per exercise, stop 2–3 reps short of failure) or swap today for rest and a walk. Never train through pain.</p>
          </div>
        )}

        <div className="grid gap-2 sm:grid-cols-2">
          <Button size="lg" onClick={() => start(false)} loading={loading === 'normal'} disabled={!dayId || loading !== null}><Play /> Start workout</Button>
          <Button size="lg" variant="secondary" onClick={() => start(true)} loading={loading === 'lighter'} disabled={!dayId || loading !== null}><Feather /> Start lighter session</Button>
        </div>
        <button type="button" onClick={() => start(false, true)} className="w-full text-center text-sm text-muted hover:text-foreground" disabled={loading !== null}>
          Or start an empty custom workout
        </button>
        {trainingDays.length === 0 && <p className="text-sm text-muted">Your plan has no exercises yet. <Link className="text-primary" href="/workouts">Add some in the planner</Link>.</p>}
      </Card>
      {!isRest && <Badge variant="secondary">Tip: rest timers start automatically when you tick a set.</Badge>}
    </div>
  )
}
