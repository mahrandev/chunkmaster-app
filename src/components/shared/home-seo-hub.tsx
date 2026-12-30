import Link from "next/link";
import { ChevronDown, Sparkles } from "lucide-react";
import { blogPosts } from "@/data/blog-posts";
import { CEFR_LEVELS } from "@/data/cefr-words";
import { READING_LIBRARY_METADATA } from "@/data/reading-library";
import { SPECIALIZED_BOOKS } from "@/data/specialized-books";
import { isHiddenReadingItemId } from "@/features/reading/library-visibility";
import { absoluteUrl, getSiteUrl, serializeJsonLd } from "@/lib/seo";

export interface HomeSeoHubProps {
  variant?: "guest" | "authenticated";
  locale?: "ar" | "en";
}

interface HomeFaqItem {
  question: string;
  answer: string;
}

const HOME_FAQS_EN: readonly HomeFaqItem[] = [
  {
    question: "What is ChunkMaster and how does it help me remember English vocabulary?",
    answer:
      "ChunkMaster is a free bilingual (English & Arabic) vocabulary and lexical-chunk learning platform powered by the FSRS (Free Spaced Repetition Scheduler) algorithm, Gemini 3.8 Flash Neural TTS, 3,600 Core Essential Words (CEFR A1–B2), 8 specialized career tracks (1,600 terms), and an interactive reading library.",
  },
  {
    question: "Why does ChunkMaster use FSRS instead of the older SM-2 algorithm?",
    answer:
      "FSRS (Free Spaced Repetition Scheduler) models human memory through Difficulty, Stability, and Retrievability to maintain a 90% target retention rate with 20–30% fewer reviews than SM-2 and prevents cards from getting stuck in low-ease loops.",
  },
  {
    question: "What study modes and pronunciation tools are available in ChunkMaster?",
    answer:
      "You can study using 4 Review Methods (Flashcard, Dictation with 0.8x slow Neural TTS, Meaning-to-Word silent recall with target-word masking and progressive hints, and Mix), standalone Rescue Mode for difficult cards, Learn by Specialty AI domain coaching across 10 workplace fields, toggleable Arabic hints, and Ctrl+Z undo.",
  },
  {
    question: "What specialized vocabulary tracks and books are included for free?",
    answer:
      "ChunkMaster provides 3,600 Core Essential Words across 6 progressive books (180 units covering CEFR A1–B2) and 8 specialized 200-term tracks covering Legal English, Business English, Technology & IT, Medicine & Healthcare, Academic English, Tourism & Travel, Customer Service, and Conversational Idioms.",
  },
  {
    question: "Does ChunkMaster offer beginner A1/A2 books, short stories, and shadowing practice?",
    answer:
      "Yes. The reading library features 34 graded works including 9 A1 and 11 A2 novels & short stories—plus full B1/B2 classics like The Call of the Wild, Dr. Jekyll and Mr. Hyde, The Great Gatsby, Frankenstein, Great Expectations, and Pride and Prejudice—with instant word lookup, studio audio & US/UK narrator badges on 19 recorded works, and comprehension quizzes, plus 60 curated movie, TV series, and animation Shadowing scenes with switchable Off, EN, and EN+AR subtitles.",
  },
  {
    question: "Can I use ChunkMaster without creating an account?",
    answer:
      "Yes. Guest mode stores your flashcards, FSRS review intervals, journey unlocks, reading progress, and cached Neural TTS audio locally in your browser via IndexedDB, with seamless one-click cloud migration if you sign in later.",
  },
  {
    question: "Does ChunkMaster include a free CEFR level placement test and track exams?",
    answer:
      "Yes. The Tests Hub (/tests) provides a calibrated 35-item CEFR Level Placement Test (A1–B2) across Grammar & Vocabulary, Reading, Recorded Conversations, and AI-graded Writing, plus 14 dynamic exams for all 6 Essential Books and 8 Career Tracks with standalone reports and one-click recovery of missed words to FSRS cards.",
  },
];

