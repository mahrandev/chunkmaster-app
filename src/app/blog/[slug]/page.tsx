import { notFound } from "next/navigation";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar, User, ArrowLeft, Clock, HelpCircle, Sparkles, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { blogPosts } from "@/data/blog-posts";
import { blogPostContent } from "@/data/blog-content";
import { absoluteUrl, getSiteUrl, serializeJsonLd } from "@/lib/seo";

interface PostPageProps {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false;
export const revalidate = false;

export async function generateStaticParams() {
  return blogPosts.map((post) => ({
    slug: post.slug,
  }));
}

export async function generateMetadata({ params }: PostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = blogPosts.find((p) => p.slug === slug);

  if (!post) {
    return {
      title: "Article Not Found",
      robots: { index: false, follow: false },
    };
  }

  return {
    title: post.title,
    description: post.description,
    alternates: {
      canonical: `/blog/${slug}`,
    },
  };
}

export default async function BlogPostPage({ params }: PostPageProps) {
  const { slug } = await params;
  const post = blogPosts.find((p) => p.slug === slug);
  const htmlContent = blogPostContent[slug];

  if (!post || !htmlContent) {
    notFound();
  }

  const isArabic = post.lang === "ar";
  const siteUrl = getSiteUrl();
  const postUrl = absoluteUrl(`/blog/${slug}`, siteUrl);
  const relatedPosts = blogPosts
    .filter((p) => p.slug !== post.slug)
    .sort((a, b) => Number(b.lang === post.lang) - Number(a.lang === post.lang))
    .slice(0, 3);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        "@id": postUrl,
        headline: post.title,
        description: post.description,
        image: absoluteUrl(`/blog/${slug}/opengraph-image`, siteUrl),
        datePublished: post.date,
        dateModified: post.date,
        inLanguage: post.lang || "en",
        mainEntityOfPage: {
          "@type": "WebPage",
          "@id": postUrl,
        },
        author: {
          "@type": "Organization",
          name: post.author,
          url: absoluteUrl("/about", siteUrl),
        },
        publisher: {
          "@type": "Organization",
          name: "ChunkMaster",
          url: siteUrl,
          logo: {
            "@type": "ImageObject",
            url: absoluteUrl("/pwa/icon-512.png", siteUrl),
            width: 512,
            height: 512,
          },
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
            name: "Blog",
            item: absoluteUrl("/blog", siteUrl),
          },
          {
            "@type": "ListItem",
            position: 3,
            name: post.title,
            item: postUrl,
          },
        ],
      },
      ...(post.faqs && post.faqs.length > 0
        ? [
            {
              "@type": "FAQPage",
              mainEntity: post.faqs.map((faq) => ({
                "@type": "Question",
                name: faq.q,
                acceptedAnswer: {
                  "@type": "Answer",
                  text: faq.a,
                },
              })),
            },
          ]
        : []),
    ],
  };

  return (
    <div className="min-h-screen bg-background text-foreground py-12 px-4 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <div className="max-w-3xl mx-auto space-y-8">
        {/* Navigation */}
        <Link
          href="/blog"
          className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors text-sm"
        >
          <ArrowLeft className="size-4" />{" "}
          {isArabic ? "العودة إلى المدونة" : "Back to Blog"}
        </Link>

        {/* Article Details Card */}
        <Card
          dir={post.dir || "ltr"}
          lang={post.lang || "en"}
          className="border border-border/60 bg-card p-6 md:p-10 overflow-hidden"
        >
          <CardContent className="p-0 space-y-6">
            <div className="space-y-4">
              <Badge className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-none hover:bg-blue-500/10 text-xs px-2.5 py-1">
                {post.category}
              </Badge>
              <h1 className="text-3xl md:text-4xl font-extrabold text-foreground tracking-tight leading-tight">
                {post.title}
              </h1>

              {/* Author / Date info */}
              <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground pt-2 pb-4 border-b border-border/60">
                <span className="flex items-center gap-1">
                  <User className="size-3.5" /> {post.author}
                </span>
                <span className="flex items-center gap-1">
                  <Calendar className="size-3.5" /> {post.date}
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="size-3.5" /> {post.readTime}
                </span>
              </div>
            </div>

            {/* Content Body */}
            <article
              className="blog-prose max-w-none text-foreground/90 text-sm md:text-base leading-relaxed"
              dangerouslySetInnerHTML={{ __html: htmlContent }}
            />

            {/* Editorial & Methodology Card (E-E-A-T) */}
            <div className="rounded-xl border border-border/60 bg-muted/25 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                  <ShieldCheck className="size-4 text-emerald-500 shrink-0" aria-hidden="true" />
                  <span>{post.author}</span>
                  <span className="text-muted-foreground font-normal">· {post.date}</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {isArabic
                    ? "محتوى تعليمي مراجَع وفق منهج FSRS (ts-fsrs) ومعيار CEFR A1–B2. إذا وجدت أي ملاحظة لغوية يمكنك مراسلتنا."
                    : "Reviewed against ChunkMaster's FSRS (ts-fsrs) and CEFR A1–B2 curriculum datasets. Questions or corrections are welcome."}
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs font-semibold shrink-0">
                <Link
                  href="/about"
                  className="text-blue-600 dark:text-blue-400 hover:underline"
                >
                  {isArabic ? "منهجيتنا" : "Methodology"}
                </Link>
                <Link
                  href="/contact"
                  className="text-muted-foreground hover:text-foreground hover:underline"
                >
                  {isArabic ? "تواصل معنا" : "Report an edit"}
                </Link>
              </div>
            </div>

            {/* Article FAQs */}
            {post.faqs && post.faqs.length > 0 && (
              <div className="pt-6 border-t border-border/60 space-y-4">
                <h2 className="text-lg font-extrabold text-foreground flex items-center gap-2">
                  <HelpCircle className="size-5 text-blue-500" />
                  <span>
                    {isArabic ? "أسئلة شائعة حول هذا الدليل" : "Frequently Asked Questions"}
                  </span>
                </h2>
                <div className="space-y-3">
                  {post.faqs.map((faq) => (
                    <div
                      key={faq.q}
                      className="rounded-xl border border-border/60 bg-muted/25 p-4 space-y-1.5"
                    >
                      <h3 className="text-sm font-bold text-foreground">{faq.q}</h3>
                      <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                        {faq.a}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* CTA Card */}
        <Card
          dir={post.dir || "ltr"}
          lang={post.lang || "en"}
          className="border-blue-500/25 bg-gradient-to-br from-blue-500/10 via-card to-emerald-500/10 p-6 md:p-8"
        >
          <CardContent className="p-0 flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                <Sparkles className="size-4 text-blue-500" />
                <span>
                  {isArabic
                    ? "ابدأ الاختبار والمذاكرة الذكية الآن مجاناً"
                    : "Start Studying & Testing Smarter Today"}
                </span>
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed max-w-md">
                {isArabic
                  ? "قيّم مستواك في 10 دقائق مجاناً بدون تسجيل، أو ابدأ حفظ الكلمات والتعبيرات بخوارزمية FSRS والنطق العصبي."
                  : "Take the free 10-minute CEFR placement test or start mastering vocabulary with FSRS spaced repetition and Neural TTS."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Button
                asChild
                variant="outline"
                className="font-semibold text-xs h-10 px-4"
              >
                <Link href="/tests">
                  {isArabic ? "اختبار تحديد المستوى" : "Free Level Test"}
                </Link>
              </Button>
              <Button
                asChild
                className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs h-10 px-5"
              >
                <Link href="/?auth=show">
                  {isArabic ? "ابدأ المذاكرة مجاناً" : "Start Free"}
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Related Guides */}
        <div dir={post.dir || "ltr"} lang={post.lang || "en"} className="space-y-3">
          <h3 className="text-sm font-bold text-foreground">
            {isArabic ? "مقالات وأدلة أخرى تهمك" : "More Learning Guides"}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {relatedPosts.map((rel) => (
              <Link key={rel.slug} href={`/blog/${rel.slug}`} className="block group">
                <Card
                  dir={rel.dir || "ltr"}
                  lang={rel.lang || "en"}
                  className="h-full border border-border/60 bg-card hover:border-blue-500/40 p-4 transition-all"
                >
                  <CardContent className="p-0 space-y-1.5">
                    <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400">
                      {rel.category}
                    </span>
                    <div className="text-xs font-bold text-foreground group-hover:text-blue-600 dark:group-hover:text-blue-400 line-clamp-2 leading-snug">
                      {rel.title}
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
