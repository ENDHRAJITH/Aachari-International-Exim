-- FitTrack AI — core schema
-- Every user-owned table carries user_id -> auth.users(id) and is protected by RLS.
-- Shared reference rows (exercise library, food database) have user_id NULL and are read-only to users.

create extension if not exists pgcrypto;

-- ─────────────────────────────────────────────────────────────
-- Helpers
-- ─────────────────────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ─────────────────────────────────────────────────────────────
-- profiles (1:1 with auth.users)
-- ─────────────────────────────────────────────────────────────
create table public.profiles (
  id                 uuid primary key references auth.users (id) on delete cascade,
  full_name          text,
  age                smallint check (age between 13 and 100),
  height_cm          numeric(5,1) check (height_cm between 100 and 250),
  weight_kg          numeric(5,1) check (weight_kg between 30 and 300),
  gender             text check (gender in ('male','female','other')),
  activity_level     text not null default 'moderate'
                       check (activity_level in ('sedentary','light','moderate','very_active')),
  experience_level   text not null default 'beginner'
                       check (experience_level in ('beginner','intermediate','advanced')),
  diet_preference    text not null default 'both'
                       check (diet_preference in ('vegetarian','non_vegetarian','both','eggetarian')),
  equipment          text not null default 'full_gym'
                       check (equipment in ('full_gym','dumbbells_only','bodyweight')),
  injuries           text[] not null default '{}',
  unit_system        text not null default 'metric' check (unit_system in ('metric','imperial')),
  theme              text not null default 'dark' check (theme in ('dark','light','system')),
  water_target_ml    integer not null default 3000 check (water_target_ml between 500 and 8000),
  sleep_target_hours numeric(3,1) not null default 8 check (sleep_target_hours between 4 and 12),
  step_target        integer not null default 8000 check (step_target between 0 and 50000),
  onboarded          boolean not null default false,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Create an empty profile row for every new auth user.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', null))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─────────────────────────────────────────────────────────────
-- user_goals (history of goals/targets; one active row per user)
-- ─────────────────────────────────────────────────────────────
create table public.user_goals (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  goal             text not null check (goal in ('maintain','lean_gain','recomp','fat_loss')),
  protein_per_kg   numeric(3,1) not null default 1.8 check (protein_per_kg between 1.2 and 2.4),
  calorie_target   integer not null check (calorie_target between 1200 and 6000),
  protein_g        integer not null check (protein_g between 30 and 400),
  carbs_g          integer not null check (carbs_g between 0 and 900),
  fat_g            integer not null check (fat_g between 20 and 300),
  fibre_g          integer not null default 30 check (fibre_g between 0 and 100),
  is_custom        boolean not null default false,  -- true when the user overrode calculated targets
  is_active        boolean not null default true,
  focus_notes      text,
  created_at       timestamptz not null default now()
);
create unique index user_goals_one_active on public.user_goals (user_id) where is_active;
create index user_goals_user_idx on public.user_goals (user_id, created_at desc);

-- ─────────────────────────────────────────────────────────────
-- exercises (library; user_id NULL = shared, otherwise a user's custom exercise)
-- ─────────────────────────────────────────────────────────────
create table public.exercises (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid references auth.users (id) on delete cascade,
  slug               text not null,
  name               text not null,
  primary_muscle     text not null check (primary_muscle in (
                       'chest','upper_chest','back','lats','traps','shoulders','front_delts','side_delts',
                       'rear_delts','biceps','triceps','forearms','quadriceps','hamstrings','glutes',
                       'calves','abs','core')),
  secondary_muscles  text[] not null default '{}',
  categories         text[] not null default '{}',  -- compound / isolation / machine / dumbbell / barbell / cable / bodyweight
  equipment          text not null check (equipment in ('barbell','dumbbell','machine','cable','bodyweight','ez_bar','other')),
  difficulty         text not null default 'beginner' check (difficulty in ('beginner','intermediate','advanced')),
  instructions       text[] not null default '{}',
  form_cues          text[] not null default '{}',
  common_mistakes    text[] not null default '{}',
  sets_recommendation text,
  reps_recommendation text,
  rest_seconds       integer not null default 90 check (rest_seconds between 0 and 600),
  media_url          text,
  alternatives       text[] not null default '{}',  -- slugs of alternative exercises
  stress_areas       text[] not null default '{}',  -- joints loaded: shoulder, lower_back, knee, elbow, wrist
  is_timed           boolean not null default false, -- e.g. plank (reps field stores seconds)
  created_at         timestamptz not null default now()
);
create unique index exercises_global_slug on public.exercises (slug) where user_id is null;
create unique index exercises_user_slug on public.exercises (user_id, slug) where user_id is not null;
create index exercises_user_idx on public.exercises (user_id);
create index exercises_muscle_idx on public.exercises (primary_muscle);

-- ─────────────────────────────────────────────────────────────
-- Training plan: templates -> days -> exercises
-- ─────────────────────────────────────────────────────────────
create table public.workout_templates (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  name        text not null,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);
create unique index workout_templates_one_active on public.workout_templates (user_id) where is_active;
create index workout_templates_user_idx on public.workout_templates (user_id);

create table public.workout_days (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  template_id  uuid not null references public.workout_templates (id) on delete cascade,
  day_of_week  smallint not null check (day_of_week between 0 and 6), -- 0 = Sunday
  title        text not null,
  focus        text,
  is_rest_day  boolean not null default false,
  notes        text,
  unique (template_id, day_of_week)
);
create index workout_days_user_idx on public.workout_days (user_id);

create table public.workout_exercises (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  workout_day_id  uuid not null references public.workout_days (id) on delete cascade,
  exercise_id     uuid not null references public.exercises (id) on delete cascade,
  position        smallint not null default 0,
  target_sets     smallint not null default 3 check (target_sets between 1 and 10),
  rep_min         smallint not null default 8 check (rep_min between 1 and 300),
  rep_max         smallint not null default 12 check (rep_max between 1 and 300),
  rest_seconds    integer not null default 90 check (rest_seconds between 0 and 600),
  per_side        boolean not null default false,
  notes           text,
  check (rep_max >= rep_min)
);
create index workout_exercises_day_idx on public.workout_exercises (workout_day_id, position);
create index workout_exercises_user_idx on public.workout_exercises (user_id);
create index workout_exercises_exercise_idx on public.workout_exercises (exercise_id);

-- ─────────────────────────────────────────────────────────────
-- Logged workouts
-- ─────────────────────────────────────────────────────────────
create table public.workout_sessions (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null references auth.users (id) on delete cascade,
  workout_day_id        uuid references public.workout_days (id) on delete set null,
  title                 text not null,
  session_date          date not null default current_date,
  started_at            timestamptz not null default now(),
  ended_at              timestamptz,
  status                text not null default 'in_progress' check (status in ('in_progress','completed','abandoned')),
  duration_seconds      integer check (duration_seconds >= 0),
  total_volume_kg       numeric(10,1) not null default 0,
  readiness             smallint check (readiness between 1 and 5),
  perceived_difficulty  smallint check (perceived_difficulty between 1 and 10),
  is_lighter_session    boolean not null default false,
  notes                 text,
  created_at            timestamptz not null default now()
);
create index workout_sessions_user_date_idx on public.workout_sessions (user_id, session_date desc);
create index workout_sessions_day_idx on public.workout_sessions (workout_day_id);
create unique index workout_sessions_one_in_progress on public.workout_sessions (user_id) where status = 'in_progress';

create table public.workout_sets (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  session_id       uuid not null references public.workout_sessions (id) on delete cascade,
  exercise_id      uuid not null references public.exercises (id) on delete cascade,
  exercise_order   smallint not null default 0,
  set_number       smallint not null check (set_number between 1 and 20),
  target_rep_min   smallint,
  target_rep_max   smallint,
  weight_kg        numeric(6,2) not null default 0 check (weight_kg >= 0 and weight_kg <= 1000),
  reps             smallint not null default 0 check (reps between 0 and 600),
  rir              smallint check (rir between 0 and 5),
  completed        boolean not null default false,
  completed_at     timestamptz,
  created_at       timestamptz not null default now(),
  unique (session_id, exercise_id, set_number)
);
create index workout_sets_session_idx on public.workout_sets (session_id);
create index workout_sets_user_exercise_idx on public.workout_sets (user_id, exercise_id, created_at desc);

create table public.personal_records (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  exercise_id   uuid not null references public.exercises (id) on delete cascade,
  record_type   text not null check (record_type in ('max_weight','best_e1rm','best_set_volume','max_reps')),
  value         numeric(10,2) not null,
  weight_kg     numeric(6,2),
  reps          smallint,
  session_id    uuid references public.workout_sessions (id) on delete set null,
  achieved_at   timestamptz not null default now(),
  unique (user_id, exercise_id, record_type)
);
create index personal_records_user_idx on public.personal_records (user_id, achieved_at desc);

-- ─────────────────────────────────────────────────────────────
-- Nutrition
-- ─────────────────────────────────────────────────────────────
create table public.food_items (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid references auth.users (id) on delete cascade,  -- NULL = shared reference item
  name                text not null,
  category            text not null default 'other'
                        check (category in ('breakfast','lunch','dinner','snack','protein','fruit','dairy','grain','beverage','other')),
  serving_description text not null,          -- e.g. "1 medium idli (~40 g)"
  serving_grams       numeric(7,1),
  calories            numeric(7,1) not null check (calories >= 0),
  protein_g           numeric(6,1) not null default 0 check (protein_g >= 0),
  carbs_g             numeric(6,1) not null default 0 check (carbs_g >= 0),
  fat_g               numeric(6,1) not null default 0 check (fat_g >= 0),
  fibre_g             numeric(6,1) not null default 0 check (fibre_g >= 0),
  is_vegetarian       boolean not null default true,
  source              text not null default 'User entered',
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create trigger food_items_updated_at before update on public.food_items
  for each row execute function public.set_updated_at();
create index food_items_user_idx on public.food_items (user_id);
create index food_items_name_idx on public.food_items (lower(name));

create table public.food_logs (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  food_item_id  uuid references public.food_items (id) on delete set null,
  log_date      date not null default current_date,
  meal_type     text not null check (meal_type in ('breakfast','mid_morning','lunch','evening_snack','pre_workout','post_workout','dinner')),
  logged_time   time,
  food_name     text not null,               -- snapshot so history survives edits/deletes of the food item
  serving_description text,
  quantity      numeric(6,2) not null check (quantity > 0 and quantity <= 50),
  calories      numeric(8,1) not null,
  protein_g     numeric(7,1) not null,
  carbs_g       numeric(7,1) not null,
  fat_g         numeric(7,1) not null,
  fibre_g       numeric(7,1) not null,
  created_at    timestamptz not null default now()
);
create index food_logs_user_date_idx on public.food_logs (user_id, log_date);

-- ─────────────────────────────────────────────────────────────
-- Water / sleep / body
-- ─────────────────────────────────────────────────────────────
create table public.water_logs (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  log_date   date not null default current_date,
  amount_ml  integer not null check (amount_ml between 1 and 5000),
  logged_at  timestamptz not null default now()
);
create index water_logs_user_date_idx on public.water_logs (user_id, log_date);

create table public.sleep_logs (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users (id) on delete cascade,
  sleep_date        date not null,                 -- the date you woke up
  bedtime           timestamptz not null,
  wake_time         timestamptz not null,
  duration_minutes  integer generated always as ((extract(epoch from (wake_time - bedtime)) / 60)::integer) stored,
  quality           smallint check (quality between 1 and 5),
  notes             text,
  created_at        timestamptz not null default now(),
  check (wake_time > bedtime and wake_time - bedtime <= interval '20 hours'),
  unique (user_id, sleep_date)
);
create index sleep_logs_user_date_idx on public.sleep_logs (user_id, sleep_date desc);

create table public.body_measurements (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  measured_on   date not null default current_date,
  weight_kg     numeric(5,1) check (weight_kg between 30 and 300),
  waist_cm      numeric(5,1) check (waist_cm between 30 and 250),
  chest_cm      numeric(5,1) check (chest_cm between 30 and 250),
  arms_cm       numeric(5,1) check (arms_cm between 10 and 100),
  thigh_cm      numeric(5,1) check (thigh_cm between 20 and 150),
  hip_cm        numeric(5,1) check (hip_cm between 30 and 250),
  body_fat_pct  numeric(4,1) check (body_fat_pct between 2 and 70),  -- only when actually measured
  notes         text,
  created_at    timestamptz not null default now()
);
create index body_measurements_user_date_idx on public.body_measurements (user_id, measured_on desc);

create table public.progress_photos (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  taken_on      date not null default current_date,
  storage_path  text not null unique,
  pose          text not null default 'front' check (pose in ('front','side','back','other')),
  notes         text,
  created_at    timestamptz not null default now(),
  -- the file must live in the owner's folder: <user_id>/<file>
  check (split_part(storage_path, '/', 1) = user_id::text)
);
create index progress_photos_user_idx on public.progress_photos (user_id, taken_on desc);

-- ─────────────────────────────────────────────────────────────
-- Habits
-- ─────────────────────────────────────────────────────────────
create table public.habits (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  days        smallint[] not null default '{0,1,2,3,4,5,6}',  -- days of week the habit applies to
  position    smallint not null default 0,
  is_default  boolean not null default false,
  archived    boolean not null default false,
  created_at  timestamptz not null default now()
);
create index habits_user_idx on public.habits (user_id, position);

create table public.habit_logs (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  habit_id   uuid not null references public.habits (id) on delete cascade,
  log_date   date not null,
  completed  boolean not null default true,
  created_at timestamptz not null default now(),
  unique (habit_id, log_date)
);
create index habit_logs_user_date_idx on public.habit_logs (user_id, log_date);
