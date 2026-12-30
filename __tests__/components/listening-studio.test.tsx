// @vitest-environment happy-dom
import type { AnchorHTMLAttributes, ReactNode } from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import enJson from "@/locales/en.json";
import arJson from "@/locales/ar.json";
import type { CurriculumLevel } from "@/data/curriculum-levels";
import { LISTENING_TRACKS, type ListeningTrack } from "@/data/listening-tracks";
import { ListeningStudioClient } from "@/components/listening/listening-studio-client";
import { ListeningGalleryClient } from "@/app/(app)/listening/listening-gallery-client";

interface MockGuestCardRow {
  id: string;
  chunk: string;
  ipa?: string | null;
  meaning: string;
  example?: string | null;
  category?: string | null;
  wordType: string;
  tense: string;
  conclusions?: string | null;
  language: string;
  fsrsState: number;
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  reps: number;
  lapses: number;
  learningSteps: number;
  due: string;
  lastReview?: string | null;
  createdAt: string;
  updatedAt: string;
}

interface MockGuestCompletionRow {
  id: string;
  contentType: "VOCAB_UNIT" | "SHADOWING" | "LISTENING";
  contentId: string;
  level: CurriculumLevel;
  score?: number | null;
  completedAt: string;
  updatedAt: string;
}

const mockSpeak = vi.fn();
const mockTrackEvent = vi.fn();
const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();
const mockFetch = vi.fn();

let guestCardsRows: MockGuestCardRow[] = [];
let guestCompletionRows: MockGuestCompletionRow[] = [];
let mockLocale: "en" | "ar" = "en";
let mockIsRTL = false;

const TRANSLATIONS: Record<string, string> = {
  "courses.backToLevel": "Back to Level {level}",
  "courses.allLevels": "All Levels",
  "study.listen": "Listen",
  "cards.saveError": "Failed to save card",
  "reading.addedSuccess": "Added to flashcards",
  "reading.savedLocally": "Saved locally",
  "exam.questionOf": "Question {current} of {total}",
  "exam.next": "Next",
  "exam.submit": "Submit",
  "exam.close": "Close",
  "exam.passedTitle": "Passed! 100% Complete",
  "exam.retryTitle": "Keep practicing",
  "exam.passingRule": "Passing score: {score}%",
  "exam.retake": "Retake Test",
  "exam.noQuestions": "No questions available.",
  "listening.modeOff": "Off",
  "listening.modeEn": "EN",
  "listening.modeEnAr": "EN+AR",
  "listening.transcriptOff": "Off",
  "listening.transcriptEn": "EN",
  "listening.transcriptEnAr": "EN+AR",
  "listening.startTest": "Start Test",
  "listening.startQuiz": "Start Test",
  "listening.takeTest": "Start Test",
  "listening.grammarTitle": "Grammar in Context",
  "listening.grammarInContext": "Grammar in Context",
  "listening.grammarFocusTitle": "Grammar in Context",
  "listening.penPaperTitle": "Pen & Paper Listening",
  "listening.penAndPaperTitle": "Pen & Paper Listening",
  "listening.penPaperHint":
    "Use a pen and paper to jot down key ideas during your first listen.",
  "listening.penAndPaperDesc":
    "Use a pen and paper to jot down key ideas during your first listen.",
  "listening.firstListenGuidance":
    "Pen & Paper first listen: listen carefully without the transcript before unlocking.",
  "listening.backToTracks": "Back to Listening Tracks",
  "listening.completedToast": "Listening track recorded at 100%!",
};

function lookupNestedKey(obj: unknown, key: string): string | null {
  const parts = key.split(".");
  let current: unknown = obj;
  for (const part of parts) {
    if (
      current &&
      typeof current === "object" &&
      part in (current as Record<string, unknown>)
    ) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return null;
    }
  }
  return typeof current === "string" ? current : null;
}

function translateActiveLocale(
  key: string,
  params?: Record<string, string | number>
): string {
  const dictJson = mockLocale === "ar" ? arJson : enJson;
  let template =
    (mockLocale === "en" ? TRANSLATIONS[key] : undefined) ??
    lookupNestedKey(dictJson, key) ??
    TRANSLATIONS[key] ??
    key;
  if (params) {
    for (const [paramKey, paramValue] of Object.entries(params)) {
      template = template.replace(
        new RegExp(`\\{${paramKey}\\}`, "g"),
        String(paramValue)
      );
    }
  }
  return template;
}

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
    href: string | { pathname?: string };
    children?: ReactNode;
  }) => (
    <a href={typeof href === "string" ? href : (href?.pathname ?? "#")} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({
    locale: mockLocale,
    setLocale: vi.fn(),
    t: translateActiveLocale,
    isRTL: mockIsRTL,
    isPending: false,
  }),
}));

vi.mock("@/lib/tts", () => ({
  speak: (...args: unknown[]) => mockSpeak(...args),
  prefetchTts: vi.fn(),
  stopSpeaking: vi.fn(),
}));

vi.mock("@/lib/analytics", () => ({
  trackEvent: (...args: unknown[]) => mockTrackEvent(...args),
}));

vi.mock("sonner", () => ({
  toast: {
    success: (...args: unknown[]) => mockToastSuccess(...args),
    error: (...args: unknown[]) => mockToastError(...args),
    info: vi.fn(),
  },
}));

vi.mock("@/components/shared/auth-modal-context", () => ({
  useAuthModal: () => ({
    isOpen: false,
    promptReason: null,
    openModal: vi.fn(),
    closeModal: vi.fn(),
  }),
}));

vi.mock("@/lib/db/guest-db", () => ({
  getGuestDb: () => ({
    guestCards: {
      toArray: vi.fn(async () => [...guestCardsRows]),
      add: vi.fn(async (row: MockGuestCardRow) => {
        guestCardsRows.push(row);
        return row.id;
      }),
      update: vi.fn(async (id: string, patch: Partial<MockGuestCardRow>) => {
        const index = guestCardsRows.findIndex((row) => row.id === id);
        if (index >= 0) {
          guestCardsRows[index] = { ...guestCardsRows[index], ...patch };
          return 1;
        }
        return 0;
      }),
      where: vi.fn(() => ({
        equalsIgnoreCase: (value: string) => ({
          first: vi.fn(
            async () =>
              guestCardsRows.find(
                (row) => row.chunk.toLowerCase() === value.toLowerCase()
              ) ?? null
          ),
        }),
        anyOfIgnoreCase: (values: string[]) => ({
          toArray: vi.fn(async () => {
            const set = new Set(values.map((v) => v.toLowerCase()));
            return guestCardsRows.filter((row) =>
              set.has(row.chunk.toLowerCase())
            );
          }),
        }),
      })),
    },
    guestLessonCompletions: {
      get: vi.fn(async (id: string) =>
        guestCompletionRows.find((row) => row.id === id)
      ),
      put: vi.fn(async (row: MockGuestCompletionRow) => {
        const index = guestCompletionRows.findIndex(
          (item) => item.id === row.id
        );
        if (index >= 0) {
          guestCompletionRows[index] = row;
        } else {
          guestCompletionRows.push(row);
        }
        return row.id;
      }),
      toArray: vi.fn(async () => [...guestCompletionRows]),
      where: vi.fn((field: keyof MockGuestCompletionRow) => ({
        equals: vi.fn((value: string) => ({
          toArray: vi.fn(async () =>
            guestCompletionRows.filter((row) => row[field] === value)
          ),
        })),
      })),
    },
  }),
  generateGuestId: () => `guest_${guestCardsRows.length + 1}`,
}));

