import all4000WordsRaw from "@/data/4000-essential-words.json";
import essentialWordsArRaw from "@/data/essential-words-ar.json";
import academicWordsRaw from "@/data/academic-words.json";
import businessWordsRaw from "@/data/business-words.json";
import conversationalWordsRaw from "@/data/conversational-words.json";
import customerWordsRaw from "@/data/customer-words.json";
import legalWordsRaw from "@/data/legal-words.json";
import medicineWordsRaw from "@/data/medicine-words.json";
import { SPECIALIZED_BOOKS, findSpecializedBookBySlug } from "@/data/specialized-books";
import { LEVEL_TO_ESSENTIAL_BOOKS, type CurriculumLevel } from "@/data/curriculum-levels";
import techWordsRaw from "@/data/tech-words.json";
import tourismWordsRaw from "@/data/tourism-words.json";
import type { DictionarySearchItem, EssentialWord, SpecializedBookConfig, SpecializedWordEntry } from "@/types";
import { normalizeWordType } from "@/lib/word-type";
import {
  COMMON_COMPARISON_PAIRS,
  EXTRA_COMPARISON_ARABIC_MEANINGS,
  type ComparisonPair,
} from "@/lib/dictionary-comparisons";

export { COMMON_COMPARISON_PAIRS, type ComparisonPair };

export interface WordDetails {
  word: string;
  ipa?: string;
  meaning: string;
  meaningAr?: string;
  example?: string;
  source: string;
  type?: string;
  categoryLabel: string;
  categoryHref: string;
  tags?: string;
  bookNumber?: number;
  unitNumber?: number;
  topicSlug?: string;
  cefrLevel?: string;
}

export interface RelatedWordItem {
  word: string;
  type?: string;
  meaning?: string;
}

const SPECIALIZED_DATA_BY_CODE: Record<string, SpecializedWordEntry[]> = {
  Tourism_Book: tourismWordsRaw as SpecializedWordEntry[],
  Business_Book: businessWordsRaw as SpecializedWordEntry[],
  Tech_Book: techWordsRaw as SpecializedWordEntry[],
  Medicine_Book: medicineWordsRaw as SpecializedWordEntry[],
  Academic_Book: academicWordsRaw as SpecializedWordEntry[],
  Customer_Book: customerWordsRaw as SpecializedWordEntry[],
  Legal_Book: legalWordsRaw as SpecializedWordEntry[],
  Conversational_Book: conversationalWordsRaw as SpecializedWordEntry[],
};

/**
 * Curated Arabic translations for high-frequency, comparison, and specialized chunks.
 */
