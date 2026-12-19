'use client'
import { useMemo, useState, useTransition } from 'react'
import { Pencil, Plus, Search, Trash2, Leaf, Drumstick } from 'lucide-react'
import { Input, NativeSelect } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { FoodForm } from './food-form'
import { deleteFood } from '@/lib/actions/nutrition'
import { runAction } from '@/lib/client/action'
import { FOOD_CATEGORIES, type FoodItem } from '@/lib/types'
import { titleCase } from '@/lib/utils'

export function FoodDatabase({ foods, userId }: { foods: FoodItem[]; userId: string }) {
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [owner, setOwner] = useState<'all' | 'mine' | 'shared'>('all')
  const [diet, setDiet] = useState<'all' | 'veg' | 'nonveg'>('all')
  const [editing, setEditing] = useState<FoodItem | 'new' | null>(null)
  const [pending, start] = useTransition()

  const list = useMemo(() => foods.filter((f) => {
    const n = q.trim().toLowerCase()
    return (!n || f.name.toLowerCase().includes(n)) && (!cat || f.category === cat) &&
      (owner === 'all' || (owner === 'mine' ? f.user_id === userId : f.user_id === null)) &&
      (diet === 'all' || (diet === 'veg' ? f.is_vegetarian : !f.is_vegetarian))
  }), [foods, q, cat, owner, diet, userId])

  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input placeholder="Search foods" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" aria-label="Search foods" />
        </div>
        <Button onClick={() => setEditing('new')}><Plus /> Add food</Button>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <NativeSelect value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category"><option value="">All categories</option>{FOOD_CATEGORIES.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}</NativeSelect>
        <NativeSelect value={owner} onChange={(e) => setOwner(e.target.value as typeof owner)} aria-label="Owner"><option value="all">All foods</option><option value="mine">My foods</option><option value="shared">Shared reference</option></NativeSelect>
        <NativeSelect value={diet} onChange={(e) => setDiet(e.target.value as typeof diet)} aria-label="Diet"><option value="all">Veg + non-veg</option><option value="veg">Vegetarian</option><option value="nonveg">Non-vegetarian</option></NativeSelect>
      </div>
      <Card className="overflow-x-auto p-0 sm:p-0">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="text-left text-xs uppercase tracking-wide text-muted">
            <tr className="border-b border-border">
              <th className="px-4 py-3 font-medium">Food (per serving)</th><th className="px-2 font-medium">kcal</th><th className="px-2 font-medium">Protein</th>
              <th className="px-2 font-medium">Carbs</th><th className="px-2 font-medium">Fat</th><th className="px-2 font-medium">Fibre</th><th className="px-2 font-medium">Source</th><th />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {list.map((f) => (
              <tr key={f.id}>
                <td className="px-4 py-2.5">
                  <p className="flex items-center gap-1.5 font-medium">{f.is_vegetarian ? <Leaf className="size-3.5 text-secondary" aria-label="Vegetarian" /> : <Drumstick className="size-3.5 text-warning" aria-label="Non-vegetarian" />}{f.name}{f.user_id && <Badge variant="info">Mine</Badge>}</p>
                  <p className="text-xs text-muted">{f.serving_description}</p>
                </td>
                <td className="px-2">{Math.round(Number(f.calories))}</td><td className="px-2">{Number(f.protein_g)}g</td><td className="px-2">{Number(f.carbs_g)}g</td>
                <td className="px-2">{Number(f.fat_g)}g</td><td className="px-2">{Number(f.fibre_g)}g</td>
                <td className="max-w-48 px-2 text-xs text-muted" title={f.source}><span className="line-clamp-2">{f.source}</span></td>
                <td className="whitespace-nowrap px-2 text-right">
                  <Button size="icon-sm" variant="ghost" onClick={() => setEditing(f)} aria-label={f.user_id ? `Edit ${f.name}` : `Customise ${f.name}`}><Pencil /></Button>
                  {f.user_id && <Button size="icon-sm" variant="ghost" className="text-danger" disabled={pending} aria-label={`Delete ${f.name}`}
                    onClick={() => { if (window.confirm(`Delete ${f.name}? Past log entries are kept.`)) start(async () => { await runAction(() => deleteFood(f.id)) }) }}><Trash2 /></Button>}
                </td>
              </tr>
            ))}
            {list.length === 0 && <tr><td colSpan={8} className="p-6 text-center text-muted">No foods match.</td></tr>}
          </tbody>
        </table>
      </Card>
      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        {editing !== null && (
          <DialogContent title={editing === 'new' ? 'Add food' : editing.user_id ? `Edit ${editing.name}` : `Customise ${editing.name}`}>
            <FoodForm food={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} />
          </DialogContent>
        )}
      </Dialog>
    </div>
  )
}
