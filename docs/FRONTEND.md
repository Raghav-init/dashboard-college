# Frontend Guide — College Dashboard

Single source of truth for the **College Dashboard** frontend UI, design system, theme mechanics, routes, shared helpers, and guardrails.

---

## 1. Design Direction: Obsidian & Crisp Paper

Dual-calibrated **Dark Mode (Obsidian)** and **Light Mode (Crisp Paper)** with an Indigo accent, monochrome primary CTAs, strict 6-tier typography hierarchy, subtle architectural canvas treatment, and quiet micro-interactions.

### Core Guardrails
- **Presentation & UX only:** Do not change backend API routes, DB schemas, RLS policies, auth logic, Gmail Apps Script, or `.env` files during UI updates.
- **No personal data hardcoded:** Course names, teachers, rooms, cities, and timezones always come from user data (`Intl` formats any IANA timezone dynamically).
- **Zero theme flash (FOUC):** The 3-way theme (`light | dark | system`) is stored in `localStorage` under `cd-theme` and applied before first paint by the inline `<head>` script in `src/app/layout.tsx`.
- **Accessibility floor:** Keyboard navigation, visible focus rings, `prefers-reduced-motion: reduce`, safe-area padding for Android/iOS PWAs (`pt-safe`, `pb-safe`, `px-safe`), and touch/focus visibility on hover-reveal actions (`hover-reveal-action`).

---

## 2. Design Tokens (`src/app/globals.css`)

Tailwind CSS v4 (`@import "tailwindcss"`, `@custom-variant dark (&:where(.dark, .dark *));`, and `@theme inline`). Legacy `--theme-*` aliases point to these tokens so classes stay unified.

| Token | Light Mode (Crisp Paper) | Dark Mode (Obsidian) | Usage |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#FAFAFA` | `#09090B` | Main page background |
| `--bg-surface` | `#FFFFFF` | `#111113` | Primary cards, sidebar, panels |
| `--bg-elevated` | `#F4F4F5` | `#18181B` | Nested surfaces, inputs, segmented controls, popovers |
| `--border-subtle` | `#E4E4E7` | `rgba(255, 255, 255, 0.08)` | Default `1px` borders & dividers |
| `--border-hover` | `#D4D4D8` | `rgba(255, 255, 255, 0.16)` | Hovered cards & active inputs |
| `--rim-light` | `none` | `inset 0 1px 0 0 rgba(255, 255, 255, 0.06)` | Top inner edge highlight on dark cards |
| `--card-shadow` | `0 1px 2px rgba(0,0,0,0.04), 0 4px 12px rgba(0,0,0,0.02)` | `none` | Light card elevation |
| `--card-shadow-hover` | `0 4px 16px rgba(0,0,0,0.06)` | `0 8px 24px rgba(0,0,0,0.35)` | Hover elevation |
| `--text-primary` | `#0F172A` | `#F4F4F5` | Headings, hero values, active nav |
| `--text-secondary` | `#475569` | `#A1A1AA` | Body copy, previews, subtitles |
| `--text-muted` | `#64748B` | `#71717A` | Section labels, timestamps, metadata |
| `--accent` / `--accent-link` | `#4F46E5` | `#6366F1` / `#818CF8` | Active indicators, progress bars, unread dots, links |
| `--cta-primary-bg` / `text` | `#09090B` / `#FAFAFA` | `#FAFAFA` / `#09090B` | Monochrome primary buttons |

### Semantic Urgency & Status (`src/lib/urgency.ts`)
- **Overdue / Due today (`<= 0d`) — Rose:** `border-rose-200 bg-rose-50 text-rose-700` | Dark `border-rose-500/25 bg-rose-500/15 text-rose-400`
- **Tomorrow / 2–3 days (`1–3d`) — Amber:** `border-amber-200 bg-amber-50 text-amber-700` | Dark `border-amber-500/25 bg-amber-500/15 text-amber-400`
- **This week (`4–7d`) — Indigo:** `border-indigo-200 bg-indigo-50 text-indigo-700` | Dark `border-indigo-500/25 bg-indigo-500/15 text-indigo-400`
- **2+ weeks (`8+d`) / neutral — Zinc:** `border-zinc-200 bg-zinc-100 text-zinc-600` | Dark `border-zinc-500/25 bg-zinc-500/15 text-zinc-400`
- **Synced / Active — Emerald:** `border-emerald-200 bg-emerald-50 text-emerald-700` | Dark `border-emerald-500/25 bg-emerald-500/15 text-emerald-400`