export const ARABIC_WORD_MEANINGS: Record<string, string> = {
  ...EXTRA_COMPARISON_ARABIC_MEANINGS,
  // Legal English
  "breach of contract": "الإخلال بالعقد / مخالفة شروط التعاقد",
  "terms of agreement": "شروط وأحكام الاتفاقية",
  "legally binding": "ملزم قانونياً",
  "sign a contract": "يوقّع عقداً",
  "due diligence": "العناية الواجبة / الفحص القانوني والمالي النافي للجهالة",
  "liability clause": "بند المسؤولية القانونية",
  "force majeure": "القوة القاهرة",
  "arbitration clause": "شرط التحكيم",
  "non-disclosure agreement": "اتفاقية عدم الإفصاح (السرية)",
  "intellectual property": "الملكية الفكرية",
  "power of attorney": "توكيل رسمي / تفويض قانوني",
  "plaintiff": "المدعي (رافع الدعوى)",
  "defendant": "المدعى عليه / المتهم",
  "jurisdiction": "الاختصاص القضائي / الولاية القضائية",
  "indemnify": "يعوّض عن الخسارة أو الضرر",
  "settlement": "تسوية ودية / صلح قانوني",
  // Business English
  "action plan": "خطة عمل",
  "touch base": "يتواصل سريعاً للمتابعة",
  "agenda": "جدول أعمال الاجتماع",
  "any other business": "ما يستجد من أعمال",
  "brainstorm": "عصف ذهني لتوليد الأفكار",
  "call it a day": "ينهي العمل لهذا اليوم",
  "chair a meeting": "يرأس اجتماعاً",
  "wrap up": "يختتم / يلخص الاجتماع",
  "bottom line": "الخلاصة / صافي الربح أو الخسارة",
  "return on investment": "العائد على الاستثمار (ROI)",
  "stakeholder": "صاحب مصلحة / طرف معني بالمشروع",
  "value proposition": "القيمة المضافة المقترحة للعميل",
  // Technology & IT
  "source code": "الشيفرة المصدرية (الكود المصدري)",
  "pull request": "طلب دمج التعديلات البرمجية (PR)",
  "merge conflict": "تعارض الدمج في الكود",
  "technical debt": "الدين التقني",
  "unit test": "اختبار الوحدة البرمجية",
  "compiler": "المترجم البرمجي (Compiler)",
  "debugger": "أداة تتبع الأخطاء البرمجية",
  "runtime error": "خطأ وقت التشغيل",
  // Medicine & Healthcare
  "immune system": "الجهاز المناعي",
  "respiratory tract": "الجهاز التنفسي / المجرى التنفسي",
  "circulatory system": "الجهاز الدوري (الدموي)",
  "central nervous system": "الجهاز العصبي المركزي",
  "blood pressure": "ضغط الدم",
  "diagnosis": "التشخيص الطبي",
  "prescription": "وصفة طبية (روشتة)",
  "side effects": "الآثار الجانبية",
  // Academic English
  "literature review": "مراجعة الدراسات والأدبيات السابقة",
  "empirical evidence": "دليل تجريبي / واقعي",
  "hypothesis": "فرضية علمية",
  "methodology": "منهجية البحث",
  "quantitative data": "بيانات كمية",
  "qualitative study": "دراسة نوعية / كيفية",
  "peer-reviewed journal": "مجلة علمية محكّمة",
  "citation index": "مؤشر الاستشهادات المرجعية",
  // Tourism & Travel
  "boarding pass": "بطاقة صعود الطائرة",
  "check-in counter": "منضدة تسجيل الوصول والأمتعة",
  "departure gate": "بوابة المغادرة",
  "baggage claim": "منطقة استلام الأمتعة",
  "carry-on luggage": "حقيبة اليد المسموح بها داخل الطائرة",
  "customs declaration": "الإقرار الجمركي",
  "layover": "توقف مؤقت بين رحلتي طيران (ترانزيت)",
  "connecting flight": "رحلة طيران متصلة",
  // Customer Service
  "resolved successfully": "تم حل المشكلة بنجاح",
  "how may i help you": "كيف يمكنني مساعدتك؟",
  "track an order": "تتبع حالة الطلب",
  "billing inquiry": "استفسار حول الفواتير والمدفوعات",
  "cancellation request": "طلب إلغاء الخدمة أو الاشتراك",
  "customer feedback": "آراء وملاحظات العملاء",
  "support ticket": "تذكرة دعم فني",
  "escalate a ticket": "تصعيد الطلب لمستوى دعم أعلى",
  // Conversational Idioms
  "piece of cake": "أمر سهل للغاية",
  "bite the bullet": "يتحمل موقفاً صعباً بشجاعة",
  "break a leg": "بالتوفيق (تعبير تشجيعي قبل أداء مهم)",
  "cost an arm and a leg": "يكلف ثروة / باهظ الثمن جداً",
  "hit the nail on the head": "أصاب كبد الحقيقة / وصف الأمر بدقة",
  "let the cat out of the bag": "يفشي سراً دون قصد",
  "once in a blue moon": "نادراً جداً / في النادر",
  "spill the beans": "يبوح بالسر",
  // Confusing Word Comparisons & High-Frequency Core Words
  "make": "يصنع / ينشئ / يسبب شيئاً جديداً",
  "do": "يفعل / يؤدي عملاً أو مهمة أو نشاطاً",
  "say": "يقول (تركز على الكلمات المنطوقة نفسها)",
  "tell": "يخبر شخصاً ما (يتبعها مفعول به غالباً)",
  "affect": "يؤثر على (فعل)",
  "effect": "تأثير / نتيجة (اسم غالباً)",
  "hear": "يسمع (إدراك الصوت تلقائياً دون تعمد)",
  "listen": "يستمع / ينصت بتركيز وانتباه",
  "bring": "يحضر شيئاً نحو المتحدث",
  "take": "يأخذ شيئاً بعيداً عن المتحدث",
  "lend": "يُقرض / يُعير شخصاً شيئاً",
  "borrow": "يستعير / يقترض شيئاً من شخص",
  "advise": "ينصح (فعل)",
  "advice": "نصيحة (اسم غير معدود)",
  "accept": "يقبل / يوافق على عرض أو دعوة",
  "except": "ما عدا / باستثناء",
  "lose": "يفقد / يخسر (فعل)",
  "loose": "فضفاض / غير محكم (صفة)",
  "its": "ضمير ملكية لغير العاقل (خاصته)",
  "it-is": "اختصار لـ It is (إنه يكون)",
  "your": "ضمير ملكية للمخاطب (خاصتك)",
  "you-are": "اختصار لـ You are (أنت تكون)",
  "their": "ضمير ملكية للغائب الجمع (خاصتهم)",
  "there": "هناك (ظرف مكان أو للإشارة إلى الوجود)",
  "then": "ثم / بعد ذلك (للزمن والتسلسل)",
  "than": "مِن (أداة للمقارنة)",
  "lie": "يكذب / يستلقي (فعل لازم بدون مفعول به)",
  "lay": "يضع شيئاً في مكان أفقي (فعل متعدٍ لمفعول به)",
  "rise": "يرتفع / يشرق تلقائياً (فعل لازم)",
  "raise": "يرفع شيئاً / يربي / يجمع مالاً (فعل متعدٍ)",
  "remember": "يتذكر بنفسه من الذاكرة",
  "remind": "يُذكّر شخصاً آخر بشيء",
  "win": "يفوز بمباراة أو جائزة أو مسابقة",
  "earn": "يكسب مالاً أو احتراماً مقابل عمل أو جهد",
  "see": "يرى (حاسة البصر تلقائياً)",
  "watch": "يشاهد بتركيز (خاصة الأشياء المتحركة)",
  "look": "ينظر في اتجاه معين / يبدو",
  "seem": "يبدو / يظهر عليه كذا",
  "economic": "اقتصادي (متعلق بالاقتصاد والسياسات المالية)",
  "economical": "مقتصد / موفر للمال والجهد",
  "historic": "تاريخي بارز ومشهور (نقطة تحول في التاريخ)",
  "historical": "تاريخي (مرتبط بدراسة أو أحداث الماضي)",
  "principal": "مدير المدرسة / أساسي أو رئيسي",
  "principle": "مبدأ / قاعدة أخلاقية أو علمية",
  "breath": "نَفَس / شهيق وزفير (اسم)",
  "breathe": "يتنفس (فعل)",
  "complement": "يكمّل / يتمّم شيئاً ليصبح أفضل",
  "compliment": "يجامل / يمدح (أو إطراء)",
  "desert": "صحراء (اسم) / يهجر (فعل)",
  "dessert": "حلوى بعد الوجبة",
  "quiet": "هادئ / صامت",
  "quite": "تماماً / إلى حدٍّ ما",
  "fewer": "أقل عدداً (للأسماء المعدودة)",
  "less": "أقل قدراً أو كمية (للأسماء غير المعدودة)",
  "since": "منذ (تحدد نقطة بداية زمنية محددة)",
  "for": "لمدة (تحدد طول الفترة الزمنية)",
  "good": "جيد (صفة تصف الاسم)",
  "well": "بشكل جيد (ظرف يصف الفعل) / بصحة جيدة",
  "speak": "يتحدث لغة أو يخاطب رسمياً",
  "talk": "يتحادث / يتبادل الحديث ودياً",
  "teach": "يُعلّم / يدرّس",
  "learn": "يتعلّم / يكتسب معرفة",
  "beat": "يهزم منافساً / يتغلب على خصم",
  "agree": "يوافق / يتفق في الرأي",
  "arrive": "يصل إلى مكان",
  "abandon": "يتخلى عن / يهجر",
  "accurate": "دقيق / خالٍ من الأخطاء",
  "acknowledge": "يعترف بـ / يقرّ بـ",
  "accumulate": "يُراكم / يجمع تدريجياً",
  "acquisition": "استحواذ / اقتناء",
  "advocate": "مناصر / مؤيد لقضية (أو يدافع عن)",
  abolish: "يلغي رسمياً (قانوناً أو نظاماً)",
};

