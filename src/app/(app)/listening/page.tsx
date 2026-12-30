import type { Metadata } from "next";
import { absoluteUrl, getSiteUrl, serializeJsonLd } from "@/lib/seo";
import {
  VisibleFaqSection,
  type VisibleFaqItem,
} from "@/components/shared/visible-faq-section";
import { ListeningStaticShell } from "./listening-static-shell";

export const dynamic = "force-static";

const LISTENING_FAQS: readonly VisibleFaqItem[] = [
  {
    question:
      "How does the ChunkMaster Guided Listening Course train listening comprehension?",
    answer:
      "Each lesson starts with a blind Pen & Paper first listen to train natural ear comprehension. Completing genuine playback and submitting your first quiz attempt unlocks the synced English and Arabic transcript, Grammar in Context notes, and key lexical chunks for FSRS, while scoring 80%+ records 100% completion.",
    lang: "en",
  },
  {
    question: "لماذا يبدأ درس الاستماع بالاستماع دون عرض النص أولاً؟",
    answer:
      "إخفاء النص في الاستماع الأول يدرّب الأذن على التقاط المعنى والنبرة الإنجليزية الحقيقية وتدوين الملاحظات بالورقة والقلم، ثم يُفتح النص والترجمة العربية وشرح القاعدة في السياق والتعابير فور أول تسليم للاختبار، مع اشتراط 80% فأكثر لإتمام الدرس.",
    lang: "ar",
  },
];

export const metadata: Metadata = {
  title: "Guided Listening Course (A1–B2) | كورس الاستماع المتدرج",
  description:
    "Train your English ear first with multi-speaker Neural audio tracks (A1–B2), grammar in context, synced transcripts unlocked after first listen, and 80%+ comprehension quizzes.",
  alternates: {
    canonical: "/listening",
  },
};

export default function ListeningGalleryPage() {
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
            name: "Guided Listening Course",
            item: absoluteUrl("/listening", siteUrl),
          },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: LISTENING_FAQS.map((faq) => ({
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
      <ListeningStaticShell />
      <VisibleFaqSection
        title="Frequently Asked Questions · الأسئلة الشائعة"
        items={LISTENING_FAQS}
        className="max-w-6xl mx-auto mt-8"
      />
    </>
  );
}
