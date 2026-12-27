# UI Redesign Plan (Mobile-First + Desktop)

This document captures the design direction, mobile safety rules, and exact implementation plan for polishing **College Dashboard**, combining both `frontend-design` and `web-design-guidelines`.

---

## 1. Design Direction

**Product & Audience:** An open-source, installable college desk app (Android PWA + laptop) used in two moments:
1. **Quick glance on mobile (360–412px):** One-handed between classes to check the current room, rain warning, unread mail, or next deadline.
2. **Focused study on laptop:** Reviewing timetable, ticking syllabus chapters, sorting mails, and tracking exams.

**Pass-1 Palette & Elevation Tokens (`src/app/globals.css`)**

| Token | Light Mode | Dark Mode | Purpose |
| --- | --- | --- | --- |
| `--theme-canvas` | `#f5f7fa` | `#0c1118` | Calm page backdrop |
| `--theme-surface` | `#ffffff` | `#121923` | Primary cards, header, bottom nav |
| `--theme-surface-muted` | `#edf1f6` | `#182230` | Inset rows, hover states, tracks |
| `--theme-ink` | `#141d26` | `#e9eef5` | Primary readable text |
| `--theme-ink-muted` | `#556272` | `#98a6b8` | Secondary metadata |
| `--theme-line` | `#d8dfe8` | `#263345` | Subtle hairline dividers |
| `--theme-line-strong` | `#c0cbd8` | `#394960` | Inputs, buttons, floating popovers |
| `--theme-accent` | `#22508a` | `#74abf8` | Links, active icons (WCAG AA+) |
| `--theme-accent-solid` | `#22508a` | `#255db0` | Solid buttons with white text |
| `--theme-accent-soft` | `#e8eff8` | `#192c46` | Active nav tint & soft badges |
| `--theme-ok` / `soft` | `#15803d` / `#ecfdf3` | `#4ade80` / `#12291c` | Completed / all clear |
| `--theme-warning` / `soft` | `#b45309` / `#fff7e6` | `#fbbf24` / `#2e2410` | Due soon / lab / warning |
| `--theme-danger` / `soft` | `#b91c1c` / `#fef2f2` | `#f87171` / `#311719` | Overdue / errors |

**Deterministic Course Stripe Colors:** 8 harmonious hues computed from a pure hash of each user's course code or subject name (never hardcoded subjects).

**Typography:**
- Single refined family: `Plus Jakarta Sans` (`display: "swap"`).
- Tighter display tracking on `<h1>` (`tracking-[-0.025em]`), `text-balance` on headings.
- `tabular-nums` on every clock, countdown, date, percentage, and badge count.
- Sentence-case labels everywhere (no ALL-CAPS eyebrows, no repetitive `Live` badges).

---

## 2. Layout Concept

### Mobile (`< 768px`, Android PWA safe)
```text
┌─────────────────────────────────────────┐
│ [Menu] College Dashboard    [Bell][◐][↪]│  sticky top bar + safe-area-top
├─────────────────────────────────────────┤
│                                         │
│  Your desk + live clock                 │
│  ┌───────────────────────────────────┐  │
│  │ Right now (Class + progress bar)  │  │  unified hero band
│  │ Weather · Next deadline           │  │
│  └───────────────────────────────────┘  │
│                                         │
│  Sections (clean hairline index rows)   │  large >=44px tap targets
│                                         │
│                      (pb-24 clearance)  │
├─────────────────────────────────────────┤
│  Home   Class   Mails   Due   More      │  fixed thumb-zone bar + safe-area-bottom
└─────────────────────────────────────────┘
```

### Desktop (`>= 768px`)
```text
┌──────────────────────────────────────────────────────────┐
│ College Dashboard                     email  [Bell][◐][↪]│
├───────────────┬──────────────────────────────────────────┤
│ [Jump  ⌘K]    │  Your desk                   10:42:08 AM │
│               │                                          │
│ Home          │  ┌────────────────────────────────────┐  │
│ Timetable     │  │ Live class (progress bar)          │  │
│ Syllabus      │  │ Weather        │ Next deadline     │  │
│ Mails         │  └────────────────────────────────────┘  │
│ Deadlines     │                                          │
│ To-do         │  Sections (2-column hairline index)      │
│ Exams         │                                          │
│ GitHub        │                                          │
│               │                                          │
│ Dark mode     │                                          │
│ Settings      │                                          │
│ Privacy       │                                          │
└───────────────┴──────────────────────────────────────────┘
```

---

## 3. Pass-2 Critique & Mobile/Accessibility Guardrails

Checks applied from `frontend-design` + `web-design-guidelines`:

