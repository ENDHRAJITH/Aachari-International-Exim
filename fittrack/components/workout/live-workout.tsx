'use client'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import {
  Check, ChevronLeft, ChevronRight, Info, Pause, Play, Plus, Repeat, SkipForward, Square, Timer, Trash2, TrendingUp, Undo2, X, ArrowDownRight, Minus,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Field, NativeSelect, Textarea } from '@/components/ui/input'
import { ExercisePicker } from './exercise-picker'
import { useWorkoutStore, type LayoutExercise } from '@/lib/client/workout-store'
import { deleteSet, discardWorkout, finishWorkout, getPreviousSets, logSet } from '@/lib/actions/workouts'
import { runAction } from '@/lib/client/action'
import { recommend, type OverloadAdvice } from '@/lib/fitness/overload'
import { fromDisplayWeight, toDisplayWeight, weightUnit } from '@/lib/fitness/units'
import { cn, formatDuration, titleCase } from '@/lib/utils'
import type { Exercise, UnitSystem, WorkoutSet } from '@/lib/types'

export type SessionExercise = Omit<LayoutExercise, 'skipped'>
type PrevSet = { weight_kg: number; reps: number; rir: number | null; completed: boolean; set_number: number }
type Previous = Record<string, { date: string; difficulty: number | null; sets: PrevSet[] }>

interface Row { setNumber: number; weight: string; reps: string; rir: string; completed: boolean; saved: boolean; saving: boolean }

function buildRows(ex: LayoutExercise, saved: WorkoutSet[], prev: PrevSet[] | undefined, unit: UnitSystem): Row[] {
  const rows: Row[] = saved
    .filter((s) => s.exercise_id === ex.exerciseId)
    .sort((a, b) => a.set_number - b.set_number)
    .map((s) => ({
      setNumber: s.set_number, weight: String(toDisplayWeight(s.weight_kg, unit) ?? ''), reps: String(s.reps || ''),
      rir: s.rir === null ? '' : String(s.rir), completed: s.completed, saved: true, saving: false,
    }))
  for (let n = rows.length + 1; n <= ex.targetSets; n++) {
    const p = prev?.find((x) => x.set_number === n) ?? prev?.[prev.length - 1]
    const lastW = rows[rows.length - 1]?.weight
    rows.push({ setNumber: n, weight: p ? String(toDisplayWeight(p.weight_kg, unit)) : lastW ?? '', reps: '', rir: '', completed: false, saved: false, saving: false })
  }
  return rows
}

