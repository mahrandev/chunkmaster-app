import type { Metadata } from "next";
import Link from "next/link";
import { AlertCircle, BookCheck, Scale, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { PublicPageShell } from "@/components/shared/public-page-shell";
import { absoluteUrl, getSiteUrl, serializeJsonLd } from "@/lib/seo";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Terms of Use — شروط الاستخدام",
  description:
    "Terms of use, acceptable usage rules, and educational disclaimers for ChunkMaster's English vocabulary, CEFR assessment, and specialized track tools.",
  alternates: {
    canonical: "/terms",
  },
};

export default function TermsPage() {
  const siteUrl = getSiteUrl();
  const pageUrl = absoluteUrl("/terms", siteUrl);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": pageUrl,
        name: "ChunkMaster Terms of Use",
        url: pageUrl,
        inLanguage: ["en", "ar"],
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
            name: "Terms of Use",
            item: pageUrl,
          },
        ],
      },
    ],
  };

  return (
    <PublicPageShell activePath="/terms">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <div className="space-y-8">
        <section dir="ltr" lang="en" className="space-y-3">
          <Badge className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-none text-xs font-bold px-3 py-1">
            Last Updated: 2026-12-15
          </Badge>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-foreground">
            Terms of Use
          </h1>
          <p className="text-base text-muted-foreground leading-relaxed">
            By accessing or using ChunkMaster, you agree to use the platform fairly for personal
            educational purposes in accordance with the terms summarized below.
          </p>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5" dir="ltr" lang="en">
          <Card className="border-border/60 bg-card">
            <CardContent className="p-6 space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-foreground">
                <BookCheck className="size-4 text-blue-500 shrink-0" aria-hidden="true" />
                <h2>1. Educational Purpose &amp; Access</h2>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                ChunkMaster is provided free of charge for self-directed English vocabulary study,
                listening, reading, pronunciation practice, and CEFR self-assessment. You retain full
                ownership of any custom flashcards and personal notes you author inside your deck.
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card">
            <CardContent className="p-6 space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-foreground">
                <ShieldCheck className="size-4 text-blue-500 shrink-0" aria-hidden="true" />
                <h2>2. Fair Use &amp; Rate Limits</h2>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                To keep Neural TTS, AI grading, and server search free for all learners, automated
                scraping, abusive API flooding, or attempts to bypass authentication or rate limits
                are prohibited. We reserve the right to throttle or suspend abusive traffic.
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card">
            <CardContent className="p-6 space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-foreground">
                <AlertCircle className="size-4 text-blue-500 shrink-0" aria-hidden="true" />
                <h2>3. Educational Disclaimers</h2>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                The CEFR Level Placement Test and shareable certificates measure informal study level
                within ChunkMaster and are not accredited institutional diplomas. Likewise, specialized
                Legal English and Medical English tracks are strictly educational language resources
                and do not constitute legal or medical advice.
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card">
            <CardContent className="p-6 space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-foreground">
                <Scale className="size-4 text-blue-500 shrink-0" aria-hidden="true" />
                <h2>4. Updates, Copyright &amp; Contact</h2>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                We may refine courses, features, or these terms over time as ChunkMaster grows. We
                respect intellectual property rights: if you are a rights holder and believe any
                content or attribution on ChunkMaster requires correction or DMCA removal, please
                submit a notice via our{" "}
                <Link href="/contact" className="text-blue-600 dark:text-blue-400 underline font-medium">
                  Contact page
                </Link>{" "}
                for prompt review and removal, and review our{" "}
                <Link href="/privacy" className="text-blue-600 dark:text-blue-400 underline font-medium">
                  Privacy Policy
                </Link>
                .
              </p>
            </CardContent>
          </Card>
        </div>

        <Card dir="rtl" lang="ar" className="border-border/60 bg-muted/25">
          <CardContent className="p-6 space-y-3">
            <h2 className="text-lg font-extrabold text-foreground">ملخص شروط الاستخدام بالعربية</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              تُقدَّم منصة ChunkMaster مجاناً لغرض التعلم الذاتي للغة الإنجليزية. يُمنع استخدام برامج
              السحب الآلي المكثف أو إساءة استخدام واجهات النطق العصبي والذكاء الاصطناعي لضمان استمرار
              الخدمة مجاناً للجميع. كما يُعد اختبار تحديد المستوى وشهادات المنصة أداة تقييم تعليمية
              ذاتية، ولا يُقصد بمحتوى المسارات القانونية أو الطبية تقديم استشارات مهنية أو قانونية
              أو طبية. نحترم حقوق الملكية الفكرية، ويمكن لأصحاب الحقوق إرسال أي إشعار تصحيح أو طلب
              إزالة (DMCA) للمراجعة الفورية عبر{" "}
              <Link href="/contact" className="text-blue-600 dark:text-blue-400 underline">
                صفحة تواصل معنا
              </Link>
              .
            </p>
          </CardContent>
        </Card>
      </div>
    </PublicPageShell>
  );
}