const HOME_FAQS_AR: readonly HomeFaqItem[] = [
  {
    question: "ما هو ChunkMaster وكيف يساعدني في حفظ الكلمات والتعابير الإنجليزية؟",
    answer:
      "ChunkMaster منصة مجانية ثنائية اللغة (العربية والإنجليزية) لتعلّم المفردات والتعابير اللغوية بالاعتماد على خوارزمية التكرار المتباعد FSRS، والنطق العصبي Gemini 3.8 Flash Neural TTS، ومنهج المفردات الأساسية (3,600 كلمة عبر 6 كتب من A1 إلى B2)، و8 مسارات مهنية متخصصة (1,600 مصطلح)، ومكتبة قراءة تفاعلية.",
  },
  {
    question: "لماذا يعتمد ChunkMaster على خوارزمية FSRS بدلاً من خوارزمية SM-2 القديمة؟",
    answer:
      "تنمذج خوارزمية FSRS الذاكرة البشرية عبر الصعوبة والاستقرار وإمكانية الاسترجاع لتحقيق نسبة استبقاء مستهدفة تبلغ 90% مع عدد مراجعات أقل بنسبة 20–30% مقارنةً بـ SM-2، وتمنع تعثّر البطاقات في حلقات التكرار المرهقة.",
  },
  {
    question: "ما أوضاع الدراسة وأدوات النطق المتاحة داخل ChunkMaster؟",
    answer:
      "يمكنك المذاكرة عبر 4 طرق مراجعة مرنة: بطاقات الاستذكار (Flashcard)، والإملاء الصوتي بسرعة عادية وبطيئة 0.8x، ومن المعنى إلى الكلمة (بدون صوت تلقائي ومع إخفاء الكلمة وتلميحات متدرجة)، والوضع المتنوع (Mix)، بالإضافة إلى زر راجع الصعب فقط (Rescue)، وميزة «تعلّم بالتخصص» لـ 10 مجالات عمل، والتلميح العربي القابل للإظهار والتراجع بـ Ctrl+Z.",
  },
  {
    question: "ما الكتب والمسارات التخصصية المتوفرة مجاناً؟",
    answer:
      "يتضمن ChunkMaster 3,600 كلمة أساسية موزعة على 6 كتب و180 وحدة من مستوى A1 إلى B2، و8 مسارات مهنية متخصصة (200 مصطلح لكل مسار بإجمالي 1,600 مصطلح) تشمل الإنجليزية القانونية، وإنجليزية الأعمال، والتكنولوجيا وتقنية المعلومات، والطب والرعاية الصحية، والإنجليزية الأكاديمية، والسياحة والسفر، وخدمة العملاء، والتعبيرات اليومية.",
  },
  {
    question: "هل تتوفر كتب وقصص للمبتدئين (A1/A2) وتدريب Shadowing للنطق؟",
    answer:
      "نعم. تضم مكتبة القراءة 34 عملاً متدرجاً منها 9 إصدارات بمستوى A1 و11 بمستوى A2 إلى جانب روايات B1/B2 الكاملة مثل The Call of the Wild وDr. Jekyll and Mr. Hyde وThe Great Gatsby وFrankenstein وGreat Expectations وPride and Prejudice—مع ترجمة فورية لأي كلمة واختبارات فهم وصوت استوديو وشارة اللهجة (US/UK) في 19 عملاً مسجلاً، بالإضافة إلى 60 مشهداً للتدريب الصوتي (Shadowing) من الأفلام والمسلسلات والأنيميشن بترجمة قابلة للتبديل.",
  },
  {
    question: "هل يمكنني استخدام ChunkMaster كزائر بدون إنشاء حساب؟",
    answer:
      "نعم. يحفظ وضع الزائر بطاقاتك وجداول مراجعات FSRS وتقدّم المسار والقراءة والصوت المخزّن مؤقتاً محلياً في متصفحك عبر IndexedDB، مع ترحيل ومزامنة سحابية سلسة عند تسجيل الدخول لاحقاً.",
  },
  {
    question: "هل يقدّم ChunkMaster اختبار تحديد مستوى CEFR مجاني وامتحانات للمسارات؟",
    answer:
      "نعم. يوفّر مركز الاختبارات (/tests) اختبار تحديد مستوى CEFR مجانياً من 35 سؤالاً (من A1 إلى B2) يغطي القواعد والمفردات والقراءة والاستماع إلى حوارات مسجّلة والكتابة المقيّمة بالذكاء الاصطناعي، إلى جانب 14 امتحاناً متجدداً للكتب الستة والمسارات المهنية الثمانية مع تقارير تفصيلية.",
  },
];

