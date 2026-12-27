import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Bell } from "lucide-react";
import { AlertsBellLoader } from "@/features/alerts/components/alerts-bell-loader";
import { DashboardShell } from "@/features/home/components/dashboard-shell";
import { getCurrentUser } from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

function AlertsBellFallback() {
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line-strong bg-surface text-ink-muted/60"
    >
      <Bell className="h-4 w-4" />
    </span>
  );
}

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  return (
    <DashboardShell
      userEmail={user.email ?? "Signed in"}
      alertsSlot={
        <Suspense fallback={<AlertsBellFallback />}>
          <AlertsBellLoader />
        </Suspense>
      }
    >
      {children}
    </DashboardShell>
  );
}
