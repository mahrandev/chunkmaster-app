import type {
  CurriculumLevel,
  EssentialBookNumber,
} from "@/data/curriculum-levels";
import type { EssentialWord } from "@/types";

export interface EssentialMainWord extends EssentialWord {
  meaningAr: string | null;
  wordType?: string;
}

export interface VocabularySearchResult {
  id: string;
  word: string;
  ipa: string;
  wordType: string;
  book: number;
  unit: number;
  level: CurriculumLevel;
  meaningEn: string;
  meaningAr: string | null;
  example: string;
}

export interface BookUnitSummary {
  bookNum: EssentialBookNumber;
  unitNum: number;
  unitId: string;
  level: CurriculumLevel;
  wordCount: number;
  previewWords: string[];
}
