"use client";

import { useState, useTransition } from "react";
import { Trash2, Upload } from "lucide-react";
import { SegmentedControl } from "@/components/segmented-control";
import { useToast } from "@/components/toast-provider";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { LiveClassProgress } from "@/features/home/components/live-class-progress";
import {
  deleteTimetableEntryAction,
  saveSaturdayFollowDayAction,
} from "@/features/timetable/actions";
import { getCourseStripeClass } from "@/features/timetable/colors";
import { TimetableUploadCard } from "@/features/timetable/components/timetable-upload-card";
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
import {
  formatDayDateLabel,
  formatTimezoneLabel,
} from "@/lib/display-format";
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
const DAY_PILLS: DayOfWeek[] = [1, 2, 3, 4, 5, 6];

export function TimetableWorkspace({
  entries,
  overrides,
  timezone,
  saturdayFollowDay,
  hasGeminiKey,
  hasGroqKey,
}: TimetableWorkspaceProps) {
  const { showToast } = useToast();
  const now = new Date();
  const zonedToday = getZonedDateInfo(now, timezone);
  const isSaturdayToday = zonedToday.dayOfWeek === 6;

  const [view, setView] = useState<"today" | "week">("today");
  const [peekDay, setPeekDay] = useState<DayOfWeek | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [selectedSatDay, setSelectedSatDay] = useState<string>(
    saturdayFollowDay !== null ? String(saturdayFollowDay) : "",
  );
  const [satError, setSatError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, startDelete] = useTransition();
  const [isSavingSat, startSaveSat] = useTransition();

  const activeSatDay: DayOfWeek | null =
    selectedSatDay === "" ? null : (Number(selectedSatDay) as DayOfWeek);

  const summary = getCurrentAndNextClass(
    now,
    timezone,
    entries,
    overrides,
    isSaturdayToday ? activeSatDay : null,
  );

  const activeDayOfWeek: DayOfWeek = peekDay ?? summary.schedule.effectiveDayOfWeek;
  const isPeekingOtherDay =
    peekDay !== null && peekDay !== summary.schedule.effectiveDayOfWeek;

  const handleSaturdayChange = (value: string) => {
    setSelectedSatDay(value);
    setSatError(null);
    const parsed = value === "" ? null : Number(value);
    startSaveSat(async () => {
      const res = await saveSaturdayFollowDayAction(parsed);
      if (!res.ok) {
        setSatError(res.error ?? "Could not save Saturday schedule.");
        showToast(res.error ?? "Could not save Saturday schedule.", "error");
        return;
      }
      showToast(res.message ?? "Saturday schedule saved.", "ok");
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
      if (!res.ok) {
        setDeleteError(res.error ?? "Could not delete class.");
        showToast(res.error ?? "Could not delete class.", "error");
        return;
      }
      showToast(`Removed ${entry.subject}.`, "ok");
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

  const displayedDayEntries = isPeekingOtherDay
    ? entriesByDay.get(activeDayOfWeek) ?? []
    : summary.schedule.entries;

  const tzLabel = formatTimezoneLabel(summary.timezoneUsed, "short");
  const todayLabel = `${formatDayDateLabel(now, summary.timezoneUsed)} · ${tzLabel}`;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <h1 className="type-t2">Timetable</h1>
          <p className="type-t4">
            {isPeekingOtherDay ? (
              <>
                Peeking {DAY_NAMES[activeDayOfWeek]}{" "}
                <span className="font-mono text-xs text-[var(--text-muted)]">
                  · {tzLabel}
                </span>
              </>
            ) : (
              <span className="font-mono text-xs text-[var(--text-muted)]">
                {todayLabel}
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl
            ariaLabel="Timetable view"
            value={view}
            onChange={(next) => {
              setView(next);
              if (next === "week") setPeekDay(null);
            }}
            options={[
              { value: "today", label: "Today" },
              { value: "week", label: "Full week" },
            ]}
          />

          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-expanded={uploadOpen}
            onClick={() => setUploadOpen((prev) => !prev)}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{uploadOpen ? "Close upload" : "Upload timetable"}</span>
          </Button>
        </div>
      </div>

      {/* Upload panel (opened from header button) */}
      <TimetableUploadCard
        hasGeminiKey={hasGeminiKey}
        hasGroqKey={hasGroqKey}
        existingCount={entries.length}
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        hideHeaderToggle
      />

      {/* Quick Day Switcher pills */}
      {view === "today" ? (
        <div
          className="no-scrollbar scroll-fade-right scroll-fade-right-mobile-only flex items-center gap-1.5 overflow-x-auto pb-0.5"
          role="group"
          aria-label="Quick day switcher"
        >
          {DAY_PILLS.map((day) => {
            const isTodayPill = day === zonedToday.dayOfWeek;
            const selected = activeDayOfWeek === day;
            const count = (entriesByDay.get(day) ?? []).length;

            return (
              <button
                key={day}
                type="button"
                aria-pressed={selected}
                onClick={() => setPeekDay(day === zonedToday.dayOfWeek ? null : day)}
                className={cn(
                  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-all duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]",
                  selected
                    ? "border-[var(--cta-primary-bg)] bg-[var(--cta-primary-bg)] text-[var(--cta-primary-text)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]",
                )}
              >
                <span>{DAY_NAMES[day].slice(0, 3)}</span>
                {isTodayPill ? (
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      selected ? "bg-indigo-400" : "bg-[var(--accent)]",
                    )}
                    aria-label="today"
                  />
                ) : count > 0 ? (
                  <span
                    className={cn(
                      "font-mono text-[10px] tabular-nums",
                      selected ? "opacity-75" : "text-[var(--text-muted)]",
                    )}
                  >
                    {count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}

      {/* Saturday follow-day override */}
      {isSaturdayToday ? (
        <Card>
          <CardContent className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <label
                htmlFor="saturday-follow-day"
                className="text-[13px] font-semibold text-[var(--text-primary)]"
              >
                Saturday follows
              </label>
              <p className="text-xs text-[var(--text-muted)]">
                Pick which weekday repeats today.
              </p>
            </div>
            <div className="flex flex-col items-start gap-1 sm:items-end">
              <select
                id="saturday-follow-day"
                value={selectedSatDay}
                disabled={isSavingSat}
                onChange={(event) => handleSaturdayChange(event.target.value)}
                className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-3 text-xs font-medium text-[var(--text-primary)] sm:min-w-[160px]"
              >
                <option value="">No classes (off)</option>
                {WEEKDAYS_MON_FRI.map((day) => (
                  <option key={day} value={String(day)}>
                    {DAY_NAMES[day]}
                  </option>
                ))}
              </select>
              {satError ? (
                <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                  {satError}
                </p>
              ) : null}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {deleteError ? (
        <Alert variant="error">
          <p aria-live="polite">{deleteError}</p>
        </Alert>
      ) : null}

      {view === "today" ? (
        <div className="space-y-3">
          {!isPeekingOtherDay && summary.schedule.isHoliday ? (
            <Alert variant="ok">
              <p className="font-medium text-emerald-700 dark:text-emerald-400">
                Holiday · {summary.schedule.holidayLabel}
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                No classes scheduled today.
              </p>
            </Alert>
          ) : null}

          {!isPeekingOtherDay && summary.schedule.followWeekdayLabel ? (
            <Alert variant="info">
              <p className="font-medium text-[var(--accent)]">
                {summary.schedule.followWeekdayLabel}
              </p>
            </Alert>
          ) : null}

          {(!isPeekingOtherDay && summary.schedule.isHoliday) ||
          displayedDayEntries.length === 0 ? (
            <Card>
              <CardContent className="p-10 text-center">
                <p className="type-t3">
                  No classes on {DAY_NAMES[activeDayOfWeek]}
                </p>
                <p className="type-t4 mt-1">
                  {entries.length === 0
                    ? "Use Upload timetable above to add your schedule."
                    : "Enjoy the free day."}
                </p>
              </CardContent>
            </Card>
          ) : (
            /* Vertical Timeline Rail */
            <div className="relative space-y-3 pl-5 before:absolute before:top-3 before:bottom-3 before:left-[7px] before:w-px before:bg-[var(--border-subtle)] sm:pl-6">
              {displayedDayEntries.map((entry) => {
                const isCurrent =
                  !isPeekingOtherDay && summary.current?.id === entry.id;
                const isNext =
                  !isPeekingOtherDay &&
                  !isCurrent &&
                  summary.next?.id === entry.id;
                const duration = getDurationMinutes(
                  entry.start_time,
                  entry.end_time,
                );
                const tallLab = entry.is_lab || duration >= 90;
                const stripeClass = getCourseStripeClass(
                  entry.course_code ?? entry.subject,
                );

                return (
                  <div key={entry.id} className="group relative">
                    {/* Timeline node dot */}
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute top-6 -left-[18px] h-2.5 w-2.5 rounded-full border-2 border-[var(--bg-canvas)] sm:-left-[22px]",
                        isCurrent
                          ? "bg-[var(--accent)] ring-4 ring-indigo-500/20"
                          : isNext
                            ? "bg-[var(--text-primary)]"
                            : "bg-[var(--border-hover)]",
                      )}
                    />

                    <div
                      className={cn(
                        "surface-card flex flex-col justify-between gap-2 rounded-xl border-l-[3px] p-4 transition-all duration-150 sm:flex-row sm:items-start",
                        stripeClass,
                        isCurrent &&
                          "border-[var(--accent)]/40 ring-1 ring-[var(--accent)]/20",
                        tallLab && "min-h-[112px]",
                      )}
                    >
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="type-t6 text-[var(--text-muted)]">
                            {formatTimeRange(entry.start_time, entry.end_time)}
                          </span>
                          {isCurrent ? (
                            <Badge variant="accent">
                              <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
                              Live now
                            </Badge>
                          ) : null}
                          {isNext ? <Badge variant="neutral">Up next</Badge> : null}
                          {entry.is_lab ? (
                            <Badge variant="warning">Lab</Badge>
                          ) : null}
                        </div>

                        <p className="type-t3 break-words text-base">
                          {entry.subject}
                        </p>

                        <div className="type-t6 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)]">
                          {entry.course_code ? (
                            <span translate="no">{entry.course_code}</span>
                          ) : null}
                          {entry.room ? <span>Room {entry.room}</span> : null}
                          {entry.teacher ? (
                            <span className="font-sans text-[var(--text-secondary)]">
                              {entry.teacher}
                            </span>
                          ) : null}
                        </div>

                        {isCurrent ? (
                          <div className="max-w-sm pt-1">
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
                        size="icon"
                        disabled={isDeleting}
                        aria-label={`Delete ${entry.subject}`}
                        onClick={() => handleDeleteEntry(entry)}
                        className="hover-reveal-action self-start text-[var(--text-muted)] hover:text-rose-600 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Full week view */
        <div className="space-y-6">
          {entries.length === 0 ? (
            <Card>
              <CardContent className="p-10 text-center">
                <p className="type-t3">No classes yet</p>
                <p className="type-t4 mt-1">
                  Use Upload timetable above to add your week.
                </p>
              </CardContent>
            </Card>
          ) : (
            WEEKDAY_ORDER.map((day) => {
              const dayRows = entriesByDay.get(day) ?? [];
              if (dayRows.length === 0) return null;
              const isRepeatedSat =
                day === 6 && isSaturdayToday && activeSatDay !== null;

              return (
                <section key={day} className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="type-t5">{DAY_NAMES[day]}</h2>
                    {isRepeatedSat ? (
                      <Badge variant="accent">
                        Repeats {DAY_NAMES[activeSatDay]}
                      </Badge>
                    ) : null}
                  </div>
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                    {dayRows.map((entry) => (
                      <div
                        key={`${day}-${entry.id}`}
                        className={cn(
                          "group surface-card flex items-start justify-between gap-3 rounded-xl border-l-[3px] px-4 py-3",
                          getCourseStripeClass(entry.course_code ?? entry.subject),
                          entry.is_lab && "min-h-[84px]",
                        )}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="type-t6 text-[11px] text-[var(--text-muted)]">
                              {formatTimeRange(entry.start_time, entry.end_time)}
                            </span>
                            {entry.is_lab ? (
                              <Badge variant="warning">Lab</Badge>
                            ) : null}
                          </div>
                          <p className="type-t3 break-words">{entry.subject}</p>
                          <p className="type-t6 truncate text-[11px] text-[var(--text-muted)]">
                            {[entry.course_code, entry.room ? `Room ${entry.room}` : null, entry.teacher]
                              .filter(Boolean)
                              .join(" · ") || "No extra details"}
                          </p>
                        </div>

                        {!isRepeatedSat ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={isDeleting}
                            aria-label={`Delete ${entry.subject}`}
                            onClick={() => handleDeleteEntry(entry)}
                            className="hover-reveal-action shrink-0 text-[var(--text-muted)] hover:text-rose-600 dark:hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </section>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
