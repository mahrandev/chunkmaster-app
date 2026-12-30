"use client";

import React, { useState } from "react";
import { Bug, CheckCircle2, Lightbulb, Loader2, MessageSquare, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/hooks/use-translation";
import { cn } from "@/lib/utils";
import type { FeedbackCategory } from "@/components/shared/feedback-modal-context";

export function ContactForm() {
  const { t, isRTL } = useTranslation();

  const [category, setCategory] = useState<FeedbackCategory>("general");
  const [message, setMessage] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedOk, setSubmittedOk] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const categories: {
    id: FeedbackCategory;
    label: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: "general",
      label: t("feedback.categoryGeneral"),
      icon: <MessageSquare className="size-3.5" aria-hidden="true" />,
    },
    {
      id: "bug",
      label: t("feedback.categoryBug"),
      icon: <Bug className="size-3.5" aria-hidden="true" />,
    },
    {
      id: "feature",
      label: t("feedback.categoryFeature"),
      icon: <Lightbulb className="size-3.5" aria-hidden="true" />,
    },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmittedOk(false);

    const trimmed = message.trim();
    if (trimmed.length < 5) {
      const err = t("feedback.tooShortError");
      setErrorMsg(err);
      toast.error(err);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          message: trimmed,
          contactEmail: contactEmail.trim(),
          pageUrl: "/contact",
        }),
      });

      if (res.status === 429) {
        const err = t("feedback.rateLimitError");
        setErrorMsg(err);
        toast.error(err);
        return;
      }

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const err = data.error || t("common.actionFailed");
        setErrorMsg(err);
        toast.error(err);
        return;
      }

      toast.success(t("feedback.sentSuccess"));
      setMessage("");
      setSubmittedOk(true);
    } catch {
      const err = t("common.actionFailed");
      setErrorMsg(err);
      toast.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      dir={isRTL ? "rtl" : "ltr"}
      className="space-y-4 rounded-2xl border border-border/60 bg-card p-6 shadow-sm"
    >
      <div className="space-y-1">
        <h2 className="text-lg font-bold text-foreground">
          {isRTL ? "أرسل رسالة مباشرة" : "Send a Direct Message"}
        </h2>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {t("feedback.modalSubtitle")}
        </p>
      </div>

      {submittedOk ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-700 dark:text-emerald-300"
        >
          <CheckCircle2 className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="font-bold">{t("feedback.sentSuccess")}</p>
            <p className="opacity-90">
              {isRTL
                ? "نراجع الرسائل يومياً ونرد خلال 24 إلى 72 ساعة عند ترك بريد إلكتروني."
                : "We review messages daily and reply within 24 to 72 hours when an email is provided."}
            </p>
          </div>
        </div>
      ) : null}

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
        >
          {errorMsg}
        </div>
      ) : null}

      <div className="space-y-2">
        <Label className="text-xs font-semibold text-foreground">
          {t("feedback.categoryLabel")}
        </Label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {categories.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all cursor-pointer",
                  active
                    ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                    : "bg-muted/40 text-muted-foreground border-border/60 hover:bg-muted hover:text-foreground"
                )}
              >
                {cat.icon}
                <span className="truncate">{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <Label htmlFor="contact-message" className="font-semibold text-foreground">
            {t("feedback.messageLabel")}
          </Label>
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {message.length}/2000
          </span>
        </div>
        <Textarea
          id="contact-message"
          value={message}
          onChange={(e) => setMessage(e.target.value.slice(0, 2000))}
          placeholder={t("feedback.messagePlaceholder")}
          rows={5}
          required
          minLength={5}
          className="resize-y text-sm bg-background"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="contact-email" className="text-xs font-semibold text-foreground">
          {t("feedback.emailLabel")}
        </Label>
        <Input
          id="contact-email"
          type="email"
          dir="ltr"
          value={contactEmail}
          onChange={(e) => setContactEmail(e.target.value)}
          placeholder={t("feedback.emailPlaceholder")}
          className="h-10 text-xs bg-background"
        />
      </div>

      <Button
        type="submit"
        disabled={isSubmitting || message.trim().length < 5}
        className="w-full sm:w-auto text-xs h-10 px-6 font-bold bg-blue-600 text-white hover:bg-blue-500 gap-2 cursor-pointer"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            <span>{t("feedback.submitting")}</span>
          </>
        ) : (
          <>
            <Send className="size-3.5" aria-hidden="true" />
            <span>{t("feedback.submit")}</span>
          </>
        )}
      </Button>
    </form>
  );
}
