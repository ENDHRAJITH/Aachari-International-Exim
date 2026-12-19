// Progressive overload recommendations ("double progression") and personal-record maths.
// The app only ever RECOMMENDS a change — it never edits the user's weights automatically.

export interface LoggedSet {
  weight_kg: number
  reps: number
  rir: number | null
  completed: boolean
}

export interface OverloadInput {
  repMin: number
  repMax: number
  equipment: string
  slug?: string
  isTimed?: boolean
  lastSets: LoggedSet[] // previous session for this exercise
  lastDifficulty?: number | null // session RPE 1–10
}

export type OverloadAction = 'increase' | 'hold' | 'reduce' | 'new'

export interface OverloadAdvice {
  action: OverloadAction
  suggestedWeightKg: number | null
  headline: string
  detail: string
}

const LOWER_BODY_HEAVY = new Set(['barbell-squat', 'leg-press', 'romanian-deadlift', 'hip-thrust'])

/** Smallest sensible jump for the equipment. */
export function weightIncrement(equipment: string, slug?: string, currentKg = 0) {
  if (slug && LOWER_BODY_HEAVY.has(slug) && currentKg >= 60) return 5
  switch (equipment) {
    case 'barbell':
    case 'ez_bar':
    case 'machine':
    case 'cable':
      return 2.5
    case 'dumbbell':
      return currentKg < 10 ? 1 : 2
    default:
      return 0
  }
}

export function roundToPlate(kg: number, step = 0.5) {
  return Math.round(kg / step) * step
}

export function recommend(i: OverloadInput): OverloadAdvice {
  const sets = i.lastSets.filter((s) => s.completed && s.reps > 0)
  if (sets.length === 0) {
    return {
      action: 'new',
      suggestedWeightKg: null,
      headline: 'Find your starting weight',
      detail: `Pick a weight you can lift for ${i.repMin}–${i.repMax} ${i.isTimed ? 'seconds' : 'reps'} with good form and 2–3 reps left in reserve.`,
    }
  }

  const unit = i.isTimed ? 's' : ' reps'
  const topWeight = Math.max(...sets.map((s) => Number(s.weight_kg) || 0))
  const workSets = sets.filter((s) => (Number(s.weight_kg) || 0) === topWeight)
  const allAtTop = workSets.every((s) => s.reps >= i.repMax)
  const belowMin = workSets.filter((s) => s.reps < i.repMin).length
  const rirs = workSets.map((s) => s.rir).filter((r): r is number => r !== null && r !== undefined)
  const allToFailure = rirs.length === workSets.length && rirs.every((r) => r === 0)
  const veryHard = (i.lastDifficulty ?? 0) >= 9

  if (i.isTimed) {
    return allAtTop
      ? { action: 'increase', suggestedWeightKg: null, headline: 'Progress the hold', detail: `You held ${i.repMax}s on every set. Add 5–10 seconds or use a harder variation next time.` }
      : { action: 'hold', suggestedWeightKg: null, headline: 'Keep building time', detail: `Aim to reach ${i.repMax}${unit} on every set with good form.` }
  }

  if (allAtTop) {
    if (allToFailure || veryHard) {
      return {
        action: 'hold',
        suggestedWeightKg: topWeight,
        headline: `Repeat ${topWeight} kg`,
        detail: `You reached ${i.repMax} reps, but ${allToFailure ? 'every set was taken to failure (0 RIR)' : 'the session felt very hard'}. Repeat this weight and aim for 1–2 reps in reserve before adding load.`,
      }
    }
    const inc = weightIncrement(i.equipment, i.slug, topWeight)
    if (inc === 0 || topWeight === 0) {
      return {
        action: 'increase',
        suggestedWeightKg: topWeight || null,
        headline: 'Make it harder',
        detail: `You hit ${i.repMax} reps on all sets. Add a little load (e.g. a dumbbell or vest), slow the tempo, or move to a harder variation.`,
      }
    }
    const next = roundToPlate(topWeight + inc)
    return {
      action: 'increase',
      suggestedWeightKg: next,
      headline: `Try ${next} kg next time`,
      detail: `You reached the top of the ${i.repMin}–${i.repMax} range on every set at ${topWeight} kg. A small jump (+${inc} kg) is a good next step — expect reps to drop back toward ${i.repMin} and build up again. Only increase if technique stayed solid.`,
    }
  }

  if (belowMin > workSets.length / 2) {
    const lighter = roundToPlate(topWeight * 0.92, 0.5)
    return {
      action: 'reduce',
      suggestedWeightKg: lighter,
      headline: `Consider ${lighter} kg`,
      detail: `Most sets fell below ${i.repMin} reps at ${topWeight} kg. A ~5–10% lighter load keeps you in the target range. Fatigue, sleep and food also matter — one off day is normal.`,
    }
  }

  return {
    action: 'hold',
    suggestedWeightKg: topWeight,
    headline: `Stay at ${topWeight} kg`,
    detail: `Keep the weight and try to add a rep to each set. Increase once every set reaches ${i.repMax} reps with 1–2 reps in reserve.`,
  }
}

/** Epley estimated one-rep max. Only meaningful for sets of ~1–12 reps. */
export function estimated1RM(weightKg: number, reps: number) {
  if (weightKg <= 0 || reps <= 0) return 0
  if (reps === 1) return weightKg
  return weightKg * (1 + Math.min(reps, 12) / 30)
}

export interface RecordCandidate {
  record_type: 'max_weight' | 'best_e1rm' | 'best_set_volume' | 'max_reps'
  value: number
  weight_kg: number
  reps: number
}

/** Best values from one session's completed sets for a single exercise. */
export function sessionBests(sets: LoggedSet[]): RecordCandidate[] {
  const done = sets.filter((s) => s.completed && s.reps > 0)
  if (!done.length) return []
  const out: RecordCandidate[] = []
  const weighted = done.filter((s) => Number(s.weight_kg) > 0)
  if (weighted.length) {
    const heaviest = weighted.reduce((a, b) => (b.weight_kg > a.weight_kg || (b.weight_kg === a.weight_kg && b.reps > a.reps) ? b : a))
    out.push({ record_type: 'max_weight', value: Number(heaviest.weight_kg), weight_kg: Number(heaviest.weight_kg), reps: heaviest.reps })
    const e1 = weighted.reduce((a, b) => (estimated1RM(b.weight_kg, b.reps) > estimated1RM(a.weight_kg, a.reps) ? b : a))
    out.push({ record_type: 'best_e1rm', value: Math.round(estimated1RM(e1.weight_kg, e1.reps) * 10) / 10, weight_kg: Number(e1.weight_kg), reps: e1.reps })
    const vol = weighted.reduce((a, b) => (b.weight_kg * b.reps > a.weight_kg * a.reps ? b : a))
    out.push({ record_type: 'best_set_volume', value: Number(vol.weight_kg) * vol.reps, weight_kg: Number(vol.weight_kg), reps: vol.reps })
  } else {
    const most = done.reduce((a, b) => (b.reps > a.reps ? b : a))
    out.push({ record_type: 'max_reps', value: most.reps, weight_kg: 0, reps: most.reps })
  }
  return out
}

export function setVolume(sets: LoggedSet[]) {
  return sets.filter((s) => s.completed).reduce((acc, s) => acc + (Number(s.weight_kg) || 0) * s.reps, 0)
}

export const RECORD_LABELS: Record<RecordCandidate['record_type'], string> = {
  max_weight: 'Heaviest weight',
  best_e1rm: 'Best estimated 1RM',
  best_set_volume: 'Best set volume',
  max_reps: 'Most reps',
}
