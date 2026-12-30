import type { Language } from "@/data/study-plan-survey";
import { activities, type Activity } from "./catalog";
import type { PlanContentV2 } from "./schema";

export interface SectionStudyGuide {
  title: string;
  summary: string;
  steps: string[];
}

export const sectionStudyGuides: Record<
  Activity,
  Record<Language, SectionStudyGuide>
> = {
  review: {
    ar: {
      title: "كيف تستخدم المراجعة الذكية (FSRS) بفاعلية؟",
      summary:
        "المراجعة اليومية هي حجر الأساس الذي يحمي وقتك؛ فبدل إعادة قراءة القوائم عشوائيًا، تعيد الخوارزمية كل كلمة قبل نسيانها مباشرةً.",
      steps: [
        "ابدأ جلستك بمراجعة البطاقات المستحقة لمدة 5 إلى 10 دقائق، وقيّم كل بطاقة بصدق حسب سهولة تذكّرها.",
        "ابدأ بنمط البطاقة العادية (Flashcard) في الشهر الأول، ثم انتقل إلى «المعنى ← الكلمة» والإملاء (Dictation) والنمط المختلط (Mix) لتفعيل الاستدعاء النشط.",
        "إذا واجهت كلمات عنيدة تتكرر معك، افتح وضع الإنقاذ (Rescue Mode) وراجعها بهدوء في جلسة مركّزة.",
      ],
    },
    en: {
      title: "How to Get the Most from Smart Review (FSRS)",
      summary:
        "Daily review protects every minute you invest—instead of rereading random lists, FSRS surfaces each word right before you would forget it.",
      steps: [
        "Open your study day with 5–10 minutes of due cards and rate recall honestly so scheduling stays accurate.",
        "Start with Flashcard mode in Month 1, then step up to Meaning → Word, Dictation, and Mix to build active recall.",
        "Whenever stubborn words keep slipping, launch Rescue Mode for a focused, low-pressure pass.",
      ],
    },
  },
  vocabulary: {
    ar: {
      title: "كيف تحفظ الكلمات الجديدة دون أن تنساها؟",
      summary:
        "لا تحفظ الكلمة معزولةً أبدًا؛ احفظها داخل جملتها لتكتسب معناها وطريقة استخدامها معًا.",
      steps: [
        "اقرأ جملة المثال الإنجليزية كاملةً أولًا لتفهم كيف تعمل الكلمة في موقف حقيقي.",
        "اقرأ المعنى بالإنجليزية وحاول استنتاجه من السياق قبل الضغط على أيقونة الترجمة العربية (🌐) عند الحاجة فقط.",
        "استمع إلى النطق الأمريكي والبريطاني (US/UK) وكرّر الجملة بصوتٍ واضح، ثم احفظ الكلمة في بطاقاتك ليتولى نظام FSRS مراجعتها.",
      ],
    },
    en: {
      title: "How to Study Vocabulary That Actually Sticks",
      summary:
        "Never memorize an isolated word—learn it inside its full example sentence so meaning and usage stay connected.",
      steps: [
        "Read the entire English example sentence first to see how the word behaves in a real situation.",
        "Check the English definition and try to infer the meaning before tapping the Arabic hint (🌐) only when stuck.",
        "Listen to US/UK pronunciation, repeat the sentence aloud, and save the word to My Cards so FSRS schedules your reviews.",
      ],
    },
  },
  listening: {
    ar: {
      title: "كيف تتدرّب داخل كورس الاستماع الموجّه؟",
      summary:
        "الهدف هو تدريب أذنك على فهم المعنى العام أولًا قبل الاتكاء على النص المكتوب.",
      steps: [
        "استمع إلى الحوار كاملًا مرةً واحدة من دون فتح النص حتى تتدرّب أذنك على الإيقاع الطبيعي للكلام.",
        "أجب عن أسئلة الاختبار بناءً على ما سمعته، ولا تقلق من الخطأ في المحاولة الأولى.",
        "بعد المحاولة، افتح «Check Grammar» لترى القاعدة مُبرَزةً داخل جمل الحوار الحقيقية، ثم احفظ 3 إلى 5 تعبيرات (Key Chunks) في بطاقاتك.",
      ],
    },
    en: {
      title: "How to Study in Guided Listening",
      summary:
        "Train your ear to capture meaning before leaning on written text.",
      steps: [
        "Play the entire dialogue once without opening the transcript to build natural listening stamina.",
        "Attempt the quiz from what you heard—getting questions wrong on the first try is part of learning.",
        "Open Check Grammar to see the pattern highlighted inside real dialogue lines, then save 3–5 useful Key Chunks to My Cards.",
      ],
    },
  },
  reading: {
    ar: {
      title: "كيف تقرأ بطلاقة داخل كورس القراءة؟",
      summary:
        "القراءة الممتعة توسّع حصيلتك اللغوية وتجعلك تألف تركيب الجمل الإنجليزية بصورةٍ طبيعية.",
      steps: [
        "اقرأ للاستمتاع وفهم الفكرة العامة أولًا، وشغّل الصوت المرافق في الأعمال الصوتية لتربط الصوت بشكل الكلمة.",
        "عندما تصادف كلمة جديدة، خمّن معناها من السياق ثم انقر عليها للترجمة الفورية واحفظ المهم منها فقط في بطاقاتك.",
        "أكمل اختبار الفهم في نهاية القصة أو الفصل لتثبيت ما قرأته وقياس استيعابك.",
      ],
    },
    en: {
      title: "How to Read for Fluency in Immersive Reading",
      summary:
        "Extensive reading expands vocabulary naturally and trains your eye to recognize English sentence patterns effortlessly.",
      steps: [
        "Read for the story first; turn on studio audio when available so sound and spelling reinforce each other.",
        "Guess unfamiliar words from context, then tap any word for instant lookup and save only the useful ones to My Cards.",
        "Complete the comprehension quiz at the end of the story or chapter to confirm what you understood.",
      ],
    },
  },
  shadowing: {
    ar: {
      title: "كيف تتقن كورس الشادوينج خطوةً بخطوة؟",
      summary:
        "الشادوينج ليس قراءةً آلية؛ إنه تقليد حيّ للنبرة والانفعال وإيقاع المتحدث كما لو كنت داخل المشهد نفسه.",
      steps: [
        "شاهد المشهد أولًا من دون ترجمة، ثم أعد تشغيله مع الترجمة الإنجليزية فقط لفهم كل جملة في سياقها.",
        "قلّد النبرة وطريقة الكلام وتفاعل المتحدث وعِش الموقف بصوتٍ مسموع، لا تقرأ الجملة بنبرةٍ جامدة.",
        "أوقف المشهد وكرّر الجملة نفسها أكثر من مرة حتى يعتاد لسانك عليها بسلاسة، ثم احفظ التعبيرات العملية (Key Chunks) في بطاقاتك.",
      ],
    },
    en: {
      title: "How to Practice Shadowing Like a Native Speaker",
      summary:
        "Shadowing is never robotic reading—it is live imitation of tone, emotion, rhythm, and timing as if you are in the scene.",
      steps: [
        "Watch the scene first with subtitles off, then replay it with English subtitles only to catch each line in context.",
        "Mirror the speaker's tone, emotion, pacing, and reaction aloud—live the moment instead of reciting words flatly.",
        "Pause and repeat the same line several times until your tongue flows without hesitation, then save standout Key Chunks.",
      ],
    },
  },
  speaking: {
    ar: {
      title: "كيف تتطوّر فعليًا في نادي المحادثة؟",
      summary:
        "الطلاقة تأتي من المحاولة النشطة: أن تتحدث أولًا بما لديك، ثم تحسّن إجابتك بتعبيراتٍ أدق.",
      steps: [
        "اختر موضوعًا في نادي المحادثة وأجب عن الأسئلة التمهيدية بصوتٍ عالٍ قبل قراءة الشرح (بمفردك على الموقع أو مع زميل في ديسكورد).",
        "راجع التعبيرات والأفكار المقترحة ودوّن تعبيرين يعبّران عن أسلوبك في الحديث.",
        "أعد الإجابة عن الأسئلة نفسها مرةً أخرى مستخدمًا التعبيرات الجديدة لتشعر بالفارق الفوري في طلاقتك.",
      ],
    },
    en: {
      title: "How to Build Real Fluency in Speaking Club",
      summary:
        "Fluency grows through active output: speak first with the words you already have, then sharpen your response.",
      steps: [
        "Pick a Speaking Club topic and answer the warm-up questions aloud before opening the notes (solo or with a Discord partner).",
        "Review the suggested expressions and pick two phrases that match how you naturally talk.",
        "Answer the exact same questions again using those phrases and notice the immediate jump in smoothness.",
      ],
    },
  },
  podcast: {
    ar: {
      title: "كيف تستفيد من البودكاست دون ضغط؟",
      summary:
        "البودكاست مثالي لأوقات المشي أو المواصلات أو جلسة نهاية الأسبوع للاستمتاع بلغةٍ طبيعية متصلة.",
      steps: [
        "استمع للحلقات (Mind Traps باللهجة الأمريكية أو Cold Files بالبريطانية) دون ترجمة أولًا لتعتاد على الاستماع الطويل.",
        "استخدم النص المتزامن (CC) عند وجود جملة غير واضحة للبحث عن الكلمة وحفظ التعبيرات اللافتة في بطاقاتك.",
        "يمكنك تحميل الحلقة للاستماع إليها دون إنترنت وتحويل وقت الانتظار إلى انغماسٍ يومي ممتع.",
      ],
    },
    en: {
      title: "How to Use Podcasts for Relaxed Immersion",
      summary:
        "Podcasts turn commutes, walks, and relaxed weekends into natural long-form listening practice.",
      steps: [
        "Listen to Mind Traps (US) or Cold Files (UK) for the story first without watching the transcript.",
        "Open the synced CC script whenever a phrase slips past you to look up words and save standout expressions.",
        "Download episodes offline so waiting time becomes effortless daily English immersion.",
      ],
    },
  },
  career: {
    ar: {
      title: "كيف تدرس المسارات المهنية؟",
      summary:
        "كل مسار يضم 8 وحدات موضوعية (25 مصطلحًا لكل وحدة) يمكنك دراستها بحرية حسب طبيعة عملك أو هدفك المهني.",
      steps: [
        "اختر المسار الأقرب لمجالك وابدأ بوحدة واحدة فقط؛ لا تحاول إنهاء المسار دفعةً واحدة.",
        "استعرض المصطلحات داخل جمل العمل الواقعية واحفظ ما ستحتاجه فعلًا بزر الإضافة (+) إلى بطاقاتك.",
        "اختبر نفسك باختبار الوحدة القصير (5 أسئلة) لتثبيت المصطلحات المهمة قبل الانتقال للوحدة التالية.",
      ],
    },
    en: {
      title: "How to Use Career Tracks",
      summary:
        "Each track offers 8 thematic units (25 workplace terms each), open at your own pace for real professional situations.",
      steps: [
        "Choose the track closest to your work and focus on one unit at a time instead of rushing through.",
        "Study terms inside realistic workplace sentences and save the ones you will actually use with the + button.",
        "Take the 5-question unit quiz to lock in key terms before moving to the next unit.",
      ],
    },
  },
  tests: {
    ar: {
      title: "كيف تستخدم الاختبارات لقياس تقدّمك؟",
      summary:
        "الاختبار ليس للضغط أو تقييم قيمتك؛ إنه بوصلة تُظهر لك ما تحسّن وما يحتاج إلى تركيز في الأسبوع القادم.",
      steps: [
        "خض الاختبار الأسبوعي الذكي كل 7 أيام لرصد تقدّمك الحقيقي في المفردات والاستماع والفهم.",
        "اقرأ الملاحظات بعد الانتهاء ودوّن نقطة ضعف واحدة فقط للتركيز عليها في الدورة الأسبوعية التالية.",
        "إذا لم تخض اختبار تحديد المستوى بعد، فاجعله خطوتك الأولى للحصول على تقييمٍ موضوعي يفتح لك مستواك المناسب.",
      ],
    },
    en: {
      title: "How to Use Tests as a Progress Compass",
      summary:
        "Tests are feedback, not pressure—they highlight what is improving and where to aim next week.",
      steps: [
        "Take the Weekly AI Exam every 7 days to track genuine gains across vocabulary, listening, and comprehension.",
        "Read the feedback afterward and pick just one weak area to sharpen during your next weekly cycle.",
        "If you haven't taken the Placement Test yet, use it for an objective CEFR benchmark that unlocks the right courses.",
      ],
    },
  },
};

