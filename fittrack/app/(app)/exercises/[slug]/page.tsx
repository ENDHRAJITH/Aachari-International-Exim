import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { AlertTriangle, ArrowLeft, CheckCircle2, ExternalLink, ListOrdered, Medal, PlayCircle, Timer, TrendingUp } from 'lucide-react'
import { getOnboardedContext } from '@/lib/data/context'
import { getLastSetsByExercise } from '@/lib/data/queries'
import { recommend, RECORD_LABELS } from '@/lib/fitness/overload'
import { formatWeight, toDisplayWeight, weightUnit } from '@/lib/fitness/units'
import { titleCase } from '@/lib/utils'
import type { Exercise, PersonalRecord } from '@/lib/types'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { DeleteExerciseButton } from '@/components/exercises/delete-exercise-button'

export const metadata: Metadata = { title: 'Exercise' }

function youtubeEmbed(url: string | null) {
  if (!url) return null
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/)
  return m ? `https://www.youtube-nocookie.com/embed/${m[1]}` : null
}

export default async function ExerciseDetailPage({ params }: PageProps<'/exercises/[slug]'>) {
  const { slug } = await params
  const { user, supabase, profile } = await getOnboardedContext()
  const { data: rows } = await supabase.from('exercises').select('*').eq('slug', slug).limit(2)
  const ex = ((rows ?? []) as Exercise[]).sort((a, b) => (a.user_id ? -1 : 0) - (b.user_id ? -1 : 0))[0]
  if (!ex) notFound()

  const [{ data: alts }, { data: prs }, history, { data: planRow }] = await Promise.all([
    ex.alternatives.length ? supabase.from('exercises').select('slug, name, equipment, primary_muscle').in('slug', ex.alternatives).is('user_id', null) : Promise.resolve({ data: [] }),
    supabase.from('personal_records').select('*').eq('exercise_id', ex.id).eq('user_id', user.id),
    getLastSetsByExercise(supabase, user.id, [ex.id]),
    supabase.from('workout_exercises').select('rep_min, rep_max').eq('exercise_id', ex.id).eq('user_id', user.id).limit(1).maybeSingle(),
  ])
  const last = history.get(ex.id)
  const unit = profile.unit_system
  const repMin = planRow?.rep_min ?? 8, repMax = planRow?.rep_max ?? 12
  const advice = recommend({ repMin, repMax, equipment: ex.equipment, slug: ex.slug, isTimed: ex.is_timed, lastSets: last?.sets ?? [], lastDifficulty: last?.difficulty })
  const embed = youtubeEmbed(ex.media_url)
  const demoSearch = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${ex.name} proper form`)}`

  return (
    <div className="space-y-5">
      <div>
        <Link href="/exercises" className="mb-2 inline-flex items-center gap-1 text-sm text-muted hover:text-foreground"><ArrowLeft className="size-4" /> Library</Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold sm:text-3xl">{ex.name}</h1>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Badge>{titleCase(ex.primary_muscle)}</Badge>
              {ex.secondary_muscles.map((m) => <Badge key={m} variant="secondary">{titleCase(m)}</Badge>)}
              <Badge variant="secondary">{titleCase(ex.equipment)}</Badge>
              <Badge variant="secondary">{titleCase(ex.difficulty)}</Badge>
              {ex.categories.map((c) => <Badge key={c} variant="info">{titleCase(c)}</Badge>)}
            </div>
          </div>
          {ex.user_id && <DeleteExerciseButton id={ex.id} />}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><PlayCircle className="size-5 text-primary" aria-hidden /> Demonstration</CardTitle></CardHeader>
            {embed ? (
              <div className="aspect-video overflow-hidden rounded-xl"><iframe src={embed} title={`${ex.name} demo`} className="size-full" allow="encrypted-media; picture-in-picture" allowFullScreen loading="lazy" /></div>
            ) : (
              <a href={ex.media_url ?? demoSearch} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between gap-3 rounded-xl bg-card-2 p-4 text-sm hover:bg-card-2/70">
                <span>Watch technique videos for <span className="font-semibold">{ex.name}</span> on YouTube</span><ExternalLink className="size-4 shrink-0" aria-hidden />
              </a>
            )}
          </Card>
          {ex.instructions.length > 0 && (
            <Card><CardHeader><CardTitle className="flex items-center gap-2"><ListOrdered className="size-5 text-primary" aria-hidden /> How to perform</CardTitle></CardHeader>
              <ol className="list-decimal space-y-2 pl-5 text-sm">{ex.instructions.map((s, i) => <li key={i}>{s}</li>)}</ol></Card>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {ex.form_cues.length > 0 && (
              <Card><CardHeader><CardTitle className="flex items-center gap-2"><CheckCircle2 className="size-5 text-secondary" aria-hidden /> Correct form</CardTitle></CardHeader>
                <ul className="list-disc space-y-1.5 pl-5 text-sm">{ex.form_cues.map((s, i) => <li key={i}>{s}</li>)}</ul></Card>
            )}
            {ex.common_mistakes.length > 0 && (
              <Card><CardHeader><CardTitle className="flex items-center gap-2"><AlertTriangle className="size-5 text-warning" aria-hidden /> Common mistakes</CardTitle></CardHeader>
                <ul className="list-disc space-y-1.5 pl-5 text-sm">{ex.common_mistakes.map((s, i) => <li key={i}>{s}</li>)}</ul></Card>
            )}
          </div>
          {ex.stress_areas.length > 0 && (
            <p className="rounded-xl bg-warning/10 p-3 text-sm text-warning">Loads the {ex.stress_areas.map((s) => s.replace('_', ' ')).join(' and ')}. If it hurts (sharp or joint pain), stop and pick an alternative.</p>
          )}
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Timer className="size-5 text-info" aria-hidden /> Recommendation</CardTitle></CardHeader>
            <dl className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-card-2 p-2"><dt className="text-xs text-muted">Sets</dt><dd className="font-bold">{ex.sets_recommendation ?? '3'}</dd></div>
              <div className="rounded-xl bg-card-2 p-2"><dt className="text-xs text-muted">{ex.is_timed ? 'Time' : 'Reps'}</dt><dd className="font-bold">{ex.reps_recommendation ?? '8–12'}</dd></div>
              <div className="rounded-xl bg-card-2 p-2"><dt className="text-xs text-muted">Rest</dt><dd className="font-bold">{Math.round(ex.rest_seconds / 15) * 15}s</dd></div>
            </dl>
          </Card>
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><TrendingUp className="size-5 text-primary" aria-hidden /> Your progress</CardTitle></CardHeader>
            {last ? (
              <div className="space-y-2 text-sm">
                <p className="text-muted">Last session ({last.date}): <span className="text-foreground">{last.sets.map((s) => `${toDisplayWeight(s.weight_kg, unit)}${weightUnit(unit)}×${s.reps}`).join(', ')}</span></p>
                <p><span className="font-semibold">{advice.headline}.</span> <span className="text-muted">{advice.detail}</span></p>
              </div>
            ) : <p className="text-sm text-muted">{advice.detail}</p>}
            {(prs ?? []).length > 0 && (
              <ul className="mt-3 space-y-1 border-t border-border pt-3 text-sm">
                {((prs ?? []) as PersonalRecord[]).map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-2"><span className="flex items-center gap-1.5 text-muted"><Medal className="size-4 text-warning" aria-hidden />{RECORD_LABELS[r.record_type]}</span>
                    <span className="font-semibold">{r.record_type === 'max_reps' ? `${r.value} reps` : r.record_type === 'best_set_volume' ? `${toDisplayWeight(r.value, unit, 0)} ${weightUnit(unit)}` : formatWeight(r.value, unit)}</span></li>
                ))}
              </ul>
            )}
          </Card>
          {(alts ?? []).length > 0 && (
            <Card>
              <CardHeader><CardTitle>Alternatives</CardTitle></CardHeader>
              <ul className="space-y-1">
                {(alts as { slug: string; name: string; equipment: string; primary_muscle: string }[]).map((a) => (
                  <li key={a.slug}><Link href={`/exercises/${a.slug}`} className="flex justify-between rounded-lg px-2 py-1.5 text-sm hover:bg-card-2"><span>{a.name}</span><span className="text-xs text-muted">{titleCase(a.equipment)}</span></Link></li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
