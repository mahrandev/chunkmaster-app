import { Card, CardContent } from "@/components/ui/card";

export default function CardsLoading() {
  return (
    <div className="space-y-6 animate-pulse" aria-hidden="true">
      {/* Header Skeleton */}
      <div className="flex justify-between items-center">
        <div>
          <div className="h-9 bg-muted rounded w-40 mb-2" />
          <div className="h-4 bg-muted rounded w-64" />
        </div>
      </div>

      {/* Controls Container Skeleton */}
      <div className="p-4 md:p-5 rounded-2xl border border-border/40 bg-card/50 backdrop-blur-md shadow-sm space-y-4">
        {/* Search bar + view buttons */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="h-10 bg-muted rounded flex-1" />
          <div className="h-10 bg-muted rounded w-20 shrink-0 self-end sm:self-auto" />
        </div>

        {/* 3 Select dropdowns */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div className="h-10 bg-muted rounded w-full" />
          <div className="h-10 bg-muted rounded w-full" />
          <div className="h-10 bg-muted rounded w-full" />
        </div>
      </div>

      {/* Grid View Cards Skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {Array.from({ length: 6 }).map((_, idx) => (
          <Card
            key={idx}
            className="border-border/60 bg-card flex flex-col justify-between overflow-hidden"
          >
            <CardContent className="p-5 space-y-4">
              {/* Card top section: title, status, thumbnail */}
              <div className="flex justify-between items-start gap-4">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="h-6 bg-muted rounded w-32" />
                    <div className="h-5 bg-muted rounded w-16" />
                  </div>
                  <div className="h-4 bg-muted rounded w-24" />
                </div>
                {/* Optional Image Thumbnail placeholder for 3 of the cards */}
                {idx % 2 === 0 && (
                  <div className="size-20 bg-muted rounded-xl shrink-0" />
                )}
              </div>

              {/* Meaning and Example */}
              <div className="space-y-3">
                <div className="h-4 bg-muted rounded w-full" />
                <div className="h-4 bg-muted rounded w-5/6" />
                
                {/* Example box placeholder */}
                <div className="border-l-2 border-muted/40 pl-3 py-1 space-y-1.5">
                  <div className="h-3.5 bg-muted rounded w-4/5" />
                </div>
              </div>

              {/* Badges */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                <div className="h-5 bg-muted rounded w-16" />
                <div className="h-5 bg-muted rounded w-20" />
              </div>
            </CardContent>

            {/* Footer Buttons */}
            <div className="border-t border-border bg-muted/30 px-5 py-3 flex justify-between items-center gap-2">
              <div className="flex gap-2">
                <div className="size-8 bg-muted rounded" />
                <div className="size-8 bg-muted rounded" />
              </div>
              <div className="flex gap-2">
                <div className="size-8 bg-muted rounded" />
                <div className="size-8 bg-muted rounded" />
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
