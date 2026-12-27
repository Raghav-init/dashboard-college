# Stage 3: Syllabus Tracker & Safe Re-upload Matching

This document tracks **Stage 3** of the College Dashboard, aligned with
[PLAN.md](./PLAN.md) and [AGENTS.md](../AGENTS.md).

## Goal
Build a per-user **Syllabus tracker** (`/syllabus`) with checklist progress
bars and safe, tick-preserving document re-uploads:
- **Theory courses pulled from Timetable:** Automatically lists each unique
  non-lab course from `timetable_entries` (excluding `is_lab = true` AND titles
  ending with `Lab`/`Labs`/`Practical`/`Practicals`). Previously saved
  unmatched syllabi stay visible under **Other saved syllabi**.
- **Per-course upload & checklist:** Each theory course box has its own
  progress bar, **Upload / Re-upload syllabus** panel locked strictly to that
  course (multi-file PDF/PNG/JPG/WebP/TXT/MD + pasted text or Markdown
  checklist `- [ ] Topic`), and a **Copy as Markdown** button.
- **Auto-checked chapters:** Ticking all subtopics inside a chapter
  automatically marks the chapter itself completed (with a green check).
  Clicking the chapter checkbox also toggles all its subtopics together.
- **Upload / Re-upload (multiple files supported):**
  - Upload up to 6 files together (PDF, PNG, JPG, WebP, TXT, or MD — max 5 MB
    each) or paste syllabus text / Markdown checklist (parsed locally without
    using any AI key!).
  - Uses **only the signed-in user's own encrypted Gemini key** (with
    `gemini-3.5-flash-lite` + fallback models, and the user's **Groq** key as
    backup for text/TXT). Never falls back to the site owner's keys.
  - Fixed Zod schema output only (AI never generates layouts).
- **Safe re-upload preview:**
  - Matches an existing course by normalized **course code** (when provided) or
    normalized **course name** so re-uploading updates the course instead of
    duplicating it.
  - **Preserves existing completion ticks** on subtopics that still match
    (trimmed, case-insensitive match).
  - **Lists every subtopic that would be removed** inside the preview before
    saving.
  - Editable preview lets users edit course/chapter/subtopic names and add or
    remove rows before clicking **Confirm and save syllabus**.

## Database migration (`supabase/migrations/0006_stage3_syllabus.sql`)
Run after `0005_saturday_follow_day.sql` in Supabase SQL Editor:
- `public.syllabus_courses` (per user, RLS + explicit grants)
- `public.syllabus_chapters` (per user, FK `syllabus_courses` cascade delete)
- `public.syllabus_subtopics` (per user, FK `syllabus_chapters` cascade delete,
  `is_completed`, `completed_at`)
- Explicit `GRANT`s for `authenticated` and `service_role`, `REVOKE ALL` from
  `anon`, and `NOTIFY pgrst, 'reload schema';`.

## Safety & privacy rules followed
- Zero hardcoded subjects, courses, chapters, or subtopics.
- Every table uses `user_id` referencing `auth.users(id) on delete cascade` and
  RLS policies using `(select auth.uid()) = user_id`.
- Every Server Action authenticates with `supabase.auth.getUser()` and
  validates input with Zod.
- Uploaded files and decrypted API keys are never logged.

## Status
- [x] Stage 3 code written and automated checks pass
- [ ] User runs `0006_stage3_syllabus.sql` in Supabase and tests locally
- [ ] Verified (`verified`)
