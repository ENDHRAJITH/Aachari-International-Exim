import type { Metadata } from 'next'
import { Ruler } from 'lucide-react'
import { getOnboardedContext } from '@/lib/data/context'
import { prettyDate } from '@/lib/dates'
import { formatLength, formatWeight, lengthUnit, toDisplayLength, toDisplayWeight, weightUnit } from '@/lib/fitness/units'
import { round } from '@/lib/utils'
import type { BodyMeasurement, ProgressPhoto } from '@/lib/types'
import { PageHeader } from '@/components/ui/page-header'
import { Card, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { LineSeries } from '@/components/charts/charts'
import { MeasurementForm, DeleteMeasurementButton } from '@/components/progress/measurement-form'
import { PhotoGallery } from '@/components/progress/photo-gallery'

export const metadata: Metadata = { title: 'Body progress' }

const FIELDS = [
  ['waist_cm', 'Waist'], ['chest_cm', 'Chest'], ['arms_cm', 'Arms'], ['thigh_cm', 'Thigh'], ['hip_cm', 'Hip'],
] as const

export default async function ProgressPage() {
  const { user, supabase, profile, today } = await getOnboardedContext()
  const u = profile.unit_system
  const [{ data: mData, error }, { data: pData }] = await Promise.all([
    supabase.from('body_measurements').select('*').eq('user_id', user.id).order('measured_on', { ascending: true }).order('created_at').limit(730),
    supabase.from('progress_photos').select('*').eq('user_id', user.id).order('taken_on', { ascending: false }).limit(120),
  ])
  if (error) throw new Error(error.message)
  const ms = (mData ?? []) as BodyMeasurement[]
  const photos = (pData ?? []) as ProgressPhoto[]
  if (photos.length) {
    const { data: signed } = await supabase.storage.from('progress-photos').createSignedUrls(photos.map((p) => p.storage_path), 3600)
    const map = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]))
    photos.forEach((p) => { p.signed_url = map.get(p.storage_path) ?? null })
  }

  // Weight with a 7-entry rolling average so day-to-day water/food swings don't dominate.
  const weights = ms.filter((m) => m.weight_kg !== null)
  const weightChart = weights.map((m, i) => {
    const win = weights.slice(Math.max(0, i - 6), i + 1)
    const avg = win.reduce((a, w) => a + Number(w.weight_kg), 0) / win.length
    return { label: prettyDate(m.measured_on, 'd MMM'), weight: toDisplayWeight(m.weight_kg, u), trend: toDisplayWeight(avg, u) }
  })
  const circ = ms.filter((m) => FIELDS.some(([k]) => m[k] !== null))
  const circChart = circ.map((m) => ({
    label: prettyDate(m.measured_on, 'd MMM'),
    ...Object.fromEntries(FIELDS.map(([k]) => [k, toDisplayLength(m[k], u)])),
  }))

  // Monthly comparison: average weight and latest circumference values per month.
  const months = new Map<string, BodyMeasurement[]>()
  for (const m of ms) { const k = m.measured_on.slice(0, 7); months.set(k, [...(months.get(k) ?? []), m]) }
  const monthRows = [...months.entries()].slice(-6).map(([k, rows]) => {
    const w = rows.filter((r) => r.weight_kg !== null)
    const latest = (key: (typeof FIELDS)[number][0]) => [...rows].reverse().find((r) => r[key] !== null)?.[key] ?? null
    return { month: k, weight: w.length ? w.reduce((a, r) => a + Number(r.weight_kg), 0) / w.length : null, waist: latest('waist_cm'), chest: latest('chest_cm'), arms: latest('arms_cm'), entries: rows.length }
  })
  const delta = (a: number | null, b: number | null, fmt: (n: number) => string) => (a === null || b === null ? '' : `${a - b >= 0 ? '+' : ''}${fmt(a - b)}`)

  const recent = [...ms].reverse().slice(0, 30)

  return (
    <div className="space-y-5">
      <PageHeader title="Body progress" description="Measurements and photos. Track the trend, not single days." />
      <div className="grid gap-4 lg:grid-cols-[1fr_1.5fr]">
        <Card id="measure" className="scroll-mt-20">
          <CardTitle className="mb-3">Add measurements</CardTitle>
          <MeasurementForm today={today} unit={u} lastWeightKg={profile.weight_kg} />
        </Card>
        <div className="space-y-4">
          <Card>
            <div className="mb-1 flex items-baseline justify-between"><CardTitle>Weight ({weightUnit(u)})</CardTitle><span className="text-xs text-muted">{weights.length} weigh-ins</span></div>
            <p className="mb-3 text-xs text-muted">Daily weight moves 0.5–2 kg with water, salt, carbs and digestion. The trend line (7-entry average) is what matters.</p>
            {weights.length < 2 ? <p className="py-8 text-center text-sm text-muted">Add at least two weigh-ins to see a chart.</p> : (
              <LineSeries data={weightChart} series={[{ key: 'weight', name: 'Weigh-in', color: 'var(--muted)', unit: ` ${weightUnit(u)}` }, { key: 'trend', name: 'Trend', unit: ` ${weightUnit(u)}` }]} />
            )}
          </Card>
          <Card>
            <CardTitle className="mb-3">Measurements ({lengthUnit(u)})</CardTitle>
            {circ.length < 2 ? <p className="py-8 text-center text-sm text-muted">Add waist, chest or arm measurements twice to see trends.</p> : (
              <LineSeries data={circChart} series={[
                { key: 'waist_cm', name: 'Waist', color: 'var(--primary)' }, { key: 'chest_cm', name: 'Chest', color: 'var(--info)' },
                { key: 'arms_cm', name: 'Arms', color: 'var(--secondary)' }, { key: 'thigh_cm', name: 'Thigh', color: 'var(--warning)' }, { key: 'hip_cm', name: 'Hip', color: 'var(--danger)' },
              ]} />
            )}
          </Card>
        </div>
      </div>

      {monthRows.length > 0 && (
        <Card className="overflow-x-auto">
          <CardTitle className="mb-3">Monthly comparison</CardTitle>
          <table className="w-full min-w-[520px] text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-muted"><tr><th className="py-2 font-medium">Month</th><th className="font-medium">Avg weight</th><th className="font-medium">Waist</th><th className="font-medium">Chest</th><th className="font-medium">Arms</th><th className="font-medium">Entries</th></tr></thead>
            <tbody className="divide-y divide-border">
              {monthRows.map((r, i) => {
                const prev = monthRows[i - 1]
                const wf = (n: number) => `${round(toDisplayWeight(Math.abs(n), u) ?? 0, 1) * Math.sign(n)}`
                const lf = (n: number) => `${round(toDisplayLength(Math.abs(n), u) ?? 0, 1) * Math.sign(n)}`
                return (
                  <tr key={r.month}>
                    <td className="py-2.5 font-medium">{prettyDate(`${r.month}-01`, 'MMM yyyy')}</td>
                    <td>{formatWeight(r.weight, u)} <span className="text-xs text-muted">{prev && delta(r.weight, prev.weight, wf)}</span></td>
                    <td>{formatLength(r.waist, u)} <span className="text-xs text-muted">{prev && delta(r.waist, prev.waist, lf)}</span></td>
                    <td>{formatLength(r.chest, u)} <span className="text-xs text-muted">{prev && delta(r.chest, prev.chest, lf)}</span></td>
                    <td>{formatLength(r.arms, u)} <span className="text-xs text-muted">{prev && delta(r.arms, prev.arms, lf)}</span></td>
                    <td className="text-muted">{r.entries}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-muted">For a lean transformation, a slowly falling or steady waist with steady or rising strength is a good sign — even if scale weight barely moves.</p>
        </Card>
      )}

      <Card>
        <CardTitle className="mb-3">History</CardTitle>
        {recent.length === 0 ? <EmptyState icon={Ruler} title="No measurements yet" description="Start with weight and waist. Measure at the same time of day, relaxed, tape level." className="py-6" /> : (
          <ul className="divide-y divide-border">
            {recent.map((m) => (
              <li key={m.id} className="flex items-center gap-3 py-2.5 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{prettyDate(m.measured_on)}</p>
                  <p className="text-xs text-muted">
                    {[m.weight_kg !== null && formatWeight(m.weight_kg, u), ...FIELDS.filter(([k]) => m[k] !== null).map(([k, l]) => `${l} ${formatLength(m[k], u)}`),
                      m.body_fat_pct !== null && `Body fat ${m.body_fat_pct}% (your measurement)`].filter(Boolean).join(' · ')}
                    {m.notes ? ` · ${m.notes}` : ''}
                  </p>
                </div>
                <DeleteMeasurementButton id={m.id} />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <CardTitle className="mb-1">Progress photos</CardTitle>
        <p className="mb-4 text-xs text-muted">Private to you (stored in your own folder, viewed via short-lived links). FitTrack never estimates body fat from photos — use them for your own visual comparison.</p>
        <PhotoGallery photos={photos} userId={user.id} today={today} />
      </Card>
    </div>
  )
}
