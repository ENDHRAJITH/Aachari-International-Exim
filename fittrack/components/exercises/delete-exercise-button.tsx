'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { deleteCustomExercise } from '@/lib/actions/workouts'
import { runAction } from '@/lib/client/action'

export function DeleteExerciseButton({ id }: { id: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  return (
    <Button variant="destructive" size="sm" loading={busy} onClick={async () => {
      if (!window.confirm('Delete this custom exercise? It will also be removed from your plan.')) return
      setBusy(true)
      const res = await runAction(() => deleteCustomExercise(id))
      setBusy(false)
      if (res.ok) router.push('/exercises')
    }}><Trash2 /> Delete</Button>
  )
}
