'use client'
import { useState, useTransition } from 'react'
import Link from 'next/link'
import { ArrowDown, ArrowUp, Moon, Pencil, Plus, Repeat, Trash2 } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Field, Input, Textarea } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { ExercisePicker } from './exercise-picker'
import { addPlanExercise, movePlanExercise, removePlanExercise, replacePlanExercise, updatePlanDay, updatePlanExercise } from '@/lib/actions/workouts'
import { runAction } from '@/lib/client/action'
import { DAY_NAMES } from '@/lib/dates'
import { titleCase } from '@/lib/utils'
import type { Exercise, WorkoutDay, WorkoutExercise } from '@/lib/types'

type Day = WorkoutDay & { exercises: (WorkoutExercise & { exercise: Exercise })[] }
type PlanEx = Day['exercises'][number]

export function PlanEditor({ days, library, todayDow }: { days: Day[]; library: Exercise[]; todayDow: number }) {
  const [pickerFor, setPickerFor] = useState<{ dayId: string; replace?: PlanEx } | null>(null)
  const [editDay, setEditDay] = useState<Day | null>(null)
  const [editEx, setEditEx] = useState<PlanEx | null>(null)
  const [pending, start] = useTransition()

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2">
        {days.map((d) => (
          <Card key={d.id} className={d.day_of_week === todayDow ? 'border-primary/50' : ''}>
            <div className="mb-3 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">{DAY_NAMES[d.day_of_week]}{d.day_of_week === todayDow && <Badge className="ml-2">Today</Badge>}</p>
                <h2 className="mt-0.5 text-lg font-bold">{d.title}</h2>
                {d.focus && <p className="text-sm text-muted">{d.focus}</p>}
              </div>
              <Button size="icon-sm" variant="ghost" onClick={() => setEditDay(d)} aria-label={`Edit ${DAY_NAMES[d.day_of_week]}`}><Pencil /></Button>
            </div>
            {d.is_rest_day ? (
              <div className="rounded-xl bg-info/10 p-3 text-sm text-info"><p className="flex items-center gap-2 font-medium"><Moon className="size-4" aria-hidden /> Rest day</p>
                {d.notes && <p className="mt-1 text-muted">{d.notes}</p>}</div>
            ) : (
              <ol className="space-y-1.5" aria-busy={pending}>
                {d.exercises.map((we, i) => (
                  <li key={we.id} className="flex items-center gap-2 rounded-xl bg-card-2 px-3 py-2">
                    <span className="w-5 text-xs font-bold text-muted">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <Link href={`/exercises/${we.exercise.slug}`} className="block truncate text-sm font-medium hover:text-primary">{we.exercise.name}</Link>
                      <p className="text-xs text-muted">{we.target_sets} × {we.rep_min}–{we.rep_max}{we.exercise.is_timed ? 's' : ''}{we.per_side ? ' each' : ''} · rest {we.rest_seconds}s · {titleCase(we.exercise.primary_muscle)}</p>
                      {we.notes && <p className="text-xs text-warning">{we.notes}</p>}
                    </div>
                    <div className="flex shrink-0">
                      <Button size="icon-sm" variant="ghost" disabled={i === 0} aria-label="Move up" onClick={() => start(async () => { await runAction(() => movePlanExercise(we.id, 'up'), { silent: true }) })}><ArrowUp /></Button>
                      <Button size="icon-sm" variant="ghost" disabled={i === d.exercises.length - 1} aria-label="Move down" onClick={() => start(async () => { await runAction(() => movePlanExercise(we.id, 'down'), { silent: true }) })}><ArrowDown /></Button>
                      <Button size="icon-sm" variant="ghost" aria-label="Edit sets and reps" onClick={() => setEditEx(we)}><Pencil /></Button>
                      <Button size="icon-sm" variant="ghost" aria-label="Replace exercise" onClick={() => setPickerFor({ dayId: d.id, replace: we })}><Repeat /></Button>
                      <Button size="icon-sm" variant="ghost" aria-label="Remove exercise" className="text-danger" onClick={() => start(async () => { await runAction(() => removePlanExercise(we.id)) })}><Trash2 /></Button>
                    </div>
                  </li>
                ))}
                {d.exercises.length === 0 && <li className="text-sm text-muted">No exercises yet.</li>}
              </ol>
            )}
            <Button variant="secondary" size="sm" className="mt-3" onClick={() => setPickerFor({ dayId: d.id })}><Plus /> Add exercise</Button>
          </Card>
        ))}
      </div>

      <ExercisePicker open={!!pickerFor} onOpenChange={(o) => !o && setPickerFor(null)} library={library}
        title={pickerFor?.replace ? `Replace ${pickerFor.replace.exercise.name}` : 'Add exercise to day'}
        suggestedSlugs={pickerFor?.replace?.exercise.alternatives ?? []}
        excludeIds={pickerFor ? days.find((d) => d.id === pickerFor.dayId)?.exercises.map((e) => e.exercise_id) ?? [] : []}
        onPick={async (e) => {
          if (!pickerFor) return
          const res = pickerFor.replace
            ? await runAction(() => replacePlanExercise(pickerFor.replace!.id, e.id))
            : await runAction(() => addPlanExercise(pickerFor.dayId, e.id))
          if (res.ok) setPickerFor(null)
        }} />

      {editDay && <DayDialog day={editDay} onClose={() => setEditDay(null)} />}
      {editEx && <ExerciseDialog item={editEx} onClose={() => setEditEx(null)} />}
    </>
  )
}

