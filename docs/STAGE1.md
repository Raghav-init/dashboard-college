# Stage 1: Setup, Login, Home Page, Alerts & Render Readiness

This document tracks **Stage 1** of the College Dashboard, aligned with [PLAN.md](./PLAN.md) and [AGENTS.md](../AGENTS.md).

## Goal
Build a working, private, installable web app foundation ready to deploy to Render (free tier):
- Next.js (TypeScript) + Tailwind CSS + shadcn/ui-style shared components
- Private email/password login using Supabase (public sign-up disabled)
- Home page with the Alerts area, Today overview placeholders, and links to all 6 sections
- Placeholder pages for Timetable, Syllabus, Mails, To-do, Exams, and GitHub (no broken links)
- Health check endpoint (`/api/health`) and Render Blueprint (`render.yaml`)
- Basic automated tests in `tests/`

## Out of scope (built in later stages)
- Stage 2: Timetable document upload & weather (Open-Meteo)
- Stage 3: Syllabus tracker & checklist re-upload matching
- Stage 4: Email sorting (Google Apps Script, Gemini, Groq backup)
- Stage 5: To-do list & exam countdown
- Stage 6: GitHub page & `/api/v1` API with API keys and JSON/CSV export
- No subjects, teachers, rooms, or chapters are hardcoded anywhere.

## Folder layout used in Stage 1
```text
src/app/                    pages, layout, /api/health, PWA manifest & icon
src/features/auth/          login form, sign-out button, validation, server actions
src/features/alerts/        alert types, Supabase queries, resolve action, alerts UI
src/features/home/          section links, today slots, placeholder section page
src/components/ui/          reusable UI primitives (button, card, input, label, badge, alert)
src/lib/                    Supabase clients, env validation, cn helper, route guard helper
supabase/migrations/        0001_stage1_alerts.sql
tests/                      unit tests for env check, login validation, alert formatting
docs/                       PLAN.md and STAGE1.md
```

Existing files kept untouched: `AGENTS.md`, `docs/`, `.agents/`, `skills-lock.json`, `output.md`.

## Safety & privacy rules followed
- Secret keys live only in `.env.local` (local) and Render environment variables (production).
- `.gitignore` ignores `.env.local`, `.env*.local`, and `output.md`.
- `.env.example` lists key names only, never real values.
- No keys, tokens, or passwords are logged to the console.
- Supabase Row Level Security (RLS) restricts `public.app_alerts` strictly to the signed-in user (`auth.uid() = user_id`).
- If Supabase is unconfigured or a query fails, the UI shows a clear alert explaining the issue and next step.

## Environment variables needed for Stage 1
Put these in `.env.local` (copy from `.env.example`) and later in Render → Environment:

| Variable | Where to find it | Required? |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Dashboard → Project Settings → API → Project URL | Yes |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase Dashboard → Project Settings → API → anon / publishable key | Yes |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` locally, or your Render URL in production | Optional |

No Gemini, Groq, GitHub, or Gmail keys are needed yet (those start in Stages 4 and 6).

## One-time Supabase setup (do this in your browser)
1. Go to [supabase.com](https://supabase.com), create a free account and a new project (choose a region close to you).
2. Copy the **Project URL** and **anon (publishable) key** into `.env.local`.
3. **Disable public sign-up:**
   - Open **Authentication → Sign In / Providers** (or **Authentication → Settings** depending on dashboard layout).
   - Turn **OFF** "Allow new users to sign up".
   - Save changes.
4. **Create your single account:**
   - Open **Authentication → Users → Add user → Create new user**.
   - Enter your email and a strong password, check **Auto Confirm User**, and click **Create user**.
5. **Create the alerts table:**
   - Open **SQL Editor → New query**.
   - Copy everything from `supabase/migrations/0001_stage1_alerts.sql`, paste it, and click **Run**.
   - You should see `Success. No rows returned`.

## Render deployment setup (when you are ready to deploy)
1. Push your code to a private or public GitHub repository (`.env.local` and `output.md` are ignored by `.gitignore`).
2. Go to [render.com](https://render.com) and create a new **Web Service** from that GitHub repo (or use **New → Blueprint** to read `render.yaml`).
3. Confirm settings:
   - Runtime: Node
   - Plan: Free
   - Build Command: `npm ci && npm run build`
   - Start Command: `npm run start`
   - Health Check Path: `/api/health`
4. Add environment variables in Render:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_APP_URL` (set to your `https://<your-app>.onrender.com` URL)
5. Deploy and open the Render URL. Note: on the free plan, Render sleeps after inactivity and may take ~30–60 seconds to wake up on the first visit.
6. In Supabase → **Authentication → URL Configuration**, add your Render URL to **Site URL** and **Redirect URLs**.

## Optional: How to test the Alerts UI
In Supabase **SQL Editor**, you can insert a sample alert (replace `YOUR_USER_ID` with your user's UUID from Authentication → Users):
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
Refresh the home page, verify it shows up, then click **Mark resolved**.

## Status
- [x] Stage 1 code written and automated checks pass
- [ ] Tested locally by user
- [ ] Verified (`verified`) and committed to Git
- [ ] Deployed to Render (optional during local check, completed before or after commit)
