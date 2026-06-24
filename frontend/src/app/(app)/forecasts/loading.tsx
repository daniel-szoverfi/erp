export default function ForecastsLoading() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="skeleton-glass h-8 w-48" />
        <div className="skeleton-glass h-4 w-56" />
      </div>
      <div className="skeleton-glass h-96 rounded-xl" />
    </div>
  )
}
