export default function NewForecastLoading() {
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <div className="skeleton-glass h-8 w-40" />
        <div className="skeleton-glass h-4 w-72" />
      </div>
      <div className="skeleton-glass h-96 rounded-xl" />
    </div>
  )
}
