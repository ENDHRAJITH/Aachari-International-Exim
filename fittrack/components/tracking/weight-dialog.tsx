'use client'
import { useState } from 'react'
import { Scale } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog'
import { Field, Input } from '@/components/ui/input'
import { WeightInput } from '@/components/forms/unit-inputs'
import { addMeasurement } from '@/lib/actions/tracking'
import { runAction } from '@/lib/client/action'
import type { UnitSystem } from '@/lib/types'

export function RecordWeightDialog({ today, unit, lastKg, trigger }: { today: string; unit: UnitSystem; lastKg?: number | null; trigger?: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const [kg, setKg] = useState<number | undefined>(lastKg ?? undefined)
  const [date, setDate] = useState(today)
  const [saving, setSaving] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="secondary" className="h-auto flex-col gap-1.5 py-3">
            <Scale className="!size-5 text-primary" aria-hidden /> Record weight
            <span className="text-[11px] font-normal text-muted">Weigh-in</span>
          </Button>
        )}
      </DialogTrigger>
      <DialogContent title="Record body weight" description="Weigh at the same time of day (e.g. morning, after the toilet) for comparable numbers.">
        <form className="space-y-4" onSubmit={async (e) => {
          e.preventDefault()
          if (!kg) return
          setSaving(true)
          const res = await runAction(() => addMeasurement({ measured_on: date, weight_kg: kg }))
          setSaving(false)
          if (res.ok) setOpen(false)
        }}>
          <Field label="Weight" htmlFor="w"><WeightInput id="w" unit={unit} valueKg={kg} onChange={setKg} /></Field>
          <Field label="Date" htmlFor="wd"><Input id="wd" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Button type="submit" className="w-full" loading={saving} disabled={!kg}>Save weight</Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