1. **No identical card wall:** Home uses **one** focal "Right now" hero strip and a quiet hairline-divided section index below (removes repetitive `Live` badges that stopped carrying meaning).
2. **Touch & Android PWA safety:**
   - Added `viewportFit: "cover"` + `env(safe-area-inset-top)` / `env(safe-area-inset-bottom)` / `env(safe-area-inset-x)` padding.
   - Bottom navigation bar on `< md` (`>= 44px` tap targets) with `pb-24 md:pb-8` on `<main>` so nothing is hidden behind the bar.
   - `dvh` used for scrollable sidebars/drawers (`h-[calc(100dvh-3.5rem)]`) so mobile address bars don't clip content.
   - Header compacts cleanly at **360px**: Sign out switches to an icon button with `aria-label="Sign out"` on small screens so logo + bell + theme + sign-out never collide or overflow horizontally.
   - `overflow-x-clip` on page wrapper (preserves `position: sticky` while blocking stray horizontal scroll).
   - `-webkit-tap-highlight-color: transparent` and `touch-action: manipulation`.
   - `overscroll-behavior: contain` inside drawers, alerts popover, and Quick Jump modal.
3. **Zero hover-only controls:**
   - Alerts bell works via both mouse hover and tap/click.
   - Quick Jump works via `Ctrl+K` / `Cmd+K` **and** a visible Search/Jump button in the sidebar and mobile drawer.
4. **Native form & dark-mode fixes:**
   - Explicit `background-color` and `color` on `<select>` so Windows/Android dark mode renders dropdown options legibly.
   - Focus rings use `:focus-visible` everywhere; never `outline-none` without replacement.
   - Replaced `transition-all` with explicit properties (`transition-[width]`, `transition-colors`, `transition-transform`).
   - All motion honors `prefers-reduced-motion`.
   - Loading states use `…` (`Saving…`, `Loading…`), icons have `aria-hidden="true"`, icon-only buttons have `aria-label`, and live feedback uses `aria-live="polite"`.

---

## 4. Exact Changes Implemented

1. **Global Theme & PWA (`src/app/globals.css`, `src/app/layout.tsx`, `src/app/manifest.ts`)**
   - Refined light/dark tokens, safe-area utility classes, explicit `<select>` dark styling, `viewportFit: "cover"`, matching `theme-color`.
2. **Header, Sidebar, Mobile Bottom Bar (`src/features/home/components/dashboard-shell.tsx`, `src/features/auth/components/sign-out-button.tsx`)**
   - Added thumb-zone mobile bottom bar (`Home`, `Timetable`, `Mails`, `Deadlines`, `More`).
   - Compact icon-only Sign out on tiny phones (`< sm`) with `aria-label`.
   - Added **Quick Jump** button in sidebar and mobile drawer.
   - Added `dvh` sizing + safe-area insets.
3. **Quick Jump Palette (`src/components/quick-jump.tsx`)**
   - Keyboard (`Ctrl+K` / `Cmd+K`, arrows, `Enter`, `Escape`) + tap-friendly navigation modal across every page and Settings.
4. **Toast Notification System (`src/components/toast-provider.tsx`)**
   - Lightweight `aria-live="polite"` toast positioned cleanly above the mobile bottom bar (`bottom-20 md:bottom-5`), wired to theme toggle and copy actions.
5. **Home Page Redesign (`src/app/(dashboard)/page.tsx`, `src/features/home/components/live-class-progress.tsx`)**
   - Unified **"Right now"** hero strip with live class progress bar (minutes left, updates every 30s), weather, and next deadline.
   - Quiet 2-column hairline-divided **Sections** index with clean chevron arrows and zero redundant `Live` badges.
6. **Timetable, Syllabus, Exams, Deadlines Polish**
   - `src/features/timetable/colors.ts`: pure deterministic course accent stripe helper (`getCourseStripeClass`).
   - `src/features/timetable/components/timetable-workspace.tsx`: colored left stripe per course + live progress bar on the active class.
   - `src/features/syllabus/components/syllabus-workspace.tsx`: `100%` completion `bg-ok` highlight and clean tabular progress stats.
   - `src/features/exams/components/exams-workspace.tsx`: bold tabular countdown tiles (`12d`, `3d`, `Today`) paired directly with syllabus progress bars.
   - `src/features/deadlines/components/deadlines-workspace.tsx`: crisp mobile-scrollable filter tabs + explicit `transition-[width]`.
7. **Unit Tests (`tests/ui-helpers.test.ts`)**
   - Tests for deterministic course color hashing and live class progress calculation.

---

## 5. Out of Scope (Kept Untouched)

- Database schema, RLS policies, migrations, and API routes.
- BYOK encryption / Option A security rule (`AGENTS.md` Rule 3).
- Mails Realtime sync and cleanup logic.
