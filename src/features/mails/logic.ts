import {
  DEFAULT_HACKATHON_TRACK,
  MAIL_CATEGORIES,
  MAIL_CLEANUP_DAYS,
  MAIL_HIDDEN_RETENTION_DAYS,
  type HackathonTrack,
  type MailCategory,
} from "./config.ts";
import type { MailItem } from "./types.ts";

const CATEGORY_SET = new Set<string>(MAIL_CATEGORIES);

const LEGACY_CATEGORY_MAP: Record<string, MailCategory> = {
  Clubs: "Club Events",
  Events: "Club Events",
  "Campus Life": "Club Events",
  Academics: "Academic",
  "Exams & Assignments": "Academic",
  "Class Notices": "Subjects",
  Professors: "Subjects",
  Opportunities: "Placements & Internships",
};

export function normalizeMailCategories(
  categories: string[] | null | undefined,
  fallbackCategory?: string | null,
): string[] {
  const result = new Set<string>();
  const source =
    Array.isArray(categories) && categories.length > 0
      ? categories
      : fallbackCategory
        ? [fallbackCategory]
        : ["Other"];

  for (const raw of source) {
    const trimmed = raw?.trim();
    if (!trimmed) continue;
    if (CATEGORY_SET.has(trimmed)) {
      result.add(trimmed);
    } else if (LEGACY_CATEGORY_MAP[trimmed]) {
      result.add(LEGACY_CATEGORY_MAP[trimmed]);
    } else {
      result.add(trimmed);
    }
  }

  return result.size > 0 ? Array.from(result) : ["Other"];
}

export function getEffectiveCategories(
  mail: Pick<MailItem, "categories" | "category">,
): string[] {
  return normalizeMailCategories(mail.categories, mail.category);
}

export function mailBelongsToCategory(
  mail: Pick<MailItem, "categories" | "category">,
  category: string,
): boolean {
  return getEffectiveCategories(mail).includes(category);
}

export function mailHasUnmigratedCategory(
  mail: Pick<MailItem, "categories" | "category">,
): boolean {
  const cats = getEffectiveCategories(mail);
  return cats.some((cat) => !CATEGORY_SET.has(cat));
}

export function getEffectiveHackathonTrack(
  mail: Pick<MailItem, "hackathon_track">,
): HackathonTrack {
  return mail.hackathon_track === "Hardware"
    ? "Hardware"
    : DEFAULT_HACKATHON_TRACK;
}

export function sortMailsForTab(tab: string, emails: MailItem[]): MailItem[] {
  if (tab === "Club Events" || tab === "Hackathons") {
    return emails.toSorted((a, b) => {
      if (a.event_date && b.event_date) {
        return a.event_date.localeCompare(b.event_date);
      }
      if (a.event_date) return -1;
      if (b.event_date) return 1;
      return b.received_at.localeCompare(a.received_at);
    });
  }

  return emails.toSorted((a, b) =>
    b.received_at.localeCompare(a.received_at),
  );
}

export function getUniqueMailCourseCodes(
  emails: MailItem[],
  timetableCourseCodes: string[] = [],
): string[] {
  const set = new Set<string>();
  for (const code of timetableCourseCodes) {
    const trimmed = code.trim();
    if (trimmed) set.add(trimmed);
  }
  for (const email of emails) {
    if (
      !email.is_hidden &&
      mailBelongsToCategory(email, "Subjects") &&
      email.course_code?.trim()
    ) {
      set.add(email.course_code.trim());
    }
  }
  return Array.from(set).toSorted((a, b) => a.localeCompare(b));
}

export function formatMailDate(isoOrDate: string | null): string {
  if (!isoOrDate) return "";
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(isoOrDate);
  const date = isDateOnly
    ? new Date(`${isoOrDate}T00:00:00Z`)
    : new Date(isoOrDate);

  if (Number.isNaN(date.getTime())) return isoOrDate;

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: isDateOnly ? "numeric" : undefined,
    timeZone: isDateOnly ? "UTC" : undefined,
  }).format(date);
}

export function getDateStringInTimezone(
  date: Date,
  timezone?: string | null,
): string {
  let tz = "UTC";
  if (timezone?.trim()) {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: timezone.trim() }).format(date);
      tz = timezone.trim();
    } catch {
      tz = "UTC";
    }
  }

  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const map = new Map(parts.map((part) => [part.type, part.value]));
  return `${map.get("year") ?? "1970"}-${map.get("month") ?? "01"}-${map.get("day") ?? "01"}`;
}

function diffDaysDateOnly(laterDateStr: string, earlierDateStr: string): number {
  const later = Date.parse(`${laterDateStr}T00:00:00Z`);
  const earlier = Date.parse(`${earlierDateStr}T00:00:00Z`);
  return Math.floor((later - earlier) / (24 * 60 * 60 * 1000));
}

