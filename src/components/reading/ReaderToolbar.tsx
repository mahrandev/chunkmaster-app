import React from "react";
import {
  Bookmark,
  BookOpen,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  Square,
  Type,
  Volume2,
} from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import type { UseReaderTtsReturn } from "@/hooks/use-reader-tts";
import { ReadingItem } from "@/types";
import { Button } from "@/components/ui/button";
import { AccentBadge } from "@/components/shared/accent-badge";
import { cn } from "@/lib/utils";

interface ReaderToolbarProps {
  item: ReadingItem;
  activeChapterIndex: number;
  setActiveChapterIndex: (index: number) => void;
  readerTts: UseReaderTtsReturn;
  smartSelectActive: boolean;
  toggleSmartSelect: () => void;
  fontSize: "sm" | "base" | "lg" | "xl" | "2xl";
  fontFamily: "serif" | "sans";
  lineHeight: "normal" | "relaxed" | "loose";
  showSettings: boolean;
  setShowSettings: (show: boolean) => void;
  changeFontSize: (size: "sm" | "base" | "lg" | "xl" | "2xl") => void;
  changeFontFamily: (family: "serif" | "sans") => void;
  changeLineHeight: (height: "normal" | "relaxed" | "loose") => void;
  clearSmartSelection: () => void;
}

