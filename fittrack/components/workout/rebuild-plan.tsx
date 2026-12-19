'use client'
import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog'
import { ChipGroup } from '@/components/forms/unit-inputs'
import { rebuildPlan } from '@/lib/actions/profile'
import { runAction } from '@/lib/client/action'
import { DAY_SHORT } from '@/lib/dates'

export function RebuildPlanButton({ current, label = 'Rebuild from template' }: { current: number[]; label?: string }) {
  const [open, setOpen] = useState(false)
  const [days, setDays] = useState<number[]>(current.length ? current : [1, 2, 3, 4, 5])
  const [busy, setBusy] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="secondary"><RefreshCw /> {label}</Button></DialogTrigger>
      <DialogContent title="Generate plan from template" description="Creates a fresh 5-day plan on the days you pick, adapted to your experience, equipment and injuries. Your workout history is kept; custom plan edits are replaced.">
        <div className="space-y-4">
          <ChipGroup label="Training days" multiple value={days} onChange={setDays} options={[1, 2, 3, 4, 5, 6, 0].map((d) => ({ value: d, label: DAY_SHORT[d] }))} />
          <Button className="w-full" loading={busy} disabled={!days.length} onClick={async () => {
            setBusy(true)
            const res = await runAction(() => rebuildPlan(days))
            setBusy(false)
            if (res.ok) setOpen(false)
          }}>Generate plan</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
