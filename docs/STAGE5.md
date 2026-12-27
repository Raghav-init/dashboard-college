# Stage 5: To-do List & Exam Countdown

This document tracks **Stage 5** of the College Dashboard, aligned with
[PLAN.md](./PLAN.md) and [AGENTS.md](../AGENTS.md).

## Goal
Add per-user **To-do** (`/todo`) and **Exams** (`/exams`) sections, and wire
the **Upcoming deadlines** card on the Home page (`/`):
- **To-do (`/todo`):**
  - Add, tick/untick, and delete personal tasks with priority (`low`, `medium`,
    `high`), optional due date, and optional notes.
  - Filter tabs: **Upcoming**, **All**, **Completed**.
  - **Deadlines from your mails:** automatically lists upcoming (and recent)
    `deadline_date` items from non-hidden sorted emails with direct links to
    Gmail.
- **Exams (`/exams`):**
  - Add and delete exams with date, optional time/room, and optional link to
    one of your saved **Syllabus courses**.
  - Shows a clear countdown (`Today`, `1 day left`, `X days left`, `Passed`)
    paired with that course's real **syllabus progress bar**.
- **Home page (`/`):**
  - Replaces the last placeholder card (**Upcoming deadlines**) with a live
    summary of your nearest due task, mail deadline, and next exam countdown.
  - Marks **To-do** and **Exams** as **`Live`**.

## Database migration (`supabase/migrations/0010_stage5_todo_exams.sql`)
Run after `0009_mail_tabs_v2.sql` in Supabase SQL Editor:
- `public.todos` (per user, RLS + explicit grants)
- `public.exams` (per user, optional FK `syllabus_courses(id) on delete set null`,
  RLS + explicit grants)

## Safety & privacy rules followed
- Zero hardcoded subjects, tasks, or exam dates.
- Every table belongs to `user_id` (`on delete cascade`) with RLS policies
  using `(select auth.uid()) = user_id`.
- Explicit least-privilege `GRANT`s (`authenticated`, `service_role`; `anon`
  revoked).
- Every Server Action authenticates with `supabase.auth.getUser()` and
  validates input with Zod.

## Status
- [x] Stage 5 code written and automated checks pass
- [ ] User runs `0010_stage5_todo_exams.sql` in Supabase and tests locally
- [ ] Verified (`verified`)