/**
 * Pure Server Component footer hub.
 * Renders a quiet 2-line utility footer for signed-in learners and a full
 * locale-consistent SEO curriculum directory + FAQPage schema for guests.
 */
export function HomeSeoHub({
  variant = "guest",
  locale = "en",
}: HomeSeoHubProps = {}) {
  const isAr = locale === "ar";
  const dir = isAr ? "rtl" : "ltr";

  if (variant === "authenticated") {
    return (
      <footer
        dir={dir}
        lang={locale}
        aria-label={isAr ? "تذييل ChunkMaster المختصر" : "ChunkMaster compact footer"}
        className="mt-8 pt-4 pb-6 border-t border-border/40 bg-muted/25 text-xs text-muted-foreground/75 rounded-t-xl px-4"
      >
        <div className="flex flex-col gap-2 max-w-6xl mx-auto">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-foreground/85 tracking-tight">
              ChunkMaster
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {isAr
                ? "التكرار المتباعد (FSRS) والنطق العصبي"
                : "FSRS Spaced Repetition & Neural TTS"}
            </span>
          </div>
          <nav
            aria-label={isAr ? "روابط سريعة" : "Quick links"}
            className="flex flex-wrap items-center gap-x-4 gap-y-1.5"
          >
            <Link prefetch={false} href="/" className="hover:text-foreground transition-colors">
              {isAr ? "الرئيسية" : "Home"}
            </Link>
            <Link
              prefetch={false}
              href="/dictionary"
              className="hover:text-foreground transition-colors"
            >
              {isAr ? "القاموس" : "Dictionary"}
            </Link>
            <Link
              prefetch={false}
              href="/whats-new"
              className="hover:text-foreground transition-colors"
            >
              {isAr ? "ما الجديد" : "What's New"}
            </Link>
            <Link
              prefetch={false}
              href="/settings"
              className="hover:text-foreground transition-colors"
            >
              {isAr ? "الإعدادات" : "Settings"}
            </Link>
          </nav>
        </div>
      </footer>
    );
  }

  const siteUrl = getSiteUrl();
  const visibleStories = READING_LIBRARY_METADATA.filter(
    (item) => !isHiddenReadingItemId(item.id) && item.type === "STORY"
  ).slice(0, 4);
  const visibleBooks = READING_LIBRARY_METADATA.filter(
    (item) => !isHiddenReadingItemId(item.id) && item.type !== "STORY"
  ).slice(0, 2);
  const featuredReadingItems = [...visibleStories, ...visibleBooks];

  const activeFaqs = isAr ? HOME_FAQS_AR : HOME_FAQS_EN;
  const filteredBlogPosts = blogPosts.filter((post) =>
    isAr ? post.lang === "ar" : post.lang === "en"
  );
  const displayBlogPosts =
    filteredBlogPosts.length > 0 ? filteredBlogPosts : blogPosts;

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    inLanguage: locale,
    mainEntity: activeFaqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
    url: absoluteUrl("/", siteUrl),
  };

  return (
    <footer
      dir={dir}
      lang={locale}
      aria-label={
        isAr
          ? "فهرس مناهج وقاموس وأدلة ChunkMaster"
          : "ChunkMaster English Vocabulary Curriculum, Dictionary & Guides"
      }
      className="mt-10 pt-6 pb-8 px-4 sm:px-6 rounded-2xl border border-border/40 bg-muted/25 text-xs text-muted-foreground space-y-6"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqJsonLd) }}
      />

      {/* Quiet Single-Language Brand Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-border/40">
        <div className="space-y-1 max-w-3xl">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-sm text-foreground tracking-tight">
              ChunkMaster
            </span>
            <span className="text-[11px] font-medium text-muted-foreground">
              {isAr
                ? "التكرار المتباعد FSRS · نطق عصبي Gemini (EN/AR)"
                : "FSRS Spaced Repetition · Gemini Neural TTS (EN/AR)"}
            </span>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {isAr
              ? "منصة تعليمية مجانية لحفظ الكلمات والتعابير الإنجليزية بالتكرار المتباعد العلمي (FSRS) مع نطق عصبي، وتضم 4 مسارات متكاملة: كورس الكلمات الأساسية (3,600 كلمة عبر 180 وحدة)، وكورس الاستماع المتدرج (96 حواراً من A1 إلى B2)، ومكتبة القراءة المتدرجة (34 رواية وقصة ومقالاً)، و60 مشهداً للترديد الصوتي (Shadowing)، إلى جانب اختبار تحديد المستوى المجاني (35 سؤالاً) و8 مسارات مهنية متخصصة."
              : "A free platform for retaining English vocabulary and lexical chunks with FSRS spaced repetition and Neural TTS across 4 structured courses: Core Vocabulary (3,600 words across 180 units), Guided Listening (96 dialogues from A1 to B2), Graded Reading (34 novels, stories, and articles), and 60 Shadowing scenes (movies, TV series, and animation), plus 8 career tracks and a free 35-item CEFR placement test."}
          </p>
        </div>
        <Link
          prefetch={false}
          href="/whats-new"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground/80 hover:text-foreground hover:underline shrink-0 self-start md:self-center transition-colors"
        >
          <Sparkles aria-hidden="true" className="size-3.5 text-muted-foreground" />
          {isAr ? "ما الجديد" : "What's New"}
        </Link>
      </div>

      {/* 4 Quiet Link Columns */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
        {/* Column 1: Dictionary, CEFR & Core Books */}
        <div className="space-y-2.5">
          <h2 className="text-xs font-bold text-foreground uppercase tracking-wider">
            <Link
              prefetch={false}
              href="/dictionary"
              className="hover:text-foreground/80 transition-colors"
            >
              {isAr ? "القاموس والمستويات" : "Dictionary & Levels"}
            </Link>
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {CEFR_LEVELS.map((level) => (
              <Link
                key={level}
                prefetch={false}
                href={`/dictionary/levels/${level.toLowerCase()}`}
                className="px-2 py-0.5 rounded-md border border-border/60 bg-background/60 hover:border-foreground/30 hover:text-foreground font-semibold transition-colors"
              >
                {level}
              </Link>
            ))}
          </div>
          <div className="flex flex-wrap gap-x-2.5 gap-y-1 pt-0.5">
            {[1, 2, 3, 4, 5, 6].map((bookNum) => (
              <Link
                key={bookNum}
                prefetch={false}
                href={`/dictionary/books/${bookNum}`}
                className="hover:text-foreground hover:underline transition-colors"
              >
                {isAr ? `الكتاب ${bookNum}` : `Book ${bookNum}`}
              </Link>
            ))}
          </div>
        </div>

        {/* Column 2: 8 Specialized Tracks */}
        <div className="space-y-2">
          <h2 className="text-xs font-bold text-foreground uppercase tracking-wider">
            {isAr ? "المسارات التخصصية" : "Specialized Tracks"}
          </h2>
          <ul className="grid grid-cols-1 gap-1">
            {SPECIALIZED_BOOKS.map((book) => (
              <li key={book.topicSlug}>
                <Link
                  prefetch={false}
                  href={`/dictionary/topics/${book.topicSlug}`}
                  className="hover:text-foreground hover:underline transition-colors line-clamp-1"
                >
                  {isAr ? (book.titleAr ?? book.title) : book.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Column 3: Short Stories & Reading Library */}
        <div className="space-y-2">
          <h2 className="text-xs font-bold text-foreground uppercase tracking-wider">
            <Link
              prefetch={false}
              href="/reading"
              className="hover:text-foreground/80 transition-colors"
            >
              {isAr ? "القصص والقراءة" : "Stories & Reading"}
            </Link>
          </h2>
          <ul className="space-y-1">
            {featuredReadingItems.map((item) => (
              <li key={item.id}>
                <Link
                  prefetch={false}
                  href={`/reading/${encodeURIComponent(item.id)}`}
                  className="hover:text-foreground hover:underline transition-colors inline-flex items-center gap-1.5 max-w-full"
                >
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded border border-border/60 bg-background/60 text-foreground/80 shrink-0">
                    {item.difficulty}
                  </span>
                  <span className="truncate">
                    {isAr ? (item.titleAr ?? item.title) : item.title}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Column 4: Blog & Guides */}
        <div className="space-y-2">
          <h2 className="text-xs font-bold text-foreground uppercase tracking-wider">
            <Link
              prefetch={false}
              href="/blog"
              className="hover:text-foreground/80 transition-colors"
            >
              {isAr ? "الأدلة والمصادر" : "Guides & Resources"}
            </Link>
          </h2>
          <ul className="space-y-1">
            {displayBlogPosts.map((post) => (
              <li key={post.slug}>
                <Link
                  prefetch={false}
                  href={`/blog/${post.slug}`}
                  dir={post.dir || (isAr ? "rtl" : "ltr")}
                  className="hover:text-foreground hover:underline transition-colors block truncate"
                >
                  {post.title}
                </Link>
              </li>
            ))}
            <li className="pt-1 flex items-center flex-wrap gap-3 text-[11px]">
              <Link
                prefetch={false}
                href="/vocabulary"
                className="text-foreground/80 hover:text-foreground hover:underline font-medium"
              >
                {isAr ? "كورس الكلمات (3,600 كلمة)" : "Core Vocabulary"}
              </Link>
              <Link
                prefetch={false}
                href="/listening"
                className="text-foreground/80 hover:text-foreground hover:underline font-medium"
              >
                {isAr ? "كورس الاستماع" : "Guided Listening"}
              </Link>
              <Link
                prefetch={false}
                href="/tests"
                className="text-foreground/80 hover:text-foreground hover:underline font-medium"
              >
                {isAr ? "اختبار تحديد المستوى CEFR" : "CEFR Placement Test"}
              </Link>
              <Link
                prefetch={false}
                href="/practice/shadowing"
                className="text-foreground/80 hover:text-foreground hover:underline font-medium"
              >
                {isAr ? "التدريب الصوتي (Shadowing)" : "Shadowing"}
              </Link>
            </li>
          </ul>
        </div>
      </div>

      {/* Collapsed-by-default FAQ Drawer */}
      <details className="group rounded-xl border border-border/60 bg-background/60 px-4 py-2.5">
        <summary className="flex items-center justify-between gap-2 cursor-pointer list-none [&::-webkit-details-marker]:hidden font-semibold text-foreground text-xs select-none">
          <span>
            {isAr
              ? `الأسئلة الشائعة حول ChunkMaster (${activeFaqs.length})`
              : `Frequently Asked Questions about ChunkMaster (${activeFaqs.length})`}
          </span>
          <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
        </summary>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 pb-1 border-t border-border/40 mt-2.5">
          {activeFaqs.map((faq) => (
            <div key={faq.question} className="space-y-1">
              <h3 className="text-xs font-semibold text-foreground">
                {faq.question}
              </h3>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                {faq.answer}
              </p>
            </div>
          ))}
        </div>
      </details>

      {/* Quiet Trust & Legal Anchor Strip */}
      <nav
        aria-label={isAr ? "معلومات المنصة والسياسات" : "Platform information and policies"}
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-3 border-t border-border/40 text-[11px]"
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <Link prefetch={false} href="/about" className="hover:text-foreground hover:underline transition-colors">
            {isAr ? "من نحن" : "About"}
          </Link>
          <Link prefetch={false} href="/contact" className="hover:text-foreground hover:underline transition-colors">
            {isAr ? "تواصل معنا" : "Contact"}
          </Link>
          <Link prefetch={false} href="/privacy" className="hover:text-foreground hover:underline transition-colors">
            {isAr ? "سياسة الخصوصية" : "Privacy Policy"}
          </Link>
          <Link prefetch={false} href="/terms" className="hover:text-foreground hover:underline transition-colors">
            {isAr ? "شروط الاستخدام" : "Terms of Use"}
          </Link>
        </div>
        <span className="text-muted-foreground/80">
          {isAr ? "ChunkMaster · تعلم الإنجليزية مجاناً" : "ChunkMaster · Free Bilingual Platform"}
        </span>
      </nav>
    </footer>
  );
}
