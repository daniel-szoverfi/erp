export default function DatasetDetailLoading() {
  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="skeleton-glass h-5 w-5 rounded" />
        <div className="space-y-2">
          <div className="skeleton-glass h-7 w-48" />
          <div className="skeleton-glass h-4 w-36" />
        </div>
      </div>
      {/* Columns */}
      <div className="skeleton-glass h-24 rounded-xl" />
      {/* Preview table */}
      <div className="skeleton-glass h-72 rounded-xl" />
      <div className="skeleton-glass h-1 w-full rounded-full" />
      {/* Append form */}
      <div className="skeleton-glass h-40 rounded-xl" />
      {/* Danger */}
      <div className="skeleton-glass h-24 rounded-xl" />
    </div>
  )
}
