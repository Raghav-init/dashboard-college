import type { MailItem } from "./types.ts";

export function sortMailsForTab(tab: string, emails: MailItem[]): MailItem[] {
  if (tab === "Campus & Clubs") {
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
    if (email.category === "Academics" && email.course_code?.trim()) {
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
