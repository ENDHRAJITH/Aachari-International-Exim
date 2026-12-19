import { WifiOff } from 'lucide-react'

export const metadata = { title: 'Offline' }

export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <WifiOff className="mb-4 size-12 text-muted" aria-hidden />
      <h1 className="text-xl font-bold">You&apos;re offline</h1>
      <p className="mt-2 text-sm text-muted">This page isn&apos;t available offline. Your data lives in the cloud, so reconnect to view and log workouts, food, water and sleep. Nothing is saved while offline.</p>
      <a href="/dashboard" className="mt-6 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">Try again</a>
    </main>
  )
}
