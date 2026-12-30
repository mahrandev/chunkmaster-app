export default function JourneyLoading() {
  return (
    <div className="space-y-7 max-w-6xl mx-auto pb-12 animate-pulse" aria-hidden="true">
      {/* Hero Card Skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl border border-border/60 bg-card p-6">
        <div className="flex items-start gap-4 flex-1">
          <div className="size-13 rounded-2xl bg-muted shrink-0" />
          <div className="space-y-2.5 flex-1">
            <div className="h-7 w-48 bg-muted rounded-lg" />
            <div className="h-4 w-3/4 max-w-lg bg-muted rounded" />
          </div>
        </div>
        <div className="flex gap-2">
          <div className="h-7 w-24 bg-muted rounded-full" />
          <div className="h-7 w-24 bg-muted rounded-full" />
        </div>
      </div>

      {/* Search Card Skeleton */}
      <div className="rounded-2xl border border-border/60 bg-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="h-4 w-40 bg-muted rounded" />
          <div className="h-3 w-64 bg-muted rounded" />
        </div>
        <div className="h-10 w-full sm:w-80 bg-muted rounded-xl" />
      </div>

      {/* 8 Track Cards Grid Skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {Array.from({ length: 8 }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-border/60 bg-card overflow-hidden"
          >
            <div className="h-1 w-full bg-muted" />
            <div className="p-5 space-y-4">
              <div className="flex items-start gap-3.5">
                <div className="size-11 rounded-2xl bg-muted shrink-0" />
                <div className="space-y-2 flex-1">
                  <div className="h-5 w-44 bg-muted rounded" />
                  <div className="h-3 w-28 bg-muted rounded" />
                </div>
              </div>
              <div className="h-3.5 w-full bg-muted rounded" />
              <div className="flex gap-1.5">
                <div className="h-5 w-20 bg-muted rounded-md" />
                <div className="h-5 w-20 bg-muted rounded-md" />
                <div className="h-5 w-20 bg-muted rounded-md" />
              </div>
              <div className="h-1.5 w-full bg-muted rounded-full" />
            </div>
            <div className="px-5 py-3 border-t border-border/40 bg-muted/20 flex justify-between">
              <div className="h-4 w-24 bg-muted rounded" />
              <div className="h-4 w-20 bg-muted rounded" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
