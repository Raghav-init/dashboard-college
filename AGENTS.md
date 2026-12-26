# AGENTS.md

Rules for this project. Follow them in every task.

## Project
An **open-source, multi-user** college dashboard web app (installable on Android,
used on laptop too). Anyone can sign up on the hosted site with Google, or fork
the repository and run their own instance with their own Supabase.

Features: home page with links to each section, settings (personal API keys,
email sync token, weather location), privacy page with account deletion, email
sorting, timetable, syllabus tracker, to-do list, exam countdown, weather,
GitHub activity, alerts, and an API so each user's other projects can use their
own data.

Stack: Next.js (TypeScript), Tailwind CSS, shadcn/ui, Supabase (database,
Google Auth, storage), Google Apps Script (per user), Gemini (Groq as backup,
using each user's own keys), Open-Meteo, GitHub API (per user token), Render.

If `docs/PLAN.md` exists, read it before starting. I know only coding basics,
so explain things in simple words.

## Permanent multi-user & open-source rules
These rules override any older single-user instructions:

1. **Accounts:** Users sign up and log in with **Google through Supabase Auth**,
   requesting only **basic profile and email**. Public sign-up is **allowed**.
2. **Data isolation:** All users of the hosted site share the site owner's
   Supabase project. Every database table and stored file belongs to a user
   (`user_id`), protected by **Row Level Security (RLS)** so no user can ever
   read, edit, or delete another user's data.
3. **Bring-your-own API keys (BYOK):** Users add their own **Gemini**, **Groq**,
   and **GitHub** keys on the **Settings** page.
   - Encrypt keys on the server (AES-256-GCM) using a server-only secret
     (`ENCRYPTION_KEY`) kept in `.env.local` / Render before storing them.
   - Decrypt and use them **only on the server**.
   - Never log them or send full keys back to the browser (show only the last
     4 characters).
   - Let users replace or delete their keys at any time.
   - **Never fall back to the site owner's keys.**
4. **Email sync:** Each user installs the Google Apps Script in their own Gmail
   and connects it with a **personal sync token** created on Settings.
   - Store **only a cryptographic hash** (e.g., SHA-256) of the token.
   - Show the raw token only once when generated.
   - Let users revoke (and regenerate) their token at any time.
5. **Personalisation:** Courses, timetable, syllabus, weather location, and all
   settings are **per user**. Nothing personal is hardcoded in the code.
6. **Privacy & account deletion:** Maintain a public `/privacy` page explaining
   what data is stored, that AI providers (Gemini/Groq) receive submitted
   content using the user's own keys, and that the site owner manages the
   database. Provide a working **"Delete my account and data"** action.
7. **Public open-source repo & forking:** The repository is public under the
   MIT License. Anyone running a fork uses their own Supabase project, Google
   OAuth client, and encryption secret. Keep a complete `.env.example`, all
   database migrations, and an accurate `README.md`. Never commit secrets or
   personal data (check files and Git history before publishing).

## Folder structure
```
src/app/                 pages and API routes only
src/features/<name>/     one folder per feature (components, logic, types)
src/components/          shared UI
src/lib/                 database, encryption, AI, login, helpers
supabase/migrations/     database changes
integrations/gmail/      Apps Script template (per user installs their own copy)
docs/                    plan, API docs, stage notes
tests/                   tests
```
- Put every new file in the matching folder. Keep the root clean.
- Use clear file names. Delete unused files.
- Ask me before adding a new top-level folder.

## Uploaded documents
Users will upload timetables, syllabi, and similar documents again and again.
- The data changes. The template (page layout, fields, database structure) stays the same.
- Each document type has one fixed schema. The AI returns only data in that schema,
  and the app validates it. The AI never generates page layouts.
- Show an editable preview. Save only after the user confirms.
- A new upload updates that user's course or timetable without duplicating it.
- When a syllabus is re-uploaded, keep the user's ticks on subtopics that still
  match, and list anything that would be removed before saving.
- Never hardcode any user's subjects, teachers, rooms, chapters, or location in the code.

## Workflow
1. Work on one stage at a time. Show me your plan and wait for my approval.
2. Build it.
3. Give me the terminal commands to run and test it, starting with `cd` into the
   correct folder. Use commands that match my operating system. For each command,
   say what I should see if it works.
4. Give me a short list of things to check in the browser.
5. STOP and wait.
   - If I write `verified`, give me the commands to commit and push, then
     propose the next stage.
   - If I mention an error, read `output.md` in the project root, find the cause,
     fix it, and give me the test commands again.
- Never continue to the next stage without `verified`.

## Safety
- Server secrets (`ENCRYPTION_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) and config keys
  go only in `.env.local` and Render environment variables. Never prefix server
  secrets with `NEXT_PUBLIC_`.
- `.env.local` and `output.md` must be listed in `.gitignore`.
- Keep `.env.example` complete with key names only (no real values).
- Never print keys, tokens, or email contents in logs.
- Before sending email text to any AI (using the user's own key), remove phone
  numbers and roll numbers, and skip OTP and password emails.
- Show a clear alert in the app when something fails.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
