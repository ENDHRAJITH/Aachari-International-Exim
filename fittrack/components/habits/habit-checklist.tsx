'use client'
import { useOptimistic, useTransition } from 'react'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import { toggleHabit } from '@/lib/actions/tracking'
import { runAction } from '@/lib/client/action'

export interface ChecklistItem { id: string; name: string; done: boolean; hint?: string; href?: string }

/** Toggle list. The check shows immediately but is reverted if the server rejects the change. */
export function HabitChecklist({ items, date }: { items: ChecklistItem[]; date: string }) {
  const [pending, start] = useTransition()
  const [optimistic, setOptimistic] = useOptimistic(items, (state, { id, done }: { id: string; done: boolean }) =>
    state.map((i) => (i.id === id ? { ...i, done } : i)))

  return (
    <ul className="space-y-1.5" aria-busy={pending}>
      {optimistic.map((item) => (
        <li key={item.id}>
          <button type="button" aria-pressed={item.done}
            onClick={() => start(async () => {
              setOptimistic({ id: item.id, done: !item.done })
              await runAction(() => toggleHabit(item.id, date, !item.done), { silent: true })
            })}
            className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-card-2">
            <span className={cn('grid size-6 shrink-0 place-items-center rounded-lg border-2 transition-colors', item.done ? 'border-primary bg-primary text-primary-foreground' : 'border-border')}>
              {item.done && <Check className="size-4" strokeWidth={3} aria-hidden />}
            </span>
            <span className="min-w-0 flex-1">
              <span className={cn('block text-sm', item.done && 'text-muted line-through')}>{item.name}</span>
              {item.hint && <span className="block text-xs text-muted">{item.hint}</span>}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}
