# College Dashboard: Project Plan

An **open-source, multi-user** web app (MIT License) for college students, used
on an Android phone and a laptop. Anyone can sign up on the hosted site with
Google, or fork the repo and run it with their own Supabase.

## Stack
Next.js (TypeScript), Tailwind CSS, shadcn/ui, Supabase (database, Google Auth,
storage), Google Apps Script (installed per user), Gemini with Groq as backup
(each user's own keys), Open-Meteo, GitHub API (each user's own token),
installable web app (PWA). Code on GitHub (public), hosted on Render (free).

## Pages
**Home:** alerts, weather and rain warning (for the user's saved location),
current and next class, upcoming deadlines, and links to every section.

**Timetable:** the day's classes with time, subject, course code, room and
teacher. Current class highlighted. Labs as long blocks. Users can mark a
holiday, or set a Saturday to follow any weekday. Filled by uploading documents,
with an editable preview.

**Syllabus:** upload per course. Course > chapters > subtopics as a checklist,
with a progress bar. Re-uploads keep matching ticks and list removals before
saving.

**Mails:** tabs for Clubs, Subjects (one sub-tab per course), Events (by event
date), Placements & Internships, Exams & Assignments, Class Notices,
Professors, Admin & Fees, Opportunities, Campus Life, Other. Every mail is
listed with received date, plus event date and deadline if present, and a link
to the original. Users can move a mail; unsure ones are marked "Needs review".

**To-do:** the user's own tasks plus deadlines found in their mails.

**Exams:** countdown with syllabus progress for each exam.

**GitHub:** repositories, recent commits, open issues and pull requests (read
only, using the user's own GitHub token).

**Settings:**
- Personal API keys (Gemini, Groq, GitHub), encrypted on the server before
  storage. Only the last 4 characters are shown. Users can replace or delete
  each key anytime.
- Personal Gmail sync token (shown once on creation; only a hash is stored;
  users can revoke or regenerate it).
- Weather location (city / coordinates, stored per user).
- Link to Privacy page and **Delete my account and data** button.

**Privacy (`/privacy`):** public page stating what data is stored, that AI
providers (Gemini / Groq) receive content using the user's own keys, and that
the site owner manages the hosted database and server.

## Rules for data, privacy & security
- **Accounts:** Google sign-up and sign-in through Supabase Auth requesting only
  basic profile and email. Public sign-up is allowed.
- **Isolation:** Every table and stored file has a `user_id` and is protected by
  Row Level Security (RLS) so users can never see or modify another user's data.
- **Keys:** Gemini, Groq, and GitHub keys belong to each user. They are
  encrypted with a server-only `ENCRYPTION_KEY` (AES-256-GCM), decrypted only
  on the server, never logged, and never sent back to the browser. Never fall
  back to the site owner's keys.
- **Email sync:** Each user installs the Apps Script in their own Gmail and
  connects it with their personal sync token from Settings (stored only as a
  SHA-256 hash). Apps Script sends new mail hourly and marks a mail as sent
  only after the app confirms, so it retries while Render is waking up.
- **AI fallback:** If a user's Gemini key hits its limit, use that user's Groq
  key (if saved). If both fail or are missing, keep mails as "waiting".
- **Privacy & deletion:** Before sending email text to AI, remove phone numbers
  and roll numbers, and skip OTP and password emails. Users can delete their
  account and all associated data from Settings at any time.
- **API:** Per-user API under `/api/v1`, protected by hashed per-user API keys,
  with JSON and CSV export.

## Alerts shown in the app (per user)
AI limit reached, missing API key, mails waiting, mail sync stopped (show last
success), upload or database error, GitHub token expired or invalid.

## Stages
1. Setup, Google login (public sign-up), home page, alerts, Settings (encrypted
   user API keys + sync token + weather location base), Privacy page + delete
   account, MIT license, README, `.env.example`, first Render deployment
2. Timetable and weather (per user saved location)
3. Syllabus tracker (per user)
4. Email sorting with per-user Apps Script, sync token hash, and backup AI
5. To-do list and exam countdown (per user)
6. GitHub page (per-user token) and `/api/v1` API (per-user hashed keys)

## Later (do not build yet)
Attendance, placement tracker, Telegram alerts, subject notes, CGPA, expenses,
calendar reminders.

## Open items
- Does a given college Google Workspace account allow Apps Script to read Gmail?
- Sample timetable and syllabus documents for testing (never committed to Git).
