import { timeToMinutes } from "./logic.ts";

/**
 * Deterministic course accent stripes computed solely from a user's
 * course code or subject title — zero hardcoded subjects.
 */
const STRIPE_CLASSES = [
  "border-l-blue-600 dark:border-l-blue-400",
  "border-l-emerald-600 dark:border-l-emerald-400",
  "border-l-amber-600 dark:border-l-amber-400",
  "border-l-violet-600 dark:border-l-violet-400",
  "border-l-rose-600 dark:border-l-rose-400",
  "border-l-cyan-600 dark:border-l-cyan-400",
  "border-l-indigo-600 dark:border-l-indigo-400",
  "border-l-teal-600 dark:border-l-teal-400",
] as const;

export function getCourseStripeClass(seed: string): string {
  const normalized = seed.trim().toLowerCase();
  if (!normalized) return STRIPE_CLASSES[0];

  let hash = 0;
  for (let i = 0; i < normalized.length; i += 1) {
    hash = (hash * 31 + normalized.charCodeAt(i)) >>> 0;
  }
  return STRIPE_CLASSES[hash % STRIPE_CLASSES.length];
}

export interface ClassProgressInfo {
  elapsedMinutes: number;
  totalMinutes: number;
  remainingMinutes: number;
  percent: number;
}

export function getClassProgress(
  startTime: string,
  endTime: string,
  nowMinutes: number,
): ClassProgressInfo | null {
  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);
  const totalMinutes = end - start;
  if (totalMinutes <= 0) return null;

  const clampedElapsed = Math.min(
    totalMinutes,
    Math.max(0, nowMinutes - start),
  );
  const remainingMinutes = Math.max(0, end - nowMinutes);
  const percent = Math.round((clampedElapsed / totalMinutes) * 100);

  return {
    elapsedMinutes: clampedElapsed,
    totalMinutes,
    remainingMinutes,
    percent,
  };
}
