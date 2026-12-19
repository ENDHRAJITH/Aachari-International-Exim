import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { Info } from 'lucide-react'
import { getOnboardedContext } from '@/lib/data/context'
import { getDayNutrition } from '@/lib/data/queries'
import { isIsoDay, shiftDay } from '@/lib/dates'
import { pct, round } from '@/lib/utils'
import type { FoodItem } from '@/lib/types'
import { PageHeader } from '@/components/ui/page-header'
import { Card } from '@/components/ui/card'
import { ProgressBar, ProgressRing } from '@/components/ui/progress'
import { DateNav } from '@/components/ui/date-nav'
import { NutritionDay } from '@/components/nutrition/nutrition-day'

export const metadata: Metadata = { title: 'Nutrition' }

export default async function NutritionPage({ searchParams }: PageProps<'/nutrition'>) {
  const sp = await searchParams
  const { user, supabase, profile, goal, today } = await getOnboardedContext()
  const date = isIsoDay(typeof sp.date === 'string' ? sp.date : '') && (sp.date as string) <= today ? (sp.date as string) : today
  const [{ logs, totals }, { data: foods }] = await Promise.all([
    getDayNutrition(supabase, user.id, date),
    supabase.from('food_items').select('*').order('name'),
  ])
  const t = goal ?? { calorie_target: 2500, protein_g: 140, carbs_g: 300, fat_g: 70, fibre_g: 35 }
  const remaining = t.calorie_target - totals.calories
  const macros = [
    { label: 'Protein', value: totals.protein_g, target: t.protein_g, color: 'bg-secondary' },
    { label: 'Carbs', value: totals.carbs_g, target: t.carbs_g, color: 'bg-info' },
    { label: 'Fat', value: totals.fat_g, target: t.fat_g, color: 'bg-warning' },
    { label: 'Fibre', value: totals.fibre_g, target: t.fibre_g, color: 'bg-primary' },
  ]

  return (
    <div className="space-y-5">
      <PageHeader title="Nutrition" description="Track meals and macros against your targets." actions={<DateNav date={date} today={today} basePath="/nutrition" />} />
      <Card className="grid items-center gap-5 sm:grid-cols-[auto_1fr]">
        <div className="mx-auto">
          <ProgressRing value={pct(totals.calories, t.calorie_target)} size={150} stroke={12}>
            <div><p className="text-3xl font-bold">{Math.round(totals.calories)}</p><p className="text-xs text-muted">of {t.calorie_target} kcal</p></div>
          </ProgressRing>
          <p className="mt-2 text-center text-sm text-muted">{remaining >= 0 ? `${Math.round(remaining)} kcal remaining` : `${Math.round(-remaining)} kcal over target`}</p>
        </div>
        <div className="space-y-3">
          {macros.map((m) => (
            <div key={m.label}>
              <div className="mb-1 flex justify-between text-sm"><span className="font-medium">{m.label}</span><span className="text-muted">{round(m.value, 1)} / {m.target} g</span></div>
              <ProgressBar value={pct(m.value, m.target)} barClassName={m.color} label={m.label} />
            </div>
          ))}
          <p className="flex gap-1.5 text-xs text-muted"><Info className="size-3.5 shrink-0" aria-hidden />Targets are estimates. <Link href="/profile" className="text-primary hover:underline">Adjust targets</Link> · <Link href="/nutrition/food-database" className="text-primary hover:underline">Food database</Link></p>
        </div>
      </Card>
      <Suspense>
        <NutritionDay date={date} yesterday={shiftDay(date, -1)} logs={logs} foods={(foods ?? []) as FoodItem[]} vegOnly={profile.diet_preference === 'vegetarian'} />
      </Suspense>
    </div>
  )
}
