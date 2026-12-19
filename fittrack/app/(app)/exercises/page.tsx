import type { Metadata } from 'next'
import { getOnboardedContext } from '@/lib/data/context'
import type { Exercise } from '@/lib/types'
import { PageHeader } from '@/components/ui/page-header'
import { ExerciseLibrary } from '@/components/exercises/exercise-library'

export const metadata: Metadata = { title: 'Exercise library' }

export default async function ExercisesPage({ searchParams }: PageProps<'/exercises'>) {
  const sp = await searchParams
  const { supabase } = await getOnboardedContext()
  const { data, error } = await supabase.from('exercises').select('*').order('name')
  if (error) throw new Error(error.message)
  return (
    <div>
      <PageHeader title="Exercise library" description="Technique, cues, common mistakes and alternatives for every movement." />
      <ExerciseLibrary exercises={(data ?? []) as Exercise[]} initialQuery={typeof sp.q === 'string' ? sp.q : ''} initialMuscle={typeof sp.muscle === 'string' ? sp.muscle : ''} />
    </div>
  )
}
