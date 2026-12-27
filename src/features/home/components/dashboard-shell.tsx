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
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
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
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex h-full flex-col justify-between gap-6 p-3">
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
                "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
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
                "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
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

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-accent-solid focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:outline-2 focus:outline-offset-2 focus:outline-accent"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur-sm">
        <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line-strong bg-surface text-ink hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            <Link
              href="/"
              className="inline-flex items-center gap-2.5 rounded-md font-semibold tracking-tight text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-solid text-white">
                <LayoutGrid className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-sm sm:text-base">College Dashboard</span>
            </Link>
          </div>

          <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <span
              translate="no"
              className="hidden max-w-[220px] truncate text-xs text-ink-muted sm:inline"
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
          <div className="sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto">
            <SidebarNav pathname={pathname} />
          </div>
        </aside>

        {/* Mobile slide-over drawer */}
        {mobileOpen ? (
          <div className="fixed inset-0 z-40 flex md:hidden">
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-ink/30 backdrop-blur-[1px]"
            />
            <aside
              role="dialog"
              aria-modal="true"
              aria-label="Navigation menu"
              className="relative z-10 flex h-full w-64 max-w-[80vw] flex-col border-r border-line bg-surface shadow-lg overscroll-contain"
            >
              <div className="flex h-14 items-center justify-between border-b border-line px-4">
                <span className="text-sm font-semibold text-ink">Sections</span>
                <button
                  type="button"
                  aria-label="Close navigation menu"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">
                <SidebarNav
                  pathname={pathname}
                  onNavigate={() => setMobileOpen(false)}
                />
              </div>
            </aside>
          </div>
        ) : null}

        <main
          id="main-content"
          className="mx-auto w-full max-w-5xl min-w-0 flex-1 px-4 py-6 sm:px-6 sm:py-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