const sampleTrack: ListeningTrack = {
  id: "a1-listening-01",
  level: "A1",
  orderInLevel: 1,
  titleEn: "Meeting a New Neighbor SecretTitle",
  titleAr: "لقاء الجار الجديد عنوان_سري",
  scenarioEn: "Two neighbors introduce themselves outside their apartment building.",
  scenarioAr: "يتعرف جاران على بعضهما أمام مبنى الشقق.",
  topicAr: "التعارف والجيران",
  shortTopicEn: "Verb to be",
  shortTopicAr: "فعل الكينونة",
  shortScenarioEn: "Two neighbors introduce themselves outside their apartment building.",
  shortScenarioAr: "يتعرف جاران على بعضهما أمام مبنى الشقق.",
  durationSec: 60,
  audioUrl: "/audio/listening/a1-listening-01.mp3",
  speakers: [
    {
      id: "A",
      name: "Adam",
      roleEn: "New Neighbor",
      roleAr: "الجار الجديد",
      voice: "Charon",
    },
    {
      id: "B",
      name: "Nora",
      roleEn: "Resident",
      roleAr: "المقيمة",
      voice: "Kore",
    },
  ],
  segments: [
    {
      id: "seg-1",
      speaker: "A",
      text: "Hello! I am Adam, and I am new in apartment three.",
      translationAr: "مرحباً! أنا آدم، وأنا جديد في الشقة رقم ثلاثة.",
      startSec: 0,
      endSec: 28,
    },
    {
      id: "seg-2",
      speaker: "B",
      text: "Welcome! I am Nora. We are glad you are here.",
      translationAr: "أهلاً بك! أنا نورة. نحن سعداء بوجودك هنا.",
      startSec: 29,
      endSec: 60,
    },
  ],
  grammarFocus: {
    roleEn:
      "Introduce yourself and describe people, jobs, places, and feelings with am / is / are.",
    roleAr:
      "تُستخدم لتعريف المتحدث بنفسه ووصف الأشخاص والوظائف والأماكن والمشاعر باستخدام أفعال الكينونة.",
    topicEn: "Verb to be (am / is / are)",
    topicAr: "فعل الكينونة (am / is / are)",
    patternFormula: "Subject + am / is / are",
    explanationAr: "نستخدم am مع I، و is مع المفرد، و are مع الجمع و you.",
    explanationEn: "Use am with I, is with one person or thing, and are with you, we, and they.",
    examplesFromDialogue: [
      {
        segmentIndex: 0,
        highlight: "I am Adam",
        noteAr: "استخدام am بعد الضمير I.",
        noteEn: "We use am after I.",
      },
    ],
  },
  keyChunks: [
    {
      chunk: "glad you are here",
      ipa: "/ɡlæd juː ɑːr hɪr/",
      meaningEn: "happy that you arrived",
      meaningAr: "سعداء بوجودك هنا",
      wordType: "phrase",
      example: "We are glad you are here in our building.",
    },
    {
      chunk: "new neighbor",
      ipa: "/njuː ˈneɪbər/",
      meaningEn: "someone who recently moved nearby",
      meaningAr: "جار جديد",
      wordType: "noun phrase",
      example: "Our new neighbor moved in yesterday.",
    },
    {
      chunk: "apartment three",
      ipa: "/əˈpɑːrtmənt θriː/",
      meaningEn: "unit number three in a building",
      meaningAr: "الشقة رقم ثلاثة",
      wordType: "noun phrase",
      example: "He lives in apartment three.",
    },
    {
      chunk: "nice to meet you",
      ipa: "/naɪs tuː miːt juː/",
      meaningEn: "polite greeting on first meeting",
      meaningAr: "تشرفت بلقائك",
      wordType: "expression",
      example: "Hello Adam, nice to meet you.",
    },
    {
      chunk: "right next door",
      ipa: "/raɪt nɛkst dɔːr/",
      meaningEn: "in the immediately adjacent apartment",
      meaningAr: "في الشقة المجاورة مباشرة",
      wordType: "adverbial phrase",
      example: "Nora lives right next door.",
    },
    {
      chunk: "let me know",
      ipa: "/lɛt miː noʊ/",
      meaningEn: "tell me if you need anything",
      meaningAr: "أخبرني",
      wordType: "phrase",
      example: "Let me know if you need help.",
    },
  ],
  comprehensionQuestions: [
    {
      id: "q1",
      questionEn: "Which apartment did Adam move into?",
      questionAr: "ما رقم الشقة التي انتقل إليها آدم؟",
      options: [
        "Apartment three",
        "Apartment ten",
        "Apartment five",
        "Apartment eight",
      ],
      correctIndex: 0,
      explanationAr: "قال آدم إنه جديد في الشقة رقم ثلاثة.",
    },
    {
      id: "q2",
      questionEn: "Who welcomes Adam to the building?",
      questionAr: "من رحّب بآدم في المبنى؟",
      options: ["Nora", "Sam", "Layla", "Omar"],
      correctIndex: 0,
      explanationAr: "نورة هي التي رحّبت بآدم.",
    },
    {
      id: "q3",
      questionEn: "Choose the correct sentence using the lesson grammar:",
      questionAr: "اختر الجملة الصحيحة باستخدام قاعدة الدرس:",
      options: [
        "We are glad you are here.",
        "We is glad you are here.",
        "I are new in apartment three.",
        "He am Nora's neighbor.",
      ],
      correctIndex: 0,
      explanationAr: "نستخدم are مع الضمير We و you.",
      testsGrammar: true,
    },
    {
      id: "q4",
      questionEn: "How does Nora feel about Adam moving in?",
      questionAr: "كيف تشعر نورة تجاه انتقال آدم؟",
      options: [
        "She is glad he is there.",
        "She wants to move out.",
        "She is angry about noise.",
        "She does not live there.",
      ],
      correctIndex: 0,
      explanationAr: "قالت إنها سعيدة بوجوده.",
    },
    {
      id: "q5",
      questionEn: "What is the relationship between Adam and Nora?",
      questionAr: "ما العلاقة بين آدم ونورة؟",
      options: [
        "They are neighbors.",
        "They are cousins.",
        "They are coworkers at a bank.",
        "They are teacher and student.",
      ],
      correctIndex: 0,
      explanationAr: "هما جاران في نفس المبنى.",
    },
  ],
};

