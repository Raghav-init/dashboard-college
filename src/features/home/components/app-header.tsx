import Link from "next/link";
import { LayoutGrid } from "lucide-react";
import { SignOutButton } from "@/features/auth/components/sign-out-button";

interface AppHeaderProps {
  userEmail: string;
}

export function AppHeader({ userEmail }: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 rounded-md font-semibold tracking-tight text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-white">
            <LayoutGrid className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-sm sm:text-base">College Dashboard</span>
        </Link>

        <div className="flex items-center gap-3">
          <span className="hidden max-w-[220px] truncate text-xs text-ink-muted sm:inline">
            {userEmail}
          </span>
          <SignOutButton />
        </div>
      </div>
    </header>
  );
}
