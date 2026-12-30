"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  ChevronDown,
  LogOut,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { signOutAction } from "@/features/auth/actions";
import { cn } from "@/lib/utils";

interface ProfilePopoverProps {
  userEmail: string;
}

function getInitials(email: string): string {
  const local = email.split("@")[0]?.trim() ?? "";
  if (!local) return "U";
  const parts = local.split(/[._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
  }
  return local.slice(0, 2).toUpperCase();
}

export function ProfilePopover({ userEmail }: ProfilePopoverProps) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  const initials = getInitials(userEmail);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label="Account menu"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-controls="profile-popover"
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "inline-flex h-9 items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs font-medium text-[var(--text-primary)] transition-all duration-150 hover:border-[var(--border-hover)] hover:bg-[var(--bg-elevated)] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]",
          open && "border-[var(--border-hover)] bg-[var(--bg-elevated)]",
        )}
      >
        <span
          translate="no"
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--bg-elevated)] font-mono text-[10px] font-semibold text-[var(--text-primary)] ring-1 ring-[var(--border-subtle)]"
        >
          {initials}
        </span>
        <span
          translate="no"
          className="hidden max-w-[140px] truncate text-[var(--text-secondary)] sm:inline"
        >
          {userEmail}
        </span>
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] transition-transform duration-150",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div
          id="profile-popover"
          role="menu"
          aria-label="Account menu"
          className="fixed inset-x-3 top-[calc(4rem+env(safe-area-inset-top))] z-50 rounded-xl border border-[var(--border-hover)] bg-[var(--bg-surface)]/95 p-2 shadow-xl backdrop-blur-md sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-64 dark:shadow-black/60"
        >
          <div className="border-b border-[var(--border-subtle)] px-2.5 pt-1.5 pb-2.5">
            <p className="type-t5 mb-1">Signed in</p>
            <p
              translate="no"
              title={userEmail}
              className="truncate text-[13px] font-medium text-[var(--text-primary)]"
            >
              {userEmail}
            </p>
          </div>

          <div className="border-b border-[var(--border-subtle)] px-1.5 py-2.5">
            <p className="type-t5 mb-1.5 px-1">Theme</p>
            <ThemeToggle variant="segmented" />
          </div>

          <div className="space-y-0.5 pt-1.5">
            <Link
              href="/settings"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Settings</span>
            </Link>

            <Link
              href="/privacy"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Privacy</span>
            </Link>
          </div>

          <div className="mt-1.5 border-t border-[var(--border-subtle)] pt-1.5">
            <button
              type="button"
              role="menuitem"
              disabled={isPending}
              onClick={() => {
                setOpen(false);
                startTransition(async () => {
                  await signOutAction();
                });
              }}
              className="flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium text-rose-600 transition-colors hover:bg-rose-50 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-500/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{isPending ? "Signing out…" : "Sign out"}</span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
