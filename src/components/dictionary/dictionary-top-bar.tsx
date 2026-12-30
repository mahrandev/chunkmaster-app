"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, Brain } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/shared/language-switcher";

export function DictionaryTopBar() {
  const { isRTL } = useTranslation();
  const BackArrow = isRTL ? ArrowRight : ArrowLeft;

  return (
    <header
      dir={isRTL ? "rtl" : "ltr"}
      className="sticky top-0 z-40 border-b border-border/80 bg-card/95 dark:border-border/60 dark:bg-background/95 backdrop-blur-md"
    >
      <div className="max-w-5xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2 min-w-0">
        <Link
          href="/"
          className="inline-flex items-center gap-2 min-w-0 font-extrabold text-foreground tracking-tight hover:opacity-90 transition-opacity"
        >
          <span className="size-8 rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 text-white flex items-center justify-center shadow-sm shrink-0">
            <Brain className="size-4" />
          </span>
          <span className="hidden min-[340px]:inline text-sm sm:text-base font-outfit truncate">ChunkMaster</span>
        </Link>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <LanguageSwitcher size="sm" align="end" />

          <Button
            asChild
            size="sm"
            variant="outline"
            className="h-9 px-2.5 sm:px-3.5 rounded-xl text-xs font-bold gap-1.5 shrink-0"
          >
            <Link href="/">
              <BackArrow className="size-3.5" />
              <span>{isRTL ? "العودة للتطبيق" : "Back to App"}</span>
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
