"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlarmClock,
  BookOpenCheck,
  CalendarClock,
  CalendarDays,
  CheckSquare,
  CornerDownLeft,
  GitBranch,
  Home,
  Mail,
  Monitor,
  Moon,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  X,
} from "lucide-react";
import type { QuickJumpSearchItem } from "@/features/shell/types";
import { setThemeMode, type ThemeMode } from "@/lib/theme";
import { cn } from "@/lib/utils";

interface CommandEntry {
  id: string;
  group: "Pages" | "Deadlines" | "Recent mails" | "Theme";
  label: string;
  note: string;
  icon: typeof Home;
  href?: string;
  themeMode?: ThemeMode;
}

const PAGE_ENTRIES: CommandEntry[] = [
  { id: "page-home", group: "Pages", href: "/", label: "Home", note: "Overview, next class, and weather", icon: Home },
  { id: "page-timetable", group: "Pages", href: "/timetable", label: "Timetable", note: "Today and full week classes", icon: CalendarDays },
  { id: "page-syllabus", group: "Pages", href: "/syllabus", label: "Syllabus", note: "Theory chapters and checklists", icon: BookOpenCheck },
  { id: "page-mails", group: "Pages", href: "/mails", label: "Mails", note: "Sorted inbox and filter rules", icon: Mail },
  { id: "page-deadlines", group: "Pages", href: "/deadlines", label: "Deadlines", note: "All due dates by source and tab", icon: AlarmClock },
  { id: "page-todo", group: "Pages", href: "/todo", label: "To-do", note: "Personal tasks and mail deadlines", icon: CheckSquare },
  { id: "page-exams", group: "Pages", href: "/exams", label: "Exams", note: "Countdowns and syllabus progress", icon: CalendarClock },
  { id: "page-github", group: "Pages", href: "/github", label: "GitHub", note: "Repos, commits, issues, and PRs", icon: GitBranch },
  { id: "page-settings", group: "Pages", href: "/settings", label: "Settings", note: "API keys, Gmail sync, location", icon: Settings },
  { id: "page-privacy", group: "Pages", href: "/privacy", label: "Privacy", note: "Data policy and account deletion", icon: ShieldCheck },
];

const THEME_ENTRIES: CommandEntry[] = [
  { id: "theme-light", group: "Theme", label: "Switch to Light mode", note: "Crisp Paper appearance", icon: Sun, themeMode: "light" },
  { id: "theme-dark", group: "Theme", label: "Switch to Dark mode", note: "Obsidian appearance", icon: Moon, themeMode: "dark" },
  { id: "theme-system", group: "Theme", label: "Use System theme", note: "Match device preference", icon: Monitor, themeMode: "system" },
];

interface QuickJumpProps {
  open: boolean;
  onClose: () => void;
  searchItems?: QuickJumpSearchItem[];
}

