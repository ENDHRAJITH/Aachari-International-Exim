'use client'
import { useMemo, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Input, NativeSelect, Field, Textarea } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { createCustomExercise } from '@/lib/actions/workouts'
import { runAction } from '@/lib/client/action'
import { EXERCISE_EQUIPMENT, MUSCLES, type Exercise } from '@/lib/types'
import { titleCase } from '@/lib/utils'

export function ExercisePicker({ open, onOpenChange, library, onPick, title, suggestedSlugs = [], excludeIds = [] }: {
  open: boolean
  onOpenChange: (o: boolean) => void
  library: Exercise[]
  onPick: (e: Exercise) => void | Promise<void>
  title: string
  suggestedSlugs?: string[]
  excludeIds?: string[]
}) {
  const [q, setQ] = useState('')
  const [muscle, setMuscle] = useState('')
  const [custom, setCustom] = useState({ name: '', primary_muscle: 'chest', equipment: 'machine', instructions: '', media_url: '' })
  const [creating, setCreating] = useState(false)

  const suggested = useMemo(() => suggestedSlugs.map((s) => library.find((e) => e.slug === s)).filter((e): e is Exercise => !!e && !excludeIds.includes(e.id)), [suggestedSlugs, library, excludeIds])
  const results = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return library.filter((e) => !excludeIds.includes(e.id) && (!muscle || e.primary_muscle === muscle || e.secondary_muscles.includes(muscle)) &&
      (!needle || e.name.toLowerCase().includes(needle) || e.primary_muscle.includes(needle) || e.equipment.includes(needle)))
  }, [q, muscle, library, excludeIds])

  const row = (e: Exercise) => (
    <li key={e.id}>
      <button type="button" onClick={() => onPick(e)} className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-card-2">
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">{e.name}</span>
          <span className="block text-xs text-muted">{titleCase(e.primary_muscle)} · {titleCase(e.equipment)}{e.user_id ? ' · Custom' : ''}</span>
        </span>
        <Plus className="size-4 shrink-0 text-primary" aria-hidden />
      </button>
    </li>
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={title} className="sm:max-w-xl">
        <Tabs defaultValue="library">
          <TabsList className="mb-3"><TabsTrigger value="library">Library</TabsTrigger><TabsTrigger value="custom">Create custom</TabsTrigger></TabsList>
          <TabsContent value="library" className="space-y-3">
            {suggested.length > 0 && (
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">Suggested alternatives</p>
                <ul>{suggested.map(row)}</ul>
              </div>
            )}
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
                <Input placeholder="Search exercises" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" aria-label="Search exercises" />
              </div>
              <NativeSelect value={muscle} onChange={(e) => setMuscle(e.target.value)} className="w-40" aria-label="Filter by muscle">
                <option value="">All muscles</option>
                {MUSCLES.map((m) => <option key={m} value={m}>{titleCase(m)}</option>)}
              </NativeSelect>
            </div>
            <ul className="max-h-[45dvh] overflow-y-auto">{results.length ? results.map(row) : <li className="p-4 text-center text-sm text-muted">No exercises match. Create a custom one.</li>}</ul>
          </TabsContent>
          <TabsContent value="custom">
            <form className="space-y-3" onSubmit={async (e) => {
              e.preventDefault()
              setCreating(true)
              const res = await runAction(() => createCustomExercise({ ...custom, categories: [], rest_seconds: 90 }))
              setCreating(false)
              if (res.ok && res.data) { await onPick(res.data); setCustom({ ...custom, name: '', instructions: '', media_url: '' }) }
            }}>
              <Field label="Name" htmlFor="cx-name"><Input id="cx-name" required minLength={2} value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} /></Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Primary muscle" htmlFor="cx-m">
                  <NativeSelect id="cx-m" value={custom.primary_muscle} onChange={(e) => setCustom({ ...custom, primary_muscle: e.target.value })}>
                    {MUSCLES.map((m) => <option key={m} value={m}>{titleCase(m)}</option>)}
                  </NativeSelect>
                </Field>
                <Field label="Equipment" htmlFor="cx-e">
                  <NativeSelect id="cx-e" value={custom.equipment} onChange={(e) => setCustom({ ...custom, equipment: e.target.value })}>
                    {EXERCISE_EQUIPMENT.map((m) => <option key={m} value={m}>{titleCase(m)}</option>)}
                  </NativeSelect>
                </Field>
              </div>
              <Field label="Instructions (one step per line)" htmlFor="cx-i"><Textarea id="cx-i" value={custom.instructions} onChange={(e) => setCustom({ ...custom, instructions: e.target.value })} /></Field>
              <Field label="Demo video link (optional)" htmlFor="cx-v" hint="e.g. a YouTube link"><Input id="cx-v" type="url" placeholder="https://" value={custom.media_url} onChange={(e) => setCustom({ ...custom, media_url: e.target.value })} /></Field>
              <Button type="submit" className="w-full" loading={creating}>Create and add</Button>
              <Badge variant="secondary">Custom exercises are private to you.</Badge>
            </form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
