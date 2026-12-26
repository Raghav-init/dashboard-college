import { cache } from "react";
import type { AlertsLoadResult, AppAlert } from "@/features/alerts/types";
import { getMissingSupabaseEnvNames } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const loadActiveAlerts = cache(async (): Promise<AlertsLoadResult> => {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    const missing = getMissingSupabaseEnvNames();
    return {
      status: "error",
      title: "Supabase is not configured",
      message: `Add ${missing.join(", ")} to .env.local and restart the server.`,
    };
  }

  const { data, error } = await supabase
    .from("app_alerts")
    .select("id, kind, severity, title, message, is_resolved, created_at")
    .eq("is_resolved", false)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    const isMissingTable =
      error.code === "42P01" ||
      error.code === "PGRST205" ||
      error.message.toLowerCase().includes("app_alerts");

    return {
      status: "error",
      title: isMissingTable
        ? "Alerts table is missing"
        : "Could not load alerts",
      message: isMissingTable
        ? "Run supabase/migrations/0001_stage1_alerts.sql in your Supabase SQL Editor, then refresh this page."
        : "The database query for active alerts failed. Check your Supabase connection and try refreshing.",
    };
  }

  return {
    status: "ok",
    alerts: (data ?? []) as AppAlert[],
  };
});