export function QuickJump({ open, onClose, searchItems = [] }: QuickJumpProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const dynamicEntries = useMemo<CommandEntry[]>(() => {
    return searchItems.map((item) => ({
      id: item.id,
      group: item.kind === "deadline" ? "Deadlines" : "Recent mails",
      label: item.title,
      note: item.subtitle,
      icon: item.kind === "deadline" ? AlarmClock : Mail,
      href: item.href,
    }));
  }, [searchItems]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return [...PAGE_ENTRIES, ...THEME_ENTRIES];
    }

    const pool = [...PAGE_ENTRIES, ...dynamicEntries, ...THEME_ENTRIES];
    return pool
      .filter(
        (item) =>
          item.label.toLowerCase().includes(normalized) ||
          item.note.toLowerCase().includes(normalized) ||
          item.group.toLowerCase().includes(normalized),
      )
      .slice(0, 18);
  }, [dynamicEntries, query]);

  const safeIndex =
    filtered.length === 0 ? 0 : Math.min(activeIndex, filtered.length - 1);

  const closePalette = useCallback(() => {
    setQuery("");
    setActiveIndex(0);
    onClose();
  }, [onClose]);

  const runEntry = useCallback(
    (entry: CommandEntry) => {
      closePalette();
      if (entry.themeMode) {
        setThemeMode(entry.themeMode);
        return;
      }
      if (entry.href) {
        router.push(entry.href);
      }
    },
    [closePalette, router],
  );

  useEffect(() => {
    if (!open) return;
    const isFinePointer = window.matchMedia("(pointer: fine)").matches;
    if (isFinePointer) {
      inputRef.current?.focus();
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closePalette();
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((prev) =>
          filtered.length === 0 ? 0 : (prev + 1) % filtered.length,
        );
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((prev) =>
          filtered.length === 0
            ? 0
            : (prev - 1 + filtered.length) % filtered.length,
        );
      } else if (event.key === "Enter" && filtered[safeIndex]) {
        event.preventDefault();
        runEntry(filtered[safeIndex]);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [closePalette, filtered, open, runEntry, safeIndex]);

  if (!open) return null;

  const grouped: Array<{ group: CommandEntry["group"]; items: Array<{ entry: CommandEntry; flatIndex: number }> }> = [];
  filtered.forEach((entry, flatIndex) => {
    const existing = grouped.find((g) => g.group === entry.group);
    if (existing) {
      existing.items.push({ entry, flatIndex });
    } else {
      grouped.push({ group: entry.group, items: [{ entry, flatIndex }] });
    }
  });

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center px-3 pt-[10dvh] sm:pt-[14dvh]">
      <button
        type="button"
        aria-label="Close command palette"
        onClick={closePalette}
        className="fixed inset-0 bg-black/50 backdrop-blur-md"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-[var(--border-hover)] bg-[var(--bg-surface)]/95 shadow-2xl backdrop-blur-md dark:shadow-black/70"
      >
        <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] px-4 py-3">
          <Search
            className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <label htmlFor="quick-jump-input" className="sr-only">
            Jump to pages, search emails, deadlines, or switch theme
          </label>
          <input
            ref={inputRef}
            id="quick-jump-input"
            type="text"
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            placeholder="Search pages, emails, deadlines, or theme…"
            className="w-full min-w-0 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus-visible:outline-none"
          />
          <kbd className="hidden rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--text-muted)] sm:inline">
            Esc
          </kbd>
          <button
            type="button"
            aria-label="Close command palette"
            onClick={closePalette}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[min(24rem,58dvh)] overflow-y-auto overscroll-contain p-2">
          {filtered.length === 0 ? (
            <p className="px-3 py-8 text-center text-[13px] text-[var(--text-muted)]">
              No matches for &ldquo;{query.trim()}&rdquo;.
            </p>
          ) : (
            grouped.map((section) => (
              <div key={section.group} className="mb-2 last:mb-0">
                <p className="type-t5 px-2.5 py-1.5">{section.group}</p>
                <ul className="space-y-0.5">
                  {section.items.map(({ entry, flatIndex }) => {
                    const Icon = entry.icon;
                    const isSelected = flatIndex === safeIndex;
                    return (
                      <li key={entry.id}>
                        <button
                          type="button"
                          onMouseEnter={() => setActiveIndex(flatIndex)}
                          onClick={() => runEntry(entry)}
                          className={cn(
                            "flex min-h-[42px] w-full items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]",
                            isSelected
                              ? "bg-[var(--accent-soft)] text-[var(--text-primary)]"
                              : "text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]",
                          )}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <span
                              className={cn(
                                "flex h-7 w-7 shrink-0 items-center justify-center rounded-md border",
                                isSelected
                                  ? "border-[var(--accent)]/30 bg-[var(--accent)] text-white"
                                  : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)]",
                              )}
                            >
                              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate text-[13px] font-medium text-[var(--text-primary)]">
                                {entry.label}
                              </span>
                              <span className="block truncate text-[11px] text-[var(--text-muted)]">
                                {entry.note}
                              </span>
                            </span>
                          </span>
                          {isSelected ? (
                            <CornerDownLeft
                              className="hidden h-3.5 w-3.5 shrink-0 text-[var(--accent)] sm:block"
                              aria-hidden="true"
                            />
                          ) : null}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
        </div>

        <div className="hidden items-center justify-between border-t border-[var(--border-subtle)] px-4 py-2 font-mono text-[11px] text-[var(--text-muted)] sm:flex">
          <span>↑↓ Navigate · Enter Select · Esc Close</span>
          <span>Ctrl K</span>
        </div>
      </div>
    </div>
  );
}
