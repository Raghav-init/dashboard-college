-- Additive migration: per-exam syllabus chapter scope.
-- Safe to run on the live shared database; existing rows default to empty array (full course progress).
-- Run AFTER 0010_stage5_todo_exams.sql in Supabase SQL Editor.

alter table public.exams
  add column if not exists covered_chapter_ids uuid[] not null default '{}'::uuid[];

notify pgrst, 'reload schema';
