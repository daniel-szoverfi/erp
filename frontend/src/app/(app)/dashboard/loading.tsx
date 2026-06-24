export default function DashboardLoading() {
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <div className="skeleton-glass h-8 w-40" />
        <div className="skeleton-glass h-4 w-28" />
      </div>

      {/* Stat card skeletons */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="skeleton-glass h-28 rounded-xl" />
        ))}
      </div>

      {/* Table skeleton */}
      <div className="skeleton-glass h-64 rounded-xl" />
    </div>
  )
}
