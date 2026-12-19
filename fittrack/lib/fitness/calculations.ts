// Energy and macro estimates. These are population-level ESTIMATES, not prescriptions.
import type { ActivityLevel, Gender, Goal } from '@/lib/types'

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, { factor: number; label: string; hint: string }> = {
  sedentary: { factor: 1.2, label: 'Sedentary', hint: 'Desk job, little exercise' },
  light: { factor: 1.375, label: 'Lightly active', hint: 'Training 1–3 days/week' },
  moderate: { factor: 1.55, label: 'Moderately active', hint: 'Training 4–5 days/week' },
  very_active: { factor: 1.725, label: 'Very active', hint: 'Hard training 6–7 days/week or a physical job' },
}

export const GOALS: Record<Goal, { label: string; description: string }> = {
  maintain: { label: 'Maintain weight', description: 'Eat around maintenance and build strength.' },
  lean_gain: { label: 'Lean muscle gain', description: 'Small surplus (~+250 kcal) to support muscle gain with minimal fat.' },
  recomp: { label: 'Body recomposition', description: 'Near maintenance (~−150 kcal) with high protein: build muscle, slowly lose fat.' },
  fat_loss: { label: 'Gradual fat loss', description: 'Moderate deficit (~15%, max 500 kcal) for about 0.25–0.5% body weight per week.' },
}

export function bmi(weightKg: number, heightCm: number) {
  const m = heightCm / 100
  if (!m) return 0
  return weightKg / (m * m)
}

export function bmiCategory(value: number) {
  if (value <= 0) return '—'
  if (value < 18.5) return 'Underweight'
  if (value < 25) return 'Healthy range'
  if (value < 30) return 'Overweight'
  return 'Obese range'
}

/** Mifflin–St Jeor resting energy expenditure (kcal/day). */
export function bmrMifflin(weightKg: number, heightCm: number, age: number, gender: Gender | null) {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age
  if (gender === 'male') return base + 5
  if (gender === 'female') return base - 161
  return base - 78 // midpoint when sex is not specified
}

export function tdee(bmr: number, activity: ActivityLevel) {
  return bmr * ACTIVITY_MULTIPLIERS[activity].factor
}

/** Goal adjustment, bounded so the target never becomes an aggressive deficit. */
export function goalCalories(tdeeKcal: number, goal: Goal, bmr: number, gender: Gender | null) {
  let target: number
  switch (goal) {
    case 'lean_gain':
      target = tdeeKcal + 250
      break
    case 'recomp':
      target = tdeeKcal - 150
      break
    case 'fat_loss':
      target = tdeeKcal - Math.min(500, tdeeKcal * 0.15)
      break
    default:
      target = tdeeKcal
  }
  // Safety floor: never below resting expenditure or a general minimum.
  const floor = Math.max(bmr, gender === 'female' ? 1300 : 1500)
  return Math.round(Math.max(target, floor) / 10) * 10
}

export interface MacroTargets {
  calories: number
  protein_g: number
  carbs_g: number
  fat_g: number
  fibre_g: number
}

/**
 * Protein from body weight (default 1.8 g/kg, range 1.6–2.0), fat at 25% of energy but at least 0.6 g/kg,
 * carbohydrates fill the remainder. Fibre ~14 g per 1000 kcal.
 */
export function macroTargets(calories: number, weightKg: number, proteinPerKg = 1.8): MacroTargets {
  const protein = Math.round(weightKg * proteinPerKg)
  const fat = Math.round(Math.max((calories * 0.25) / 9, weightKg * 0.6))
  const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4))
  const fibre = Math.round((calories / 1000) * 14)
  return { calories, protein_g: protein, carbs_g: carbs, fat_g: fat, fibre_g: fibre }
}

export interface EnergyInput {
  weightKg: number
  heightCm: number
  age: number
  gender: Gender | null
  activity: ActivityLevel
  goal: Goal
  proteinPerKg?: number
}

export function calculateTargets(i: EnergyInput) {
  const bmr = bmrMifflin(i.weightKg, i.heightCm, i.age, i.gender)
  const maintenance = tdee(bmr, i.activity)
  const calories = goalCalories(maintenance, i.goal, bmr, i.gender)
  return {
    bmi: bmi(i.weightKg, i.heightCm),
    bmr: Math.round(bmr),
    tdee: Math.round(maintenance),
    ...macroTargets(calories, i.weightKg, i.proteinPerKg ?? 1.8),
  }
}

/** Starting hydration goal: ~35 ml/kg, rounded to 250 ml, clamped to 2–4.5 L. */
export function suggestedWaterMl(weightKg: number) {
  const ml = Math.round((weightKg * 35) / 250) * 250
  return Math.min(4500, Math.max(2000, ml))
}
