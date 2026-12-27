-- Stage 2 (Multi-user): Per-user timezone, timetable entries, and date overrides.
-- Run AFTER 0001_stage1_alerts.sql and 0002_stage1_multiuser_settings.sql.

-- 1. Add per-user timezone preference (no hardcoded timezone)
alter table public.user_settings
  add column if not exists timezone text check (
    timezone is null or char_length(timezone) between 1 and 64
  );

-- 2. Per-user weekly timetable entries
create table if not exists public.timetable_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 0 and 6),
  start_time time not null,
  end_time time not null,
  subject text not null check (char_length(subject) between 1 and 120),
  course_code text check (course_code is null or char_length(course_code) <= 40),
  room text check (room is null or char_length(room) <= 60),
  teacher text check (teacher is null or char_length(teacher) <= 100),
  is_lab boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint timetable_entries_valid_time check (end_time > start_time)
);

comment on table public.timetable_entries is
  'Per-user weekly timetable slots. day_of_week: 0=Sun, 1=Mon, ..., 6=Sat.';

create index if not exists timetable_entries_user_day_time_idx
  on public.timetable_entries (user_id, day_of_week, start_time);

alter table public.timetable_entries enable row level security;

drop policy if exists "timetable_entries_select_own" on public.timetable_entries;
create policy "timetable_entries_select_own"
  on public.timetable_entries
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "timetable_entries_insert_own" on public.timetable_entries;
create policy "timetable_entries_insert_own"
  on public.timetable_entries
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "timetable_entries_update_own" on public.timetable_entries;
create policy "timetable_entries_update_own"
  on public.timetable_entries
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "timetable_entries_delete_own" on public.timetable_entries;
create policy "timetable_entries_delete_own"
  on public.timetable_entries
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 3. Per-user date overrides (holidays or Saturday following another weekday)
create table if not exists public.timetable_overrides (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  override_date date not null,
  override_type text not null check (override_type in ('holiday', 'follow_weekday')),
  label text check (label is null or char_length(label) <= 120),
  follow_day_of_week smallint check (
    follow_day_of_week is null or follow_day_of_week between 0 and 6
  ),
  created_at timestamptz not null default now(),
  constraint timetable_overrides_type_check check (
    (override_type = 'holiday' and follow_day_of_week is null)
    or (override_type = 'follow_weekday' and follow_day_of_week is not null)
  ),
  unique (user_id, override_date)
);

comment on table public.timetable_overrides is
  'Per-user date overrides: mark a date as a holiday or follow another weekday schedule.';

create index if not exists timetable_overrides_user_date_idx
  on public.timetable_overrides (user_id, override_date);

alter table public.timetable_overrides enable row level security;

drop policy if exists "timetable_overrides_select_own" on public.timetable_overrides;
create policy "timetable_overrides_select_own"
  on public.timetable_overrides
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "timetable_overrides_insert_own" on public.timetable_overrides;
create policy "timetable_overrides_insert_own"
  on public.timetable_overrides
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "timetable_overrides_update_own" on public.timetable_overrides;
create policy "timetable_overrides_update_own"
  on public.timetable_overrides
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "timetable_overrides_delete_own" on public.timetable_overrides;
create policy "timetable_overrides_delete_own"
  on public.timetable_overrides
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
