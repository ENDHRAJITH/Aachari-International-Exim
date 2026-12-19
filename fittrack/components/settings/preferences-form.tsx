'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/input'
import { ChipGroup } from '@/components/forms/unit-inputs'
import { updatePreferences } from '@/lib/actions/profile'
import { runAction } from '@/lib/client/action'
import type { Profile, Theme, UnitSystem } from '@/lib/types'

export function PreferencesForm({ profile, suggestedWater }: { profile: Profile; suggestedWater: number }) {
  const [unit, setUnit] = useState<UnitSystem>(profile.unit_system)
  const [theme, setTheme] = useState<Theme>(profile.theme)
  const [water, setWater] = useState(String(profile.water_target_ml))
  const [sleep, setSleep] = useState(String(profile.sleep_target_hours))
  const [steps, setSteps] = useState(String(profile.step_target))
  const [busy, setBusy] = useState(false)
  return (
    <form className="space-y-4" onSubmit={async (e) => {
      e.preventDefault()
      setBusy(true)
      await runAction(() => updatePreferences({ unit_system: unit, theme, water_target_ml: water, sleep_target_hours: sleep, step_target: steps }))
      setBusy(false)
    }}>
      <div><p className="mb-1.5 text-sm font-medium">Units</p>
        <ChipGroup label="Units" value={[unit]} onChange={([x]) => setUnit(x)} options={[{ value: 'metric', label: 'Metric (kg, cm)' }, { value: 'imperial', label: 'Imperial (lb, ft/in)' }]} /></div>
      <div><p className="mb-1.5 text-sm font-medium">Theme</p>
        <ChipGroup label="Theme" value={[theme]} onChange={([x]) => setTheme(x)} options={[{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }, { value: 'system', label: 'System' }]} /></div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Water goal (ml)" htmlFor="pr-w" hint={`Suggested ~${suggestedWater} ml for your weight`}><Input id="pr-w" type="number" min={500} max={8000} step={50} value={water} onChange={(e) => setWater(e.target.value)} /></Field>
        <Field label="Sleep goal (hours)" htmlFor="pr-s"><Input id="pr-s" type="number" min={4} max={12} step={0.5} value={sleep} onChange={(e) => setSleep(e.target.value)} /></Field>
        <Field label="Daily step goal" htmlFor="pr-st"><Input id="pr-st" type="number" min={0} max={50000} step={500} value={steps} onChange={(e) => setSteps(e.target.value)} /></Field>
      </div>
      <Button type="submit" loading={busy}>Save preferences</Button>
    </form>
  )
}
