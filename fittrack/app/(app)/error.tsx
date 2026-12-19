'use client'
import { useEffect } from 'react'
import { AlertTriangle, RotateCw } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error) }, [error])
  const offline = typeof navigator !== 'undefined' && !navigator.onLine
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-danger/30 bg-danger/5 p-6 text-center">
      <AlertTriangle className="mx-auto mb-3 size-10 text-danger" aria-hidden />
      <h1 className="text-lg font-semibold">{offline ? "You're offline" : 'Something went wrong'}</h1>
      <p className="mt-1 text-sm text-muted">
        {offline ? 'Reconnect to load your data. Nothing was changed.' : 'We could not load this page. Your data is safe — try again in a moment.'}
      </p>
      <Button className="mt-4" onClick={reset}><RotateCw /> Try again</Button>
    </div>
  )
}
