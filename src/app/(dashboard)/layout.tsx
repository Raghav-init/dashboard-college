import { redirect } from "next/navigation";
import { DashboardShell } from "@/features/home/components/dashboard-shell";
import { getCurrentUser } from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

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
    <DashboardShell userEmail={user.email ?? "Signed in"}>
      {children}
    </DashboardShell>
  );
}
