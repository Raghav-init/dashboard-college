# College Dashboard — Data Flow & Architecture

A visual guide showing **where every piece of data comes from, how it is
processed, and where it goes** across the entire project.

> **Key rule:** Nothing personal is hardcoded in the app code. Every database
> row belongs to a `user_id` and is isolated by **Supabase Row Level Security
> (RLS)**. Every AI call uses **each user's own encrypted key**—never the site
> owner's keys.

---

## 1. Big-Picture Overview (Text Flowchart)

```text
  +--------------------+          +------------------------------------------+
  |  User's Browser    |          |          Next.js App Server              |
  | (Android / Laptop) | <------> |   (localhost:3000  OR  Render HTTPS)     |
  +--------------------+          +------------------------------------------+
                                       |         |           |           |
       +-------------------------------+         |           |           +-----------------------------+
       |                                         |           |                                         |
       v                                         v           v                                         v
+--------------+                  +------------------+  +------------------+              +-------------------------+
| Google OAuth |                  | Supabase         |  | Open-Meteo API   |              | User's Own AI Keys      |
| (basic email |                  | - Postgres (RLS) |  | - City search    |              | - Gemini (primary)      |
|  & profile)  |                  | - Auth sessions  |  | - Weather + rain |              | - Groq (text backup)    |
+--------------+                  +------------------+  +------------------+              +-------------------------+
                                           ^
                                           | (writes sorted mails & alerts)
                                           |
  +--------------------+          +------------------+
  | User's Own Gmail   | --1hr--> | POST             |
  | (Apps Script       |  Bearer  | /api/mails/sync  |
  |  Code.gs)          | cd_token +------------------+
  +--------------------+
```

---

## 2. How Localhost and Render Share Data

```text
  User's Gmail (Apps Script on Google Cloud)
        |
        |  (cannot reach localhost; sends to public HTTPS URL)
        v
  Render Server  (https://<your-app>.onrender.com)
        |
        |  saves sorted emails, alerts, etc.
        v
  +-----------------------------+
  |   Supabase Postgres (RLS)   |
  |   (ONE shared database)     |
  +-----------------------------+
        ^                 ^
        |                 |
   Render reads     localhost:3000 reads
   the same data    the exact same data
```

---

## 3. Sign-in Flow (Google OAuth via Supabase)

```text
  User visits / (or any protected page)
        |
        v
  src/proxy.ts checks session cookie
        |
   Not logged in? ---> Redirect to /login
        |
        v
  User clicks "Continue with Google"
        |
        v
  Google OAuth consent (ONLY: openid, email, profile — NO Gmail scope!)
        |
        v
  Supabase Auth verifies Google login
        |
        v
  Redirects to: <active-domain>/auth/callback?code=...
  (must match Site URL / Redirect URLs in Supabase Dashboard!)
        |
        v
  /auth/callback exchanges code for session cookie
        |
        v
  Redirect to / (Home dashboard)
```

---

## 4. Settings, API Keys, Sync Token & Account Deletion

```text
  A) Saving a Gemini / Groq / GitHub key (/settings)
  --------------------------------------------------
  Browser submits key
        |
        v
  Server Action (checks user session)
        |
        v
  src/lib/crypto.ts encrypts with AES-256-GCM + server ENCRYPTION_KEY
        |
        v
  Supabase: public.user_api_keys (stores ciphertext, iv, auth_tag, last4)
        |
        +--> Browser ONLY ever receives: "Saved (••••abcd)"
        +--> Full key is NEVER logged or returned to the browser


  B) Creating a Gmail Sync Token (/settings)
  ------------------------------------------
  User clicks "Generate sync token"
        |
        v
  src/lib/tokens.ts generates random "cd_..." token
        |
        +--> Shown ONCE to user (user pastes it into their own Apps Script)
        +--> ONLY SHA-256 hash + last4 saved in public.user_sync_tokens
        +--> Old active token is revoked immediately


  C) Deleting Account & All Data (/settings)
  ------------------------------------------
  User types "DELETE" and submits
        |
        v
  Server Action verifies session (getUser)
        |
        v
  Admin client (SUPABASE_SERVICE_ROLE_KEY, server-only):
    1. Deletes any user files in Supabase Storage (recursively)
    2. Deletes user from auth.users
        |
        v
  Postgres ON DELETE CASCADE wipes ALL rows owned by that user:
    app_alerts, user_api_keys, user_sync_tokens, user_settings,
    timetable_entries, timetable_overrides,
    syllabus_courses -> syllabus_chapters -> syllabus_subtopics,
    emails, mail_sync_status
        |
        v
  Signs out cookie session -> redirects to /login?deleted=1
```

---

## 5. Timetable & Weather Flow (Stage 2)