const essentialWordsArMap = essentialWordsArRaw as Record<string, string>;

let wordDetailsIndexCache: Map<string, WordDetails> | null = null;
let essentialByBookCache: Map<number, EssentialWord[]> | null = null;
const specializedByLevelCodeCache = new Map<string, SpecializedWordEntry[]>();

function getEssentialByBookMap(): Map<number, EssentialWord[]> {
  if (essentialByBookCache) return essentialByBookCache;
  const map = new Map<number, EssentialWord[]>();
  for (const w of all4000WordsRaw as EssentialWord[]) {
    if (w.type !== "main") continue;
    const list = map.get(w.book);
    if (list) {
      list.push(w);
    } else {
      map.set(w.book, [w]);
    }
  }
  essentialByBookCache = map;
  return map;
}

export function getCuratedEssentialWordsByCefrLevel(level: CurriculumLevel): EssentialWord[] {
  const books = LEVEL_TO_ESSENTIAL_BOOKS[level] ?? [];
  const bookMap = getEssentialByBookMap();
  const words: EssentialWord[] = [];
  for (const bookNum of books) {
    words.push(...(bookMap.get(bookNum) ?? []));
  }
  return [...words].sort((a, b) => a.word.localeCompare(b.word));
}

function getWordDetailsIndex(): Map<string, WordDetails> {
  if (wordDetailsIndexCache) return wordDetailsIndexCache;

  const index = new Map<string, WordDetails>();

  // 1. Core Essential Words (3,600 main entries across Books 1-6)
  for (const word4000 of all4000WordsRaw as EssentialWord[]) {
    if (word4000.type !== "main") continue;
    const key = word4000.word.toLowerCase();
    if (!index.has(key)) {
      const mappedAr =
        typeof essentialWordsArMap[word4000.id] === "string" &&
        essentialWordsArMap[word4000.id].trim()
          ? essentialWordsArMap[word4000.id].trim()
          : undefined;
      index.set(key, {
        word: word4000.word,
        ipa: word4000.ipa || undefined,
        meaning: word4000.meaning_clean,
        meaningAr: getArabicMeaning(word4000.word, word4000.meaning_ar ?? mappedAr),
        example: word4000.example_clean || undefined,
        source: `ChunkMaster Core Vocabulary - Book ${word4000.book}`,
        type:
          normalizeWordType(word4000.wordType) !== "N/A"
            ? normalizeWordType(word4000.wordType)
            : "Word",
        categoryLabel: `Book ${word4000.book}`,
        categoryHref: `/dictionary/books/${word4000.book}`,
        bookNumber: word4000.book,
        unitNumber: word4000.unit,
      });
    }
  }

  // 2. All 8 Specialized Books (1,600 words & chunks)
  for (const book of SPECIALIZED_BOOKS) {
    const entries = getWordsForSpecializedBook(book.levelCode);
    for (const match of entries) {
      const key = match.word.toLowerCase();
      if (!index.has(key)) {
        index.set(key, {
          word: match.word,
          ipa: match.ipa || undefined,
          meaning: match.meaning_clean,
          meaningAr: getArabicMeaning(match.word, match.meaning_ar),
          example: match.example_clean || undefined,
          source: `ChunkMaster Specialized Track - ${book.title}`,
          type:
            normalizeWordType(match.wordType) !== "N/A"
              ? normalizeWordType(match.wordType)
              : "Phrase",
          categoryLabel: book.title,
          categoryHref: `/dictionary/topics/${book.topicSlug}`,
          tags: match.tags || undefined,
          topicSlug: book.topicSlug,
        });
      }
    }
  }

  wordDetailsIndexCache = index;
  return index;
}

