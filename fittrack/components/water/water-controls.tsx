'use client'
import { useState, useTransition } from 'react'
import { Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { deleteWater } from '@/lib/actions/tracking'
import { updateWaterTarget } from '@/lib/actions/profile'
import { runAction } from '@/lib/client/action'

export function DeleteWaterButton({ id }: { id: string }) {
  const [pending, start] = useTransition()
  return (
    <Button size="icon-sm" variant="ghost" className="text-danger" aria-label="Delete entry" loading={pending}
      onClick={() => start(async () => { await runAction(() => deleteWater(id)) })}><Trash2 /></Button>
  )
}

export function WaterTargetForm({ current }: { current: number }) {
  const [value, setValue] = useState(String(current))
  const [pending, start] = useTransition()
  return (
    <form className="flex w-full items-end gap-2" onSubmit={(e) => {
      e.preventDefault()
      start(async () => { await runAction(() => updateWaterTarget(Number(value)), { success: 'Water goal updated' }) })
    }}>
      <label className="flex-1 text-xs text-muted">Daily goal (ml)
        <Input type="number" min={500} max={8000} step={50} value={value} onChange={(e) => setValue(e.target.value)} className="mt-1" />
      </label>
      <Button type="submit" variant="secondary" loading={pending} disabled={Number(value) === current}>Save</Button>
    </form>
  )
}
