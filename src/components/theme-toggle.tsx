"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { setThemeMode, useThemeMode, type ThemeMode } from "@/lib/theme";
import { cn } from "@/lib/utils";

interface ThemeToggleProps {
  variant?: "icon" | "segmented";
  className?: string;
}

const MODE_OPTIONS: Array<{
  mode: ThemeMode;
  label: string;
  icon: typeof Sun;
}> = [
  { mode: "light", label: "Light", icon: Sun },
  { mode: "dark", label: "Dark", icon: Moon },
  { mode: "system", label: "System", icon: Monitor },
];

const NEXT_MODE: Record<ThemeMode, ThemeMode> = {
  light: "dark",
  dark: "system",
  system: "light",
};

export function ThemeToggle({ variant = "icon", className }: ThemeToggleProps) {
  const mode = useThemeMode();

  if (variant === "segmented") {
    return (
      <div
        role="group"
        aria-label="Color theme"
        className={cn(
          "grid grid-cols-3 gap-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5",
          className,
        )}
      >
        {MODE_OPTIONS.map((item) => {
          const Icon = item.icon;
          const active = mode === item.mode;
          return (
            <button
              key={item.mode}
              type="button"
              aria-pressed={active}
              onClick={() => setThemeMode(item.mode)}
              className={cn(
                "inline-flex h-7 items-center justify-center gap-1 rounded-md px-2 text-[11px] font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]",
                active
                  ? "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs dark:border-white/10 dark:shadow-none"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]",
              )}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  const ActiveIcon = mode === "dark" ? Moon : mode === "light" ? Sun : Monitor;
  const nextMode = NEXT_MODE[mode];
  const label = `Theme: ${mode}. Switch to ${nextMode}`;

  return (
    <button
      type="button"
      onClick={() => setThemeMode(nextMode)}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-all duration-150 hover:border-[var(--border-hover)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]",
        className,
      )}
    >
      <ActiveIcon className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}
