# AGENTS.md

Rules for this project. Follow them in every task.

## Project
A personal college dashboard web app (installable on Android, used on laptop too).
Features: home page with links to each section, email sorting, timetable, syllabus
tracker, to-do list, exam countdown, weather, GitHub activity, alerts, and an API
so my other projects can use the data.

Stack: Next.js (TypeScript), Tailwind CSS, shadcn/ui, Supabase, Google Apps Script,
Gemini (Groq as backup), Open-Meteo, GitHub API, Render.

If `docs/PLAN.md` exists, read it before starting. I know only coding basics,
so explain things in simple words.

## Folder structure
```
src/app/                 pages and API routes only
src/features/<name>/     one folder per feature (components, logic, types)
src/components/          shared UI
src/lib/                 database, AI, login, helpers
supabase/migrations/     database changes
integrations/gmail/      Apps Script
docs/                    plan, API docs, stage notes
tests/                   tests
```
- Put every new file in the matching folder. Keep the root clean.
- Use clear file names. Delete unused files.
- Ask me before adding a new top-level folder.

## Uploaded documents
I will upload timetables, syllabi and similar documents again and again.
- The data changes. The template (page layout, fields, database structure) stays the same.
- Each document type has one fixed schema. The AI returns only data in that schema,
  and the app validates it. The AI never generates page layouts.
- Show me an editable preview. Save only after I confirm.
- A new upload updates that course or timetable without duplicating it.
- When a syllabus is re-uploaded, keep my ticks on subtopics that still match,
  and list anything that would be removed before saving.
- Never hardcode my subjects, teachers, rooms or chapters in the code.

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
- Keys go only in `.env.local` and Render environment variables.
- `.env.local` and `output.md` must be listed in `.gitignore`.
- Keep `.env.example` with key names only.
- Never print keys or email contents in logs.
- Before sending email text to any AI, remove phone numbers and roll numbers,
  and skip OTP and password emails.
- Show a clear alert in the app when something fails.
