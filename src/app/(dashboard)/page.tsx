import { Suspense } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertsPanel } from "@/features/alerts/components/alerts-panel";
import { LiveClock } from "@/features/home/components/live-clock";
import { DASHBOARD_SECTIONS } from "@/features/home/sections";
import { formatMailDate, getDateStringInTimezone } from "@/features/mails/logic";
import { formatTimeRange } from "@/features/timetable/logic";
import { loadHomeOverviewData } from "@/features/timetable/queries";
import { buildUpcomingDeadlines } from "@/features/todo/logic";
import { loadWeatherForLocation } from "@/features/weather/queries";
import { WeatherCardClient } from "@/features/weather/components/weather-card-client";
import type { WeatherLocationInput } from "@/features/weather/types";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

async function WeatherCard({ location }: { location: WeatherLocationInput }) {
  const weatherResult = await loadWeatherForLocation(location);

  return <WeatherCardClient location={location} initialResult={weatherResult} />;
}

async function UpcomingDeadlinesCard({
  timezone,
}: {
  timezone: string | null;
}) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return (
      <Card className="bg-surface">
        <CardHeader className="space-y-1.5 p-4">
          <p className="text-xs font-medium text-ink-muted">
            Upcoming deadlines
          </p>
          <p className="text-base font-semibold text-ink">Unavailable</p>
        </CardHeader>
      </Card>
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
      className="block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <Card className="h-full bg-surface transition-colors hover:border-accent/40">
        <CardHeader className="space-y-2 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-ink-muted">
              Upcoming deadlines
            </p>
            <span className="text-xs font-medium text-accent">View all</span>
          </div>

          {items.length === 0 ? (
            <>
              <p className="text-base font-semibold text-ink">All caught up</p>
              <p className="text-xs leading-relaxed text-ink-muted">
                Open Deadlines to see To-do, Exams, and Mail due dates by tab.
              </p>
            </>
          ) : (
            <ul className="space-y-1.5">
              {items.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="truncate font-medium text-ink">
                    {item.title}
                  </span>
                  <span className="shrink-0 text-ink-muted tabular-nums">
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
        </CardHeader>
      </Card>
    </Link>
  );
}

function CardSkeleton() {
  return (
    <Card className="bg-surface">
      <CardHeader className="animate-pulse space-y-2 p-4">
        <div className="h-3 w-32 rounded bg-surface-muted" />
        <div className="h-5 w-40 rounded bg-surface-muted" />
        <div className="h-3 w-28 rounded bg-surface-muted" />
      </CardHeader>
    </Card>
  );
}

function AlertsSkeleton() {
  return (
    <section aria-labelledby="alerts-heading" className="space-y-2.5">
      <h2
        id="alerts-heading"
        className="scroll-mt-20 text-sm font-semibold text-ink"
      >
        Alerts
      </h2>
      <div className="h-11 w-full animate-pulse rounded-xl border border-line bg-surface" />
    </section>
  );
}

export default async function HomePage() {
  const overview = await loadHomeOverviewData();
  const classSummary = overview.classSummary;

  return (
    <div className="space-y-8">
      <section className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <h1 className="text-balance text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Your desk
          </h1>
          <p className="text-sm text-ink-muted">
            Personalize your API keys, city, and timezone in{" "}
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

      <Suspense fallback={<AlertsSkeleton />}>
        <AlertsPanel />
      </Suspense>

      <section aria-labelledby="today-heading" className="space-y-3">
        <h2
          id="today-heading"
          className="scroll-mt-20 text-sm font-semibold text-ink"
        >
          Today at a glance
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <Suspense fallback={<CardSkeleton />}>
            <WeatherCard location={overview.weatherLocation} />
          </Suspense>

          <Link
            href="/timetable"
            className="block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <Card className="h-full bg-surface transition-colors hover:border-accent/40">
              <CardHeader className="space-y-1.5 p-4">
                <p className="text-xs font-medium text-ink-muted">
                  Current &amp; next class
                </p>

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
                      Upload your classes in Timetable.
                    </p>
                  </>
                ) : classSummary?.schedule.isHoliday ? (
                  <>
                    <p className="text-base font-semibold text-ok">
                      Holiday today
                    </p>
                    <p className="text-xs leading-relaxed text-ink-muted">
                      {classSummary.schedule.holidayLabel}
                    </p>
                  </>
                ) : classSummary?.current ? (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="accent">Now</Badge>
                      <p className="truncate text-base font-semibold text-ink">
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
                    <p className="text-base font-semibold text-ink">
                      Next: {classSummary.next.subject}
                    </p>
                    <p className="text-xs text-ink-muted tabular-nums">
                      {formatTimeRange(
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
                    <p className="text-base font-semibold text-ink">
                      Done for today
                    </p>
                    <p className="text-xs leading-relaxed text-ink-muted">
                      No more classes remaining today.
                    </p>
                  </>
                )}
              </CardHeader>
            </Card>
          </Link>

          <Suspense fallback={<CardSkeleton />}>
            <UpcomingDeadlinesCard timezone={overview.timezone} />
          </Suspense>
        </div>
      </section>

      <section aria-labelledby="sections-heading" className="space-y-3">
        <h2
          id="sections-heading"
          className="scroll-mt-20 text-sm font-semibold text-ink"
        >
          Sections
        </h2>
        <nav aria-label="Dashboard sections">
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {DASHBOARD_SECTIONS.map((section) => {
              const Icon = section.icon;
              return (
                <li key={section.id}>
                  <Link
                    href={section.href}
                    className="group block h-full rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <Card className="h-full transition-colors group-hover:border-accent/40 group-hover:bg-surface">
                      <CardHeader className="space-y-2.5 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-soft text-accent">
                            <Icon className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <Badge variant="ok">Live</Badge>
                        </div>
                        <CardTitle className="text-base group-hover:text-accent">
                          {section.title}
                        </CardTitle>
                        <CardDescription className="text-xs leading-relaxed">
                          {section.description}
                        </CardDescription>
                      </CardHeader>
                    </Card>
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
