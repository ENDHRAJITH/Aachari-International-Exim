import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { prettyDate, shiftDay } from '@/lib/dates'

export function DateNav({ date, today, basePath }: { date: string; today: string; basePath: string }) {
  const prev = shiftDay(date, -1)
  const next = shiftDay(date, 1)
  const label = date === today ? 'Today' : date === shiftDay(today, -1) ? 'Yesterday' : prettyDate(date, 'EEE, d MMM')
  return (
    <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-card p-1">
      <Link href={`${basePath}?date=${prev}`} className="rounded-lg p-2 hover:bg-card-2" aria-label="Previous day"><ChevronLeft className="size-4" /></Link>
      <span className="min-w-28 text-center text-sm font-semibold">{label}</span>
      {next <= today
        ? <Link href={`${basePath}?date=${next}`} className="rounded-lg p-2 hover:bg-card-2" aria-label="Next day"><ChevronRight className="size-4" /></Link>
        : <span className="p-2 opacity-30" aria-hidden><ChevronRight className="size-4" /></span>}
    </div>
  )
}
