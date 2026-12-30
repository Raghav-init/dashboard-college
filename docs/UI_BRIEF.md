# UI Brief — Current Frontend Snapshot

Snapshot of the current **College Dashboard** frontend as built on disk.
No app code was modified to produce this document. No keys, tokens, project IDs, or personal data are included.

---

## 1. Sitemap & Navigation

### Routes

| Route | Auth Required | Purpose |
| --- | --- | --- |
| `/login` | Public (redirects to `/` if signed in) | Google OAuth sign-in / sign-up |
| `/privacy` | Public | Data storage, AI providers, database management, link to account deletion |
| `/` | Protected | Home ("Your desk") overview: live clock, current/next class, weather, next deadlines, links to sections |
| `/timetable` | Protected | Today / Full week schedule, Saturday override (Saturdays only), collapsible upload with preview |
| `/syllabus` | Protected | Overall progress bar + one card per theory course pulled from timetable, chapters/subtopics checklist, collapsible upload/Markdown paste |
| `/mails` | Protected | Sync status, collapsible Filter rules, fixed category tabs, Needs review, Hidden view, Select mode rule drafter, Realtime sync |
| `/deadlines` | Protected | All upcoming dated items segregated into To-do tasks, Exams, and Mail deadlines by tab |
| `/todo` | Protected | Collapsible Add task form, Upcoming / All / Completed task filters, deadlines extracted from emails |
| `/exams` | Protected | Guided collapsible exam adder (theory course, date, syllabus chapters), collapsible datesheet upload, countdown cards with scoped syllabus progress |
| `/github` | Protected | Read-only repositories, recent commits, open issues, open PRs via user's own GitHub token |
| `/settings` | Protected | Personal AI/GitHub keys (BYOK), Gmail sync token, project API keys (`/api/v1`), weather location & timezone, account deletion |

Non-UI routes (not in navigation): `/auth/callback`, `/api/health`, `/api/mails`, `/api/mails/sync`, `/api/weather/search`, `/api/v1/[resource]`, `/manifest.webmanifest`, `/icon.svg`.

### How Navigation Works

- **Shared shell** (`src/features/home/components/dashboard-shell.tsx`, wraps all protected routes via `src/app/(dashboard)/layout.tsx`):
  - **Sticky top header (`h-14`):** menu button (phone only), brand link (`/`), user email (`lg:` and up), Alerts bell popover (hover on desktop, tap on mobile), Light/Dark toggle, Sign out button.
  - **Laptop (`md:` / `>= 768px`):**
    - Persistent left sidebar (`w-56`, sticky below header, height `calc(100dvh - 3.5rem)`).
    - Top: **Quick jump…** button (`Ctrl K` / `Cmd K` modal across all 10 routes).
    - Main nav (8 links): Home, Timetable, Syllabus, Mails, Deadlines, To-do, Exams, GitHub.
    - Bottom group: Dark/Light mode row, Settings, Privacy, "MIT Open Source" label.
  - **Phone (`< 768px`):**
    - Top header displays Hamburger menu, `"Dashboard"` text (brand icon hidden below `sm`), Alerts bell, Theme toggle, icon-only Sign out.
    - Fixed bottom tab bar (`h-16` + safe-area inset) with 5 thumb-zone items: **Home** (`/`), **Class** (`/timetable`), **Mails** (`/mails`), **Due** (`/deadlines`), **More** (opens slide-over drawer).
    - Slide-over left drawer (`w-68`, `max-w-[82vw]`, dimmed backdrop) shows the exact same sidebar nav (Quick jump, all 8 main links, Dark/Light mode, Settings, Privacy).
    - Skip-to-main-content link rendered as `sr-only` until focused.
- **In-page navigation:** Every protected sub-page includes a "Back to home" link (`/`). Home links to `/settings`, `/timetable`, `/deadlines`, and all 6 Workspace routes (`/timetable`, `/syllabus`, `/mails`, `/todo`, `/exams`, `/github`).
- **Public pages (`/login`, `/privacy`):** No sidebar or bottom nav. `/login` has a floating top-right Theme toggle and link to `/privacy`. `/privacy` has a minimal top header (`College Dashboard`, Theme toggle, Back to `/`) and link to `/settings`.

