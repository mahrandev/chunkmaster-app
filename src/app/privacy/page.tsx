import type { Metadata } from "next";
import Link from "next/link";
import { Database, Lock, Shield, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { PublicPageShell } from "@/components/shared/public-page-shell";
import { absoluteUrl, getSiteUrl, serializeJsonLd } from "@/lib/seo";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Privacy Policy — سياسة الخصوصية",
  description:
    "How ChunkMaster handles guest IndexedDB data, optional account sign-in, analytics, AI evaluation requests, and user data deletion rights.",
  alternates: {
    canonical: "/privacy",
  },
};

export default function PrivacyPage() {
  const siteUrl = getSiteUrl();
  const pageUrl = absoluteUrl("/privacy", siteUrl);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": pageUrl,
        name: "ChunkMaster Privacy Policy",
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
            name: "Privacy Policy",
            item: pageUrl,
          },
        ],
      },
    ],
  };

  return (
    <PublicPageShell activePath="/privacy">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <div className="space-y-8">
        <section dir="ltr" lang="en" className="space-y-3">
          <Badge className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-none text-xs font-bold px-3 py-1">
            Last Updated: 2026-12-23
          </Badge>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-foreground">
            Privacy Policy
          </h1>
          <p className="text-base text-muted-foreground leading-relaxed">
            ChunkMaster is designed around local-first privacy. You can study vocabulary, listen to
            courses, read stories, and take the CEFR placement test without creating an account. This
            policy explains clearly what data is stored locally, what is synced if you sign in, and
            how third-party analytics and AI features operate.
          </p>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5" dir="ltr" lang="en">
          <Card className="border-border/60 bg-card">
            <CardContent className="p-6 space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-foreground">
                <Database className="size-4 text-blue-500 shrink-0" aria-hidden="true" />
                <h2>1. Local-First Guest Storage</h2>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                When you use ChunkMaster as a guest, your flashcards, FSRS review intervals, reading
                bookmarks, completed lessons, and cached Neural TTS audio remain stored strictly inside
                your own browser (<code className="text-xs font-mono">IndexedDB</code> via Dexie) and
                <code className="text-xs font-mono">localStorage</code>. We never sell or share your
                personal learning records.
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card">
            <CardContent className="p-6 space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-foreground">
                <Lock className="size-4 text-blue-500 shrink-0" aria-hidden="true" />
                <h2>2. Optional Account, Sync &amp; Web Push</h2>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                If you choose to sign in via NextAuth (Google OAuth, GitHub OAuth, or email magic link),
                we store your profile identifier (name, email, avatar preset/URL) and learning progress
                in our PostgreSQL database (hosted on Neon) solely to synchronize your cards, streaks,
                XP, and test reports across devices. Public certificates are disabled by default and
                only published when you explicitly mint a share link. If you optionally enable daily
                study reminders in Settings, your browser&apos;s Web Push subscription endpoint and
                encryption keys are stored solely to deliver those notifications and can be revoked
                at any time.
              </p>
              <p className="text-sm text-muted-foreground leading-relaxed">
                In the optional Discord pilot, a short-lived check shows your Discord username before
                you confirm. We use your Discord ID and server roles to manage voice access. Members
                can see your practice role. We collect no voice or messages through this link.
                Unlink in Settings to remove the association once access is reconciled.
                Your highest confirmed practice level stays on your learning account until deletion.
                If enabled, speaking activities appear in the channel and profile replies are private.
                Check In shares your name and Discord identity with instructors and admins for attendance.
                Closing a session clears its roster. Unclosed rosters expire after 24 hours and are
                cleared when the next session opens. The bot processes the PDF and vocabulary you
                choose to share in Discord and saves cards only on request.
                We store shared instructor summaries and make them available to synced club members.
                Please leave personal details out of corrections. Your approved day count,
                saved expressions and instructor-confirmed speaking rewards stay on your learning account
                after unlinking. Speaking standings show counts without names.
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card">
            <CardContent className="p-6 space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-foreground">
                <Shield className="size-4 text-blue-500 shrink-0" aria-hidden="true" />
                <h2>3. Analytics, Errors &amp; AI/TTS Processing</h2>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                ChunkMaster uses privacy-conscious product analytics and diagnostics (Vercel Web
                Analytics, Speed Insights, Google Analytics 4, and Sentry) to
                detect crashes and improve page speed and learning UX. When you submit writing
                responses, AI card tutor queries, speech-to-text, Neural TTS audio requests, or
                feedback messages, only the relevant prompt text, vocabulary item, or speech input
                is processed across our AI/TTS providers (Google Gemini, Cerebras, Groq, Mistral,
                Cloudflare Workers AI, Deepgram, OpenRouter, and optional Azure Speech) or stored in
                our feedback database.
              </p>
              <p className="text-sm text-muted-foreground leading-relaxed">
                My Plan sends your survey answers and an available placement summary to our AI
                providers. Avoid personal details in notes. We keep the latest plan and renewal
                date with your account. We do not keep a separate copy of your answers.
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card">
            <CardContent className="p-6 space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-foreground">
                <Trash2 className="size-4 text-blue-500 shrink-0" aria-hidden="true" />
                <h2>4. Your Rights &amp; Data Deletion</h2>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                You can clear guest data anytime from your browser settings or revoke public placement
                certificate links from your report page. Signed-in learners may request complete
                account and cloud progress deletion at any time via our{" "}
                <Link href="/contact" className="text-blue-600 dark:text-blue-400 underline font-medium">
                  Contact page
                </Link>{" "}
                or account settings.
              </p>
            </CardContent>
          </Card>
        </div>

        <Card dir="rtl" lang="ar" className="border-border/60 bg-muted/25">
          <CardContent className="p-6 space-y-3">
            <h2 className="text-lg font-extrabold text-foreground">ملخص سياسة الخصوصية بالعربية</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              في تجربة Discord الاختيارية نعرض اسمك مؤقتًا قبل التأكيد ونستخدم معرّفك ورتب السيرفر
              لإدارة دخول الرومات الصوتية. رتبة الممارسة ظاهرة للأعضاء. لا نجمع المحادثات أو الصوت عبر
              الربط. يمكنك فك الربط من الإعدادات، ونحذف الارتباط بعد التحقق من سحب الوصول.
              نحتفظ بأعلى رتبة ممارسة مؤكدة حتى حذف حسابك على الموقع.
              عند تفعيل الأوامر، تظهر أنشطة المحادثة في القناة ويظهر ردّ الملف الشخصي لك وحدك.
              عند تسجيل الحضور، يظهر اسمك وحسابك على Discord للمدرّس والإدارة. يُحذف الكشف عند
              إغلاق الجلسة، أو تنتهي صلاحيته بعد ٢٤ ساعة ويُحذف عند فتح الجلسة التالية.
              يعالج البوت ملف الدرس والكلمات التي تختار مشاركتها ويحفظ البطاقات عند طلبك فقط.
              نحفظ ملخصات المدرّس المشتركة ونعرضها لأعضاء النادي المرتبطين. لا تذكر بيانات شخصية في التصحيحات.
              يظل عداد أيام المشاركة والبطاقات التي حفظتها ومكافآت المشاركة المعتمدة في حسابك بعد فك الربط.
              يعرض ترتيب المحادثة عدد أيام المشاركة دون أسماء.
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              نحترم خصوصيتك بالكامل: في وضع الزائر تُحفظ بطاقاتك ومراجعات FSRS وتقدم الدروس محلياً
              داخل متصفحك عبر IndexedDB ولا تغادر جهازك. عند تسجيل الدخول اختيارياً (عبر Google أو
              GitHub أو البريد)، تُحفظ بيانات المزامنة والشهادات في قاعدة بيانات PostgreSQL آمنة فقط
              لتمكينك من المذاكرة عبر أجهزتك. عند تفعيل تذكيرات المراجعة من الإعدادات، يُحفظ اشتراك
              إشعارات المتصفح (Web Push) فقط لإرسال التذكير اليومي ويمكنك إلغاؤه في أي وقت. وعند
              استخدام ميزات الذكاء الاصطناعي أو النطق الصوتي، يُرسل فقط نص السؤال أو الكلمة أو
              التسجيل المعني إلى مزوّدي الخدمة المعتمدين لدينا (Google Gemini وCerebras وGroq
              وMistral وCloudflare Workers AI وDeepgram وOpenRouter وAzure Speech الاختياري).
              ميزة «خطتي» ترسل إجابات الاستبيان وملخص التقييم المتاح إلى مزوّدي الذكاء الاصطناعي.
              تجنّب كتابة بيانات شخصية. نحفظ آخر خطة وتاريخ التجديد في حسابك دون نسخة منفصلة من إجاباتك.
              لا نبيع بيانات المتعلمين أبداً، وتظل شهادات اختبار المستوى خاصة ما لم تقم أنت بإنشاء
              رابط مشاركة علني لها. يمكنك طلب حذف حسابك وبياناتك السحابية في أي وقت عبر{" "}
              <Link href="/contact" className="text-blue-600 dark:text-blue-400 underline">
                صفحة التواصل
              </Link>
              .
            </p>
          </CardContent>
        </Card>
      </div>
    </PublicPageShell>
  );
}