export function LiveWorkout({ session, planned, savedSets, library, previous: initialPrevious, unit }: {
  session: { id: string; title: string; startedAt: string; lighter: boolean }
  planned: SessionExercise[]
  savedSets: WorkoutSet[]
  library: Exercise[]
  previous: Previous
  unit: UnitSystem
}) {
  const router = useRouter()
  const store = useWorkoutStore()
  const [hydrated, setHydrated] = useState(false)
  const [previous, setPrevious] = useState<Previous>(initialPrevious)
  const [rows, setRows] = useState<Record<string, Row[]>>({})
  const [picker, setPicker] = useState<null | 'add' | 'replace'>(null)
  const [showInfo, setShowInfo] = useState(false)
  const [finishOpen, setFinishOpen] = useState(false)
  const byId = useMemo(() => new Map(library.map((e) => [e.id, e])), [library])
  const wUnit = weightUnit(unit)

  // Wait for the persisted layout to load from localStorage before deciding the exercise list.
  useEffect(() => {
    const done = () => setHydrated(true)
    if (useWorkoutStore.persist.hasHydrated()) done()
    return useWorkoutStore.persist.onFinishHydration(done)
  }, [])

  const layout = store.layouts[session.id]
  useEffect(() => {
    if (!hydrated || layout) return
    const exercises: LayoutExercise[] = planned.map((p) => ({ ...p }))
    for (const s of savedSets) {
      if (!exercises.some((e) => e.exerciseId === s.exercise_id)) {
        const ex = byId.get(s.exercise_id)
        exercises.push({ exerciseId: s.exercise_id, targetSets: 3, repMin: ex?.is_timed ? 30 : 8, repMax: ex?.is_timed ? 60 : 12, rest: ex?.rest_seconds ?? 90, perSide: false, note: null })
      }
    }
    store.setLayout(session.id, { exercises, current: 0 })
  }, [hydrated, layout, planned, savedSets, byId, session.id, store])

  const exercises = useMemo(() => layout?.exercises ?? [], [layout])
  const current = Math.min(layout?.current ?? 0, Math.max(0, exercises.length - 1))
  const setLayout = useCallback((ex: LayoutExercise[], cur = current) => store.setLayout(session.id, { exercises: ex, current: cur }), [store, session.id, current])

  // Build rows for any exercise that doesn't have them yet (state adjusted during render; converges in one pass).
  if (exercises.some((e) => !rows[e.exerciseId])) {
    const next = { ...rows }
    for (const e of exercises) if (!next[e.exerciseId]) next[e.exerciseId] = buildRows(e, savedSets, previous[e.exerciseId]?.sets, unit)
    setRows(next)
  }

  const ex = exercises[current]
  const info = ex ? byId.get(ex.exerciseId) : undefined
  const exRows = ex ? rows[ex.exerciseId] ?? [] : []
  const prev = ex ? previous[ex.exerciseId] : undefined
  const advice: OverloadAdvice | null = ex && info ? recommend({
    repMin: ex.repMin, repMax: ex.repMax, equipment: info.equipment, slug: info.slug, isTimed: info.is_timed,
    lastSets: prev?.sets ?? [], lastDifficulty: prev?.difficulty,
  }) : null

  const totals = useMemo(() => {
    let sets = 0, volume = 0
    for (const list of Object.values(rows)) for (const r of list) if (r.completed) { sets++; volume += (fromDisplayWeight(parseFloat(r.weight) || 0, unit)) * (parseInt(r.reps) || 0) }
    return { sets, volume }
  }, [rows, unit])

  function patchRow(exerciseId: string, setNumber: number, patch: Partial<Row>) {
    setRows((r) => ({ ...r, [exerciseId]: (r[exerciseId] ?? []).map((row) => (row.setNumber === setNumber ? { ...row, ...patch } : row)) }))
  }

  async function toggleComplete(row: Row) {
    if (!ex || !info) return
    const weight = parseFloat(row.weight || '0')
    const reps = parseInt(row.reps, 10)
    const completing = !row.completed
    if (completing && (!Number.isFinite(reps) || reps < 1)) { toast.error(`Enter the ${info.is_timed ? 'seconds held' : 'reps'} first`); return }
    if (!Number.isFinite(weight) || weight < 0) { toast.error('Enter a valid weight (0 for bodyweight)'); return }
    patchRow(ex.exerciseId, row.setNumber, { saving: true })
    const res = await runAction(() => logSet({
      session_id: session.id, exercise_id: ex.exerciseId, exercise_order: current, set_number: row.setNumber,
      target_rep_min: ex.repMin, target_rep_max: ex.repMax,
      weight_kg: Math.round(fromDisplayWeight(weight, unit) * 100) / 100, reps: Number.isFinite(reps) ? reps : 0,
      rir: row.rir === '' ? null : Number(row.rir), completed: completing,
    }), { silent: true })
    patchRow(ex.exerciseId, row.setNumber, { saving: false, ...(res.ok ? { completed: completing, saved: true } : {}) })
    if (res.ok && completing) {
      const allDone = exRows.every((r) => r.setNumber === row.setNumber || r.completed)
      store.startRest(ex.rest)
      if (allDone) toast.success(`${info.name} done${current < exercises.length - 1 ? ' — next exercise ready' : ''}`)
    }
  }

  function addRow() {
    if (!ex) return
    const last = exRows[exRows.length - 1]
    if (exRows.length >= 20) return
    setRows((r) => ({ ...r, [ex.exerciseId]: [...exRows, { setNumber: (last?.setNumber ?? 0) + 1, weight: last?.weight ?? '', reps: '', rir: '', completed: false, saved: false, saving: false }] }))
  }

  async function removeLastRow() {
    if (!ex || !exRows.length) return
    const last = exRows[exRows.length - 1]
    if (last.saved) {
      const res = await runAction(() => deleteSet(session.id, ex.exerciseId, last.setNumber), { silent: true })
      if (!res.ok) return
    }
    setRows((r) => ({ ...r, [ex.exerciseId]: exRows.slice(0, -1) }))
  }

  async function loadPrevious(ids: string[]) {
    const p = await getPreviousSets(ids, session.id)
    setPrevious((cur) => ({ ...cur, ...p }))
  }

  async function onPick(e: Exercise) {
    if (picker === 'add') {
      if (exercises.some((x) => x.exerciseId === e.id)) { toast.error('Already in this workout'); return }
      const added: LayoutExercise = { exerciseId: e.id, targetSets: 3, repMin: e.is_timed ? 30 : 8, repMax: e.is_timed ? 60 : 12, rest: e.rest_seconds, perSide: false, note: null }
      await loadPrevious([e.id])
      setLayout([...exercises, added], exercises.length)
      toast.success(`${e.name} added`)
    } else if (picker === 'replace' && ex) {
      if (exRows.some((r) => r.saved)) { toast.error('Sets are already logged for this exercise — add the new one instead.'); return }
      await loadPrevious([e.id])
      setRows((r) => { const n = { ...r }; delete n[ex.exerciseId]; return n })
      setLayout(exercises.map((x, i) => (i === current ? { ...x, exerciseId: e.id, rest: e.rest_seconds, note: `Replaced ${info?.name ?? 'exercise'}` } : x)))
      toast.success(`Swapped to ${e.name}`)
    }
    setPicker(null)
  }

  function skip() {
    if (!ex) return
    setLayout(exercises.map((x, i) => (i === current ? { ...x, skipped: !x.skipped } : x)), ex.skipped ? current : Math.min(current + 1, exercises.length - 1))
  }

  const go = (i: number) => setLayout(exercises, Math.max(0, Math.min(i, exercises.length - 1)))

  function applySuggested() {
    if (!ex || !advice?.suggestedWeightKg) return
    const w = String(toDisplayWeight(advice.suggestedWeightKg, unit))
    setRows((r) => ({ ...r, [ex.exerciseId]: exRows.map((row) => (row.completed ? row : { ...row, weight: w })) }))
  }

  if (!hydrated || !layout) {
    return <div className="mx-auto max-w-2xl"><div className="h-64 animate-pulse rounded-2xl bg-card" aria-busy /></div>
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-24">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">Workout in progress{session.lighter && ' · lighter session'}</p>
          <h1 className="truncate text-2xl font-bold">{session.title}</h1>
          <p className="text-sm text-muted"><Elapsed since={session.startedAt} /> · {totals.sets} sets · {Math.round(toDisplayWeight(totals.volume, unit, 0) ?? 0)} {wUnit} volume</p>
        </div>
        <Button onClick={() => setFinishOpen(true)}><Square className="fill-current" /> Finish</Button>
      </div>

      {/* Exercise strip */}
      <nav aria-label="Exercises" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        {exercises.map((x, i) => {
          const r = rows[x.exerciseId] ?? []
          const done = r.filter((s) => s.completed).length
          return (
            <button key={x.exerciseId} type="button" onClick={() => go(i)} aria-current={i === current}
              className={cn('shrink-0 rounded-xl border px-3 py-2 text-left text-xs', i === current ? 'border-primary bg-primary/10' : 'border-border bg-card', x.skipped && 'opacity-50')}>
              <span className="block max-w-32 truncate font-semibold">{byId.get(x.exerciseId)?.name ?? 'Exercise'}</span>
              <span className="text-muted">{x.skipped ? 'Skipped' : `${done}/${Math.max(r.length, x.targetSets)} sets`}</span>
            </button>
          )
        })}
        <button type="button" onClick={() => setPicker('add')} className="flex shrink-0 items-center gap-1 rounded-xl border border-dashed border-border px-3 py-2 text-xs text-muted hover:text-foreground">
          <Plus className="size-4" aria-hidden /> Add exercise
        </button>
      </nav>

      {!ex || !info ? (
        <Card className="text-center">
          <p className="font-semibold">No exercises yet</p>
          <p className="mt-1 text-sm text-muted">Add exercises from the library or create your own.</p>
          <Button className="mt-4" onClick={() => setPicker('add')}><Plus /> Add exercise</Button>
        </Card>
      ) : (
        <Card className="space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-muted">Exercise {current + 1} of {exercises.length} · {titleCase(info.primary_muscle)}</p>
              <h2 className="text-xl font-bold">{info.name}</h2>
              <p className="mt-0.5 text-sm text-muted">
                Target {ex.targetSets} × {ex.repMin}–{ex.repMax} {info.is_timed ? 'sec' : 'reps'}{ex.perSide ? ' each side' : ''} · rest {Math.round(ex.rest / 60 * 10) / 10} min
              </p>
              {ex.note && <p className="mt-1 text-xs text-warning">{ex.note}</p>}
            </div>
            <div className="flex shrink-0 gap-1">
              <Button size="icon-sm" variant="ghost" onClick={() => setShowInfo((s) => !s)} aria-label="Exercise instructions" aria-pressed={showInfo}><Info /></Button>
              <Button size="icon-sm" variant="ghost" onClick={() => setPicker('replace')} aria-label="Replace exercise"><Repeat /></Button>
              <Button size="icon-sm" variant="ghost" onClick={skip} aria-label={ex.skipped ? 'Unskip exercise' : 'Skip exercise'}>{ex.skipped ? <Undo2 /> : <SkipForward />}</Button>
            </div>
          </div>

          {showInfo && (
            <div className="space-y-3 rounded-xl bg-card-2 p-3 text-sm">
              {info.instructions.length > 0 && <div><p className="mb-1 font-semibold">How to</p><ol className="list-decimal space-y-1 pl-5 text-muted">{info.instructions.map((s, i) => <li key={i}>{s}</li>)}</ol></div>}
              {info.form_cues.length > 0 && <div><p className="mb-1 font-semibold">Form cues</p><ul className="list-disc space-y-1 pl-5 text-muted">{info.form_cues.map((s, i) => <li key={i}>{s}</li>)}</ul></div>}
              {info.common_mistakes.length > 0 && <div><p className="mb-1 font-semibold">Avoid</p><ul className="list-disc space-y-1 pl-5 text-muted">{info.common_mistakes.map((s, i) => <li key={i}>{s}</li>)}</ul></div>}
              <p className="text-xs text-muted">Stop the exercise if you feel sharp or joint pain.</p>
            </div>
          )}

          {/* Previous + recommendation */}
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-xl border border-border p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Previous workout</p>
              {prev ? (
                <>
                  <p className="mt-1 text-sm">{prev.sets.map((s) => `${toDisplayWeight(s.weight_kg, unit)}×${s.reps}`).join(', ')}</p>
                  <p className="text-xs text-muted">{prev.date}{prev.sets.some((s) => s.rir !== null) ? ` · RIR ${prev.sets.map((s) => s.rir ?? '–').join('/')}` : ''}</p>
                </>
              ) : <p className="mt-1 text-sm text-muted">First time — no history yet.</p>}
            </div>
            {advice && (
              <div className={cn('rounded-xl border p-3', advice.action === 'increase' ? 'border-primary/40 bg-primary/5' : advice.action === 'reduce' ? 'border-warning/40 bg-warning/5' : 'border-border')}>
                <p className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-muted">
                  {advice.action === 'increase' ? <TrendingUp className="size-3.5 text-primary" /> : advice.action === 'reduce' ? <ArrowDownRight className="size-3.5 text-warning" /> : <Minus className="size-3.5" />} Recommendation
                </p>
                <p className="mt-1 text-sm font-semibold">{advice.headline}</p>
                <p className="text-xs text-muted">{advice.detail}</p>
                {advice.suggestedWeightKg !== null && advice.action !== 'hold' && (
                  <Button size="sm" variant="secondary" className="mt-2" onClick={applySuggested}>Use {toDisplayWeight(advice.suggestedWeightKg, unit)} {wUnit}</Button>
                )}
              </div>
            )}
          </div>

          {/* Sets */}
          <div>
            <div className="grid grid-cols-[2rem_1fr_1fr_4.5rem_2.75rem] items-center gap-2 px-1 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">
              <span>Set</span><span>{wUnit}</span><span>{info.is_timed ? 'Sec' : 'Reps'}</span><span>RIR</span><span className="sr-only">Done</span>
            </div>
            <ul className="space-y-1.5">
              {exRows.map((row) => {
                const p = prev?.sets.find((s) => s.set_number === row.setNumber)
                return (
                  <li key={row.setNumber} className={cn('grid grid-cols-[2rem_1fr_1fr_4.5rem_2.75rem] items-center gap-2 rounded-xl p-1', row.completed && 'bg-secondary/10')}>
                    <span className="text-center text-sm font-bold">{row.setNumber}</span>
                    <input inputMode="decimal" type="number" step="0.5" min={0} aria-label={`Set ${row.setNumber} weight`}
                      className="h-11 w-full rounded-lg border border-border bg-card-2 px-2 text-center text-base font-semibold"
                      placeholder={p ? String(toDisplayWeight(p.weight_kg, unit)) : '0'} value={row.weight}
                      onChange={(e) => patchRow(ex.exerciseId, row.setNumber, { weight: e.target.value })} />
                    <input inputMode="numeric" type="number" min={0} aria-label={`Set ${row.setNumber} ${info.is_timed ? 'seconds' : 'reps'}`}
                      className="h-11 w-full rounded-lg border border-border bg-card-2 px-2 text-center text-base font-semibold"
                      placeholder={p ? String(p.reps) : `${ex.repMin}-${ex.repMax}`} value={row.reps}
                      onChange={(e) => patchRow(ex.exerciseId, row.setNumber, { reps: e.target.value })} />
                    <select aria-label={`Set ${row.setNumber} reps in reserve`} value={row.rir}
                      onChange={(e) => patchRow(ex.exerciseId, row.setNumber, { rir: e.target.value })}
                      className="h-11 w-full rounded-lg border border-border bg-card-2 px-1 text-center text-sm">
                      <option value="">–</option>{[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}{n === 5 ? '+' : ''}</option>)}
                    </select>
                    <button type="button" onClick={() => toggleComplete(row)} disabled={row.saving} aria-pressed={row.completed}
                      aria-label={row.completed ? `Mark set ${row.setNumber} not done` : `Complete set ${row.setNumber}`}
                      className={cn('grid h-11 w-full place-items-center rounded-lg border-2 transition-colors', row.completed ? 'border-secondary bg-secondary text-black' : 'border-border text-muted hover:border-primary', row.saving && 'animate-pulse')}>
                      <Check className="size-5" strokeWidth={3} aria-hidden />
                    </button>
                  </li>
                )
              })}
            </ul>
            <p className="mt-2 text-xs text-muted">RIR = reps in reserve: how many more good reps you could have done (0 = failure).</p>
            <div className="mt-3 flex gap-2">
              <Button variant="secondary" size="sm" onClick={addRow}><Plus /> Add set</Button>
              <Button variant="ghost" size="sm" onClick={removeLastRow} disabled={!exRows.length}><Trash2 /> Remove last set</Button>
            </div>
          </div>

          <div className="flex justify-between">
            <Button variant="ghost" onClick={() => go(current - 1)} disabled={current === 0}><ChevronLeft /> Previous</Button>
            <Button variant="ghost" onClick={() => go(current + 1)} disabled={current >= exercises.length - 1}>Next <ChevronRight /></Button>
          </div>
        </Card>
      )}

      <RestTimer defaultSeconds={ex?.rest ?? 90} />

      <ExercisePicker open={picker !== null} onOpenChange={(o) => !o && setPicker(null)} library={library} onPick={onPick}
        title={picker === 'replace' ? `Replace ${info?.name ?? 'exercise'}` : 'Add exercise'}
        suggestedSlugs={picker === 'replace' ? info?.alternatives ?? [] : []}
        excludeIds={exercises.map((x) => x.exerciseId)} />

      <FinishDialog open={finishOpen} onOpenChange={setFinishOpen} sessionId={session.id} completedSets={totals.sets}
        onDone={(id) => { store.clear(session.id); router.push(`/workouts/history/${id}`); router.refresh() }}
        onDiscard={() => { store.clear(session.id); router.refresh() }} />
    </div>
  )
}

