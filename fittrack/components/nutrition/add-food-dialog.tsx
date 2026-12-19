'use client'
import { useMemo, useState } from 'react'
import { Leaf, Plus, Search } from 'lucide-react'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Field, Input, NativeSelect } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { FoodForm } from './food-form'
import { logFood } from '@/lib/actions/nutrition'
import { runAction } from '@/lib/client/action'
import { MEAL_TYPES, type FoodItem, type MealType } from '@/lib/types'
import { round } from '@/lib/utils'

export function AddFoodDialog({ open, onOpenChange, foods, date, defaultMeal, vegOnly }: {
  open: boolean; onOpenChange: (o: boolean) => void; foods: FoodItem[]; date: string; defaultMeal: MealType; vegOnly: boolean
}) {
  const [q, setQ] = useState('')
  const [veg, setVeg] = useState(vegOnly)
  const [selected, setSelected] = useState<FoodItem | null>(null)
  const [qty, setQty] = useState('1')
  const [meal, setMeal] = useState<MealType>(defaultMeal)
  const [time, setTime] = useState(() => new Date().toTimeString().slice(0, 5))
  const [saving, setSaving] = useState(false)
  const [creating, setCreating] = useState(false)
  const [lastMeal, setLastMeal] = useState(defaultMeal)
  if (lastMeal !== defaultMeal) { setLastMeal(defaultMeal); setMeal(defaultMeal) }

  const list = useMemo(() => {
    const n = q.trim().toLowerCase()
    return foods.filter((f) => (!veg || f.is_vegetarian) && (!n || f.name.toLowerCase().includes(n) || f.category.includes(n))).slice(0, 60)
  }, [foods, q, veg])
  const quantity = parseFloat(qty) || 0
  const t = selected ? {
    kcal: round(Number(selected.calories) * quantity), p: round(Number(selected.protein_g) * quantity, 1), c: round(Number(selected.carbs_g) * quantity, 1),
    f: round(Number(selected.fat_g) * quantity, 1), fi: round(Number(selected.fibre_g) * quantity, 1),
  } : null

  function close(o: boolean) {
    onOpenChange(o)
    if (!o) { setSelected(null); setQty('1'); setQ(''); setCreating(false) }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent title={creating ? 'Add a custom food' : selected ? selected.name : 'Log food'} className="sm:max-w-xl"
        description={selected ? `${selected.serving_description} · values per serving` : undefined}>
        {creating ? (
          <FoodForm onDone={() => setCreating(false)} />
        ) : !selected ? (
          <div className="space-y-3">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
                <Input autoFocus placeholder="Search idli, rice, paneer…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" aria-label="Search foods" />
              </div>
              <label className="flex items-center gap-2 text-xs text-muted"><Leaf className="size-4 text-secondary" aria-hidden />Veg<Switch checked={veg} onCheckedChange={setVeg} aria-label="Vegetarian only" /></label>
            </div>
            <ul className="max-h-[50dvh] overflow-y-auto">
              {list.map((f) => (
                <li key={f.id}>
                  <button type="button" onClick={() => setSelected(f)} className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-card-2">
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5 text-sm font-medium">{f.name}{f.user_id && <Badge variant="info">Mine</Badge>}</span>
                      <span className="block truncate text-xs text-muted">{f.serving_description} · {Math.round(Number(f.calories))} kcal · P {Number(f.protein_g)}g</span>
                    </span>
                    <Plus className="size-4 shrink-0 text-primary" aria-hidden />
                  </button>
                </li>
              ))}
              {list.length === 0 && <li className="p-4 text-center text-sm text-muted">No foods found.</li>}
            </ul>
            <Button variant="secondary" className="w-full" onClick={() => setCreating(true)}><Plus /> Create a custom food</Button>
          </div>
        ) : (
          <form className="space-y-4" onSubmit={async (e) => {
            e.preventDefault()
            if (quantity <= 0) return
            setSaving(true)
            const res = await runAction(() => logFood({ food_item_id: selected.id, log_date: date, meal_type: meal, quantity, logged_time: time }))
            setSaving(false)
            if (res.ok) close(false)
          }}>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Servings" htmlFor="qty"><Input id="qty" type="number" inputMode="decimal" min={0.1} max={50} step={0.25} value={qty} onChange={(e) => setQty(e.target.value)} /></Field>
              <Field label="Meal" htmlFor="meal" className="col-span-2">
                <NativeSelect id="meal" value={meal} onChange={(e) => setMeal(e.target.value as MealType)}>{MEAL_TYPES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</NativeSelect>
              </Field>
            </div>
            <Field label="Time" htmlFor="time"><Input id="time" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
            {t && (
              <div className="grid grid-cols-5 gap-1.5 text-center">
                {[['kcal', t.kcal], ['Protein', `${t.p}g`], ['Carbs', `${t.c}g`], ['Fat', `${t.f}g`], ['Fibre', `${t.fi}g`]].map(([l, v]) => (
                  <div key={l} className="rounded-xl bg-card-2 p-2"><p className="text-[11px] text-muted">{l}</p><p className="text-sm font-bold">{v}</p></div>
                ))}
              </div>
            )}
            <p className="text-xs text-muted">Source: {selected.source}</p>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={() => setSelected(null)}>Back</Button>
              <Button type="submit" className="flex-1" loading={saving} disabled={quantity <= 0}>Add to {MEAL_TYPES.find((m) => m.value === meal)?.label}</Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
