import { SPECIALIZED_BOOKS, findSpecializedBook } from "@/data/specialized-books";

export interface TrackExamMeta {
  trackKey: string;
  testType: "JOURNEY_BOOK" | "SPECIALIZED_TRACK";
  titleEn: string;
  titleAr: string;
  subtitleEn: string;
  subtitleAr: string;
  categoryName: string;
  totalWords: number;
}

export interface TrackWordEntry {
  id: string;
  word: string;
  ipa: string;
  meaning: string;
  example: string;
  wordType: string;
  unit: number;
}

interface RawWordItem {
  id?: string;
  word?: string;
  book?: number;
  unit?: number;
  ipa?: string;
  meaning?: string;
  meaning_clean?: string;
  example?: string;
  example_clean?: string;
  wordType?: string;
}

const ESSENTIAL_BOOK_SUBTITLES: readonly { en: string; ar: string }[] = [
  { en: "Beginner Essentials", ar: "أساسيات للمبتدئين" },
  { en: "Elementary Phrases", ar: "عبارات ابتدائية" },
  { en: "Pre-Intermediate Words", ar: "كلمات دون المتوسط" },
  { en: "Intermediate Concepts", ar: "مفاهيم متوسطة" },
  { en: "Upper-Intermediate Vocab", ar: "مفردات فوق المتوسط" },
  { en: "Advanced Expressions", ar: "تعبيرات متقدمة" },
];

export const ESSENTIAL_BOOK_TRACKS: readonly TrackExamMeta[] =
  ESSENTIAL_BOOK_SUBTITLES.map((sub, idx) => {
    const num = idx + 1;
    return {
      trackKey: `4000_Book_${num}`,
      testType: "JOURNEY_BOOK",
      titleEn: `Essential Book ${num}`,
      titleAr: `الكتاب الأساسي ${num}`,
      subtitleEn: sub.en,
      subtitleAr: sub.ar,
      categoryName: `Journey: Book ${num}`,
      totalWords: 600,
    };
  });

export function getAllTrackExamMetas(): TrackExamMeta[] {
  const specialized: TrackExamMeta[] = SPECIALIZED_BOOKS.map((book) => ({
    trackKey: book.levelCode,
    testType: "SPECIALIZED_TRACK",
    titleEn: book.title,
    titleAr: book.titleAr ?? book.title,
    subtitleEn: book.subtitle,
    subtitleAr: book.descriptionAr ?? book.subtitle,
    categoryName: book.categoryName,
    totalWords: book.totalWords,
  }));

  return [...ESSENTIAL_BOOK_TRACKS, ...specialized];
}

export function getTrackExamMeta(trackKey: string): TrackExamMeta | null {
  return getAllTrackExamMetas().find((meta) => meta.trackKey === trackKey) ?? null;
}

function stripBasicHtml(input: string): string {
  return input.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function normalizeRawEntries(rawItems: readonly RawWordItem[]): TrackWordEntry[] {
  const seen = new Set<string>();
  const out: TrackWordEntry[] = [];

  for (let i = 0; i < rawItems.length; i++) {
    const raw = rawItems[i];
    const word = typeof raw.word === "string" ? raw.word.trim() : "";
    const meaningRaw = raw.meaning_clean || raw.meaning || "";
    const exampleRaw = raw.example_clean || raw.example || "";
    const meaning = stripBasicHtml(meaningRaw);
    const example = stripBasicHtml(exampleRaw);

    if (!word || !meaning || !example) continue;

    const normalizedKey = word.toLowerCase();
    if (seen.has(normalizedKey)) continue;
    seen.add(normalizedKey);

    out.push({
      id: typeof raw.id === "string" && raw.id.trim() ? raw.id : `word_${i}`,
      word,
      ipa: typeof raw.ipa === "string" ? raw.ipa.trim() : "",
      meaning,
      example,
      wordType:
        typeof raw.wordType === "string" && raw.wordType.trim()
          ? raw.wordType.trim()
          : "Vocabulary",
      unit: typeof raw.unit === "number" && Number.isFinite(raw.unit) ? raw.unit : 1,
    });
  }

  return out;
}

export async function loadTrackWordPool(trackKey: string): Promise<TrackWordEntry[]> {
  const bookMatch = /^4000_Book_([1-6])$/.exec(trackKey);
  if (bookMatch) {
    const bookNumber = Number(bookMatch[1]);
    const essentialMod = await import("@/data/4000-essential-words.json");
    const rawList = (essentialMod.default ?? essentialMod) as RawWordItem[];
    const filtered = rawList.filter((item) => item.book === bookNumber);
    return normalizeRawEntries(filtered);
  }

  const specialized = findSpecializedBook(trackKey);
  if (!specialized) {
    return [];
  }

  const specMod = await specialized.dataImport();
  const rawList = (specMod.default ?? specMod) as RawWordItem[];
  return normalizeRawEntries(rawList);
}