describe("Phase 5A ListeningStudioClient", () => {
  beforeEach(() => {
    localStorage.clear();
    guestCardsRows = [];
    guestCompletionRows = [];
    mockLocale = "en";
    mockIsRTL = false;
    vi.clearAllMocks();

    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});

    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({
        completion: {
          contentType: "LISTENING",
          contentId: "a1-listening-01",
          level: "A1",
          score: 100,
        },
        xpAwarded: 10,
      }),
    });
    vi.stubGlobal("fetch", mockFetch);
    document.body.style.overflow = "";
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    document.body.style.overflow = "";
  });

  it("enforces First-Listen Lock on initial render, renders Pen & Paper guidance without text inputs, and resists audio scrubbing", () => {
    const { container } = render(
      <ListeningStudioClient
        track={sampleTrack}
        isGuest={false}
        initialCompleted={false}
      />
    );

    const text = container.textContent ?? "";
    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading.textContent).toBe(sampleTrack.grammarFocus.topicEn);
    expect(text).toContain("A1");
    expect(text).toMatch(/\b1\b/);
    expect(text).not.toContain(sampleTrack.titleEn);
    expect(text).not.toContain(sampleTrack.titleAr);
    expect(text).not.toContain(sampleTrack.scenarioEn);
    expect(text).not.toContain(sampleTrack.grammarFocus.patternFormula);
    expect(text).not.toContain(sampleTrack.keyChunks[0].chunk);
    expect(screen.queryByTestId("listening-check-grammar-btn")).toBeNull();

    expect(text).toMatch(/pen\s*(&|and)\s*paper/i);
    expect(container.querySelectorAll("input, textarea")).toHaveLength(0);

    const enBtn = screen.getByRole("button", {
      name: /^(EN|English(\s+Only)?)$/i,
    }) as HTMLButtonElement;
    const enArBtn = screen.getByRole("button", {
      name: /^(EN\s*\+\s*AR|English\s*\+\s*Arabic)$/i,
    }) as HTMLButtonElement;
    const startTestBtn = screen.getByRole("button", {
      name: /Start\s*Test/i,
    }) as HTMLButtonElement;

    expect(enBtn.disabled).toBe(true);
    expect(enArBtn.disabled).toBe(true);
    expect(startTestBtn.disabled).toBe(true);

    const audio = container.querySelector("audio") as HTMLAudioElement | null;
    expect(audio).not.toBeNull();

    // Anti-scrub: jumping directly to 55s and ending with 0 listened seconds keeps everything locked
    audio!.currentTime = 55;
    fireEvent.timeUpdate(audio!);
    fireEvent.ended(audio!);

    expect(
      (screen.getByRole("button", { name: /Start\s*Test/i }) as HTMLButtonElement)
        .disabled
    ).toBe(true);
    expect(container.textContent ?? "").not.toContain(sampleTrack.titleEn);
  });

  it("enables Start Test and test-ready CTA after sequential 80% listen while keeping study materials locked until exam submission, then unlocks & submits POST /api/completions on >= 80% pass", async () => {
    const { container } = render(
      <ListeningStudioClient
        track={sampleTrack}
        isGuest={false}
        initialCompleted={false}
      />
    );

    const audio = container.querySelector("audio") as HTMLAudioElement | null;
    expect(audio).not.toBeNull();

    for (let current = 1.5; current <= 48; current += 1.5) {
      audio!.currentTime = current;
      fireEvent.timeUpdate(audio!);
    }

    await waitFor(() => {
      expect(screen.getByTestId("listening-test-ready-card")).toBeTruthy();
    });

    // Study materials remain locked after first listen until exam is submitted
    const preSubmitText = container.textContent ?? "";
    expect(preSubmitText).not.toContain(sampleTrack.titleEn);
    expect(preSubmitText).not.toContain(sampleTrack.grammarFocus.patternFormula);
    expect(preSubmitText).not.toContain(sampleTrack.grammarFocus.roleEn);
    expect(preSubmitText).not.toContain(sampleTrack.keyChunks[0].chunk);
    expect(screen.queryByTestId("listening-check-grammar-btn")).toBeNull();

    const enBtn = screen.getByRole("button", {
      name: /^(EN|English(\s+Only)?)$/i,
    }) as HTMLButtonElement;
    const enArBtn = screen.getByRole("button", {
      name: /^(EN\s*\+\s*AR|English\s*\+\s*Arabic)$/i,
    }) as HTMLButtonElement;
    const startTestBtn = within(
      screen.getByTestId("listening-quiz-cta-wrapper")
    ).getByRole("button", {
      name: /Start\s*Test/i,
    }) as HTMLButtonElement;

    expect(enBtn.disabled).toBe(true);
    expect(enArBtn.disabled).toBe(true);
    expect(startTestBtn.disabled).toBe(false);

    fireEvent.click(startTestBtn);

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement | null;
    expect(dialog).not.toBeNull();
    expect(dialog?.textContent ?? "").toContain(sampleTrack.grammarFocus.topicEn);
    expect(dialog?.textContent ?? "").not.toContain(sampleTrack.titleEn);
    const classTokens = (dialog?.className ?? "").split(/\s+/);
    expect(classTokens).toEqual(
      expect.arrayContaining([
        "fixed",
        "inset-0",
        "z-50",
        "bg-background",
        "overflow-y-auto",
      ])
    );

    for (const question of sampleTrack.comprehensionQuestions) {
      const correctOptionText = question.options[question.correctIndex];
      const optionButton = within(dialog!)
        .getAllByRole("button")
        .find((btn) => btn.textContent?.trim() === correctOptionText);
      expect(optionButton).toBeDefined();
      fireEvent.click(optionButton!);

      const advanceBtn = within(dialog!).getByRole("button", {
        name: /^(Next|Submit)$/i,
      });
      fireEvent.click(advanceBtn);
    }

    await waitFor(() => {
      const unlockedText = container.textContent ?? "";
      expect(unlockedText).toContain(sampleTrack.titleEn);
      expect(unlockedText).toMatch(/Grammar\s*in\s*Context/i);
      expect(unlockedText).not.toContain(sampleTrack.grammarFocus.patternFormula);
      expect(unlockedText).not.toContain(sampleTrack.grammarFocus.roleEn);
      expect(unlockedText).toContain(sampleTrack.keyChunks[0].chunk);
      expect(enBtn.disabled).toBe(false);
      expect(enArBtn.disabled).toBe(false);

      const completionCall = mockFetch.mock.calls.find(
        (call) => call[0] === "/api/completions"
      );
      expect(completionCall).toBeDefined();

      const requestInit = completionCall?.[1] as RequestInit | undefined;
      expect(requestInit?.method).toBe("POST");
      expect(JSON.parse(String(requestInit?.body))).toEqual({
        contentType: "LISTENING",
        contentId: "a1-listening-01",
        score: 100,
      });

      expect(mockTrackEvent).toHaveBeenCalledWith(
        "lesson_completed_100",
        expect.objectContaining({
          contentType: "LISTENING",
          contentId: "a1-listening-01",
          level: "A1",
        })
      );
    });

    const grammarTrigger = screen.getByTestId("listening-check-grammar-btn");
    expect(grammarTrigger.textContent).toContain("Check Grammar");
    fireEvent.click(grammarTrigger);

    const grammarDialog = await waitFor(() => {
      const el = document.body.querySelector(
        '[data-testid="listening-grammar-modal"]'
      ) as HTMLElement | null;
      expect(el).not.toBeNull();
      return el!;
    });
    const grammarText = grammarDialog.textContent ?? "";
    const roleIndex = grammarText.indexOf(sampleTrack.grammarFocus.roleEn);
    const explanationIndex = grammarText.indexOf(
      sampleTrack.grammarFocus.explanationEn!
    );
    const exampleIndex = grammarText.indexOf(
      sampleTrack.grammarFocus.examplesFromDialogue[0].noteEn!
    );
    expect(roleIndex).toBeGreaterThanOrEqual(0);
    expect(explanationIndex).toBeGreaterThan(roleIndex);
    expect(exampleIndex).toBeGreaterThan(explanationIndex);
    expect(grammarText).toContain(sampleTrack.grammarFocus.patternFormula);
  });

  it("blocks playbackRate tampering and +5s/-5s/scrub jumps from bypassing the First-Listen Lock", () => {
    const { container } = render(
      <ListeningStudioClient
        track={sampleTrack}
        isGuest={false}
        initialCompleted={false}
      />
    );

    const audio = container.querySelector("audio") as HTMLAudioElement | null;
    expect(audio).not.toBeNull();

    audio!.playbackRate = 16;
    fireEvent.rateChange(audio!);
    expect(audio!.playbackRate).toBe(1);

    audio!.currentTime = 49;
    fireEvent.timeUpdate(audio!);

    const forwardBtn = screen.getByRole("button", { name: /\+5s/i });
    const backBtn = screen.getByRole("button", { name: /-5s/i });
    const seekBtn = screen.getByRole("button", { name: /Seek audio timeline/i });
    fireEvent.click(forwardBtn);
    fireEvent.timeUpdate(audio!);
    fireEvent.click(backBtn);
    fireEvent.timeUpdate(audio!);
    fireEvent.click(seekBtn);

    expect(
      (screen.getByRole("button", { name: /Start\s*Test/i }) as HTMLButtonElement)
        .disabled
    ).toBe(true);
    expect(container.textContent ?? "").not.toContain(sampleTrack.titleEn);
  });

  it("keeps isCompleted false, skips analytics, and shows exam.saveError when POST /api/completions fails", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => ({ error: "Database unavailable" }),
    });

    const { container } = render(
      <ListeningStudioClient
        track={sampleTrack}
        isGuest={false}
        initialCompleted={false}
      />
    );

    const audio = container.querySelector("audio") as HTMLAudioElement;
    for (let current = 1.5; current <= 48; current += 1.5) {
      audio.currentTime = current;
      fireEvent.timeUpdate(audio);
    }

    const startTestBtn = await waitFor(() => {
      const btn = within(
        screen.getByTestId("listening-quiz-cta-wrapper")
      ).getByRole("button", { name: /Start\s*Test/i }) as HTMLButtonElement;
      expect(btn.disabled).toBe(false);
      return btn;
    });
    fireEvent.click(startTestBtn);
    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog.textContent ?? "").not.toContain(sampleTrack.titleEn);

    for (const question of sampleTrack.comprehensionQuestions) {
      const correctOptionText = question.options[question.correctIndex];
      const optionButton = within(dialog)
        .getAllByRole("button")
        .find((btn) => btn.textContent?.trim() === correctOptionText);
      fireEvent.click(optionButton!);
      fireEvent.click(
        within(dialog).getByRole("button", { name: /^(Next|Submit)$/i })
      );
    }

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalled();
      expect(dialog.textContent ?? "").toMatch(/could not save|save/i);
    });
    expect(mockTrackEvent).not.toHaveBeenCalledWith(
      "lesson_completed_100",
      expect.anything()
    );

    fireEvent.click(within(dialog).getAllByRole("button", { name: /^Close$/i })[0]);
    expect(screen.queryByText("100%")).toBeNull();
  });

  it("unlocks study materials and persists attempt across reloads on < 80% quiz failure without calling /api/completions", async () => {
    const { container, unmount } = render(
      <ListeningStudioClient
        track={sampleTrack}
        isGuest={false}
        initialCompleted={false}
      />
    );

    const audio = container.querySelector("audio") as HTMLAudioElement;
    for (let current = 1.5; current <= 48; current += 1.5) {
      audio.currentTime = current;
      fireEvent.timeUpdate(audio);
    }

    const startBtn = await waitFor(() => {
      const btn = within(
        screen.getByTestId("listening-quiz-cta-wrapper")
      ).getByRole("button", { name: /Start\s*Test/i }) as HTMLButtonElement;
      expect(btn.disabled).toBe(false);
      return btn;
    });
    fireEvent.click(startBtn);
    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;

    // Answer 3/5 correctly (60% -> fails 80% pass threshold)
    sampleTrack.comprehensionQuestions.forEach((question, index) => {
      const chosenOption =
        index < 3 ? question.options[question.correctIndex] : question.options[1];
      const optionButton = within(dialog)
        .getAllByRole("button")
        .find((btn) => btn.textContent?.trim() === chosenOption);
      fireEvent.click(optionButton!);
      fireEvent.click(
        within(dialog).getByRole("button", { name: /^(Next|Submit)$/i })
      );
    });

    await waitFor(() => {
      expect(within(dialog).getByRole("button", { name: /Retake Test/i })).toBeTruthy();
      expect(dialog.textContent ?? "").toContain(
        translateActiveLocale("listening.retryUnlockedHint")
      );
    });

    expect(mockFetch).not.toHaveBeenCalledWith(
      "/api/completions",
      expect.anything()
    );
    expect(within(dialog).queryByRole("alert")).toBeNull();
    expect(mockToastError).not.toHaveBeenCalled();

    // Study materials are unlocked immediately and persisted in localStorage
    fireEvent.click(
      within(dialog).getAllByRole("button", { name: /^Close$/i })[0]
    );
    const unlockedAfterFail = container.textContent ?? "";
    expect(unlockedAfterFail).toContain(sampleTrack.titleEn);
    expect(unlockedAfterFail).toMatch(/Grammar\s*in\s*Context/i);
    expect(unlockedAfterFail).not.toContain(sampleTrack.grammarFocus.patternFormula);
    expect(unlockedAfterFail).not.toContain(sampleTrack.grammarFocus.roleEn);
    expect(unlockedAfterFail).toContain(sampleTrack.keyChunks[0].chunk);
    expect(screen.queryByText("100%")).toBeNull();
    expect(
      localStorage.getItem("chunkmaster_listening_attempted_tracks")
    ).toContain(sampleTrack.id);

    fireEvent.click(screen.getByTestId("listening-check-grammar-btn"));
    const unlockedGrammarModal = document.body.querySelector(
      '[data-testid="listening-grammar-modal"]'
    ) as HTMLElement | null;
    expect(unlockedGrammarModal?.textContent ?? "").toContain(
      sampleTrack.grammarFocus.roleEn
    );
    expect(unlockedGrammarModal?.textContent ?? "").toContain(
      sampleTrack.grammarFocus.patternFormula
    );

    // Reloading the page keeps study materials unlocked without re-listening
    unmount();
    cleanup();
    const reloaded = render(
      <ListeningStudioClient
        track={sampleTrack}
        isGuest={false}
        initialCompleted={false}
      />
    );
    await waitFor(() => {
      expect(reloaded.container.textContent ?? "").toContain(
        sampleTrack.grammarFocus.topicEn
      );
      expect(reloaded.container.textContent ?? "").not.toContain(
        sampleTrack.grammarFocus.patternFormula
      );
      expect(screen.queryByTestId("listening-check-grammar-btn")).not.toBeNull();
      expect(
        (
          screen.getByRole("button", {
            name: /^(EN|English(\s+Only)?)$/i,
          }) as HTMLButtonElement
        ).disabled
      ).toBe(false);
    });
    fireEvent.click(screen.getByTestId("listening-check-grammar-btn"));
    expect(
      document.body.querySelector('[data-testid="listening-grammar-modal"]')
        ?.textContent ?? ""
    ).toContain(sampleTrack.grammarFocus.patternFormula);
  });

  it("persists guest completion with Math.max score preservation and saves keyChunks cleanly for both auth and guest", async () => {
    guestCompletionRows = [
      {
        id: "LISTENING:a1-listening-01",
        contentType: "LISTENING",
        contentId: "a1-listening-01",
        level: "A1",
        score: 100,
        completedAt: "2026-11-20T10:00:00.000Z",
        updatedAt: "2026-11-20T10:00:00.000Z",
      },
    ];

    const dueEvents: CustomEvent[] = [];
    const onDueChanged = (e: Event) => dueEvents.push(e as CustomEvent);
    window.addEventListener("chunkmaster-due-changed", onDueChanged);

    // 1. Authenticated chunk save
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 201,
      json: async () => ({ id: "card_1" }),
    });

    const authRender = render(
      <ListeningStudioClient
        track={sampleTrack}
        isGuest={false}
        initialCompleted={true}
      />
    );

    const saveButtons = within(authRender.container).getAllByRole("button", {
      name: /Save to FSRS/i,
    });
    fireEvent.click(saveButtons[0]);

    await waitFor(() => {
      const cardCall = mockFetch.mock.calls.find((c) => c[0] === "/api/cards");
      expect(cardCall).toBeDefined();
      const body = JSON.parse(String((cardCall?.[1] as RequestInit)?.body));
      expect(body.chunk).toBe(sampleTrack.keyChunks[0].chunk);
      expect(body.category).toBe("Listening Course");
      expect(dueEvents.some((e) => e.detail?.delta === 1)).toBe(true);
    });
    authRender.unmount();
    cleanup();

    // 2. Guest mode hydration (100 preserved), score Math.max on 80% retake, and Dexie card save
    const guestRender = render(
      <ListeningStudioClient
        track={sampleTrack}
        isGuest={true}
        initialCompleted={false}
      />
    );

    await waitFor(() => {
      expect(guestRender.container.textContent ?? "").toContain(sampleTrack.titleEn);
    });

    const guestSaveBtns = within(guestRender.container).getAllByRole("button", {
      name: /Save to FSRS/i,
    });
    fireEvent.click(guestSaveBtns[0]);
    await waitFor(() => {
      expect(guestCardsRows).toHaveLength(1);
      expect(guestCardsRows[0].chunk).toBe(sampleTrack.keyChunks[0].chunk);
      expect(guestCardsRows[0].category).toBe("Listening Course");
    });

    fireEvent.click(
      within(guestRender.container).getByRole("button", { name: /Start\s*Test/i })
    );
    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    sampleTrack.comprehensionQuestions.forEach((q, idx) => {
      const chosenOpt = idx === 4 ? q.options[1] : q.options[q.correctIndex];
      const btn = within(dialog)
        .getAllByRole("button")
        .find((b) => b.textContent?.trim() === chosenOpt);
      fireEvent.click(btn!);
      fireEvent.click(
        within(dialog).getByRole("button", { name: /^(Next|Submit)$/i })
      );
    });

    await waitFor(() => {
      expect(guestCompletionRows[0].score).toBe(100);
      expect(mockTrackEvent).toHaveBeenCalledWith(
        "lesson_completed_100",
        expect.objectContaining({
          contentType: "LISTENING",
          contentId: "a1-listening-01",
          isGuest: true,
        })
      );
    });
    window.removeEventListener("chunkmaster-due-changed", onDueChanged);
  });

  it("keeps player status row in RTL in Arabic mode while keeping transport controls LTR", () => {
    mockLocale = "ar";
    mockIsRTL = true;

    const { container } = render(
      <ListeningStudioClient
        track={sampleTrack}
        isGuest={false}
        initialCompleted={false}
      />
    );

    const statusText = screen.getByText(/الاستماع الأول لتدريب الأذن/);
    const statusRow = statusText.closest("[dir]");
    expect(statusRow?.getAttribute("dir")).toBe("rtl");

    const minus5Btn = screen.getByRole("button", { name: /-5s/i });
    const transportCluster = minus5Btn.closest("[dir]");
    expect(transportCluster?.getAttribute("dir")).toBe("ltr");
    expect(container.querySelector('[dir="ltr"] button[aria-label]')?.tagName).toBe(
      "BUTTON"
    );
  });

  it("ListeningGalleryClient displays concise rule title and situation summary on blind tracks without leaking full title/scenario, ignores score:null rows, and filters levels/status cleanly", async () => {
    mockLocale = "ar";
    mockIsRTL = true;
    guestCompletionRows = [
      {
        id: "LISTENING:a1-listening-01",
        contentType: "LISTENING",
        contentId: "a1-listening-01",
        level: "A1",
        score: null,
        completedAt: "2026-11-26T10:00:00.000Z",
        updatedAt: "2026-11-26T10:00:00.000Z",
      },
    ];

    const firstTrack = LISTENING_TRACKS[0];
    const a2FirstTrack = LISTENING_TRACKS.find(
      (track) => track.level === "A2" && track.orderInLevel === 1
    )!;
    const { container } = render(
      <ListeningGalleryClient initialLevel="A1" isGuest={true} />
    );

    await waitFor(() => {
      expect(container.textContent ?? "").toContain(firstTrack.shortScenarioAr);
    });

    // Concise rule name + situation summary show immediately; long formula, dialogue title & full scenario stay hidden
    expect(container.textContent ?? "").toContain(firstTrack.shortTopicAr);
    expect(container.textContent ?? "").not.toContain(firstTrack.grammarFocus.topicAr);
    expect(screen.queryByText("100%")).toBeNull();
    expect(container.textContent ?? "").not.toContain(firstTrack.titleAr);
    expect(container.textContent ?? "").not.toContain(firstTrack.scenarioAr);

    // Visible level switcher (no "All Levels" mixing): switch to A2 -> only A2 tracks render
    const levelGroup = screen.getByRole("group", {
      name: translateActiveLocale("courses.chooseLevel"),
    });
    fireEvent.click(within(levelGroup).getByRole("button", { name: /A2/i }));
    expect(container.textContent ?? "").toContain(a2FirstTrack.shortTopicAr);
    expect(container.textContent ?? "").toContain(a2FirstTrack.shortScenarioAr);
    expect(container.textContent ?? "").not.toContain(firstTrack.shortTopicAr);

    // FilterBar dialog holds Status only (Level lives in the top switcher) -> Completed -> empty filter state
    fireEvent.click(screen.getByTestId("filter-bar-trigger"));
    const filterDialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(filterDialog).not.toBeNull();
    expect(
      within(filterDialog).queryByRole("group", { name: "Level" })
    ).toBeNull();

    fireEvent.click(
      within(filterDialog).getByRole("button", { name: /مكتمل 100%|Completed/i })
    );
    expect(container.textContent ?? "").toContain(
      translateActiveLocale("listening.emptyFilterTitle")
    );
  });

  it("blocks +5s and forward scrubber jumps during first listen while allowing rewinds", () => {
    const { container } = render(
      <ListeningStudioClient
        track={sampleTrack}
        isGuest={false}
        initialCompleted={false}
      />
    );

    const audio = container.querySelector("audio") as HTMLAudioElement;
    // Play sequentially up to 6s
    for (let t = 1.5; t <= 6; t += 1.5) {
      audio.currentTime = t;
      fireEvent.timeUpdate(audio);
    }

    const forwardBtn = screen.getByRole("button", { name: /\+5s/i }) as HTMLButtonElement;
    expect(forwardBtn.disabled).toBe(true);

    // Click scrubber at 90% (~54s) -> ignored during first listen
    const seekBtn = screen.getByRole("button", { name: /Seek audio timeline/i });
    Object.defineProperty(seekBtn, "getBoundingClientRect", {
      value: () => ({ left: 0, width: 100, top: 0, right: 100, bottom: 12, height: 12 }),
    });
    fireEvent.click(seekBtn, { clientX: 90 });
    expect(audio.currentTime).toBe(6);

    // Click scrubber at 5% (~3s) -> rewind allowed
    fireEvent.click(seekBtn, { clientX: 5 });
    expect(audio.currentTime).toBeCloseTo(3, 0);
  });

  it("renders A1 English Grammar in Context in English mode and Arabic in Arabic mode inside the Check Grammar modal with role first", () => {
    const enView = render(
      <ListeningStudioClient
        track={sampleTrack}
        isGuest={false}
        initialCompleted={true}
      />
    );
    const enInlineText = enView.container.textContent ?? "";
    expect(enInlineText).not.toContain(sampleTrack.grammarFocus.patternFormula);
    expect(enInlineText).not.toContain(sampleTrack.grammarFocus.roleEn);
    expect(enInlineText).not.toContain(sampleTrack.grammarFocus.explanationEn!);

    fireEvent.click(screen.getByTestId("listening-check-grammar-btn"));
    const enDialog = document.body.querySelector(
      '[data-testid="listening-grammar-modal"]'
    ) as HTMLElement | null;
    expect(enDialog).not.toBeNull();
    const enText = enDialog?.textContent ?? "";
    const enRoleIndex = enText.indexOf(sampleTrack.grammarFocus.roleEn);
    const enExplanationIndex = enText.indexOf(sampleTrack.grammarFocus.explanationEn!);
    const enExampleIndex = enText.indexOf(
      sampleTrack.grammarFocus.examplesFromDialogue[0].noteEn!
    );
    expect(enRoleIndex).toBeGreaterThanOrEqual(0);
    expect(enExplanationIndex).toBeGreaterThan(enRoleIndex);
    expect(enExampleIndex).toBeGreaterThan(enExplanationIndex);
    expect(enText).toContain(sampleTrack.grammarFocus.patternFormula);
    expect(enText).toContain("Role of the Rule");
    expect(enText).not.toContain(sampleTrack.grammarFocus.roleAr);
    expect(enText).not.toContain(sampleTrack.grammarFocus.explanationAr);
    expect(enText).not.toContain(sampleTrack.grammarFocus.examplesFromDialogue[0].noteAr);
    enView.unmount();
    cleanup();

    mockLocale = "ar";
    mockIsRTL = true;
    const arView = render(
      <ListeningStudioClient
        track={sampleTrack}
        isGuest={false}
        initialCompleted={true}
      />
    );
    const arInlineText = arView.container.textContent ?? "";
    expect(arInlineText).not.toContain(sampleTrack.grammarFocus.roleAr);
    expect(arInlineText).not.toContain(sampleTrack.grammarFocus.explanationAr);

    fireEvent.click(screen.getByTestId("listening-check-grammar-btn"));
    const arDialog = document.body.querySelector(
      '[data-testid="listening-grammar-modal"]'
    ) as HTMLElement | null;
    expect(arDialog).not.toBeNull();
    const arText = arDialog?.textContent ?? "";
    const arRoleIndex = arText.indexOf(sampleTrack.grammarFocus.roleAr);
    const arExplanationIndex = arText.indexOf(sampleTrack.grammarFocus.explanationAr);
    const arExampleIndex = arText.indexOf(
      sampleTrack.grammarFocus.examplesFromDialogue[0].noteAr
    );
    expect(arRoleIndex).toBeGreaterThanOrEqual(0);
    expect(arExplanationIndex).toBeGreaterThan(arRoleIndex);
    expect(arExampleIndex).toBeGreaterThan(arExplanationIndex);
    expect(arText).toContain(sampleTrack.grammarFocus.patternFormula);
    expect(arText).toContain("وظيفة القاعدة");
    expect(arText).not.toContain(sampleTrack.grammarFocus.roleEn);
    expect(arText).not.toContain(sampleTrack.grammarFocus.explanationEn!);
    expect(arText).not.toContain(sampleTrack.grammarFocus.examplesFromDialogue[0].noteEn!);
  });

  it("allows saving full transcript sentences and selected phrases without nested buttons, and dismisses the sticky Comprehension Check bar cleanly", async () => {
    mockFetch.mockImplementation(async (url: RequestInfo | URL) => {
      if (String(url) === "/api/cards") {
        return {
          ok: true,
          status: 201,
          json: async () => ({ id: "card_tx" }),
        } as Response;
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ results: [] }),
      } as Response;
    });

    render(
      <ListeningStudioClient
        track={sampleTrack}
        isGuest={false}
        initialCompleted={true}
      />
    );

    // Sticky banner active initially with X close button
    const ctaWrapper = screen.getByTestId("listening-quiz-cta-wrapper");
    expect(ctaWrapper.getAttribute("data-sticky")).toBe("true");
    expect(ctaWrapper.className).toContain("sticky");

    const dismissBtn = screen.getByRole("button", {
      name: /Dismiss Comprehension Check bar/i,
    });
    fireEvent.click(dismissBtn);

    expect(ctaWrapper.getAttribute("data-sticky")).toBe("false");
    expect(ctaWrapper.className).not.toContain("sticky");
    expect(
      screen.getByRole("button", { name: /Start\s*Test/i })
    ).toBeTruthy();

    // Open EN synced transcript
    fireEvent.click(screen.getByRole("button", { name: /^(EN|English(\s+Only)?)$/i }));
    const seg1Row = screen.getByTestId("transcript-segment-seg-1");
    expect(seg1Row.tagName).toBe("DIV");
    expect(seg1Row.querySelector("button button")).toBeNull();

    // Clicking speaker timestamp seeks & plays line
    const playLineBtn = within(seg1Row).getByRole("button", {
      name: /Play line Adam/i,
    });
    fireEvent.click(playLineBtn);

    // Save full sentence opens modal prefilled with full sentence and saves via POST /api/cards
    fireEvent.click(within(seg1Row).getByRole("button", { name: /^Save Sentence$/i }));
    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    const chunkInput = within(dialog).getByLabelText(
      /Word, Phrase, or Sentence/i
    ) as HTMLInputElement;
    expect(chunkInput.value).toBe(sampleTrack.segments[0].text);

    fireEvent.click(within(dialog).getByRole("button", { name: /^Save Card$/i }));
    await waitFor(() => {
      const postCardCall = mockFetch.mock.calls.find(
        (call) =>
          call[0] === "/api/cards" &&
          JSON.parse(String((call[1] as RequestInit)?.body)).chunk ===
            sampleTrack.segments[0].text
      );
      expect(postCardCall).toBeDefined();
      expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    });

    // Multi-word phrase selection in transcript row ("apartment three" is grouped as a keyChunk token)
    fireEvent.click(within(seg1Row).getByRole("button", { name: /^Select Phrase$/i }));
    const newWordBtn = within(seg1Row).getByRole("button", { name: /^new$/i });
    const apartmentThreeBtn = within(seg1Row).getByRole("button", {
      name: /^apartment three$/i,
    });
    fireEvent.click(newWordBtn);
    fireEvent.click(apartmentThreeBtn);

    const savePhraseBtn = within(seg1Row).getByRole("button", {
      name: /Save Phrase: .*new in apartment three/i,
    });
    fireEvent.click(savePhraseBtn);

    const phraseDialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    const phraseChunkInput = within(phraseDialog).getByLabelText(
      /Word, Phrase, or Sentence/i
    ) as HTMLInputElement;
    expect(phraseChunkInput.value).toBe("new in apartment three");
  });

  it("wraps long grammar patternFormula cleanly with whitespace-normal and break-words (no whitespace-nowrap)", () => {
    const longFormulaTrack: ListeningTrack = {
      ...sampleTrack,
      id: "b2-listening-04",
      level: "B2",
      grammarFocus: {
        ...sampleTrack.grammarFocus,
        patternFormula:
          "Unless + Present Simple / Provided that + Clause / Were + Subject + to-infinitive, Subject + would/could + Base Verb",
      },
    };

    render(
      <ListeningStudioClient
        track={longFormulaTrack}
        isGuest={false}
        initialCompleted={true}
      />
    );

    fireEvent.click(screen.getByTestId("listening-check-grammar-btn"));
    const formulaEl = screen.getByTestId("listening-grammar-formula");
    expect(formulaEl.getAttribute("dir")).toBe("ltr");
    expect(formulaEl.className).toContain("whitespace-normal");
    expect(formulaEl.className).toContain("break-words");
    expect(formulaEl.className).not.toContain("whitespace-nowrap");
  });

  it("spotlights the rule title at top, highlights dialogue examples inline with audio, and toggles Arabic explanation on demand in EN mode", async () => {
    render(
      <ListeningStudioClient
        track={sampleTrack}
        isGuest={false}
        initialCompleted={true}
      />
    );

    fireEvent.click(screen.getByTestId("listening-check-grammar-btn"));
    const modal = document.body.querySelector(
      '[data-testid="listening-grammar-modal"]'
    ) as HTMLElement;
    expect(modal).not.toBeNull();

    // Rule spotlight title appears before formula and examples
    const text = modal.textContent ?? "";
    const titleIdx = text.indexOf(sampleTrack.grammarFocus.topicEn);
    const roleIdx = text.indexOf(sampleTrack.grammarFocus.roleEn);
    const formulaIdx = text.indexOf(sampleTrack.grammarFocus.patternFormula);
    const exampleIdx = text.indexOf(
      sampleTrack.grammarFocus.examplesFromDialogue[0].noteEn!
    );
    expect(titleIdx).toBeGreaterThanOrEqual(0);
    expect(roleIdx).toBeGreaterThan(titleIdx);
    expect(formulaIdx).toBeGreaterThan(roleIdx);
    expect(exampleIdx).toBeGreaterThan(formulaIdx);

    // Inline <mark> highlight inside dialogue quote + audio playback button
    const exampleCard = within(modal).getByTestId("listening-grammar-example-0");
    const mark = exampleCard.querySelector("mark");
    expect(mark?.textContent).toBe("I am Adam");
    const listenBtn = within(exampleCard).getByRole("button", {
      name: /Listen to example/i,
    });
    fireEvent.pointerDown(listenBtn, { button: 0, ctrlKey: false });
    fireEvent.click(listenBtn);
    const ukOption = await screen.findByTestId("listen-accent-option-uk");
    fireEvent.click(ukOption);
    expect(mockSpeak).toHaveBeenCalledWith(
      sampleTrack.segments[0].text,
      "en-GB",
      expect.any(Object)
    );

    // Optional Arabic explanation hidden by default in EN mode, revealed on toggle
    expect(within(modal).queryByTestId("listening-grammar-ar-panel")).toBeNull();
    const arToggle = within(modal).getByTestId("listening-grammar-ar-toggle");
    fireEvent.click(arToggle);
    const arPanel = within(modal).getByTestId("listening-grammar-ar-panel");
    expect(arPanel.textContent).toContain(sampleTrack.grammarFocus.explanationAr);
    fireEvent.click(arToggle);
    expect(within(modal).queryByTestId("listening-grammar-ar-panel")).toBeNull();
  });

  it("renders Live Speaker Stage for 3-speaker tracks and highlights the active speaker during First-Listen without revealing transcript", () => {
    const threeSpeakerTrack: ListeningTrack = {
      ...sampleTrack,
      id: "a2-listening-09",
      level: "A2",
      orderInLevel: 9,
      speakers: [
        {
          id: "A",
          name: "Ben",
          roleEn: "Baker",
          roleAr: "صاحب المخبز",
          voice: "Puck",
          provider: "groq",
          ageGroup: "young",
        },
        {
          id: "B",
          name: "Maya",
          roleEn: "Child",
          roleAr: "طفلة",
          voice: "en-US-AnaNeural",
          provider: "edge",
          ageGroup: "child",
        },
        {
          id: "C",
          name: "Grandpa Sam",
          roleEn: "Grandfather",
          roleAr: "الجد",
          voice: "Orus",
          provider: "gemini",
          ageGroup: "senior",
        },
      ],
      segments: [
        {
          id: "seg-1",
          speaker: "A",
          text: "Welcome to our bakery.",
          translationAr: "أهلاً بكم في مخبزنا.",
          startSec: 0,
          endSec: 4,
        },
        {
          id: "seg-2",
          speaker: "B",
          text: "Look at the cupcakes!",
          translationAr: "انظر إلى الكب كيك!",
          startSec: 4.35,
          endSec: 9,
        },
        {
          id: "seg-3",
          speaker: "C",
          text: "Let us pick two strawberry tarts.",
          translationAr: "لنختر قطعتين من تارت الفراولة.",
          startSec: 9.35,
          endSec: 15,
        },
      ],
    };

    const { container } = render(
      <ListeningStudioClient
        track={threeSpeakerTrack}
        isGuest={true}
        initialCompleted={false}
      />
    );

    const stage = screen.getByTestId("live-speaker-stage");
    expect(screen.getByTestId("speaker-node-A")).toBeTruthy();
    expect(screen.getByTestId("speaker-node-B")).toBeTruthy();
    expect(screen.getByTestId("speaker-node-C")).toBeTruthy();
    expect(screen.getByTestId("speaker-avatar-A").getAttribute("data-persona-role")).toBe("chef");
    expect(screen.getByTestId("speaker-avatar-A").getAttribute("data-persona-gender")).toBe("male");
    expect(screen.getByTestId("speaker-avatar-B").getAttribute("data-persona-gender")).toBe("female");
    expect(screen.getByTestId("speaker-avatar-B").getAttribute("data-persona-age")).toBe("child");
    expect(screen.getByTestId("speaker-avatar-C").getAttribute("data-persona-age")).toBe("senior");
    expect(screen.queryByTestId("transcript-segment-seg-1")).toBeNull();

    const audio = container.querySelector("audio") as HTMLAudioElement;
    Object.defineProperty(audio, "duration", { value: 15, configurable: true });
    let currentTimeVal = 5;
    Object.defineProperty(audio, "currentTime", {
      get: () => currentTimeVal,
      set: (v: number) => {
        currentTimeVal = v;
      },
      configurable: true,
    });

    fireEvent.play(audio);
    fireEvent.timeUpdate(audio);

    expect(stage.getAttribute("data-active-speaker")).toBe("B");
    expect(screen.getByTestId("speaker-node-B").getAttribute("data-speaking")).toBe("true");
    expect(screen.getByTestId("live-speaker-indicator").textContent).toContain("Maya");
    expect(screen.queryByTestId("transcript-segment-seg-2")).toBeNull();

    currentTimeVal = 11;
    fireEvent.timeUpdate(audio);

    expect(stage.getAttribute("data-active-speaker")).toBe("C");
    expect(screen.getByTestId("speaker-node-C").getAttribute("data-speaking")).toBe("true");
    expect(screen.getByTestId("live-speaker-indicator").textContent).toContain("Grandpa Sam");
  });

  it("wraps mobile audio player transport controls cleanly without RTL clipping and keeps stage timestamp LTR", () => {
    mockLocale = "ar";
    mockIsRTL = true;

    render(
      <ListeningStudioClient
        track={sampleTrack}
        isGuest={false}
        initialCompleted={false}
      />
    );

    const transportCluster = screen.getByTestId("listening-transport-controls");
    expect(transportCluster.getAttribute("dir")).toBe("ltr");
    expect(transportCluster.className).toContain("flex-wrap");
    expect(transportCluster.className).toContain("max-w-full");
    expect(transportCluster.className).toContain("min-w-0");

    const playBtn = within(transportCluster).getByRole("button", {
      name: /تشغيل/i,
    });
    expect(playBtn.getAttribute("dir")).toBe("rtl");
    expect(playBtn.className).toContain("basis-full");
    expect(playBtn.className).toContain("sm:basis-auto");

    const stage = screen.getByTestId("live-speaker-stage");
    const timeBadge = within(stage).getByText("0:00 / 1:00");
    expect(timeBadge.getAttribute("dir")).toBe("ltr");
  });
});
