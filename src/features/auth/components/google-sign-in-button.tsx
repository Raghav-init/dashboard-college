"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  signInWithGoogleAction,
  type GoogleSignInState,
} from "@/features/auth/actions";

const initialState: GoogleSignInState = {
  error: null,
};

interface GoogleSignInButtonProps {
  disabled?: boolean;
  initialError?: string | null;
}

export function GoogleSignInButton({
  disabled = false,
  initialError = null,
}: GoogleSignInButtonProps) {
  const [state, formAction, isPending] = useActionState(
    signInWithGoogleAction,
    initialState,
  );

  const errorMessage = state.error ?? initialError;

  return (
    <form action={formAction} className="space-y-4">
      {errorMessage ? (
        <Alert variant="error">
          <p className="font-medium text-danger">Sign-in failed</p>
          <p className="mt-1 text-ink-muted">{errorMessage}</p>
        </Alert>
      ) : null}

      <Button
        type="submit"
        size="lg"
        className="w-full"
        disabled={disabled || isPending}
      >
        <svg
          className="h-4 w-4 shrink-0"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            fill="currentColor"
            d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
          />
        </svg>
        <span>
          {isPending ? "Redirecting to Google…" : "Continue with Google"}
        </span>
      </Button>
    </form>
  );
}
