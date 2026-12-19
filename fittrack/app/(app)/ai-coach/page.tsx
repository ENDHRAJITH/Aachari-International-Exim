import type { Metadata } from 'next'
import { CheckCircle2, Lightbulb, TriangleAlert } from 'lucide-react'
import { getOnboardedContext } from '@/lib/data/context'
import { getWeeklySummary, weeklySuggestions } from '@/lib/server/weekly'
import { isCoachConfigured } from '@/lib/server/coach'
import { PageHeader } from '@/components/ui/page-header'
import { Card, CardTitle } from '@/components/ui/card'
import { CoachChat } from '@/components/coach/coach-chat'

export const metadata: Metadata = { title: 'AI coach' }

const TONE = { good: { icon: CheckCircle2, cls: 'text-secondary' }, tip: { icon: Lightbulb, cls: 'text-info' }, warn: { icon: TriangleAlert, cls: 'text-warning' } }

export default async function CoachPage() {
  const { user, supabase, profile, goal, today } = await getOnboardedContext()
  const summary = await getWeeklySummary(supabase, user.id, today, today, goal, profile)
  const tips = weeklySuggestions(summary, goal, profile)
  const enabled = isCoachConfigured()

  return (
    <div className="space-y-5">
      <PageHeader title="AI coach" description="Answers based on your own logs. Not medical advice." />
      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <CoachChat enabled={enabled} />
        <Card className="h-fit">
          <CardTitle className="mb-1">This week at a glance</CardTitle>
          <p className="mb-3 text-xs text-muted">Rule-based insights — always available, even when the AI is offline.</p>
          <ul className="space-y-2.5">
            {tips.map((t, i) => { const T = TONE[t.tone]; return <li key={i} className="flex gap-2.5 text-sm"><T.icon className={`mt-0.5 size-4 shrink-0 ${T.cls}`} aria-hidden /><span>{t.text}</span></li> })}
          </ul>
        </Card>
      </div>
      <p className="text-xs text-muted">The coach can&apos;t diagnose injuries or conditions. If something hurts, stop and see a qualified professional.</p>
    </div>
  )
}
