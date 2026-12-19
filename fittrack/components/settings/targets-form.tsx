'use client'
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Field, Input, NativeSelect } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { calculateTargets, GOALS } from '@/lib/fitness/calculations'
import { updateTargets } from '@/lib/actions/profile'
import { runAction } from '@/lib/client/action'
import type { Goal, Profile, UserGoal } from '@/lib/types'

export function TargetsForm({ profile, goal }: { profile: Profile; goal: UserGoal | null }) {
  const [g, setG] = useState<Goal>(goal?.goal ?? 'recomp')
  const [ppk, setPpk] = useState(String(goal?.protein_per_kg ?? 1.8))
  const [custom, setCustom] = useState(goal?.is_custom ?? false)
  const [cal, setCal] = useState(String(goal?.calorie_target ?? ''))
  const [p, setP] = useState(String(goal?.protein_g ?? ''))
  const [c, setC] = useState(String(goal?.carbs_g ?? ''))
  const [f, setF] = useState(String(goal?.fat_g ?? ''))
  const [busy, setBusy] = useState(false)

  const calc = useMemo(() => profile.age && profile.height_cm && profile.weight_kg
    ? calculateTargets({ weightKg: profile.weight_kg, heightCm: profile.height_cm, age: profile.age, gender: profile.gender, activity: profile.activity_level, goal: g, proteinPerKg: Number(ppk) || 1.8 })
    : null, [profile, g, ppk])

  return (
    <form className="space-y-4" onSubmit={async (e) => {
      e.preventDefault()
      setBusy(true)
      await runAction(() => updateTargets({ goal: g, protein_per_kg: ppk, custom, calorie_target: custom ? cal : '', protein_g: custom ? p : '', carbs_g: custom ? c : '', fat_g: custom ? f : '' }))
      setBusy(false)
    }}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Goal" htmlFor="t-goal">
          <NativeSelect id="t-goal" value={g} onChange={(e) => setG(e.target.value as Goal)}>
            {Object.entries(GOALS).map(([k, x]) => <option key={k} value={k}>{x.label}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Protein (g per kg body weight)" htmlFor="t-ppk" hint="1.6–2.0 g/kg is a well-supported range for muscle gain.">
          <Input id="t-ppk" type="number" step={0.1} min={1.2} max={2.4} value={ppk} onChange={(e) => setPpk(e.target.value)} />
        </Field>
      </div>
      <p className="text-xs text-muted">{GOALS[g].description}</p>
      {calc && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[['Calories', `${calc.calories} kcal`], ['Protein', `${calc.protein_g} g`], ['Carbs', `${calc.carbs_g} g`], ['Fat', `${calc.fat_g} g`]].map(([l, x]) => (
            <div key={l} className="rounded-xl bg-card-2 p-3"><p className="text-xs text-muted">Calculated {l.toLowerCase()}</p><p className="font-semibold">{x}</p></div>
          ))}
        </div>
      )}
      <label className="flex items-center justify-between rounded-xl bg-card-2 p-3 text-sm">
        <span>Set my own targets<span className="block text-xs text-muted">Custom targets won&apos;t be recalculated when your weight changes.</span></span>
        <Switch checked={custom} onCheckedChange={setCustom} aria-label="Custom targets" />
      </label>
      {custom && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field label="Calories" htmlFor="t-cal"><Input id="t-cal" type="number" min={1200} max={6000} value={cal} onChange={(e) => setCal(e.target.value)} placeholder={String(calc?.calories ?? '')} /></Field>
          <Field label="Protein g" htmlFor="t-p"><Input id="t-p" type="number" min={30} max={400} value={p} onChange={(e) => setP(e.target.value)} placeholder={String(calc?.protein_g ?? '')} /></Field>
          <Field label="Carbs g" htmlFor="t-c"><Input id="t-c" type="number" min={0} max={900} value={c} onChange={(e) => setC(e.target.value)} placeholder={String(calc?.carbs_g ?? '')} /></Field>
          <Field label="Fat g" htmlFor="t-f"><Input id="t-f" type="number" min={20} max={300} value={f} onChange={(e) => setF(e.target.value)} placeholder={String(calc?.fat_g ?? '')} /></Field>
        </div>
      )}
      <Button type="submit" loading={busy}>Save targets</Button>
    </form>
  )
}
