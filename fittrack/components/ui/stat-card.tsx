import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ProgressBar } from './progress'

export function StatCard({ icon: Icon, label, value, unit, sub, progress, accent, className }: {
  icon?: LucideIcon; label: string; value: React.ReactNode; unit?: string; sub?: React.ReactNode; progress?: number; accent?: string; className?: string
}) {
  return (
    <div className={cn('rounded-2xl border border-border bg-card p-4', className)}>
      <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted">
        {Icon && <Icon className="size-4" style={{ color: accent }} aria-hidden />}
        <span className="truncate">{label}</span>
      </div>
      <p className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
        {value}
        {unit && <span className="ml-1 text-sm font-medium text-muted">{unit}</span>}
      </p>
      {progress !== undefined && <ProgressBar value={progress} className="mt-3" label={label} />}
      {sub && <p className="mt-2 text-xs text-muted">{sub}</p>}
    </div>
  )
}
