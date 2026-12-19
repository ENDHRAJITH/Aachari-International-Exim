'use client'
import { useState, useTransition } from 'react'
import { Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field, Input, Textarea } from '@/components/ui/input'
import { LengthInput, WeightInput } from '@/components/forms/unit-inputs'
import { addMeasurement, deleteMeasurement } from '@/lib/actions/tracking'
import { runAction } from '@/lib/client/action'
import type { UnitSystem } from '@/lib/types'

type Key = 'waist_cm' | 'chest_cm' | 'arms_cm' | 'thigh_cm' | 'hip_cm'
const LENGTHS: [Key, string][] = [['waist_cm', 'Waist (at navel)'], ['chest_cm', 'Chest'], ['arms_cm', 'Arm (flexed)'], ['thigh_cm', 'Thigh'], ['hip_cm', 'Hip']]

export function MeasurementForm({ today, unit }: { today: string; unit: UnitSystem; lastWeightKg?: number | null }) {
  const [date, setDate] = useState(today)
  const [weight, setWeight] = useState<number | undefined>()
  const [vals, setVals] = useState<Partial<Record<Key, number>>>({})
  const [bf, setBf] = useState('')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [formKey, setFormKey] = useState(0)

  return (
    <form key={formKey} className="space-y-3" onSubmit={async (e) => {
      e.preventDefault()
      setBusy(true)
      const res = await runAction(() => addMeasurement({ measured_on: date, weight_kg: weight, ...vals, body_fat_pct: bf === '' ? undefined : bf, notes }))
      setBusy(false)
      if (res.ok) { setWeight(undefined); setVals({}); setBf(''); setNotes(''); setFormKey((k) => k + 1) }
    }}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date" htmlFor="m-date"><Input id="m-date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Body weight" htmlFor="m-w"><WeightInput id="m-w" unit={unit} valueKg={weight} onChange={setWeight} /></Field>
        {LENGTHS.map(([k, l]) => (
          <Field key={k} label={l} htmlFor={`m-${k}`}><LengthInput id={`m-${k}`} unit={unit} valueCm={vals[k]} onChange={(v) => setVals((s) => ({ ...s, [k]: v }))} /></Field>
        ))}
        <Field label="Body fat % (optional)" htmlFor="m-bf" hint="Only from a real measurement (DEXA, calipers, scale)">
          <Input id="m-bf" type="number" step="0.1" min={2} max={70} value={bf} onChange={(e) => setBf(e.target.value)} />
        </Field>
      </div>
      <Field label="Notes" htmlFor="m-notes"><Textarea id="m-notes" rows={2} maxLength={300} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      <Button type="submit" className="w-full" loading={busy}>Save measurements</Button>
    </form>
  )
}

export function DeleteMeasurementButton({ id }: { id: string }) {
  const [pending, start] = useTransition()
  return (
    <Button size="icon-sm" variant="ghost" className="text-danger" aria-label="Delete measurement" loading={pending}
      onClick={() => { if (window.confirm('Delete this entry?')) start(async () => { await runAction(() => deleteMeasurement(id)) }) }}><Trash2 /></Button>
  )
}