---

## 2. Rough Text Wireframes (No Styling)

### `/login` (public)
1. **Top-right utility:** Theme toggle.
2. **Brand header:** App icon, "College Dashboard", short tagline.
3. **Sign-in card:** Purpose note (basic profile & email only, no Gmail permission), optional account-deleted or missing-env alert, **Continue with Google** (main action), link to `/privacy`.

### `/privacy` (public)
1. **Minimal header:** Brand link, Theme toggle, Back link (`/`).
2. **Page title:** "Privacy policy" + subtitle.
3. **What data is stored:** Bullet list covering Google profile/email, settings, encrypted keys (`last4` only), hashed sync tokens, and stage data including `?authuser=` mail links.
4. **AI providers and third-party services:** Gemini/Groq usage with user's own keys; OTP skipping & phone/roll scrubbing.
5. **Who manages the database:** Hosted site owner note + MIT self-hosting note.
6. **Deleting your account and data:** Link to `/settings` (main action).

### `/` — Home ("Your desk")
1. **Intro row:** "Your desk", short prompt linking to `/settings`, live clock + date + saved city (compact bar on phone, right-aligned on laptop).
2. **Right now (unified 3-part band):**
   - *Current & next class* (links to `/timetable`): shows active class + live minutes-left progress bar + next class, or upcoming class, holiday, done-for-today, or upload prompt.
   - *Weather:* temperature, condition, city, rain warning or "Clear for now"; auto-retries from browser on server error; link to `/settings` if unconfigured.
   - *Upcoming deadlines* (links to `/deadlines`): top 3 dated items across To-do, Exams, and Mails (main glance action: **View all** → `/deadlines`).
3. **Workspace (2-column link index):** 6 links — Timetable, Syllabus, Mails, To-do, Exams, GitHub (title + short description + arrow).

