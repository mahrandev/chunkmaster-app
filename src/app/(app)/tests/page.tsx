import type { Metadata } from "next";
import { getAllTrackExamMetas, type TrackExamMeta } from "@/lib/track-exam-loader";
import { absoluteUrl, getSiteUrl, serializeJsonLd } from "@/lib/seo";
import {
  VisibleFaqSection,
  type VisibleFaqItem,
} from "@/components/shared/visible-faq-section";
import { TestsStaticShell } from "./tests-static-shell";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Free CEFR English Level Test (A1–B2) | اختبار تحديد مستوى الإنجليزية مجاناً",
  description:
    "Take a free 10-minute CEFR English placement test (Grammar, Reading, Recorded Conversations & AI Writing) with instant examiner report & shareable certificate — no sign-in required. اختبر مستواك بالإنجليزية مجاناً.",
  alternates: {
    canonical: "/tests",
  },
};

const TESTS_FAQS: readonly VisibleFaqItem[] = [
  {
    question:
      "Can guests take the ChunkMaster CEFR English Placement Test without signing in?",
    answer:
      "Yes. Any visitor can take the complete 35-item General Level Placement Test (Grammar, Reading, Recorded Conversations, and AI Writing) free without an account, get instant objective results, and sign in free with Google to unlock full AI writing grading, the bilingual examiner report, +50 XP, and a shareable certificate.",
    lang: "en",
  },
  {
    question: "هل اختبار تحديد مستوى الإنجليزية مجاني وهل يصدر شهادة؟",
    answer:
      "نعم، يمكنك حل الاختبار بالكامل مجاناً بدون تسجيل ورؤية نتيجتك في القواعد والقراءة والاستماع فوراً، ثم تسجيل الدخول مجاناً بحساب Google لتصحيح الكتابة بالذكاء الاصطناعي وحفظ مستواك (+50 XP) وإصدار رابط شهادة عامة قابلة للمشاركة.",
    lang: "ar",
  },
  {
    question: "Which skills and exams are included on ChunkMaster Tests?",
    answer:
      "ChunkMaster includes a 35-item CEFR A1-B2 Placement Test (30-day cooldown) plus 14 dynamic exams covering all 6 Essential Books (3,600 Core Essential Words) and 8 Specialized Career Tracks (15-day cooldown).",
    lang: "en",
  },
];

function TestsStructuredData() {
  const siteUrl = getSiteUrl();
  const testsUrl = absoluteUrl("/tests", siteUrl);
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
            name: "CEFR Placement Test & Track Exams",
            item: testsUrl,
          },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: TESTS_FAQS.map((faq) => ({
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
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
    />
  );
}

export default function TestsPage() {
  const trackMetas: TrackExamMeta[] = getAllTrackExamMetas();

  return (
    <>
      <TestsStructuredData />
      <TestsStaticShell trackMetas={trackMetas} />
      <VisibleFaqSection
        title="Frequently Asked Questions · الأسئلة الشائعة"
        items={TESTS_FAQS}
        className="max-w-5xl mx-auto mt-8"
      />
    </>
  );
}
