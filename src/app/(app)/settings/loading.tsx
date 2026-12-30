import { Card, CardContent } from "@/components/ui/card";

export default function SettingsLoading() {
  return (
    <div className="space-y-6 animate-pulse" aria-hidden="true">
      {/* Title skeleton */}
      <div>
        <div className="h-8 bg-muted rounded w-36 mb-2" />
        <div className="h-4 bg-muted rounded w-64" />
      </div>

      {/* Profile Section skeleton */}
      <Card className="border-border bg-card">
        <CardContent className="p-5 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-muted" />
            <div className="space-y-1.5">
              <div className="h-4 bg-muted rounded w-28" />
              <div className="h-3 bg-muted rounded w-44" />
            </div>
          </div>
          <div className="h-9 bg-muted rounded w-24" />
        </CardContent>
      </Card>

      {/* Appearance Section skeleton */}
      <Card className="border-border bg-card">
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <div className="w-4.5 h-4.5 bg-muted rounded" />
            <div className="h-4 bg-muted rounded w-20" />
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-border pt-3">
            <div className="space-y-1.5">
              <div className="h-3.5 bg-muted rounded w-24" />
              <div className="h-3 bg-muted rounded w-52" />
            </div>
            <div className="h-9 bg-muted rounded w-28" />
          </div>
        </CardContent>
      </Card>

      {/* Language Section skeleton */}
      <Card className="border-border bg-card">
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <div className="w-4.5 h-4.5 bg-muted rounded" />
            <div className="h-4 bg-muted rounded w-20" />
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-border pt-3">
            <div className="space-y-1.5">
              <div className="h-3.5 bg-muted rounded w-28" />
              <div className="h-3 bg-muted rounded w-48" />
            </div>
            <div className="h-9 bg-muted rounded w-28" />
          </div>
        </CardContent>
      </Card>

      {/* Vocabulary Settings skeleton */}
      <Card className="border-border bg-card">
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <div className="w-4.5 h-4.5 bg-muted rounded" />
            <div className="h-4 bg-muted rounded w-32" />
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-border pt-3">
            <div className="space-y-1.5">
              <div className="h-3.5 bg-muted rounded w-24" />
              <div className="h-3 bg-muted rounded w-56" />
            </div>
            <div className="h-9 bg-muted rounded w-28" />
          </div>
        </CardContent>
      </Card>

      {/* Daily Reminders Section skeleton */}
      <Card className="border-border bg-card">
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <div className="w-4.5 h-4.5 bg-muted rounded" />
            <div className="h-4 bg-muted rounded w-24" />
          </div>
          <div className="space-y-4 border-t border-border pt-3">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="h-3.5 bg-muted rounded w-28" />
                <div className="h-3 bg-muted rounded w-60" />
              </div>
              <div className="h-6 w-10 bg-muted rounded-full" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Data Management Section skeleton */}
      <Card className="border-border bg-card">
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <div className="w-4.5 h-4.5 bg-muted rounded" />
            <div className="h-4 bg-muted rounded w-28" />
          </div>
          <div className="space-y-4 border-t border-border pt-3">
            <div className="space-y-1.5">
              <div className="h-3 bg-muted rounded w-full" />
              <div className="h-3 bg-muted rounded w-5/6" />
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <div className="h-9 bg-muted rounded flex-1" />
              <div className="h-9 bg-muted rounded flex-1" />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