```text
  A) Timetable Upload (/timetable)
  --------------------------------
  User selects 1–6 files (PDF / PNG / JPG / WebP / TXT) OR pastes text
        |
        v
  Server Action validates count, size (<=5 MB each, <=20 MB total), MIME type
        |
        v
  Server decrypts ONLY this user's Gemini key (Groq backup for text)
        |
        v
  AI returns strict JSON matching timetableEntryInputSchema
  (gemini-3.5-flash-lite -> fallback models on 404/503)
        |
        +--> Uploaded files are DISCARDED from memory immediately!
        |    (Never saved in Supabase Storage or Postgres!)
        v
  Editable Preview shown to user
        |
   User edits / removes rows & clicks "Confirm and save timetable"
        |
        v
  Supabase: public.timetable_entries (replaces cleanly, no duplicates)
        |
        +--> Normal visits to Home & /timetable read ONLY from Supabase
             (ZERO AI calls!)


  B) Saturday Follows Dropdown (/timetable)
  -----------------------------------------
  User picks Weekday (Mon–Fri) or Off
        |
        v
  Saved in public.user_settings.saturday_follow_day
        |
        +--> Applied on Today view (Saturdays), Full week view, and Home card


  C) City Search, Timezone & Weather (/settings -> /)
  ---------------------------------------------------
  City search (/api/weather/search) --> Open-Meteo Geocoding API
        |
        v
  User clicks a city -> fills label, lat, lon, timezone
        |
        v
  Saved in public.user_settings
        |
        v
  Home (/) runs in parallel via <Suspense>:
    - LiveClock uses user's timezone, displays user's CITY NAME (not timezone)
    - WeatherCard calls Open-Meteo Forecast (15-min cache, 4s timeout)
    - Shows temperature, condition, and rain warning if chance >= 50% or raining
```

---

## 6. Syllabus Tracker Flow (Stage 3)

```text
  Supabase: public.timetable_entries
        |
        |  Filter: is_lab = false
        |  AND title does NOT end with Lab / Labs / Practical / Practicals
        |  Deduplicate by course_code (or subject name)
        v
  /syllabus shows ONE box per unique THEORY course
        |
        v
  Inside that course box, user clicks "Upload syllabus" / "Re-upload"
    - Option 1: Upload 1–6 PDF/image/TXT/MD files -> User's Gemini/Groq key
    - Option 2: Paste Markdown checklist ("## Unit 1", "- [ ] Topic")
                -> Parsed LOCALLY (ZERO AI calls!)
        |
        +--> Uploaded files are DISCARDED immediately after extraction!
        v
  Preview compares against existing syllabus for THAT course:
    - Shows how many completed ticks WILL BE KEPT
    - Lists every subtopic that WOULD BE REMOVED
    - Editable chapters & subtopics
        |
   User clicks "Confirm and save syllabus"
        |
        v
  Supabase: syllabus_courses -> syllabus_chapters -> syllabus_subtopics
    (re-upload updates the course without duplicating & restores matching ticks!)
        |
        v
  User ticks subtopics -> updates Supabase directly (NO AI calls)
    -> When all subtopics in a chapter are ticked,
       the chapter itself automatically turns checked!
```

---

## 7. Gmail Sync & AI Email Sorting Flow (Stage 4 v2)

```text
  User's Gmail (every 1 hour / 30 min via Apps Script trigger)
        |
        |  Search: newer_than:20d -label:DashboardSynced (read OR unread!)
        |  Small batches of 10 to avoid timeouts & AI rate limits
        |  Pre-skip OTP / password-reset emails inside Gmail itself
        v
  POST https://<render-url>/api/mails/sync
    Header: Authorization: Bearer cd_...
        |
        v
  1. Hash incoming token (SHA-256) & match active row in user_sync_tokens
     (constant-time compare; rejects invalid/revoked tokens with 401)
        |
        v
  2. Load user's course codes (timetable_entries), personal filter rules
     (user_settings.mail_filter_prompt), and user's timezone
        |
        v
  3. Process up to 8 emails per call (20s time budget; rate-limited or
     deferred items stay UNACKNOWLEDGED so Apps Script retries them later!):
       |
       +-- Is OTP / verification / password email?
       |     YES --> SKIP completely (no AI, not stored!) -> acknowledged_ids
       |
       +-- Scrub phone numbers & roll/enrollment numbers (privacy.ts)
       |
       +-- Call user's Gemini key (Groq backup) using fixed tab config
             (src/features/mails/config.ts) & user's personal filter rules.
             Sorted by CONTENT even when forwarded by a group.
             |
             +-- ignore === true (matched user's "hide" rule)
             |     --> Save to public.emails with is_hidden=true,
             |         hidden_reason='user_rule' (visible in Hidden view)
             |
             +-- ignore === false
             |     --> Save ONCE to public.emails with categories[] (can belong
             |         to multiple tabs, e.g. ['Club Events', 'Hackathons'])
             |         + hackathon_track ('Software' default / 'Hardware')
             |     --> CLEAR body_sanitized = NULL (keeps DB light & fast!)
             |
             +-- AI missing key / non-rate-limit error
                   --> Save as status='waiting' (keeps sanitized body for retry)
                   --> Create per-user warning in public.app_alerts
        |
        v
  4. Automatic cleanup (during sync or via "Clean up expired", using user's timezone; NEVER touches Gmail):
       - Hide if deadline_date passed OR event_date passed (no upcoming deadline) OR (>20 days old with no upcoming event/deadline)
       - NEVER auto-hide a mail with prevent_auto_hide=true (restored by user)
       - Permanently delete hidden mails (rule or cleanup) after 7 days in Hidden
        |
        v
  5. Update public.mail_sync_status & return acknowledged_ids
     Apps Script labels ONLY acknowledged_ids as "DashboardSynced"
        |
        v
  /mails UI (config.ts — 11 fixed tabs + Needs review + Hidden + Select mode):
    All | Subjects (per course) | Academic | Club Recruitment | Club Events |
    Hackathons (Software default / Hardware) | Placements & Internships |
    OD | Workshops & Talks | Admin & Fees | Other
    - "Read" checkbox per mail (dimmed across every tab, toggleable)
    - "Select" -> "Belongs in <tab>" or "Hide mails like these" -> AI drafts
      plain-English rule -> edit & confirm -> saved to Filter rules
    - "Re-sort existing mails" (uses subject/sender/summary; skips manual edits)
    - Live cross-device sync via Supabase Realtime (filtered by RLS)
      + automatic refetch via GET /api/mails when tab becomes visible
```

