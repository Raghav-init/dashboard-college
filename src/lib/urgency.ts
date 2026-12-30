/**
 * Single source of truth for semantic urgency and status badge styles.
 *
 * Current tiering:
 *   - Overdue / Due today (<= 0d) -> Rose (urgent)
 *   - Tomorrow / 2-3 days (1-3d)  -> Amber (soon)
 *   - This week (4-7d)            -> Indigo (upcoming)
 *   - 2+ weeks (8+d) / none       -> Neutral (later)
 *   - Synced / Active             -> Emerald (ok)
 */

export type UrgencyTier = "rose" | "amber" | "indigo" | "neutral" | "emerald";

export const URGENCY_BADGE_CLASSES: Record<UrgencyTier, string> = {
  rose: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/15 dark:text-rose-400",
  amber:
    "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/25 dark:bg-amber-500/15 dark:text-amber-400",
  indigo:
    "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/25 dark:bg-indigo-500/15 dark:text-indigo-400",
  neutral:
    "border-zinc-200 bg-zinc-100 text-zinc-600 dark:border-zinc-500/25 dark:bg-zinc-500/15 dark:text-zinc-400",
  emerald:
    "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-400",
};

export const URGENCY_BOX_CLASSES: Record<UrgencyTier, string> = {
  rose: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/12 dark:text-rose-400",
  amber:
    "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/25 dark:bg-amber-500/12 dark:text-amber-400",
  indigo:
    "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/25 dark:bg-indigo-500/12 dark:text-indigo-400",
  neutral:
    "border-zinc-200 bg-zinc-100 text-zinc-600 dark:border-zinc-500/25 dark:bg-zinc-500/12 dark:text-zinc-400",
  emerald:
    "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/12 dark:text-emerald-400",
};

export function getUrgencyTier(daysLeft: number | null): UrgencyTier {
  if (daysLeft === null) return "neutral";
  if (daysLeft <= 0) return "rose";
  if (daysLeft <= 3) return "amber";
  if (daysLeft <= 7) return "indigo";
  return "neutral";
}

export function getUrgencyBadgeClass(daysLeft: number | null): string {
  return URGENCY_BADGE_CLASSES[getUrgencyTier(daysLeft)];
}

export function getCompactDueLabel(daysLeft: number): string {
  if (daysLeft < -1) return `${Math.abs(daysLeft)}d overdue`;
  if (daysLeft === -1) return "1d overdue";
  if (daysLeft === 0) return "Today";
  if (daysLeft === 1) return "Tomorrow";
  return `${daysLeft}d`;
}
