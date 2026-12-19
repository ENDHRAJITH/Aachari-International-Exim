'use client'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Field, Input, NativeSelect } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { foodItemSchema } from '@/lib/validation'
import { createFood, updateFood } from '@/lib/actions/nutrition'
import { runAction } from '@/lib/client/action'
import { FOOD_CATEGORIES, type FoodItem } from '@/lib/types'
import { titleCase } from '@/lib/utils'

type In = z.input<typeof foodItemSchema>
type Out = z.output<typeof foodItemSchema>

export function FoodForm({ food, onDone }: { food?: FoodItem; onDone: (id?: string) => void }) {
  const isShared = food && food.user_id === null
  const form = useForm<In, unknown, Out>({
    resolver: zodResolver(foodItemSchema),
    defaultValues: food
      ? { name: isShared ? `${food.name} (my version)` : food.name, category: food.category, serving_description: food.serving_description, serving_grams: food.serving_grams ?? undefined,
          calories: Number(food.calories), protein_g: Number(food.protein_g), carbs_g: Number(food.carbs_g), fat_g: Number(food.fat_g), fibre_g: Number(food.fibre_g),
          is_vegetarian: food.is_vegetarian, source: isShared ? 'My adjusted values' : food.source }
      : { name: '', category: 'other', serving_description: '1 serving', calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fibre_g: 0, is_vegetarian: true, source: 'Nutrition label' },
  })
  const { errors, isSubmitting } = form.formState
  const veg = useWatch({ control: form.control, name: 'is_vegetarian' })
  const num = (k: 'calories' | 'protein_g' | 'carbs_g' | 'fat_g' | 'fibre_g' | 'serving_grams', label: string) => (
    <Field label={label} htmlFor={`f-${k}`} error={errors[k]?.message}>
      <Input id={`f-${k}`} type="number" inputMode="decimal" step="0.1" min={0} aria-invalid={!!errors[k]} {...form.register(k)} />
    </Field>
  )
  return (
    <form className="space-y-3" noValidate onSubmit={form.handleSubmit(async (v) => {
      const res = food ? await runAction(() => updateFood(food.id, v)) : await runAction(() => createFood(v))
      if (res.ok) onDone(res.data && 'id' in res.data ? (res.data as { id: string }).id : undefined)
    })}>
      {isShared && <p className="rounded-xl bg-info/10 p-3 text-xs text-info">Shared foods are read-only. Saving creates your own editable copy with these values.</p>}
      <Field label="Food name" htmlFor="f-name" error={errors.name?.message}><Input id="f-name" aria-invalid={!!errors.name} {...form.register('name')} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Serving" htmlFor="f-sd" error={errors.serving_description?.message}><Input id="f-sd" placeholder="1 bowl (~200 g)" {...form.register('serving_description')} /></Field>
        {num('serving_grams', 'Serving grams (optional)')}
      </div>
      <p className="text-xs font-medium uppercase tracking-wide text-muted">Nutrition per ONE serving</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {num('calories', 'Calories (kcal)')}{num('protein_g', 'Protein (g)')}{num('carbs_g', 'Carbs (g)')}{num('fat_g', 'Fat (g)')}{num('fibre_g', 'Fibre (g)')}
        <Field label="Category" htmlFor="f-cat">
          <NativeSelect id="f-cat" {...form.register('category')}>{FOOD_CATEGORIES.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}</NativeSelect>
        </Field>
      </div>
      <Field label="Source of values" htmlFor="f-src" error={errors.source?.message} hint="e.g. package label, IFCT, USDA, my recipe">
        <Input id="f-src" {...form.register('source')} />
      </Field>
      <label className="flex items-center justify-between rounded-xl bg-card-2 p-3 text-sm">Vegetarian <Switch checked={!!veg} onCheckedChange={(c) => form.setValue('is_vegetarian', c)} aria-label="Vegetarian" /></label>
      <Button type="submit" className="w-full" loading={isSubmitting}>{food ? (isShared ? 'Save my copy' : 'Save changes') : 'Add food'}</Button>
    </form>
  )
}
