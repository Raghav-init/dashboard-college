"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface SpotlightCardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
}

/**
 * Interactive card wrapper with a subtle mouse-tracking border/surface sheen
 * in Dark Mode only. Light Mode remains crisp and solid.
 */
export function SpotlightCard({
  className,
  interactive = true,
  onMouseMove,
  children,
  ...props
}: SpotlightCardProps) {
  const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty(
      "--mouse-x",
      `${event.clientX - rect.left}px`,
    );
    event.currentTarget.style.setProperty(
      "--mouse-y",
      `${event.clientY - rect.top}px`,
    );
    onMouseMove?.(event);
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      className={cn(
        "surface-card spotlight-card rounded-xl text-[var(--text-primary)]",
        interactive && "surface-card-interactive",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
