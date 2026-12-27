-- Stage 3 (Multi-user): Per-user syllabus courses, chapters, and subtopics checklist.
-- Run AFTER 0005_saturday_follow_day.sql in Supabase SQL Editor.

create table if not exists public.syllabus_courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_name text not null check (char_length(course_name) between 1 and 140),
  course_code text check (course_code is null or char_length(course_code) <= 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists syllabus_courses_user_idx
  on public.syllabus_courses (user_id, course_name);

create table if not exists public.syllabus_chapters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id uuid not null references public.syllabus_courses (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 180),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists syllabus_chapters_course_idx
  on public.syllabus_chapters (course_id, sort_order);

create index if not exists syllabus_chapters_user_idx
  on public.syllabus_chapters (user_id);

create table if not exists public.syllabus_subtopics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  chapter_id uuid not null references public.syllabus_chapters (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 240),
  is_completed boolean not null default false,
  completed_at timestamptz,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists syllabus_subtopics_chapter_idx
  on public.syllabus_subtopics (chapter_id, sort_order);

create index if not exists syllabus_subtopics_user_idx
  on public.syllabus_subtopics (user_id);

-- Enable Row Level Security
alter table public.syllabus_courses enable row level security;
alter table public.syllabus_chapters enable row level security;
alter table public.syllabus_subtopics enable row level security;

-- Policies for syllabus_courses
drop policy if exists "syllabus_courses_select_own" on public.syllabus_courses;
create policy "syllabus_courses_select_own"
  on public.syllabus_courses for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "syllabus_courses_insert_own" on public.syllabus_courses;
create policy "syllabus_courses_insert_own"
  on public.syllabus_courses for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "syllabus_courses_update_own" on public.syllabus_courses;
create policy "syllabus_courses_update_own"
  on public.syllabus_courses for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "syllabus_courses_delete_own" on public.syllabus_courses;
create policy "syllabus_courses_delete_own"
  on public.syllabus_courses for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Policies for syllabus_chapters
drop policy if exists "syllabus_chapters_select_own" on public.syllabus_chapters;
create policy "syllabus_chapters_select_own"
  on public.syllabus_chapters for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "syllabus_chapters_insert_own" on public.syllabus_chapters;
create policy "syllabus_chapters_insert_own"
  on public.syllabus_chapters for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "syllabus_chapters_update_own" on public.syllabus_chapters;
create policy "syllabus_chapters_update_own"
  on public.syllabus_chapters for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "syllabus_chapters_delete_own" on public.syllabus_chapters;
create policy "syllabus_chapters_delete_own"
  on public.syllabus_chapters for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Policies for syllabus_subtopics
drop policy if exists "syllabus_subtopics_select_own" on public.syllabus_subtopics;
create policy "syllabus_subtopics_select_own"
  on public.syllabus_subtopics for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "syllabus_subtopics_insert_own" on public.syllabus_subtopics;
create policy "syllabus_subtopics_insert_own"
  on public.syllabus_subtopics for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "syllabus_subtopics_update_own" on public.syllabus_subtopics;
create policy "syllabus_subtopics_update_own"
  on public.syllabus_subtopics for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "syllabus_subtopics_delete_own" on public.syllabus_subtopics;
create policy "syllabus_subtopics_delete_own"
  on public.syllabus_subtopics for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Explicit least-privilege grants (RLS still restricts every row to its owner)
grant usage on schema public to authenticated, service_role;

revoke all on table
  public.syllabus_courses,
  public.syllabus_chapters,
  public.syllabus_subtopics
from anon;

grant select, insert, update, delete on table
  public.syllabus_courses,
  public.syllabus_chapters,
  public.syllabus_subtopics
to authenticated, service_role;

notify pgrst, 'reload schema';