### Architectural Canvas Background
Fixed non-scrolling background layer (`pointer-events-none`) rendered inside `DashboardShell`, `/login`, and `/privacy`:
- `.canvas-ambient`: subtle top-center Indigo radial glow (stronger in dark mode).
- `.canvas-dots`: 24px dot grid masked to fade smoothly toward bottom and edges.

---

## 3. Typography & Display Formatting

- **Fonts (`next/font/google` in `src/app/layout.tsx`):** `Geist` (`--font-geist-sans`) and `Geist Mono` (`--font-geist-mono`).
- **6-Tier CSS Classes (`src/app/globals.css`):**
  - `.type-t1` — Hero values (live clock, syllabus `%`, exam countdowns, tile KPIs): `clamp(1.75rem–2.25rem)`, `700`, `-0.03em`, `tabular-nums`.
  - `.type-t2` — Page titles: `clamp(1.5rem–1.75rem)`, `600`, `-0.025em`.
  - `.type-t3` — Card / item titles: `15px`, `600`, `-0.01em`.
  - `.type-t4` — Body / summaries: `13px`, `400`, `--text-secondary`.
  - `.type-t5` — Section labels: `11px`, `600`, `+0.08em`, uppercase, `--text-muted`.
  - `.type-t6` — Mono data / badges / course codes / timestamps: `12px`, `500`, `tabular-nums`, `Geist Mono`.

### Display-Only Helpers (`src/lib/display-format.ts`)
Never mutate database values; always preserve raw values in `title` tooltips and confirm prompts:
- `cleanSubjectDisplay(raw)` — strips repeated `Fwd:` / `Fw:` / `Re:` prefixes and trailing `-Reg` / `–Reg`.
- `parseSenderDisplay(raw)` — parses mailing-list `From` headers (e.g., `"'Name' via List <addr>"` → `Name`).
- `formatTimezoneLabel(tz, "short" | "full")` — maps `Asia/Calcutta` → `Asia/Kolkata (IST)` / `IST`, and formats any other IANA timezone dynamically via `Intl.DateTimeFormat`.
- `getTimeOfDayGreeting(now, tz)` — `Good morning` / `Good afternoon` / `Good evening` in user's timezone.
- `formatDayDateLabel(now, tz)` and `formatCompactDate(dateStr)`.

---

## 4. Theme System (`src/lib/theme.ts`)

- Supports `"light" | "dark" | "system"` stored in `localStorage["cd-theme"]`.
- Inline `<head>` script resolves theme before paint and keeps `<meta name="theme-color">` synced (`#FAFAFA` / `#09090B`).
- `useThemeMode()` uses `useSyncExternalStore`, listens to custom events, cross-tab `storage`, and `prefers-color-scheme: dark` media changes when in `"system"` mode.
- `src/app/manifest.ts` and `src/app/icon.svg` use Obsidian (`#09090B`) + Indigo (`#6366F1`).

---

## 5. Shared UI Primitives & Components

| Component | Path | Purpose |
| :--- | :--- | :--- |
| `Button`, `Card`, `Badge`, `Alert`, `Input`, `Label` | `src/components/ui/` | Core monochrome-CTA primitives (`max 1` primary button per screen) |
| `SpotlightCard` | `src/components/spotlight-card.tsx` | Dark-mode mouse-tracking border/surface sheen (`--mouse-x`, `--mouse-y`); crisp solid light surface |
| `SegmentedControl` | `src/components/segmented-control.tsx` | Animated sliding active-pill tab control |
| `ThemeToggle` | `src/components/theme-toggle.tsx` | `segmented` (3-way inside Profile Popover) and `icon` (cycle button on `/login`, `/privacy`) |
| `ProfilePopover` | `src/components/profile-popover.tsx` | Top-right frosted popover consolidating user email, theme switcher, `Settings`, `Privacy`, and `Sign out` |
| `QuickJump` | `src/components/quick-jump.tsx` | Frosted `Ctrl+K` / `Cmd+K` palette searching pages, live deadlines, recent mails, and theme actions |
| `ToastProvider` / `useToast` | `src/components/toast-provider.tsx` | Bottom-right frosted notification stack (above mobile bottom nav on phone) |
| `AlertsBell` | `src/features/alerts/components/alerts-bell.tsx` | Header popover for active per-user alerts |
| `DashboardShell` | `src/features/home/components/dashboard-shell.tsx` | `max-w-7xl` layout, collapsible desktop sidebar (`240px ↔ 64px`, persisted in `localStorage["cd-sidebar-collapsed"]`), live nav counters, mobile slide-over drawer, and fixed 5-tab mobile bottom nav bar (`Home`, `Class`, `Mails`, `Due`, `More`) |

