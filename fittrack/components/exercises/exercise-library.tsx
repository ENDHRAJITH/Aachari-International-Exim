'use client'
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Plus, Search, SearchX } from 'lucide-react'
import { Input, NativeSelect } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { ExercisePicker } from '@/components/workout/exercise-picker'
import { EXERCISE_CATEGORIES, EXERCISE_EQUIPMENT, MUSCLES, type Exercise } from '@/lib/types'
import { titleCase } from '@/lib/utils'

export function ExerciseLibrary({ exercises, initialQuery, initialMuscle }: { exercises: Exercise[]; initialQuery: string; initialMuscle: string }) {
  const router = useRouter()
  const [q, setQ] = useState(initialQuery)
  const [muscle, setMuscle] = useState(initialMuscle)
  const [category, setCategory] = useState('')
  const [equipment, setEquipment] = useState('')
  const [difficulty, setDifficulty] = useState('')
  const [creating, setCreating] = useState(false)

  const list = useMemo(() => {
    const n = q.trim().toLowerCase()
    return exercises.filter((e) =>
      (!n || e.name.toLowerCase().includes(n) || e.primary_muscle.replace('_', ' ').includes(n)) &&
      (!muscle || e.primary_muscle === muscle || e.secondary_muscles.includes(muscle)) &&
      (!category || e.categories.includes(category)) &&
      (!equipment || e.equipment === equipment) &&
      (!difficulty || e.difficulty === difficulty))
  }, [exercises, q, muscle, category, equipment, difficulty])

  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input placeholder="Search by name or muscle" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" aria-label="Search exercises" />
        </div>
        <Button onClick={() => setCreating(true)}><Plus /> Custom exercise</Button>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <NativeSelect value={muscle} onChange={(e) => setMuscle(e.target.value)} aria-label="Muscle group">
          <option value="">All muscles</option>{MUSCLES.map((m) => <option key={m} value={m}>{titleCase(m)}</option>)}
        </NativeSelect>
        <NativeSelect value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
          <option value="">All categories</option>{EXERCISE_CATEGORIES.map((m) => <option key={m} value={m}>{titleCase(m)}</option>)}
        </NativeSelect>
        <NativeSelect value={equipment} onChange={(e) => setEquipment(e.target.value)} aria-label="Equipment">
          <option value="">All equipment</option>{EXERCISE_EQUIPMENT.map((m) => <option key={m} value={m}>{titleCase(m)}</option>)}
        </NativeSelect>
        <NativeSelect value={difficulty} onChange={(e) => setDifficulty(e.target.value)} aria-label="Difficulty">
          <option value="">Any level</option><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option>
        </NativeSelect>
      </div>
      <p className="text-sm text-muted">{list.length} exercise{list.length === 1 ? '' : 's'}</p>
      {list.length === 0 ? (
        <EmptyState icon={SearchX} title="No matching exercises" description="Try a different filter, or create your own custom exercise." />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((e) => (
            <li key={e.id}>
              <Link href={`/exercises/${e.slug}`} className="block h-full rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/50">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold">{e.name}</p>
                  {e.user_id && <Badge variant="info">Custom</Badge>}
                </div>
                <p className="mt-0.5 text-sm text-muted">{titleCase(e.primary_muscle)}{e.secondary_muscles.length ? ` + ${e.secondary_muscles.slice(0, 2).map(titleCase).join(', ')}` : ''}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Badge variant="secondary">{titleCase(e.equipment)}</Badge>
                  <Badge variant="secondary">{titleCase(e.difficulty)}</Badge>
                  {e.categories.includes('compound') && <Badge>Compound</Badge>}
                  {e.categories.includes('isolation') && <Badge variant="success">Isolation</Badge>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <ExercisePicker open={creating} onOpenChange={setCreating} library={[]} title="Create custom exercise"
        onPick={(e) => { setCreating(false); router.push(`/exercises/${e.slug}`) }} />
    </div>
  )
}
