export function ProductCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-card border border-border bg-surface">
      <div className="aspect-square bg-skeleton" />
      <div className="space-y-2 p-3">
        <div className="h-4 w-3/4 rounded-control bg-skeleton" />
        <div className="h-4 w-1/2 rounded-control bg-skeleton" />
        <div className="h-5 w-1/3 rounded-control bg-skeleton" />
      </div>
    </div>
  )
}
