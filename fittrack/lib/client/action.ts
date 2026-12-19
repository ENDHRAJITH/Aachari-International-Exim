'use client'
import { toast } from 'sonner'
import type { ActionResult } from '@/lib/types'

/**
 * Runs a server action with consistent feedback. Never reports success unless the server confirmed it:
 * offline or network failures surface as errors.
 */
export async function runAction<T>(fn: () => Promise<ActionResult<T>>, opts: { success?: string; silent?: boolean } = {}): Promise<ActionResult<T>> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    toast.error("You're offline — nothing was saved. Try again when you're back online.")
    return { ok: false, error: 'offline' }
  }
  try {
    const res = await fn()
    if (!res.ok) toast.error(res.error)
    else if (!opts.silent) toast.success(res.message ?? opts.success ?? 'Saved')
    return res
  } catch (e) {
    // Next.js redirects are thrown as errors with a digest; let them propagate.
    if (e && typeof e === 'object' && 'digest' in e && String((e as { digest: unknown }).digest).startsWith('NEXT_REDIRECT')) throw e
    toast.error('Network error — your change was not saved. Check your connection and retry.')
    return { ok: false, error: 'network' }
  }
}