function DayDialog({ day, onClose }: { day: Day; onClose: () => void }) {
  const [v, setV] = useState({ title: day.title, focus: day.focus ?? '', is_rest_day: day.is_rest_day, notes: day.notes ?? '' })
  const [busy, setBusy] = useState(false)
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={`Edit ${DAY_NAMES[day.day_of_week]}`}>
        <form className="space-y-4" onSubmit={async (e) => {
          e.preventDefault()
          setBusy(true)
          const res = await runAction(() => updatePlanDay(day.id, v))
          setBusy(false)
          if (res.ok) onClose()
        }}>
          <Field label="Name" htmlFor="dt"><Input id="dt" required value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} /></Field>
          <Field label="Focus" htmlFor="df"><Input id="df" value={v.focus} onChange={(e) => setV({ ...v, focus: e.target.value })} /></Field>
          <label className="flex items-center justify-between gap-3 rounded-xl bg-card-2 p-3 text-sm">
            <span><span className="font-medium">Rest day</span><span className="block text-xs text-muted">Rest days never count as missed workouts. Exercises are kept but hidden.</span></span>
            <Switch checked={v.is_rest_day} onCheckedChange={(c) => setV({ ...v, is_rest_day: c })} aria-label="Rest day" />
          </label>
          <Field label="Notes" htmlFor="dn"><Textarea id="dn" value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} /></Field>
          <Button type="submit" className="w-full" loading={busy}>Save day</Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function ExerciseDialog({ item, onClose }: { item: PlanEx; onClose: () => void }) {
  const [v, setV] = useState({ target_sets: String(item.target_sets), rep_min: String(item.rep_min), rep_max: String(item.rep_max), rest_seconds: String(item.rest_seconds), notes: item.notes ?? '' })
  const [busy, setBusy] = useState(false)
  const num = (k: keyof typeof v, label: string, max: number) => (
    <Field label={label} htmlFor={k}><Input id={k} type="number" inputMode="numeric" min={k === 'rest_seconds' ? 0 : 1} max={max} required value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></Field>
  )
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={item.exercise.name} description="Set your targets. Recommendations use the top of the rep range to suggest progression.">
        <form className="space-y-4" onSubmit={async (e) => {
          e.preventDefault()
          setBusy(true)
          const res = await runAction(() => updatePlanExercise(item.id, v))
          setBusy(false)
          if (res.ok) onClose()
        }}>
          <div className="grid grid-cols-2 gap-3">
            {num('target_sets', 'Sets', 10)}
            {num('rest_seconds', 'Rest (seconds)', 600)}
            {num('rep_min', item.exercise.is_timed ? 'Min seconds' : 'Min reps', 300)}
            {num('rep_max', item.exercise.is_timed ? 'Max seconds' : 'Max reps', 300)}
          </div>
          <Field label="Notes" htmlFor="xn"><Input id="xn" value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} placeholder="e.g. pause at the bottom" /></Field>
          <Button type="submit" className="w-full" loading={busy}>Save</Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
