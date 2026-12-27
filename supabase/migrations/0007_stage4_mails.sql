-- Stage 4 (Multi-user): Per-user sorted emails and mail sync status.
-- Run AFTER 0006_stage3_syllabus.sql in Supabase SQL Editor.

create table if not exists public.emails (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  gmail_message_id text not null check (char_length(gmail_message_id) between 1 and 200),
  subject text not null check (char_length(subject) between 1 and 500),
  sender text check (sender is null or char_length(sender) <= 300),
  summary text check (summary is null or char_length(summary) <= 600),
  category text not null default 'Other' check (
    category in (
      'Clubs',
      'Subjects',
      'Events',
      'Placements & Internships',
      'Exams & Assignments',
      'Class Notices',
      'Professors',
      'Admin & Fees',
      'Opportunities',
      'Campus Life',
      'Other'
    )
  ),
  course_code text check (course_code is null or char_length(course_code) <= 40),
  received_at timestamptz not null default now(),
  event_date date,
  deadline_date date,
  gmail_url text check (gmail_url is null or char_length(gmail_url) <= 600),
  needs_review boolean not null default false,
  status text not null default 'waiting' check (status in ('waiting', 'sorted')),
  body_sanitized text,
  last_error text check (last_error is null or char_length(last_error) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, gmail_message_id)
);

comment on table public.emails is
  'Per-user synced and sorted emails. body_sanitized is cleared after sorting to keep the database light.';

create index if not exists emails_user_category_received_idx
  on public.emails (user_id, category, received_at desc);

create index if not exists emails_user_status_idx
  on public.emails (user_id, status)
  where status = 'waiting';

create index if not exists emails_user_deadline_idx
  on public.emails (user_id, deadline_date)
  where deadline_date is not null;

create table if not exists public.mail_sync_status (
  user_id uuid primary key references auth.users (id) on delete cascade,
  last_success_at timestamptz,
  last_attempt_at timestamptz,
  last_synced_count integer not null default 0,
  last_error text check (last_error is null or char_length(last_error) <= 300),
  updated_at timestamptz not null default now()
);

comment on table public.mail_sync_status is
  'Tracks last mail sync attempt and success per user for dashboard status and alerts.';

-- Enable Row Level Security
alter table public.emails enable row level security;
alter table public.mail_sync_status enable row level security;

-- Policies for emails
drop policy if exists "emails_select_own" on public.emails;
create policy "emails_select_own"
  on public.emails for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "emails_insert_own" on public.emails;
create policy "emails_insert_own"
  on public.emails for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "emails_update_own" on public.emails;
create policy "emails_update_own"
  on public.emails for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "emails_delete_own" on public.emails;
create policy "emails_delete_own"
  on public.emails for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Policies for mail_sync_status
drop policy if exists "mail_sync_status_select_own" on public.mail_sync_status;
create policy "mail_sync_status_select_own"
  on public.mail_sync_status for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "mail_sync_status_insert_own" on public.mail_sync_status;
create policy "mail_sync_status_insert_own"
  on public.mail_sync_status for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "mail_sync_status_update_own" on public.mail_sync_status;
create policy "mail_sync_status_update_own"
  on public.mail_sync_status for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "mail_sync_status_delete_own" on public.mail_sync_status;
create policy "mail_sync_status_delete_own"
  on public.mail_sync_status for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Explicit least-privilege grants (RLS still restricts every row to its owner)
grant usage on schema public to authenticated, service_role;

revoke all on table
  public.emails,
  public.mail_sync_status
from anon;

grant select, insert, update, delete on table
  public.emails,
  public.mail_sync_status
to authenticated, service_role;

notify pgrst, 'reload schema';
