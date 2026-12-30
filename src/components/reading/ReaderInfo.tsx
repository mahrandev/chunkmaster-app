import React, { useState } from "react";
import Image from "next/image";
import { BookOpen, RotateCcw } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { ReadingItem } from "@/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { getReadingIcon } from "@/components/reading/reading-icons";
import { AccentBadge } from "@/components/shared/accent-badge";
import { resolveStaticMediaUrl } from "@/lib/media-cdn";

interface ReaderInfoProps {
  item: ReadingItem;
  progressPercentage: number;
  bookmarkedParagraphIndex: number | null;
  setViewMode: (mode: "INFO" | "READER") => void;
  handleResetProgress: () => Promise<void>;
  scrollToParagraph: (index: number) => void;
}

export function ReaderInfo({
  item,
  progressPercentage,
  bookmarkedParagraphIndex,
  setViewMode,
  handleResetProgress,
  scrollToParagraph,
}: ReaderInfoProps) {
  const { t, isRTL } = useTranslation();
  const [coverFailed, setCoverFailed] = useState(false);
  const showCoverImage = Boolean(item.coverImage) && !coverFailed;

  const cefrColors = {
    A1: "bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/25",
    A2: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
    B1: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
    B2: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
  }[item.difficulty] || "bg-muted text-muted-foreground";

  const totalParagraphsInBook = item.chapters.reduce((sum, ch) => sum + ch.paragraphs.length, 0);

  return (
    <Card className="border border-border/60 bg-card shadow-xl overflow-hidden rounded-2xl">
      <CardContent className="p-6 sm:p-10 flex flex-col md:flex-row gap-8">
        {/* Cover Column */}
        <div className="w-full md:w-1/3 flex flex-col items-center justify-start shrink-0">
          {showCoverImage && item.coverImage ? (
            <div
              className="relative w-48 h-64 rounded-xl overflow-hidden shadow-2xl border border-border/60 group"
              style={{
                background: `linear-gradient(135deg, ${item.coverGradient.from}, ${item.coverGradient.to})`,
              }}
            >
              <Image
                src={resolveStaticMediaUrl(item.coverImage)}
                alt={item.title}
                fill
                unoptimized
                sizes="(max-width: 640px) 100vw, 192px"
                loading="eager"
                onError={() => setCoverFailed(true)}
                className="object-cover transition-transform duration-500 group-hover:scale-105"
              />
            </div>
          ) : (
            <div
              className="w-48 h-64 rounded-xl flex flex-col justify-between p-4 text-white shadow-2xl relative overflow-hidden border border-border/40"
              style={{
                background: `linear-gradient(135deg, ${item.coverGradient.from}, ${item.coverGradient.to})`,
              }}
            >
              <div className="absolute inset-0 bg-black/10 mix-blend-overlay" />
              <div className="flex justify-between items-start z-10">
                <Badge className="border-none bg-white/20 text-[9px] font-bold text-white py-0.5 px-1.5">
                  {isRTL ? item.genreAr : item.genre}
                </Badge>
              </div>
              <div className="flex flex-col items-center justify-center flex-grow z-10 py-4 text-center">
                {React.createElement(getReadingIcon(item.iconName), { className: "size-12 text-white/85 mb-3" })}
                <h4 className="font-extrabold text-sm line-clamp-3 px-1">
                  {isRTL ? item.titleAr : item.title}
                </h4>
              </div>
              <span className="text-[9px] text-white/60 font-semibold tracking-wider uppercase z-10 text-center truncate">
                {item.author}
              </span>
            </div>
          )}
        </div>

        {/* Details Column */}
        <div className="flex-1 space-y-6">
          <div>
            <span className="text-xs text-blue-400 font-bold uppercase tracking-widest">{item.author}</span>
            <h1 className="text-2xl font-black text-foreground tracking-tight sm:text-3xl mt-1">
              {isRTL ? item.titleAr : item.title}
            </h1>
            {isRTL && item.titleAr !== item.title && (
              <p className="text-sm text-muted-foreground font-medium mt-1">
                {item.title}
              </p>
            )}
          </div>

          {/* Tags Badges Row */}
          <div className="flex flex-wrap gap-2 items-center">
            <Badge className={cn("px-2.5 py-0.5 font-bold border text-xs", cefrColors)}>
              {item.difficulty}
            </Badge>
            <Badge className="bg-muted text-muted-foreground border border-border/60">
              {isRTL ? item.genreAr : item.genre}
            </Badge>
            {item.hasAudio && (
              <AccentBadge
                accent={item.narratorAccent ?? "US"}
                locale={isRTL ? "ar" : "en"}
                detailed
                dataTestId="reader-info-accent-badge"
              />
            )}
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-y border-border/60 py-4 text-center">
            <div className="space-y-1">
              <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">{t("reading.pages")}</p>
              <p className="text-lg font-extrabold text-foreground">{item.pagesCount || 100}</p>
            </div>
            <div className="space-y-1 border-y sm:border-y-0 sm:border-x border-border/60 py-2 sm:py-0">
              <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">{t("reading.chaptersCount")}</p>
              <p className="text-lg font-extrabold text-foreground">{item.chapters.length}</p>
            </div>
            <div className="space-y-1">
              <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">{t("reading.paragraphsCount")}</p>
              <p className="text-lg font-extrabold text-foreground">{totalParagraphsInBook}</p>
            </div>
          </div>

          {/* Description summary */}
          <div className="space-y-2">
            <h3 className="text-xs text-muted-foreground font-bold uppercase tracking-wider">{t("reading.descriptionLabel")}</h3>
            <p className="text-foreground/80 leading-relaxed text-sm">
              {isRTL
                ? (item.descriptionAr || item.description || "لا يوجد وصف متوفر.")
                : (item.description || item.descriptionAr || "No description available.")}
            </p>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Button
              onClick={() => {
                setViewMode("READER");
                if (bookmarkedParagraphIndex !== null) {
                  setTimeout(() => scrollToParagraph(bookmarkedParagraphIndex), 100);
                }
              }}
              className="bg-blue-600 text-white hover:bg-blue-500 font-bold px-6 py-5 rounded-xl shadow-lg shadow-blue-600/20 text-sm flex items-center justify-center gap-2 cursor-pointer transition-all w-full sm:w-auto"
            >
              <BookOpen className="size-4.5" />
              {progressPercentage > 0 ? t("reading.resume") : t("reading.start")}
              {progressPercentage > 0 && ` (${Math.round(progressPercentage)}%)`}
            </Button>

            {progressPercentage > 0 && (
              <Button
                onClick={handleResetProgress}
                variant="outline"
                className="border-red-500/20 text-red-400 hover:bg-red-500/10 hover:text-red-300 font-bold px-4 py-5 rounded-xl text-xs cursor-pointer transition-all w-full sm:w-auto justify-center"
              >
                <RotateCcw className="size-3.5" />
                {t("reading.resetProgress")}
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
