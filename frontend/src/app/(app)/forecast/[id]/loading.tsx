export default function ForecastDetailLoading() {
  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="skeleton-glass h-5 w-5 rounded" />
        <div className="space-y-2">
          <div className="skeleton-glass h-7 w-56" />
          <div className="skeleton-glass h-4 w-48" />
        </div>
      </div>
      {/* Metric cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="skeleton-glass h-28 rounded-xl" />
        ))}
      </div>
      {/* Chart */}
      <div className="skeleton-glass h-80 rounded-xl" />
      {/* Upload actuals */}
      <div className="skeleton-glass h-36 rounded-xl" />
      {/* Run details */}
      <div className="skeleton-glass h-56 rounded-xl" />
    </div>
  )
}
