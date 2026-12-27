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
      <div className="text-left sm:text-right" aria-live="off">
        <p className="text-xl font-semibold tracking-tight text-ink tabular-nums sm:text-2xl">
          --:--:--
        </p>
        <p className="text-xs text-ink-muted">
          {cleanCity ? cleanCity : "Loading local time…"}
        </p>
      </div>
    );
  }

  const formatted = safeFormatTime(now, timezone);

  return (
    <div className="text-left sm:text-right">
      <p
        translate="no"
        className="text-xl font-semibold tracking-tight text-ink tabular-nums sm:text-2xl"
      >
        {formatted.time}
      </p>
      <p className="text-xs text-ink-muted">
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
