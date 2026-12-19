'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { WifiOff } from 'lucide-react'

/**
 * Small app-wide browser effects:
 *  - reports the device time zone in a cookie so the server computes "today" correctly
 *  - registers the service worker (production only)
 *  - shows an offline banner. Writes are never faked while offline: server actions fail and the
 *    calling form shows an error toast.
 */
export function ClientEffects() {
  const router = useRouter()
  const [online, setOnline] = useState(true)

  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    const current = document.cookie.split('; ').find((c) => c.startsWith('tz='))?.slice(3)
    if (tz && decodeURIComponent(current ?? '') !== tz) {
      document.cookie = `tz=${encodeURIComponent(tz)}; path=/; max-age=31536000; samesite=lax`
      router.refresh()
    }
  }, [router])

  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {})
    }
  }, [])

  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    update()
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  if (online) return null
  return (
    <div role="status" className="fixed inset-x-0 top-0 z-[60] flex items-center justify-center gap-2 bg-warning px-4 py-2 text-sm font-medium text-black">
      <WifiOff className="size-4" aria-hidden /> You&apos;re offline. You can browse cached pages, but changes can&apos;t be saved until you reconnect.
    </div>
  )
}
