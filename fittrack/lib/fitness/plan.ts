// Default 5-day plan template and the logic that personalises it for a user.
// These are starting templates — every exercise, set, rep range and training day is editable later.
import type { Equipment, Experience, Exercise, Injury } from '@/lib/types'

export interface PlanExercise {
  slug: string
  sets: number
  repMin: number
  repMax: number
  rest?: number
  perSide?: boolean
}

export interface PlanDay {
  dayOfWeek: number // 0 = Sunday
  title: string
  focus: string
  isRest: boolean
  notes?: string
  exercises: PlanExercise[]
}

const e = (slug: string, sets: number, repMin: number, repMax: number, extra: Partial<PlanExercise> = {}): PlanExercise => ({
  slug, sets, repMin, repMax, ...extra,
})

export const DEFAULT_PLAN: PlanDay[] = [
  {
    dayOfWeek: 1, title: 'Chest + Triceps', focus: 'Push — chest and triceps', isRest: false,
    exercises: [
      e('barbell-bench-press', 3, 6, 10, { rest: 150 }),
      e('incline-dumbbell-press', 3, 8, 12),
      e('machine-chest-press', 2, 10, 12),
      e('cable-fly', 2, 12, 15),
      e('rope-pushdown', 3, 10, 15),
      e('overhead-cable-extension', 2, 10, 15),
    ],
  },
  {
    dayOfWeek: 2, title: 'Back + Biceps', focus: 'Pull — back and biceps', isRest: false,
    exercises: [
      e('lat-pulldown', 3, 8, 12),
      e('chest-supported-row', 3, 8, 12),
      e('seated-cable-row', 2, 10, 12),
      e('straight-arm-pulldown', 2, 12, 15),
      e('dumbbell-curl', 3, 10, 12),
      e('hammer-curl', 2, 10, 12),
    ],
  },
  {
    dayOfWeek: 3, title: 'Legs + Calves', focus: 'Lower body and core', isRest: false,
    exercises: [
      e('barbell-squat', 3, 6, 10, { rest: 180 }),
      e('leg-press', 3, 10, 12),
      e('leg-extension', 2, 12, 15),
      e('seated-leg-curl', 3, 10, 15),
      e('standing-calf-raise', 3, 12, 15),
      e('plank', 3, 30, 60),
    ],
  },
  {
    dayOfWeek: 4, title: 'Shoulders + Arms', focus: 'Delts, biceps and triceps', isRest: false,
    exercises: [
      e('dumbbell-shoulder-press', 3, 8, 12),
      e('dumbbell-lateral-raise', 3, 12, 15),
      e('reverse-pec-deck', 3, 12, 15),
      e('face-pull', 2, 12, 15),
      e('ez-bar-curl', 2, 10, 12),
      e('cable-triceps-pushdown', 2, 10, 15),
      e('hammer-curl', 2, 10, 12),
    ],
  },
  {
    dayOfWeek: 5, title: 'Upper + Lower Accessories', focus: 'Full-body accessory work', isRest: false,
    exercises: [
      e('incline-machine-press', 2, 10, 12),
      e('lat-pulldown', 2, 10, 12),
      e('seated-cable-row', 2, 10, 12),
      e('bulgarian-split-squat', 2, 8, 10, { perSide: true }),
      e('romanian-deadlift', 2, 8, 10),
      e('dumbbell-lateral-raise', 2, 12, 15),
      e('cable-crunch', 2, 12, 15),
    ],
  },
  {
    dayOfWeek: 6, title: 'Rest / Active Recovery', focus: 'Optional light walk, mobility, stretching', isRest: true,
    notes: 'Optional 20–40 min easy walk, 10–15 min mobility and stretching. Keep tracking food, water and sleep.',
    exercises: [],
  },
  {
    dayOfWeek: 0, title: 'Complete Rest', focus: 'Recovery, weekly review, next-week preparation', isRest: true,
    notes: 'Rest fully. Review the weekly report, update body weight, plan meals and preview next week.',
    exercises: [],
  },
]

const EQUIPMENT_ALLOWED: Record<Equipment, Set<string>> = {
  full_gym: new Set(['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'ez_bar', 'other']),
  dumbbells_only: new Set(['dumbbell', 'bodyweight']),
  bodyweight: new Set(['bodyweight']),
}

export interface AdaptedExercise extends PlanExercise {
  exerciseId: string
  note: string | null
}

/**
 * Picks the planned exercise or a suitable alternative given equipment and injuries, and trims
 * volume for beginners. Returns null when nothing suitable exists (the slot is dropped).
 */
export function adaptExercise(
  item: PlanExercise,
  bySlug: Map<string, Exercise>,
  opts: { equipment: Equipment; injuries: Injury[]; experience: Experience; positionInDay: number },
): AdaptedExercise | null {
  const allowed = EQUIPMENT_ALLOWED[opts.equipment]
  const original = bySlug.get(item.slug)
  if (!original) return null

  const fits = (x: Exercise) => allowed.has(x.equipment)
  const safe = (x: Exercise) => !x.stress_areas.some((a) => opts.injuries.includes(a as Injury))

  const candidates = [original, ...original.alternatives.map((s) => bySlug.get(s)).filter((x): x is Exercise => !!x)]
  let chosen = candidates.find((x) => fits(x) && safe(x))
  let note: string | null = null

  if (chosen && chosen.id !== original.id) {
    note = !fits(original)
      ? `Swapped from ${original.name} for your available equipment.`
      : `Swapped from ${original.name} to reduce ${original.stress_areas.filter((a) => opts.injuries.includes(a as Injury)).join('/')} stress.`
  }
  if (!chosen) {
    chosen = candidates.find(fits)
    if (!chosen) return null
    note = 'Use a pain-free range of motion and a lighter load. Skip it if it causes pain.'
  }

  let sets = item.sets
  if (opts.experience === 'beginner' && opts.positionInDay >= 2) sets = Math.max(2, sets - 1)
  if (opts.experience === 'beginner' && chosen.difficulty === 'advanced') note = (note ? `${note} ` : '') + 'Advanced movement — learn it with light weight first.'

  return {
    ...item,
    slug: chosen.slug,
    sets,
    rest: item.rest ?? chosen.rest_seconds,
    exerciseId: chosen.id,
    note,
  }
}

export interface DefaultHabit {
  name: string
  days: number[]
}

const ALL = [0, 1, 2, 3, 4, 5, 6]

export function defaultHabits(trainingDays: number[]): DefaultHabit[] {
  return [
    { name: 'Wake up on time', days: ALL },
    { name: 'Drink water', days: ALL },
    { name: 'Eat breakfast', days: ALL },
    { name: 'Meet protein goal', days: ALL },
    { name: 'Complete workout', days: trainingDays },
    { name: 'Complete daily steps', days: ALL },
    { name: 'Eat balanced meals', days: ALL },
    { name: 'Sleep on time', days: ALL },
    // Saturday recovery checklist
    { name: 'Light walk (optional)', days: [6] },
    { name: 'Mobility & stretching (10–15 min)', days: [6] },
    { name: 'Recovery check-in: soreness & energy', days: [6] },
    // Sunday planning checklist
    { name: 'Review weekly report', days: [0] },
    { name: 'Update body weight', days: [0] },
    { name: 'Plan meals for the week', days: [0] },
    { name: "Preview next week's workouts", days: [0] },
  ]
}
