import type { Answers } from "@/lib/study-plan/survey";
import type { Coaching, PlanContentV1 } from "@/lib/study-plan/schema";
import type { LevelMeta } from "@/lib/study-plan/schedule";

export function exampleAnswers(overrides?: Partial<Answers["choices"]>): Answers {
  return {
    choices: {
      level: "A2",
      goal: "work",
      work: "calls",
      obstacle: "speaking_freeze",
      barrier: "time",
      daysPerWeek: "4",
      minutesPerDay: "30",
      speakingMode: "partner",
      ...overrides,
    },
    note: "",
  };
}

export function exampleLevelMeta(overrides?: Partial<LevelMeta>): LevelMeta {
  return {
    level: "A2",
    levelSource: "self",
    needsPlacementCheck: false,
    ...overrides,
  };
}

export function exampleCoach(daysPerWeek = 4): Coaching {
  const dayTemplates = [
    {
      title: "Words & Context",
      tasks: [
        {
          activity: "vocabulary" as const,
          instruction:
            "Read the English example sentence first, try to guess the meaning from the English definition, tap the Arabic hint only if stuck, and save key phrases.",
        },
        {
          activity: "listening" as const,
          instruction:
            "Play the dialogue once without opening the transcript, take the quiz, then open Check Grammar to see the rule highlighted in real lines.",
        },
      ],
    },
    {
      title: "Shadowing & Rhythm",
      tasks: [
        {
          activity: "shadowing" as const,
          instruction:
            "Watch without subtitles first, then imitate the speaker's tone, emotion, and rhythm aloud. Replay each line until your tongue feels comfortable.",
        },
      ],
    },
    {
      title: "Reading & Career Terms",
      tasks: [
        {
          activity: "reading" as const,
          instruction:
            "Read for the main idea first with studio audio when available, tap unfamiliar words to save them to My Cards, then finish the quiz.",
        },
        {
          activity: "career" as const,
          instruction:
            "Pick one workplace unit, read terms inside realistic sentences, save useful phrases with +, and take the 5-question quiz.",
        },
      ],
    },
    {
      title: "Speaking & Weekly Check",
      tasks: [
        {
          activity: "speaking" as const,
          instruction:
            "Answer the warm-up questions aloud before opening the notes, review two new expressions, and answer again for smoother delivery.",
        },
      ],
    },
    {
      title: "Podcast Immersion",
      tasks: [
        {
          activity: "podcast" as const,
          instruction:
            "Listen naturally without reading first, then open the synced CC script to catch tricky phrases and save standout expressions.",
        },
      ],
    },
    {
      title: "Guided Listening Review",
      tasks: [
        {
          activity: "listening" as const,
          instruction:
            "Replay a dialogue with no transcript and capture three useful expressions straight into My Cards.",
        },
      ],
    },
    {
      title: "Weekly Progress Test",
      tasks: [
        {
          activity: "tests" as const,
          instruction:
            "Take the Weekly AI Exam calmly and note just one weak spot to focus on during your next cycle.",
        },
      ],
    },
  ];

  const months = [
    {
      title: "Foundation & Daily Rhythm",
      goal: "Build a steady review habit and follow short work exchanges.",
      progress: "Add one extra speaking attempt aloud every week.",
    },
    {
      title: "Active Recall & Expression",
      goal: "Respond naturally on routine calls using saved phrases.",
      progress: "Switch Smart Review from Flashcard to Dictation and Mix.",
    },
    {
      title: "Fluency & Real Calls",
      goal: "Lead a short work update without translating first.",
      progress: "Reduce Arabic hints and complete the Weekly AI Exam.",
    },
  ];

  return {
    summary: "Build confidence on work calls with steady step-by-step practice.",
    barrierAdvice:
      "When your schedule gets tight, keep a 5-minute Smart Review habit instead of skipping the whole cycle.",
    immersionTips: [
      {
        title: "Narrate small actions",
        action:
          "Describe what you are doing right before routine moments at home.",
        example: "I'm going to pour myself a cup of tea.",
      },
      {
        title: "Ask yourself quick questions",
        action: "When looking for everyday items, ask the question in English.",
        example: "Where did I put my keys?",
      },
      {
        title: "Summarize one moment",
        action: "Before bed, state one thing you finished at work today.",
        example: "I finished my call with the client early.",
      },
    ],
    months: months.map((month) => ({
      ...month,
      days: dayTemplates.slice(0, daysPerWeek),
    })),
  };
}

export function exampleV1Plan(): PlanContentV1 {
  return {
    version: 1,
    language: "en",
    level: "A2",
    partner: false,
    summary: "Legacy focus summary.",
    tip: "Legacy barrier tip.",
    months: ["Month A", "Month B", "Month C"].map((goal) => ({
      goal,
      progress: "Repeat weekly.",
      outside: "Write a short note.",
      days: [
        {
          day: "sat",
          tasks: [
            {
              activity: "writing",
              minutes: 15,
              instruction: "Write three simple lines.",
            },
          ],
        },
      ],
    })),
  };
}
