import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowDown, ArrowLeft, ArrowUp, Clock, Dumbbell, Layers, Medal, TrendingUp, Weight } from 'lucide-react'
import { getOnboardedContext } from '@/lib/data/context'
import { getLastSetsByExercise } from '@/lib/data/queries'
import { recommend, RECORD_LABELS, setVolume } from '@/lib/fitness/overload'
import { formatWeight, toDisplayWeight, weightUnit } from '@/lib/fitness/units'
import { prettyDate } from '@/lib/dates'
import { formatDuration } from '@/lib/utils'
import type { Exercise, PersonalRecord, WorkoutSession, WorkoutSet } from '@/lib/types'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { StatCard } from '@/components/ui/stat-card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DeleteSessionButton } from '@/components/workout/delete-session-button'

export const metadata: Metadata = { title: 'Workout summary' }

export default async function SessionSummaryPage({ params }: PageProps<'/workouts/history/[id]'>) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  const { user, supabase, profile } = await getOnboardedContext()
  const unit = profile.unit_system

  const { data: s } = await supabase.from('workout_sessions').select('*').eq('id', id).eq('user_id', user.id).maybeSingle()
  if (!s) notFound()
  const session = s as WorkoutSession

  const [{ data: setRows }, { data: prs }] = await Promise.all([
    supabase.from('workout_sets').select('*, exercise:exercises(*)').eq('session_id', id).eq('completed', true).order('exercise_order').order('set_number'),
    supabase.from('personal_records').select('*').eq('session_id', id),
  ])
  type SetRow = WorkoutSet & { exercise: Exercise }
  const sets = ((setRows ?? []) as SetRow[]).map((r) => ({ ...r, weight_kg: Number(r.weight_kg) }))
  const groups = new Map<string, SetRow[]>()
  for (const r of sets) groups.set(r.exercise_id, [...(groups.get(r.exercise_id) ?? []), r])
  const exerciseIds = [...groups.keys()]

  // Previous sessions for comparison (same plan day for the totals; per exercise for sets).
  const [previousByExercise, { data: prevSessionRow }] = await Promise.all([
    getLastSetsByExercise(supabase, user.id, exerciseIds, id),
    session.workout_day_id
      ? supabase.from('workout_sessions').select('*').eq('user_id', user.id).eq('workout_day_id', session.workout_day_id).eq('status', 'completed')
          .lt('started_at', session.started_at).order('started_at', { ascending: false }).limit(1).maybeSingle()
      : Promise.resolve({ data: null }),
  ])
  const prevSession = prevSessionRow as WorkoutSession | null
  const prevSetCount = prevSession
    ? (await supabase.from('workout_sets').select('id', { count: 'exact', head: true }).eq('session_id', prevSession.id).eq('completed', true)).count ?? 0
    : 0

  // A record is a "baseline" when this is the first time the exercise was logged.
  const prIds = [...new Set(((prs ?? []) as PersonalRecord[]).map((r) => r.exercise_id))]
  const { data: earlier } = prIds.length
    ? await supabase.from('workout_sets').select('exercise_id, session:workout_sessions!inner(started_at, status)')
        .eq('user_id', user.id).in('exercise_id', prIds).eq('completed', true).eq('session.status', 'completed')
        .lt('session.started_at', session.started_at).limit(1000)
    : { data: [] }
  const hadEarlier = new Set(((earlier ?? []) as { exercise_id: string }[]).map((r) => r.exercise_id))
  const records = ((prs ?? []) as PersonalRecord[]).map((r) => ({ ...r, baseline: !hadEarlier.has(r.exercise_id) }))
  const improvedRecords = records.filter((r) => !r.baseline)

  const volume = Number(session.total_volume_kg) || setVolume(sets)
  const delta = (a: number, b: number) => (b ? Math.round(((a - b) / b) * 100) : null)
  const wu = weightUnit(unit)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/workouts/history" className="mb-2 inline-flex items-center gap-1 text-sm text-muted hover:text-foreground"><ArrowLeft className="size-4" /> History</Link>
          <h1 className="text-2xl font-bold sm:text-3xl">{session.title}</h1>
          <p className="text-sm text-muted">{prettyDate(session.session_date)}{session.is_lighter_session ? ' · lighter session' : ''}{session.perceived_difficulty ? ` · difficulty ${session.perceived_difficulty}/10` : ''}</p>
        </div>
        <div className="flex gap-2">
          {session.status === 'in_progress' && <Button asChild><Link href="/workouts/today">Resume</Link></Button>}
          <DeleteSessionButton id={session.id} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={Dumbbell} label="Exercises" value={groups.size} />
        <StatCard icon={Layers} label="Completed sets" value={sets.length} sub={prevSession ? `Last time: ${prevSetCount}` : undefined} />
        <StatCard icon={Clock} label="Duration" value={session.duration_seconds ? formatDuration(session.duration_seconds) : '—'}
          sub={prevSession?.duration_seconds ? `Last time: ${formatDuration(prevSession.duration_seconds)}` : undefined} />
        <StatCard icon={Weight} label="Total volume" value={Math.round(toDisplayWeight(volume, unit, 0) ?? 0).toLocaleString('en-IN')} unit={wu}
          sub={prevSession ? (() => { const d = delta(volume, Number(prevSession.total_volume_kg)); return d === null ? undefined : `${d >= 0 ? '+' : ''}${d}% vs last ${session.title}` })() : 'Weight × reps of completed sets'} />
      </div>

      {records.length > 0 && (
        <Card className="border-warning/40">
          <CardHeader><CardTitle className="flex items-center gap-2"><Medal className="size-5 text-warning" aria-hidden /> Personal records</CardTitle>
            {improvedRecords.length > 0 && <Badge variant="warning">{improvedRecords.length} new</Badge>}</CardHeader>
          <ul className="grid gap-2 sm:grid-cols-2">
            {records.map((r) => {
              const ex = groups.get(r.exercise_id)?.[0]?.exercise
              return (
                <li key={r.id} className="rounded-xl bg-card-2 p-3 text-sm">
                  <p className="font-semibold">{ex?.name}</p>
                  <p className="text-muted">{RECORD_LABELS[r.record_type]}: <span className="text-foreground">
                    {r.record_type === 'max_reps' ? `${r.value} reps` : r.record_type === 'best_set_volume' ? `${toDisplayWeight(r.value, unit, 0)} ${wu}` : formatWeight(r.value, unit)}
                  </span>{r.record_type !== 'max_reps' && r.reps ? ` (${toDisplayWeight(r.weight_kg, unit)} ${wu} × ${r.reps})` : ''}</p>
                  {r.baseline && <p className="text-xs text-muted">First time logged — this is your baseline.</p>}
                </li>
              )
            })}
          </ul>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>Exercises & next-time recommendations</CardTitle></CardHeader>
        {groups.size === 0 ? <p className="text-sm text-muted">No completed sets in this workout.</p> : (
          <ul className="divide-y divide-border">
            {[...groups.entries()].map(([exId, list]) => {
              const ex = list[0].exercise
              const prev = previousByExercise.get(exId)
              const vol = setVolume(list)
              const prevVol = prev ? setVolume(prev.sets.map((p) => ({ ...p, weight_kg: Number(p.weight_kg) }))) : 0
              const repMin = list[0].target_rep_min ?? 8, repMax = list[0].target_rep_max ?? 12
              const advice = recommend({ repMin, repMax, equipment: ex.equipment, slug: ex.slug, isTimed: ex.is_timed, lastSets: list, lastDifficulty: session.perceived_difficulty })
              const d = prev ? delta(vol, prevVol) : null
              return (
                <li key={exId} className="py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link href={`/exercises/${ex.slug}`} className="font-semibold hover:text-primary">{ex.name}</Link>
                    {d !== null && (
                      <span className={`inline-flex items-center gap-1 text-xs ${d > 0 ? 'text-secondary' : d < 0 ? 'text-warning' : 'text-muted'}`}>
                        {d > 0 ? <ArrowUp className="size-3" /> : d < 0 ? <ArrowDown className="size-3" /> : null}{d}% volume vs {prev?.date}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    {list.map((x) => `${toDisplayWeight(x.weight_kg, unit)}${wu}×${x.reps}${x.rir !== null ? ` @${x.rir}RIR` : ''}`).join(' · ')}
                  </p>
                  {prev && <p className="text-xs text-muted">Previous: {prev.sets.map((x) => `${toDisplayWeight(Number(x.weight_kg), unit)}×${x.reps}`).join(' · ')}</p>}
                  {session.status === 'completed' && (
                    <p className="mt-1.5 flex items-start gap-1.5 text-sm"><TrendingUp className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                      <span><span className="font-medium">{advice.headline}.</span> <span className="text-muted">{advice.detail}</span></span></p>
                  )}
                </li>
              )
            })}
          </ul>
        )}
        {session.notes && <p className="mt-3 rounded-xl bg-card-2 p-3 text-sm"><span className="font-medium">Notes:</span> {session.notes}</p>}
      </Card>
    </div>
  )
}
