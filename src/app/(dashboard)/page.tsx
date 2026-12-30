import { Suspense } from "react";
import Link from "next/link";
import {
  BookOpenCheck,
  CalendarClock,
  CalendarDays,
  CheckSquare,
  ChevronRight,
  GitBranch,
  Mail,
} from "lucide-react";
import { SpotlightCard } from "@/components/spotlight-card";
import { Badge } from "@/components/ui/badge";
import { LiveClassProgress } from "@/features/home/components/live-class-progress";
import { HomeHeaderGreeting } from "@/features/home/components/live-clock";
import { loadHomePageData } from "@/features/home/queries";
import { getDateStringInTimezone } from "@/features/mails/logic";
import { getCourseStripeClass } from "@/features/timetable/colors";
import { DAY_NAMES, formatTimeRange } from "@/features/timetable/logic";
import { buildUpcomingDeadlines } from "@/features/todo/logic";
import { WeatherCardClient } from "@/features/weather/components/weather-card-client";
import { loadWeatherForLocation } from "@/features/weather/queries";
import type { WeatherLocationInput } from "@/features/weather/types";
import { cleanSubjectDisplay } from "@/lib/display-format";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getCompactDueLabel, getUrgencyBadgeClass } from "@/lib/urgency";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

async function WeatherSlot({ location }: { location: WeatherLocationInput }) {
  const weatherResult = await loadWeatherForLocation(location);
  return <WeatherCardClient location={location} initialResult={weatherResult} />;
}

