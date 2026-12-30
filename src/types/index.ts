// Shared TypeScript type definitions for ChunkMaster v2

export interface DictionarySearchItem {
  word: string;
  ipa?: string;
  meaning: string;
  meaningAr?: string;
  example?: string;
  type?: string;
  href: string;
  categoryLabel: string;
  source: string;
}

export interface CardData {
  id: string;
  userId: string;
  chunk: string;
  ipa?: string | null;
  meaning: string;
  meaningAr?: string | null;
  example?: string | null;
  category?: string | null;
  wordType: string;
  tense: string;
  conclusions?: string | null;
  language: string;
  imageRef?: string | null;
  imageUrl?: string | null;
  audioUrl?: string | null;
  fsrsState: number;
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  reps: number;
  lapses: number;
  learningSteps: number;
  due: Date | string;
  lastReview?: Date | string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface StudyStatData {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  cardsStudied: number;
  correctCount: number;
  sessionMinutes: number;
}

export interface JourneyProgressData {
  id: string;
  userId: string;
  level: string;
  progress: number;
  dailyTarget: number;
  lastUnlock?: string | null;
  isActive: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface UserPreferenceData {
  id: string;
  userId: string;
  theme: "dark" | "light";
  language?: "en" | "ar";
  showArabicAlways?: boolean;
  reminderEnabled: boolean;
  reminderTime: string;
  seenHelpKeys: string;
}

// ─── 4000 Essential Words ───────────────────────────────────────

export interface EssentialWord {
  id: string;
  book: number;
  unit: number;
  index_in_unit?: number;
  global_index?: number;
  word: string;
  ipa?: string;
  type: "main" | "extra";
  wordType?: string;
  meaning_clean: string;
  meaning_ar?: string;
  example_clean: string;
  image?: string;
}

// ─── CEFR Journey Words ─────────────────────────────────────────

export interface CEFRWord {
  word: string;
  level: "A1" | "A2" | "B1" | "B2";
  wordType?: string;
}

// ─── Dashboard ──────────────────────────────────────────────────

export interface DashboardStats {
  totalCards: number;
  dueCount: number;
  streak: number;
  successRate: number;
  stats: StudyStatData[];
  categories: { name: string; count: number }[];
}

// ─── Study Session ──────────────────────────────────────────────

export type StudyMode = "due" | "all" | "rescue";
export type PracticeMode = "flashcard" | "writing";
export type CardDirection = "normal" | "reverse";
export type SingleCardReviewMode = "flashcard" | "dictation" | "meaning_to_word";
export type ReviewMethod = SingleCardReviewMode | "mix";

export interface StudySessionConfig {
  category: string;
  wordType?: string;
  tense?: string;
  mode: StudyMode;
  reviewMethod?: ReviewMethod;
  practiceMode?: PracticeMode;
  cardDirection?: CardDirection;
  sessionLimit?: number; // 10, 20, 50, or 0 (all)
}

// ─── Specialized Books ──────────────────────────────────────────

export interface SpecializedWordEntry {
  id: string;
  word: string;
  type: string;
  book: number;
  unit: number;
  index_in_unit: number;
  global_index: number;
  ipa: string;
  meaning_clean: string;
  meaning_ar?: string;
  example_clean: string;
  wordType: string;           // "Noun" | "Verb" | "Adjective" | "Phrase" etc.
  image: string;              // empty string for books without images
  tags: string;               // unit identifier e.g. "airport", "hotel"
}

export interface SpecializedBookConfig {
  levelCode: string;          // e.g. "Tourism_Book"
  topicSlug: string;          // e.g. "tourism-travel"
  title: string;              // e.g. "Tourism & Travel"
  titleAr?: string;
  subtitle: string;
  description?: string;
  descriptionAr?: string;
  categoryName: string;       // e.g. "Journey: Tourism & Travel"
  dataImport: () => Promise<{ default: SpecializedWordEntry[] }>;
  totalWords: number;
  gradientFrom: string;
  gradientTo: string;
  badge: string;
  iconName: string;           // lucide icon name for the UI
}

// ─── Reading Library ─────────────────────────────────────────────

export type ReadingNarratorAccent = "US" | "UK";

export interface Paragraph {
  index: number;
  text: string;
}

export interface Chapter {
  index: number;
  title: string;
  titleAr?: string;
  paragraphs: Paragraph[];
}

export interface ReadingItemMetadata {
  id: string;
  type: "BOOK" | "STORY" | "ARTICLE";
  genre: "Short Stories" | "Novels" | "Self-Development" | "Science" | "Legal";
  genreAr: string;
  title: string;
  titleAr: string;
  author: string;
  difficulty: "A1" | "A2" | "B1" | "B2";
  category: string;
  narratorAccent?: ReadingNarratorAccent;
  hasAudio?: boolean;
  coverGradient: { from: string; to: string };
  iconName: string;
  coverImage?: string;
  pagesCount?: number;
  description?: string;
  descriptionAr?: string;
}

export interface ReadingItem extends ReadingItemMetadata {
  chapters: Chapter[];
}

