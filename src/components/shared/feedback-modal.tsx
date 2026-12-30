"use client";

import React, { useState } from "react";
import { usePathname } from "next/navigation";
import {
  Bug,
  Lightbulb,
  Loader2,
  MessageSquare,
  MessageSquarePlus,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import {
  useFeedbackModal,
  type FeedbackCategory,
} from "@/components/shared/feedback-modal-context";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/hooks/use-translation";
import { cn } from "@/lib/utils";

interface FeedbackModalProps {
  userEmail?: string | null;
}

export function FeedbackModal({ userEmail }: FeedbackModalProps) {
  const { isOpen, defaultCategory, closeFeedbackModal } = useFeedbackModal();
  const { t, isRTL } = useTranslation();
  const pathname = usePathname();

  const [category, setCategory] = useState<FeedbackCategory>(defaultCategory);
  const [message, setMessage] = useState("");
  const [contactEmail, setContactEmail] = useState(userEmail ?? "");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [prevOpen, setPrevOpen] = useState(isOpen);
  if (isOpen !== prevOpen) {
    setPrevOpen(isOpen);
    if (isOpen) {
      setCategory(defaultCategory);
      if (!contactEmail && userEmail) {
        setContactEmail(userEmail);
      }
    }
  }

  const categories: {
    id: FeedbackCategory;
    label: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: "bug",
      label: t("feedback.categoryBug"),
      icon: <Bug className="size-3.5" />,
    },
    {
      id: "feature",
      label: t("feedback.categoryFeature"),
      icon: <Lightbulb className="size-3.5" />,
    },
    {
      id: "general",
      label: t("feedback.categoryGeneral"),
      icon: <MessageSquare className="size-3.5" />,
    },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = message.trim();
    if (trimmed.length < 5) {
      toast.error(t("feedback.tooShortError"));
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
          pageUrl: pathname || "/",
        }),
      });

      if (res.status === 429) {
        toast.error(t("feedback.rateLimitError"));
        return;
      }

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || t("common.actionFailed"));
        return;
      }

      toast.success(t("feedback.sentSuccess"));
      setMessage("");
      closeFeedbackModal();
    } catch {
      toast.error(t("common.actionFailed"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && !isSubmitting) {
          closeFeedbackModal();
        }
      }}
    >
      <DialogContent
        className="sm:max-w-md border-border bg-card font-outfit"
        dir={isRTL ? "rtl" : "ltr"}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <span className="size-8 rounded-lg bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <MessageSquarePlus className="size-4" />
            </span>
            <span>{t("feedback.modalTitle")}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground leading-relaxed pt-1">
            {t("feedback.modalSubtitle")}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          {/* Category Picker */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold text-foreground">
              {t("feedback.categoryLabel")}
            </Label>
            <div className="grid grid-cols-3 gap-2">
              {categories.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-all cursor-pointer",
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

          {/* Message */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <Label htmlFor="feedback-message" className="font-semibold text-foreground">
                {t("feedback.messageLabel")}
              </Label>
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {message.length}/2000
              </span>
            </div>
            <Textarea
              id="feedback-message"
              value={message}
              onChange={(e) => setMessage(e.target.value.slice(0, 2000))}
              placeholder={t("feedback.messagePlaceholder")}
              rows={4}
              required
              minLength={5}
              className="resize-none text-sm bg-background"
            />
          </div>

          {/* Optional Contact Email */}
          <div className="space-y-1.5">
            <Label htmlFor="feedback-email" className="text-xs font-semibold text-foreground">
              {t("feedback.emailLabel")}
            </Label>
            <Input
              id="feedback-email"
              type="email"
              dir="ltr"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder={t("feedback.emailPlaceholder")}
              className="h-9 text-xs bg-background"
            />
          </div>

          <DialogFooter className="gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={closeFeedbackModal}
              disabled={isSubmitting}
              className="text-xs h-9"
            >
              {t("common.cancel")}
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || message.trim().length < 5}
              className="text-xs h-9 font-bold bg-blue-600 text-white hover:bg-blue-500 gap-1.5"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  <span>{t("feedback.submitting")}</span>
                </>
              ) : (
                <>
                  <Send className="size-3.5" />
                  <span>{t("feedback.submit")}</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
