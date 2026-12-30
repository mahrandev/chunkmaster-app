import React from "react";
import { Languages } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { Button } from "@/components/ui/button";

interface SmartSelectionBannerProps {
  smartSelectActive: boolean;
  smartSelectionText: string;
  handleSmartSelectionLookup: () => void;
  clearSmartSelection: () => void;
}

export function SmartSelectionBanner({
  smartSelectActive,
  smartSelectionText,
  handleSmartSelectionLookup,
  clearSmartSelection,
}: SmartSelectionBannerProps) {
  const { t } = useTranslation();

  if (!smartSelectActive || !smartSelectionText) return null;

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-lg bg-card/95 backdrop-blur-md border border-border/80 rounded-2xl shadow-2xl px-5 py-4 flex items-center justify-between gap-4 animate-in slide-in-from-bottom-8 duration-300">
      <div className="flex flex-col text-start min-w-0 flex-1">
        <span className="text-[10px] text-blue-400 font-extrabold uppercase tracking-widest block">
          {t("reading.smartSelectionLabel")}
        </span>
        <p className="text-sm font-semibold truncate text-foreground mt-0.5">
          &quot;{smartSelectionText}&quot;
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <Button
          size="sm"
          onClick={handleSmartSelectionLookup}
          className="bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-xs py-2 px-4 shadow-md shadow-blue-600/15 cursor-pointer flex items-center gap-1.5"
        >
          <Languages className="size-3.5" />
          {t("reading.translate")}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={clearSmartSelection}
          className="text-muted-foreground hover:text-foreground hover:bg-muted font-bold rounded-xl text-xs py-2 px-3 cursor-pointer"
        >
          {t("reading.clearSelection")}
        </Button>
      </div>
    </div>
  );
}
