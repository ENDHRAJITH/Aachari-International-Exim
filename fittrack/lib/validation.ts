// Zod schemas shared by client forms (react-hook-form) and server actions (re-validated there).
import { z } from 'zod'
import { MEAL_TYPES, MUSCLES, EXERCISE_EQUIPMENT, FOOD_CATEGORIES } from '@/lib/types'

const optionalNumber = (min: number, max: number) =>
  z.preprocess((v) => (v === '' || v === null || v === undefined || Number.isNaN(v) ? undefined : Number(v)), z.number().min(min).max(max).optional())

export const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date')
export const uuid = z.uuid()

export const emailSchema = z.string().trim().pipe(z.email('Enter a valid email'))
export const passwordSchema = z.string().min(8, 'Use at least 8 characters').max(72)

export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, 'Enter your password') })
export const signupSchema = z.object({ fullName: z.string().trim().min(1, 'Enter your name').max(80), email: emailSchema, password: passwordSchema })
export const resetRequestSchema = z.object({ email: emailSchema })
export const newPasswordSchema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: 'Passwords do not match', path: ['confirm'] })

export const INJURIES = ['shoulder', 'lower_back', 'knee', 'elbow', 'wrist'] as const

/** Profile values are always submitted in METRIC (forms convert before submitting). */
export const profileSchema = z.object({
  full_name: z.string().trim().max(80).optional().or(z.literal('')),
  age: z.coerce.number().int().min(13, 'Age must be 13+').max(100),
  height_cm: z.coerce.number().min(100, 'Check height').max(250, 'Check height'),
  weight_kg: z.coerce.number().min(30, 'Check weight').max(300, 'Check weight'),
  gender: z.enum(['male', 'female', 'other']),
  activity_level: z.enum(['sedentary', 'light', 'moderate', 'very_active']),
  experience_level: z.enum(['beginner', 'intermediate', 'advanced']),
  diet_preference: z.enum(['vegetarian', 'non_vegetarian', 'both', 'eggetarian']),
  equipment: z.enum(['full_gym', 'dumbbells_only', 'bodyweight']),
  injuries: z.array(z.enum(INJURIES)).default([]),
})
export type ProfileInput = z.infer<typeof profileSchema>

export const onboardingSchema = profileSchema.extend({
  goal: z.enum(['maintain', 'lean_gain', 'recomp', 'fat_loss']),
  protein_per_kg: z.coerce.number().min(1.6).max(2.0),
  training_days: z.array(z.number().int().min(0).max(6)).min(1, 'Pick at least one training day').max(7),
  unit_system: z.enum(['metric', 'imperial']),
})
export type OnboardingInput = z.infer<typeof onboardingSchema>

export const preferencesSchema = z.object({
  unit_system: z.enum(['metric', 'imperial']),
  theme: z.enum(['dark', 'light', 'system']),
  water_target_ml: z.coerce.number().int().min(500).max(8000),
  sleep_target_hours: z.coerce.number().min(4).max(12),
  step_target: z.coerce.number().int().min(0).max(50000),
})

export const targetsSchema = z.object({
  goal: z.enum(['maintain', 'lean_gain', 'recomp', 'fat_loss']),
  protein_per_kg: z.coerce.number().min(1.2).max(2.4),
  custom: z.boolean(),
  calorie_target: optionalNumber(1200, 6000),
  protein_g: optionalNumber(30, 400),
  carbs_g: optionalNumber(0, 900),
  fat_g: optionalNumber(20, 300),
})

export const foodItemSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  category: z.enum(FOOD_CATEGORIES),
  serving_description: z.string().trim().min(1, 'Describe the serving').max(80),
  serving_grams: optionalNumber(0, 5000),
  calories: z.coerce.number().min(0).max(5000),
  protein_g: z.coerce.number().min(0).max(500),
  carbs_g: z.coerce.number().min(0).max(1000),
  fat_g: z.coerce.number().min(0).max(500),
  fibre_g: z.coerce.number().min(0).max(200),
  is_vegetarian: z.boolean(),
  source: z.string().trim().min(1, 'Say where the values came from').max(160),
})
export type FoodItemInput = z.infer<typeof foodItemSchema>

