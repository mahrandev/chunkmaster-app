/**
 * Public synthetic demo placement bank used automatically when
 * `PLACEMENT_BANK_KEY` is unset (open-source forks, local dev without secrets,
 * and CI). Contains ZERO real production exam questions or answer keys.
 *
 * Production deployments set `PLACEMENT_BANK_KEY` to decrypt
 * `src/data/placement-forms.enc.json` on the server.
 */
import type {
  CefrLevel,
  PlacementMcqQuestion,
  PlacementReadingPassage,
  PlacementScene,
  PlacementTestForm,
  PlacementWritingTask,
} from "./placement-types";
import { findListeningTrack } from "./listening-tracks";

const DEMO_LEVELS: readonly CefrLevel[] = [
  "A1", "A1", "A1", "A1",
  "A2", "A2", "A2", "A2",
  "B1", "B1", "B1", "B1",
  "B2", "B2", "B2",
];

function buildDemoGrammar(prefix: string): PlacementMcqQuestion[] {
  const bank: Array<[string, [string, string, string, string], number]> = [
    ["Demo A1: My brother ___ breakfast at seven every day.", ["have", "has", "having", "is have"], 1],
    ["Demo A1: There are ___ apples in the kitchen basket.", ["much", "a little", "some", "any"], 2],
    ["Demo A1: They ___ to the park last Saturday afternoon.", ["go", "goes", "going", "went"], 3],
    ["Demo A1: Please turn ___ the light before you leave.", ["off", "over", "into", "past"], 0],
    ["Demo A2: We have lived in this neighborhood ___ 2021.", ["for", "since", "during", "from"], 1],
    ["Demo A2: This backpack is ___ than the one I bought before.", ["light", "lightly", "lighter", "lightest"], 2],
    ["Demo A2: She asked me if I ___ help her move the table.", ["can", "must", "shall", "could"], 3],
    ["Demo A2: He put ___ his coat because it started raining.", ["on", "away", "by", "out"], 0],
    ["Demo B1: If I ___ more free time, I would learn piano.", ["have", "had", "will have", "having"], 1],
    ["Demo B1: The workshop was ___ until next Wednesday morning.", ["put up", "taken on", "put off", "called in"], 2],
    ["Demo B1: By the time we arrived, the bus ___ already left.", ["has", "was", "did", "had"], 3],
    ["Demo B1: She enjoys ___ short notes in English every evening.", ["writing", "to writing", "write", "written"], 0],
    ["Demo B2: Not only ___ the deadline, he also improved the layout.", ["he met", "did he meet", "he did meet", "met he"], 1],
    ["Demo B2: The team decided to ___ the new policy for one month.", ["set out", "break into", "roll out", "turn over"], 2],
    ["Demo B2: Had they checked the map, they ___ the wrong exit.", ["would take", "took", "will avoid", "would have avoided"], 3],
  ];

  return bank.map(([prompt, options, correctIndex], idx) => ({
    id: `${prefix}_gv_${idx + 1}`,
    cefr: DEMO_LEVELS[idx] ?? "B1",
    prompt,
    options,
    correctIndex,
  }));
}

function buildDemoReading(prefix: string): PlacementReadingPassage[] {
  const specs: Array<{ num: number; cefr: CefrLevel; title: string; passage: string }> = [
    {
      num: 1,
      cefr: "A1",
      title: "Demo Passage 1: A Quiet Morning",
      passage:
        "Every Tuesday, Sam walks to the corner bakery at eight o'clock. He buys two warm loaves of bread and waves to his neighbor outside the library.",
    },
    {
      num: 2,
      cefr: "B1",
      title: "Demo Passage 2: Community Gardens",
      passage:
        "Over the past few summers, residents turned an empty lot into a shared vegetable garden. Volunteers water the beds in rotation and donate extra produce to local families.",
    },
    {
      num: 3,
      cefr: "B2",
      title: "Demo Passage 3: Remote Team Habits",
      passage:
        "Distributed teams often perform best when they replace frequent status meetings with concise written updates. Clear documentation gives members uninterrupted time while keeping priorities transparent.",
    },
  ];

  return specs.map(({ num, cefr, title, passage }) => ({
    id: `${prefix}_r${num}`,
    title,
    cefr,
    passage,
    questions: [1, 2, 3].map((qNum) => ({
      id: `${prefix}_r${num}_q${qNum}`,
      cefr,
      prompt: `Demo reading question ${qNum} for passage ${num} (synthetic placeholder).`,
      options: ["Sample option A", "Sample option B", "Sample option C", "Sample option D"],
      correctIndex: (num + qNum) % 4,
    })),
  }));
}

