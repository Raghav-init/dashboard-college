export default function DashboardLoading() {
  return (
    <div
      className="space-y-8"
      aria-busy="true"
      aria-label="Loading page…"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <div className="skeleton-shimmer h-8 w-52 rounded-lg" />
          <div className="skeleton-shimmer h-4 w-40 rounded-md" />
        </div>
        <div className="skeleton-shimmer h-10 w-36 rounded-lg" />
      </div>

      <div className="grid gap-4 md:grid-cols-12">
        <div className="skeleton-shimmer h-40 rounded-xl border border-[var(--border-subtle)] md:col-span-5" />
        <div className="skeleton-shimmer h-40 rounded-xl border border-[var(--border-subtle)] md:col-span-3" />
        <div className="skeleton-shimmer h-40 rounded-xl border border-[var(--border-subtle)] md:col-span-4" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="skeleton-shimmer h-28 rounded-xl border border-[var(--border-subtle)]" />
        <div className="skeleton-shimmer h-28 rounded-xl border border-[var(--border-subtle)]" />
        <div className="skeleton-shimmer h-28 rounded-xl border border-[var(--border-subtle)]" />
        <div className="skeleton-shimmer h-28 rounded-xl border border-[var(--border-subtle)]" />
        <div className="skeleton-shimmer h-28 rounded-xl border border-[var(--border-subtle)]" />
        <div className="skeleton-shimmer h-28 rounded-xl border border-[var(--border-subtle)]" />
      </div>
    </div>
  );
}
