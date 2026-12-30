/**
 * Display-only string formatters. Never mutate database rows or raw values
 * used in search, confirmation prompts, or links — preserve raw values in tooltips.
 */

const PREFIX_NOISE_RE = /^(?:\s*(?:fwd|fw|re)\s*:\s*)+/i;
const TRAILING_REG_RE = /\s*[-–—]\s*reg\.?\s*$/i;

export function cleanSubjectDisplay(raw: string | null | undefined): string {
  const input = (raw ?? "").trim();
  if (!input) return "";

  const cleaned = input
    .replace(PREFIX_NOISE_RE, "")
    .replace(TRAILING_REG_RE, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  return cleaned || input;
}

export interface ParsedSender {
  displayName: string;
  raw: string;
}

export function parseSenderDisplay(raw: string | null | undefined): ParsedSender {
  const original = (raw ?? "").trim();
  if (!original) {
    return { displayName: "Unknown sender", raw: "" };
  }

  // Strip angle-bracket email address: "Name <user@domain>" -> "Name"
  const beforeAngle = original.split("<")[0]?.trim() ?? "";

  // Strip mailing-list relay suffix: "'Director Student Welfare' via B.Tech..." -> "Director Student Welfare"
  const beforeVia = beforeAngle.split(/\s+via\s+/i)[0]?.trim() ?? "";

  // Remove wrapping single or double quotes
  const unquoted = beforeVia.replace(/^['"]+|['"]+$/g, "").trim();

  if (unquoted) {
    return { displayName: unquoted, raw: original };
  }

  // Fallback to angle-bracketed email or original string
  const emailMatch = original.match(/<([^>]+)>/);
  return {
    displayName: emailMatch?.[1]?.trim() || original,
    raw: original,
  };
}

function getShortTimezoneAbbr(timezone: string, now: Date = new Date()): string {
  if (timezone === "Asia/Kolkata" || timezone === "Asia/Calcutta") {
    return "IST";
  }

  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      timeZoneName: "short",
    }).formatToParts(now);
    const abbr = parts.find((part) => part.type === "timeZoneName")?.value;
    if (abbr) return abbr;
  } catch {
    // Ignore invalid timezone and return raw string
  }

  return timezone;
}

export function formatTimezoneLabel(
  timezone: string | null | undefined,
  variant: "short" | "full" = "short",
): string {
  const raw = (timezone ?? "").trim();
  if (!raw) return variant === "full" ? "UTC" : "UTC";

  const canonical = raw === "Asia/Calcutta" ? "Asia/Kolkata" : raw;
  const abbr = getShortTimezoneAbbr(canonical);

  if (variant === "short") {
    return abbr;
  }

  if (abbr && abbr !== canonical) {
    return `${canonical} (${abbr})`;
  }
  return canonical;
}

export function formatDayDateLabel(
  now: Date,
  timezone: string | null | undefined,
): string {
  const tz = (timezone ?? "").trim();
  const canonical = tz === "Asia/Calcutta" ? "Asia/Kolkata" : tz || undefined;
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: canonical,
      weekday: "long",
      day: "numeric",
      month: "short",
    }).format(now);
  } catch {
    return new Intl.DateTimeFormat("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "short",
    }).format(now);
  }
}

export function getTimeOfDayGreeting(
  now: Date,
  timezone: string | null | undefined,
): string {
  const tz = (timezone ?? "").trim();
  const canonical = tz === "Asia/Calcutta" ? "Asia/Kolkata" : tz || undefined;
  let hour = now.getHours();

  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: canonical,
      hour: "numeric",
      hour12: false,
    }).formatToParts(now);
    const parsed = Number(parts.find((part) => part.type === "hour")?.value);
    if (Number.isFinite(parsed)) {
      hour = parsed === 24 ? 0 : parsed;
    }
  } catch {
    // Fallback to runtime hour
  }

  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function formatCompactDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "";
  const normalized = dateStr.length === 10 ? `${dateStr}T00:00:00Z` : dateStr;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return dateStr;

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: dateStr.length === 10 ? "UTC" : undefined,
  }).format(parsed);
}
