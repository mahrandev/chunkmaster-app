import { Card, CardContent } from "@/components/ui/card";

export default function WhatsNewLoading() {
  return (
    <div className="min-h-screen bg-transparent py-4 animate-pulse" aria-hidden="true">
      <div className="max-w-4xl mx-auto space-y-12">
        {/* Navigation & Header */}
        <div className="space-y-6">
          {/* Back link placeholder */}
          <div className="h-5 bg-muted rounded w-36" />

          {/* Header Box Card */}
          <Card className="relative p-6 sm:p-8 border border-border/80 bg-card/40 backdrop-blur-md overflow-hidden shadow-xl">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="space-y-3 flex-1 text-start">
                <div className="h-5 bg-muted rounded w-32" />
                <div className="h-8 bg-muted rounded w-48" />
                <div className="space-y-1.5 pt-1">
                  <div className="h-4 bg-muted rounded w-full" />
                  <div className="h-4 bg-muted rounded w-5/6" />
                </div>
              </div>
              <div className="size-14 bg-muted rounded-2xl shrink-0" />
            </div>
          </Card>
        </div>

        {/* Timeline updates list skeleton */}
        <div className="relative px-2 sm:px-6">
          {/* Vertical timeline center line */}
          <div className="absolute top-2 bottom-2 w-0.5 bg-muted/30 left-6 sm:left-10" />

          <div className="space-y-12">
            {Array.from({ length: 2 }).map((_, idx) => (
              <div key={idx} className="relative flex gap-6 sm:gap-10">
                {/* Timeline Node Dot */}
                <div className="absolute top-4 flex items-center justify-center size-8 sm:size-10 rounded-full border-2 border-border/80 bg-background z-10 left-2 sm:left-5">
                  <span className="size-2.5 sm:size-3 rounded-full bg-muted" />
                </div>

                {/* Content Card container */}
                <div className="w-full pl-12 sm:pl-16">
                  <Card className="border border-border/70 bg-card/50 backdrop-blur-md overflow-hidden">
                    <CardContent className="p-6 md:p-8 space-y-5 text-start">
                      {/* Card Header Row */}
                      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/40 pb-4">
                        <div className="flex items-center gap-2.5">
                          <div className="h-6 bg-muted rounded w-20" />
                          <div className="flex gap-1.5">
                            <div className="h-5 bg-muted rounded w-16" />
                            <div className="h-5 bg-muted rounded w-20" />
                          </div>
                        </div>
                        <div className="h-4 bg-muted rounded w-24" />
                      </div>

                      {/* Card Body */}
                      <div className="space-y-3">
                        <div className="h-6 bg-muted rounded w-48" />
                        <div className="space-y-1.5">
                          <div className="h-4 bg-muted rounded w-full" />
                          <div className="h-4 bg-muted rounded w-5/6" />
                        </div>
                      </div>

                      {/* Details list if available */}
                      <div className="pt-2 space-y-2">
                        {Array.from({ length: 2 }).map((_, dIdx) => (
                          <div key={dIdx} className="flex gap-2.5 items-start">
                            <div className="size-4 bg-muted rounded-full shrink-0" />
                            <div className="h-4 bg-muted rounded w-3/4" />
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
