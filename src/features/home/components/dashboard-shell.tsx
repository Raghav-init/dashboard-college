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
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  X,
} from "lucide-react";
import { ProfilePopover } from "@/components/profile-popover";
import { QuickJump } from "@/components/quick-jump";
import { ToastProvider } from "@/components/toast-provider";
import type { NavCounts, QuickJumpSearchItem } from "@/features/shell/types";
import { cn } from "@/lib/utils";

interface DashboardShellProps {
  userEmail: string;
  alertsSlot?: React.ReactNode;
  navCounts?: NavCounts;
  searchItems?: QuickJumpSearchItem[];
  children: React.ReactNode;
}

const SIDEBAR_STORAGE_KEY = "cd-sidebar-collapsed";

type CountKey = keyof NavCounts;

const NAV_ITEMS: ReadonlyArray<{
  href: string;
  label: string;
  icon: typeof Home;
  countKey?: CountKey;
}> = [
  { href: "/", label: "Home", icon: Home },
  { href: "/timetable", label: "Timetable", icon: CalendarDays },
  { href: "/syllabus", label: "Syllabus", icon: BookOpenCheck },
  { href: "/mails", label: "Mails", icon: Mail, countKey: "unreadMails" },
  {
    href: "/deadlines",
    label: "Deadlines",
    icon: AlarmClock,
    countKey: "upcomingDeadlines",
  },
  { href: "/todo", label: "To-do", icon: CheckSquare, countKey: "openTodos" },
  { href: "/exams", label: "Exams", icon: CalendarClock },
  { href: "/github", label: "GitHub", icon: GitBranch },
];

const MOBILE_BOTTOM_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/timetable", label: "Class", icon: CalendarDays },
  { href: "/mails", label: "Mails", icon: Mail },
  { href: "/deadlines", label: "Due", icon: AlarmClock },
] as const;

function isRouteActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function SidebarNav({
  pathname,
  collapsed,
  navCounts,
  onToggleCollapse,
  onNavigate,
  onOpenJump,
}: {
  pathname: string;
  collapsed: boolean;
  navCounts: NavCounts;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
  onOpenJump: () => void;
}) {
  return (
    <div
      className={cn(
        "flex h-full flex-col justify-between gap-4 py-3",
        collapsed ? "px-2" : "px-3",
      )}
    >
      <div className="space-y-3">
        <button
          type="button"
          title={collapsed ? "Quick jump (Ctrl K)" : undefined}
          onClick={() => {
            onNavigate?.();
            onOpenJump();
          }}
          className={cn(
            "flex h-9 w-full items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 text-xs font-medium text-[var(--text-muted)] transition-colors hover:border-[var(--border-hover)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]",
            collapsed ? "justify-center px-0" : "justify-between gap-2 px-2.5",
          )}
        >
          <span className="flex min-w-0 items-center gap-2">
            <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {collapsed ? null : <span className="truncate">Quick jump…</span>}
          </span>
          {collapsed ? null : (
            <kbd className="hidden rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--text-muted)] md:inline">
              Ctrl&nbsp;K
            </kbd>
          )}
        </button>

        <nav aria-label="Main navigation" className="space-y-0.5">
          {!collapsed ? <p className="type-t5 px-2.5 pt-1 pb-1.5">Menu</p> : null}
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(pathname, item.href);
            const count = item.countKey ? navCounts[item.countKey] : 0;

            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                aria-current={active ? "page" : undefined}
                onClick={onNavigate}
                className={cn(
                  "group relative flex h-9 items-center rounded-lg text-[13px] font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]",
                  collapsed
                    ? "justify-center px-0"
                    : "justify-between gap-2 px-2.5",
                  active
                    ? "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/60 hover:text-[var(--text-primary)]",
                )}
              >
                {active ? (
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 bottom-1.5 left-0 w-0.5 rounded-full bg-[var(--accent)] transition-all duration-200"
                  />
                ) : null}

                <span
                  className={cn(
                    "flex min-w-0 items-center gap-2.5",
                    collapsed && "justify-center",
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors",
                      active
                        ? "text-[var(--accent)]"
                        : "text-[var(--text-muted)] group-hover:text-[var(--text-primary)]",
                    )}
                    aria-hidden="true"
                  />
                  {collapsed ? null : (
                    <span className="truncate">{item.label}</span>
                  )}
                </span>

                {!collapsed && count > 0 ? (
                  <span className="type-t6 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                    {count > 99 ? "99+" : count}
                  </span>
                ) : null}

                {collapsed && count > 0 ? (
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[var(--accent)]"
                  />
                ) : null}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-1 border-t border-[var(--border-subtle)] pt-3">
        <Link
          href="/settings"
          title={collapsed ? "Settings" : undefined}
          aria-current={isRouteActive(pathname, "/settings") ? "page" : undefined}
          onClick={onNavigate}
          className={cn(
            "group relative flex h-9 items-center rounded-lg text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]",
            collapsed ? "justify-center px-0" : "gap-2.5 px-2.5",
            isRouteActive(pathname, "/settings")
              ? "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
              : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/60 hover:text-[var(--text-primary)]",
          )}
        >
          <Settings
            className={cn(
              "h-4 w-4 shrink-0",
              isRouteActive(pathname, "/settings")
                ? "text-[var(--accent)]"
                : "text-[var(--text-muted)] group-hover:text-[var(--text-primary)]",
            )}
            aria-hidden="true"
          />
          {collapsed ? null : <span>Settings</span>}
        </Link>

        {onToggleCollapse ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={cn(
              "flex h-9 w-full items-center rounded-lg text-[13px] font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-elevated)]/60 hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]",
              collapsed ? "justify-center px-0" : "gap-2.5 px-2.5",
            )}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Collapse</span>
              </>
            )}
          </button>
        ) : null}

        {!collapsed ? (
          <p className="px-2.5 pt-2 font-mono text-[10px] text-[var(--text-muted)]/80">
            MIT Open Source
          </p>
        ) : null}
      </div>
    </div>
  );
}

