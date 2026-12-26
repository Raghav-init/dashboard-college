-- Stage 1: Alerts table for College Dashboard
-- Stores system/app warnings and errors shown on the home page.
-- Strictly private to the signed-in user via Row Level Security (RLS).

create table if not exists public.app_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (
    kind in (
      'ai_limit',
      'mails_waiting',
      'mail_sync_stopped',
      'upload_error',
      'database_error',
      'github_token_expired',
      'system'
    )
  ),
  severity text not null default 'warning' check (severity in ('info', 'warning', 'error')),
  title text not null check (char_length(title) between 1 and 160),
  message text not null check (char_length(message) between 1 and 1000),
  meta jsonb not null default '{}'::jsonb,
  is_resolved boolean not null default false,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

comment on table public.app_alerts is 'Private dashboard alerts shown on the home page.';

-- Indexes for fast home-page queries and RLS filtering
create index if not exists app_alerts_user_created_idx
  on public.app_alerts (user_id, created_at desc);

create index if not exists app_alerts_user_active_idx
  on public.app_alerts (user_id, created_at desc)
  where is_resolved = false;

-- Enable Row Level Security so only the signed-in owner can access rows
alter table public.app_alerts enable row level security;

drop policy if exists "app_alerts_select_own" on public.app_alerts;
create policy "app_alerts_select_own"
  on public.app_alerts
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "app_alerts_insert_own" on public.app_alerts;
create policy "app_alerts_insert_own"
  on public.app_alerts
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "app_alerts_update_own" on public.app_alerts;
create policy "app_alerts_update_own"
  on public.app_alerts
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "app_alerts_delete_own" on public.app_alerts;
create policy "app_alerts_delete_own"
  on public.app_alerts
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