export function shouldAutoHideMail(
  mail: Pick<
    MailItem,
    "is_hidden" | "prevent_auto_hide" | "deadline_date" | "event_date" | "received_at"
  >,
  now: Date,
  timezone?: string | null,
): {
  hide: boolean;
  reason: "passed_deadline" | "passed_event" | "older_than_20_days" | null;
} {
  if (mail.is_hidden || mail.prevent_auto_hide) {
    return { hide: false, reason: null };
  }

  const todayStr = getDateStringInTimezone(now, timezone);

  // Hide after deadline date has passed
  if (mail.deadline_date && mail.deadline_date < todayStr) {
    return { hide: true, reason: "passed_deadline" };
  }

  // Exception: keep if it has an upcoming deadline or event date (and no passed deadline)
  const hasUpcomingDeadline = Boolean(
    mail.deadline_date && mail.deadline_date >= todayStr,
  );
  const hasUpcomingEvent = Boolean(
    mail.event_date && mail.event_date >= todayStr,
  );

  // Hide after event date has passed (unless there is still an upcoming deadline)
  if (mail.event_date && mail.event_date < todayStr && !hasUpcomingDeadline) {
    return { hide: true, reason: "passed_event" };
  }

  if (hasUpcomingDeadline || hasUpcomingEvent) {
    return { hide: false, reason: null };
  }

  // Otherwise hide if older than 20 days in user's timezone
  const receivedDate = new Date(mail.received_at);
  if (Number.isNaN(receivedDate.getTime())) {
    return { hide: false, reason: null };
  }
  const receivedStr = getDateStringInTimezone(receivedDate, timezone);
  if (diffDaysDateOnly(todayStr, receivedStr) > MAIL_CLEANUP_DAYS) {
    return { hide: true, reason: "older_than_20_days" };
  }

  return { hide: false, reason: null };
}

export function shouldPermanentlyDeleteHidden(
  mail: Pick<MailItem, "is_hidden" | "hidden_at">,
  now: Date,
): boolean {
  if (!mail.is_hidden || !mail.hidden_at) return false;
  const hiddenMs = Date.parse(mail.hidden_at);
  if (Number.isNaN(hiddenMs)) return false;
  const retentionMs = MAIL_HIDDEN_RETENTION_DAYS * 24 * 60 * 60 * 1000;
  return now.getTime() - hiddenMs >= retentionMs;
}

export function getHiddenDaysLeft(
  hiddenAt: string | null,
  now = new Date(),
): number {
  if (!hiddenAt) return MAIL_HIDDEN_RETENTION_DAYS;
  const hiddenMs = Date.parse(hiddenAt);
  if (Number.isNaN(hiddenMs)) return MAIL_HIDDEN_RETENTION_DAYS;
  const elapsedDays = Math.floor(
    (now.getTime() - hiddenMs) / (24 * 60 * 60 * 1000),
  );
  return Math.max(0, MAIL_HIDDEN_RETENTION_DAYS - elapsedDays);
}

/**
 * Pure helper for merging Supabase Realtime postgres_changes payloads
 * into the client's emails list across devices without a manual reload.
 */
export function applyRealtimeMailChange(
  current: MailItem[],
  eventType: "INSERT" | "UPDATE" | "DELETE",
  newRow: Partial<MailItem> | null,
  oldRow: Partial<MailItem> | null,
): MailItem[] {
  if (eventType === "DELETE") {
    const idToDelete = oldRow?.id;
    if (!idToDelete) return current;
    return current.filter((item) => item.id !== idToDelete);
  }

  if (!newRow || !newRow.id) {
    return current;
  }

  const normalized: MailItem = {
    id: newRow.id,
    gmail_message_id: newRow.gmail_message_id ?? "",
    subject: newRow.subject ?? "(No subject)",
    sender: newRow.sender ?? null,
    summary: newRow.summary ?? null,
    category: newRow.category ?? "Other",
    categories: normalizeMailCategories(newRow.categories, newRow.category),
    hackathon_track:
      newRow.hackathon_track === "Hardware" ||
      newRow.hackathon_track === "Software"
        ? newRow.hackathon_track
        : null,
    course_code: newRow.course_code ?? null,
    received_at: newRow.received_at ?? new Date().toISOString(),
    event_date: newRow.event_date ?? null,
    deadline_date: newRow.deadline_date ?? null,
    gmail_url: newRow.gmail_url ?? null,
    needs_review: Boolean(newRow.needs_review),
    status: newRow.status === "waiting" ? "waiting" : "sorted",
    is_read: Boolean(newRow.is_read),
    read_at: newRow.read_at ?? null,
    is_hidden: Boolean(newRow.is_hidden),
    hidden_at: newRow.hidden_at ?? null,
    hidden_reason: newRow.hidden_reason ?? null,
    prevent_auto_hide: Boolean(newRow.prevent_auto_hide),
    tabs_manually_set: Boolean(newRow.tabs_manually_set),
    last_error: newRow.last_error ?? null,
  };

  const existingIdx = current.findIndex((item) => item.id === normalized.id);
  if (existingIdx === -1) {
    return [normalized, ...current];
  }

  return current.map((item, idx) => (idx === existingIdx ? normalized : item));
}
