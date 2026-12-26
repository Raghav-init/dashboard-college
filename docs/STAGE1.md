# Stage 1: Multi-User Foundation, Google Login, Settings, Privacy & Render Readiness

This document tracks **Stage 1** of the College Dashboard, updated to match the
open-source, multi-user rules in [PLAN.md](./PLAN.md) and [AGENTS.md](../AGENTS.md).

## Goal
Build a working, open-source, multi-user, installable web app foundation ready
to deploy to Render (free tier) and fork publicly on GitHub:
- Next.js (TypeScript) + Tailwind CSS + shadcn/ui-style shared components
- Public sign-up and sign-in with **Google via Supabase Auth** (basic profile
  and email scopes only)
- Home page with per-user Alerts area, Today overview placeholders, and links
  to all sections
- **Settings** page (`/settings`):
  - Add, replace, or delete user's own **Gemini**, **Groq**, and **GitHub** keys
  - Keys are encrypted on the server (AES-256-GCM using `ENCRYPTION_KEY`) before
    storage; browser sees only the last 4 characters (`••••abcd`)
  - Create, copy once, or revoke a **personal Gmail sync token** (only a
    SHA-256 hash is stored in the database)
  - Save per-user **weather location** (label, latitude, longitude)
  - **Delete my account and data** action with clear confirmation
- Public **Privacy** page (`/privacy`) explaining stored data, AI provider
  processing, and that the site owner manages the database
- Placeholder pages for Timetable, Syllabus, Mails, To-do, Exams, and GitHub
- Health check endpoint (`/api/health`) and Render Blueprint (`render.yaml`)
- MIT `LICENSE`, complete `.env.example`, and setup guide in [README.md](../README.md)
- Automated unit tests in `tests/` (env checks, encryption round-trip, token
  hashing, masking to last 4 chars, alert formatting, validation schemas)

## Out of scope (built in later stages)
- Stage 2: Timetable document upload & live Open-Meteo weather using saved location
- Stage 3: Syllabus tracker & checklist re-upload matching
- Stage 4: Email sorting (per-user Apps Script, sync endpoint, Gemini + Groq backup)
- Stage 5: To-do list & exam countdown
- Stage 6: GitHub page & `/api/v1` API with per-user API keys and JSON/CSV export
- Nothing personal (subjects, teachers, rooms, chapters, locations) is hardcoded.

## Environment variables needed for Stage 1
Put real values only in `.env.local` (local) and Render → Environment:

| Variable | Secret? | Where to find / generate it | Required? |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase Dashboard → Project Settings → API → Project URL | Yes |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Supabase Dashboard → Project Settings → API → anon / publishable key | Yes |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server secret** | Supabase Dashboard → Project Settings → API → service_role / secret key (used only server-side for account deletion and future token-based sync) | Yes (for delete account) |
| `ENCRYPTION_KEY` | **Server secret** | Generate locally: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` | Yes (for saving user API keys) |
| `NEXT_PUBLIC_APP_URL` | Public | `http://localhost:3000` locally, or your Render URL in production | Recommended (for Google OAuth redirect) |

Never prefix `SUPABASE_SERVICE_ROLE_KEY` or `ENCRYPTION_KEY` with `NEXT_PUBLIC_`.
Never add your own Gemini, Groq, or GitHub keys to the server environment —
every user (including you) adds their own keys on the Settings page.

## Database migrations for Stage 1
All tables belong to a user (`user_id references auth.users(id) on delete cascade`)
and enforce Row Level Security (RLS) so no user can touch another user's rows:

- `supabase/migrations/0001_stage1_alerts.sql` — `public.app_alerts` (already exists; RLS enabled per user)
- `supabase/migrations/0002_stage1_multiuser_settings.sql` *(planned)*:
  - `public.user_api_keys` — stores encrypted `gemini`, `groq`, and `github` keys per user (`ciphertext`, `iv`, `auth_tag`, `key_version`, `last4`), with RLS scoped to `auth.uid() = user_id`
  - `public.user_sync_tokens` — stores SHA-256 `token_hash`, `last4`, `created_at`, `last_used_at`, `revoked_at` per user (never stores the raw token), with RLS scoped to `auth.uid() = user_id`
  - `public.user_settings` — stores per-user preferences (`weather_location_label`, `weather_latitude`, `weather_longitude`, `updated_at`), with RLS scoped to `auth.uid() = user_id`

## One-time Supabase & Google OAuth setup
Full step-by-step instructions (including how to fork and host your own copy)
live in [README.md](../README.md). Summary:
1. Enable **Allow new users to sign up** in Supabase Authentication.
2. Enable **Google** provider in Supabase Authentication using a Google Cloud
   OAuth client that requests only basic profile and email (`openid`, `email`,
   `profile`).
3. Add `/auth/callback` to Supabase → Authentication → URL Configuration →
   Redirect URLs (both `http://localhost:3000/auth/callback` and your Render URL).
4. Run all SQL files in `supabase/migrations/` in order in the Supabase SQL Editor.

## Optional: How to test the Alerts UI
In Supabase **SQL Editor**, insert a sample alert for your own user ID
(from Authentication → Users):
```sql
insert into public.app_alerts (user_id, kind, severity, title, message)
values (
  'YOUR_USER_ID',
  'mails_waiting',
  'warning',
  'Test alert',
  'Checking that alerts appear on the home page and can be marked resolved.'
);
```
Refresh `/`, confirm the alert appears **only** for your account, then click
**Mark resolved**.

## Status
- [x] Docs updated for multi-user open-source rules
- [x] User approves code plan (`verified`)
- [x] Multi-user Stage 1 code, migration, `LICENSE`, and `.env.example` implemented
- [ ] Tested locally by user (Google login, Settings key encryption, sync token, Privacy page, delete account)
- [ ] Verified (`verified`) and committed to Git
- [ ] Deployed to Render
