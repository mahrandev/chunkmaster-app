import {
  parseVocabUnitId,
  type CompletedItemRecord,
} from "@/data/curriculum-levels";
import { LISTENING_TRACKS } from "@/data/listening-tracks";
import { READING_LIBRARY_METADATA } from "@/data/reading-library";
import { SHADOWING_CLIPS } from "@/data/shadowing-clips";
import { ESSENTIAL_BOOKS } from "@/lib/journey-tracks";

export interface CompletedItemDisplay {
  title: string;
  subtitle: string;
  href: string;
}

/**
 * Client-safe display resolver for 100%-completed items (imports zero heavy
 * vocabulary JSON datasets or Prisma).
 */
export function resolveCompletedItemDisplay(
  item: Pick<CompletedItemRecord, "contentType" | "contentId" | "level">,
  isRTL: boolean
): CompletedItemDisplay {
  if (item.contentType === "VOCAB_UNIT") {
    const parsed = parseVocabUnitId(item.contentId);
    if (parsed) {
      const bookMeta = ESSENTIAL_BOOKS.find((b) => b.num === parsed.bookNum);
      return {
        title: isRTL
          ? `الكتاب ${parsed.bookNum} · الوحدة ${parsed.unitNum}`
          : `Book ${parsed.bookNum} · Unit ${parsed.unitNum}`,
        subtitle: isRTL
          ? bookMeta?.titleAr || "كورس الكلمات الأساسية"
          : bookMeta?.titleEn || "Core Vocabulary Course",
        href: `/vocabulary/${parsed.bookNum}/${parsed.unitNum}`,
      };
    }
    return {
      title: item.contentId,
      subtitle: isRTL ? "وحدة كلمات" : "Vocabulary Unit",
      href: `/vocabulary?level=${item.level}`,
    };
  }

  if (item.contentType === "SHADOWING") {
    const clip = SHADOWING_CLIPS.find((c) => c.id === item.contentId);
    return {
      title: clip
        ? isRTL
          ? clip.titleAr
          : clip.titleEn
        : item.contentId,
      subtitle: clip?.showTitle || (isRTL ? "ترديد صوتي" : "Animation Shadowing"),
      href: `/practice/shadowing/${encodeURIComponent(item.contentId)}`,
    };
  }

  if (item.contentType === "LISTENING") {
    const track = LISTENING_TRACKS.find((t) => t.id === item.contentId);
    return {
      title: track
        ? isRTL
          ? track.grammarFocus.topicAr
          : track.grammarFocus.topicEn
        : item.contentId,
      subtitle: track
        ? isRTL
          ? track.titleAr
          : track.titleEn
        : isRTL
          ? "كورس الاستماع"
          : "Listening Course",
      href: `/listening/${encodeURIComponent(item.contentId)}`,
    };
  }

  const book = READING_LIBRARY_METADATA.find((b) => b.id === item.contentId);
  return {
    title: book
      ? isRTL
        ? book.titleAr
        : book.title
      : item.contentId,
    subtitle: book
      ? isRTL
        ? book.genreAr
        : book.genre
      : isRTL
        ? "مكتبة القراءة"
        : "Graded Reading",
    href: `/reading/${encodeURIComponent(item.contentId)}`,
  };
}
