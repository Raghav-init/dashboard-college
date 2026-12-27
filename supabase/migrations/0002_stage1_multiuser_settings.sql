-- Stage 1 (Multi-user): Per-user encrypted API keys, hashed Gmail sync tokens,
-- per-user settings, and expanded alert kinds.
-- Run this AFTER 0001_stage1_alerts.sql in Supabase SQL Editor.

-- 1. Allow 'missing_api_key' alerts on public.app_alerts (non-destructive)
alter table public.app_alerts
  drop constraint if exists app_alerts_kind_check;

alter table public.app_alerts
  add constraint app_alerts_kind_check check (
    kind in (
      'ai_limit',
      'missing_api_key',
      'mails_waiting',
      'mail_sync_stopped',
      'upload_error',
      'database_error',
      'github_token_expired',
      'system'
    )
  );

-- 2. Encrypted bring-your-own API keys (Gemini, Groq, GitHub)
create table if not exists public.user_api_keys (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  provider text not null check (provider in ('gemini', 'groq', 'github')),
  ciphertext text not null,
  iv text not null,
  auth_tag text not null,
  key_version integer not null default 1 check (key_version >= 1),
  last4 text not null check (char_length(last4) between 1 and 4),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, provider)
);

comment on table public.user_api_keys is
  'AES-256-GCM encrypted per-user API keys. Decrypted only on the server; never returned in full to clients.';

alter table public.user_api_keys enable row level security;

drop policy if exists "user_api_keys_select_own" on public.user_api_keys;
create policy "user_api_keys_select_own"
  on public.user_api_keys
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "user_api_keys_insert_own" on public.user_api_keys;
create policy "user_api_keys_insert_own"
  on public.user_api_keys
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_api_keys_update_own" on public.user_api_keys;
create policy "user_api_keys_update_own"
  on public.user_api_keys
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_api_keys_delete_own" on public.user_api_keys;
create policy "user_api_keys_delete_own"
  on public.user_api_keys
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 3. Personal Gmail Apps Script sync tokens (SHA-256 hash stored only)
create table if not exists public.user_sync_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  token_hash text not null unique check (char_length(token_hash) = 64),
  last4 text not null check (char_length(last4) between 1 and 4),
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);

comment on table public.user_sync_tokens is
  'Hashed personal Gmail sync tokens for per-user Apps Script installations. Raw tokens are never stored.';

create index if not exists user_sync_tokens_user_created_idx
  on public.user_sync_tokens (user_id, created_at desc);

create unique index if not exists user_sync_tokens_one_active_per_user_idx
  on public.user_sync_tokens (user_id)
  where revoked_at is null;

alter table public.user_sync_tokens enable row level security;

drop policy if exists "user_sync_tokens_select_own" on public.user_sync_tokens;
create policy "user_sync_tokens_select_own"
  on public.user_sync_tokens
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "user_sync_tokens_insert_own" on public.user_sync_tokens;
create policy "user_sync_tokens_insert_own"
  on public.user_sync_tokens
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_sync_tokens_update_own" on public.user_sync_tokens;
create policy "user_sync_tokens_update_own"
  on public.user_sync_tokens
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_sync_tokens_delete_own" on public.user_sync_tokens;
create policy "user_sync_tokens_delete_own"
  on public.user_sync_tokens
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 4. Per-user settings (weather location, etc.)
create table if not exists public.user_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  weather_location_label text check (
    weather_location_label is null or char_length(weather_location_label) <= 120
  ),
  weather_latitude double precision check (
    weather_latitude is null or (weather_latitude between -90 and 90)
  ),
  weather_longitude double precision check (
    weather_longitude is null or (weather_longitude between -180 and 180)
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.user_settings is
  'Per-user preferences including weather location. No personal defaults are hardcoded.';

alter table public.user_settings enable row level security;

drop policy if exists "user_settings_select_own" on public.user_settings;
create policy "user_settings_select_own"
  on public.user_settings
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "user_settings_insert_own" on public.user_settings;
create policy "user_settings_insert_own"
  on public.user_settings
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_settings_update_own" on public.user_settings;
create policy "user_settings_update_own"
  on public.user_settings
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_settings_delete_own" on public.user_settings;
create policy "user_settings_delete_own"
  on public.user_settings
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
/