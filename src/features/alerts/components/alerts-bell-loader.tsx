import { AlertsBell } from "@/features/alerts/components/alerts-bell";
import { loadActiveAlerts } from "@/features/alerts/queries";

export async function AlertsBellLoader() {
  const result = await loadActiveAlerts();
  return <AlertsBell result={result} />;
}
