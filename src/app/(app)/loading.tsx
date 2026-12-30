import { Card, CardContent } from "@/components/ui/card";

export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse" aria-hidden="true">
      {/* Greeting Skeleton */}
      <div>
        <div className="h-8 bg-muted rounded w-48 mb-2" />
        <div className="h-4 bg-muted rounded w-64" />
      </div>

      {/* KPI Grid Skeleton */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <Card key={idx} className="border border-border/70 bg-card/60 backdrop-blur-md shadow-sm">
            <CardContent className="p-4 flex flex-col justify-between h-full min-h-[110px]">
              <div className="p-1.5 rounded-lg w-8 h-8 bg-muted" />
              <div className="mt-3 space-y-2">
                <div className="h-8 bg-muted rounded w-16" />
                <div className="h-3 bg-muted rounded w-24" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Leaderboard Card Skeleton */}
      <Card className="border border-border/70 bg-card/60 backdrop-blur-md shadow-sm">
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 bg-muted rounded-full" />
              <div className="h-5 bg-muted rounded w-32" />
            </div>
            <div className="h-8 bg-muted rounded-full w-48" />
          </div>
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="flex items-center justify-between p-2.5 rounded-xl border border-transparent">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-5 bg-muted rounded" />
                  <div className="h-8 w-8 bg-muted rounded-full" />
                  <div className="h-4 bg-muted rounded w-24" />
                </div>
                <div className="h-4 bg-muted rounded w-12" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Category Breakdown Skeleton */}
      <Card className="border border-border/70 bg-card/60 backdrop-blur-md shadow-sm">
        <CardContent className="pt-6">
          <div className="h-4 bg-muted rounded w-44 mb-6" />
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="space-y-2">
                <div className="flex justify-between">
                  <div className="h-3 bg-muted rounded w-16" />
                  <div className="h-3 bg-muted rounded w-28" />
                </div>
                <div className="h-1.5 bg-muted rounded w-full" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Annual Review Heatmap Skeleton */}
      <Card className="border border-border bg-card/60 backdrop-blur-md shadow-md">
        <CardContent className="p-5">
          <div className="h-4 bg-muted rounded w-40 mb-6" />
          <div className="h-28 bg-muted rounded w-full" />
        </CardContent>
      </Card>
    </div>
  );
}
