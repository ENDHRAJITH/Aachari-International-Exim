import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Dumbbell } from 'lucide-react'
import { getAppContext } from '@/lib/data/context'
import { OnboardingWizard } from '@/components/onboarding/onboarding-wizard'

export const metadata: Metadata = { title: 'Set up your plan' }

export default async function OnboardingPage() {
  const ctx = await getAppContext(true)
  if (ctx.profile?.onboarded) redirect('/dashboard')
  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-8">
      <div className="mb-6 flex items-center gap-2">
        <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground"><Dumbbell className="size-5" aria-hidden /></span>
        <span className="text-lg font-bold">FitTrack AI</span>
      </div>
      <OnboardingWizard defaultName={ctx.profile?.full_name ?? ''} />
    </main>
  )
}