function safeDecodeWord(rawSlug: string): string {
  let decoded: string;
  try {
    decoded = decodeURIComponent(rawSlug);
  } catch {
    decoded = rawSlug;
  }
  return decoded
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .toLowerCase()
    .trim();
}

export function getArabicMeaning(word: string, explicitMeaningAr?: string): string | undefined {
  if (explicitMeaningAr?.trim()) return explicitMeaningAr.trim();
  return ARABIC_WORD_MEANINGS[word.toLowerCase().trim()];
}

export function getWordsForSpecializedBook(levelCode: string): SpecializedWordEntry[] {
  const cached = specializedByLevelCodeCache.get(levelCode);
  if (cached) return cached;
  const filtered = (SPECIALIZED_DATA_BY_CODE[levelCode] ?? []).filter(
    (w) => w.type === "main"
  );
  specializedByLevelCodeCache.set(levelCode, filtered);
  return filtered;
}

export function getWordsForSpecializedTopic(topicSlug: string): {
  book: SpecializedBookConfig;
  words: SpecializedWordEntry[];
} | null {
  const book = findSpecializedBookBySlug(topicSlug);
  if (!book) return null;
  return {
    book,
    words: getWordsForSpecializedBook(book.levelCode),
  };
}

export function getAllSpecializedWords(): Array<{
  word: SpecializedWordEntry;
  book: SpecializedBookConfig;
}> {
  const results: Array<{ word: SpecializedWordEntry; book: SpecializedBookConfig }> = [];
  for (const book of SPECIALIZED_BOOKS) {
    const entries = getWordsForSpecializedBook(book.levelCode);
    for (const word of entries) {
      results.push({ word, book });
    }
  }
  return results;
}