export const foodLogSchema = z.object({
  food_item_id: uuid,
  log_date: isoDay,
  meal_type: z.enum(MEAL_TYPES.map((m) => m.value) as [string, ...string[]]),
  quantity: z.coerce.number().positive('Quantity must be more than 0').max(50),
  logged_time: z.string().regex(/^\d{2}:\d{2}$/).optional().or(z.literal('')),
})

export const waterSchema = z.object({ amount_ml: z.coerce.number().int().min(1).max(5000), log_date: isoDay })

export const sleepSchema = z
  .object({
    bedtime: z.iso.datetime({ offset: true }),
    wake_time: z.iso.datetime({ offset: true }),
    sleep_date: isoDay,
    quality: z.coerce.number().int().min(1).max(5).optional(),
    notes: z.string().max(500).optional().or(z.literal('')),
  })
  .refine((v) => new Date(v.wake_time) > new Date(v.bedtime), { message: 'Wake-up must be after bedtime', path: ['wake_time'] })
  .refine((v) => new Date(v.wake_time).getTime() - new Date(v.bedtime).getTime() <= 20 * 3600 * 1000, { message: 'Sleep longer than 20 hours? Check the dates.', path: ['wake_time'] })

export const measurementSchema = z
  .object({
    measured_on: isoDay,
    weight_kg: optionalNumber(30, 300),
    waist_cm: optionalNumber(30, 250),
    chest_cm: optionalNumber(30, 250),
    arms_cm: optionalNumber(10, 100),
    thigh_cm: optionalNumber(20, 150),
    hip_cm: optionalNumber(30, 250),
    body_fat_pct: optionalNumber(2, 70),
    notes: z.string().max(300).optional().or(z.literal('')),
  })
  .refine((v) => [v.weight_kg, v.waist_cm, v.chest_cm, v.arms_cm, v.thigh_cm, v.hip_cm, v.body_fat_pct].some((x) => x !== undefined), {
    message: 'Enter at least one measurement',
    path: ['weight_kg'],
  })

export const habitSchema = z.object({
  name: z.string().trim().min(1, 'Name the habit').max(80),
  days: z.array(z.number().int().min(0).max(6)).min(1, 'Pick at least one day'),
})

export const customExerciseSchema = z.object({
  name: z.string().trim().min(2).max(80),
  primary_muscle: z.enum(MUSCLES),
  equipment: z.enum(EXERCISE_EQUIPMENT),
  categories: z.array(z.string()).default([]),
  instructions: z.string().max(2000).optional().or(z.literal('')),
  media_url: z.string().trim().regex(/^https:\/\/\S+$/, 'Enter a full https:// link').optional().or(z.literal('')),
  rest_seconds: z.coerce.number().int().min(0).max(600).default(90),
})

export const planExerciseSchema = z
  .object({
    target_sets: z.coerce.number().int().min(1).max(10),
    rep_min: z.coerce.number().int().min(1).max(300),
    rep_max: z.coerce.number().int().min(1).max(300),
    rest_seconds: z.coerce.number().int().min(0).max(600),
    notes: z.string().max(200).optional().or(z.literal('')),
  })
  .refine((v) => v.rep_max >= v.rep_min, { message: 'Max reps must be ≥ min reps', path: ['rep_max'] })

export const setLogSchema = z.object({
  session_id: uuid,
  exercise_id: uuid,
  exercise_order: z.number().int().min(0).max(50),
  set_number: z.number().int().min(1).max(20),
  target_rep_min: z.number().int().min(1).max(300).nullable(),
  target_rep_max: z.number().int().min(1).max(300).nullable(),
  weight_kg: z.number().min(0).max(1000),
  reps: z.number().int().min(0).max(600),
  rir: z.number().int().min(0).max(5).nullable(),
  completed: z.boolean(),
})
