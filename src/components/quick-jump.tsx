"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
  Search,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

const JUMP_ITEMS = [
  { href: "/", label: "Home", note: "Overview, live class, and weather", icon: Home },
  { href: "/timetable", label: "Timetable", note: "Today and full week classes", icon: CalendarDays },
  { href: "/syllabus", label: "Syllabus", note: "Theory chapters and checklists", icon: BookOpenCheck },
  { href: "/mails", label: "Mails", note: "Sorted inbox and filter rules", icon: Mail },
  { href: "/deadlines", label: "Deadlines", note: "All due dates by source and tab", icon: AlarmClock },
  { href: "/todo", label: "To-do", note: "Personal tasks and priorities", icon: CheckSquare },
  { href: "/exams", label: "Exams", note: "Countdowns and syllabus progress", icon: CalendarClock },
  { href: "/github", label: "GitHub", note: "Repos, commits, issues, and PRs", icon: GitBranch },
  { href: "/settings", label: "Settings", note: "API keys, city, timezone, sync", icon: Settings },
  { href: "/privacy", label: "Privacy", note: "Data policy and account deletion", icon: ShieldCheck },
] as const;

interface QuickJumpProps {
  open: boolean;
  onClose: () => void;
}

export function QuickJump({ open, onClose }: QuickJumpProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return JUMP_ITEMS;
    return JUMP_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(normalized) ||
        item.note.toLowerCase().includes(normalized),
    );
  }, [query]);

  const safeIndex =
    filtered.length === 0 ? 0 : Math.min(activeIndex, filtered.length - 1);

  useEffect(() => {
    if (!open) return;
    const isFinePointer = window.matchMedia("(pointer: fine)").matches;
    if (isFinePointer) {
      inputRef.current?.focus();
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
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
        const target = filtered[safeIndex].href;
        setQuery("");
        setActiveIndex(0);
        onClose();
        router.push(target);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [filtered, onClose, open, router, safeIndex]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center px-3 pt-[10dvh] sm:pt-[14dvh]">
      <button
        type="button"
        aria-label="Close quick jump"
        onClick={() => {
          setQuery("");
          setActiveIndex(0);
          onClose();
        }}
        className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick jump"
        className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-2xl dark:shadow-black/60"
      >
        <div className="flex items-center gap-2.5 border-b border-line px-4 py-3">
          <Search
            className="h-4 w-4 shrink-0 text-ink-muted"
            aria-hidden="true"
          />
          <label htmlFor="quick-jump-input" className="sr-only">
            Jump to a section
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
            placeholder="Jump to a section…"
            className="w-full min-w-0 bg-transparent text-sm text-ink placeholder:text-ink-muted/75 focus-visible:outline-none"
          />
          <button
            type="button"
            aria-label="Close quick jump"
            onClick={() => {
              setQuery("");
              setActiveIndex(0);
              onClose();
            }}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <ul className="max-h-[min(22rem,55dvh)] overflow-y-auto overscroll-contain p-2">
          {filtered.length === 0 ? (
            <li className="px-3 py-6 text-center text-sm text-ink-muted">
              No matching sections.
            </li>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === safeIndex;
              return (
                <li key={item.href}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      setQuery("");
                      setActiveIndex(0);
                      onClose();
                      router.push(item.href);
                    }}
                    className={cn(
                      "flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                      isSelected
                        ? "bg-accent-soft text-ink"
                        : "text-ink hover:bg-surface-muted",
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span
                        className={cn(
                          "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                          isSelected
                            ? "bg-accent-solid text-white"
                            : "bg-surface-muted text-ink-muted",
                        )}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-ink">
                          {item.label}
                        </span>
                        <span className="block truncate text-xs text-ink-muted">
                          {item.note}
                        </span>
                      </span>
                    </span>
                    {isSelected ? (
                      <CornerDownLeft
                        className="hidden h-3.5 w-3.5 shrink-0 text-accent sm:block"
                        aria-hidden="true"
                      />
                    ) : null}
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}
