import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const alertVariants = cva("rounded-xl border px-4 py-3 text-[13px] leading-relaxed", {
  variants: {
    variant: {
      info: "border-indigo-200 bg-indigo-50/70 text-[var(--text-primary)] dark:border-indigo-500/25 dark:bg-indigo-500/10",
      ok: "border-emerald-200 bg-emerald-50/70 text-[var(--text-primary)] dark:border-emerald-500/25 dark:bg-emerald-500/10",
      warning:
        "border-amber-200 bg-amber-50/75 text-[var(--text-primary)] dark:border-amber-500/25 dark:bg-amber-500/10",
      error:
        "border-rose-200 bg-rose-50/80 text-[var(--text-primary)] dark:border-rose-500/25 dark:bg-rose-500/10",
    },
  },
  defaultVariants: {
    variant: "info",
  },
});

export interface AlertProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof alertVariants> {}

export function Alert({ className, variant, ...props }: AlertProps) {
  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={cn(alertVariants({ variant, className }))}
      {...props}
    />
  );
}
