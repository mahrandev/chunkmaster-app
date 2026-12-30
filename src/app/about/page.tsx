import type { Metadata } from "next";
import Link from "next/link";
import { Award, BookOpen, Brain, CheckCircle2, Headphones, ShieldCheck, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { PublicPageShell } from "@/components/shared/public-page-shell";
import { absoluteUrl, getSiteUrl, serializeJsonLd } from "@/lib/seo";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "About ChunkMaster — Free FSRS English Learning Platform",
  description:
    "Learn about ChunkMaster's scientific FSRS spaced repetition engine, CEFR A1-B2 curriculum, Gemini Neural TTS pronunciation, 8 specialized career tracks, and 100% free bilingual access.",
  alternates: {
    canonical: "/about",
  },
};

export default function AboutPage() {
  const siteUrl = getSiteUrl();
  const pageUrl = absoluteUrl("/about", siteUrl);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "AboutPage",
        "@id": pageUrl,
        name: "About ChunkMaster",
        url: pageUrl,
        inLanguage: ["en", "ar"],
        mainEntity: {
          "@id": `${siteUrl}/#organization`,
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: absoluteUrl("/", siteUrl),
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "About",
            item: pageUrl,
          },
        ],
      },
    ],
  };

  return (
    <PublicPageShell activePath="/about">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <div className="space-y-10">
        {/* Hero */}
        <section dir="ltr" lang="en" className="space-y-4">
          <Badge className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-none text-xs font-bold px-3 py-1">
            About ChunkMaster
          </Badge>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-foreground">
            Scientific English Retention for Arabic &amp; Global Learners
          </h1>
          <p className="text-base text-muted-foreground leading-relaxed max-w-3xl">
            ChunkMaster is an open-access bilingual (English &amp; Arabic) vocabulary, listening,
            reading, and pronunciation platform built around a single promise: help learners retain
            natural English chunks for years instead of forgetting word lists after a week—at $0 cost.
          </p>
        </section>

        {/* Arabic Mission Summary */}
        <Card dir="rtl" lang="ar" className="border-border/60 bg-card">
          <CardContent className="p-6 space-y-3">
            <h2 className="text-xl font-extrabold text-foreground flex items-center gap-2">
              <Brain className="size-5 text-blue-500 shrink-0" aria-hidden="true" />
              <span>رسالة منصة ChunkMaster ومنهجيتها العلمية</span>
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              تُعاني معظم تطبيقات حفظ الإنجليزية من مشكلتين: إما الاعتماد على قوائم جامدة بلا سياق أو
              خوارزميات قديمة (مثل SM-2)، أو اشتراط اشتراكات مدفوعة وخطوات إعداد معقدة قبل دراسة أول
              كلمة. صُمّمت منصة ChunkMaster لتجمع بين خوارزمية التكرار المتباعد الحديثة (FSRS)،
              والنطق العصبي الطبيعي، والمناهج المتدرجة من A1 إلى B2 مجاناً بالكامل ودون إعلانات، مع
              دعم فوري للزائر في المتصفح (IndexedDB) ومزامنة سحابية اختيارية عند إنشاء حساب.
            </p>
          </CardContent>
        </Card>

        {/* Core Pillars Grid */}
        <section dir="ltr" lang="en" className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Card className="border-border/60 bg-card">
            <CardContent className="p-6 space-y-2.5">
              <div className="flex items-center gap-2 text-foreground font-bold text-base">
                <Sparkles className="size-4 text-blue-500 shrink-0" aria-hidden="true" />
                <h2>1. Modern FSRS Engine (90% Target Retention)</h2>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Powered by <code className="text-xs font-mono">ts-fsrs</code>, ChunkMaster schedules
                every word and lexical chunk using Difficulty, Stability, and Retrievability (DSR).
                Learners practice across 4 Review Methods (Flashcard, Dictation, Meaning-to-Word,
                and Mix), standalone Rescue Mode for lapsed cards, Learn by Specialty AI coaching
                across 10 workplace domains, toggleable Arabic hints, and atomic{" "}
                <code className="text-xs font-mono">Ctrl+Z</code> undo.
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card">
            <CardContent className="p-6 space-y-2.5">
              <div className="flex items-center gap-2 text-foreground font-bold text-base">
                <BookOpen className="size-4 text-blue-500 shrink-0" aria-hidden="true" />
                <h2>2. Complete CEFR A1–B2 &amp; Career Curriculum</h2>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Our unified A1–B2 library includes 5,200 curated dictionary entries: 3,600 Core
                Essential Words across 6 books and 180 structured units, 8 specialized 200-term
                career tracks (1,600 chunks for Legal, Business, Tech, Medicine, Academic, Tourism,
                Customer Service, and Conversational Idioms), and 90 confusing-word comparisons.
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card">
            <CardContent className="p-6 space-y-2.5">
              <div className="flex items-center gap-2 text-foreground font-bold text-base">
                <Headphones className="size-4 text-blue-500 shrink-0" aria-hidden="true" />
                <h2>3. Listening, Reading &amp; Shadowing Courses</h2>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Vocabulary sticks when heard and read in context. ChunkMaster connects FSRS cards
                directly with 96 Guided Listening dialogues (A1–B2 with first-listen ear training),
                34 Graded Reading novels, stories, and articles with instant click-to-translate lookup and
                &gt;= 80% comprehension quizzes (19 with studio audio), and 60 Shadowing scenes (movies, TV series, and animation) with switchable
                Off, EN, and EN+AR subtitles.
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card">
            <CardContent className="p-6 space-y-2.5">
              <div className="flex items-center gap-2 text-foreground font-bold text-base">
                <Award className="size-4 text-blue-500 shrink-0" aria-hidden="true" />
                <h2>4. Guest-Open CEFR Placement &amp; Certificates</h2>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Any visitor can take the 35-item General CEFR Level Placement Test (Grammar, Reading,
                Recorded Conversations, and AI Writing) with zero registration, inspect the 33-question
                Answer Key, claim progress automatically upon sign-in, and share verifiable public
                placement certificates alongside 14 dynamic book &amp; career track exams.
              </p>
            </CardContent>
          </Card>
        </section>

        {/* Editorial Standards */}
        <section dir="ltr" lang="en" className="rounded-2xl border border-border/60 bg-muted/25 p-6 space-y-4">
          <div className="flex items-center gap-2 text-foreground font-bold text-lg">
            <ShieldCheck className="size-5 text-emerald-500 shrink-0" aria-hidden="true" />
            <h2>Editorial Standards, Accuracy &amp; Free-Forever Pledge</h2>
          </div>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="size-4 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong>Verified Curriculum Counts:</strong> Every published statistic on ChunkMaster
                is audited directly against our live datasets (5,200 curated dictionary entries:
                3,600 core unit words + 1,600 specialized career chunks, 96 listening tracks, 34
                reading works with quizzes, 60 shadowing clips).
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="size-4 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong>Domain-Accurate Arabic Translations:</strong> Legal, medical, software, and
                business chunks are reviewed for professional Arabic phrasing rather than blind literal translation.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="size-4 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong>Zero-Cost Open Access:</strong> Core spaced repetition, courses, public dictionary
                pronunciation, and guest CEFR testing remain free without paywalls. If you spot a typo
                or translation error, let us know via the{" "}
                <Link href="/contact" className="text-blue-600 dark:text-blue-400 underline font-medium">
                  Contact &amp; Support page
                </Link>
                .
              </span>
            </li>
          </ul>
        </section>
      </div>
    </PublicPageShell>
  );
}
