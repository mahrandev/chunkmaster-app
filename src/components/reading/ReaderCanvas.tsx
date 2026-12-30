import React from "react";
import { Bookmark, Pause, Volume2 } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { Chapter } from "@/types";
import { cn } from "@/lib/utils";

interface ReaderCanvasProps {
  canvasRef: React.RefObject<HTMLDivElement | null>;
  activeChapter: Chapter;
  bookmarkedParagraphIndex: number | null;
  activeParagraphIndex?: number | null;
  isSpeakingParagraph?: boolean;
  onPlayParagraph?: (paragraphIndex: number) => void;
  smartSelectActive: boolean;
  selectionStart: { paragraphIndex: number; tokenIndex: number } | null;
  selectionEnd: { paragraphIndex: number; tokenIndex: number } | null;
  handleBookmarkParagraph: (index: number) => Promise<void>;
  handleTokenClick: (paragraphIndex: number, tokenIndex: number, token: string) => void;
  fontSize: string;
  fontFamily: string;
  lineHeight: string;
}

export function ReaderCanvas({
  canvasRef,
  activeChapter,
  bookmarkedParagraphIndex,
  activeParagraphIndex = null,
  isSpeakingParagraph = false,
  onPlayParagraph,
  smartSelectActive,
  selectionStart,
  selectionEnd,
  handleBookmarkParagraph,
  handleTokenClick,
  fontSize,
  fontFamily,
  lineHeight,
}: ReaderCanvasProps) {
  const { t } = useTranslation();

  // Text Tokenizer for individual word clicks, contractions/possessives safe, supports range highlighting
  const renderParagraphText = (text: string, paragraphIndex: number) => {
    // splits on words and contractions (e.g. don't, Holmes's) and preserves punctuation and spaces
    const tokens = text.split(/([a-zA-Z0-9]+(?:'[a-zA-Z0-9]+)*|[^a-zA-Z0-9\s]+)/g);

    return tokens.map((token, idx) => {
      const isWord = /^[a-zA-Z0-9]+(?:'[a-zA-Z0-9]+)*$/.test(token);

      // Determine if this token falls inside the smart selection range
      const isSelected =
        smartSelectActive &&
        selectionStart &&
        selectionStart.paragraphIndex === paragraphIndex &&
        idx >= Math.min(selectionStart.tokenIndex, selectionEnd ? selectionEnd.tokenIndex : selectionStart.tokenIndex) &&
        idx <= Math.max(selectionStart.tokenIndex, selectionEnd ? selectionEnd.tokenIndex : selectionStart.tokenIndex);

      if (isWord) {
        return (
          <span
            key={idx}
            onClick={() => handleTokenClick(paragraphIndex, idx, token)}
            className={cn(
              "cursor-pointer rounded px-0.5 transition-all duration-150 inline",
              isSelected
                ? "bg-blue-600/35 text-blue-950 dark:bg-blue-500/50 dark:text-blue-100 font-bold border-y border-blue-500/20"
                : "hover:bg-blue-500/10 hover:text-blue-600 dark:hover:bg-blue-500/25 dark:hover:text-blue-300"
            )}
          >
            {token}
          </span>
        );
      }

      // Highlight spaces or punctuation in selection range
      if (isSelected) {
        return (
          <span
            key={idx}
            className="bg-blue-600/35 dark:bg-blue-500/50 border-y border-blue-500/20 inline"
          >
            {token}
          </span>
        );
      }

      return <span key={idx}>{token}</span>;
    });
  };

  return (
    <div
      ref={canvasRef}
      className="bg-card border-y sm:border border-border/60 rounded-none sm:rounded-2xl px-4 py-6 sm:p-8 shadow-xl space-y-6 sm:space-y-8 select-text animate-in fade-in slide-in-from-bottom-4 duration-400"
    >
      {activeChapter.paragraphs.map((p) => {
        const isBookmarked = bookmarkedParagraphIndex === p.index;
        const isActiveAudio = activeParagraphIndex === p.index;
        return (
          <div
            key={p.index}
            id={`paragraph-${p.index}`}
            dir="ltr"
            className={cn(
              "relative group flex gap-1.5 sm:gap-3 px-0.5 sm:px-1.5 py-2 sm:p-3.5 rounded-xl transition-all duration-300",
              isActiveAudio
                ? "bg-emerald-500/[0.06] border border-emerald-500/25 shadow-inner"
                : isBookmarked
                  ? "bg-blue-600/5 border border-blue-500/20 shadow-inner"
                  : "border border-transparent"
            )}
          >
            {/* Paragraph Index/Number, Bookmark & Play button on hover */}
            <div className="flex flex-col items-center justify-start gap-1.5 shrink-0 pt-0.5 w-6 border-r pr-1 sm:pr-2 border-border/40 mr-0.5 sm:mr-1">
              <button
                type="button"
                onClick={() => handleBookmarkParagraph(p.index)}
                title={t("reading.bookmarkTooltip")}
                className={cn(
                  "cursor-pointer transition-opacity duration-200 outline-none",
                  isBookmarked
                    ? "text-blue-400 opacity-100"
                    : "text-muted-foreground/45 hover:text-blue-400 group-hover:opacity-100 opacity-65 sm:opacity-0"
                )}
              >
                <Bookmark className="size-4" fill={isBookmarked ? "currentColor" : "none"} />
              </button>
              {onPlayParagraph && (
                <button
                  type="button"
                  onClick={() => onPlayParagraph(p.index)}
                  title={t("reading.listenFromHere")}
                  aria-label={t("reading.listenFromHere")}
                  data-testid={`paragraph-play-${p.index}`}
                  className={cn(
                    "cursor-pointer transition-opacity duration-200 outline-none",
                    isActiveAudio
                      ? "text-emerald-600 dark:text-emerald-400 opacity-100"
                      : "text-muted-foreground/45 hover:text-emerald-500 group-hover:opacity-100 opacity-65 sm:opacity-0"
                  )}
                >
                  {isActiveAudio && isSpeakingParagraph ? (
                    <Pause className="size-3.5" />
                  ) : (
                    <Volume2 className="size-3.5" />
                  )}
                </button>
              )}
            </div>

            {/* Paragraph Text with clickable tokens */}
            <p
              className={cn(
                "text-foreground/90 flex-1 whitespace-pre-wrap select-text transition-all duration-200",
                {
                  "text-sm": fontSize === "sm",
                  "text-base": fontSize === "base",
                  "text-lg": fontSize === "lg",
                  "text-xl": fontSize === "xl",
                  "text-2xl": fontSize === "2xl",
                  "font-serif": fontFamily === "serif",
                  "font-sans": fontFamily === "sans",
                  "leading-normal": lineHeight === "normal",
                  "leading-relaxed": lineHeight === "relaxed",
                  "leading-loose": lineHeight === "loose",
                }
              )}
              style={{ textAlign: "left" }}
            >
              {renderParagraphText(p.text, p.index)}
            </p>
          </div>
        );
      })}
    </div>
  );
}
