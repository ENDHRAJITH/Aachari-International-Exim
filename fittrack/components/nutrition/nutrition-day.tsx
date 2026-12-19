'use client'
import { useState, useTransition } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Copy, Pencil, Plus, Trash2, UtensilsCrossed } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Field, Input, NativeSelect } from '@/components/ui/input'
import { EmptyState } from '@/components/ui/empty-state'
import { AddFoodDialog } from './add-food-dialog'
import { copyMeals, deleteFoodLog, updateFoodLog } from '@/lib/actions/nutrition'
import { runAction } from '@/lib/client/action'
import { MEAL_TYPES, type FoodItem, type FoodLog, type MealType } from '@/lib/types'
import { round, sum } from '@/lib/utils'

export function NutritionDay({ date, yesterday, logs, foods, vegOnly }: { date: string; yesterday: string; logs: FoodLog[]; foods: FoodItem[]; vegOnly: boolean }) {
  const params = useSearchParams()
  const router = useRouter()
  const [open, setOpen] = useState(params.get('add') === '1')
  const [meal, setMeal] = useState<MealType>(defaultMealForNow())
  const [editing, setEditing] = useState<FoodLog | null>(null)
  const [pending, start] = useTransition()

  const openFor = (m: MealType) => { setMeal(m); setOpen(true) }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => openFor(defaultMealForNow())}><Plus /> Log food</Button>
        <Button variant="secondary" disabled={pending} onClick={() => start(async () => { await runAction(() => copyMeals(yesterday, date)) })}><Copy /> Copy previous day</Button>
      </div>
      {logs.length === 0 && (
        <EmptyState icon={UtensilsCrossed} title="Nothing logged for this day" description="Log meals to track calories, protein, carbs, fat and fibre against your targets." />
      )}
      {MEAL_TYPES.map((m) => {
        const items = logs.filter((l) => l.meal_type === m.value)
        if (!items.length && logs.length === 0) return null
        return (
          <Card key={m.value} className="p-0 sm:p-0">
            <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
              <div>
                <h3 className="font-semibold">{m.label}</h3>
                <p className="text-xs text-muted">{items.length ? `${Math.round(sum(items, (i) => i.calories))} kcal · P ${round(sum(items, (i) => i.protein_g), 1)}g · C ${round(sum(items, (i) => i.carbs_g), 1)}g · F ${round(sum(items, (i) => i.fat_g), 1)}g` : 'Nothing yet'}</p>
              </div>
              <Button size="icon-sm" variant="ghost" onClick={() => openFor(m.value)} aria-label={`Add to ${m.label}`}><Plus /></Button>
            </div>
            {items.length > 0 && (
              <ul className="divide-y divide-border border-t border-border">
                {items.map((l) => (
                  <li key={l.id} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{l.food_name}</p>
                      <p className="text-xs text-muted">{Number(l.quantity)} × {l.serving_description}{l.logged_time ? ` · ${l.logged_time.slice(0, 5)}` : ''}</p>
                    </div>
                    <div className="text-right text-xs"><p className="text-sm font-semibold">{Math.round(Number(l.calories))} kcal</p><p className="text-muted">P {Number(l.protein_g)}g · F {Number(l.fibre_g)}g fib</p></div>
                    <Button size="icon-sm" variant="ghost" aria-label={`Edit ${l.food_name}`} onClick={() => setEditing(l)}><Pencil /></Button>
                    <Button size="icon-sm" variant="ghost" className="text-danger" aria-label={`Delete ${l.food_name}`} disabled={pending}
                      onClick={() => start(async () => { await runAction(() => deleteFoodLog(l.id)) })}><Trash2 /></Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )
      })}
      <AddFoodDialog open={open} onOpenChange={(o) => { setOpen(o); if (!o && params.get('add')) router.replace(`/nutrition?date=${date}`) }} foods={foods} date={date} defaultMeal={meal} vegOnly={vegOnly} />
      {editing && <EditLogDialog log={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

function EditLogDialog({ log, onClose }: { log: FoodLog; onClose: () => void }) {
  const [qty, setQty] = useState(String(Number(log.quantity)))
  const [meal, setMeal] = useState<MealType>(log.meal_type)
  const [time, setTime] = useState(log.logged_time?.slice(0, 5) ?? '')
  const [busy, setBusy] = useState(false)
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={`Edit ${log.food_name}`} description={log.serving_description ?? undefined}>
        <form className="space-y-4" onSubmit={async (e) => {
          e.preventDefault()
          setBusy(true)
          const res = await runAction(() => updateFoodLog(log.id, { quantity: qty, meal_type: meal, logged_time: time }))
          setBusy(false)
          if (res.ok) onClose()
        }}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Servings" htmlFor="eq"><Input id="eq" type="number" step={0.25} min={0.1} max={50} value={qty} onChange={(e) => setQty(e.target.value)} /></Field>
            <Field label="Time" htmlFor="et"><Input id="et" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
          </div>
          <Field label="Meal" htmlFor="em"><NativeSelect id="em" value={meal} onChange={(e) => setMeal(e.target.value as MealType)}>{MEAL_TYPES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</NativeSelect></Field>
          <Button type="submit" className="w-full" loading={busy}>Save</Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function defaultMealForNow(): MealType {
  const h = new Date().getHours()
  if (h < 10) return 'breakfast'
  if (h < 12) return 'mid_morning'
  if (h < 15) return 'lunch'
  if (h < 19) return 'evening_snack'
  return 'dinner'
}
