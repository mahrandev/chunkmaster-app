import type { ListeningSpeaker, ListeningSegment } from "@/data/listening-tracks";

export const placementFormIds = ["form_a", "form_b", "form_c", "form_d"] as const;
export type PlacementFormId = (typeof placementFormIds)[number];

export type CefrLevel = "A1" | "A2" | "B1" | "B2";

export interface PlacementMcqQuestion {
  id: string;
  cefr: CefrLevel;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
}

export interface PlacementReadingPassage {
  id: string;
  title: string;
  cefr: CefrLevel;
  passage: string;
  questions: PlacementMcqQuestion[];
}

export interface PlacementListeningClip {
  id: string;
  title: string;
  cefr: CefrLevel;
  voiceGender: "male" | "female";
  audioUrl: string;
  durationSec: number;
  speaker: ListeningSpeaker;
  /** Original narration used by the archived A/B generator. */
  audioScript: string;
  questions: PlacementMcqQuestion[];
}

export interface ExamRecording {
  id: string;
  title: string;
  audioUrl: string;
  durationSec: number;
  speakers: readonly ListeningSpeaker[];
  cues: readonly Pick<ListeningSegment, "speaker" | "startSec" | "endSec">[];
}

export interface PlacementScene extends ExamRecording {
  cefr: CefrLevel;
  questions: PlacementMcqQuestion[];
}

export interface PlacementWritingTask {
  id: string;
  cefr: CefrLevel;
  titleEn: string;
  titleAr: string;
  promptEn: string;
  promptAr: string;
  minWords: number;
  recommendedMaxWords: number;
}

export interface PlacementTestForm {
  id: PlacementFormId;
  version: number;
  grammarVocab: PlacementMcqQuestion[];
  reading: PlacementReadingPassage[];
  listening: (PlacementListeningClip | PlacementScene)[];
  writing: PlacementWritingTask[];
}

export type ClientPlacementMcqQuestion = Omit<PlacementMcqQuestion, "correctIndex">;

export interface ClientPlacementReadingPassage {
  id: string;
  title: string;
  cefr: CefrLevel;
  passage: string;
  questions: ClientPlacementMcqQuestion[];
}

export interface ClientPlacementListeningClip extends ExamRecording {
  cefr: CefrLevel;
  questions: ClientPlacementMcqQuestion[];
}

export interface ClientPlacementTestPaper {
  id: PlacementFormId;
  version: number;
  grammarVocab: ClientPlacementMcqQuestion[];
  reading: ClientPlacementReadingPassage[];
  listening: ClientPlacementListeningClip[];
  writing: PlacementWritingTask[];
}

export function stripAnswersForClient(form: PlacementTestForm): ClientPlacementTestPaper {
  const stripQuestion = (q: PlacementMcqQuestion): ClientPlacementMcqQuestion => ({
    id: q.id,
    cefr: q.cefr,
    prompt: q.prompt,
    options: q.options,
  });

  return {
    id: form.id,
    version: form.version,
    grammarVocab: form.grammarVocab.map(stripQuestion),
    reading: form.reading.map((passage) => ({
      id: passage.id,
      title: passage.title,
      cefr: passage.cefr,
      passage: passage.passage,
      questions: passage.questions.map(stripQuestion),
    })),
    listening: form.listening.map((clip) => ({
      id: clip.id,
      title: clip.title,
      cefr: clip.cefr,
      audioUrl: clip.audioUrl,
      durationSec: clip.durationSec,
      speakers: "speakers" in clip ? clip.speakers : [clip.speaker],
      cues:
        "cues" in clip
          ? clip.cues
          : [{ speaker: clip.speaker.id, startSec: 0, endSec: clip.durationSec }],
      questions: clip.questions.map(stripQuestion),
    })),
    writing: form.writing,
  };
}
