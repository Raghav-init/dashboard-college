import Link from "next/link";
import { LayoutGrid, Settings } from "lucide-react";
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

        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <span
            translate="no"
            className="hidden max-w-[200px] truncate text-xs text-ink-muted md:inline"
          >
            {userEmail}
          </span>
          <Link
            href="/settings"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-2.5 text-xs font-medium text-ink transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Settings</span>
          </Link>
          <SignOutButton />
        </div>
      </div>
    </header>
  );
}
