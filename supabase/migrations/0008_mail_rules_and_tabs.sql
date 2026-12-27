-- Stage 4 refinement: Simplified 5 mail categories + per-user AI filter instructions.
-- Safely remaps any existing emails from the old 11 categories before updating the constraint.
-- Run AFTER 0007_stage4_mails.sql in Supabase SQL Editor.

-- 1. Drop old constraint first so rows can be remapped cleanly
alter table public.emails
  drop constraint if exists emails_category_check;

update public.emails
set category = case
  when category in ('Subjects', 'Class Notices', 'Professors', 'Exams & Assignments') then 'Academics'
  when category in ('Placements & Internships', 'Opportunities') then 'Placements & Opportunities'
  when category in ('Clubs', 'Events', 'Campus Life') then 'Campus & Clubs'
  when category = 'Admin & Fees' then 'Admin & Fees'
  else 'Other'
end;

alter table public.emails
  add constraint emails_category_check check (
    category in (
      'Academics',
      'Placements & Opportunities',
      'Campus & Clubs',
      'Admin & Fees',
      'Other'
    )
  );

-- 2. Add per-user plain-English AI filtering instructions (no hardcoded rules)
alter table public.user_settings
  add column if not exists mail_filter_prompt text check (
    mail_filter_prompt is null or char_length(mail_filter_prompt) <= 2000
  );

grant select, insert, update, delete on table public.emails, public.user_settings
  to authenticated, service_role;

notify pgrst, 'reload schema';
