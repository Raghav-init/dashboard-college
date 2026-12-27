-- Stage 4 v2: Multi-tab mails, Hackathon tracks, Read status, Hidden view,
-- auto-cleanup safety, manual-override protection, and Supabase Realtime.
--
-- SAFE FOR SHARED LIVE DATABASE:
-- - Does NOT drop or rename any existing column (the live site keeps working).
-- - Drops old strict category check so both old and new tab names work during rollout.
-- - Self-contained even if 0008_mail_rules_and_tabs.sql was not run.
-- - Keeps RLS and explicit least-privilege grants (anon stays revoked).

-- 1. Ensure user_settings has mail_filter_prompt (safe if 0008 already ran)
alter table public.user_settings
  add column if not exists mail_filter_prompt text check (
    mail_filter_prompt is null or char_length(mail_filter_prompt) <= 2000
  );

-- 2. Relax old category check so legacy deploys keep working alongside v2
alter table public.emails
  drop constraint if exists emails_category_check;

-- 3. Add additive v2 columns on public.emails
alter table public.emails
  add column if not exists categories text[] not null default array[]::text[];

alter table public.emails
  add column if not exists hackathon_track text check (
    hackathon_track is null or hackathon_track in ('Software', 'Hardware')
  );

alter table public.emails
  add column if not exists is_read boolean not null default false;

alter table public.emails
  add column if not exists read_at timestamptz;

alter table public.emails
  add column if not exists is_hidden boolean not null default false;

alter table public.emails
  add column if not exists hidden_at timestamptz;

alter table public.emails
  add column if not exists hidden_reason text check (
    hidden_reason is null or hidden_reason in ('user_rule', 'cleanup', 'manual')
  );

alter table public.emails
  add column if not exists prevent_auto_hide boolean not null default false;

alter table public.emails
  add column if not exists tabs_manually_set boolean not null default false;

-- 4. Backfill categories[] from legacy single category for existing rows
update public.emails
set categories = array[category]
where coalesce(array_length(categories, 1), 0) = 0
  and category is not null
  and btrim(category) <> '';

-- 5. Indexes for fast filtering, Hidden view, and cleanup queries
create index if not exists emails_categories_gin_idx
  on public.emails using gin (categories);

create index if not exists emails_user_hidden_idx
  on public.emails (user_id, hidden_at)
  where is_hidden = true;

-- 6. Explicit least-privilege grants (RLS still restricts every row to auth.uid() = user_id)
grant usage on schema public to authenticated, service_role;

revoke all on table public.emails, public.user_settings from anon;

grant select, insert, update, delete on table
  public.emails,
  public.user_settings
to authenticated, service_role;

-- 7. Enable Supabase Realtime on public.emails (still filtered by RLS per user)
alter table public.emails replica identity full;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'emails'
    ) then
      alter publication supabase_realtime add table public.emails;
    end if;
  end if;
end $$;

notify pgrst, 'reload schema';
