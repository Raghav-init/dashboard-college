"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlarmClock,
  BookOpenCheck,
  CalendarClock,
  CalendarDays,
  CheckSquare,
  GitBranch,
  Home,
  LayoutGrid,
  Mail,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { QuickJump } from "@/components/quick-jump";
import { ThemeToggle } from "@/components/theme-toggle";
import { ToastProvider } from "@/components/toast-provider";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { cn } from "@/lib/utils";

interface DashboardShellProps {
  userEmail: string;
  alertsSlot?: React.ReactNode;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/timetable", label: "Timetable", icon: CalendarDays },
  { href: "/syllabus", label: "Syllabus", icon: BookOpenCheck },
  { href: "/mails", label: "Mails", icon: Mail },
  { href: "/deadlines", label: "Deadlines", icon: AlarmClock },
  { href: "/todo", label: "To-do", icon: CheckSquare },
  { href: "/exams", label: "Exams", icon: CalendarClock },
  { href: "/github", label: "GitHub", icon: GitBranch },
] as const;

const MOBILE_BOTTOM_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/timetable", label: "Class", icon: CalendarDays },
  { href: "/mails", label: "Mails", icon: Mail },
  { href: "/deadlines", label: "Due", icon: AlarmClock },
] as const;

const SECONDARY_ITEMS = [
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/privacy", label: "Privacy", icon: ShieldCheck },
] as const;

function isRouteActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function SidebarNav({
  pathname,
  onNavigate,
  onOpenJump,
}: {
  pathname: string;
  onNavigate?: () => void;
  onOpenJump: () => void;
}) {
  return (
    <div className="flex h-full flex-col justify-between gap-4 p-3">
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => {
            onNavigate?.();
            onOpenJump();
          }}
          className="flex min-h-[40px] w-full items-center justify-between gap-2 rounded-lg border border-line bg-canvas px-3 py-2 text-xs font-medium text-ink-muted transition-colors hover:border-line-strong hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <span className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Quick jump…</span>
          </span>
          <kbd className="hidden rounded border border-line bg-surface px-1.5 py-0.5 font-sans text-[10px] font-medium text-ink-muted md:inline">
            Ctrl&nbsp;K
          </kbd>
        </button>

        <nav aria-label="Main navigation" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                onClick={onNavigate}
                className={cn(
                  "flex min-h-[40px] items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                  active
                    ? "bg-accent-soft text-accent"
                    : "text-ink-muted hover:bg-surface-muted hover:text-ink",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-1 border-t border-line pt-3">
        <ThemeToggle variant="sidebar" />
        {SECONDARY_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isRouteActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              onClick={onNavigate}
              className={cn(
                "flex min-h-[40px] items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                active
                  ? "bg-accent-soft text-accent"
                  : "text-ink-muted hover:bg-surface-muted hover:text-ink",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
        <p className="px-3 pt-2 text-[11px] text-ink-muted/80">
          MIT Open Source
        </p>
      </div>
    </div>
  );
}

export function DashboardShell({
  userEmail,
  alertsSlot,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [jumpOpen, setJumpOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setMobileOpen(false);
        setJumpOpen((prev) => !prev);
      } else if (event.key === "Escape" && mobileOpen) {
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  return (
    <ToastProvider>
      <div className="flex min-h-dvh flex-col overflow-x-clip bg-canvas">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-accent-solid focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:outline-2 focus:outline-offset-2 focus:outline-accent"
        >
          Skip to main content
        </a>

        <header className="pt-safe sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur-sm">
          <div className="px-safe flex h-14 items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                aria-label="Open navigation menu"
                aria-expanded={mobileOpen}
                onClick={() => setMobileOpen(true)}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line-strong bg-surface text-ink hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:hidden"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
              </button>

              <Link
                href="/"
                className="inline-flex min-w-0 items-center gap-2 rounded-md font-semibold tracking-tight text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:gap-2.5"
              >
                <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-solid text-white sm:flex">
                  <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="truncate text-sm sm:hidden">Dashboard</span>
                <span className="hidden truncate text-base sm:inline">
                  College Dashboard
                </span>
              </Link>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
              <span
                translate="no"
                className="hidden max-w-[200px] truncate text-xs text-ink-muted lg:inline"
              >
                {userEmail}
              </span>
              {alertsSlot}
              <ThemeToggle variant="icon" />
              <SignOutButton />
            </div>
          </div>
        </header>

        <div className="flex flex-1">
          {/* Desktop persistent sidebar */}
          <aside className="hidden w-56 shrink-0 border-r border-line bg-surface md:block">
            <div className="sticky top-14 h-[calc(100dvh-3.5rem)] overflow-y-auto overscroll-contain">
              <SidebarNav
                pathname={pathname}
                onOpenJump={() => setJumpOpen(true)}
              />
            </div>
          </aside>

          {/* Mobile slide-over drawer */}
          {mobileOpen ? (
            <div className="fixed inset-0 z-40 flex md:hidden">
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileOpen(false)}
                className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
              />
              <aside
                role="dialog"
                aria-modal="true"
                aria-label="Navigation menu"
                className="pb-safe pt-safe relative z-10 flex h-full w-68 max-w-[82vw] flex-col overscroll-contain border-r border-line bg-surface shadow-xl"
              >
                <div className="flex h-14 items-center justify-between border-b border-line px-4">
                  <span className="text-sm font-semibold text-ink">
                    Sections
                  </span>
                  <button
                    type="button"
                    aria-label="Close navigation menu"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto overscroll-contain">
                  <SidebarNav
                    pathname={pathname}
                    onNavigate={() => setMobileOpen(false)}
                    onOpenJump={() => setJumpOpen(true)}
                  />
                </div>
              </aside>
            </div>
          ) : null}

          <main
            id="main-content"
            className="mx-auto w-full max-w-5xl min-w-0 flex-1 px-4 py-5 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-8 md:pb-10"
          >
            {children}
          </main>
        </div>

        {/* Mobile thumb-zone bottom navigation bar */}
        <nav
          aria-label="Mobile quick navigation"
          className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur-sm md:hidden"
        >
          <div className="grid h-16 grid-cols-5">
            {MOBILE_BOTTOM_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isRouteActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent",
                    active ? "text-accent" : "text-ink-muted hover:text-ink",
                  )}
                >
                  <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
            <button
              type="button"
              aria-label="More sections"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
              className={cn(
                "flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent",
                mobileOpen ? "text-accent" : "text-ink-muted hover:text-ink",
              )}
            >
              <Menu className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>More</span>
            </button>
          </div>
        </nav>

        <QuickJump open={jumpOpen} onClose={() => setJumpOpen(false)} />
      </div>
    </ToastProvider>
  );
}
