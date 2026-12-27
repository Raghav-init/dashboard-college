"use client";

import { useTransition } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/features/auth/actions";

export function SignOutButton() {
  const [isPending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={isPending}
      aria-label={isPending ? "Signing out…" : "Sign out"}
      className="h-9 px-2.5 sm:px-3"
      onClick={() => {
        startTransition(async () => {
          await signOutAction();
        });
      }}
    >
      <LogOut className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
      <span className="hidden sm:inline">
        {isPending ? "Signing out…" : "Sign out"}
      </span>
    </Button>
  );
}
