"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/use-translation";
import { ReadingItem } from "@/types";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Sparkles,
} from "lucide-react";
import { useReader } from "@/hooks/use-reader";
import { useReaderTts } from "@/hooks/use-reader-tts";
import { useAuthModal } from "@/components/shared/auth-modal-context";
import {
  buildReadingChapterContentId,
  getQuizQuestionsForChapter,
  loadReadingQuizFile,
  type ReadingQuizFile,
} from "@/lib/reading-quizzes";
import {
  FocusedCourseExam,
  type CourseExamResult,
} from "@/components/tests/focused-course-exam";

// Subcomponents
import { ReaderInfo } from "@/components/reading/ReaderInfo";
import { ReaderToolbar } from "@/components/reading/ReaderToolbar";
import { ReaderCanvas } from "@/components/reading/ReaderCanvas";
import { TranslationSidebar } from "@/components/reading/TranslationSidebar";
import { FloatingSelectionPopup } from "@/components/reading/FloatingSelectionPopup";
import { SmartSelectionBanner } from "@/components/reading/SmartSelectionBanner";

interface ReaderClientProps {
  item: ReadingItem;
  initialProgress: {
    chapterIndex: number;
    paragraphIndex: number;
    progressPercentage: number;
    maxProgressPercentage?: number;
  } | null;
  initialPassedQuizScores?: Record<string, number>;
  isGuest: boolean;
}