function buildDemoScenes(prefix: "fa" | "fb" | "fc" | "fd"): PlacementScene[] {
  const order = { fa: "01", fb: "02", fc: "03", fd: "04" }[prefix];
  return ["a2", "b1", "b2"].map((level, index) => {
    const track = findListeningTrack(`${level}-listening-${order}`);
    if (!track) throw new Error("Missing demo listening track");
    const id = `${prefix}_l${index + 1}`;
    return {
      id,
      title: `Demo Scene ${index + 1}`,
      cefr: track.level,
      audioUrl: track.audioUrl,
      durationSec: Math.max(track.durationSec, track.segments.at(-1)?.endSec ?? 0),
      speakers: [...track.speakers].sort((a, b) =>
        track.segments.findIndex(segment => segment.speaker === a.id) -
        track.segments.findIndex(segment => segment.speaker === b.id)
      ),
      cues: track.segments.map(({ speaker, startSec, endSec }) => ({ speaker, startSec, endSec })),
      questions: track.comprehensionQuestions.slice(0, 3).map((question, i) => ({
        id: `${id}_q${i + 1}`,
        cefr: track.level,
        prompt: question.questionEn,
        options: question.options,
        correctIndex: question.correctIndex,
      })),
    };
  });
}

function buildDemoWriting(prefix: string): PlacementWritingTask[] {
  return [
    {
      id: `${prefix}_w1`,
      cefr: "B1",
      titleEn: "Demo Task 1: Short Everyday Note",
      titleAr: "مهمة تجريبية 1: رسالة يومية قصيرة",
      promptEn:
        "Write a short polite note (30–60 words) asking a friend to reschedule tomorrow's study session.",
      promptAr:
        "اكتب رسالة قصيرة ومهذبة (30–60 كلمة) تطلب فيها من صديقك تأجيل جلسة المذاكرة غداً.",
      minWords: 15,
      recommendedMaxWords: 80,
    },
    {
      id: `${prefix}_w2`,
      cefr: "B2",
      titleEn: "Demo Task 2: Short Opinion Paragraph",
      titleAr: "مهمة تجريبية 2: فقرة رأي قصيرة",
      promptEn:
        "Do short daily practice sessions work better than one long weekend session? Share one reason and an example (70–130 words).",
      promptAr:
        "هل جلسات التمرين القصيرة اليومية أفضل من جلسة طويلة في نهاية الأسبوع؟ اذكر سبباً ومثالاً (70–130 كلمة).",
      minWords: 15,
      recommendedMaxWords: 180,
    },
  ];
}

const DEMO_FORM_A: PlacementTestForm = {
  id: "form_a",
  version: 1,
  grammarVocab: buildDemoGrammar("fa"),
  reading: buildDemoReading("fa"),
  listening: buildDemoScenes("fa"),
  writing: buildDemoWriting("fa"),
};

const DEMO_FORM_B: PlacementTestForm = {
  id: "form_b",
  version: 1,
  grammarVocab: buildDemoGrammar("fb"),
  reading: buildDemoReading("fb"),
  listening: buildDemoScenes("fb"),
  writing: buildDemoWriting("fb"),
};

const DEMO_FORM_C: PlacementTestForm = {
  ...DEMO_FORM_A,
  id: "form_c",
  version: 2,
  listening: buildDemoScenes("fc"),
};

const DEMO_FORM_D: PlacementTestForm = {
  ...DEMO_FORM_B,
  id: "form_d",
  version: 2,
  listening: buildDemoScenes("fd"),
};

export const DEMO_PLACEMENT_FORMS: readonly PlacementTestForm[] = [
  DEMO_FORM_A,
  DEMO_FORM_B,
  DEMO_FORM_C,
  DEMO_FORM_D,
];
