'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog'
import { deleteWorkoutSession } from '@/lib/actions/workouts'
import { runAction } from '@/lib/client/action'

export function DeleteSessionButton({ id, redirectTo = '/workouts/history' }: { id: string; redirectTo?: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="ghost" size="sm" className="text-danger"><Trash2 /> Delete</Button></DialogTrigger>
      <DialogContent title="Delete this workout?" description="Its sets are removed and personal records are recalculated from your remaining history. This can't be undone.">
        <div className="flex gap-2">
          <Button variant="destructive" className="flex-1" loading={busy} onClick={async () => {
            setBusy(true)
            const res = await runAction(() => deleteWorkoutSession(id))
            setBusy(false)
            if (res.ok) { setOpen(false); router.push(redirectTo); router.refresh() }
          }}>Delete workout</Button>
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
