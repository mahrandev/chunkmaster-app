import { Card, CardContent } from "@/components/ui/card";

export default function StudyLoading() {
  return (
    <div className="space-y-6 max-w-4xl mx-auto animate-pulse" aria-hidden="true">
      {/* Title & Subtitle Skeleton */}
      <div className="flex flex-col gap-1">
        <div className="h-9 bg-muted rounded w-48 mb-2" />
        <div className="h-4 bg-muted rounded w-96 max-w-full" />
      </div>

      {/* Main Setup Card Skeleton */}
      <Card className="border border-border/70 bg-card/60 backdrop-blur-md shadow-sm">
        <CardContent className="pt-6 space-y-6">
          {/* Category selection label */}
          <div className="space-y-3">
            <div className="h-3 bg-muted rounded w-20" />
            
            {/* Visual grid selection (3 placeholder categories) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="flex flex-col justify-between p-4 h-24 rounded-xl border border-border/40 bg-card/40"
                >
                  <div className="flex items-center justify-between w-full mb-3">
                    <div className="h-4 bg-muted rounded w-24" />
                    <div className="w-4 h-4 bg-muted rounded" />
                  </div>
                  <div className="flex items-center gap-2 mt-auto">
                    <div className="h-4 bg-muted rounded-full w-14" />
                    <div className="h-3 bg-muted rounded w-16" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Select fields layout */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="space-y-2">
              <div className="h-3 bg-muted rounded w-24" />
              <div className="h-10 bg-muted rounded w-full" />
            </div>

            <div className="space-y-2">
              <div className="h-3 bg-muted rounded w-24" />
              <div className="h-10 bg-muted rounded w-full" />
            </div>
          </div>

          {/* Action buttons footer */}
          <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-border/40">
            <div className="h-10 bg-muted rounded w-full sm:w-28" />
            <div className="h-10 bg-muted rounded w-full sm:w-32 sm:ms-auto" />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
