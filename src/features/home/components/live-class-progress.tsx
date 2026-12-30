"use client";

import { useEffect, useState } from "react";
import { getClassProgress } from "@/features/timetable/colors";
import { getZonedDateInfo } from "@/features/timetable/logic";

interface LiveClassProgressProps {
  startTime: string;
  endTime: string;
  timezone: string | null;
  initialNowMinutes: number;
}

export function LiveClassProgress({
  startTime,
  endTime,
  timezone,
  initialNowMinutes,
}: LiveClassProgressProps) {
  const [nowMinutes, setNowMinutes] = useState(initialNowMinutes);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowMinutes(getZonedDateInfo(new Date(), timezone).nowMinutes);
    }, 30_000);
    return () => window.clearInterval(interval);
  }, [timezone]);

  const progress = getClassProgress(startTime, endTime, nowMinutes);
  if (!progress) return null;

  const remainingLabel =
    progress.remainingMinutes === 0
      ? "Ending now"
      : progress.remainingMinutes === 1
        ? "1m left"
        : `${progress.remainingMinutes}m left`;

  return (
    <div className="space-y-1.5 pt-1">
      <div className="flex items-center justify-between gap-2 font-mono text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
        <span>{progress.percent}% complete</span>
        <span>{remainingLabel}</span>
      </div>
      <div
        role="progressbar"
        aria-label="Current class progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress.percent}
        className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]"
      >
        <div
          className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-300"
          style={{ width: `${progress.percent}%` }}
        />
      </div>
    </div>
  );
}