export function findWordDetails(wordSlug: string): WordDetails | null {
  const targetWord = safeDecodeWord(wordSlug);
  if (!targetWord) return null;
  const index = getWordDetailsIndex();
  const direct = index.get(targetWord);
  if (direct) return direct;

  if (!targetWord.endsWith(".")) {
    const withPeriod = index.get(`${targetWord}.`);
    if (withPeriod) return withPeriod;
  } else if (targetWord.length > 1) {
    const withoutPeriod = index.get(targetWord.slice(0, -1));
    if (withoutPeriod) return withoutPeriod;
  }

  return null;
}

export function getRelatedWords(details: WordDetails, limit = 12): RelatedWordItem[] {
  const currentLower = details.word.toLowerCase();

  // 1. Related terms in the same Specialized Topic (prioritize matching tag unit)
  if (details.topicSlug) {
    const topicData = getWordsForSpecializedTopic(details.topicSlug);
    if (topicData) {
      const sameTag = topicData.words.filter(
        (w) =>
          w.word.toLowerCase() !== currentLower &&
          details.tags &&
          w.tags === details.tags
      );
      const otherInBook = topicData.words.filter(
        (w) =>
          w.word.toLowerCase() !== currentLower &&
          (!details.tags || w.tags !== details.tags)
      );
      return [...sameTag, ...otherInBook].slice(0, limit).map((w) => ({
        word: w.word,
        type: w.wordType,
        meaning: w.meaning_clean,
      }));
    }
  }

  // 2. Related terms in the same Core Essential Words Book (prioritize same unit)
  if (details.bookNumber) {
    const bookWords = (getEssentialByBookMap().get(details.bookNumber) ?? []).filter(
      (w) => w.word.toLowerCase() !== currentLower
    );
    const sameUnit = details.unitNumber
      ? bookWords.filter((w) => w.unit === details.unitNumber)
      : [];
    const otherInBook = details.unitNumber
      ? bookWords.filter((w) => w.unit !== details.unitNumber)
      : bookWords;
    return [...sameUnit, ...otherInBook].slice(0, limit).map((w) => ({
      word: w.word,
      type:
        normalizeWordType(w.wordType) !== "N/A"
          ? normalizeWordType(w.wordType)
          : "Word",
      meaning: w.meaning_clean,
    }));
  }

  // 3. Fallback sample from Book 1
  return (getEssentialByBookMap().get(1) ?? [])
    .filter((w) => w.word.toLowerCase() !== currentLower)
    .slice(0, limit)
    .map((w) => ({
      word: w.word,
      type:
        normalizeWordType(w.wordType) !== "N/A"
          ? normalizeWordType(w.wordType)
          : "Word",
      meaning: w.meaning_clean,
    }));
}

export type { DictionarySearchItem };

export function searchDictionaryEntries(
  query: string,
  limit = 20
): DictionarySearchItem[] {
  const trimmed = query.trim().toLowerCase();
  if (trimmed.length < 2) {
    return [];
  }

  const maxResults = Math.min(20, Math.max(1, limit));
  const candidates: Array<{ rank: number; item: DictionarySearchItem }> = [];
  const seen = new Set<string>();

  const scoreAndPush = (item: DictionarySearchItem) => {
    const key = item.word.toLowerCase();
    if (seen.has(key)) return;

    const wLower = key;
    const mEnLower = item.meaning.toLowerCase();
    const mArLower = (item.meaningAr ?? "").toLowerCase();

    let rank = -1;
    if (wLower === trimmed) rank = 0;
    else if (wLower.startsWith(trimmed)) rank = 1;
    else if (wLower.includes(trimmed)) rank = 2;
    else if (mArLower.includes(trimmed) || mEnLower.includes(trimmed)) rank = 3;

    if (rank >= 0) {
      seen.add(key);
      candidates.push({ rank, item });
    }
  };

  for (const book of SPECIALIZED_BOOKS) {
    const entries = getWordsForSpecializedBook(book.levelCode);
    for (const entry of entries) {
      scoreAndPush({
        word: entry.word,
        ipa: entry.ipa || undefined,
        meaning: entry.meaning_clean,
        meaningAr: getArabicMeaning(entry.word, entry.meaning_ar),
        example: entry.example_clean || undefined,
        type:
          normalizeWordType(entry.wordType) !== "N/A"
            ? normalizeWordType(entry.wordType)
            : "Phrase",
        href: `/dictionary/${encodeURIComponent(entry.word.toLowerCase())}`,
        categoryLabel: book.title,
        source: `ChunkMaster Specialized Track - ${book.title}`,
      });
    }
  }

  for (const w of all4000WordsRaw as EssentialWord[]) {
    if (w.type !== "main") continue;
    const mappedAr =
      typeof essentialWordsArMap[w.id] === "string" &&
      essentialWordsArMap[w.id].trim()
        ? essentialWordsArMap[w.id].trim()
        : undefined;
    scoreAndPush({
      word: w.word,
      ipa: w.ipa || undefined,
      meaning: w.meaning_clean,
      meaningAr: getArabicMeaning(w.word, w.meaning_ar ?? mappedAr),
      example: w.example_clean || undefined,
      type:
        normalizeWordType(w.wordType) !== "N/A"
          ? normalizeWordType(w.wordType)
          : "Word",
      href: `/dictionary/${encodeURIComponent(w.word.toLowerCase())}`,
      categoryLabel: `Book ${w.book}`,
      source: `ChunkMaster Core Vocabulary - Book ${w.book}`,
    });
  }

  candidates.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    return a.item.word.length - b.item.word.length;
  });

  return candidates.slice(0, maxResults).map((entry) => entry.item);
}

