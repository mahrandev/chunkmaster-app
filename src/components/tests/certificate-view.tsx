"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "@/hooks/use-translation";
import { trackEvent } from "@/lib/analytics";
import {
  buildShareUrls,
  type PublicCertificateData,
} from "@/lib/share-utils";
import { downloadCertificatePng } from "@/lib/certificate-canvas";
import { CEFR_STYLES, getLevelStageLabel } from "@/components/shared/cefr-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

interface CertificateViewProps {
  certificate: PublicCertificateData;
  shareUrl: string;
}

export function CertificateView({ certificate, shareUrl }: CertificateViewProps) {
  const { isRTL } = useTranslation();
  const [copied, setCopied] = React.useState(false);

  const levelStage = getLevelStageLabel(certificate.cefrLevel, isRTL);
  const levelStyle = certificate.cefrLevel
    ? CEFR_STYLES[certificate.cefrLevel] || CEFR_STYLES.B1
    : "";

  const shareText = certificate.cefrLevel
    ? isRTL
      ? `حصلت على مستوى ${certificate.cefrLevel} (${certificate.overallScore}%) في اختبار تحديد مستوى الإنجليزية على ChunkMaster! اختبر مستواك مجاناً الآن:`
      : `I just achieved CEFR ${certificate.cefrLevel} (${certificate.overallScore}%) on ChunkMaster's English Placement Assessment! Test your level free:`
    : isRTL
    ? `حققت ${certificate.overallScore}% في اختبار ${certificate.titleAr} على ChunkMaster! جرّب الاختبار مجاناً:`
    : `I scored ${certificate.overallScore}% in ${certificate.titleEn} on ChunkMaster! Try the assessment free:`;

  const shareUrls = buildShareUrls({
    url: shareUrl,
    title: certificate.titleEn,
    text: shareText,
  });

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success(isRTL ? "تم نسخ رابط الشهادة!" : "Certificate link copied!");
      trackEvent("certificate_shared", {
        channel: "copy",
        testType: certificate.testType,
        cefrLevel: certificate.cefrLevel || "",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(isRTL ? "تعذّر نسخ الرابط" : "Could not copy link");
    }
  };

  const handleDownloadPng = () => {
    downloadCertificatePng(certificate, isRTL);
    toast.success(isRTL ? "تم تحميل صورة الشهادة!" : "Certificate PNG downloaded!");
    trackEvent("certificate_shared", {
      channel: "download_png",
      testType: certificate.testType,
      cefrLevel: certificate.cefrLevel || "",
    });
  };

  const trackExternalShare = (channel: string) => {
    trackEvent("certificate_shared", {
      channel,
      testType: certificate.testType,
      cefrLevel: certificate.cefrLevel || "",
    });
  };

  const formattedDate = new Date(certificate.issuedAt).toLocaleDateString(
    isRTL ? "ar-EG" : "en-US",
    {
      year: "numeric",
      month: "long",
      day: "numeric",
    }
  );

  return (
    <div className="min-h-screen bg-background text-foreground py-8 px-4 sm:px-6 lg:px-8 font-outfit">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 font-extrabold text-foreground hover:opacity-90 transition-opacity"
          >
            <span className="size-8 rounded-xl bg-blue-600 text-white flex items-center justify-center text-base font-black shadow-sm">
              C
            </span>
            <span className="text-lg tracking-tight">ChunkMaster</span>
          </Link>

          <Badge
            variant="outline"
            className="gap-1.5 px-3 py-1 text-xs font-mono border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
          >
            <ShieldCheck className="size-3.5" />
            <span>{certificate.certificateCode}</span>
          </Badge>
        </div>

        {/* Main Certificate Card */}
        <Card className="relative overflow-hidden border-2 border-blue-500/30 bg-gradient-to-br from-slate-950 via-blue-950/90 to-slate-900 text-white rounded-3xl shadow-2xl">
          <div className="pointer-events-none absolute -top-24 -right-24 size-64 rounded-full bg-blue-500/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-24 size-64 rounded-full bg-emerald-500/15 blur-3xl" />

          <CardContent className="relative p-6 sm:p-10 space-y-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2.5">
                <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                  <CheckCircle2 className="size-3.5" />
                  <span>
                    {isRTL ? "شهادة تقييم موثّقة" : "Verified Assessment Certificate"}
                  </span>
                </div>

                <p className="text-xs uppercase tracking-widest text-slate-400 font-semibold pt-1">
                  {isRTL ? "تُمنح هذه الشهادة إلى" : "Awarded To"}
                </p>

                <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white">
                  {certificate.holderName}
                </h1>

                <p className="text-base sm:text-lg font-bold text-blue-200">
                  {isRTL ? certificate.titleAr : certificate.titleEn}
                </p>
                <p className="text-xs text-slate-400">
                  {isRTL ? certificate.titleEn : certificate.titleAr}
                </p>
              </div>

              {/* Giant CEFR Level or Score Showcase */}
              <div
                className={cn(
                  "rounded-2xl border-2 px-7 py-5 flex flex-col items-center justify-center text-center min-w-[170px] shrink-0 shadow-lg bg-slate-900/70 backdrop-blur-md",
                  certificate.cefrLevel
                    ? levelStyle
                    : certificate.passed
                    ? "border-emerald-400/50 text-emerald-300"
                    : "border-blue-400/50 text-blue-200"
                )}
              >
                <span className="text-[11px] font-bold uppercase tracking-wider opacity-85">
                  {certificate.cefrLevel
                    ? isRTL
                      ? "المستوى المعتمد"
                      : "CEFR Level"
                    : isRTL
                    ? "النتيجة النهائية"
                    : "Overall Score"}
                </span>

                <span
                  dir="ltr"
                  className="text-5xl font-black tracking-tight leading-none my-1.5 text-white"
                >
                  {certificate.cefrLevel || `${certificate.overallScore}%`}
                </span>

                <span className="text-xs font-bold">
                  {certificate.cefrLevel
                    ? `${isRTL ? "الدرجة" : "Score"} ${certificate.overallScore}%${
                        levelStage ? ` · ${levelStage}` : ""
                      }`
                    : certificate.passed
                    ? isRTL
                      ? "ناجح بتفوق ✓"
                      : "Passed ✓"
                    : isRTL
                    ? "مكتمل"
                    : "Completed"}
                </span>
              </div>
            </div>

            {/* Section Breakdown */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
              {certificate.sections.map((section) => (
                <div
                  key={section.key}
                  className="rounded-2xl border border-white/10 bg-white/5 p-4 space-y-2.5 backdrop-blur-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-200">
                      {isRTL ? section.labelAr : section.labelEn}
                    </span>
                    <span dir="ltr" className="text-sm font-black text-blue-300">
                      {section.score}%
                    </span>
                  </div>
                  <Progress
                    value={section.score}
                    className="h-1.5 bg-white/10 [&>div]:bg-blue-400"
                  />
                </div>
              ))}
            </div>

            {/* Footer Meta */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/10 text-xs text-slate-400">
              <span>
                {isRTL ? "تاريخ الإصدار:" : "Issued:"} {formattedDate}
              </span>
              <span dir="ltr" className="font-mono text-blue-300">
                {certificate.certificateCode} · ChunkMaster
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Share & Download Strip */}
        <Card className="border-border/70 bg-card rounded-2xl">
          <CardContent className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-bold text-foreground flex items-center gap-2">
              <Award className="size-4 text-blue-500" />
              {isRTL ? "حمّل الشهادة أو شاركها:" : "Download or share this certificate:"}
            </span>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={handleDownloadPng}
                className="rounded-xl text-xs font-bold gap-1.5 bg-blue-600 hover:bg-blue-500 text-white"
              >
                <Download className="size-3.5" />
                <span>{isRTL ? "تحميل PNG" : "Download PNG"}</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopy}
                className="rounded-xl text-xs font-bold gap-1.5"
              >
                {copied ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5" />}
                <span>{isRTL ? "نسخ الرابط" : "Copy Link"}</span>
              </Button>

              <Button asChild variant="outline" size="sm" className="rounded-xl text-xs font-bold">
                <a
                  href={shareUrls.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackExternalShare("linkedin")}
                >
                  LinkedIn
                  <ExternalLink className="size-3 opacity-60" />
                </a>
              </Button>

              <Button asChild variant="outline" size="sm" className="rounded-xl text-xs font-bold">
                <a
                  href={shareUrls.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackExternalShare("whatsapp")}
                >
                  WhatsApp
                </a>
              </Button>

              <Button asChild variant="outline" size="sm" className="rounded-xl text-xs font-bold">
                <a
                  href={shareUrls.facebook}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackExternalShare("facebook")}
                >
                  Facebook
                </a>
              </Button>

              <Button asChild variant="outline" size="sm" className="rounded-xl text-xs font-bold">
                <a
                  href={shareUrls.x}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackExternalShare("x")}
                >
                  X
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Viral Acquisition CTA Banner */}
        <Card className="border-blue-500/30 bg-gradient-to-r from-blue-500/10 via-card to-emerald-500/10 rounded-3xl shadow-sm">
          <CardContent className="p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400">
                <Sparkles className="size-3.5" />
                <span>{isRTL ? "تحدّي تحديد المستوى المجاني" : "Free English Level Challenge"}</span>
              </div>
              <h2 className="text-xl font-extrabold text-foreground">
                {isRTL
                  ? "هل تريد معرفة مستواك الحقيقي في الإنجليزية؟"
                  : "Want to discover your real English level?"}
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground max-w-xl">
                {isRTL
                  ? "جرّب اختبار ChunkMaster المجاني في القواعد والقراءة والاستماع والكتابة بالذكاء الاصطناعي واحصل على شهادتك القابلة للمشاركة."
                  : "Take ChunkMaster's free 10-minute CEFR placement test across Grammar, Reading, Listening, and AI Writing and earn your own certificate."}
              </p>
            </div>

            <Button
              asChild
              size="lg"
              className="rounded-2xl font-extrabold text-sm bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-600/20 shrink-0 gap-2"
            >
              <Link href="/tests?utm_source=certificate&utm_medium=viral&utm_campaign=result_share">
                <span>
                  {isRTL
                    ? "ابدأ اختبار تحديد المستوى مجاناً (10 دقائق)"
                    : "Take the Free CEFR Placement Test"}
                </span>
                {isRTL ? <ArrowLeft className="size-4" /> : <ArrowRight className="size-4" />}
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