const DEFAULT_COUNTS: NavCounts = {
  unreadMails: 0,
  upcomingDeadlines: 0,
  openTodos: 0,
};

export function DashboardShell({
  userEmail,
  alertsSlot,
  navCounts = DEFAULT_COUNTS,
  searchItems = [],
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [jumpOpen, setJumpOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  // Hydrate sidebar collapsed state from localStorage after mount to avoid hydration mismatch
  useEffect(() => {
    try {
      const saved = localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (saved === "1") {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setCollapsed(true);
      }
    } catch {
      // Ignore restricted storage modes
    }
  }, []);

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // Ignore restricted storage modes
      }
      return next;
    });
  };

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
      <div className="relative flex min-h-dvh flex-col overflow-x-clip bg-[var(--bg-canvas)]">
        {/* Architectural ambient background (fixed, non-scrolling, pointer-events-none) */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        >
          <div className="canvas-ambient absolute inset-0" />
          <div className="canvas-dots absolute inset-0" />
        </div>

        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[var(--cta-primary-bg)] focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-[var(--cta-primary-text)] focus:outline-2 focus:outline-offset-2 focus:outline-[var(--accent)]"
        >
          Skip to main content
        </a>

        <header className="pt-safe sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 backdrop-blur-md">
          <div className="px-safe flex h-14 items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                aria-label="Open navigation menu"
                aria-expanded={mobileOpen}
                onClick={() => setMobileOpen(true)}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition-colors hover:border-[var(--border-hover)] hover:bg-[var(--bg-elevated)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] md:hidden"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
              </button>

              <Link
                href="/"
                className="inline-flex min-w-0 items-center gap-2 rounded-md font-semibold tracking-tight text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] sm:gap-2.5"
              >
                <span className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--cta-primary-bg)] text-[var(--cta-primary-text)] sm:flex">
                  <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span className="truncate text-sm sm:hidden">Dashboard</span>
                <span className="hidden truncate text-[15px] sm:inline">
                  College Dashboard
                </span>
              </Link>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                aria-label="Search and quick jump"
                onClick={() => setJumpOpen(true)}
                className="hidden h-9 items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-2.5 text-xs text-[var(--text-muted)] transition-colors hover:border-[var(--border-hover)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] lg:inline-flex"
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Search…</span>
                <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px]">
                  Ctrl&nbsp;K
                </kbd>
              </button>
              {alertsSlot}
              <ProfilePopover userEmail={userEmail} />
            </div>
          </div>
        </header>

        <div className="relative z-10 flex flex-1">
          {/* Collapsible desktop sidebar (240px <-> 64px) */}
          <aside
            className={cn(
              "hidden shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-[width] duration-200 ease-out md:block",
              collapsed ? "w-16" : "w-60",
            )}
          >
            <div className="sticky top-14 h-[calc(100dvh-3.5rem)] overflow-y-auto overscroll-contain">
              <SidebarNav
                pathname={pathname}
                collapsed={collapsed}
                navCounts={navCounts}
                onToggleCollapse={toggleCollapse}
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
                className="fixed inset-0 bg-black/50 backdrop-blur-md"
              />
              <aside
                role="dialog"
                aria-modal="true"
                aria-label="Navigation menu"
                className="pb-safe pt-safe relative z-10 flex h-full w-68 max-w-[84vw] flex-col overscroll-contain border-r border-[var(--border-hover)] bg-[var(--bg-surface)]/95 shadow-2xl backdrop-blur-md"
              >
                <div className="flex h-14 items-center justify-between border-b border-[var(--border-subtle)] px-4">
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    Navigation
                  </span>
                  <button
                    type="button"
                    aria-label="Close navigation menu"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto overscroll-contain">
                  <SidebarNav
                    pathname={pathname}
                    collapsed={false}
                    navCounts={navCounts}
                    onNavigate={() => setMobileOpen(false)}
                    onOpenJump={() => setJumpOpen(true)}
                  />
                </div>
              </aside>
            </div>
          ) : null}

          <main
            id="main-content"
            className="mx-auto w-full max-w-7xl min-w-0 flex-1 px-4 py-6 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-8 lg:px-8 md:pb-12"
          >
            {children}
          </main>
        </div>

        {/* Mobile thumb-zone bottom navigation bar */}
        <nav
          aria-label="Mobile quick navigation"
          className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 backdrop-blur-md md:hidden"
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
                    "relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent)]",
                    active
                      ? "text-[var(--text-primary)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]",
                  )}
                >
                  {active ? (
                    <span
                      aria-hidden="true"
                      className="absolute top-0 right-5 left-5 h-0.5 rounded-full bg-[var(--accent)]"
                    />
                  ) : null}
                  <Icon
                    className={cn(
                      "h-5 w-5 shrink-0",
                      active && "text-[var(--accent)]",
                    )}
                    aria-hidden="true"
                  />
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
                "flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent)]",
                mobileOpen
                  ? "text-[var(--accent)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]",
              )}
            >
              <Menu className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>More</span>
            </button>
          </div>
        </nav>

        <QuickJump
          open={jumpOpen}
          onClose={() => setJumpOpen(false)}
          searchItems={searchItems}
        />
      </div>
    </ToastProvider>
  );
}
