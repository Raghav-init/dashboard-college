-- Stage 1 & 2 fix: Explicit least-privilege table grants for Supabase projects
-- where new tables created via SQL Editor do not inherit authenticated/service_role grants.
-- Row Level Security (RLS) still restricts every row to its owner (auth.uid() = user_id).

grant usage on schema public to authenticated, service_role;

revoke all on table
  public.app_alerts,
  public.user_api_keys,
  public.user_sync_tokens,
  public.user_settings,
  public.timetable_entries,
  public.timetable_overrides
from anon;

grant select, insert, update, delete on table
  public.app_alerts,
  public.user_api_keys,
  public.user_sync_tokens,
  public.user_settings,
  public.timetable_entries,
  public.timetable_overrides
to authenticated;

grant select, insert, update, delete on table
  public.app_alerts,
  public.user_api_keys,
  public.user_sync_tokens,
  public.user_settings,
  public.timetable_entries,
  public.timetable_overrides
to service_role;

notify pgrst, 'reload schema';
