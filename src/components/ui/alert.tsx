import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const alertVariants = cva("rounded-xl border px-4 py-3 text-sm", {
  variants: {
    variant: {
      info: "border-accent/20 bg-accent-soft text-ink",
      ok: "border-ok/20 bg-ok-soft text-ink",
      warning: "border-warning/30 bg-warning-soft text-ink",
      error: "border-danger/30 bg-danger-soft text-ink",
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
