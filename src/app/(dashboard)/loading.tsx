export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading page…">
      <div className="space-y-2">
        <div className="h-7 w-44 rounded-lg bg-surface-muted" />
        <div className="h-4 w-72 max-w-full rounded-md bg-surface-muted" />
      </div>

      <div className="h-14 w-full rounded-xl border border-line bg-surface" />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="h-28 rounded-xl border border-line bg-surface" />
        <div className="h-28 rounded-xl border border-line bg-surface" />
        <div className="h-28 rounded-xl border border-line bg-surface" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="h-32 rounded-xl border border-line bg-surface" />
        <div className="h-32 rounded-xl border border-line bg-surface" />
        <div className="h-32 rounded-xl border border-line bg-surface" />
      </div>
    </div>
  );
}
