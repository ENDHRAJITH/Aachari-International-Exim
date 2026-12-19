import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bmi, bmrMifflin, calculateTargets, goalCalories, macroTargets, suggestedWaterMl } from '../lib/fitness/calculations.ts'
import { estimated1RM, recommend, sessionBests, setVolume } from '../lib/fitness/overload.ts'
import { cmToFeetInches, feetInchesToCm, fromDisplayWeight, toDisplayWeight } from '../lib/fitness/units.ts'
import { adaptExercise, DEFAULT_PLAN } from '../lib/fitness/plan.ts'
import { dayOfWeek, shiftDay, weekStart } from '../lib/dates.ts'

test('BMI and Mifflin-St Jeor for the initial profile (21y, 182 cm, 79 kg, male)', () => {
  assert.equal(Math.round(bmi(79, 182) * 10) / 10, 23.8)
  assert.equal(bmrMifflin(79, 182, 21, 'male'), 1827.5)
  assert.equal(bmrMifflin(60, 165, 30, 'female'), 600 + 1031.25 - 150 - 161)
})

test('targets: moderate activity recomposition stays near maintenance with 1.6–2.0 g/kg protein', () => {
  const t = calculateTargets({ weightKg: 79, heightCm: 182, age: 21, gender: 'male', activity: 'moderate', goal: 'recomp' })
  assert.equal(t.bmr, 1828)
  assert.equal(t.tdee, 2833)
  assert.equal(t.calories, 2680)
  assert.equal(t.protein_g, 142) // 1.8 g/kg
  assert.ok(t.protein_g / 79 >= 1.6 && t.protein_g / 79 <= 2.0)
  const kcalFromMacros = t.protein_g * 4 + t.carbs_g * 4 + t.fat_g * 9
  assert.ok(Math.abs(kcalFromMacros - t.calories) < 10)
})

test('fat loss deficit is moderate and never below BMR', () => {
  const tdee = 2833
  const kcal = goalCalories(tdee, 'fat_loss', 1828, 'male')
  assert.ok(tdee - kcal <= 500)
  assert.ok(kcal >= 1828)
  // A tiny person: floor applies
  assert.equal(goalCalories(1500, 'fat_loss', 1300, 'female'), 1300)
})

test('macro split: fat at least 0.6 g/kg and carbs never negative', () => {
  const m = macroTargets(1500, 100, 2.0)
  assert.ok(m.fat_g >= 60)
  assert.ok(m.carbs_g >= 0)
})

test('water suggestion', () => {
  assert.equal(suggestedWaterMl(79), 2750)
  assert.equal(suggestedWaterMl(40), 2000)
})

test('overload: all sets at top of range with reps in reserve -> small increase', () => {
  const a = recommend({
    repMin: 6, repMax: 10, equipment: 'barbell', slug: 'barbell-bench-press',
    lastSets: [10, 10, 10].map((reps) => ({ weight_kg: 40, reps, rir: 2, completed: true })),
  })
  assert.equal(a.action, 'increase')
  assert.equal(a.suggestedWeightKg, 42.5)
})

test('overload: top of range but to failure -> hold, never auto-increase', () => {
  const a = recommend({
    repMin: 6, repMax: 10, equipment: 'barbell',
    lastSets: [10, 10, 10].map((reps) => ({ weight_kg: 40, reps, rir: 0, completed: true })),
  })
  assert.equal(a.action, 'hold')
  assert.equal(a.suggestedWeightKg, 40)
})

test('overload: mixed reps -> hold; mostly below range -> reduce; no history -> new', () => {
  const mixed = recommend({ repMin: 8, repMax: 12, equipment: 'dumbbell', lastSets: [12, 10, 9].map((reps) => ({ weight_kg: 14, reps, rir: 2, completed: true })) })
  assert.equal(mixed.action, 'hold')
  const low = recommend({ repMin: 8, repMax: 12, equipment: 'machine', lastSets: [6, 5, 7].map((reps) => ({ weight_kg: 50, reps, rir: 1, completed: true })) })
  assert.equal(low.action, 'reduce')
  assert.ok((low.suggestedWeightKg ?? 0) < 50)
  assert.equal(recommend({ repMin: 8, repMax: 12, equipment: 'machine', lastSets: [] }).action, 'new')
})

test('records and volume', () => {
  const sets = [
    { weight_kg: 20, reps: 10, rir: 2, completed: true },
    { weight_kg: 20, reps: 9, rir: 1, completed: true },
    { weight_kg: 22.5, reps: 8, rir: 1, completed: true },
    { weight_kg: 30, reps: 5, rir: null, completed: false },
  ]
  assert.equal(setVolume(sets), 200 + 180 + 180)
  const bests = Object.fromEntries(sessionBests(sets).map((b) => [b.record_type, b.value]))
  assert.equal(bests.max_weight, 22.5)
  assert.equal(bests.best_set_volume, 200)
  assert.equal(Math.round(estimated1RM(100, 5)), 117)
})

test('unit conversions round-trip', () => {
  const { feet, inches } = cmToFeetInches(182)
  assert.equal(feet, 6)
  assert.equal(inches, 0)
  assert.ok(Math.abs(feetInchesToCm(6, 0) - 182.88) < 0.01)
  assert.equal(toDisplayWeight(79, 'imperial'), 174.2)
  assert.ok(Math.abs(fromDisplayWeight(174.2, 'imperial') - 79) < 0.05)
})

test('dates: week starts Monday, rest days are Sat/Sun in default plan', () => {
  assert.equal(weekStart('2026-12-19'), '2026-12-14') // Saturday -> Monday
  assert.equal(dayOfWeek('2026-12-19'), 6)
  assert.equal(shiftDay('2026-12-31', 1), '2027-01-01')
  const rest = DEFAULT_PLAN.filter((d) => d.isRest).map((d) => d.dayOfWeek).sort()
  assert.deepEqual(rest, [0, 6])
})

test('plan adaptation swaps exercises for equipment and injuries', () => {
  const mk = (slug: string, equipment: string, stress: string[], alternatives: string[]) => ({
    id: slug, user_id: null, slug, name: slug, primary_muscle: 'chest', secondary_muscles: [], categories: [], equipment,
    difficulty: 'beginner', instructions: [], form_cues: [], common_mistakes: [], sets_recommendation: null,
    reps_recommendation: null, rest_seconds: 90, media_url: null, alternatives, stress_areas: stress, is_timed: false,
  })
  const lib = new Map([
    ['barbell-squat', mk('barbell-squat', 'barbell', ['knee', 'lower_back'], ['goblet-squat', 'leg-press'])],
    ['goblet-squat', mk('goblet-squat', 'dumbbell', ['knee'], [])],
    ['leg-press', mk('leg-press', 'machine', ['knee'], [])],
  ] as const) as never
  const item = { slug: 'barbell-squat', sets: 3, repMin: 6, repMax: 10 }
  const dumbbells = adaptExercise(item, lib, { equipment: 'dumbbells_only', injuries: [], experience: 'intermediate', positionInDay: 0 })
  assert.equal(dumbbells?.slug, 'goblet-squat')
  const kneeInjury = adaptExercise(item, lib, { equipment: 'full_gym', injuries: ['knee'], experience: 'intermediate', positionInDay: 0 })
  assert.match(kneeInjury?.note ?? '', /pain-free/)
  const beginner = adaptExercise(item, lib, { equipment: 'full_gym', injuries: [], experience: 'beginner', positionInDay: 3 })
  assert.equal(beginner?.sets, 2)
})
