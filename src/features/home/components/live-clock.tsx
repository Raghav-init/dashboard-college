"use client";

import { useEffect, useState } from "react";
import {
  formatDayDateLabel,
  formatTimezoneLabel,
  getTimeOfDayGreeting,
} from "@/lib/display-format";

interface LiveClockProps {
  timezone: string | null;
  locationLabel?: string | null;
}

function formatClockTime(now: Date, timezone: string | null): string {
  const canonical = timezone === "Asia/Calcutta" ? "Asia/Kolkata" : timezone?.trim() || undefined;
  const options: Intl.DateTimeFormatOptions = {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  };
  try {
    return new Intl.DateTimeFormat("en-US", {
      ...options,
      timeZone: canonical,
    }).format(now);
  } catch {
    return new Intl.DateTimeFormat("en-US", options).format(now);
  }
}

export function HomeHeaderGreeting({ timezone, locationLabel }: LiveClockProps) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const update = () => setNow(new Date());
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const tzShort = formatTimezoneLabel(timezone, "short");
  const cleanCity = locationLabel?.trim() || null;

  return (
    <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div className="space-y-1">
        <h1 className="type-t2">
          {now ? getTimeOfDayGreeting(now, timezone) : "Welcome back"}
        </h1>
        <p className="type-t4">
          {now ? (
            <>
              {formatDayDateLabel(now, timezone)}
              <span className="mx-1.5 text-[var(--text-muted)]">·</span>
              <span className="font-mono text-xs text-[var(--text-muted)]">
                {tzShort}
              </span>
              {cleanCity ? (
                <>
                  <span className="mx-1.5 text-[var(--text-muted)]">·</span>
                  <span className="text-[var(--text-muted)]">{cleanCity}</span>
                </>
              ) : null}
            </>
          ) : (
            cleanCity ?? "Loading local date…"
          )}
        </p>
      </div>

      <div className="flex items-baseline justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 sm:block sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0 sm:text-right">
        <p translate="no" className="type-t1 font-mono">
          {now ? formatClockTime(now, timezone) : "--:--:--"}
        </p>
        <p className="type-t6 text-[var(--text-muted)] sm:mt-1">{tzShort}</p>
      </div>
    </section>
  );
}

export function LiveClock({ timezone, locationLabel }: LiveClockProps) {
  return <HomeHeaderGreeting timezone={timezone} locationLabel={locationLabel} />;
}