### Shell Live Data (`src/features/shell/queries.ts`)
`loadShellLiveData()` runs in `src/app/(dashboard)/layout.tsx` via read-only Supabase queries (never hits external APIs) to populate:
- Sidebar T6 count pills: unread `Mails`, upcoming `Deadlines`, open `To-do`.
- `Ctrl+K` live search items: open dated tasks, upcoming exams, mail deadlines, and recent emails.

---

## 6. Route Map & Key Interactions

| Route | Auth | Summary |
| :--- | :--- | :--- |
| `/login` | Public | Ambient canvas, centered card, monochrome Google sign-in button, icon theme toggle, link to `/privacy` |
| `/privacy` | Public | Minimal sticky header with `Back` button, data/AI/RLS explanation, link to `/settings?tab=account` |
| `/` | Protected | Dynamic greeting + T1 clock (`LiveClock`), weighted **Right now** Bento grid (hero class card with **next-day first class fallback**, compact T1 weather, upcoming deadlines with cleaned titles + urgency pills), and 6 clickable **Workspace** live metric tiles (`GitHub` uses instant DB key status, zero GitHub API fetch) |
| `/timetable` | Protected | Header sliding `Today | Full week` + `Upload timetable` trigger, quick day pills (`Mon–Sat`), vertical timeline rail with **per-course color stripes** (`src/features/timetable/colors.ts`), taller lab blocks, `Live now` progress bar, Saturday follow-day picker, holiday banner, hover-reveal deletes |
| `/syllabus` | Protected | T1 overall `%` hero card + uploaded-count pill + lab-exclusion `(i)` tooltip, responsive 2-column course grid (`items-start`), secondary outline `Upload syllabus` buttons, Markdown copy, chapter select-all, tick-preserving re-upload |
| `/mails` | Protected | Header sync status pill + frosted slide-over `Filter rules` drawer (`?authuser=` helper + re-sort), instant keyword search, single-row scrollable category tabs with fade mask, `Needs review` & `Hidden` views, `Subjects`/`Hackathons` sub-filters, `Select` multi-select AI rule drafter, Indigo unread-dot toggle, cleaned sender/subjects with raw `title` tooltips, Realtime live sync |
| `/deadlines` | Protected | Sliding source tabs, auto-collapsed 1-line summary bar for empty `To-do`/`Exams`, 2–3 column `Mail deadlines by tab` grid, urgency color pills |
| `/todo` | Protected | Inline quick-add bar (`Enter` to save) with expandable priority/notes options, sliding `Open | All | Done` tabs, fixed right-aligned due-date column, actionable email deadlines (checkbox marks mail **read**, `Promote` copies to tasks with duplicate check, `Hide` moves mail to Hidden, `Gmail` link) |
| `/exams` | Protected | Header `+ Add exam` (monochrome primary) & `Upload datesheet` (outline) triggers, single centered empty state, T1 hero countdown blocks, 3-step theory course/date/chapter-scope form, datesheet AI preview |
| `/github` | Protected | Disconnected onboarding card with skeleton preview + `Connect GitHub` button → `/settings?tab=api-keys`; connected view shows repo grid, commits, open issues & PRs |
| `/settings` | Protected | 5 horizontal tabs synced via `?tab=`: `API Keys` (`api-keys`, no `Copy Settings link` button), `Gmail Sync` (`gmail`, concise 2-bullet Apps Script callout), `Location & Time` (`location`, collapsible manual lat/lon, dynamic timezone preview), `Developer API` (`developer`, `/api/v1` keys), `Account` (`account`, privacy link + isolated delete-account danger zone) |

---

## 7. Effects & Accessibility Conventions

- **Dark-mode spotlight borders** (`SpotlightCard`) only activate on `.dark:hover` and are disabled under `prefers-reduced-motion: reduce`.
- **Glassmorphism (`backdrop-blur-md`)** is restricted to overlays: sticky header, mobile bottom bar, mobile nav drawer, `Ctrl+K` palette, `Filter rules` drawer, `AlertsBell` popover, `ProfilePopover`, and toasts. Regular cards stay crisp and solid.
- **Hover-reveal destructive icons** use `.hover-reveal-action` (`opacity-0` until `:hover`, `:focus-within`, `:focus-visible`, or `@media (hover: none)` touch devices).
- **Testing:** Pure UI helpers (`src/lib/display-format.ts`, `src/lib/urgency.ts`, `src/features/timetable/colors.ts`, `src/features/todo/logic.ts`) have unit tests under `tests/`. Keep `getDueLabel()` intact in `src/features/todo/logic.ts` for existing test compatibility.