export function ReaderClient({
  item,
  initialProgress,
  initialPassedQuizScores,
  isGuest,
}: ReaderClientProps) {
  const { t, isRTL } = useTranslation();
  const { openModal } = useAuthModal();
  const [quizFile, setQuizFile] = useState<ReadingQuizFile | null>(null);
  const [isQuizOpen, setIsQuizOpen] = useState(false);
  const [passedQuizScores, setPassedQuizScores] = useState<Record<string, number>>(
    () => initialPassedQuizScores ?? {}
  );

  // Lazy-load reading quiz JSON for this specific work only inside the reader view
  useEffect(() => {
    let active = true;
    loadReadingQuizFile(item.id)
      .then((loaded) => {
        if (active && loaded) {
          setQuizFile(loaded);
        }
      })
      .catch(() => {
        // Quiz optional if failed to load
      });
    return () => {
      active = false;
    };
  }, [item.id]);

  // Hydrate guest quiz completion scores from Dexie
  useEffect(() => {
    if (!isGuest || typeof window === "undefined") return;
    let active = true;
    import("@/lib/db/guest-db")
      .then(({ getGuestDb }) =>
        getGuestDb()
          .guestLessonCompletions.filter(
            (row) =>
              (row.contentType === "READING" && row.contentId === item.id) ||
              (row.contentType === "READING_CHAPTER" &&
                row.contentId.startsWith(`${item.id}:ch:`))
          )
          .toArray()
      )
      .then((rows) => {
        if (!active || rows.length === 0) return;
        setPassedQuizScores((prev) => {
          const next = { ...prev };
          for (const row of rows) {
            if (typeof row.score !== "number" || row.score < 80) continue;
            if (row.contentType === "READING") {
              next.book = Math.max(next.book ?? 0, row.score);
            } else if (row.contentType === "READING_CHAPTER") {
              const chMatch = /:ch:(\d+)$/.exec(row.contentId);
              if (chMatch) {
                const key = `ch:${chMatch[1]}`;
                next[key] = Math.max(next[key] ?? 0, row.score);
              }
            }
          }
          return next;
        });
      })
      .catch(() => {
        // Ignore IndexedDB unavailability
      });
    return () => {
      active = false;
    };
  }, [isGuest, item.id]);

  // Cache the book content locally in IndexedDB whenever it is loaded
  useEffect(() => {
    if (typeof window !== "undefined" && item) {
      import("@/lib/db/guest-db")
        .then(({ getGuestDb }) =>
          getGuestDb().cachedBooks.put({
            id: item.id,
            data: item,
            cachedAt: new Date().toISOString(),
          })
        )
        .catch((err) => {
          console.error("Failed to cache book locally in IndexedDB:", err);
        });
    }
  }, [item]);

  const state = useReader({ item, initialProgress, isGuest, t, isRTL });

  const activeChapter = item.chapters[state.activeChapterIndex] || item.chapters[0];
  const readerTts = useReaderTts({
    itemId: item.id,
    chapterIndex: state.activeChapterIndex,
    paragraphs: activeChapter.paragraphs,
  });

  const requireAccountForAudio = () => {
    const message = isRTL
      ? "سجّل الدخول مجاناً بحساب Google للاستماع للكتب الصوتية المسجّلة."
      : "Sign in free with Google to listen to studio audiobooks.";
    toast.info(message);
    openModal(message);
  };

  const gatedReaderTts = isGuest
    ? {
        ...readerTts,
        play: requireAccountForAudio,
        togglePlayPause: requireAccountForAudio,
        playFromParagraph: requireAccountForAudio,
      }
    : readerTts;

  const activeQuizQuestions = getQuizQuestionsForChapter(
    quizFile,
    state.activeChapterIndex,
    item.chapters.length
  );
  const isChapterQuizMode = quizFile?.mode === "chapter";
  const activeQuizKey = isChapterQuizMode ? `ch:${state.activeChapterIndex}` : "book";
  const activeQuizPassedScore = passedQuizScores[activeQuizKey];
  const activeQuizTitle = isChapterQuizMode
    ? t("reading.quizChapterTitle", { chapter: state.activeChapterIndex + 1 })
    : t("reading.quizBookTitle");

  const handleQuizComplete = async (result: CourseExamResult): Promise<boolean> => {
    if (!result.passed) {
      return true;
    }

    const contentType = isChapterQuizMode ? "READING_CHAPTER" : "READING";
    const contentId = isChapterQuizMode
      ? buildReadingChapterContentId(item.id, state.activeChapterIndex)
      : item.id;

    try {
      if (isGuest) {
        const { getGuestDb } = await import("@/lib/db/guest-db");
        const db = getGuestDb();
        const existing = await db.guestLessonCompletions
          .where("[contentType+contentId]")
          .equals([contentType, contentId])
          .first();
        const mergedScore = existing?.score
          ? Math.max(existing.score, result.score)
          : result.score;
        const nowIso = new Date().toISOString();
        const completedAt = existing?.completedAt ?? nowIso;

        await db.guestLessonCompletions.put({
          id: existing?.id ?? `${contentType}:${contentId}`,
          contentType,
          contentId,
          level: item.difficulty,
          score: mergedScore,
          completedAt,
          updatedAt: nowIso,
        });
      } else {
        const res = await fetch("/api/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contentType,
            contentId,
            score: result.score,
          }),
        });
        if (!res.ok) {
          return false;
        }
      }

      setPassedQuizScores((prev) => ({
        ...prev,
        [activeQuizKey]: Math.max(prev[activeQuizKey] ?? 0, result.score),
      }));
      toast.success(t("reading.quizSavedToast", { score: result.score }));
      return true;
    } catch {
      return false;
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground py-6 relative">
      {/* ─── Floating Translation Trigger Popup ─── */}
      <FloatingSelectionPopup
        selectedChunk={state.selectedChunk}
        popupCoords={state.popupCoords}
        handleSelectionLookup={state.handleSelectionLookup}
      />

      <div className="-mx-4 sm:mx-auto max-w-4xl px-0 sm:px-6 lg:px-8 space-y-8 animate-in fade-in duration-300">
        {/* ─── Header Navigation Menu ─── */}
        <div className="flex items-center justify-between border-b border-border/20 pb-4 px-4 sm:px-0">
          <div className="flex items-center gap-3">
            <Button asChild variant="ghost" size="sm" className="gap-1.5 cursor-pointer rounded-xl hover:bg-muted text-muted-foreground hover:text-foreground">
              <Link prefetch={false} href="/reading">
                {isRTL ? <ArrowRight className="size-4" /> : <ArrowLeft className="size-4" />}
                <span className="text-xs font-bold">{t("common.back")}</span>
              </Link>
            </Button>
            <Badge className="bg-blue-600/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 hover:bg-blue-600/10 rounded-lg text-[10px] px-2 py-0.5">
              {item.type === "STORY"
                ? t("reading.storySingular")
                : item.type === "BOOK"
                ? t("reading.bookSingular")
                : t("reading.articleSingular")}
            </Badge>
          </div>

          {/* Mode Switcher */}
          <div className="flex bg-muted/40 p-0.5 rounded-xl border border-border/30 select-none">
            <button
              onClick={() => {
                readerTts.stop();
                state.setViewMode("INFO");
              }}
              className={cn(
                "px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer",
                state.viewMode === "INFO"
                  ? "bg-blue-600 text-white shadow-md shadow-blue-600/10"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {t("reading.bookInfo")}
            </button>
            <button
              onClick={() => state.setViewMode("READER")}
              className={cn(
                "px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer",
                state.viewMode === "READER"
                  ? "bg-blue-600 text-white shadow-md shadow-blue-600/10"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {t("reading.reader")}
            </button>
          </div>
        </div>

        {/* ─── Reading Info & Progress ─── */}
        {state.viewMode === "READER" && (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300 px-4 sm:px-0">
            <div>
              <span className="text-[10px] text-blue-400 font-bold uppercase tracking-widest">{item.author}</span>
              <h1 className="text-2xl font-black text-foreground tracking-tight sm:text-3xl mt-1">
                {isRTL ? item.titleAr : item.title}
              </h1>
              {item.chapters.length > 1 && (
                <p className="text-sm text-blue-400 font-bold mt-1">
                  {isRTL ? activeChapter.titleAr : activeChapter.title}
                </p>
              )}
            </div>

            {/* Progress bar */}
            <div className="flex items-center gap-3">
              <Progress value={state.progressPercentage} className="h-1.5 flex-1 bg-muted/60" />
              <span className="text-xs font-bold text-muted-foreground tracking-wider shrink-0 min-w-10 text-right">
                {Math.round(state.progressPercentage)}%
              </span>
            </div>
          </div>
        )}

        {state.viewMode === "INFO" ? (
          <ReaderInfo
            item={item}
            progressPercentage={state.progressPercentage}
            bookmarkedParagraphIndex={state.bookmarkedParagraphIndex}
            setViewMode={state.setViewMode}
            handleResetProgress={state.handleResetProgress}
            scrollToParagraph={state.scrollToParagraph}
          />
        ) : (
          <>
            <ReaderToolbar
              item={item}
              activeChapterIndex={state.activeChapterIndex}
              setActiveChapterIndex={state.setActiveChapterIndex}
              readerTts={gatedReaderTts}
              smartSelectActive={state.smartSelectActive}
              toggleSmartSelect={state.toggleSmartSelect}
              fontSize={state.fontSize}
              fontFamily={state.fontFamily}
              lineHeight={state.lineHeight}
              showSettings={state.showSettings}
              setShowSettings={state.setShowSettings}
              changeFontSize={state.changeFontSize}
              changeFontFamily={state.changeFontFamily}
              changeLineHeight={state.changeLineHeight}
              clearSmartSelection={state.clearSmartSelection}
            />
            <ReaderCanvas
              canvasRef={state.canvasRef}
              activeChapter={activeChapter}
              bookmarkedParagraphIndex={state.bookmarkedParagraphIndex}
              activeParagraphIndex={
                readerTts.isStaticAudio ? readerTts.activeParagraphIndex : null
              }
              isSpeakingParagraph={
                readerTts.isStaticAudio && readerTts.status === "playing"
              }
              onPlayParagraph={
                readerTts.isStaticAudio ? gatedReaderTts.playFromParagraph : undefined
              }
              smartSelectActive={state.smartSelectActive}
              selectionStart={state.selectionStart}
              selectionEnd={state.selectionEnd}
              handleBookmarkParagraph={state.handleBookmarkParagraph}
              handleTokenClick={state.handleTokenClick}
              fontSize={state.fontSize}
              fontFamily={state.fontFamily}
              lineHeight={state.lineHeight}
            />
            <SmartSelectionBanner
              smartSelectActive={state.smartSelectActive}
              smartSelectionText={state.getSmartSelectionText()}
              handleSmartSelectionLookup={state.handleSmartSelectionLookup}
              clearSmartSelection={state.clearSmartSelection}
            />

            {/* ─── Comprehension Quiz Card (End of Book / End of Chapter) ─── */}
            {activeQuizQuestions.length > 0 && (
              <div className="mx-4 sm:mx-0 rounded-2xl border border-blue-500/25 bg-blue-500/5 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <ClipboardCheck className="size-4 text-blue-500" />
                    <h3 className="text-sm sm:text-base font-extrabold text-foreground">
                      {activeQuizTitle}
                    </h3>
                    {typeof activeQuizPassedScore === "number" && (
                      <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 gap-1 text-[11px]">
                        <CheckCircle2 className="size-3" />
                        {t("reading.quizPassedBadge", { score: activeQuizPassedScore })}
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {isChapterQuizMode
                      ? t("reading.quizDescChapter")
                      : t("reading.quizDescBook")}
                  </p>
                </div>
                <Button
                  type="button"
                  onClick={() => {
                    readerTts.stop();
                    setIsQuizOpen(true);
                  }}
                  className="bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl shrink-0 cursor-pointer"
                >
                  {typeof activeQuizPassedScore === "number"
                    ? t("reading.quizRetakeBtn")
                    : t("reading.quizStartBtn")}
                </Button>
              </div>
            )}

            {/* ─── Floating Smart Selection Toggle Button ─── */}
            {state.viewMode === "READER" && (
              <div
                className={cn(
                  "fixed z-40 transition-all duration-300",
                  isRTL ? "left-6" : "right-6",
                  state.smartSelectActive && state.getSmartSelectionText()
                    ? "bottom-28"
                    : "bottom-6"
                )}
              >
                <Button
                  onClick={state.toggleSmartSelect}
                  size="icon"
                  className={cn(
                    "size-12 rounded-full shadow-2xl border cursor-pointer transition-all duration-300 flex items-center justify-center hover:scale-110 active:scale-95",
                    state.smartSelectActive
                      ? "bg-blue-600 hover:bg-blue-500 text-white border-blue-500 shadow-lg shadow-blue-600/30"
                      : "bg-card/90 backdrop-blur-md hover:bg-muted text-foreground/80 border-border/60 shadow-md"
                  )}
                  title={t("reading.smartSelectTooltip")}
                >
                  <Sparkles className={cn("size-5 transition-transform duration-300", state.smartSelectActive && "animate-pulse scale-110")} />
                </Button>
              </div>
            )}


            {/* ─── Chapter Navigation Footer ─── */}
            {item.chapters.length > 1 && (
              <div className="flex justify-between items-center border-t border-border/40 pt-6 animate-in fade-in duration-300 px-4 sm:px-0">
                <Button
                  disabled={state.activeChapterIndex === 0}
                  onClick={() => {
                    state.setActiveChapterIndex((prev) => prev - 1);
                    state.setBookmarkedParagraphIndex(null);
                    state.clearSmartSelection();
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  variant="outline"
                  size="sm"
                  className="gap-2 cursor-pointer font-bold"
                >
                  {isRTL ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
                  {t("reading.prevChapter")}
                </Button>

                <span className="text-xs text-muted-foreground font-semibold" dir="ltr">
                  {state.activeChapterIndex + 1} / {item.chapters.length}
                </span>

                <Button
                  disabled={state.activeChapterIndex === item.chapters.length - 1}
                  onClick={() => {
                    state.setActiveChapterIndex((prev) => prev + 1);
                    state.setBookmarkedParagraphIndex(null);
                    state.clearSmartSelection();
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  variant="outline"
                  size="sm"
                  className="gap-2 cursor-pointer font-bold"
                >
                  {t("reading.nextChapter")}
                  {isRTL ? <ChevronLeft className="size-4" /> : <ChevronRight className="size-4" />}
                </Button>
              </div>
            )}
          </>
        )}
      </div>

      {/* ─── Translator Overlay Sidebar / Popover Drawer ─── */}
      <TranslationSidebar
        showTranslator={state.showTranslator}
        setShowTranslator={state.setShowTranslator}
        lookupWord={state.lookupWord}
        lookupData={state.lookupData}
        loadingLookup={state.loadingLookup}
        savingCard={state.savingCard}
        isSavedInLibrary={state.isSavedInLibrary}
        errorMsg={state.errorMsg}
        authRequired={state.authRequired}
        handleTTS={state.handleTTS}
        handleAddToLibrary={state.handleAddToLibrary}
        setLookupData={state.setLookupData}
        setLookupWord={state.setLookupWord}
      />

      {isQuizOpen && activeQuizQuestions.length > 0 && (
        <FocusedCourseExam
          title={`${isRTL ? item.titleAr : item.title} — ${activeQuizTitle}`}
          questions={activeQuizQuestions}
          passingScore={80}
          onComplete={handleQuizComplete}
          onClose={() => setIsQuizOpen(false)}
        />
      )}
    </div>
  );
}
