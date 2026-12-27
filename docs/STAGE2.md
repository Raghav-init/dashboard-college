# Stage 2: Timetable, City Search, Timezone & Live Weather

This document tracks **Stage 2** of the College Dashboard, aligned with
[PLAN.md](./PLAN.md) and [AGENTS.md](../AGENTS.md).

## Goal
Build a personalized, per-user **Timetable** and **Open-Meteo Weather**
experience on top of the Stage 1 multi-user foundation:
- **Stage 1 fix included:** Google OAuth callback now dynamically resolves the
  active request origin (`origin` / `x-forwarded-host` + `x-forwarded-proto`),
  so Render redirects back to Render and localhost redirects back to localhost.
- **Per-user city search & timezone in `/settings`:** Search your city via
  Open-Meteo's free Geocoding API (auto-fills label, latitude, longitude, and
  timezone) or edit manually. Browser timezone is detected cleanly when blank.
- **Live clock on the Home page (`/`):** Shows current time and date in the
  user's saved timezone.
- **Open-Meteo weather & rain warning:** Server-fetched and cached per user's
  saved location, with a clear rain warning when rain is occurring or likely.
- **Timetable (`/timetable`):**
  - Upload a timetable document (PDF, image, or text) parsed via the **user's
    own encrypted Gemini key** (with **Groq** as backup for text extraction).
    Never falls back to the site owner's keys.
  - Fixed Zod schema output only (AI never generates layouts).
  - **Editable preview** before saving; confirming replaces the schedule
    cleanly without duplicates.
  - Manual add / edit / delete so users without an AI key can still use it.
  - Day view (current class highlighted, labs as taller blocks) and Week view.
  - Date overrides: mark any date as a **holiday**, or set a date (such as a
    Saturday) to **follow any weekday**.
- **Home page wiring:** Live **Weather & rain warning** and **Current & next
  class** cards (while **Upcoming deadlines** stays ready for Stage 5).

## Database migration (`supabase/migrations/0003_stage2_timetable.sql`)
Run after `0001_stage1_alerts.sql` and `0002_stage1_multiuser_settings.sql`:
- Adds nullable `timezone text` column to `public.user_settings`.
- Creates `public.timetable_entries` (per user, RLS enabled, indexed on
  `(user_id, day_of_week, start_time)`).
- Creates `public.timetable_overrides` (per user, RLS enabled, unique on
  `(user_id, override_date)`).

## Safety & privacy rules followed
- No city, timezone, subject, teacher, room, or course is hardcoded.
- Every table uses `user_id` referencing `auth.users(id) on delete cascade` and
  RLS policies using `(select auth.uid()) = user_id`.
- Timetable extraction uses only the signed-in user's decrypted API key on the
  server; keys and uploaded file contents are never logged.
- Every Server Action authenticates the user and validates input with Zod.

## Status
- [x] Stage 1 OAuth redirect origin bug fixed
- [x] Stage 2 code written and automated checks pass
- [ ] User runs `0003_stage2_timetable.sql` in Supabase and tests locally/Render
- [ ] Verified (`verified`) and committed to Git
