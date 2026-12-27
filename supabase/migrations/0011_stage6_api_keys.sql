-- Stage 6 (Multi-user): Per-user hashed API keys for /api/v1 external access.
-- Run AFTER 0010_stage5_todo_exams.sql in Supabase SQL Editor.

create table if not exists public.user_project_api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 80),
  token_hash text not null unique check (char_length(token_hash) = 64),
  last4 text not null check (char_length(last4) between 1 and 4),
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);

comment on table public.user_project_api_keys is
  'Hashed personal API keys (cdk_...) for /api/v1 JSON/CSV access. Raw keys are never stored.';

create index if not exists user_project_api_keys_user_idx
  on public.user_project_api_keys (user_id, created_at desc);

alter table public.user_project_api_keys enable row level security;

drop policy if exists "user_project_api_keys_select_own" on public.user_project_api_keys;
create policy "user_project_api_keys_select_own"
  on public.user_project_api_keys for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "user_project_api_keys_insert_own" on public.user_project_api_keys;
create policy "user_project_api_keys_insert_own"
  on public.user_project_api_keys for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_project_api_keys_update_own" on public.user_project_api_keys;
create policy "user_project_api_keys_update_own"
  on public.user_project_api_keys for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_project_api_keys_delete_own" on public.user_project_api_keys;
create policy "user_project_api_keys_delete_own"
  on public.user_project_api_keys for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Explicit least-privilege grants (RLS still restricts every row to its owner)
grant usage on schema public to authenticated, service_role;

revoke all on table public.user_project_api_keys from anon;

grant select, insert, update, delete on table
  public.user_project_api_keys
to authenticated, service_role;

notify pgrst, 'reload schema';
