"use client";

import { useEffect, useState } from "react";

interface LiveClockProps {
  timezone: string | null;
  locationLabel: string | null;
}

function safeFormatTime(now: Date, timezone: string | null) {
  const options: Intl.DateTimeFormatOptions = {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  };
  const dateOptions: Intl.DateTimeFormatOptions = {
    weekday: "long",
    day: "numeric",
    month: "long",
  };

  try {
    const tz = timezone?.trim() || undefined;
    return {
      time: new Intl.DateTimeFormat(undefined, {
        ...options,
        timeZone: tz,
      }).format(now),
      date: new Intl.DateTimeFormat(undefined, {
        ...dateOptions,
        timeZone: tz,
      }).format(now),
    };
  } catch {
    return {
      time: new Intl.DateTimeFormat(undefined, options).format(now),
      date: new Intl.DateTimeFormat(undefined, dateOptions).format(now),
    };
  }
}

export function LiveClock({ timezone, locationLabel }: LiveClockProps) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const update = () => setNow(new Date());
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const cleanCity = locationLabel?.trim() || null;

  if (!now) {
    return (
      <div
        className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 rounded-xl border border-line bg-surface px-3.5 py-2.5 sm:block sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0 sm:text-right"
        aria-live="off"
      >
        <p className="text-lg font-semibold tracking-tight text-ink tabular-nums sm:text-2xl">
          --:--:--
        </p>
        <p className="min-w-0 truncate text-xs text-ink-muted">
          {cleanCity ? cleanCity : "Loading local time…"}
        </p>
      </div>
    );
  }

  const formatted = safeFormatTime(now, timezone);

  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 rounded-xl border border-line bg-surface px-3.5 py-2.5 sm:block sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0 sm:text-right">
      <p
        translate="no"
        className="shrink-0 text-lg font-semibold tracking-tight text-ink tabular-nums sm:text-2xl"
      >
        {formatted.time}
      </p>
      <p className="min-w-0 text-xs text-ink-muted sm:truncate">
        {formatted.date}
        {cleanCity ? (
          <>
            {" "}
            <span className="text-ink-muted/85">({cleanCity})</span>
          </>
        ) : null}
      </p>
    </div>
  );
}
