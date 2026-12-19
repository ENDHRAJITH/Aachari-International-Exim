'use client'
import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { cmToFeetInches, feetInchesToCm, fromDisplayLength, fromDisplayWeight, toDisplayLength, toDisplayWeight } from '@/lib/fitness/units'
import type { UnitSystem } from '@/lib/types'

/** Edits a metric value (kg) while showing the user's unit. Emits kg (or undefined when empty). */
export function WeightInput({ id, valueKg, unit, onChange, invalid, placeholder }: { id?: string; valueKg: number | undefined | null; unit: UnitSystem; onChange: (kg: number | undefined) => void; invalid?: boolean; placeholder?: string }) {
  const [text, setText] = useState(() => (valueKg ? String(toDisplayWeight(valueKg, unit)) : ''))
  const [lastUnit, setLastUnit] = useState(unit)
  if (lastUnit !== unit) {
    setLastUnit(unit)
    setText(valueKg ? String(toDisplayWeight(valueKg, unit)) : '')
  }
  return (
    <div className="relative">
      <Input id={id} inputMode="decimal" type="number" step="0.1" value={text} placeholder={placeholder} aria-invalid={invalid}
        onChange={(e) => {
          setText(e.target.value)
          const n = parseFloat(e.target.value)
          onChange(Number.isFinite(n) ? Math.round(fromDisplayWeight(n, unit) * 10) / 10 : undefined)
        }} className="pr-10" />
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">{unit === 'imperial' ? 'lb' : 'kg'}</span>
    </div>
  )
}

/** Generic length (cm / in) input for body measurements. */
export function LengthInput({ id, valueCm, unit, onChange, invalid, placeholder }: { id?: string; valueCm: number | undefined | null; unit: UnitSystem; onChange: (cm: number | undefined) => void; invalid?: boolean; placeholder?: string }) {
  const [text, setText] = useState(() => (valueCm ? String(toDisplayLength(valueCm, unit)) : ''))
  return (
    <div className="relative">
      <Input id={id} inputMode="decimal" type="number" step="0.1" value={text} placeholder={placeholder} aria-invalid={invalid}
        onChange={(e) => {
          setText(e.target.value)
          const n = parseFloat(e.target.value)
          onChange(Number.isFinite(n) ? Math.round(fromDisplayLength(n, unit) * 10) / 10 : undefined)
        }} className="pr-10" />
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">{unit === 'imperial' ? 'in' : 'cm'}</span>
    </div>
  )
}

/** Height: cm, or feet + inches in imperial. */
export function HeightInput({ id, valueCm, unit, onChange, invalid }: { id?: string; valueCm: number | undefined | null; unit: UnitSystem; onChange: (cm: number | undefined) => void; invalid?: boolean }) {
  const init = valueCm ? cmToFeetInches(valueCm) : { feet: 0, inches: 0 }
  const [ft, setFt] = useState(valueCm ? String(init.feet) : '')
  const [inch, setInch] = useState(valueCm ? String(init.inches) : '')
  const [cm, setCm] = useState(valueCm ? String(Math.round(valueCm)) : '')

  if (unit === 'imperial') {
    const emit = (f: string, i: string) => {
      const fn = parseFloat(f)
      const inn = parseFloat(i || '0')
      onChange(Number.isFinite(fn) ? Math.round(feetInchesToCm(fn, Number.isFinite(inn) ? inn : 0) * 10) / 10 : undefined)
    }
    return (
      <div className="grid grid-cols-2 gap-2">
        <div className="relative">
          <Input id={id} inputMode="numeric" type="number" value={ft} aria-invalid={invalid} aria-label="Feet" onChange={(e) => { setFt(e.target.value); emit(e.target.value, inch) }} className="pr-9" />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">ft</span>
        </div>
        <div className="relative">
          <Input inputMode="numeric" type="number" value={inch} aria-invalid={invalid} aria-label="Inches" onChange={(e) => { setInch(e.target.value); emit(ft, e.target.value) }} className="pr-9" />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">in</span>
        </div>
      </div>
    )
  }
  return (
    <div className="relative">
      <Input id={id} inputMode="decimal" type="number" step="0.5" value={cm} aria-invalid={invalid}
        onChange={(e) => { setCm(e.target.value); const n = parseFloat(e.target.value); onChange(Number.isFinite(n) ? n : undefined) }} className="pr-10" />
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">cm</span>
    </div>
  )
}

export function UnitToggle({ value, onChange }: { value: UnitSystem; onChange: (u: UnitSystem) => void }) {
  return (
    <div role="radiogroup" aria-label="Units" className="inline-flex rounded-xl bg-card-2 p-1 text-sm">
      {(['metric', 'imperial'] as const).map((u) => (
        <button key={u} type="button" role="radio" aria-checked={value === u} onClick={() => onChange(u)}
          className={`rounded-lg px-3 py-1.5 font-medium ${value === u ? 'bg-card text-foreground' : 'text-muted'}`}>
          {u === 'metric' ? 'kg / cm' : 'lb / ft-in'}
        </button>
      ))}
    </div>
  )
}

export function ChipGroup<T extends string | number>({ options, value, onChange, multiple, label }: {
  options: { value: T; label: string }[]; value: T[]; onChange: (v: T[]) => void; multiple?: boolean; label: string
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = value.includes(o.value)
        return (
          <button key={String(o.value)} type="button" aria-pressed={on}
            onClick={() => onChange(multiple ? (on ? value.filter((x) => x !== o.value) : [...value, o.value]) : [o.value])}
            className={`rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${on ? 'border-primary bg-primary/15 text-primary' : 'border-border bg-card-2 text-muted hover:text-foreground'}`}>
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
