"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Sparkles, Loader2, Lock, AlertTriangle, BookmarkPlus, Check } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { useAuthModal } from "@/components/shared/auth-modal-context";
import {
  AI_SPECIALTY_DOMAINS,
  LAST_AI_DOMAIN_STORAGE_KEY,
  resolveDefaultAiDomain,
  type AiDomainId,
} from "@/lib/ai-domains";

interface AiTutorModalProps {
  isOpen: boolean;
  onClose: () => void;
  chunk: string;
  isGuest?: boolean;
  onSaveToCardNotes?: (noteText: string) => Promise<boolean | void> | void;
}

interface ExplainResponse {
  explanation?: string;
  domain?: AiDomainId;
  error?: string;
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export function AiTutorModal({
  isOpen,
  onClose,
  chunk,
  isGuest = false,
  onSaveToCardNotes,
}: AiTutorModalProps) {
  const { t, isRTL } = useTranslation();
  const { openModal } = useAuthModal();

  const [selectedDomain, setSelectedDomain] = useState<AiDomainId | null>(null);
  const [explanations, setExplanations] = useState<Partial<Record<AiDomainId, string>>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [requiresAuthError, setRequiresAuthError] = useState(false);
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [savedDomainKey, setSavedDomainKey] = useState<AiDomainId | null>(null);

  // Reset helper cache state when the chunk changes (preserve remembered last domain highlight hint)
  useEffect(() => {
    const timer = setTimeout(() => {
      setExplanations({});
      setSelectedDomain(null);
      setError("");
      setRequiresAuthError(false);
      setLoading(false);
      setSavedDomainKey(null);
    }, 0);

    return () => clearTimeout(timer);
  }, [chunk]);

  const rememberedDomain =
    typeof window !== "undefined"
      ? resolveDefaultAiDomain(window.localStorage.getItem(LAST_AI_DOMAIN_STORAGE_KEY))
      : "business";

  const handleRequest = async (domain: AiDomainId) => {
    if (isGuest) return;

    setLoading(true);
    setError("");
    setRequiresAuthError(false);
    setSelectedDomain(domain);

    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(LAST_AI_DOMAIN_STORAGE_KEY, domain);
      } catch {
        // Ignore storage quota errors
      }
    }

    try {
      if (explanations[domain]) {
        setLoading(false);
        return;
      }

      const res = await fetch("/api/ai/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chunk, domain }),
      });

      if (res.status === 401) {
        setRequiresAuthError(true);
        setError(t("study.aiTutorGuestPrompt"));
        return;
      }

      if (!res.ok) {
        const data = (await res.json()) as ExplainResponse;
        throw new Error(data.error || (isRTL ? "فشل جلب التوضيح" : "Failed to fetch explanation"));
      }

