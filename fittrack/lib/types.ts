// Row shapes for the tables in supabase/migrations. Numeric columns come back from PostgREST as
// numbers (or strings for very large numerics); always pass them through Number() before maths.

export type Goal = 'maintain' | 'lean_gain' | 'recomp' | 'fat_loss'
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'very_active'
export type Experience = 'beginner' | 'intermediate' | 'advanced'
export type DietPreference = 'vegetarian' | 'non_vegetarian' | 'both' | 'eggetarian'
export type Equipment = 'full_gym' | 'dumbbells_only' | 'bodyweight'
export type UnitSystem = 'metric' | 'imperial'
export type Theme = 'dark' | 'light' | 'system'
export type Gender = 'male' | 'female' | 'other'
export type Injury = 'shoulder' | 'lower_back' | 'knee' | 'elbow' | 'wrist'

export interface Profile {
  id: string
  full_name: string | null
  age: number | null
  height_cm: number | null
  weight_kg: number | null
  gender: Gender | null
  activity_level: ActivityLevel
  experience_level: Experience
  diet_preference: DietPreference
  equipment: Equipment
  injuries: Injury[]
  unit_system: UnitSystem
  theme: Theme
  water_target_ml: number
  sleep_target_hours: number
  step_target: number
  onboarded: boolean
}

export interface UserGoal {
  id: string
  user_id: string
  goal: Goal
  protein_per_kg: number
  calorie_target: number
  protein_g: number
  carbs_g: number
  fat_g: number
  fibre_g: number
  is_custom: boolean
  is_active: boolean
  created_at: string
}

export const MUSCLES = [
  'chest', 'upper_chest', 'back', 'lats', 'traps', 'shoulders', 'front_delts', 'side_delts', 'rear_delts',
  'biceps', 'triceps', 'forearms', 'quadriceps', 'hamstrings', 'glutes', 'calves', 'abs', 'core',
] as const
export type Muscle = (typeof MUSCLES)[number]

export const EXERCISE_CATEGORIES = ['compound', 'isolation', 'machine', 'dumbbell', 'barbell', 'cable', 'bodyweight'] as const
export const EXERCISE_EQUIPMENT = ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'ez_bar', 'other'] as const

export interface Exercise {
  id: string
  user_id: string | null
  slug: string
  name: string
  primary_muscle: Muscle
  secondary_muscles: string[]
  categories: string[]
  equipment: (typeof EXERCISE_EQUIPMENT)[number]
  difficulty: Experience
  instructions: string[]
  form_cues: string[]
  common_mistakes: string[]
  sets_recommendation: string | null
  reps_recommendation: string | null
  rest_seconds: number
  media_url: string | null
  alternatives: string[]
  stress_areas: string[]
  is_timed: boolean
}

export interface WorkoutDay {
  id: string
  template_id: string
  day_of_week: number
  title: string
  focus: string | null
  is_rest_day: boolean
  notes: string | null
}

export interface WorkoutExercise {
  id: string
  workout_day_id: string
  exercise_id: string
  position: number
  target_sets: number
  rep_min: number
  rep_max: number
  rest_seconds: number
  per_side: boolean
  notes: string | null
  exercise?: Exercise
}

export interface WorkoutSession {
  id: string
  workout_day_id: string | null
  title: string
  session_date: string
  started_at: string
  ended_at: string | null
  status: 'in_progress' | 'completed' | 'abandoned'
  duration_seconds: number | null
  total_volume_kg: number
  readiness: number | null
  perceived_difficulty: number | null
  is_lighter_session: boolean
  notes: string | null
}

export interface WorkoutSet {
  id: string
  session_id: string
  exercise_id: string
  exercise_order: number
  set_number: number
  target_rep_min: number | null
  target_rep_max: number | null
  weight_kg: number
  reps: number
  rir: number | null
  completed: boolean
  completed_at: string | null
  created_at?: string
}

export interface PersonalRecord {
  id: string
  exercise_id: string
  record_type: 'max_weight' | 'best_e1rm' | 'best_set_volume' | 'max_reps'
  value: number
  weight_kg: number | null
  reps: number | null
  session_id: string | null
  achieved_at: string
}

export const MEAL_TYPES = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'mid_morning', label: 'Mid-morning snack' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'evening_snack', label: 'Evening snack' },
  { value: 'pre_workout', label: 'Pre-workout' },
  { value: 'post_workout', label: 'Post-workout' },
  { value: 'dinner', label: 'Dinner' },
] as const
export type MealType = (typeof MEAL_TYPES)[number]['value']

export const FOOD_CATEGORIES = ['breakfast', 'lunch', 'dinner', 'snack', 'protein', 'fruit', 'dairy', 'grain', 'beverage', 'other'] as const

export interface FoodItem {
  id: string
  user_id: string | null
  name: string
  category: (typeof FOOD_CATEGORIES)[number]
  serving_description: string
  serving_grams: number | null
  calories: number
  protein_g: number
  carbs_g: number
  fat_g: number
  fibre_g: number
  is_vegetarian: boolean
  source: string
}

export interface FoodLog {
  id: string
  food_item_id: string | null
  log_date: string
  meal_type: MealType
  logged_time: string | null
  food_name: string
  serving_description: string | null
  quantity: number
  calories: number
  protein_g: number
  carbs_g: number
  fat_g: number
  fibre_g: number
}

export interface WaterLog {
  id: string
  log_date: string
  amount_ml: number
  logged_at: string
}

export interface SleepLog {
  id: string
  sleep_date: string
  bedtime: string
  wake_time: string
  duration_minutes: number
  quality: number | null
  notes: string | null
}

export interface BodyMeasurement {
  id: string
  measured_on: string
  weight_kg: number | null
  waist_cm: number | null
  chest_cm: number | null
  arms_cm: number | null
  thigh_cm: number | null
  hip_cm: number | null
  body_fat_pct: number | null
  notes: string | null
}

export interface ProgressPhoto {
  id: string
  taken_on: string
  storage_path: string
  pose: 'front' | 'side' | 'back' | 'other'
  notes: string | null
  signed_url?: string | null
}

export interface Habit {
  id: string
  name: string
  days: number[]
  position: number
  is_default: boolean
  archived: boolean
}

export interface HabitLog {
  id: string
  habit_id: string
  log_date: string
  completed: boolean
}

export type ActionResult<T = undefined> = { ok: true; data?: T; message?: string } | { ok: false; error: string }
