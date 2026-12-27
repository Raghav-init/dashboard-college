-- Stage 5 (Multi-user): Per-user To-do tasks and Exam countdowns.
-- Run AFTER 0009_mail_tabs_v2.sql in Supabase SQL Editor.

create table if not exists public.todos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  notes text check (notes is null or char_length(notes) <= 1000),
  due_date date,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  is_completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists todos_user_completed_due_idx
  on public.todos (user_id, is_completed, due_date);

create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  exam_date date not null,
  exam_time time,
  room text check (room is null or char_length(room) <= 60),
  syllabus_course_id uuid references public.syllabus_courses (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists exams_user_date_idx
  on public.exams (user_id, exam_date);

-- Enable Row Level Security
alter table public.todos enable row level security;
alter table public.exams enable row level security;

-- Policies for todos
drop policy if exists "todos_select_own" on public.todos;
create policy "todos_select_own"
  on public.todos for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "todos_insert_own" on public.todos;
create policy "todos_insert_own"
  on public.todos for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "todos_update_own" on public.todos;
create policy "todos_update_own"
  on public.todos for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "todos_delete_own" on public.todos;
create policy "todos_delete_own"
  on public.todos for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Policies for exams
drop policy if exists "exams_select_own" on public.exams;
create policy "exams_select_own"
  on public.exams for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "exams_insert_own" on public.exams;
create policy "exams_insert_own"
  on public.exams for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "exams_update_own" on public.exams;
create policy "exams_update_own"
  on public.exams for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "exams_delete_own" on public.exams;
create policy "exams_delete_own"
  on public.exams for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Explicit least-privilege grants (RLS still restricts every row to its owner)
grant usage on schema public to authenticated, service_role;

revoke all on table public.todos, public.exams from anon;

grant select, insert, update, delete on table
  public.todos,
  public.exams
to authenticated, service_role;

notify pgrst, 'reload schema';