      const data = (await res.json()) as ExplainResponse;
      setExplanations((prev) => ({
        ...prev,
        [domain]: data.explanation ?? "",
      }));
    } catch (err: unknown) {
      setError(getErrorMessage(err, isRTL ? "حدث خطأ غير متوقع" : "An unexpected error occurred"));
    } finally {
      setLoading(false);
    }
  };

  // Safe markdown parser helper to render bold (**text**) and simple lists/breaks
  const renderExplanation = (text: string) => {
    if (!text) return null;

    const lines = text.split("\n");
    return (
      <div
        className="space-y-3 text-foreground/90 font-outfit text-sm md:text-base leading-relaxed"
        dir="ltr"
        style={{ textAlign: "left" }}
      >
        {lines.map((line, index) => {
          let trimmed = line.trim();
          if (!trimmed) return <div key={index} className="h-2" />;

          const isListItem = trimmed.startsWith("- ") || trimmed.startsWith("* ");
          if (isListItem) {
            trimmed = trimmed.substring(2).trim();
          }

          const parts = trimmed.split(/\*\*([^*]+)\*\*/g);
          const content = parts.map((part, i) => {
            if (i % 2 === 1) {
              return (
                <strong key={i} className="font-extrabold text-blue-600 dark:text-blue-400">
                  {part}
                </strong>
              );
            }
            return part;
          });

          if (isListItem) {
            return (
              <ul key={index} className="list-disc pl-5 space-y-1 my-0.5">
                <li className="text-muted-foreground">
                  <span className="text-foreground/90">{content}</span>
                </li>
              </ul>
            );
          }

          return (
            <p key={index} className="my-1">
              {content}
            </p>
          );
        })}
      </div>
    );
  };

  const activeExplanation = selectedDomain ? explanations[selectedDomain] : undefined;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="max-w-2xl w-[95vw] sm:max-w-2xl max-h-[90vh] overflow-y-auto p-5 md:p-6 rounded-2xl bg-card/95 backdrop-blur-md border border-border/80 shadow-xl font-outfit"
        aria-describedby={undefined}
      >
        <DialogHeader className="flex flex-row items-center gap-2 pb-2">
          <div className="p-2 rounded-xl bg-blue-500/10 text-blue-500">
            <Sparkles className="size-5" />
          </div>
          <DialogTitle className="text-xl font-extrabold tracking-tight">
            {t("study.aiTutorTitle")}
          </DialogTitle>
        </DialogHeader>

        {/* Chunk Header display */}
        <div className="text-center font-bold text-2xl py-3 border-y border-border/40 bg-muted/20 rounded-xl my-3 select-none" dir="ltr">
          &ldquo;{chunk}&rdquo;
        </div>

        {/* Body content */}
        {isGuest ? (
          <div className="flex flex-col items-center justify-center text-center py-8 px-4 space-y-6">
            <div className="size-16 rounded-full bg-amber-500/15 flex items-center justify-center text-amber-500">
              <Lock className="size-8" />
            </div>
            <div className="space-y-2">
              <h3 className="text-lg font-bold text-foreground">
                {isRTL ? "ميزة خاصة بالمستخدمين المسجلين 🔒" : "Members-Only Feature 🔒"}
              </h3>
              <p className="text-sm text-muted-foreground max-w-sm">
                {t("study.aiTutorGuestPrompt")}
              </p>
            </div>
            <Button
              onClick={() => {
                onClose();
                openModal();
              }}
              className="bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-semibold py-2.5 px-6 rounded-xl shadow-md transition-all duration-300 transform hover:scale-[1.02] cursor-pointer"
            >
              {t("common.createAccount")}
            </Button>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground">
                {t("study.learnBySpecialtySubtitle")}
              </p>
              {/* Predefined 10 Specialty Pills (No Custom Option) */}
              <div className="grid grid-cols-2 sm:grid-cols-2 gap-2">
                {AI_SPECIALTY_DOMAINS.map((domain) => {
                  const isActive = selectedDomain === domain.id;
                  const isRemembered = !selectedDomain && rememberedDomain === domain.id;
                  return (
                    <button
                      key={domain.id}
                      type="button"
                      onClick={() => handleRequest(domain.id)}
                      disabled={loading}
                      className={`flex items-center justify-start gap-2 py-2.5 px-3 rounded-xl text-xs font-bold border transition-all duration-200 cursor-pointer text-start ${
                        isActive
                          ? "bg-blue-600/10 border-blue-500/50 text-blue-600 dark:text-blue-400 ring-1 ring-blue-500/20 shadow-sm"
                          : isRemembered
                          ? "bg-muted/45 border-blue-500/30 text-foreground hover:bg-muted/70"
                          : "bg-muted/30 border-border/40 text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                      } disabled:opacity-55 disabled:cursor-not-allowed`}
                    >
                      <span aria-hidden="true" className="text-sm shrink-0">
                        {domain.emoji}
                      </span>
                      <span className="truncate">
                        {isRTL ? domain.labelAr : domain.labelEn}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Explanation text display area */}
            <div className="relative min-h-[150px] bg-muted/20 border border-border/30 rounded-xl p-4 md:p-5 flex flex-col justify-center transition-all duration-300">
              {loading && (
                <div className="flex flex-col items-center justify-center gap-3 text-muted-foreground py-10 w-full">
                  <Loader2 className="size-8 animate-spin text-blue-500" />
                  <span className="text-xs font-semibold animate-pulse">
                    {isRTL ? "جارٍ إعداد الأمثلة في هذا التخصص..." : "Preparing examples for this specialty..."}
                  </span>
                </div>
              )}

              {error && !loading && (
                <div className="flex flex-col items-center justify-center gap-3 text-center py-10">
                  {requiresAuthError ? (
                    <>
                      <Lock className="size-8 text-amber-500" />
                      <p className="text-sm font-semibold text-foreground max-w-sm">{error}</p>
                      <Button
                        size="sm"
                        className="mt-2 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-semibold rounded-xl px-5 cursor-pointer"
                        onClick={() => {
                          onClose();
                          openModal(t("study.aiTutorGuestPrompt"));
                        }}
                      >
                        {t("auth.signInWithEmailCta")}
                      </Button>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="size-8 text-red-500" />
                      <p className="text-sm font-semibold text-red-500">{error}</p>
                      <Button
                        size="sm"
                        variant="outline"
                        className="mt-2"
                        onClick={() => selectedDomain && handleRequest(selectedDomain)}
                      >
                        {isRTL ? "إعادة المحاولة" : "Try Again"}
                      </Button>
                    </>
                  )}
                </div>
              )}

              {!selectedDomain && !loading && !error && (
                <div className="text-center text-muted-foreground py-10 space-y-2">
                  <Sparkles className="size-8 text-blue-400 mx-auto animate-pulse" />
                  <h4 className="text-sm font-bold text-foreground">
                    {t("study.learnBySpecialtyEmptyTitle")}
                  </h4>
                  <p className="text-xs max-w-sm mx-auto">
                    {t("study.learnBySpecialtyEmptyDesc")}
                  </p>
                </div>
              )}

              {selectedDomain && !loading && !error && activeExplanation && (
                <div
                  className="w-full h-full space-y-4"
                  dir="ltr"
                  style={{ textAlign: "left" }}
                >
                  {renderExplanation(activeExplanation)}
                  {onSaveToCardNotes && (
                    <div className="pt-3 border-t border-border/40 flex justify-end">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isSavingNote || savedDomainKey === selectedDomain}
                        onClick={async () => {
                          if (!activeExplanation || isSavingNote) return;
                          setIsSavingNote(true);
                          try {
                            const ok = await onSaveToCardNotes(activeExplanation);
                            if (ok !== false) {
                              setSavedDomainKey(selectedDomain);
                            }
                          } finally {
                            setIsSavingNote(false);
                          }
                        }}
                        className="h-8 text-xs font-semibold cursor-pointer gap-1.5"
                      >
                        {isSavingNote ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : savedDomainKey === selectedDomain ? (
                          <Check className="size-3.5 text-emerald-500" />
                        ) : (
                          <BookmarkPlus className="size-3.5 text-blue-500" />
                        )}
                        {savedDomainKey === selectedDomain
                          ? t("study.savedToNotes")
                          : t("study.saveToNotes")}
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
