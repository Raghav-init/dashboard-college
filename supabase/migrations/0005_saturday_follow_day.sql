-- Stage 2 UI refinement: Per-user "Saturday follows" weekday setting.
-- NULL means no Saturday classes (default); 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri.
-- Run AFTER 0004_grant_table_privileges.sql in Supabase SQL Editor.

alter table public.user_settings
  add column if not exists saturday_follow_day smallint check (
    saturday_follow_day is null or saturday_follow_day between 1 and 5
  );

grant select, insert, update, delete on table public.user_settings to authenticated, service_role;

notify pgrst, 'reload schema';
