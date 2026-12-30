// Retained strictly for rendering legacy v1 saved plans.
export const weekdays = [
  "sat",
  "sun",
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
] as const;
export type Day = (typeof weekdays)[number];
export const dayNames = {
  en: [
    "Saturday",
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
  ],
  ar: ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"],
};

export const dayNumberNames = {
  en: ["Day 1", "Day 2", "Day 3", "Day 4", "Day 5", "Day 6", "Day 7"],
  ar: [
    "اليوم الأول",
    "اليوم الثاني",
    "اليوم الثالث",
    "اليوم الرابع",
    "اليوم الخامس",
    "اليوم السادس",
    "اليوم السابع",
  ],
} as const;

export const daysPerWeekValues = ["3", "4", "5", "6", "7"] as const;
export const minutesPerDayValues = ["15", "30", "45", "60"] as const;

export const questions = {
  level: [
    "Which description best matches your current English level?",
    "أي وصف يعبّر عن مستواك الحالي في اللغة الإنجليزية؟",
    {
      A1: [
        "I'm starting from scratch or only know very basic words",
        "أبدأ من الصفر أو أعرف كلمات بسيطة جدًا فقط",
      ],
      A2: [
        "I follow simple everyday sentences but struggle with fast speech",
        "أفهم جملًا يومية بسيطة، لكنني أتعثر مع الكلام السريع",
      ],
      B1: [
        "I can discuss everyday topics but still translate in my head",
        "أفهم وأتحدث في موضوعات يومية، لكنني أترجم في ذهني وتنقصني الطلاقة",
      ],
      B2: [
        "I understand most English content and want fluent precision",
        "أفهم معظم المحتوى الإنجليزي وأسعى إلى الطلاقة والدقة",
      ],
      unsure: [
        "I'm not sure yet — start me with a safe progression",
        "لست متأكدًا من مستواي — ابدأ معي بتدرّج آمن",
      ],
    },
  ],
  goal: [
    "What is your main goal for the next three months?",
    "ما هدفك الأساسي خلال الأشهر الثلاثة القادمة؟",
    {
      conversation: [
        "Speak confidently in everyday life",
        "التحدث بثقة في الحياة اليومية",
      ],
      work: [
        "Use English for work and interviews",
        "استخدام الإنجليزية في العمل والمقابلات",
      ],
      travel: [
        "Travel and handle situations independently",
        "السفر والتعامل بمفردي بثقة",
      ],
      study: [
        "Study, read research, and follow lectures",
        "الدراسة وقراءة المقالات وفهم المحاضرات",
      ],
      general: [
        "Build balanced all-round fluency",
        "تطوير جميع المهارات بصورةٍ متوازنة",
      ],
    },
  ],
  conversation: [
    "Which conversation setting matters most to you?",
    "في أي موقف ترغب أن تتحدث براحةٍ أكبر؟",
    {
      chatting: ["Everyday casual conversations", "الأحاديث اليومية العفوية"],
      group: ["Group discussions", "النقاشات الجماعية"],
      calls: ["Phone and voice calls", "المكالمات الصوتية والهاتفية"],
    },
  ],
  work: [
    "Which work priority matters most right now?",
    "ما الأولوية الأهم لك في مجال العمل؟",
    {
      interviews: ["Job interviews", "مقابلات العمل"],
      calls: ["Client calls and meetings", "المكالمات والاجتماعات مع العملاء"],
      career_vocab: [
        "Specialized workplace vocabulary",
        "المصطلحات المهنية المتخصصة",
      ],
    },
  ],
  travel: [
    "Which travel situation would you like to master first?",
    "ما أول موقف في السفر تود التدرب عليه؟",
    {
      transport: ["Airports and getting around", "المطارات والمواصلات"],
      hotel: ["Hotels, dining, and bookings", "الفنادق والمطاعم والحجوزات"],
      help: ["Asking for help clearly", "طلب المساعدة والتفاهم بوضوح"],
    },
  ],
  study: [
    "Which academic skill do you need most?",
    "ما المهارة الدراسية التي تحتاجها أكثر؟",
    {
      lectures: ["Following lectures comfortably", "فهم المحاضرات بسهولة"],
      research: [
        "Reading articles and papers",
        "قراءة المقالات والأبحاث العلمية",
      ],
      presentations: [
        "Explaining ideas in presentations",
        "شرح الأفكار والعروض التقديمية",
      ],
    },
  ],
  general: [
    "What milestone would make you feel real progress?",
    "ما الإنجاز الذي سيشعرك بتقدمٍ حقيقي؟",
    {
      understand: [
        "Understanding shows and podcasts without subtitles",
        "فهم البرامج والبودكاست من دون ترجمة",
      ],
      respond: ["Responding naturally without pausing", "الرد بعفوية ومن دون تردد"],
      book: [
        "Finishing a full English story or book",
        "إنهاء قراءة قصة أو كتاب كامل بالإنجليزية",
      ],
    },
  ],
  obstacle: [
    "What is the biggest obstacle holding your English back?",
    "ما أكبر عقبة تعطّل تقدّمك في الإنجليزية حاليًا؟",
    {
      speaking_freeze: [
        "I understand but freeze or translate when speaking",
        "أفهم الكلام لكنني أتردد أو أترجم في ذهني عند التحدث",
      ],
      listening_fast: [
        "Fast speech and accents are hard to catch",
        "أجد صعوبةً في فهم الكلام السريع واللهجات",
      ],
      forgetting_words: [
        "I forget words shortly after studying them",
        "أنسى الكلمات بعد حفظها بفترةٍ قصيرة",
      ],
      pronunciation: [
        "Pronunciation and rhythm slow me down",
        "النطق وإيقاع الجملة يعيقان طلاقتي",
      ],
      reading_slow: [
        "Reading long texts feels slow and tiring",
        "القراءة البطيئة وصعوبة النصوص الطويلة",
      ],
      grammar_use: [
        "Applying grammar rules naturally in sentences",
        "تركيب الجمل وتطبيق القواعد تلقائيًا",
      ],
    },
  ],
  barrier: [
    "What usually interrupts your consistency?",
    "ما السبب الأبرز الذي يقطع استمراريتك عادةً؟",
    {
      time: ["Busy schedule and limited time", "ضيق الوقت وكثرة الانشغال"],
      boredom: ["Boredom and losing motivation", "الملل وفقدان الحماس"],
      fear: ["Fear of making mistakes", "الخوف من ارتكاب الأخطاء أو الإحراج"],
      no_roadmap: [
        "Not having a clear step-by-step roadmap",
        "غياب خطة واضحة تأخذني خطوةً بخطوة",
      ],
      first: [
        "I'm just starting and want strong habits",
        "أبدأ للمرة الأولى وأحتاج إلى توجيهٍ واضح",
      ],
    },
  ],
  daysPerWeek: [
    "How many days per week can you comfortably study?",
    "كم يومًا في الأسبوع يمكنك الالتزام به بأريحية؟",
    {
      "3": ["3 days per week", "3 أيام أسبوعيًا"],
      "4": ["4 days per week", "4 أيام أسبوعيًا"],
      "5": ["5 days per week", "5 أيام أسبوعيًا"],
      "6": ["6 days per week", "6 أيام أسبوعيًا"],
      "7": ["Every day (7 days)", "يوميًا (7 أيام)"],
    },
  ],
  minutesPerDay: [
    "How much time can you give each study day?",
    "كم دقيقة يمكنك تخصيصها لكل يوم مذاكرة؟",
    {
      "15": ["15 minutes — quick & focused", "15 دقيقة — سريع ومركّز"],
      "30": ["30 minutes — balanced & ideal", "30 دقيقة — مثالي ومتوازن"],
      "45": ["45 minutes — strong progress", "45 دقيقة — تقدّم قوي"],
      "60": ["60 minutes — intensive pace", "60 دقيقة — وتيرة مكثّفة"],
    },
  ],
  speakingMode: [
    "How would you like to practice speaking?",
    "كيف تفضّل التدرب على التحدث والنطق؟",
    {
      partner: [
        "Aloud with a partner in Speaking Club (Discord)",
        "بصوتٍ عالٍ مع شريك في نادي المحادثة (ديسكورد)",
      ],
      solo: [
        "Aloud on my own (Speaking Club & Shadowing)",
        "بصوتٍ عالٍ بمفردي (نادي المحادثة والشادوينج)",
      ],
      quiet: [
        "Mostly in quiet places — keep practice silent",
        "أغلب وقتي في مكانٍ هادئ — أفضّل التدريب الصامت",
      ],
    },
  ],
  note: [
    "Anything else to help tailor your plan? (optional)",
    "هل هناك ملاحظة إضافية تساعدنا في تخصيص خطتك؟ (اختياري)",
  ],
} as const;
export type Question = keyof typeof questions;
export type Language = "ar" | "en";
export function choicesFor(
  key: Question,
): Record<string, readonly [string, string]> {
  return questions[key][2] ?? {};
}
