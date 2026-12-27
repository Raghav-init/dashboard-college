# College Dashboard

An **open-source, multi-user** college dashboard web app (installable on Android
and usable on a laptop). Students can sign in with Google on a hosted instance
or fork this repository and run their own instance using their own Supabase.

Licensed under the **MIT License**.

## Features (Roadmap)
- **Home:** alerts, weather & rain warning, current/next class, upcoming deadlines, section links *(Stage 1 foundation done; live widgets in Stages 2 & 5)*
- **Settings:** bring your own Gemini, Groq, and GitHub keys (encrypted server-side, last 4 chars shown only), personal Gmail sync token (hashed, revocable), weather location, and **Delete my account and data** *(Stage 1)*
- **Privacy:** clear explanation of stored data, AI provider usage, and database ownership *(Stage 1)*
- **Timetable & Weather:** document upload with editable preview, labs, holidays, Saturday overrides, Open-Meteo weather *(Stage 2)*
- **Syllabus:** course chapters and subtopics checklist with progress bars and safe re-upload matching *(Stage 3)*
- **Mails:** per-user Google Apps Script sync with personal token, sorting with Gemini + Groq backup *(Stage 4)*
- **To-do & Exams:** personal tasks, mail deadlines, exam countdowns *(Stage 5)*
- **GitHub & API:** read-only GitHub overview and `/api/v1` with hashed per-user API keys and JSON/CSV export *(Stage 6)*

## How multi-user privacy & keys work
- **Google login only:** Uses Supabase Auth with Google OAuth requesting only basic profile and email. Public sign-up is enabled.
- **Per-user isolation:** Every database table and stored file belongs to a single `user_id` and is protected by Postgres **Row Level Security (RLS)**.
- **Bring your own API keys:** Users enter their own Gemini, Groq, and GitHub keys on `/settings`. Keys are encrypted with AES-256-GCM using the server's `ENCRYPTION_KEY` before saving, decrypted only on the server, never logged, and never returned in full to the browser. The app never falls back to the host's keys.
- **Gmail sync token:** Each user installs the Apps Script in their own Gmail and connects it with a personal token from `/settings`. Only a SHA-256 hash of the token is stored, and it can be revoked anytime.
- **Account deletion:** Users can permanently delete their account and all stored data from `/settings`.

## Stack
- Next.js (App Router, TypeScript)
- Tailwind CSS + shadcn/ui-style components
- Supabase (Postgres with RLS, Google Auth, Storage)
- Render (free tier Blueprint in `render.yaml`)

## Running locally (or running your own fork)

### 1. Clone and install
```bash
git clone <your-repo-or-fork-url>
cd college_dashboard
npm install
```

### 2. Create your own Supabase project
1. Create a free project at [supabase.com](https://supabase.com).
2. In **Authentication → Sign In / Providers**, make sure **"Allow new users to sign up"** is **ON**.
3. Open **SQL Editor → New query** and run every file in `supabase/migrations/` in numeric order:
   - `0001_stage1_alerts.sql`
   - `0002_stage1_multiuser_settings.sql`
   - `0003_stage2_timetable.sql`
   - `0004_grant_table_privileges.sql`
   - `0005_saturday_follow_day.sql`
   - `0006_stage3_syllabus.sql`
   - `0007_stage4_mails.sql`
   - `0009_mail_tabs_v2.sql` *(includes `mail_filter_prompt`, multi-tabs, read/hidden, cleanup safety, and Supabase Realtime — works even if `0008` was skipped)*
   - `0010_stage5_todo_exams.sql`
   - `0011_stage6_api_keys.sql`
4. Collect from **Project Settings → API**:
   - Project URL (`NEXT_PUBLIC_SUPABASE_URL`)
   - anon / publishable key (`NEXT_PUBLIC_SUPABASE_ANON_KEY`)
   - service_role / secret key (`SUPABASE_SERVICE_ROLE_KEY`) — **keep strictly secret**

### 3. Configure Google OAuth (basic profile + email only)
1. Go to [Google Cloud Console](https://console.cloud.google.com/) → **APIs & Services → OAuth consent screen**:
   - Choose **External**.
   - Only request basic scopes: `openid`, `email`, `profile` (do **not** add Gmail scopes; email sync uses each user's own Apps Script).
2. Go to **Credentials → Create Credentials → OAuth client ID → Web application**:
   - Authorized redirect URI: `https://<your-project-ref>.supabase.co/auth/v1/callback`
   - Copy the **Client ID** and **Client Secret**.
3. In Supabase → **Authentication → Sign In / Providers → Google**:
   - Turn Google **ON** and paste the Client ID and Client Secret.
4. In Supabase → **Authentication → URL Configuration**:
   - Set **Site URL** to `http://localhost:3000` (or your Render URL in production).
   - Add Redirect URLs:
     - `http://localhost:3000/auth/callback`
     - `https://<your-app>.onrender.com/auth/callback` (when deployed)

### 4. Configure environment variables
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```
Generate a 32-byte encryption key:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```
Fill in `.env.local`:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `ENCRYPTION_KEY`
- `NEXT_PUBLIC_APP_URL=http://localhost:3000`

Never commit `.env.local`.

### 5. Run and check
```bash
npm run typecheck && npm run lint && npm test && npm run build
npm run dev
```
Open `http://localhost:3000`, sign in with Google, visit `/privacy` and `/settings`.

## Deploying on Render
1. Push your fork to GitHub.
2. In [Render](https://render.com), choose **New → Blueprint** (reads `render.yaml`) or create a **Web Service**:
   - Runtime: Node
   - Plan: Free
   - Build Command: `npm ci && npm run build`
   - Start Command: `npm run start`
   - Health Check Path: `/api/health`
3. Add all environment variables from `.env.example` in Render's **Environment** tab (use a fresh `ENCRYPTION_KEY` for production and set `NEXT_PUBLIC_APP_URL` to your `https://<your-app>.onrender.com` URL).
4. Add `https://<your-app>.onrender.com/auth/callback` to Supabase **Authentication → URL Configuration → Redirect URLs**.

## Security & self-hosting notes
- Never put real API keys, tokens, or personal timetable/syllabus documents in Git.
- Do not rotate or delete `ENCRYPTION_KEY` unless you plan for users to re-enter their saved API keys.
- `SUPABASE_SERVICE_ROLE_KEY` bypasses RLS and must **only** be used inside server code after checking the user's session or hashed sync token.
- Each fork owner manages their own Supabase database and is responsible for their own hosted instance's privacy policy and OAuth consent screen.

## License
MIT License — see `LICENSE`.