export function ReaderToolbar({
  item,
  activeChapterIndex,
  setActiveChapterIndex,
  readerTts,
  smartSelectActive,
  toggleSmartSelect,
  fontSize,
  fontFamily,
  lineHeight,
  showSettings,
  setShowSettings,
  changeFontSize,
  changeFontFamily,
  changeLineHeight,
  clearSmartSelection,
}: ReaderToolbarProps) {
  const { t, isRTL } = useTranslation();

  return (
    <div className="relative z-30 bg-card/45 backdrop-blur-sm border border-border/40 rounded-2xl p-2.5 sm:p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 lg:gap-4 shadow-sm animate-in fade-in-0 duration-200">
      {/* Chapter Select */}
      {item.chapters.length > 1 ? (
        <div className="flex items-center gap-2.5 min-w-0 w-full lg:w-auto lg:shrink-0">
          <Bookmark className="size-4 text-blue-400 shrink-0" />
          <span className="text-xs text-muted-foreground font-bold shrink-0">{t("reading.chapters")}:</span>
          <select
            dir="ltr"
            value={activeChapterIndex}
            onChange={(e) => {
              setActiveChapterIndex(parseInt(e.target.value, 10));
              clearSmartSelection();
            }}
            className="bg-muted border border-border/50 text-foreground text-xs font-extrabold rounded-xl py-2 px-3 focus:outline-none focus:border-blue-500 cursor-pointer shadow-inner min-w-0 flex-1 max-w-full lg:min-w-[200px]"
          >
            {item.chapters.map((ch, idx) => (
              <option key={idx} value={idx}>
                {ch.title}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <div className="text-xs text-muted-foreground font-semibold flex items-center gap-1.5">
          <BookOpen className="size-4 text-blue-400" />
          <span>{item.title}</span>
        </div>
      )}

      {/* Tools Group */}
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        {/* Read Chapter Aloud & narrator badge (shown only when studio audio exists) */}
        {readerTts.isStaticAudio && (
          <>
            <Button
              type="button"
              onClick={readerTts.togglePlayPause}
              variant="outline"
              size="sm"
              disabled={readerTts.totalSegments === 0}
              className={cn(
                "gap-1.5 px-3 py-2 rounded-xl border border-border/60 text-foreground/80 hover:bg-muted font-bold text-xs cursor-pointer transition-all duration-200 shadow-sm",
                readerTts.status === "playing" &&
                  "bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500",
                readerTts.status === "paused" &&
                  "bg-blue-600/15 hover:bg-blue-600/25 text-blue-700 dark:text-blue-300 border-blue-500/40"
              )}
            >
              {readerTts.status === "loading" ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : readerTts.status === "playing" ? (
                <Pause className="size-3.5" />
              ) : readerTts.status === "paused" ? (
                <Play className="size-3.5" />
              ) : (
                <Volume2 className="size-3.5" />
              )}
              <span>
                {readerTts.status === "loading"
                  ? t("reading.preparingAudio")
                  : readerTts.status === "playing"
                    ? t("reading.pauseAudio")
                    : readerTts.status === "paused"
                      ? t("reading.resumeAudio")
                      : t("reading.listenChapter")}
              </span>
            </Button>

            {readerTts.status !== "idle" && readerTts.totalSegments > 0 && (
              <div
                dir="ltr"
                data-testid="reader-tts-controls"
                className="inline-flex items-center gap-1 rounded-xl border border-border/60 bg-muted/40 p-1"
              >
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={readerTts.prevSegment}
                  disabled={readerTts.segmentIndex <= 0}
                  aria-label={t("reading.prevSegment")}
                  title={t("reading.prevSegment")}
                  className="size-7 rounded-lg cursor-pointer"
                >
                  <SkipBack className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={readerTts.rewind5s}
                  aria-label={t("reading.rewind5s")}
                  title={t("reading.rewind5s")}
                  className="h-7 px-2 rounded-lg text-[11px] font-bold gap-1 cursor-pointer tabular-nums"
                >
                  <RotateCcw className="size-3" />
                  <span>-5s</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={readerTts.nextSegment}
                  disabled={readerTts.segmentIndex >= readerTts.totalSegments - 1}
                  aria-label={t("reading.nextSegment")}
                  title={t("reading.nextSegment")}
                  className="size-7 rounded-lg cursor-pointer"
                >
                  <SkipForward className="size-3.5" />
                </Button>
                <span
                  data-testid="reader-tts-segment-counter"
                  className="px-1.5 text-[11px] font-bold text-muted-foreground tabular-nums"
                >
                  {readerTts.segmentIndex + 1} / {readerTts.totalSegments}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={readerTts.stop}
                  aria-label={t("reading.stopAudio")}
                  title={t("reading.stopAudio")}
                  className="size-7 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                >
                  <Square className="size-3.5 fill-current" />
                </Button>
              </div>
            )}

            {/* Curated studio narrator accent badge */}
            <AccentBadge
              accent={item.narratorAccent ?? "US"}
              locale={isRTL ? "ar" : "en"}
              dataTestId="reader-toolbar-accent-badge"
              className="h-8 px-3"
            />
          </>
        )}

        {/* Smart Select Toggle */}
        <Button
          onClick={toggleSmartSelect}
          variant="outline"
          size="sm"
          title={t("reading.smartSelectTooltip")}
          className={cn(
            "gap-1.5 px-3.5 py-2 rounded-xl border border-border/60 text-foreground/80 hover:bg-muted font-bold text-xs cursor-pointer transition-all duration-200 shadow-sm",
            smartSelectActive && "bg-blue-600 hover:bg-blue-500 text-white border-blue-500 shadow-md shadow-blue-600/10"
          )}
        >
          <Sparkles className="size-3.5" />
          <span>{t("reading.smartSelect")}</span>
        </Button>

        {/* Font / Layout Settings */}
        <div className="relative">
          <Button
            onClick={() => setShowSettings(!showSettings)}
            variant="outline"
            size="sm"
            className={cn(
              "gap-1.5 px-3.5 py-2 rounded-xl border border-border/60 text-foreground/80 hover:bg-muted font-bold text-xs cursor-pointer shadow-sm",
              showSettings && "bg-muted text-foreground border-blue-500/40"
            )}
          >
            <Type className="size-3.5" />
            <span>{t("reading.fontSettings")}</span>
          </Button>

          {showSettings && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setShowSettings(false)}
              />
              <div
                className={cn(
                  "absolute mt-2 w-64 bg-card border border-border/60 rounded-xl shadow-2xl p-4 z-50 animate-in fade-in-0 zoom-in-95 duration-150 space-y-4",
                  isRTL ? "left-0" : "right-0"
                )}
              >
                {/* Font Size Selector */}
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                    {t("reading.fontSize")}
                  </span>
                  <div className="flex bg-muted/60 p-0.5 rounded-lg border border-border/40 select-none">
                    {(["sm", "base", "lg", "xl", "2xl"] as const).map((size) => (
                      <button
                        key={size}
                        onClick={() => changeFontSize(size)}
                        className={cn(
                          "flex-1 text-center py-1 rounded-md text-[10px] sm:text-xs font-semibold uppercase transition-all cursor-pointer",
                          fontSize === size
                            ? "bg-blue-600 text-white shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Font Family Selector */}
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                    {t("reading.fontFamily")}
                  </span>
                  <div className="flex bg-muted/60 p-0.5 rounded-lg border border-border/40 select-none">
                    {(["serif", "sans"] as const).map((family) => (
                      <button
                        key={family}
                        onClick={() => changeFontFamily(family)}
                        className={cn(
                          "flex-1 text-center py-1 rounded-md text-[10px] sm:text-xs font-semibold transition-all cursor-pointer",
                          fontFamily === family
                            ? "bg-blue-600 text-white shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {family === "serif" ? t("reading.serif") : t("reading.sans")}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Line Spacing Selector */}
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                    {t("reading.lineHeight")}
                  </span>
                  <div className="flex bg-muted/60 p-0.5 rounded-lg border border-border/40 select-none">
                    {(["normal", "relaxed", "loose"] as const).map((height) => (
                      <button
                        key={height}
                        onClick={() => changeLineHeight(height)}
                        className={cn(
                          "flex-1 text-center py-1 rounded-md text-[10px] sm:text-xs font-semibold transition-all cursor-pointer",
                          lineHeight === height
                            ? "bg-blue-600 text-white shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {height === "normal" ? t("reading.normal") : height === "relaxed" ? t("reading.relaxed") : t("reading.loose")}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
