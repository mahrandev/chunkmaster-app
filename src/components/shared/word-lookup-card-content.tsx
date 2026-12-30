"use client";

import React from "react";
import { AlertTriangle, Check, Loader2, Lock, Plus, Volume2, X } from "lucide-react";
import { useAuthModal } from "@/components/shared/auth-modal-context";
import { ArabicHint } from "@/components/shared/arabic-hint";
import { ListenAccentButton } from "@/components/shared/listen-accent-button";
import { WordTypeBadge } from "@/components/shared/word-type-badge";
import { Button } from "@/components/ui/button";
import type { WordLookupData } from "@/hooks/use-word-lookup";
import { useTranslation } from "@/hooks/use-translation";
import { cn } from "@/lib/utils";

export interface WordLookupCardContentProps {
  lookupWord: string;
  lookupData: WordLookupData | null;
  loadingLookup: boolean;
  savingCard: boolean;
  isSavedInLibrary: boolean;
  errorMsg: string;
  authRequired?: boolean;
  onClose: () => void;
  onAddToLibrary: () => Promise<void>;
}

/**
 * Shared inner UI for interactive word/phrase lookup cards across Reading and Podcasts.
 */
export function WordLookupCardContent({
  lookupWord,
  lookupData,
  loadingLookup,
  savingCard,
  isSavedInLibrary,
  errorMsg,
  authRequired = false,
  onClose,
  onAddToLibrary,
}: WordLookupCardContentProps) {
  const { t, isRTL } = useTranslation();
  const { openModal } = useAuthModal();

  return (
    <>
      {/* Close button */}
      <button
        type="button"
        onClick={onClose}
        aria-label={t("common.cancel")}
        className={cn(
          "absolute top-4 text-muted-foreground hover:text-foreground transition-colors p-1 rounded-lg border border-border/40 cursor-pointer",
          isRTL ? "left-4" : "right-4"
        )}
      >
        <X className="size-4" />
      </button>

      {/* Translation content */}
      <div className="flex-1 overflow-y-auto space-y-6 pt-6 pr-2 min-h-0">
        <div
          dir="ltr"
          className={cn("space-y-1 text-start", isRTL ? "pl-10" : "pr-10")}
        >
          <span className="text-[10px] text-blue-400 font-extrabold uppercase tracking-widest block">
            {isRTL ? "الكلمة أو العبارة المحددة" : "Selected Chunk"}
          </span>
          <h2 className="text-xl font-bold text-foreground break-words select-text">
            {lookupWord}
          </h2>
        </div>

        {loadingLookup ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <Loader2 className="size-8 text-blue-500 animate-spin" />
            <p className="text-xs text-muted-foreground">
              {t("journey.fetchingDefinitions")}
            </p>
          </div>
        ) : authRequired ? (
          <div className="space-y-6 py-6 animate-in fade-in-0 duration-200">
            {lookupWord && (
              <div className="flex items-center gap-2" dir="ltr">
                <ListenAccentButton
                  text={lookupWord}
                  variant="outline"
                  size="sm"
                  ariaLabel={t("reading.tts")}
                  className="rounded-xl gap-1.5 border-border/60 hover:bg-blue-600 hover:text-white cursor-pointer text-xs font-semibold"
                >
                  <Volume2 className="size-4" />
                  {t("reading.tts")}
                </ListenAccentButton>
              </div>
            )}

            <div className="text-center py-8 px-5 bg-muted/30 border border-border/60 rounded-2xl space-y-4">
              <div className="size-14 rounded-full bg-amber-500/15 flex items-center justify-center text-amber-500 mx-auto">
                <Lock className="size-7" />
              </div>
              <div className="space-y-2">
                <h3 className="font-bold text-base text-foreground">
                  {t("auth.aiTranslateGuestTitle")}
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {t("auth.aiTranslateGuestDesc")}
                </p>
              </div>
              <Button
                type="button"
                onClick={() => {
                  onClose();
                  openModal(t("auth.aiTranslateGuestDesc"));
                }}
                className="w-full bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-bold py-5 px-6 rounded-xl shadow-md cursor-pointer"
              >
                {t("auth.signInWithEmailCta")}
              </Button>
            </div>
          </div>
        ) : lookupData ? (
          <div className="space-y-6 animate-in fade-in-0 duration-200">
            {/* Pronunciation & TTS */}
            <div className="flex gap-2 items-center" dir="ltr">
              {lookupData.ipa && (
                <span className="text-sm font-semibold text-foreground/80 bg-muted/60 px-3 py-1 rounded-lg">
                  {lookupData.ipa}
                </span>
              )}
              <ListenAccentButton
                text={lookupWord}
                variant="outline"
                size="sm"
                ariaLabel={t("reading.tts")}
                className="size-8 rounded-lg p-0 flex items-center justify-center border-border/60 hover:bg-blue-600 hover:text-white cursor-pointer"
              >
                <Volume2 className="size-4" />
              </ListenAccentButton>
            </div>

            {/* English Definition (Primary) */}
            <div className="space-y-2 text-start" dir="ltr">
              <span className="text-[10px] text-blue-400 font-extrabold uppercase tracking-widest block">
                {isRTL ? "التعريف بالإنجليزية" : "English Definition"}
              </span>
              <p className="text-sm text-foreground/90 select-text leading-relaxed bg-muted/40 p-4 rounded-xl border border-border/40">
                {lookupData.meaning}
              </p>
            </div>

            {/* POS & Grammar Type */}
            <div
              className="flex justify-between items-center text-xs border-b border-border/40 pb-3"
              dir="ltr"
            >
              <span className="text-muted-foreground">
                {isRTL ? "نوع الكلمة" : "Grammar / Part of Speech"}
              </span>
              <WordTypeBadge
                wordType={lookupData.wordType}
                size="sm"
                locale={isRTL ? "ar" : "en"}
              />
            </div>

            {/* Usage Example */}
            {lookupData.example && (
              <div className="space-y-2 text-start" dir="ltr">
                <span className="text-[10px] text-blue-400 font-extrabold uppercase tracking-widest block">
                  {isRTL ? "مثال في السياق" : "Context Example"}
                </span>
                <p className="text-xs italic text-muted-foreground leading-relaxed pl-3 border-l-2 border-blue-500/60 select-text">
                  &quot;{lookupData.example}&quot;
                </p>
              </div>
            )}

            {/* On-Demand Arabic Hint */}
            {lookupData.translationAr && (
              <div className="pt-1">
                <ArabicHint meaningAr={lookupData.translationAr} />
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-20 bg-card/20 border border-dashed border-border/60 rounded-2xl space-y-2 px-4">
            <AlertTriangle className="size-8 text-amber-500 mx-auto" />
            <h3 className="font-semibold text-sm text-foreground">
              {isRTL ? "فشلت الترجمة" : "Translation failed"}
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {errorMsg ||
                (isRTL
                  ? "غير قادر على جلب المعنى. يرجى المحاولة مرة أخرى."
                  : "Unable to fetch meaning. Please try again.")}
            </p>
          </div>
        )}
      </div>

      {/* Save Button Footer */}
      {lookupData && (
        <div className="border-t border-border/40 pt-4 mt-4 shrink-0">
          <Button
            type="button"
            disabled={savingCard || isSavedInLibrary}
            onClick={() => void onAddToLibrary()}
            className="w-full bg-blue-600 text-white font-bold py-3 hover:bg-blue-500 rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-blue-600/10"
          >
            {savingCard ? (
              <Loader2 className="size-4 animate-spin" />
            ) : isSavedInLibrary ? (
              <Check className="size-4" />
            ) : (
              <Plus className="size-4" />
            )}
            {isSavedInLibrary
              ? isRTL
                ? "تمت الإضافة للمكتبة"
                : "Added to Library"
              : t("reading.addToCards")}
          </Button>
        </div>
      )}
    </>
  );
}
