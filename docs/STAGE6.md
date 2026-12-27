# Stage 6: GitHub Activity & Personal `/api/v1` API

This document tracks **Stage 6** of the College Dashboard, aligned with
[PLAN.md](./PLAN.md) and [AGENTS.md](../AGENTS.md).

## Goal
Complete the final planned stage for the open-source, multi-user dashboard:
- **GitHub page (`/github`):** Read-only view of each user's repositories,
  recent commits, open issues, and open pull requests using **their own
  encrypted GitHub token** from Settings. Never falls back to the site owner's
  token. Shows a clear alert if the token is missing or expired.
- **Per-user `/api/v1` API (JSON & CSV):**
  - Users create and revoke named API keys (`cdk_...`) in **Settings →
    API keys for your other projects**. Only SHA-256 hashes are stored.
  - Endpoints documented in [API.md](./API.md): `timetable`, `syllabus`,
    `todos`, `exams`, `mails`, and `alerts`.
  - Supports `?format=json` (default) and `?format=csv` (formula-safe RFC-4180).
- **Bonus included from feedback — Exam schedule upload on `/exams`:**
  - Upload PDF/image/TXT files or paste exam schedule text **plus optional
    instructions** for your own Gemini/Groq key.
  - Editable preview matching saved Syllabus courses before saving; uploaded
    files are discarded immediately.

## Database migration (`supabase/migrations/0011_stage6_api_keys.sql`)
Run after `0010_stage5_todo_exams.sql` in Supabase SQL Editor:
- `public.user_project_api_keys` (per user, SHA-256 `token_hash` only, RLS +
  explicit least-privilege grants).

## Safety & privacy rules followed
- GitHub tokens and `/api/v1` keys are strictly per user, never logged, and
  never returned in full to the browser.
- `/api/v1` never returns `user_api_keys`, `user_sync_tokens`, or
  `user_project_api_keys`.
- CSV export neutralizes leading formula characters (`=`, `+`, `-`, `@`).

## Status
- [x] Stage 6 code + Exam upload written and automated checks pass
- [ ] User runs `0011_stage6_api_keys.sql` in Supabase and tests locally
- [ ] Verified (`verified`)
