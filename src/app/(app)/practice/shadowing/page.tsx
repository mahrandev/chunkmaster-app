import type { Metadata } from "next";
import { absoluteUrl, getSiteUrl, serializeJsonLd } from "@/lib/seo";
import {
  VisibleFaqSection,
  type VisibleFaqItem,
} from "@/components/shared/visible-faq-section";
import { ShadowingStaticShell } from "./shadowing-static-shell";

export const dynamic = "force-static";

const SHADOWING_FAQS: readonly VisibleFaqItem[] = [
  {
    question:
      "How does Animation Shadowing help improve English speaking and listening?",
    answer:
      "By repeating short 30-second animated clips with switchable Off, English-only, and dual English + Arabic subtitles, learners internalize natural pronunciation rhythm and save useful lexical chunks directly to FSRS flashcards.",
    lang: "en",
  },
  {
    question:
      "كيف أستخدم مكتبة الترديد الصوتي (Shadowing) لتطوير النطق بالإنجليزية؟",
    answer:
      "تضم المكتبة 60 مشهداً مختاراً من الأفلام والمسلسلات والأنيميشن لمدة ~30 ثانية مع 3 أوضاع للترجمة (مخفية، إنجليزي فقط، إنجليزي + عربي) وزر لحفظ الجملة كاملة أو تحديد أي عبارة وإضافتها لبطاقات المراجعة.",
    lang: "ar",
  },
];

export const metadata: Metadata = {
  title: "English Shadowing Practice (30s Clips) | الترديد الصوتي وتطوير النطق بالإنجليزية",
  description:
    "Practice English speaking & listening with 60 curated 30-second movie, TV series, and animation scenes, dual English + Arabic subtitles, and 1-click FSRS flashcard saving. طوّر نطقك بتقنية Shadowing مجاناً.",
  alternates: {
    canonical: "/practice/shadowing",
  },
};

export default function ShadowingGalleryPage() {
  const siteUrl = getSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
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
            name: "Animation Shadowing Practice",
            item: absoluteUrl("/practice/shadowing", siteUrl),
          },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: SHADOWING_FAQS.map((faq) => ({
          "@type": "Question",
          name: faq.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: faq.answer,
          },
        })),
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <ShadowingStaticShell />
      <VisibleFaqSection
        title="Frequently Asked Questions · الأسئلة الشائعة"
        items={SHADOWING_FAQS}
        className="max-w-6xl mx-auto mt-8"
      />
    </>
  );
}
