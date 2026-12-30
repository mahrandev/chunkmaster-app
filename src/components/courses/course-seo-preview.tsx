import Link from "next/link";
import {
  ArrowLeft,
  Award,
  BookA,
  BookOpen,
  Clapperboard,
  Headphones,
  ListOrdered,
  Lock,
  Sparkles,
} from "lucide-react";
import type {
  CurriculumLevel,
  EssentialBookNumber,
} from "@/data/curriculum-levels";
import type { ListeningTrack } from "@/data/listening-tracks";
import type { ShadowingClip, ShadowingKeyChunk } from "@/data/shadowing-clips";
import type { ReadingItem } from "@/types";
import type { EssentialMainWord } from "@/types/vocabulary";
import { getUnlockedLevels } from "@/lib/active-level";
import { GrammarFormula } from "@/components/listening/grammar-formula";
import { WordTypeBadge } from "@/components/shared/word-type-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export type CourseSeoPreviewProps =
  | {
      kind: "reading";
      item: ReadingItem;
      requiredLevel: CurriculumLevel;
      maxUnlockedLevel: CurriculumLevel;
      backHref: string;
    }
  | {
      kind: "listening";
      track: ListeningTrack;
      requiredLevel: CurriculumLevel;
      maxUnlockedLevel: CurriculumLevel;
      backHref: string;
    }
  | {
      kind: "shadowing";
      clip: ShadowingClip;
      requiredLevel: CurriculumLevel;
      maxUnlockedLevel: CurriculumLevel;
      backHref: string;
    }
  | {
      kind: "vocabulary";
      bookNum: EssentialBookNumber;
      unitNum: number;
      words: EssentialMainWord[];
      requiredLevel: CurriculumLevel;
      maxUnlockedLevel: CurriculumLevel;
      backHref: string;
    };

