import type { Metadata } from 'next'
import { Info } from 'lucide-react'
import { getOnboardedContext } from '@/lib/data/context'
import { ACTIVITY_MULTIPLIERS, bmiCategory, calculateTargets, GOALS } from '@/lib/fitness/calculations'
import { formatHeight, formatWeight } from '@/lib/fitness/units'
import { PageHeader } from '@/components/ui/page-header'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { StatCard } from '@/components/ui/stat-card'
import { ProfileForm } from '@/components/settings/profile-form'
import { TargetsForm } from '@/components/settings/targets-form'

export const metadata: Metadata = { title: 'Profile & targets' }

export default async function ProfilePage() {
  const { profile, goal } = await getOnboardedContext()
  const u = profile.unit_system
  const calc = profile.age && profile.height_cm && profile.weight_kg
    ? calculateTargets({ weightKg: profile.weight_kg, heightCm: profile.height_cm, age: profile.age, gender: profile.gender, activity: profile.activity_level, goal: goal?.goal ?? 'recomp', proteinPerKg: goal?.protein_per_kg ?? 1.8 })
    : null

  return (
    <div className="space-y-5">
      <PageHeader title="Profile & targets" description={`${formatHeight(profile.height_cm, u)} · ${formatWeight(profile.weight_kg, u)} · ${profile.age ?? '—'} years`} />
      {calc && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="BMI" value={calc.bmi.toFixed(1)} sub={`${bmiCategory(calc.bmi)} · BMI ignores muscle mass`} />
          <StatCard label="BMR (Mifflin-St Jeor)" value={calc.bmr} unit="kcal" sub="Energy at complete rest" />
          <StatCard label="Maintenance (TDEE)" value={calc.tdee} unit="kcal" sub={`${ACTIVITY_MULTIPLIERS[profile.activity_level].label} × ${ACTIVITY_MULTIPLIERS[profile.activity_level].factor}`} />
          <StatCard label="Current target" value={goal?.calorie_target ?? calc.calories} unit="kcal" sub={`${GOALS[goal?.goal ?? 'recomp'].label}${goal?.is_custom ? ' · custom' : ''}`} />
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardTitle>Profile</CardTitle><CardDescription className="mb-4">Used for energy estimates and plan adaptation.</CardDescription><ProfileForm profile={profile} /></Card>
        <Card><CardTitle>Nutrition targets</CardTitle><CardDescription className="mb-4">Calculated from your profile and goal, or set your own.</CardDescription><TargetsForm profile={profile} goal={goal} /></Card>
      </div>
      <Card className="flex gap-3 text-sm text-muted">
        <Info className="mt-0.5 size-4 shrink-0 text-info" aria-hidden />
        <p>These numbers are estimates from standard formulas (Mifflin-St Jeor BMR × activity factor) and can be off by 10% or more for any individual. Use them as a starting point: watch your 2–4 week weight and waist trend and adjust by 100–200 kcal at a time. This is not medical advice — consult a doctor or registered dietitian if you have a medical condition, are under 18, or have a history of disordered eating.</p>
      </Card>
    </div>
  )
}
