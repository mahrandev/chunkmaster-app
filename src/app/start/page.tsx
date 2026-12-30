import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, Headphones, Sparkles, Tv } from "lucide-react";
import { StartCampaignTracker } from "@/components/shared/start-campaign-tracker";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Start Learning Free | ابدأ مع ChunkMaster مجاناً",
  description:
    "Fast, lightweight welcome page for ChunkMaster: take the free 10-minute CEFR English level test (A1–B2), explore 4 interactive courses, and review vocabulary with FSRS.",
  alternates: { canonical: "/start" },
};

const HIGHLIGHTS = [
  {
    icon: BookOpen,
    titleEn: "3,600 Core Words",
    titleAr: "3,600 كلمة أساسية",
    descEn: "180 focused units with Arabic hints and smart FSRS review.",
    descAr: "180 وحدة منظمة بتلميحات عربية ومراجعة FSRS ذكية.",
  },
  {
    icon: Headphones,
    titleEn: "96 Listening Dialogues",
    titleAr: "96 حوار استماع",
    descEn: "Natural A1–B2 conversations with grammar-in-context pop-ups.",
    descAr: "محادثات طبيعية من A1 إلى B2 مع شرح القواعد في السياق.",
  },
  {
    icon: Tv,
    titleEn: "60 Shadowing Scenes",
    titleAr: "60 مشهد شادوينج",
    descEn: "Word-synced movie and animation clips for real speaking rhythm.",
    descAr: "مقاطع سينما وأنيميشن متزامنة لتقوية النطق والطلاقة.",
  },
] as const;

export default function StartLandingPage() {
  return (
    <main className="min-h-svh bg-background text-foreground px-4 py-12 sm:py-16">
      <StartCampaignTracker />
      <div className="max-w-3xl mx-auto space-y-10">
        <header className="text-center space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/25 bg-blue-500/10 px-3 py-1 text-xs font-semibold text-blue-600 dark:text-blue-400">
            <Sparkles className="size-3.5" />
            <span>ChunkMaster · Free A1–B2 English</span>
          </span>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
            Find your English level in 10 minutes
          </h1>
          <p className="text-base sm:text-lg text-muted-foreground max-w-xl mx-auto leading-relaxed" dir="rtl" lang="ar">
            اعرف مستواك الحقيقي في الإنجليزية مجاناً بدون تسجيل، وابدأ رحلتك عبر الكلمات والاستماع والقراءة والـ Shadowing بجدول مراجعة ذكي.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-3">
            <Link
              href="/tests?tab=placement"
              prefetch={false}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold px-6 py-3.5 text-sm shadow-sm transition-colors"
            >
              <span>Take Free Level Test</span>
              <ArrowRight className="size-4" />
            </Link>
            <Link
              href="/"
              prefetch={false}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-card hover:bg-muted font-semibold px-6 py-3.5 text-sm transition-colors"
            >
              <span>Explore Courses</span>
            </Link>
          </div>
        </header>

        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4" aria-label="Course highlights">
          {HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.titleEn}
                className="rounded-2xl border border-border bg-card p-5 space-y-2.5"
              >
                <div className="size-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <Icon className="size-5" />
                </div>
                <h2 className="text-sm font-bold">{item.titleEn}</h2>
                <p className="text-xs text-muted-foreground leading-relaxed">{item.descEn}</p>
                <p className="text-xs text-muted-foreground leading-relaxed" dir="rtl" lang="ar">
                  {item.descAr}
                </p>
              </div>
            );
          })}
        </section>

        <section className="rounded-2xl border border-border bg-muted/30 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="size-4 text-emerald-500" />
              No credit card required
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="size-4 text-emerald-500" />
              Guest-open placement test
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="size-4 text-emerald-500" />
              34 graded stories &amp; 3 documentary podcasts
            </span>
          </div>
          <p className="text-center text-xs text-muted-foreground">
            <Link href="/about" prefetch={false} className="underline underline-offset-4 hover:text-foreground">
              About ChunkMaster
            </Link>
            {" · "}
            <Link href="/privacy" prefetch={false} className="underline underline-offset-4 hover:text-foreground">
              Privacy
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