function truncateText(text: string, maxChars: number): string {
  const clean = text.trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, maxChars).trimEnd()}…`;
}

function getReadingExcerptParagraphs(item: ReadingItem): string[] {
  const firstChapter = item.chapters[0];
  if (!firstChapter) return [];
  const raw = firstChapter.paragraphs
    .slice(0, 2)
    .map((p) => p.text.trim())
    .filter(Boolean);
  let remaining = 1200;
  const bounded: string[] = [];
  for (const paragraph of raw) {
    if (remaining <= 0) break;
    const clipped = truncateText(paragraph, remaining);
    bounded.push(clipped);
    remaining -= clipped.length;
  }
  return bounded;
}

function extractShadowingKeyChunks(clip: ShadowingClip): ShadowingKeyChunk[] {
  const seen = new Set<string>();
  const collected: ShadowingKeyChunk[] = [];
  for (const cue of clip.cues) {
    for (const chunk of cue.keyChunks ?? []) {
      const normalized = chunk.chunk.trim().toLowerCase();
      if (!normalized || seen.has(normalized)) continue;
      seen.add(normalized);
      collected.push(chunk);
      if (collected.length >= 8) return collected;
    }
  }
  return collected;
}

/**
 * Pure Server Component rendered on locked A2–B2 course detail pages.
 * Exposes genuine, pedagogy-safe bilingual preview content for search engines,
 * AI crawlers, and visitors while keeping interactive playback, quizzes, and
 * 100% completion gated behind level progression.
 */
export function CourseSeoPreview(props: CourseSeoPreviewProps) {
  const { requiredLevel, maxUnlockedLevel, backHref } = props;
  const unlockedList = getUnlockedLevels(maxUnlockedLevel).join(" · ");

  const courseMeta = (() => {
    switch (props.kind) {
      case "reading":
        return {
          labelEn: "Immersive Reading Library",
          labelAr: "مكتبة القراءة المتدرجة",
          Icon: BookOpen,
        };
      case "listening":
        return {
          labelEn: `Guided Listening · Lesson #${props.track.orderInLevel}`,
          labelAr: "كورس الاستماع المتدرج",
          Icon: Headphones,
        };
      case "shadowing":
        return {
          labelEn: `Animation Shadowing · ~${props.clip.durationSeconds}s`,
          labelAr: "الترديد الصوتي (Shadowing)",
          Icon: Clapperboard,
        };
      case "vocabulary":
        return {
          labelEn: `Core Vocabulary · Book ${props.bookNum} · Unit ${props.unitNum}`,
          labelAr: "كورس الكلمات الأساسية",
          Icon: BookA,
        };
    }
  })();

  const CourseIcon = courseMeta.Icon;

  return (
    <div className="max-w-4xl mx-auto py-6 sm:py-10 space-y-6 font-outfit">
      {/* Top Back Navigation & Badges */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          prefetch={false}
          href={backHref}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>Back to Level {maxUnlockedLevel} · العودة</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Badge className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-none text-xs font-bold gap-1.5">
            <CourseIcon className="size-3.5" aria-hidden="true" />
            <span>{courseMeta.labelEn}</span>
          </Badge>
          <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-xs font-bold gap-1">
            <Lock className="size-3" aria-hidden="true" />
            <span>CEFR {requiredLevel} Preview</span>
          </Badge>
          <Badge variant="outline" className="text-xs font-semibold">
            Unlocked: {unlockedList}
          </Badge>
        </div>
      </div>

      {/* Main Preview Header Card */}
      <Card className="border border-border/60 bg-card rounded-2xl shadow-sm overflow-hidden">
        <CardContent className="p-6 sm:p-8 space-y-4">
          {props.kind === "reading" && (
            <>
              <div className="space-y-2" dir="ltr" lang="en">
                <p className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                  {props.item.genre} · {props.item.author}
                  {props.item.pagesCount ? ` · ${props.item.pagesCount} pages` : ""}
                </p>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
                  {props.item.title}
                </h1>
                {props.item.description && (
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {props.item.description}
                  </p>
                )}
              </div>
              <div
                dir="rtl"
                lang="ar"
                className="rounded-xl border border-border/50 bg-muted/25 p-3.5 space-y-1"
              >
                <p className="text-sm font-bold text-foreground">{props.item.titleAr}</p>
                {props.item.descriptionAr && (
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {props.item.descriptionAr}
                  </p>
                )}
              </div>
            </>
          )}

          {props.kind === "listening" && (
            <>
              <div className="space-y-2" dir="ltr" lang="en">
                <p className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                  Grammar Focus · CEFR {props.track.level}
                </p>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
                  {props.track.grammarFocus.topicEn}
                </h1>
                <div className="pt-1">
                  <GrammarFormula
                    testId="listening-preview-formula"
                    variant="preview"
                    formula={props.track.grammarFocus.patternFormula}
                  />
                </div>
              </div>
              <div
                dir="rtl"
                lang="ar"
                className="rounded-xl border border-border/50 bg-muted/25 p-3.5 space-y-1"
              >
                <p className="text-sm font-bold text-foreground">
                  {props.track.grammarFocus.topicAr}
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  معاينة القاعدة النحوية وأهم التعابير قبل الاستماع الكامل واختبار الفهم.
                </p>
              </div>
            </>
          )}

          {props.kind === "shadowing" && (
            <>
              <div className="space-y-2" dir="ltr" lang="en">
                <p className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                  {props.clip.showTitle} · ~{props.clip.durationSeconds}s Animation Scene
                </p>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
                  {props.clip.titleEn}
                </h1>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {props.clip.descriptionEn}
                </p>
              </div>
              <div
                dir="rtl"
                lang="ar"
                className="rounded-xl border border-border/50 bg-muted/25 p-3.5 space-y-1"
              >
                <p className="text-sm font-bold text-foreground">{props.clip.titleAr}</p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {props.clip.descriptionAr}
                </p>
              </div>
            </>
          )}

          {props.kind === "vocabulary" && (
            <>
              <div className="space-y-2" dir="ltr" lang="en">
                <p className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                  Core Essential English Words · {props.words.length} Core Words
                </p>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
                  Book {props.bookNum} · Unit {props.unitNum} ({requiredLevel}) — Core Vocabulary
                </h1>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Preview the {props.words.length} target words, IPA pronunciation, and definitions
                  for Book {props.bookNum}, Unit {props.unitNum}. Unlock interactive Neural TTS,
                  the unit quiz, and 1-click FSRS card saving at level {requiredLevel}.
                </p>
              </div>
              <div
                dir="rtl"
                lang="ar"
                className="rounded-xl border border-border/50 bg-muted/25 p-3.5"
              >
                <p className="text-xs sm:text-sm font-semibold text-foreground">
                  معاينة الوحدة {props.unitNum} من الكتاب {props.bookNum} (مستوى {requiredLevel}) —
                  أهم {props.words.length} كلمة أساسية بالمعنى والنطق الصوتي.
                </p>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Level Unlock Callout Banner */}
      <Card className="border border-amber-500/30 bg-amber-500/5 rounded-2xl shadow-sm">
        <CardContent className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300 font-bold text-xs sm:text-sm">
              <Lock className="size-4 shrink-0" aria-hidden="true" />
              <span>
                Interactive mode requires CEFR {requiredLevel} · التفاعل الكامل يتطلب فتح مستوى{" "}
                {requiredLevel}
              </span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed" dir="rtl" lang="ar">
              مستواك المفتوح حالياً هو <strong>{maxUnlockedLevel}</strong>. يمكنك فتح مستوى{" "}
              <strong>{requiredLevel}</strong> فوراً عبر اجتياز اختبار تحديد المستوى المجاني (10
              دقائق بدون تسجيل) أو إتمام محتوى المستوى السابق.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <Button
              asChild
              className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs gap-1.5"
            >
              <Link prefetch={false} href="/tests?tab=placement">
                <Award className="size-4" aria-hidden="true" />
                <span>اختبار تحديد المستوى (مجاناً) · Unlock Test</span>
              </Link>
            </Button>
            <Button asChild variant="outline" className="h-10 px-4 rounded-xl font-semibold text-xs">
              <Link prefetch={false} href={backHref}>Level {maxUnlockedLevel}</Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Rich Pedagogy-Safe Preview Body */}
      {props.kind === "reading" && (
        <div className="space-y-6">
          {getReadingExcerptParagraphs(props.item).length > 0 && (
            <Card className="border border-border/60 bg-card rounded-2xl">
              <CardContent className="p-6 space-y-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h2 className="text-base sm:text-lg font-bold text-foreground flex items-center gap-2">
                    <Sparkles className="size-4 text-blue-500" aria-hidden="true" />
                    <span>Free Reading Excerpt · مقتطف من الفصل الأول</span>
                  </h2>
                  {props.item.chapters[0]?.title && (
                    <span className="text-xs font-medium text-muted-foreground" dir="ltr" lang="en">
                      {props.item.chapters[0].title}
                    </span>
                  )}
                </div>
                <div className="space-y-3 text-sm sm:text-base text-foreground/90 leading-relaxed" dir="ltr" lang="en">
                  {getReadingExcerptParagraphs(props.item).map((paragraph, idx) => (
                    <p key={idx}>{paragraph}</p>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground border-t border-border/50 pt-3">
                  Unlock level {requiredLevel} to read all {props.item.chapters.length} chapters with
                  instant click-to-translate lookup, audio narration, and FSRS flashcard saving.
                </p>
              </CardContent>
            </Card>
          )}

          {props.item.chapters.length > 0 && (
            <Card className="border border-border/60 bg-card rounded-2xl">
              <CardContent className="p-6 space-y-3">
                <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                  <ListOrdered className="size-4 text-blue-500" aria-hidden="true" />
                  <span>Chapters ({props.item.chapters.length}) · فهرس الفصول</span>
                </h2>
                <ol className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs sm:text-sm text-foreground/90 list-decimal list-inside">
                  {props.item.chapters.map((chapter) => (
                    <li key={chapter.index} className="truncate py-1">
                      <span dir="ltr" lang="en">
                        {chapter.title}
                      </span>
                      {chapter.titleAr ? (
                        <span className="text-muted-foreground"> — {chapter.titleAr}</span>
                      ) : null}
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {props.kind === "listening" && (
        <div className="space-y-6">
          <Card className="border border-border/60 bg-card rounded-2xl">
            <CardContent className="p-6 space-y-4">
              <h2 className="text-base sm:text-lg font-bold text-foreground">
                Grammar in Context · شرح القاعدة النحوية
              </h2>
              {props.track.grammarFocus.explanationEn && (
                <p
                  dir="ltr"
                  lang="en"
                  className="text-sm text-foreground/90 leading-relaxed"
                >
                  {props.track.grammarFocus.explanationEn}
                </p>
              )}
              <p
                dir="rtl"
                lang="ar"
                className="text-sm text-muted-foreground leading-relaxed border-r-2 border-blue-500/40 pr-3"
              >
                {props.track.grammarFocus.explanationAr}
              </p>
              <p className="text-xs text-muted-foreground pt-1">
                Dialogue audio and interactive transcript remain protected until level{" "}
                {requiredLevel} is unlocked so your first listen stays authentic.
              </p>
            </CardContent>
          </Card>

          {props.track.keyChunks.length > 0 && (
            <Card className="border border-border/60 bg-card rounded-2xl">
              <CardContent className="p-6 space-y-4">
                <h2 className="text-base font-bold text-foreground">
                  Key Lexical Chunks ({props.track.keyChunks.length}) · أهم التعابير
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {props.track.keyChunks.slice(0, 6).map((item) => (
                    <div
                      key={item.chunk}
                      className="rounded-xl border border-border/60 bg-muted/20 p-3.5 space-y-1.5"
                    >
                      <div className="flex items-baseline justify-between gap-2" dir="ltr" lang="en">
                        <div className="flex items-baseline gap-1.5 min-w-0">
                          <Link
                            prefetch={false}
                            href={`/dictionary/${encodeURIComponent(item.chunk.toLowerCase())}`}
                            className="text-sm font-bold text-foreground hover:text-blue-600 dark:hover:text-blue-400 hover:underline truncate"
                          >
                            {item.chunk}
                          </Link>
                          <WordTypeBadge wordType={item.wordType} size="xs" />
                        </div>
                        {item.ipa && (
                          <span className="font-mono text-[11px] text-muted-foreground">
                            /{item.ipa}/
                          </span>
                        )}
                      </div>
                      <p dir="ltr" lang="en" className="text-xs text-muted-foreground">
                        {item.meaningEn}
                      </p>
                      <p dir="rtl" lang="ar" className="text-xs font-semibold text-foreground/90">
                        {item.meaningAr}
                      </p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {props.kind === "shadowing" && (
        <Card className="border border-border/60 bg-card rounded-2xl">
          <CardContent className="p-6 space-y-4">
            <h2 className="text-base sm:text-lg font-bold text-foreground">
              Key Expressions in This Scene · أهم الجمل والتعابير في المشهد
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {extractShadowingKeyChunks(props.clip).map((item) => (
                <div
                  key={item.chunk}
                  className="rounded-xl border border-border/60 bg-muted/20 p-3.5 space-y-1.5"
                >
                  <div className="flex items-baseline justify-between gap-2" dir="ltr" lang="en">
                    <div className="flex items-baseline gap-1.5 min-w-0">
                      <Link
                        prefetch={false}
                        href={`/dictionary/${encodeURIComponent(item.chunk.toLowerCase())}`}
                        className="text-sm font-bold text-foreground hover:text-blue-600 dark:hover:text-blue-400 hover:underline truncate"
                      >
                        {item.chunk}
                      </Link>
                      <WordTypeBadge wordType={item.wordType} size="xs" />
                    </div>
                    {item.ipa && (
                      <span className="font-mono text-[11px] text-muted-foreground">
                        /{item.ipa}/
                      </span>
                    )}
                  </div>
                  <p dir="ltr" lang="en" className="text-xs text-muted-foreground">
                    {item.meaningEn}
                  </p>
                  <p dir="rtl" lang="ar" className="text-xs font-semibold text-foreground/90">
                    {item.meaningAr}
                  </p>
                  {item.example && (
                    <p dir="ltr" lang="en" className="text-[11px] italic text-muted-foreground">
                      &ldquo;{item.example}&rdquo;
                    </p>
                  )}
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground pt-1">
              Unlock level {requiredLevel} to practice this scene with the interactive video player,
              Off / EN / EN+AR subtitles, and 1-click FSRS card saving.
            </p>
          </CardContent>
        </Card>
      )}

      {props.kind === "vocabulary" && (
        <Card className="border border-border/60 bg-card rounded-2xl">
          <CardContent className="p-5 sm:p-6 space-y-4">
            <h2 className="text-base sm:text-lg font-bold text-foreground">
              Unit {props.unitNum} Word List ({props.words.length} Words) · قائمة كلمات الوحدة
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="border-b border-border/60 text-muted-foreground text-left">
                    <th scope="col" className="py-2 pr-3 font-semibold">
                      #
                    </th>
                    <th scope="col" className="py-2 pr-3 font-semibold">
                      Word
                    </th>
                    <th scope="col" className="py-2 pr-3 font-semibold">
                      IPA
                    </th>
                    <th scope="col" className="py-2 pr-3 font-semibold">
                      Definition
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {props.words.map((word, idx) => (
                    <tr key={word.id} className="border-b border-border/40 last:border-b-0">
                      <td className="py-2.5 pr-3 text-muted-foreground tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 pr-3 font-bold" dir="ltr" lang="en">
                        <span className="inline-flex items-center gap-1.5 flex-wrap">
                          <Link
                            prefetch={false}
                            href={`/dictionary/${encodeURIComponent(word.word.toLowerCase())}`}
                            className="text-foreground hover:text-blue-600 dark:hover:text-blue-400 hover:underline"
                          >
                            {word.word}
                          </Link>
                          <WordTypeBadge wordType={word.wordType} size="xs" />
                        </span>
                        {word.meaningAr ? (
                          <span dir="rtl" lang="ar" className="block text-[11px] font-medium text-muted-foreground mt-0.5">
                            {word.meaningAr}
                          </span>
                        ) : null}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-xs text-muted-foreground" dir="ltr">
                        {word.ipa ? `/${word.ipa}/` : "—"}
                      </td>
                      <td className="py-2.5 pr-3 text-muted-foreground leading-relaxed" dir="ltr" lang="en">
                        {word.meaning_clean}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
