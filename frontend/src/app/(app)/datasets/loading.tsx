export default function DatasetsLoading() {
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <div className="skeleton-glass h-8 w-32" />
        <div className="skeleton-glass h-4 w-64" />
      </div>
      <div className="skeleton-glass h-40 rounded-xl" />
      <div className="skeleton-glass h-1 w-full rounded-full" />
      <div className="skeleton-glass h-56 rounded-xl" />
    </div>
  )
}