export function findComparisonPair(slug: string): ComparisonPair | undefined {
  const normalized = safeDecodeWord(slug);
  return COMMON_COMPARISON_PAIRS.find(
    (pair) => `${pair.w1}-vs-${pair.w2}`.toLowerCase() === normalized
  );
}

const HIGH_VALUE_DICTIONARY_SEEDS = [
  "fiery",
  "caching",
  "reserve a table",
  "opening remarks",
  "so basically",
  "minutes of the meeting",
  "amenities",
  "misplace",
  "complimentary drinks",
  "denial of service",
  "literally",
  "inhabitant",
  "talent acquisition",
  "nosql",
  "dawn",
  "synergy",
  "house specialty",
  "raw materials",
  "over the moon",
  "legally binding",
  "user story",
  "serverless",
  "refund policy",
  "retention rate",
  "pathology lab",
  "admissions office",
  "horrified",
  "loudly",
  "physical",
  "poll",
  "make yourself at home",
  "speaking of which",
  "subjective bias",
  "capitalism",
  "barber",
  "cow",
  "breach of contract",
  "force majeure",
  "due diligence",
  "non-disclosure agreement",
  "pull request",
  "merge conflict",
  "technical debt",
  "blood pressure",
  "immune system",
  "boarding pass",
  "support ticket",
  "piece of cake",
  "bite the bullet",
  "agree",
  "action plan",
  "touch base",
] as const;

const SAFE_STATIC_WORD_SLUG_REGEX = /^[a-z0-9][a-z0-9 -]*$/;

/**
 * Returns a bounded list of high-value dictionary words & lexical chunks to
 * prerender statically at build time ($0 runtime Fluid CPU on AI/search visits).
 */
export function getTopStaticDictionaryWords(limit = 1000): string[] {
  const maxItems = Math.max(1, Math.min(1200, limit));
  const selected: string[] = [];
  const seen = new Set<string>();

  const tryAdd = (rawWord: string | undefined) => {
    if (!rawWord || selected.length >= maxItems) return;
    const details = findWordDetails(rawWord);
    if (!details) return;
    const normalized = details.word.trim().toLowerCase();
    if (!SAFE_STATIC_WORD_SLUG_REGEX.test(normalized) || seen.has(normalized)) {
      return;
    }
    seen.add(normalized);
    selected.push(normalized);
  };

  for (const seed of HIGH_VALUE_DICTIONARY_SEEDS) {
    tryAdd(seed);
  }

  for (const book of SPECIALIZED_BOOKS) {
    const entries = getWordsForSpecializedBook(book.levelCode);
    for (const entry of entries.slice(0, 40)) {
      tryAdd(entry.word);
    }
  }

  for (const pair of COMMON_COMPARISON_PAIRS) {
    tryAdd(pair.w1.replace("-", " "));
    tryAdd(pair.w2.replace("-", " "));
  }

  const essentialByBook = getEssentialByBookMap();
  for (const bookNum of [1, 2]) {
    for (const entry of essentialByBook.get(bookNum) ?? []) {
      if (selected.length >= maxItems) break;
      tryAdd(entry.word);
    }
  }

  return selected;
}
