"use client";

import { useState, useTransition } from "react";
import { CalendarDays, Trash2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  deleteTimetableEntryAction,
  saveSaturdayFollowDayAction,
} from "@/features/timetable/actions";
import { TimetableUploadCard } from "@/features/timetable/components/timetable-upload-card";
import { LiveClassProgress } from "@/features/home/components/live-class-progress";
import { getCourseStripeClass } from "@/features/timetable/colors";
import {
  DAY_NAMES,
  formatTimeRange,
  getCurrentAndNextClass,
  getDurationMinutes,
  getZonedDateInfo,
  WEEKDAY_ORDER,
} from "@/features/timetable/logic";
import type {
  DayOfWeek,
  TimetableEntry,
  TimetableOverride,
} from "@/features/timetable/types";
import { cn } from "@/lib/utils";

interface TimetableWorkspaceProps {
  entries: TimetableEntry[];
  overrides: TimetableOverride[];
  timezone: string | null;
  saturdayFollowDay: DayOfWeek | null;
  hasGeminiKey: boolean;
  hasGroqKey: boolean;
}

const WEEKDAYS_MON_FRI: DayOfWeek[] = [1, 2, 3, 4, 5];

export function TimetableWorkspace({
  entries,
  overrides,
  timezone,
  saturdayFollowDay,
  hasGeminiKey,
  hasGroqKey,
}: TimetableWorkspaceProps) {
  const [view, setView] = useState<"today" | "week">("today");
  const [selectedSatDay, setSelectedSatDay] = useState<string>(
    saturdayFollowDay !== null ? String(saturdayFollowDay) : "",
  );
  const [satMessage, setSatMessage] = useState<string | null>(null);
  const [satError, setSatError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, startDelete] = useTransition();
  const [isSavingSat, startSaveSat] = useTransition();

  const activeSatDay: DayOfWeek | null =
    selectedSatDay === "" ? null : (Number(selectedSatDay) as DayOfWeek);

  const now = new Date();
  const isSaturdayToday = getZonedDateInfo(now, timezone).dayOfWeek === 6;

  const summary = getCurrentAndNextClass(
    now,
    timezone,
    entries,
    overrides,
    isSaturdayToday ? activeSatDay : null,
  );

  const handleSaturdayChange = (value: string) => {
    setSelectedSatDay(value);
    setSatError(null);
    setSatMessage(null);
    const parsed = value === "" ? null : Number(value);
    startSaveSat(async () => {
      const res = await saveSaturdayFollowDayAction(parsed);
      if (!res.ok) {
        setSatError(res.error ?? "Could not save Saturday schedule.");
        return;
      }
      setSatMessage(res.message ?? "Saved.");
    });
  };

  const handleDeleteEntry = (entry: TimetableEntry) => {
    if (
      typeof window !== "undefined" &&
      !window.confirm(`Remove "${entry.subject}" from your timetable?`)
    ) {
      return;
    }
    setDeleteError(null);
    startDelete(async () => {
      const res = await deleteTimetableEntryAction(entry.id);
      if (!res.ok) setDeleteError(res.error ?? "Could not delete class.");
    });
  };

  const entriesByDay = new Map<DayOfWeek, TimetableEntry[]>();
  for (const day of WEEKDAY_ORDER) {
    if (day === 6 && isSaturdayToday && activeSatDay !== null) {
      entriesByDay.set(
        6,
        entries.filter((entry) => entry.day_of_week === activeSatDay),
      );
    } else {
      entriesByDay.set(
        day,
        entries.filter((entry) => entry.day_of_week === day),
      );
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="space-y-4 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <CalendarDays className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <CardTitle>Schedule</CardTitle>
                <p className="text-xs text-ink-muted">
                  Showing {DAY_NAMES[summary.schedule.effectiveDayOfWeek]} (
                  <span translate="no">{summary.timezoneUsed}</span>)
                </p>
              </div>
            </div>

            <div className="inline-flex rounded-lg border border-line bg-canvas p-1">
              <button
                type="button"
                onClick={() => setView("today")}
                className={cn(
                  "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                  view === "today"
                    ? "bg-surface text-ink shadow-xs"
                    : "text-ink-muted hover:text-ink",
                )}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setView("week")}
                className={cn(
                  "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                  view === "week"
                    ? "bg-surface text-ink shadow-xs"
                    : "text-ink-muted hover:text-ink",
                )}
              >
                Full week
              </button>
            </div>
          </div>

          {isSaturdayToday ? (
            <div className="flex flex-col gap-2 rounded-lg border border-line bg-canvas/50 p-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <label
                  htmlFor="saturday-follow-day"
                  className="text-sm font-medium text-ink"
                >
                  Saturday follows
                </label>
                <p className="text-xs text-ink-muted">
                  Choose which weekday&apos;s timetable repeats today on
                  Saturday.
                </p>
              </div>

              <div className="flex flex-col items-start gap-1 sm:items-end">
                <select
                  id="saturday-follow-day"
                  value={selectedSatDay}
                  disabled={isSavingSat}
                  onChange={(event) => handleSaturdayChange(event.target.value)}
                  className="h-9 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent/30 disabled:opacity-50 sm:min-w-[170px]"
                >
                  <option value="">No classes (off)</option>
                  {WEEKDAYS_MON_FRI.map((day) => (
                    <option key={day} value={String(day)}>
                      {DAY_NAMES[day]}
                    </option>
                  ))}
                </select>
                {satError ? (
                  <p
                    role="alert"
                    aria-live="polite"
                    className="text-xs text-danger"
                  >
                    {satError}
                  </p>
                ) : satMessage ? (
                  <p
                    role="status"
                    aria-live="polite"
                    className="text-xs text-ok"
                  >
                    {satMessage}
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}
        </CardHeader>

        <CardContent className="space-y-4">
          {deleteError ? (
            <Alert variant="error">
              <p aria-live="polite">{deleteError}</p>
            </Alert>
          ) : null}

          {view === "today" ? (
            <div className="space-y-3">
              {summary.schedule.isHoliday ? (
                <Alert variant="ok">
                  <p className="font-medium text-ok">
                    Holiday today: {summary.schedule.holidayLabel}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    No classes scheduled for {summary.schedule.dateStr}.
                  </p>
                </Alert>
              ) : null}

              {summary.schedule.followWeekdayLabel ? (
                <Alert variant="info">
                  <p className="font-medium text-accent">
                    {summary.schedule.followWeekdayLabel}
                  </p>
                </Alert>
              ) : null}

              {!summary.schedule.isHoliday &&
              summary.schedule.entries.length === 0 ? (
                <p className="rounded-lg border border-dashed border-line-strong px-4 py-6 text-center text-sm text-ink-muted">
                  No classes scheduled for today. Upload your timetable below.
                </p>
              ) : null}

              {summary.schedule.entries.map((entry) => {
                const isCurrent = summary.current?.id === entry.id;
                const isNext = !isCurrent && summary.next?.id === entry.id;
                const duration = getDurationMinutes(
                  entry.start_time,
                  entry.end_time,
                );
                const tallLab = entry.is_lab || duration >= 90;
                const stripeClass = getCourseStripeClass(
                  entry.course_code ?? entry.subject,
                );

                return (
                  <div
                    key={entry.id}
                    className={cn(
                      "flex flex-col justify-between gap-2 rounded-xl border border-l-4 bg-surface p-4 sm:flex-row sm:items-start",
                      stripeClass,
                      isCurrent
                        ? "border-accent bg-accent-soft/40 ring-1 ring-accent/20"
                        : "border-line",
                      tallLab ? "min-h-[108px]" : "",
                    )}
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium text-ink-muted tabular-nums">
                          {formatTimeRange(entry.start_time, entry.end_time)}
                        </span>
                        {isCurrent ? <Badge variant="accent">Now</Badge> : null}
                        {isNext ? <Badge variant="neutral">Up next</Badge> : null}
                        {entry.is_lab ? (
                          <Badge variant="warning">Lab</Badge>
                        ) : null}
                      </div>
                      <p className="break-words text-base font-semibold text-ink">
                        {entry.subject}
                      </p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
                        {entry.course_code ? (
                          <span translate="no">{entry.course_code}</span>
                        ) : null}
                        {entry.room ? <span>Room {entry.room}</span> : null}
                        {entry.teacher ? <span>{entry.teacher}</span> : null}
                      </div>
                      {isCurrent ? (
                        <div className="max-w-sm">
                          <LiveClassProgress
                            startTime={entry.start_time}
                            endTime={entry.end_time}
                            timezone={timezone}
                            initialNowMinutes={summary.nowMinutes}
                          />
                        </div>
                      ) : null}
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isDeleting}
                      aria-label={`Delete ${entry.subject}`}
                      onClick={() => handleDeleteEntry(entry)}
                      className="self-start"
                    >
                      <Trash2
                        className="h-3.5 w-3.5 text-ink-muted hover:text-danger"
                        aria-hidden="true"
                      />
                    </Button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-4">
              {entries.length === 0 ? (
                <p className="rounded-lg border border-dashed border-line-strong px-4 py-6 text-center text-sm text-ink-muted">
                  Your timetable is empty. Upload a file or paste timetable text
                  below.
                </p>
              ) : (
                WEEKDAY_ORDER.map((day) => {
                  const dayRows = entriesByDay.get(day) ?? [];
                  if (dayRows.length === 0) return null;
                  const isRepeatedSat =
                    day === 6 && isSaturdayToday && activeSatDay !== null;

                  return (
                    <div key={day} className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-ink">
                          {DAY_NAMES[day]}
                        </h3>
                        {isRepeatedSat ? (
                          <Badge variant="accent">
                            Repeats {DAY_NAMES[activeSatDay]}
                          </Badge>
                        ) : null}
                      </div>
                      <div className="space-y-2">
                        {dayRows.map((entry) => (
                          <div
                            key={`${day}-${entry.id}`}
                            className={cn(
                              "flex items-start justify-between gap-3 rounded-lg border border-l-4 border-line bg-canvas/40 px-3.5 py-2.5",
                              getCourseStripeClass(
                                entry.course_code ?? entry.subject,
                              ),
                              entry.is_lab ? "min-h-[76px]" : "",
                            )}
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs text-ink-muted tabular-nums">
                                  {formatTimeRange(
                                    entry.start_time,
                                    entry.end_time,
                                  )}
                                </span>
                                {entry.is_lab ? (
                                  <Badge variant="warning">Lab</Badge>
                                ) : null}
                              </div>
                              <p className="break-words text-sm font-medium text-ink">
                                {entry.subject}
                              </p>
                              <p className="text-xs text-ink-muted">
                                {[entry.course_code, entry.room, entry.teacher]
                                  .filter(Boolean)
                                  .join(", ") || "No extra details"}
                              </p>
                            </div>

                            {!isRepeatedSat ? (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={isDeleting}
                                aria-label={`Delete ${entry.subject}`}
                                onClick={() => handleDeleteEntry(entry)}
                              >
                                <Trash2
                                  className="h-3.5 w-3.5 text-ink-muted hover:text-danger"
                                  aria-hidden="true"
                                />
                              </Button>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <TimetableUploadCard
        hasGeminiKey={hasGeminiKey}
        hasGroqKey={hasGroqKey}
        existingCount={entries.length}
      />
    </div>
  );
}