export interface ContinuityRule {
  id: string;
  title: string;
  body: string;
}

export const continuityRules: Record<Language, ContinuityRule[]> = {
  ar: [
    {
      id: "return",
      title: "إذا غبت يومًا أو أيامًا، لا تعوّض ما فاتك",
      body: "العودة لا تعني مضاعفة الجهد أو البدء من الصفر. افتح المراجعة الذكية لمدة 5 دقائق لإنعاش الكلمات القديمة، ثم أكمل فورًا من اليوم التالي في خطتك بلا أي تأنيب.",
    },
    {
      id: "five-minutes",
      title: "قاعدة الـ 5 دقائق في الأيام المزدحمة",
      body: "خمس دقائق من مراجعة بطاقاتك أو حفظ ثلاثة تعبيرات أفضل بكثير من الانقطاع الكامل. الثبات البسيط يصنع نتيجةً أكبر من الحماس المتقطّع.",
    },
    {
      id: "trust-fsrs",
      title: "ثق في نظام المراجعة الذكية (FSRS)",
      body: "لا تُهدر وقتك في نسخ قوائم الكلمات على الورق وتكرارها عشوائيًا. احفظ الكلمة داخل سياقها في الموقع واترك الخوارزمية تُعيدها لك في التوقيت الأدق قبل نسيانها، واستخدم وضع الإنقاذ للكلمات الصعبة.",
    },
  ],
  en: [
    {
      id: "return",
      title: "Missed a day or a week? Never play catch-up",
      body: "Returning does not mean doubling up or restarting from scratch. Spend 5 minutes in Smart Review to refresh older words, then pick up right on the next Day in your plan.",
    },
    {
      id: "five-minutes",
      title: "The 5-minute busy-day rule",
      body: "Five minutes of card review or three saved phrases beats skipping completely. Small consistency outperforms sporadic bursts of motivation.",
    },
    {
      id: "trust-fsrs",
      title: "Trust FSRS spaced repetition",
      body: "Stop endlessly rewriting word lists on paper. Save words inside context on ChunkMaster, let FSRS bring them back right before you forget, and use Rescue Mode for stubborn words.",
    },
  ],
};

