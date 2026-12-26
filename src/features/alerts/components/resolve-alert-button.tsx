"use client";

import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { resolveAlertAction } from "@/features/alerts/actions";

interface ResolveAlertButtonProps {
  alertId: string;
}

export function ResolveAlertButton({ alertId }: ResolveAlertButtonProps) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex flex-col items-start gap-1 sm:items-end">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={isPending}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const result = await resolveAlertAction(alertId);
            if (!result.ok) {
              setError(result.error ?? "Failed to update alert.");
            }
          });
        }}
      >
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{isPending ? "Saving…" : "Mark resolved"}</span>
      </Button>
      {error ? (
        <p role="alert" aria-live="polite" className="text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
