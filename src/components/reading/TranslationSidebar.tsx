import React from "react";
import { WordLookupCardContent } from "@/components/shared/word-lookup-card-content";
import type { WordLookupData } from "@/hooks/use-word-lookup";
import { useTranslation } from "@/hooks/use-translation";
import { cn } from "@/lib/utils";

interface TranslationSidebarProps {
  showTranslator: boolean;
  setShowTranslator: (show: boolean) => void;
  lookupWord: string;
  lookupData: WordLookupData | null;
  loadingLookup: boolean;
  savingCard: boolean;
  isSavedInLibrary: boolean;
  errorMsg: string;
  authRequired?: boolean;
  handleTTS?: () => void;
  handleAddToLibrary: () => Promise<void>;
  setLookupData: (data: WordLookupData | null) => void;
  setLookupWord: (word: string) => void;
}

export function TranslationSidebar({
  showTranslator,
  setShowTranslator,
  lookupWord,
  lookupData,
  loadingLookup,
  savingCard,
  isSavedInLibrary,
  errorMsg,
  authRequired = false,
  handleAddToLibrary,
  setLookupData,
  setLookupWord,
}: TranslationSidebarProps) {
  const { isRTL } = useTranslation();

  React.useEffect(() => {
    if (showTranslator) {
      const originalStyle = window.getComputedStyle(document.body).overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = originalStyle;
      };
    }
  }, [showTranslator]);

  const handleClose = () => {
    setShowTranslator(false);
    setLookupData(null);
    setLookupWord("");
  };

  return (
    showTranslator && (
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 transition-all duration-300 animate-in fade-in-0 flex justify-end"
        onClick={handleClose}
      >
        {/* Main Slide Panel */}
        <div
          className={cn(
            "w-full max-w-md bg-card border-l border-border/40 h-full p-6 flex flex-col justify-between shadow-2xl relative select-none animate-in",
            isRTL
              ? "left-0 right-auto border-r border-l-0 slide-in-from-left-32"
              : "right-0 left-auto border-l border-r-0 slide-in-from-right-32"
          )}
          onClick={(e) => e.stopPropagation()}
        >
          <WordLookupCardContent
            lookupWord={lookupWord}
            lookupData={lookupData}
            loadingLookup={loadingLookup}
            savingCard={savingCard}
            isSavedInLibrary={isSavedInLibrary}
            errorMsg={errorMsg}
            authRequired={authRequired}
            onClose={handleClose}
            onAddToLibrary={handleAddToLibrary}
          />
        </div>
      </div>
    )
  );
}
