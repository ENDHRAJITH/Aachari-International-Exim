'use client'
import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { ArrowLeft, ArrowRight, Check, Info } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field, Input, NativeSelect } from '@/components/ui/input'
import { ProgressBar } from '@/components/ui/progress'
import { ChipGroup, HeightInput, UnitToggle, WeightInput } from '@/components/forms/unit-inputs'
import { onboardingSchema } from '@/lib/validation'
import { ACTIVITY_MULTIPLIERS, bmiCategory, calculateTargets, GOALS } from '@/lib/fitness/calculations'
import { completeOnboarding } from '@/lib/actions/profile'
import { runAction } from '@/lib/client/action'
import { DAY_SHORT } from '@/lib/dates'
import type { Goal } from '@/lib/types'

type In = z.input<typeof onboardingSchema>
type Out = z.output<typeof onboardingSchema>

const STEPS = ['About you', 'Goal & training', 'Diet & limits', 'Your plan'] as const
const STEP_FIELDS: (keyof In)[][] = [
  ['full_name', 'age', 'height_cm', 'weight_kg', 'gender'],
  ['goal', 'experience_level', 'activity_level', 'training_days', 'equipment'],
  ['diet_preference', 'injuries', 'protein_per_kg'],
  [],
]

export function OnboardingWizard({ defaultName }: { defaultName: string }) {
  const router = useRouter()
  const [step, setStep] = useState(0)
  const form = useForm<In, unknown, Out>({
    resolver: zodResolver(onboardingSchema),
    // Pre-filled with the starting profile; every value is editable.
    defaultValues: {
      full_name: defaultName, age: 21, height_cm: 182, weight_kg: 79, gender: 'male', activity_level: 'moderate',
      experience_level: 'beginner', diet_preference: 'both', equipment: 'full_gym', injuries: [], goal: 'recomp',
      protein_per_kg: 1.8, training_days: [1, 2, 3, 4, 5], unit_system: 'metric',
    },
    mode: 'onTouched',
  })
  const v = useWatch({ control: form.control }) as In
  const { errors, isSubmitting } = form.formState
  const unit = (v.unit_system ?? 'metric') as 'metric' | 'imperial'

  const preview = useMemo(() => {
    const age = Number(v.age), h = Number(v.height_cm), w = Number(v.weight_kg)
    if (!age || !h || !w || !v.goal || !v.activity_level) return null
    return calculateTargets({ weightKg: w, heightCm: h, age, gender: v.gender ?? null, activity: v.activity_level, goal: v.goal, proteinPerKg: Number(v.protein_per_kg) || 1.8 })
  }, [v.age, v.height_cm, v.weight_kg, v.gender, v.activity_level, v.goal, v.protein_per_kg])

  async function next() {
    const ok = await form.trigger(STEP_FIELDS[step] as never)
    if (ok) setStep((s) => Math.min(s + 1, STEPS.length - 1))
  }

  const onSubmit = form.handleSubmit(async (values) => {
    const res = await runAction(() => completeOnboarding(values), { success: 'Your personalised plan is ready!' })
    if (res.ok) { router.push('/dashboard'); router.refresh() }
  })

  return (
    <form onSubmit={onSubmit} noValidate>
      <p className="text-sm text-muted">Step {step + 1} of {STEPS.length}</p>
      <h1 className="mt-1 text-2xl font-bold">{STEPS[step]}</h1>
      <ProgressBar value={((step + 1) / STEPS.length) * 100} className="mb-6 mt-3" label="Onboarding progress" />

      <Card className="space-y-5">
        {step === 0 && (
          <>
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-muted">We use these to estimate your energy needs.</p>
              <UnitToggle value={unit} onChange={(u) => form.setValue('unit_system', u)} />
            </div>
            <Field label="Name" htmlFor="full_name"><Input id="full_name" {...form.register('full_name')} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Age" htmlFor="age" error={errors.age?.message}>
                <Input id="age" type="number" inputMode="numeric" aria-invalid={!!errors.age} {...form.register('age')} />
              </Field>
              <Field label="Gender" htmlFor="gender" error={errors.gender?.message} hint="Used only for the BMR formula">
                <NativeSelect id="gender" {...form.register('gender')}>
                  <option value="male">Male</option><option value="female">Female</option><option value="other">Prefer not to say</option>
                </NativeSelect>
              </Field>
              <Field label="Height" htmlFor="height" error={errors.height_cm?.message}>
                <HeightInput key={`h-${unit}`} id="height" unit={unit} valueCm={Number(v.height_cm) || undefined} invalid={!!errors.height_cm}
                  onChange={(cm) => form.setValue('height_cm', cm as number, { shouldValidate: true })} />
              </Field>
              <Field label="Body weight" htmlFor="weight" error={errors.weight_kg?.message}>
                <WeightInput id="weight" unit={unit} valueKg={Number(v.weight_kg) || undefined} invalid={!!errors.weight_kg}
                  onChange={(kg) => form.setValue('weight_kg', kg as number, { shouldValidate: true })} />
              </Field>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <Field label="Primary goal" error={errors.goal?.message}>
              <div className="grid gap-2 sm:grid-cols-2">
                {(Object.keys(GOALS) as Goal[]).map((g) => (
                  <button type="button" key={g} onClick={() => form.setValue('goal', g)} aria-pressed={v.goal === g}
                    className={`rounded-xl border p-3 text-left ${v.goal === g ? 'border-primary bg-primary/10' : 'border-border bg-card-2'}`}>
                    <p className="font-semibold">{GOALS[g].label}</p>
                    <p className="mt-0.5 text-xs text-muted">{GOALS[g].description}</p>
                  </button>
                ))}
              </div>
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Training experience" htmlFor="exp">
                <NativeSelect id="exp" {...form.register('experience_level')}>
                  <option value="beginner">Beginner (under 1 year)</option>
                  <option value="intermediate">Intermediate (1–3 years)</option>
                  <option value="advanced">Advanced (3+ years)</option>
                </NativeSelect>
              </Field>
              <Field label="Activity level" htmlFor="act">
                <NativeSelect id="act" {...form.register('activity_level')}>
                  {Object.entries(ACTIVITY_MULTIPLIERS).map(([k, a]) => <option key={k} value={k}>{a.label} — {a.hint}</option>)}
                </NativeSelect>
              </Field>
            </div>
            <Field label="Training days" error={errors.training_days?.message} hint="Days not selected become rest days (default: Saturday & Sunday).">
              <ChipGroup label="Training days" multiple value={(v.training_days ?? []) as number[]}
                onChange={(d) => form.setValue('training_days', d, { shouldValidate: true })}
                options={[1, 2, 3, 4, 5, 6, 0].map((d) => ({ value: d, label: DAY_SHORT[d] }))} />
            </Field>
            <Field label="Equipment available">
              <ChipGroup label="Equipment" value={[v.equipment ?? 'full_gym']} onChange={([e]) => form.setValue('equipment', e)}
                options={[{ value: 'full_gym', label: 'Full gym' }, { value: 'dumbbells_only', label: 'Dumbbells only' }, { value: 'bodyweight', label: 'Bodyweight only' }]} />
            </Field>
          </>
        )}

        {step === 2 && (
          <>
            <Field label="Diet preference">
              <ChipGroup label="Diet" value={[v.diet_preference ?? 'both']} onChange={([d]) => form.setValue('diet_preference', d)}
                options={[{ value: 'both', label: 'Veg + non-veg' }, { value: 'vegetarian', label: 'Vegetarian' }, { value: 'eggetarian', label: 'Eggetarian' }, { value: 'non_vegetarian', label: 'Non-vegetarian' }]} />
            </Field>
            <Field label="Injuries or joints to protect" hint="We'll swap exercises that load these areas where an alternative exists.">
              <ChipGroup label="Injuries" multiple value={(v.injuries ?? []) as string[]} onChange={(i) => form.setValue('injuries', i as Out['injuries'])}
                options={[{ value: 'shoulder', label: 'Shoulder' }, { value: 'lower_back', label: 'Lower back' }, { value: 'knee', label: 'Knee' }, { value: 'elbow', label: 'Elbow' }, { value: 'wrist', label: 'Wrist' }]} />
            </Field>
            <Field label={`Protein target: ${Number(v.protein_per_kg).toFixed(1)} g per kg`} htmlFor="ppk" hint="1.6–2.0 g/kg/day is a common evidence-based range for people who lift.">
              <input id="ppk" type="range" min={1.6} max={2.0} step={0.1} className="w-full accent-[var(--primary)]"
                value={Number(v.protein_per_kg)} onChange={(e) => form.setValue('protein_per_kg', Number(e.target.value))} />
            </Field>
          </>
        )}

        {step === 3 && preview && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Metric label="BMI" value={preview.bmi.toFixed(1)} sub={bmiCategory(preview.bmi)} />
              <Metric label="BMR" value={`${preview.bmr}`} sub="kcal at rest" />
              <Metric label="Est. TDEE" value={`${preview.tdee}`} sub="kcal/day" />
              <Metric label="Calorie target" value={`${preview.calories}`} sub={GOALS[v.goal as Goal].label} highlight />
              <Metric label="Protein" value={`${preview.protein_g} g`} sub={`${Number(v.protein_per_kg).toFixed(1)} g/kg`} />
              <Metric label="Carbs / Fat" value={`${preview.carbs_g} / ${preview.fat_g} g`} sub={`Fibre ${preview.fibre_g} g`} />
            </div>
            <p className="text-sm text-muted">
              Your 5-day plan: Chest + Triceps, Back + Biceps, Legs + Calves, Shoulders + Arms, and Upper + Lower accessories on your chosen days, with rest days for recovery.
              {v.experience_level === 'beginner' && ' Accessory volume is slightly reduced for beginners.'}
              {(v.injuries?.length ?? 0) > 0 && ' Exercises that stress your listed joints are swapped where possible.'}
              {' '}Everything can be edited later.
            </p>
            <p className="flex gap-2 rounded-xl bg-info/10 p-3 text-xs text-info"><Info className="size-4 shrink-0" aria-hidden />
              These numbers are estimates from standard formulas, not medical advice. Adjust them based on 2–3 weeks of real progress, and consult a professional if you have a medical condition.</p>
          </div>
        )}
      </Card>

      <div className="mt-5 flex justify-between gap-3">
        <Button type="button" variant="ghost" onClick={() => setStep((s) => s - 1)} disabled={step === 0}><ArrowLeft /> Back</Button>
        {step < STEPS.length - 1
          ? <Button type="button" onClick={next}>Continue <ArrowRight /></Button>
          : <Button type="submit" loading={isSubmitting}><Check /> Create my plan</Button>}
      </div>
    </form>
  )
}

function Metric({ label, value, sub, highlight }: { label: string; value: string; sub?: string; highlight?: boolean }) {
  return (
    <div className={`rounded-xl border p-3 ${highlight ? 'border-primary/50 bg-primary/10' : 'border-border bg-card-2'}`}>
      <p className="text-xs uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 text-xl font-bold">{value}</p>
      {sub && <p className="text-xs text-muted">{sub}</p>}
    </div>
  )
}
