-- RLS regression test. Run after the stub + all migrations. Raises an exception on any failure.
\set ON_ERROR_STOP on
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'b@example.com');

-- trigger created the profiles
do $$ begin
  if (select count(*) from public.profiles) <> 2 then raise exception 'profile trigger failed'; end if;
end $$;

set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);

-- User A creates data
insert into public.habits (user_id, name) values (auth.uid(), 'A habit');
insert into public.workout_templates (id, user_id, name) values ('aaaaaaaa-0000-0000-0000-000000000001', auth.uid(), 'A plan');
insert into public.workout_days (id, user_id, template_id, day_of_week, title)
  values ('aaaaaaaa-0000-0000-0000-000000000002', auth.uid(), 'aaaaaaaa-0000-0000-0000-000000000001', 1, 'Chest');
insert into public.workout_sessions (id, user_id, workout_day_id, title)
  values ('aaaaaaaa-0000-0000-0000-000000000003', auth.uid(), 'aaaaaaaa-0000-0000-0000-000000000002', 'Chest');
insert into public.workout_sets (user_id, session_id, exercise_id, set_number, weight_kg, reps, completed)
  select auth.uid(), 'aaaaaaaa-0000-0000-0000-000000000003', id, 1, 20, 10, true from public.exercises where slug = 'barbell-bench-press';
insert into public.water_logs (user_id, amount_ml) values (auth.uid(), 250);
insert into public.food_items (user_id, name, serving_description, calories) values (auth.uid(), 'A secret food', '1 bowl', 100);
insert into storage.objects (bucket_id, name) values ('progress-photos', '11111111-1111-1111-1111-111111111111/front.jpg');
update public.profiles set age = 21 where id = auth.uid();

do $$ begin
  if (select count(*) from public.exercises) < 40 then raise exception 'shared exercises not visible'; end if;
  if (select count(*) from public.food_items) < 30 then raise exception 'shared foods not visible'; end if;
  if (select count(*) from public.profiles) <> 1 then raise exception 'A sees other profiles'; end if;
end $$;

-- A cannot modify shared library rows
do $$ declare n int; begin
  update public.exercises set name = 'hacked' where user_id is null;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'A modified shared exercises'; end if;
end $$;

-- User B
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$ declare n int; begin
  if (select count(*) from public.habits) <> 0 then raise exception 'B sees A habits'; end if;
  if (select count(*) from public.workout_sessions) <> 0 then raise exception 'B sees A sessions'; end if;
  if (select count(*) from public.workout_sets) <> 0 then raise exception 'B sees A sets'; end if;
  if (select count(*) from public.water_logs) <> 0 then raise exception 'B sees A water'; end if;
  if exists (select 1 from public.food_items where name = 'A secret food') then raise exception 'B sees A foods'; end if;
  if (select count(*) from storage.objects) <> 0 then raise exception 'B sees A photos'; end if;
  delete from public.habits; get diagnostics n = row_count;
  if n <> 0 then raise exception 'B deleted A habits'; end if;
  update public.profiles set age = 99 where id = '11111111-1111-1111-1111-111111111111'; get diagnostics n = row_count;
  if n <> 0 then raise exception 'B updated A profile'; end if;
end $$;

-- B cannot write rows owned by A or attach rows to A's parents
do $$ begin
  begin
    insert into public.habits (user_id, name) values ('11111111-1111-1111-1111-111111111111', 'spoof');
    raise exception 'B inserted row for A';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.workout_sets (user_id, session_id, exercise_id, set_number)
      select auth.uid(), 'aaaaaaaa-0000-0000-0000-000000000003', id, 2 from public.exercises limit 1;
    raise exception 'B attached a set to A session';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.workout_days (user_id, template_id, day_of_week, title)
      values (auth.uid(), 'aaaaaaaa-0000-0000-0000-000000000001', 2, 'x');
    raise exception 'B attached a day to A template';
  exception when insufficient_privilege then null; end;
  begin
    insert into storage.objects (bucket_id, name) values ('progress-photos', '11111111-1111-1111-1111-111111111111/evil.jpg');
    raise exception 'B uploaded into A folder';
  exception when insufficient_privilege then null; end;
end $$;

-- Anonymous: nothing
reset role;
set role anon;
select set_config('request.jwt.claim.sub', '', false);
do $$ begin
  begin
    perform count(*) from public.profiles;
    raise exception 'anon can read profiles';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select 'RLS TESTS PASSED' as result;
