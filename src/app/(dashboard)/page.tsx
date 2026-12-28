import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { LiveClassProgress } from "@/features/home/components/live-class-progress";
import { LiveClock } from "@/features/home/components/live-clock";
import { DASHBOARD_SECTIONS } from "@/features/home/sections";
import { formatMailDate, getDateStringInTimezone } from "@/features/mails/logic";
import { getCourseStripeClass } from "@/features/timetable/colors";
import { formatTimeRange } from "@/features/timetable/logic";
import { loadHomeOverviewData } from "@/features/timetable/queries";
import { buildUpcomingDeadlines } from "@/features/todo/logic";
import { WeatherCardClient } from "@/features/weather/components/weather-card-client";
import { loadWeatherForLocation } from "@/features/weather/queries";
import type { WeatherLocationInput } from "@/features/weather/types";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

async function WeatherSlot({ location }: { location: WeatherLocationInput }) {
  const weatherResult = await loadWeatherForLocation(location);
  return <WeatherCardClient location={location} initialResult={weatherResult} />;
}

async function DeadlinesSlot({ timezone }: { timezone: string | null }) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return (
      <div className="min-w-0 space-y-1.5 p-4 sm:p-5">
        <p className="text-xs font-medium text-ink-muted">Upcoming deadlines</p>
        <p className="text-base font-semibold text-ink">Unavailable</p>
      </div>
    );
  }

  const todayStr = getDateStringInTimezone(new Date(), timezone);
  const [todosRes, mailRes, examsRes] = await Promise.all([
    supabase
      .from("todos")
      .select("id, title, due_date, is_completed")
      .eq("is_completed", false)
      .not("due_date", "is", null)
      .order("due_date", { ascending: true })
      .limit(10),
    supabase
      .from("emails")
      .select("id, subject, deadline_date")
      .eq("is_hidden", false)
      .not("deadline_date", "is", null)
      .gte("deadline_date", todayStr)
      .order("deadline_date", { ascending: true })
      .limit(10),
    supabase
      .from("exams")
      .select("id, title, exam_date")
      .gte("exam_date", todayStr)
      .order("exam_date", { ascending: true })
      .limit(10),
  ]);

  const items = buildUpcomingDeadlines({
    todayStr,
    todos: (todosRes.error ? [] : todosRes.data ?? []) as Array<{
      id: string;
      title: string;
      due_date: string | null;
      is_completed: boolean;
    }>,
    mailDeadlines: (mailRes.error ? [] : mailRes.data ?? []) as Array<{
      id: string;
      subject: string;
      deadline_date: string;
    }>,
    exams: (examsRes.error ? [] : examsRes.data ?? []) as Array<{
      id: string;
      title: string;
      exam_date: string;
    }>,
    limit: 3,
  });

  return (
    <Link
      href="/deadlines"
      className="group flex h-full w-full min-w-0 flex-col justify-center space-y-2 p-4 transition-colors hover:bg-surface-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent sm:p-5"
    >
      <div className="flex min-w-0 items-center justify-between gap-2">
        <p className="truncate text-xs font-medium text-ink-muted">
          Upcoming deadlines
        </p>
        <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-accent group-hover:text-accent-hover">
          <span>View all</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </div>

      {items.length === 0 ? (
        <>
          <p className="text-base font-semibold text-ink">All caught up</p>
          <p className="text-xs leading-relaxed text-ink-muted">
            Check To-do, Exams, and Mail due dates by tab.
          </p>
        </>
      ) : (
        <ul className="min-w-0 space-y-1.5">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex min-w-0 items-center justify-between gap-3 text-xs"
            >
              <span className="min-w-0 flex-1 truncate font-medium text-ink">
                {item.title}
              </span>
              <span className="shrink-0 whitespace-nowrap text-ink-muted tabular-nums">
                {item.daysLeft === 0
                  ? "Today"
                  : item.daysLeft < 0
                    ? "Overdue"
                    : formatMailDate(item.date)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Link>
  );
}

function SlotSkeleton() {
  return (
    <div className="animate-pulse space-y-2 p-4 sm:p-5">
      <div className="h-3 w-24 rounded bg-surface-muted" />
      <div className="h-5 w-36 rounded bg-surface-muted" />
      <div className="h-3 w-28 rounded bg-surface-muted" />
    </div>
  );
}

export default async function HomePage() {
  const overview = await loadHomeOverviewData();
  const classSummary = overview.classSummary;
  const activeClassStripe = classSummary?.current
    ? getCourseStripeClass(
        classSummary.current.course_code ?? classSummary.current.subject,
      )
    : classSummary?.next
      ? getCourseStripeClass(
          classSummary.next.course_code ?? classSummary.next.subject,
        )
      : "";

  return (
    <div className="space-y-7 sm:space-y-8">
      <section className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <h1 className="text-balance text-2xl font-semibold tracking-[-0.025em] text-ink sm:text-3xl">
            Your desk
          </h1>
          <p className="text-sm text-ink-muted">
            Manage keys, city, and timezone in{" "}
            <Link
              href="/settings"
              className="font-medium text-accent underline-offset-2 hover:underline"
            >
              Settings
            </Link>
            .
          </p>
        </div>

        <LiveClock
          timezone={overview.timezone}
          locationLabel={overview.weatherLocation.label}
        />
      </section>

      {/* Unified Right Now hero band */}
      <section aria-labelledby="today-heading" className="space-y-2.5">
        <h2
          id="today-heading"
          className="scroll-mt-20 text-sm font-semibold text-ink"
        >
          Right now
        </h2>
        <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-xs dark:shadow-none">
          <div className="grid grid-cols-1 divide-y divide-line md:grid-cols-12 md:divide-x md:divide-y-0">
            {/* Primary focal block: Current / next class */}
            <Link
              href="/timetable"
              className={`group flex min-w-0 flex-col justify-center space-y-2 p-4 transition-colors hover:bg-surface-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent sm:p-5 md:col-span-5 ${activeClassStripe ? `border-l-4 ${activeClassStripe}` : ""}`}
            >
              <div className="flex min-w-0 items-center justify-between gap-2">
                <p className="truncate text-xs font-medium text-ink-muted">
                  Current &amp; next class
                </p>
                <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-accent group-hover:text-accent-hover">
                  <span>Schedule</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>

              {overview.timetableMissingMigration ? (
                <>
                  <p className="text-base font-semibold text-ink">
                    Migration needed
                  </p>
                  <p className="text-xs leading-relaxed text-ink-muted">
                    Run 0003_stage2_timetable.sql in Supabase SQL Editor.
                  </p>
                </>
              ) : !overview.hasAnyEntries ? (
                <>
                  <p className="text-base font-semibold text-ink">
                    No timetable yet
                  </p>
                  <p className="text-xs leading-relaxed text-ink-muted">
                    Upload your classes in Timetable to track today&apos;s room.
                  </p>
                </>
              ) : classSummary?.schedule.isHoliday ? (
                <>
                  <p className="text-lg font-semibold text-ok">Holiday today</p>
                  <p className="text-xs leading-relaxed text-ink-muted">
                    {classSummary.schedule.holidayLabel}
                  </p>
                </>
              ) : classSummary?.current ? (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="accent">Now</Badge>
                    <p className="min-w-0 truncate text-lg font-semibold tracking-tight text-ink">
                      {classSummary.current.subject}
                    </p>
                  </div>
                  <p className="text-xs text-ink-muted tabular-nums">
                    {formatTimeRange(
                      classSummary.current.start_time,
                      classSummary.current.end_time,
                    )}
                    {classSummary.current.room
                      ? `, Room ${classSummary.current.room}`
                      : ""}
                  </p>
                  <LiveClassProgress
                    startTime={classSummary.current.start_time}
                    endTime={classSummary.current.end_time}
                    timezone={overview.timezone}
                    initialNowMinutes={classSummary.nowMinutes}
                  />
                  {classSummary.next ? (
                    <p className="text-xs text-ink-muted">
                      Next: {classSummary.next.subject} (
                      {formatTimeRange(
                        classSummary.next.start_time,
                        classSummary.next.end_time,
                      )}
                      )
                    </p>
                  ) : null}
                </>
              ) : classSummary?.next ? (
                <>
                  <p className="text-lg font-semibold tracking-tight text-ink">
                    {classSummary.next.subject}
                  </p>
                  <p className="text-xs text-ink-muted tabular-nums">
                    Starts {formatTimeRange(
                      classSummary.next.start_time,
                      classSummary.next.end_time,
                    )}
                    {classSummary.next.room
                      ? `, Room ${classSummary.next.room}`
                      : ""}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-lg font-semibold text-ink">
                    Done for today
                  </p>
                  <p className="text-xs leading-relaxed text-ink-muted">
                    No more classes remaining today.
                  </p>
                </>
              )}
            </Link>

            <div className="min-w-0 md:col-span-3">
              <Suspense fallback={<SlotSkeleton />}>
                <WeatherSlot location={overview.weatherLocation} />
              </Suspense>
            </div>

            <div className="min-w-0 md:col-span-4">
              <Suspense fallback={<SlotSkeleton />}>
                <DeadlinesSlot timezone={overview.timezone} />
              </Suspense>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet hairline-divided section index */}
      <section aria-labelledby="sections-heading" className="space-y-2.5">
        <h2
          id="sections-heading"
          className="scroll-mt-20 text-sm font-semibold text-ink"
        >
          Workspace
        </h2>
        <nav
          aria-label="Dashboard sections"
          className="overflow-hidden rounded-2xl border border-line bg-surface"
        >
          <ul className="grid grid-cols-1 divide-y divide-line sm:grid-cols-2 sm:divide-y-0">
            {DASHBOARD_SECTIONS.map((section, idx) => {
              const Icon = section.icon;
              const isRightCol = idx % 2 === 1;
              const isTopRows = idx < DASHBOARD_SECTIONS.length - 2;
              return (
                <li
                  key={section.id}
                  className={[
                    "min-w-0",
                    isRightCol ? "sm:border-l sm:border-line" : "",
                    isTopRows ? "sm:border-b sm:border-line" : "",
                  ].join(" ")}
                >
                  <Link
                    href={section.href}
                    className="group flex min-h-[76px] items-center justify-between gap-3 px-4 py-4 transition-colors hover:bg-surface-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent sm:px-5"
                  >
                    <div className="flex min-w-0 items-start gap-3.5">
                      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent transition-colors group-hover:bg-accent-solid group-hover:text-white">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-semibold text-ink group-hover:text-accent">
                          {section.title}
                        </p>
                        <p className="line-clamp-2 text-xs leading-relaxed text-ink-muted">
                          {section.description}
                        </p>
                      </div>
                    </div>
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-ink-muted/70 transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </section>
    </div>
  );
}
