# Stage 4: Email Sorting, Per-User Apps Script & Backup AI

This document tracks **Stage 4** of the College Dashboard, aligned with
[PLAN.md](./PLAN.md) and [AGENTS.md](../AGENTS.md).

## Goal
Let every user safely sync and automatically sort their own college emails:
- **Per-user Google Apps Script** (`integrations/gmail/Code.gs`): each user
  installs their own copy in Gmail and connects it with their personal hashed
  sync token from `/settings` (no Gmail permission requested during login).
- **Safe retry while Render wakes up:** Apps Script marks an email as synced
  only after `POST /api/mails/sync` confirms receipt in `acknowledged_ids`.
- **Privacy before AI:**
  - Skips OTP, verification code, and password-reset emails completely
    (never sent to AI, never stored in the database).
  - Removes phone numbers and roll/enrollment numbers before sending email
    text to Gemini or Groq.
  - Clears `body_sanitized` from the database as soon as an email is sorted
    (keeps the database lightweight and fast).
- **BYOK AI sorting with backup:**
  - Uses **only the user's own encrypted Gemini key** (`gemini-3.5-flash-lite`
    + fallback models) with **their own Groq key** as backup.
  - Never falls back to the site owner's keys.
  - If both fail or no key is saved, keeps emails as **`waiting`** and adds a
    per-user alert (`ai_limit` / `missing_api_key` / `mails_waiting`).
- **11 tabs on `/mails`:**
  - Clubs, Subjects (one sub-tab per course), Events (sorted by event date),
    Placements & Internships, Exams & Assignments, Class Notices, Professors,
    Admin & Fees, Opportunities, Campus Life, Other.
  - Shows received date, plus event date and deadline when found, link to the
    original email, **`Needs review`** badge when uncertain, **Move** dropdown
    between tabs, and **Retry waiting** button.

## Database migration (`supabase/migrations/0007_stage4_mails.sql`)
Run after `0006_stage3_syllabus.sql` in Supabase SQL Editor:
- `public.emails` (per user, RLS + explicit grants, unique `(user_id, gmail_message_id)`)
- `public.mail_sync_status` (per user, tracks `last_success_at`, `last_attempt_at`,
  `last_synced_count`, `last_error`)

## Safety & privacy rules followed
- Sync tokens are verified solely by SHA-256 hash using constant-time
  comparison (`verifySyncTokenHash`).
- Zero email contents, API keys, or sync tokens are printed to logs.
- Every Server Action authenticates with `supabase.auth.getUser()` and
  validates input with Zod.
- `gmail_url` links are validated to allow only `https:` Gmail URLs.

## Status
- [x] Stage 4 code written and automated checks pass
- [ ] User runs `0007_stage4_mails.sql` in Supabase and tests locally
- [ ] Verified (`verified`)