export const defaultImmersionExamples: Record<
  Language,
  Array<{ title: string; action: string; example: string }>
> = {
  ar: [
    {
      title: "علّق بالإنجليزية على أفعالك اليومية",
      action:
        "في أثناء قيامك بأي عملٍ روتيني في البيت، صف ما تفعله في ذهنك أو بصوتٍ منخفض بالإنجليزية بدل العربية. مثلًا وأنت ذاهب لتصب كوب شاي:",
      example: "I'm going to pour myself a cup of tea.",
    },
    {
      title: "ابحث عن أشيائك داخل ذهنك بالإنجليزية",
      action:
        "كلما بحثت عن هاتفك أو مفاتيحك أو تساءلت عن خطوتك التالية، كوّن سؤالًا قصيرًا مباشرًا بالإنجليزية:",
      example: "Where did I put my keys?",
    },
  ],
  en: [
    {
      title: "Narrate small everyday actions",
      action:
        "During routine moments at home, silently describe what you are about to do in English instead of your native language—for example, when going to pour tea:",
      example: "I'm going to pour myself a cup of tea.",
    },
    {
      title: "Think through quick daily questions",
      action:
        "Whenever you look for your keys, phone, or next step, phrase the thought directly in a short English question:",
      example: "Where did I put my keys?",
    },
  ],
};

export function getPlanActivities(plan: PlanContentV2): Activity[] {
  const seen = new Set<Activity>();
  for (const month of plan.months) {
    for (const day of month.days) {
      for (const task of day.tasks) {
        seen.add(task.activity);
      }
    }
  }
  return activities.filter((activity) => seen.has(activity));
}
