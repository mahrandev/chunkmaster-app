"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Award,
  Check,
  Copy,
  ExternalLink,
  EyeOff,
  Loader2,
  Share2,
} from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "@/hooks/use-translation";
import { trackEvent } from "@/lib/analytics";
import { buildShareUrls } from "@/lib/share-utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface ShareCertificateBarProps {
  attemptId: string;
  initialShareToken?: string | null;
  testType: "PLACEMENT";
  cefrLevel?: string | null;
  titleEn: string;
  titleAr: string;
  overallScore: number;
}

export function ShareCertificateBar({
  attemptId,
  initialShareToken = null,
  testType,
  cefrLevel,
  titleEn,
  titleAr,
  overallScore,
}: ShareCertificateBarProps) {
  const { isRTL } = useTranslation();
  const [shareToken, setShareToken] = useState<string | null>(initialShareToken);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  if (testType !== "PLACEMENT") {
    return null;
  }

  const shareUrl =
    shareToken && typeof window !== "undefined"
      ? `${window.location.origin}/certificate/${encodeURIComponent(shareToken)}`
      : shareToken
      ? `/certificate/${encodeURIComponent(shareToken)}`
      : "";

  const shareText = cefrLevel
    ? isRTL
      ? `حصلت على مستوى ${cefrLevel} (${overallScore}%) في اختبار تحديد مستوى الإنجليزية على ChunkMaster! اختبر مستواك مجاناً:`
      : `I achieved CEFR ${cefrLevel} (${overallScore}%) on ChunkMaster! Test your English level free:`
    : isRTL
    ? `حققت ${overallScore}% في اختبار ${titleAr} على ChunkMaster!`
    : `I scored ${overallScore}% in ${titleEn} on ChunkMaster!`;

  const shareUrls = buildShareUrls({
    url: shareUrl,
    title: titleEn,
    text: shareText,
  });

  const handleEnableShare = async () => {
    setBusy(true);
    try {
      const res = await fetch(
        `/api/tests/attempts/${encodeURIComponent(attemptId)}/share`,
        { method: "POST" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.shareToken) {
        toast.error(data.error || (isRTL ? "تعذّر إنشاء الشهادة" : "Failed to create share link"));
        return;
      }

      setShareToken(data.shareToken);
      const fullUrl =
        typeof window !== "undefined"
          ? `${window.location.origin}/certificate/${encodeURIComponent(data.shareToken)}`
          : data.shareUrl;

      if (typeof navigator !== "undefined" && navigator.clipboard && fullUrl) {
        await navigator.clipboard.writeText(fullUrl).catch(() => undefined);
      }

      toast.success(
        isRTL
          ? "تم إنشاء الشهادة ونسخ رابط المشاركة!"
          : "Certificate created & link copied!"
      );
      trackEvent("certificate_shared", {
        channel: "create",
        testType,
        cefrLevel: cefrLevel || "",
      });
    } catch {
      toast.error(isRTL ? "حدث خطأ غير متوقع" : "Unexpected error");
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeShare = async () => {
    setBusy(true);
    try {
      const res = await fetch(
        `/api/tests/attempts/${encodeURIComponent(attemptId)}/share`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        toast.error(isRTL ? "تعذّر إلغاء المشاركة" : "Failed to make certificate private");
        return;
      }
      setShareToken(null);
      toast.success(isRTL ? "تم تحويل الشهادة إلى خاصة" : "Certificate is now private");
    } catch {
      toast.error(isRTL ? "حدث خطأ غير متوقع" : "Unexpected error");
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success(isRTL ? "تم نسخ الرابط!" : "Link copied!");
      trackEvent("certificate_shared", {
        channel: "copy",
        testType,
        cefrLevel: cefrLevel || "",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(isRTL ? "تعذّر النسخ" : "Copy failed");
    }
  };

  const trackExternal = (channel: string) => {
    trackEvent("certificate_shared", {
      channel,
      testType,
      cefrLevel: cefrLevel || "",
    });
  };

  if (!shareToken) {
    return (
      <Card className="border-blue-500/30 bg-gradient-to-r from-blue-500/10 via-card to-emerald-500/10 rounded-2xl shadow-sm">
        <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="size-10 rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Award className="size-5" />
            </div>
            <div className="space-y-0.5">
              <h2 className="text-sm font-extrabold text-foreground">
                {isRTL
                  ? "شارك إنجازك كشهادة موثّقة"
                  : "Share Your Verified Result Certificate"}
              </h2>
              <p className="text-xs text-muted-foreground">
                {isRTL
                  ? "أنشئ رابط شهادة عام بصورة معاينة جاهزة لـ LinkedIn وWhatsApp (دون إظهار بريدك الإلكتروني)."
                  : "Generate a public certificate link with a custom social card for LinkedIn & WhatsApp (email stays private)."}
              </p>
            </div>
          </div>

          <Button
            type="button"
            onClick={handleEnableShare}
            disabled={busy}
            className="rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white gap-1.5 shrink-0"
          >
            {busy ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Share2 className="size-3.5" />
            )}
            <span>
              {isRTL
                ? "إنشاء ومشاركة شهادة النتيجة"
                : "Create & Share Result Certificate"}
            </span>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-emerald-500/30 bg-emerald-500/5 rounded-2xl shadow-sm">
      <CardContent className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
            <Award className="size-4" />
            <span>
              {isRTL
                ? "شهادتك جاهزة للمشاركة العامة"
                : "Your public certificate is active"}
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground">
            {isRTL
              ? "شاركها على LinkedIn أو WhatsApp أو افتح صفحة الشهادة لتحميلها كصورة PNG."
              : "Share on LinkedIn or WhatsApp, or open the certificate page to download PNG."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild size="sm" className="rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white gap-1.5">
            <Link href={`/certificate/${encodeURIComponent(shareToken)}`}>
              <span>{isRTL ? "عرض الشهادة" : "View Certificate"}</span>
              <ExternalLink className="size-3" />
            </Link>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopy}
            className="rounded-xl text-xs font-bold gap-1.5"
          >
            {copied ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5" />}
            <span>{isRTL ? "نسخ" : "Copy Link"}</span>
          </Button>

          <Button asChild variant="outline" size="sm" className="rounded-xl text-xs font-bold">
            <a
              href={shareUrls.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackExternal("linkedin")}
            >
              LinkedIn
            </a>
          </Button>

          <Button asChild variant="outline" size="sm" className="rounded-xl text-xs font-bold">
            <a
              href={shareUrls.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackExternal("whatsapp")}
            >
              WhatsApp
            </a>
          </Button>

          <Button asChild variant="outline" size="sm" className="rounded-xl text-xs font-bold">
            <a
              href={shareUrls.facebook}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackExternal("facebook")}
            >
              Facebook
            </a>
          </Button>

          <Button asChild variant="outline" size="sm" className="rounded-xl text-xs font-bold">
            <a
              href={shareUrls.x}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackExternal("x")}
            >
              X
            </a>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleRevokeShare}
            disabled={busy}
            className="rounded-xl text-xs text-muted-foreground hover:text-destructive gap-1"
          >
            <EyeOff className="size-3.5" />
            <span>{isRTL ? "إلغاء المشاركة" : "Make Private"}</span>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