function Elapsed({ since }: { since: string }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  return <span>{formatDuration((now - new Date(since).getTime()) / 1000)}</span>
}

function RestTimer({ defaultSeconds }: { defaultSeconds: number }) {
  const { rest, startRest, pauseRest, resumeRest, addRest, stopRest } = useWorkoutStore()
  const [now, setNow] = useState(() => Date.now())
  const running = rest.endsAt !== null
  const remaining = running ? Math.max(0, Math.ceil(((rest.endsAt ?? 0) - now) / 1000)) : rest.pausedRemaining !== null ? Math.ceil(rest.pausedRemaining / 1000) : 0
  const active = running || rest.pausedRemaining !== null

  useEffect(() => {
    if (!running) return
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [running])

  useEffect(() => {
    if (running && remaining === 0) {
      stopRest()
      if ('vibrate' in navigator) navigator.vibrate?.([200, 100, 200])
      toast.success('Rest over — next set!')
    }
  }, [running, remaining, stopRest])

  return (
    <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 px-4 lg:bottom-6 lg:left-[260px]">
      <div className="mx-auto flex max-w-2xl items-center gap-3 rounded-2xl border border-border bg-card/95 p-3 shadow-2xl backdrop-blur">
        <Timer className={cn('size-5 shrink-0', active ? 'text-primary' : 'text-muted')} aria-hidden />
        <div className="min-w-0 flex-1" aria-live="polite">
          <p className="text-xs text-muted">Rest timer</p>
          <p className="text-lg font-bold tabular-nums">{active ? `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}` : `${Math.floor(defaultSeconds / 60)}:${String(defaultSeconds % 60).padStart(2, '0')}`}</p>
        </div>
        {active ? (
          <>
            <Button size="sm" variant="secondary" onClick={() => addRest(15)}>+15s</Button>
            {running
              ? <Button size="icon-sm" variant="secondary" onClick={pauseRest} aria-label="Pause rest timer"><Pause /></Button>
              : <Button size="icon-sm" variant="secondary" onClick={resumeRest} aria-label="Resume rest timer"><Play /></Button>}
            <Button size="icon-sm" variant="ghost" onClick={stopRest} aria-label="Stop rest timer"><X /></Button>
          </>
        ) : (
          <Button size="sm" variant="secondary" onClick={() => { setNow(Date.now()); startRest(defaultSeconds) }}><Play /> Start rest</Button>
        )}
      </div>
    </div>
  )
}

function FinishDialog({ open, onOpenChange, sessionId, completedSets, onDone, onDiscard }: {
  open: boolean; onOpenChange: (o: boolean) => void; sessionId: string; completedSets: number; onDone: (id: string) => void; onDiscard: () => void
}) {
  const [rpe, setRpe] = useState('7')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Finish workout" description={completedSets ? `${completedSets} completed sets will be saved.` : 'No sets completed yet.'}>
        <div className="space-y-4">
          <Field label="How hard was this session? (1 = very easy, 10 = maximal)" htmlFor="rpe">
            <NativeSelect id="rpe" value={rpe} onChange={(e) => setRpe(e.target.value)}>
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}{n === 7 ? ' — challenging, a few reps left' : n === 10 ? ' — absolute max' : n <= 3 ? ' — easy' : ''}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Notes (optional)" htmlFor="notes"><Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Energy, pain-free?, technique notes…" /></Field>
          <Button className="w-full" size="lg" loading={saving} disabled={!completedSets} onClick={async () => {
            setSaving(true)
            const res = await runAction(() => finishWorkout({ session_id: sessionId, perceived_difficulty: Number(rpe), notes }))
            setSaving(false)
            if (res.ok && res.data) onDone(res.data.id)
          }}><Check /> Save workout</Button>
          {confirmDiscard ? (
            <div className="flex gap-2">
              <Button variant="destructive" className="flex-1" onClick={async () => {
                const res = await runAction(() => discardWorkout(sessionId))
                if (res.ok) onDiscard()
              }}>Yes, discard everything</Button>
              <Button variant="ghost" onClick={() => setConfirmDiscard(false)}>Cancel</Button>
            </div>
          ) : (
            <Button variant="ghost" className="w-full text-danger" onClick={() => setConfirmDiscard(true)}><Trash2 /> Discard workout</Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
