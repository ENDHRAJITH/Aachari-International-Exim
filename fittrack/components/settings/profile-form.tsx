'use client'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Field, Input, NativeSelect } from '@/components/ui/input'
import { ChipGroup, HeightInput, WeightInput } from '@/components/forms/unit-inputs'
import { INJURIES, profileSchema } from '@/lib/validation'
import { ACTIVITY_MULTIPLIERS } from '@/lib/fitness/calculations'
import { updateProfile } from '@/lib/actions/profile'
import { runAction } from '@/lib/client/action'
import { titleCase } from '@/lib/utils'
import type { Profile } from '@/lib/types'

type In = z.input<typeof profileSchema>
type Out = z.output<typeof profileSchema>

export function ProfileForm({ profile }: { profile: Profile }) {
  const unit = profile.unit_system
  const form = useForm<In, unknown, Out>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      full_name: profile.full_name ?? '', age: profile.age ?? 21, height_cm: profile.height_cm ?? undefined, weight_kg: profile.weight_kg ?? undefined,
      gender: profile.gender ?? 'male', activity_level: profile.activity_level, experience_level: profile.experience_level,
      diet_preference: profile.diet_preference, equipment: profile.equipment, injuries: profile.injuries,
    },
  })
  const v = useWatch({ control: form.control }) as In
  const { errors, isSubmitting, isDirty } = form.formState

  return (
    <form noValidate className="space-y-4" onSubmit={form.handleSubmit(async (values) => {
      const res = await runAction(() => updateProfile(values))
      if (res.ok) form.reset(values)
    })}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name" htmlFor="p-name" error={errors.full_name?.message}><Input id="p-name" {...form.register('full_name')} /></Field>
        <Field label="Age" htmlFor="p-age" error={errors.age?.message}><Input id="p-age" type="number" inputMode="numeric" {...form.register('age')} /></Field>
        <Field label="Height" htmlFor="p-h" error={errors.height_cm?.message}>
          <HeightInput id="p-h" unit={unit} valueCm={v.height_cm as number} onChange={(cm) => form.setValue('height_cm', cm as number, { shouldDirty: true, shouldValidate: true })} invalid={!!errors.height_cm} />
        </Field>
        <Field label="Weight" htmlFor="p-w" error={errors.weight_kg?.message} hint="Logging a weigh-in on Progress also updates this.">
          <WeightInput id="p-w" unit={unit} valueKg={v.weight_kg as number} onChange={(kg) => form.setValue('weight_kg', kg as number, { shouldDirty: true, shouldValidate: true })} invalid={!!errors.weight_kg} />
        </Field>
        <Field label="Sex (for BMR formula)" htmlFor="p-g">
          <NativeSelect id="p-g" {...form.register('gender')}><option value="male">Male</option><option value="female">Female</option><option value="other">Other / prefer not to say</option></NativeSelect>
        </Field>
        <Field label="Activity level" htmlFor="p-act">
          <NativeSelect id="p-act" {...form.register('activity_level')}>
            {Object.entries(ACTIVITY_MULTIPLIERS).map(([k, a]) => <option key={k} value={k}>{a.label} — {a.hint}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Experience" htmlFor="p-exp">
          <NativeSelect id="p-exp" {...form.register('experience_level')}><option value="beginner">Beginner (&lt; 1 year)</option><option value="intermediate">Intermediate (1–3 years)</option><option value="advanced">Advanced (3+ years)</option></NativeSelect>
        </Field>
        <Field label="Diet" htmlFor="p-diet">
          <NativeSelect id="p-diet" {...form.register('diet_preference')}><option value="both">Veg + non-veg</option><option value="vegetarian">Vegetarian</option><option value="eggetarian">Eggetarian</option><option value="non_vegetarian">Non-vegetarian</option></NativeSelect>
        </Field>
        <Field label="Equipment" htmlFor="p-eq">
          <NativeSelect id="p-eq" {...form.register('equipment')}><option value="full_gym">Full gym</option><option value="dumbbells_only">Dumbbells only</option><option value="bodyweight">Bodyweight only</option></NativeSelect>
        </Field>
      </div>
      <div>
        <p className="mb-1.5 text-sm font-medium">Injuries or areas to protect</p>
        <ChipGroup label="Injuries" multiple value={(v.injuries ?? []) as string[]} onChange={(i) => form.setValue('injuries', i as Out['injuries'], { shouldDirty: true })}
          options={INJURIES.map((i) => ({ value: i, label: titleCase(i) }))} />
        <p className="mt-1.5 text-xs text-muted">Equipment, experience and injury changes apply to your plan when you rebuild it in Settings, or swap exercises in the planner.</p>
      </div>
      <Button type="submit" loading={isSubmitting} disabled={!isDirty}>Save profile</Button>
    </form>
  )
}
