'use client'
import { useState, useTransition } from 'react'
import { Droplets, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { addWater } from '@/lib/actions/tracking'
import { runAction } from '@/lib/client/action'

export function WaterButtons({ date, compact }: { date: string; compact?: boolean }) {
  const [pending, start] = useTransition()
  const [custom, setCustom] = useState('')
  const add = (amount: number) => start(async () => { await runAction(() => addWater({ amount_ml: amount, log_date: date })) })

  if (compact) {
    return (
      <Button variant="secondary" onClick={() => add(250)} loading={pending} className="h-auto flex-col gap-1.5 py-3">
        <Droplets className="!size-5 text-info" aria-hidden /> Add water
        <span className="text-[11px] font-normal text-muted">+250 ml</span>
      </Button>
    )
  }
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={() => add(250)} disabled={pending}><Plus /> 250 ml</Button>
        <Button variant="secondary" onClick={() => add(500)} disabled={pending}><Plus /> 500 ml</Button>
      </div>
      <form className="flex gap-2" onSubmit={(e) => {
        e.preventDefault()
        const n = parseInt(custom, 10)
        if (!Number.isFinite(n) || n < 1 || n > 5000) return
        add(n)
        setCustom('')
      }}>
        <Input type="number" inputMode="numeric" min={1} max={5000} placeholder="Custom ml" value={custom} onChange={(e) => setCustom(e.target.value)} aria-label="Custom amount in ml" />
        <Button type="submit" disabled={pending || !custom}>Add</Button>
      </form>
    </div>
  )
}
