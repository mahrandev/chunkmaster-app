import type { Metadata } from "next";
import Link from "next/link";
import { Clock, FileQuestion, MailCheck, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ContactForm } from "@/components/shared/contact-form";
import { PublicPageShell } from "@/components/shared/public-page-shell";
import { absoluteUrl, getSiteUrl, serializeJsonLd } from "@/lib/seo";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Contact & Support — تواصل معنا",
  description:
    "Contact the ChunkMaster team to report bugs, suggest vocabulary or Arabic translation improvements, ask about CEFR tests, or request account data deletion.",
  alternates: {
    canonical: "/contact",
  },
};

export default function ContactPage() {
  const siteUrl = getSiteUrl();
  const pageUrl = absoluteUrl("/contact", siteUrl);
  const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim();

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ContactPage",
        "@id": pageUrl,
        name: "Contact ChunkMaster",
        url: pageUrl,
        inLanguage: ["en", "ar"],
        mainEntity: {
          "@type": "ContactPoint",
          contactType: "customer support",
          url: pageUrl,
          availableLanguage: ["English", "Arabic"],
          ...(supportEmail ? { email: supportEmail } : {}),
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
            name: "Contact",
            item: pageUrl,
          },
        ],
      },
    ],
  };

  return (
    <PublicPageShell activePath="/contact">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <div className="space-y-8">
        <section dir="ltr" lang="en" className="space-y-3">
          <Badge className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-none text-xs font-bold px-3 py-1">
            Contact &amp; Support
          </Badge>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-foreground">
            Contact ChunkMaster Support
          </h1>
          <p className="text-base text-muted-foreground leading-relaxed max-w-2xl">
            Have a bug report, an Arabic dictionary improvement, a course suggestion, or a data
            privacy request? Send a direct note below in English or Arabic.
          </p>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4" dir="ltr" lang="en">
          <Card className="border-border/60 bg-card">
            <CardContent className="p-5 space-y-2">
              <Clock className="size-4 text-blue-500" aria-hidden="true" />
              <h2 className="text-sm font-bold text-foreground">Response Window</h2>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Messages are reviewed daily. When you include a reply email, we typically respond
                within 24 to 72 hours.
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card">
            <CardContent className="p-5 space-y-2">
              <FileQuestion className="size-4 text-blue-500" aria-hidden="true" />
              <h2 className="text-sm font-bold text-foreground">Dictionary &amp; Content Fixes</h2>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Found a missing Arabic gloss, unclear example sentence, or broken audio cue? Paste
                the word or lesson URL and we will update it promptly.
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card">
            <CardContent className="p-5 space-y-2">
              <ShieldAlert className="size-4 text-blue-500" aria-hidden="true" />
              <h2 className="text-sm font-bold text-foreground">Privacy &amp; Data Requests</h2>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Use this form with your account email to request full account deletion or data export
                under our{" "}
                <Link href="/privacy" className="text-blue-600 dark:text-blue-400 underline">
                  Privacy Policy
                </Link>
                .
              </p>
            </CardContent>
          </Card>
        </div>

        <Card dir="rtl" lang="ar" className="border-border/60 bg-muted/25">
          <CardContent className="p-5 flex items-start gap-3">
            <MailCheck className="size-5 text-blue-500 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1 text-xs sm:text-sm text-muted-foreground leading-relaxed">
              <p className="font-bold text-foreground">الدعم الفني وملاحظات المحتوى بالعربية</p>
              <p>
                يمكنك كتابة رسالتك باللغة العربية أو الإنجليزية عبر النموذج أدناه للإبلاغ عن أي خطأ
                تقني، اقتراح درس أو ميزة جديدة، تصحيح ترجمة عربية في القاموس، أو طلب حذف بيانات
                حسابك. للاطلاع على طريقة عمل المنصة راجع{" "}
                <Link href="/about" className="text-blue-600 dark:text-blue-400 underline">
                  صفحة من نحن
                </Link>{" "}
                و{" "}
                <Link href="/terms" className="text-blue-600 dark:text-blue-400 underline">
                  شروط الاستخدام
                </Link>
                .
              </p>
            </div>
          </CardContent>
        </Card>

        <ContactForm />
      </div>
    </PublicPageShell>
  );
}
