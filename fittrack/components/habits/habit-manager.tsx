'use client'
import { useState, useTransition } from 'react'
import { Archive, ArchiveRestore, Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Field, Input } from '@/components/ui/input'
import { ChipGroup } from '@/components/forms/unit-inputs'
import { archiveHabit, createHabit, deleteHabit, updateHabit } from '@/lib/actions/tracking'
import { runAction } from '@/lib/client/action'
import { DAY_SHORT } from '@/lib/dates'
import type { Habit } from '@/lib/types'

const DAY_OPTIONS = [1, 2, 3, 4, 5, 6, 0].map((d) => ({ value: d, label: DAY_SHORT[d] }))
const describeDays = (days: number[]) => (days.length === 7 ? 'Every day' : [1, 2, 3, 4, 5, 6, 0].filter((d) => days.includes(d)).map((d) => DAY_SHORT[d]).join(', '))

function HabitForm({ habit, onDone }: { habit?: Habit; onDone: () => void }) {
  const [name, setName] = useState(habit?.name ?? '')
  const [days, setDays] = useState<number[]>(habit?.days ?? [0, 1, 2, 3, 4, 5, 6])
  const [busy, setBusy] = useState(false)
  return (
    <form className="space-y-4" onSubmit={async (e) => {
      e.preventDefault()
      setBusy(true)
      const res = await runAction(() => (habit ? updateHabit(habit.id, { name, days }) : createHabit({ name, days })))
      setBusy(false)
      if (res.ok) onDone()
    }}>
      <Field label="Habit" htmlFor="h-name"><Input id="h-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="e.g. 10 min mobility" required /></Field>
      <div>
        <div className="mb-1.5 flex items-center justify-between"><p className="text-sm font-medium">Days</p>
          <button type="button" className="text-xs text-primary" onClick={() => setDays(days.length === 7 ? [] : [0, 1, 2, 3, 4, 5, 6])}>{days.length === 7 ? 'Clear' : 'Every day'}</button></div>
        <ChipGroup multiple options={DAY_OPTIONS} value={days} onChange={setDays} label="Days" />
      </div>
      <Button type="submit" className="w-full" loading={busy} disabled={!name.trim() || days.length === 0}>{habit ? 'Save' : 'Add habit'}</Button>
    </form>
  )
}

export function HabitManager({ habits }: { habits: Habit[] }) {
  const [editing, setEditing] = useState<Habit | 'new' | null>(null)
  const [pending, start] = useTransition()
  const [showArchived, setShowArchived] = useState(false)
  const list = habits.filter((h) => showArchived || !h.archived)
  const archivedCount = habits.filter((h) => h.archived).length

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setEditing('new')}><Plus /> New habit</Button>
        {archivedCount > 0 && <Button variant="ghost" onClick={() => setShowArchived((s) => !s)}>{showArchived ? 'Hide' : 'Show'} archived ({archivedCount})</Button>}
      </div>
      <ul className="divide-y divide-border">
        {list.map((h) => (
          <li key={h.id} className="flex items-center gap-2 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-sm font-medium">{h.name}{h.archived && <Badge variant="secondary">Archived</Badge>}</p>
              <p className="text-xs text-muted">{describeDays(h.days)}{h.is_default ? ' · default' : ''}</p>
            </div>
            <Button size="icon-sm" variant="ghost" aria-label={`Edit ${h.name}`} onClick={() => setEditing(h)}><Pencil /></Button>
            <Button size="icon-sm" variant="ghost" aria-label={h.archived ? `Restore ${h.name}` : `Archive ${h.name}`} disabled={pending}
              onClick={() => start(async () => { await runAction(() => archiveHabit(h.id, !h.archived)) })}>{h.archived ? <ArchiveRestore /> : <Archive />}</Button>
            <Button size="icon-sm" variant="ghost" className="text-danger" aria-label={`Delete ${h.name}`} disabled={pending}
              onClick={() => { if (window.confirm(`Delete "${h.name}" and its history? Archive it instead to keep history.`)) start(async () => { await runAction(() => deleteHabit(h.id)) }) }}><Trash2 /></Button>
          </li>
        ))}
      </ul>
      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        {editing !== null && <DialogContent title={editing === 'new' ? 'New habit' : 'Edit habit'}><HabitForm habit={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} /></DialogContent>}
      </Dialog>
    </div>
  )
}
