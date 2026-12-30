import Link from "next/link";
import { Award, BookOpen, Compass, FileText, Home } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

/**
 * Global App Router 404 page (Server Component).
 * Automatically receives <meta name="robots" content="noindex" /> from Next.js on 404 responses.
 */
export default function NotFound() {
  return (
    <main className="min-h-screen bg-background text-foreground flex items-center justify-center px-4 py-16">
      <Card className="w-full max-w-2xl border border-border/60 bg-card shadow-sm rounded-2xl overflow-hidden">
        <CardContent className="p-6 sm:p-10 space-y-6 text-center">
          <div className="mx-auto size-14 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center">
            <Compass className="size-7" aria-hidden="true" />
          </div>

          <div className="space-y-3">
            <Badge className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-none text-xs font-bold px-3 py-1">
              404 · Page Not Found
            </Badge>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
              الصفحة غير موجودة — Page Not Found
            </h1>
            <p
              dir="rtl"
              lang="ar"
              className="text-sm text-muted-foreground leading-relaxed max-w-lg mx-auto"
            >
              عذراً، الرابط الذي تحاول الوصول إليه غير متوفر أو تم نقله. يمكنك العودة للرئيسية أو
              تصفّح اختبار تحديد المستوى والقاموس والأدلة التعليمية.
            </p>
            <p
              dir="ltr"
              lang="en"
              className="text-xs sm:text-sm text-muted-foreground leading-relaxed max-w-lg mx-auto"
            >
              Sorry, the page you requested could not be found or has moved. Continue exploring
              ChunkMaster from the links below.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <Button
              asChild
              className="h-11 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs gap-2"
            >
              <Link href="/">
                <Home className="size-4" aria-hidden="true" />
                <span>الرئيسية / Home</span>
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="h-11 rounded-xl font-bold text-xs gap-2"
            >
              <Link href="/tests">
                <Award className="size-4 text-blue-500" aria-hidden="true" />
                <span>اختبار المستوى / CEFR Test</span>
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="h-11 rounded-xl font-semibold text-xs gap-2"
            >
              <Link prefetch={false} href="/dictionary">
                <BookOpen className="size-4 text-blue-500" aria-hidden="true" />
                <span>القاموس / Dictionary</span>
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="h-11 rounded-xl font-semibold text-xs gap-2"
            >
              <Link href="/blog">
                <FileText className="size-4 text-blue-500" aria-hidden="true" />
                <span>الأدلة والمقالات / Blog</span>
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
