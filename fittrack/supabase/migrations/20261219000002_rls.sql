-- FitTrack AI — Row Level Security
-- Users can only see and change their own rows. Shared library rows (user_id IS NULL)
-- are readable by any signed-in user and writable by nobody except the service role.
-- Insert/update checks also verify that referenced parent rows belong to the same user,
-- because foreign keys alone do not stop a user pointing at someone else's row.

-- Helper predicates (security invoker: they run with the caller's RLS view, so
-- "exists" only sees rows the caller may already see).
create or replace function public.owns_exercise(ex_id uuid) returns boolean
language sql stable as $$
  select exists (select 1 from public.exercises e
                 where e.id = ex_id and (e.user_id is null or e.user_id = auth.uid()));
$$;

create or replace function public.owns_row(tbl regclass, row_id uuid) returns boolean
language plpgsql stable as $$
declare found boolean;
begin
  execute format('select exists (select 1 from %s where id = $1 and user_id = auth.uid())', tbl)
    into found using row_id;
  return found;
end $$;

alter table public.profiles          enable row level security;
alter table public.user_goals        enable row level security;
alter table public.exercises         enable row level security;
alter table public.workout_templates enable row level security;
alter table public.workout_days      enable row level security;
alter table public.workout_exercises enable row level security;
alter table public.workout_sessions  enable row level security;
alter table public.workout_sets      enable row level security;
alter table public.personal_records  enable row level security;
alter table public.food_items        enable row level security;
alter table public.food_logs         enable row level security;
alter table public.water_logs        enable row level security;
alter table public.sleep_logs        enable row level security;
alter table public.body_measurements enable row level security;
alter table public.progress_photos   enable row level security;
alter table public.habits            enable row level security;
alter table public.habit_logs        enable row level security;

-- profiles: id is the user id
create policy profiles_select on public.profiles for select to authenticated using (id = auth.uid());
create policy profiles_insert on public.profiles for insert to authenticated with check (id = auth.uid());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Shared + own: exercises, food_items
create policy exercises_select on public.exercises for select to authenticated
  using (user_id is null or user_id = auth.uid());
create policy exercises_insert on public.exercises for insert to authenticated with check (user_id = auth.uid());
create policy exercises_update on public.exercises for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy exercises_delete on public.exercises for delete to authenticated using (user_id = auth.uid());

create policy food_items_select on public.food_items for select to authenticated
  using (user_id is null or user_id = auth.uid());
create policy food_items_insert on public.food_items for insert to authenticated with check (user_id = auth.uid());
create policy food_items_update on public.food_items for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy food_items_delete on public.food_items for delete to authenticated using (user_id = auth.uid());

-- Simple owner-only tables
do $$
declare t text;
begin
  foreach t in array array['user_goals','workout_templates','workout_sessions','personal_records',
                           'water_logs','sleep_logs','body_measurements','progress_photos','habits']
  loop
    execute format('create policy %1$s_select on public.%1$s for select to authenticated using (user_id = auth.uid())', t);
    execute format('create policy %1$s_insert on public.%1$s for insert to authenticated with check (user_id = auth.uid())', t);
    execute format('create policy %1$s_update on public.%1$s for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('create policy %1$s_delete on public.%1$s for delete to authenticated using (user_id = auth.uid())', t);
  end loop;
end $$;

-- personal_records / workout_sessions reference other rows: tighten their write checks
drop policy personal_records_insert on public.personal_records;
drop policy personal_records_update on public.personal_records;
create policy personal_records_insert on public.personal_records for insert to authenticated
  with check (user_id = auth.uid() and public.owns_exercise(exercise_id)
              and (session_id is null or public.owns_row('public.workout_sessions', session_id)));
create policy personal_records_update on public.personal_records for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.owns_exercise(exercise_id)
              and (session_id is null or public.owns_row('public.workout_sessions', session_id)));

drop policy workout_sessions_insert on public.workout_sessions;
drop policy workout_sessions_update on public.workout_sessions;
create policy workout_sessions_insert on public.workout_sessions for insert to authenticated
  with check (user_id = auth.uid()
              and (workout_day_id is null or public.owns_row('public.workout_days', workout_day_id)));
create policy workout_sessions_update on public.workout_sessions for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid()
              and (workout_day_id is null or public.owns_row('public.workout_days', workout_day_id)));

-- Child tables: owner + parent ownership
create policy workout_days_select on public.workout_days for select to authenticated using (user_id = auth.uid());
create policy workout_days_insert on public.workout_days for insert to authenticated
  with check (user_id = auth.uid() and public.owns_row('public.workout_templates', template_id));
create policy workout_days_update on public.workout_days for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.owns_row('public.workout_templates', template_id));
create policy workout_days_delete on public.workout_days for delete to authenticated using (user_id = auth.uid());

create policy workout_exercises_select on public.workout_exercises for select to authenticated using (user_id = auth.uid());
create policy workout_exercises_insert on public.workout_exercises for insert to authenticated
  with check (user_id = auth.uid() and public.owns_row('public.workout_days', workout_day_id)
              and public.owns_exercise(exercise_id));
create policy workout_exercises_update on public.workout_exercises for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.owns_row('public.workout_days', workout_day_id)
              and public.owns_exercise(exercise_id));
create policy workout_exercises_delete on public.workout_exercises for delete to authenticated using (user_id = auth.uid());

create policy workout_sets_select on public.workout_sets for select to authenticated using (user_id = auth.uid());
create policy workout_sets_insert on public.workout_sets for insert to authenticated
  with check (user_id = auth.uid() and public.owns_row('public.workout_sessions', session_id)
              and public.owns_exercise(exercise_id));
create policy workout_sets_update on public.workout_sets for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.owns_row('public.workout_sessions', session_id)
              and public.owns_exercise(exercise_id));
create policy workout_sets_delete on public.workout_sets for delete to authenticated using (user_id = auth.uid());

create policy food_logs_select on public.food_logs for select to authenticated using (user_id = auth.uid());
create policy food_logs_insert on public.food_logs for insert to authenticated
  with check (user_id = auth.uid() and (food_item_id is null or exists (
    select 1 from public.food_items f where f.id = food_item_id and (f.user_id is null or f.user_id = auth.uid()))));
create policy food_logs_update on public.food_logs for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and (food_item_id is null or exists (
    select 1 from public.food_items f where f.id = food_item_id and (f.user_id is null or f.user_id = auth.uid()))));
create policy food_logs_delete on public.food_logs for delete to authenticated using (user_id = auth.uid());

create policy habit_logs_select on public.habit_logs for select to authenticated using (user_id = auth.uid());
create policy habit_logs_insert on public.habit_logs for insert to authenticated
  with check (user_id = auth.uid() and public.owns_row('public.habits', habit_id));
create policy habit_logs_update on public.habit_logs for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.owns_row('public.habits', habit_id));
create policy habit_logs_delete on public.habit_logs for delete to authenticated using (user_id = auth.uid());

-- Anonymous visitors get nothing: no policies exist for the anon role, and we revoke table grants too.
revoke all on all tables in schema public from anon;

-- ─────────────────────────────────────────────────────────────
-- Storage: private bucket for progress photos, one folder per user
-- ─────────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('progress-photos', 'progress-photos', false, 8388608,
        array['image/jpeg','image/png','image/webp','image/heic'])
on conflict (id) do nothing;

create policy progress_photos_read on storage.objects for select to authenticated
  using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy progress_photos_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy progress_photos_update on storage.objects for update to authenticated
  using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy progress_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);