---

## 8. Quick Reference Table (Where Everything Lives)

| Feature | Reads From | Writes To | Uses AI? |
| --- | --- | --- | --- |
| Login & sessions | Google OAuth + Supabase Auth | Session cookies | No |
| Alerts (`/`) | `app_alerts` | `app_alerts` (`is_resolved`) | No |
| Settings (`/settings`) | `user_api_keys` (last4 only), `user_sync_tokens` (last4 only), `user_settings` | Encrypted keys, token hash, city/timezone/rules | No |
| Weather (`/`) | `user_settings` + Open-Meteo Forecast | Next.js 15-min cache only | No |
| Timetable (`/timetable`) | `timetable_entries`, `user_settings` | `timetable_entries`, `user_settings.saturday_follow_day` | Only once on upload preview |
| Syllabus (`/syllabus`) | `timetable_entries` (theory only), `syllabus_*` | `syllabus_courses`, `syllabus_chapters`, `syllabus_subtopics` | Only on PDF/image/text upload (not Markdown paste) |
| Mail sync (`/api/mails/sync`) | Apps Script batch + `user_sync_tokens` hash + `user_settings.mail_filter_prompt` | `emails`, `mail_sync_status`, `app_alerts` | Yes (Gemini + Groq backup) |
| Mails page (`/mails`) | `emails`, `mail_sync_status`, `user_settings` | Move category, delete, retry waiting, save filter rules | Only on "Retry waiting" |

---

## 9. Planned Next Stages (Not Built Yet)

```text
  Stage 5:
    public.emails (deadline_date) ----+
                                      +--> /todo (tasks + mail deadlines) --> Home "Upcoming deadlines"
    User's own tasks (public.todos) --+

    public.exams  +  public.syllabus_* progress --> /exams (countdown + syllabus %)

  Stage 6:
    User's encrypted GitHub token --> GitHub API (read-only) --> /github
    Per-user hashed /api/v1 keys  --> JSON / CSV export       --> User's other projects
```

---

## 10. Database Tables & Migration Order

Run these in `supabase/migrations/` in numeric order:

1. `0001_stage1_alerts.sql` — `app_alerts`
2. `0002_stage1_multiuser_settings.sql` — `user_api_keys`, `user_sync_tokens`, `user_settings`
3. `0003_stage2_timetable.sql` — `user_settings.timezone`, `timetable_entries`, `timetable_overrides`
4. `0004_grant_table_privileges.sql` — explicit least-privilege `GRANT`s (`authenticated`, `service_role`; `anon` revoked)
5. `0005_saturday_follow_day.sql` — `user_settings.saturday_follow_day`
6. `0006_stage3_syllabus.sql` — `syllabus_courses`, `syllabus_chapters`, `syllabus_subtopics`
7. `0007_stage4_mails.sql` — `emails`, `mail_sync_status`
8. `0008_mail_rules_and_tabs.sql` — *(superseded by 0009; optional)*
9. `0009_mail_tabs_v2.sql` — multi-tab `categories[]`, `hackathon_track`, `is_read`, `is_hidden`, `prevent_auto_hide`, `tabs_manually_set`, `mail_filter_prompt`, and Supabase Realtime on `public.emails` *(safe even if 0008 was not run)*
10. `0010_stage5_todo_exams.sql` — `todos` and `exams` tables (linked to `syllabus_courses`)
11. `0011_stage6_api_keys.sql` — `user_project_api_keys` (hashed `cdk_...` keys for `/api/v1`)