### `/timetable`
1. **Back link** → `/`, page title + subtitle.
2. **Schedule card:**
   - Header: active day name & timezone + **Today / Full week** view toggle (main view switch).
   - **Saturday follows dropdown** (shown only when today is Saturday in user's timezone).
   - List of classes (time range, Now / Up next / Lab badges, subject, code, room, teacher, live progress bar on active class, delete button).
3. **Upload timetable card (collapsed by default):** **Upload** button toggles file picker (up to 6 PDF/image/TXT files), pasted text box, **Extract preview** (main action), and editable preview table with **Confirm and save timetable**.

### `/syllabus`
1. **Back link** → `/`, page title + subtitle.
2. **Overall progress card:** Total % and completed/total count + progress bar.
3. **Theory courses section:** One card per unique non-lab course pulled from timetable. Each card has:
   - Header: course title, code, Completed badge (at 100%), **Upload syllabus / Re-upload** toggle, **Markdown** copy button, delete button, course progress bar.
   - Collapsible upload panel: file picker (PDF/image/TXT/MD), pasted text/Markdown checklist (parsed locally without AI), preview showing kept ticks & items to be removed, confirm save.
   - Accordion chapters (`<details>`): chapter checkbox + completion fraction + subtopic checkboxes (main action: tick subtopics to auto-complete chapters).
4. **Other saved syllabi section** (only if saved courses no longer match the timetable).

### `/mails`
1. **Back link** → `/`, page title + subtitle.
2. **Gmail sync status card:** Last sync date/count + Live sync / Sync token / AI key badges + setup alert if token or keys are missing.
3. **Filter rules card (collapsed `<details>`):** Multi-account `?authuser=` / `/u/N/` tip, instructions textarea, **Save instructions**, **Re-sort existing mails**.
4. **Conditional banners:** Unmigrated old tabs notice (**Re-sort old mails**), waiting emails banner (**Retry waiting**), feedback/error alerts.
5. **Toolbar:** Horizontal-scrollable fixed tabs (`All`, `Subjects`, `Academic`, `Club Recruitment`, `Club Events`, `Hackathons`, `Placements & Internships`, `OD`, `Workshops & Talks`, `Admin & Fees`, `Other`) + **Needs review** + **Hidden** + **Clean up expired** + **Select** toggle.
6. **Sub-tabs** (conditional): course code filter under `Subjects`; `Software` (default) / `Hardware` under `Hackathons`.
7. **Bulk rule bar** (Select mode when ≥1 checked): target tab/track dropdown, **Belongs in `<tab>`**, **Hide mails like these**, editable AI-drafted rule box.
8. **Mail list:** Cards with optional selection checkbox, subject, category/track/review/waiting/course badges, sender, 1-line summary, **Restore** (Hidden only), **Gmail** external link, delete button, **Read** checkbox, received/event/deadline dates, and Hidden days-left countdown.

### `/deadlines`
1. **Header:** **Back to home** link (inside workspace component), "Deadlines" title, subtitle, total count badge.
2. **Optional migration warning alerts** (if `0010` or `0007`/`0009` missing).
3. **Source filter tabs:** `All sources`, `To-do`, `Exams`, `Mails` with counts (swipeable row on phone).
4. **To-do tasks card:** Icon header, count, **Open To-do** link, rows with title, notes, priority badge, due badge, date.
5. **Exams card:** Icon header, count, **Open Exams** link, rows with title, course/time/room, inline syllabus progress bar, countdown badge, date.
6. **Mail deadlines by tab card:** Icon header, count, **Open Mails** link, 2-column grid of inner tab boxes (each listing subject, due badge, 2-line summary, due date, course badge, **Open in Gmail** link).

### `/todo`
1. **Back link** → `/`, page title + subtitle.
2. **Add a task card (collapsed by default):** **New task** button opens form (task title, due date, priority, notes, **Add task**).
3. **Your tasks section:** Header + **Upcoming / All / Completed** segmented toggle + task cards (checkbox, title, priority badge, due badge, notes, delete button).
4. **Deadlines from your emails section:** Count + mail cards (subject, due badge, course code, summary, **Gmail** link).

### `/exams`
1. **Back link** → `/`, page title + subtitle.
2. **Optional migration notice** (if `0012_exam_scope.sql` missing).
3. **Guided prompt card (collapsed by default):** "Do you have any upcoming exams?" + **Yes, add exam** button. Expanded form asks only:
   1. Which theory course? (syllabus theory courses dropdown)
   2. When is the exam? (date picker)
   3. Till where is the syllabus coming? (chapter checkboxes + **Up to here** quick buttons)
   - Main action: **Save exam**.
4. **Upload exam datesheet card (collapsed by default):** **Upload** button toggles file picker (up to 6 files), AI instructions input, pasted text, **Extract exam preview**, editable preview table, **Confirm and save exams**.
5. **Exam countdown list:** Cards showing bold countdown tile (`12d`, `Today`, `Done`), exam title, countdown badge, date/time/room, delete button, and linked syllabus progress box (lists selected chapters when scoped).

### `/github`
1. **Back link** → `/`, page title + subtitle.
2. **Repositories card:** Username, count badge, 2-column list of repo links (private lock icon, 2-line description, language, stars, updated date).
3. **Recent commits card:** List of commit links, repo name, short SHA, date.
4. **2-column row:** *Open issues* card and *Open pull requests* card (links + repo names).

### `/settings`
1. **Back link** → `/`, page title + subtitle.
2. **Personal API keys card:** **Copy Settings link** button + 3 rows (`Gemini`, `Groq`, `GitHub`) with provider dashboard links, saved `••••last4` badge, password input, **Copy** (only while input non-empty), **Save / Replace key**, **Delete**.
3. **Gmail sync token card:** Account-selection notice (must use target Gmail; `?authuser=` note), active `••••last4` badge, one-time token reveal box with copy button, **Generate / Regenerate token**, **Revoke token**.
4. **API keys for your other projects card:** Label input, **Create API key**, one-time `cdk_…` reveal box, active keys list with **Revoke**.
5. **Weather location & timezone card:** City search input + **Search** button + clickable results list, manual location name, timezone input + **Use device timezone**, latitude & longitude inputs, **Save location & timezone**, **Clear location**.
6. **Delete my account and data card:** Warning note, link to `/privacy`, confirmation input (`DELETE`), **Delete my account and data** (danger action).

---

## 3. Current Visual Tokens

### Colours (`src/app/globals.css`)

| CSS Variable | Light Mode | Dark Mode | Role |
| --- | --- | --- | --- |
| `--theme-canvas` | `#f5f7fa` | `#0c1118` | Page background |
| `--theme-surface` | `#ffffff` | `#121923` | Cards, header, sidebar, bottom nav, popovers |
| `--theme-surface-muted` | `#edf1f6` | `#182230` | Inset areas, hover fills, progress tracks |
| `--theme-ink` | `#141d26` | `#e9eef5` | Primary text |
| `--theme-ink-muted` | `#556272` | `#98a6b8` | Secondary text |
| `--theme-line` | `#d8dfe8` | `#263345` | Default borders & dividers |
| `--theme-line-strong` | `#c0cbd8` | `#394960` | Inputs, outline buttons, floating popovers |
| `--theme-accent` | `#22508a` | `#74abf8` | Links, active nav text/icons |
| `--theme-accent-hover` | `#1a3f6e` | `#96c0fa` | Link hover |
| `--theme-accent-solid` | `#22508a` | `#255db0` | Solid primary buttons & active tabs (white text) |
| `--theme-accent-solid-hover` | `#1a3f6e` | `#1f4f96` | Solid button hover |
| `--theme-accent-soft` | `#e8eff8` | `#192c46` | Soft icon tiles, active nav backgrounds, info alerts |
| `--theme-ok` / `soft` | `#15803d` / `#ecfdf3` | `#4ade80` / `#12291c` | Success, completed, all clear |
| `--theme-warning` / `soft` | `#b45309` / `#fff7e6` | `#fbbf24` / `#2e2410` | Warnings, labs, Needs review, due soon |
| `--theme-danger` / `soft` | `#b91c1c` / `#fef2f2` | `#f87171` / `#311719` | Errors, overdue, destructive actions |

- **Additional non-token colours:**
  - `src/features/timetable/colors.ts`: 8 deterministic course left-stripe Tailwind hues (`blue`, `emerald`, `amber`, `violet`, `rose`, `cyan`, `indigo`, `teal` at `600` light / `400` dark).
  - `src/features/alerts/components/alerts-bell.tsx`: dark-mode counter text uses literal `dark:text-[#131b26]`.
  - `src/app/layout.tsx` & `src/app/manifest.ts`: `theme-color` `#22508a` (light) / `#121923` (dark); manifest background `#f5f7fa`.
  - `mails-workspace.tsx` & `deadlines-workspace.tsx`: active pill count badge uses `bg-white/20 text-white`.
- **Dark mode mechanism:** `.dark` class on `<html>` with `color-scheme: dark`, `@custom-variant dark (&:where(.dark, .dark *));`, pre-paint inline script reading `localStorage` (`cd-theme`) with `prefers-color-scheme` fallback.

### Fonts & Type Scale

- Single typeface: **Plus Jakarta Sans** via `next/font/google` (`--font-plus-jakarta-sans`, `display: "swap"`), fallback `system-ui, -apple-system, sans-serif`.
- Page headings (`<h1>`): `text-2xl sm:text-3xl font-semibold tracking-tight` (Home also uses `tracking-[-0.025em]`).
- Card titles: `text-base font-semibold tracking-tight` (`CourseSyllabusCard` overrides to `text-lg`).
- Section labels (`<h2>`): `text-sm font-semibold`.
- Body: `text-sm`; secondary/dense metadata & mobile cards: `text-xs` / `text-[11px]` / `text-[10px]`.
- Numeric alignment: `tabular-nums` used widely on clocks, counts, dates, percentages, and countdowns.

### Spacing, Widths & Corners

- Main container: `max-w-5xl`, horizontal padding `px-4 sm:px-6`, vertical `py-5 sm:py-8`, extra bottom clearance on phone for bottom bar (`pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-10`).
- `/privacy` container: `max-w-3xl`. `/login` container: `max-w-sm`.
- Section vertical gaps: `space-y-6` (most pages), `space-y-7 sm:space-y-8` (Home), `space-y-5` (Mails & Settings inner stack).
- Card padding: `p-5` header/content default (`Card`), frequently overridden to `p-4`, `p-4 sm:p-5`, or `p-3.5`.
- Border radius scale:
  - `rounded-2xl`: Home "Right now" & "Workspace" containers, Quick Jump modal.
  - `rounded-xl`: `Card`, `Alert`, exam countdown tiles, alerts popover, mobile clock bar, toast items.
  - `rounded-lg`: `Button` (default/lg), `Input`, nav links, filter/tab buttons, icon containers (`h-8 w-8` / `h-9 w-9`).
  - `rounded-md`: `Button` (`sm`), `Badge`, inline chips, `Back to home` focus ring.
  - `rounded-full`: progress bars, notification count dot, pill counters.

### Icons

- Single library: **`lucide-react`**. Used throughout at `h-3 w-3`, `h-3.5 w-3.5`, `h-4 w-4`, and `h-5 w-5` (bottom bar). Brand mark uses `LayoutGrid`. Decorative icons carry `aria-hidden="true"`.

---

## 4. Shared Components & Inconsistencies

### Shared Components

- `src/components/ui/`: `Alert` (`info`, `ok`, `warning`, `error`), `Badge` (`neutral`, `accent`, `ok`, `warning`, `danger`), `Button` (`default`, `outline`, `ghost`, `danger`; sizes `default` `h-10`, `sm` `h-8`, `lg` `h-11`), `Card` (`CardHeader`, `CardTitle`, `CardDescription`, `CardContent`), `Input`, `Label`.
- `src/components/`: `QuickJump`, `ThemeToggle` (`icon` | `sidebar`), `ToastProvider` / `useToast`.
- `src/features/home/components/`: `DashboardShell`, `LiveClock`, `LiveClassProgress`, `section-placeholder.tsx` (**unused legacy file**).
- `src/features/alerts/components/`: `AlertsBell`, `AlertsBellLoader`.
- `src/features/auth/components/`: `GoogleSignInButton`, `SignOutButton`.

### Where Pages Look or Behave Inconsistently

1. **`Back to home` placement:** On Timetable, Syllabus, Mails, To-do, Exams, GitHub, and Settings, `Back to home` lives in `page.tsx` (so it stays visible even on DB errors). On **Deadlines**, it lives inside `DeadlinesWorkspace`, so an error state hides the Back link.
2. **Container radii:** Home uses `rounded-2xl` bordered sections; all other pages use `Card` (`rounded-xl`).
3. **Loading skeleton mismatch:** `src/app/(dashboard)/loading.tsx` still mirrors the **old** Home layout (alerts bar + 3 cards + 6 cards) instead of the current unified hero strip + 2-column hairline Workspace list, and doesn't match sub-page shapes.
4. **Filter / segmented control styles (3 different patterns):**
   - Timetable & To-do: inset segmented track (`bg-canvas p-1`, white active pill `shadow-xs`).
   - Deadlines: bordered tab buttons (`bg-accent-solid text-white`, swipeable on phone).
   - Mails: smaller bordered tabs (`px-2.5 py-1.5 text-xs`, swipeable on phone) plus `bg-warning` / `bg-ink` specials for `Needs review` / `Hidden` and separate `bg-accent-soft` sub-tab boxes.
5. **Time formatting:** `/exams` formats exam times with `formatTimeShort` (12-hour AM/PM); `/deadlines` prints raw `exam.exam_time` (24-hour `HH:MM`).
6. **External Gmail button labels/styles:** `/mails` and `/todo` show a bordered button labeled `Gmail`; `/deadlines` shows an inline text link labeled `Open in Gmail`.
7. **Feedback style:** Copy actions in `ApiKeysSection` fire floating **Toasts** (`useToast()`); all other saves, deletes, copies (Markdown, sync token, project API keys), and rule updates use **inline `<Alert>` or `<p>` text** only.
8. **Destructive confirmations:** Timetable, Syllabus, To-do, Exams, Mails, and Settings keys/tokens use browser `window.confirm(...)`; account deletion uses a typed `DELETE` form; deleting extracted preview rows is immediate.
9. **Progress bar thickness & fill:** Home class progress is `h-1.5`; Syllabus course bars and Exams/Deadlines bars are `h-2` (overall Syllabus bar is `h-2.5`); `CourseSyllabusCard` uses `bg-accent` (turns pale blue in dark mode instead of `bg-accent-solid`) and never turns green (`bg-ok`) at 100%, unlike overall Syllabus & Exams.
10. **Settings error fallback:** When `loadSettingsData()` returns `status: "error"`, API/sync/weather cards are hidden, yet `DeleteAccountSection` still renders underneath.
11. **Heading level coupling:** `CardTitle` always renders `<h2>`, even when nested inside a `<section>` that already has an `<h2>` or where `<h3>` would be semantically right.
12. **Native `<select>` styling:** Defined inline in each component (no shared `<Select>` UI primitive in `src/components/ui/`), with slight padding/height/focus-ring differences (`h-9` vs `h-10`, missing explicit focus ring on Exams/To-do/Mails selects).
13. **Accent badge contrast:** In `mails-workspace.tsx`, the active `Needs review` button uses `bg-warning text-white` and `Hidden` uses `bg-ink text-white` (in dark mode, `bg-ink` is near-white `#e9eef5` with **white text** — unreadable!).

---

## 5. Empty, Loading & Error States by Page

| Page | Empty State | Loading State | Error State |
| --- | --- | --- | --- |
| `/login` | Default sign-in card (no empty state) | Google button shows busy state via `GoogleSignInButton` | Warning alert if Supabase env missing; inline error for OAuth callback failure (`?error=oauth` / `config`); ok alert on `?deleted=1` |
| `/privacy` | Static content | Static prerendered (`○`) | None |
| `/` (Home) | "No timetable yet", "All caught up" (deadlines), "No location saved" (weather) | Route `loading.tsx` + `<Suspense>` `SlotSkeleton` for Weather & Deadlines | Weather: inline message + auto browser retry + **Retry** button. Timetable: "Migration needed" text. Deadlines: "Unavailable" if no Supabase. |
| `/timetable` | Dashed box: "No classes scheduled for today…" / "Your timetable is empty…" | Route `loading.tsx`; buttons show `Extracting preview…` / `Saving…` | Top error `<Alert>` for missing migration / `42501`; inline `satError` / `deleteError` / upload errors |
| `/syllabus` | Centered card: "No theory courses found…" linking to `/timetable`; per-course: "No syllabus uploaded yet" | Route `loading.tsx`; buttons show disabled busy states | Top error `<Alert>` for missing `0006` / `42501`; warning banner if `0003` missing; inline `actionError` / upload error |
| `/mails` | Card: "No synced emails yet." / "No emails in `<tab>` yet." / "No hidden emails right now." / "No emails need review right now." | Route `loading.tsx`; buttons show `Cleaning…` / `Sorting…` / `Re-sorting…` / `Drafting…` | Top error `<Alert>` for missing `0007`/`0009` / `42501`; warning banner if `0009` missing; inline `rulesError`, `error`, waiting queue banner |
| `/deadlines` | Per-card muted text: "No dated To-do tasks remaining." / "No upcoming exams added yet." / "No upcoming mail deadlines right now." | Route `loading.tsx` | Top error `<Alert>` (no Back link shown); per-migration warning banners for `0010` and `0007`/`0009` |
| `/todo` | Card: "No open tasks right now." / "No completed tasks yet." / "No active email deadlines right now." | Route `loading.tsx`; submit shows `Adding…` | Top error `<Alert>` for missing `0010`; inline form error & `actionError` |
| `/exams` | Card: "No upcoming exams saved yet…" + info alert if no theory courses have syllabi | Route `loading.tsx`; submit shows `Saving…` / `Extracting preview…` | Top error `<Alert>` for missing `0010`; warning banner if `0012` missing; inline form/upload/action errors |
| `/github` | Per-section text: "No repositories found." / "No recent commits found." / "No open issues." / "No open PRs." | Route `loading.tsx` | Warning alert if GitHub token missing; error `<Alert>` with `/settings` link on API failure |
| `/settings` | Badges show `Not added` / `No active token`; no empty message for empty project API keys list | Route `loading.tsx`; per-button `Saving…` / `Deleting…` / `Working…` / `Searching…` / `Creating…` / `Deleting account…` | Top error `<Alert>` for missing `0002` / `42501`; warning alerts when `ENCRYPTION_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, or `0011` missing; inline per-section errors |
| Global Alerts Bell | Ok alert: "All clear. No active warnings or errors right now." | `<Suspense>` muted bell icon fallback | Error badge (`1`) + error alert inside popover |

*(No custom `error.tsx` or `not-found.tsx` files exist under `src/app/` — unexpected runtime errors fall back to Next.js defaults.)*

---

## 6. Likely Layout & Accessibility Problems (`390px` & `1440px`)

### Critical / High Priority

1. **Dark mode unreadable button in Mails (`mails-workspace.tsx`):** Active `Hidden` toggle uses `bg-ink text-white`. In dark mode, `--theme-ink` is `#e9eef5` (near-white), making white text almost invisible on both `390px` and `1440px`.
2. **Dark mode warning badge text (`mails-workspace.tsx`):** Active `Needs review` uses `bg-warning text-white`; in dark mode `--theme-warning` is `#fbbf24` (bright yellow), creating low contrast.
3. **Sub-44px touch targets on phone (`390px`):** Many interactive controls are smaller than the recommended `44×44px` minimum: `Button size="sm"` (`h-8`), icon trash buttons, `Read` checkboxes (`h-3.5 w-3.5`), Syllabus subtopic checkboxes, Mails category tabs (`py-1.5`), Deadlines/To-do/Timetable filter buttons, Toast dismiss (`h-6 w-6`), Alerts bell close (`h-7 w-7`).
4. **In-app dialog focus trap missing:** `QuickJump` (`src/components/quick-jump.tsx`) and the mobile slide-over drawer (`dashboard-shell.tsx`) render `role="dialog" aria-modal="true"` without trapping `Tab` focus inside or restoring focus to the trigger button on close.
5. **Unlabeled `<textarea>` in Mails rule drafter (`mails-workspace.tsx`):** The rule-editing textarea inside Select mode has no `<label htmlFor>` or `aria-label`.
6. **Raw native `window.confirm`:** Used for destructive deletes/revokes on Timetable, Syllabus, Mails, To-do, Exams, and Settings — poor mobile UX and inconsistent with the rest of the app's inline/card style.

### Layout Risks at `390px` (Phone)

1. **Missing `min-w-0` on grid children outside Home:**
   - `github/page.tsx`: `grid gap-3 sm:grid-cols-2` (`repos`) and `grid gap-4 sm:grid-cols-2` (issues/PRs) lack `min-w-0` on children and `grid-cols-1`. Long repo names, URLs, or issue titles can stretch or clip horizontally.
   - `deadlines-workspace.tsx`: `grid-cols-1` was added on Mail groups, good — but inner `To-do` and `Exams` list items still put long unbreakable strings next to badges inside flex rows without checking every wrapper.
2. **Header density near `320px–390px`:** Top bar fits at `360px–390px` (`Menu`, `"Dashboard"`, `Bell`, `Theme`, `SignOut`), though touch spacing between the 3 right icons is tight (`gap-1.5` = `6px`).
3. **Long horizontal tab scroll discoverability:** Mails (`13` tabs) and Deadlines (`4` tabs) use `overflow-x-auto` on phone with no visible scroll hint/fade gradient, so off-screen tabs can be missed.
4. **Mails action buttons inside `role="tablist"`:** `Needs review` and `Hidden` live inside the `tablist` container without `role="tab"`/`aria-selected`, and `role="tabpanel"` is missing on both Mails and Deadlines.
5. **Course upload forms on phone:** Timetable and Exams editable preview rows stack 7–8 compact inputs per row (`h-9 text-xs`), which can feel cramped and trigger iOS/Android auto-zoom if font size is `< 16px` (`text-xs` = `12px`, `text-sm` = `14px` — **note:** iOS Safari zooms on inputs under `16px`; Android Chrome usually does not, but it is still small to tap).
6. **Alerts popover width & positioning:** Fixed `inset-x-3 top-[calc(4rem+env(safe-area-inset-top))]` on phone is safe, though keyboard focus inside the popover may jump awkwardly if the bell stays unpinned on hover devices.
7. **Horizontal flex rows with badges + titles:** On `390px`, `CardHeader` rows containing `CardTitle` + 2–3 badges/buttons wrap variably across Timetable, Syllabus, Mails, and Settings (`Copy Settings link`, `Sync token`, `API key rows`).

### Layout & Accessibility Risks at `1440px` (Laptop)

1. **Unused wide-screen space / single-column feel:** Main content is capped at `max-w-5xl` (`1024px`) beside a `224px` sidebar (`1248px` total), leaving wide margins on `1440px` monitors while Mails, Exams, Timetable, To-do, and Settings still stack vertically as single-column cards.
2. **Double navigation landmark confusion / heading order:** `CardTitle` renders `<h2>` unconditionally, causing occasional skipped/repeated `<h2>` levels under section headings (e.g., `Deadlines` → Mail tab headings, `Syllabus`, `Settings`).
3. **Missing focus-visible rings on several controls:** Some native `<select>` elements (Exams, To-do, Mails bulk bar), Mails `Needs review`/`Hidden` pills, sub-tab pills, Timetable `Today`/`Full week` toggle, To-do filter toggle, and remove-file `×` buttons omit explicit `focus-visible:outline-*` styles (relying on browser defaults).
4. **Hover-only alerts bell subtlety:** Moving diagonally from the bell into the popover can close it after `180ms` if the pointer briefly leaves the wrapper box.
5. **Missing URL state:** Active tabs/filters on Timetable (`today`/`week`), Mails (category, course code, track, `review`/`hidden`), Deadlines (source filter), and To-do (`upcoming`/`all`/`completed`) are stored only in React `useState`, so refreshing or sharing a link resets them.
6. **Heading / copy minor details:**
   - `deadlines-workspace.tsx` shows raw 24-hour `exam_time`.
   - `mails-workspace.tsx` uses straight quotes (`"Select"`) in some JSX aria-labels / strings and `email(s)` pluralization.
   - No shared `<Select>` or custom confirmation modal component yet.
   - No custom `error.tsx` or `not-found.tsx` boundary.

---

## 7. What Could Not Be Checked

- **Live visual rendering & screenshots:** No headless browser or screenshot tool was run during this audit, so exact pixel wrapping, contrast ratios on rendered subpixel text, font loading, sticky-header overlap during keyboard tabbing, and real Android Chrome/PWA install behavior were inferred from source code (not visually tested at `390px` or `1440px`).
- **Live data states:** Could not inspect real user data extremes (very long course names, 20+ mail tabs/deadlines, 50+ emails/todos performance without virtualization, restricted Google Workspace Gmail behavior, or live Supabase latency).
- **Third-party runtime behavior:** Open-Meteo rate limits, GitHub API pagination/error payloads, Supabase Realtime reconnect behavior on flaky mobile networks, and actual iOS Safari input auto-zoom were not tested live.
- **Screen reader & keyboard walkthrough:** VoiceOver / TalkBack announcements (`aria-live`, `role="dialog"`, `details`/`summary`, progress bars) were reviewed from markup only, not tested interactively with assistive tech.