async function DeadlinesSlot({ timezone }: { timezone: string | null }) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return (
      <div className="flex h-full min-w-0 flex-col justify-between gap-2 p-5">
        <p className="type-t5">Upcoming deadlines</p>
        <p className="type-t3">Unavailable</p>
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
      className="group flex h-full w-full min-w-0 flex-col justify-between gap-3 p-5 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent)]"
    >
      <div className="flex min-w-0 items-center justify-between gap-2">
        <p className="type-t5">Upcoming deadlines</p>
        <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-[var(--accent)] group-hover:underline">
          <span>View all</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </div>

      {items.length === 0 ? (
        <div className="space-y-1">
          <p className="type-t3">All caught up</p>
          <p className="type-t4">No upcoming due dates.</p>
        </div>
      ) : (
        <ul className="min-w-0 space-y-2.5">
          {items.map((item) => {
            const displayTitle = cleanSubjectDisplay(item.title);
            return (
              <li
                key={item.id}
                className="flex min-w-0 items-start justify-between gap-3"
              >
                <span
                  title={item.title}
                  className="line-clamp-2 min-w-0 flex-1 text-[13px] font-medium leading-snug text-[var(--text-primary)]"
                >
                  {displayTitle}
                </span>
                <span
                  className={cn(
                    "type-t6 shrink-0 rounded-md border px-2 py-0.5 text-[11px] whitespace-nowrap",
                    getUrgencyBadgeClass(item.daysLeft),
                  )}
                >
                  {getCompactDueLabel(item.daysLeft)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Link>
  );
}

function SlotSkeleton() {
  return (
    <div className="space-y-3 p-5">
      <div className="skeleton-shimmer h-3 w-24 rounded" />
      <div className="skeleton-shimmer h-7 w-28 rounded-lg" />
      <div className="skeleton-shimmer h-3.5 w-36 rounded" />
    </div>
  );
}

export default async function HomePage() {
  const overview = await loadHomePageData();
  const classSummary = overview.classSummary;
  const activeClass = classSummary?.current ?? classSummary?.next ?? null;
  const fallbackTomorrow = overview.tomorrowFirstClass;

  const heroStripe = activeClass
    ? getCourseStripeClass(activeClass.course_code ?? activeClass.subject)
    : fallbackTomorrow
      ? getCourseStripeClass(
          fallbackTomorrow.entry.course_code ?? fallbackTomorrow.entry.subject,
        )
      : "";

  const m = overview.metrics;

  const workspaceTiles = [
    {
      href: "/timetable",
      label: "Timetable",
      icon: CalendarDays,
      value: `${m.classesToday}`,
      sub: m.classesToday === 1 ? "class today" : "classes today",
    },
    {
      href: "/syllabus",
      label: "Syllabus",
      icon: BookOpenCheck,
      value: m.syllabusPercent !== null ? `${m.syllabusPercent}%` : "—",
      sub:
        m.syllabusUploadedCount > 0
          ? `${m.syllabusUploadedCount} uploaded`
          : "No syllabi yet",
    },
    {
      href: "/mails",
      label: "Mails",
      icon: Mail,
      value: `${m.unreadMails}`,
      sub: m.unreadMails === 1 ? "unread email" : "unread emails",
    },
    {
      href: "/todo",
      label: "To-do",
      icon: CheckSquare,
      value: `${m.openTodos}`,
      sub: m.openTodos === 1 ? "open task" : "open tasks",
    },
    {
      href: "/exams",
      label: "Exams",
      icon: CalendarClock,
      value: m.nextExamLabel ?? "—",
      sub: m.nextExamSublabel ?? "No upcoming exams",
    },
    {
      href: "/github",
      label: "GitHub",
      icon: GitBranch,
      value: m.githubConnected ? "Connected" : "Offline",
      sub: m.githubConnected ? "Token active" : "Add token in Settings",
      statusTone: m.githubConnected ? "emerald" : "neutral",
    },
  ] as const;

  return (
    <div className="space-y-8">
      <HomeHeaderGreeting
        timezone={overview.timezone}
        locationLabel={overview.weatherLocation.label}
      />

      {/* Right Now — Weighted Bento Grid */}
      <section aria-labelledby="today-heading" className="space-y-3">
        <h2 id="today-heading" className="type-t5 scroll-mt-20">
          Right now
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          {/* Hero Class Card (wider) */}
          <SpotlightCard
            className={cn(
              "md:col-span-5",
              heroStripe ? `border-l-[3px] ${heroStripe}` : "",
            )}
          >
            <Link
              href="/timetable"
              className="group flex h-full min-h-[164px] min-w-0 flex-col justify-between gap-3 p-5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <div className="flex min-w-0 items-center justify-between gap-2">
                <p className="type-t5">
                  {classSummary?.current
                    ? "Live now"
                    : classSummary?.next
                      ? "Next up"
                      : fallbackTomorrow
                        ? `${DAY_NAMES[fallbackTomorrow.dayOfWeek]}'s first class`
                        : "Schedule"}
                </p>
                <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-[var(--accent)] group-hover:underline">
                  <span>Timetable</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>

              {overview.timetableMissingMigration ? (
                <div className="space-y-1">
                  <p className="type-t3">Migration needed</p>
                  <p className="type-t4">
                    Run <code className="font-mono">0003_stage2_timetable.sql</code> in Supabase.
                  </p>
                </div>
              ) : !overview.hasAnyEntries ? (
                <div className="space-y-1">
                  <p className="type-t3">No timetable yet</p>
                  <p className="type-t4">Upload classes to track your day.</p>
                </div>
              ) : classSummary?.current ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="ok">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      Now
                    </Badge>
                    {classSummary.current.is_lab ? (
                      <Badge variant="warning">Lab</Badge>
                    ) : null}
                  </div>
                  <p className="truncate text-xl font-bold tracking-[-0.02em] text-[var(--text-primary)] sm:text-2xl">
                    {classSummary.current.subject}
                  </p>
                  <p className="type-t6 text-[var(--text-muted)]">
                    {formatTimeRange(
                      classSummary.current.start_time,
                      classSummary.current.end_time,
                    )}
                    {classSummary.current.room
                      ? ` · Room ${classSummary.current.room}`
                      : ""}
                  </p>
                  <LiveClassProgress
                    startTime={classSummary.current.start_time}
                    endTime={classSummary.current.end_time}
                    timezone={overview.timezone}
                    initialNowMinutes={classSummary.nowMinutes}
                  />
                </div>
              ) : classSummary?.next ? (
                <div className="space-y-1.5">
                  <p className="truncate text-xl font-bold tracking-[-0.02em] text-[var(--text-primary)] sm:text-2xl">
                    {classSummary.next.subject}
                  </p>
                  <p className="type-t6 text-[var(--text-muted)]">
                    {formatTimeRange(
                      classSummary.next.start_time,
                      classSummary.next.end_time,
                    )}
                    {classSummary.next.room
                      ? ` · Room ${classSummary.next.room}`
                      : ""}
                  </p>
                  {classSummary.next.course_code ? (
                    <Badge variant="neutral" translate="no">
                      {classSummary.next.course_code}
                    </Badge>
                  ) : null}
                </div>
              ) : fallbackTomorrow ? (
                <div className="space-y-1.5">
                  {classSummary?.schedule.isHoliday ? (
                    <Badge variant="ok">
                      Holiday · {classSummary.schedule.holidayLabel}
                    </Badge>
                  ) : null}
                  <p className="truncate text-xl font-bold tracking-[-0.02em] text-[var(--text-primary)] sm:text-2xl">
                    {fallbackTomorrow.entry.subject}
                  </p>
                  <p className="type-t6 text-[var(--text-muted)]">
                    {DAY_NAMES[fallbackTomorrow.dayOfWeek].slice(0, 3)} ·{" "}
                    {formatTimeRange(
                      fallbackTomorrow.entry.start_time,
                      fallbackTomorrow.entry.end_time,
                    )}
                    {fallbackTomorrow.entry.room
                      ? ` · Room ${fallbackTomorrow.entry.room}`
                      : ""}
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="type-t3">All clear</p>
                  <p className="type-t4">No upcoming classes scheduled.</p>
                </div>
              )}
            </Link>
          </SpotlightCard>

          {/* Compact Weather Card */}
          <SpotlightCard className="md:col-span-3">
            <Suspense fallback={<SlotSkeleton />}>
              <WeatherSlot location={overview.weatherLocation} />
            </Suspense>
          </SpotlightCard>

          {/* Upcoming Deadlines Card */}
          <SpotlightCard className="md:col-span-4">
            <Suspense fallback={<SlotSkeleton />}>
              <DeadlinesSlot timezone={overview.timezone} />
            </Suspense>
          </SpotlightCard>
        </div>
      </section>

      {/* Workspace — Live Metric Grid */}
      <section aria-labelledby="sections-heading" className="space-y-3">
        <h2 id="sections-heading" className="type-t5 scroll-mt-20">
          Workspace
        </h2>

        <nav aria-label="Workspace metrics">
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:gap-4">
            {workspaceTiles.map((tile) => {
              const Icon = tile.icon;
              const isGithubStatus = "statusTone" in tile;
              return (
                <li key={tile.href} className="min-w-0">
                  <SpotlightCard className="h-full">
                    <Link
                      href={tile.href}
                      className="group flex h-full min-h-[112px] flex-col justify-between gap-3 p-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent)] sm:p-5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
                          <Icon
                            className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-colors group-hover:text-[var(--accent)]"
                            aria-hidden="true"
                          />
                          <span className="truncate">{tile.label}</span>
                        </span>
                        <ChevronRight
                          className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[var(--text-primary)]"
                          aria-hidden="true"
                        />
                      </div>

                      <div className="min-w-0 space-y-1">
                        {isGithubStatus ? (
                          <div className="flex items-center gap-2">
                            <span
                              className={cn(
                                "h-2 w-2 shrink-0 rounded-full",
                                tile.statusTone === "emerald"
                                  ? "bg-emerald-500"
                                  : "bg-zinc-400 dark:bg-zinc-600",
                              )}
                            />
                            <p className="truncate text-lg font-semibold tracking-tight text-[var(--text-primary)] sm:text-xl">
                              {tile.value}
                            </p>
                          </div>
                        ) : (
                          <p className="type-t1 truncate">{tile.value}</p>
                        )}
                        <p className="truncate text-xs text-[var(--text-muted)]">
                          {tile.sub}
                        </p>
                      </div>
                    </Link>
                  </SpotlightCard>
                </li>
              );
            })}
          </ul>
        </nav>
      </section>
    </div>
  );
}
