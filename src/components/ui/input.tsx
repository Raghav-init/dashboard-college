import * as React from "react";
import { cn } from "@/lib/utils";

export function Input({
  className,
  type = "text",
  ...props
}: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      className={cn(
        "flex h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-3 py-1.5 text-[13px] text-[var(--text-primary)] transition-colors placeholder:text-[var(--text-muted)] hover:border-[var(--border-hover)] focus-visible:border-[var(--accent)] focus-visible:bg-[var(--bg-surface)] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[var(--accent)]/25 disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export function Label({
  className,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn("text-[13px] font-medium text-[var(--text-primary)]", className)}
      {...props}
    />
  );
}
