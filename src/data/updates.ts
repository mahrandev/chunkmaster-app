export interface UpdateSectionList {
  en: string[];
  ar: string[];
}

export interface DailySummaryOverride {
  title: {
    en: string;
    ar: string;
  };
  description: {
    en: string;
    ar: string;
  };
}

export interface UpdateItem {
  version: string;
  date: string; // YYYY-MM-DD
  tags: Array<{
    en: string;
    ar: string;
    type: "feature" | "improvement" | "fix" | "general";
  }>;
  title: {
    en: string;
    ar: string;
  };
  description: {
    en: string;
    ar: string;
  };
  sections: {
    features?: UpdateSectionList;
    improvements?: UpdateSectionList;
    fixes?: UpdateSectionList;
  };
}

// Staged for the private pilot. Keep out of announcements until the server is ready.
export const discordPilotUpdate: UpdateItem = {
  version: "2.27.0",
  date: "2026-12-26",
  tags: [{ en: "Speaking", ar: "المحادثة", type: "feature" }],
  title: { en: "Practice speaking on Discord", ar: "تدرّب على المحادثة على Discord" },
  description: {
    en: "Join the server from Settings and confirm your Discord account to use voice rooms.",
    ar: "انضم إلى السيرفر من الإعدادات وأكّد حساب Discord لدخول الرومات الصوتية.",
  },
  sections: {
    features: {
      en: ["Link your Discord account to enter voice rooms. The test is optional. Start at A1 or your highest unlocked level and keep your best practice role."],
      ar: ["اربط حساب Discord لدخول الرومات الصوتية. الاختبار اختياري. ابدأ من A1 أو أعلى مستوى فتحته واحتفظ بأعلى رتبة ممارسة وصلت لها."],
    },
  },
};

export const siteUpdates: UpdateItem[] = [
  {
    version: "2.26.21",
    date: "2026-12-30",
    tags: [{ en: "Reading", ar: "القراءة", type: "feature" }],
    title: {
      en: "Frankenstein Full Audiobook",
      ar: "الكتاب الصوتي الكامل لرواية فرانكنشتاين",
    },
    description: {
      en: "Our first British-narrated B2 novel audiobook—all 28 chapters with synced paragraph highlighting and instant playback.",
      ar: "أول رواية كاملة بمستوى B2 باللهجة البريطانية: جميع الفصول الـ 28 مع تمييز تلقائي للفقرة المقروءة وتشغيل فوري.",
    },
    sections: {
      features: {
        en: [
          "Frankenstein (B2) now includes full narration across all 28 chapters (over 7.5 hours of listening) in a clear British voice, with the UK narrator badge and tap-any-paragraph playback.",
        ],
        ar: [
          "أصبحت رواية فرانكنشتاين (B2) متاحة بصوت بريطاني واضح وكامل عبر الفصول الـ 28 (أكثر من 7 ساعات ونصف استماع)، مع شارة اللهجة البريطانية وتشغيل فوري لأي فقرة بالضغط عليها.",
        ],
      },
    },
  },
  {
    version: "2.26.20",
    date: "2026-12-29",
    tags: [{ en: "Reading", ar: "القراءة", type: "feature" }],
    title: {
      en: "The Great Gatsby Full Audiobook",
      ar: "الكتاب الصوتي الكامل لرواية غاتسبي العظيم",
    },
    description: {
      en: "Our first complete B2 novel audiobook—all 9 chapters narrated in a clear American voice with synced paragraph highlighting.",
      ar: "أول رواية كاملة بمستوى B2 بالصوت: جميع الفصول الـ 9 بصوت أمريكي واضح مع تمييز تلقائي للفقرة المقروءة.",
    },
    sections: {
      features: {
        en: [
          "The Great Gatsby (B2) now includes full studio-quality narration across all 9 chapters (over 5 hours of listening), with an American narrator badge and instant tap-any-paragraph playback.",
        ],
        ar: [
          "أصبحت رواية غاتسبي العظيم (B2) متاحة بصوت واضح وكامل عبر الفصول الـ 9 (أكثر من 5 ساعات استماع)، مع شارة اللهجة الأمريكية وتشغيل فوري لأي فقرة بالضغط عليها.",
        ],
      },
    },
  },
  {
    version: "2.26.19",
    date: "2026-12-29",
    tags: [{ en: "Practice", ar: "التدريب", type: "fix" }],
    title: { en: "Dictionary links and listening quizzes", ar: "روابط القاموس واختبارات الاستماع" },
    description: {
      en: "Open a word directly and practice with a fresh order of listening choices.",
      ar: "افتح معنى الكلمة مباشرة وتدرّب على أسئلة الاستماع بترتيب متجدد للاختيارات.",
    },
    sections: {
      improvements: {
        en: [
          "Listening quizzes now vary answer positions on each attempt.",
          "Guest placement results explain when to sign in and how often you can submit.",
        ],
        ar: [
          "يتجدد ترتيب اختيارات أسئلة الاستماع مع كل محاولة.",
          "توضّح نتائج تحديد المستوى للزائر موعد تسجيل الدخول وحدود المحاولات.",
        ],
      },
      fixes: {
        en: [
          "Dictionary links show the selected definition. Returning guests can open My Plan and save words from Career Tracks.",
          "Podcast controls and the placement save button fit small screens. Arabic saved counts and single-card summaries read correctly.",
        ],
        ar: [
          "تعرض روابط القاموس المعنى المطلوب، ويمكن للزائر العائد فتح خطته وحفظ كلمات المسارات المهنية.",
          "تحسّن عرض مشغّل البودكاست وزر حفظ النتيجة على الشاشات الصغيرة، وصُحّح عدّاد الكلمات وملخّص مراجعة بطاقة واحدة.",
        ],
      },
    },
  },
  {
    version: "2.26.18",
    date: "2026-12-28",
    tags: [
      { en: "Speaking", ar: "المحادثة", type: "feature" },
      { en: "UI", ar: "الواجهة", type: "improvement" },
    ],
    title: { en: "Speaking Club & Cleaner UI", ar: "نادي المحادثة وواجهة أنضف" },
    description: {
      en: "5-step Discord lesson prep with 5 common mistakes per topic, natural US/UK pronunciation, smart saved-card checks, and cleaner mobile layout.",
      ar: "تحضير محاضرات Discord في ٥ خطوات مع ٥ أخطاء شائعة لكل موضوع، نطق أمريكي وبريطاني، فحص المحفوظ، وواجهة أنضف على الموبايل.",
    },
    sections: {
      features: {
        en: [
          "Explore 30 sequential topics with 4 session questions, 5 common mistakes per topic (150 revealable fixes with EN/AR notes), key grammar, natural US/UK audio drills, and 90 complete phrase examples.",
          "Lessons unlock sequentially, one at a time, with completed dates synced automatically from Discord session recaps.",
        ],
        ar: [
          "٣٠ موضوعًا متسلسلًا تضم ٤ أسئلة للمحاضرة، و٥ أخطاء شائعة لكل موضوع (١٥٠ تصحيحًا بشرح مختصر)، والقاعدة الأساسية، وتدريب نطق أمريكي وبريطاني واضح، و٩٠ مثالًا مكتملًا.",
          "تُفتح المحاضرات بالتسلسل محاضرة بمحاضرة مع تاريخ إتمام كل محاضرة تلقائيًا من ملخصات Discord.",
        ],
      },
      improvements: {
        en: [
          "Phrases automatically check which ones you already saved, support individual + Save buttons, and disable bulk add when everything is already saved.",
          "Replaced scrollable lesson tabs with a zero-scroll 5-column grid, shortened headers, and removed intrusive ? Page Guide popups across the site.",
        ],
        ar: [
          "فحص تلقائي للبطاقات المحفوظة مسبقًا مع زر + حفظ منفرد وتعطيل الزر الجماعي عند اكتمال الحفظ.",
          "تحويل شريط الأقسام إلى شبكة ثابتة من ٥ أعمدة بلا تمرير جانبي، واختصار النصوص الطويلة، وإزالة نوافذ ؟ الإرشادية من الموقع بالكامل.",
        ],
      },
    },
  },
  {
    version: "2.26.17",
    date: "2026-12-28",
    tags: [{ en: "My Plan", ar: "خطتي", type: "feature" }],
    title: {
      en: "Your personal three-month plan",
      ar: "خطتك الشخصية لثلاثة شهور",
    },
    description: {
      en: "Choose your goals and available days to get a study routine that fits your week.",
      ar: "اختار هدفك وأيامك المتاحة واحصل على جدول مذاكرة يناسب أسبوعك.",
    },
    sections: {
      features: {
        en: [
          "Sign in and answer a short questionnaire. Your placement feedback helps shape the plan if you have it.",
          "Repeat a different weekly schedule each month. On busy days, five minutes is enough. Return whenever you like and renew after three months.",
        ],
        ar: [
          "سجّل دخولك وجاوب على استبيان قصير. لو عندك نتيجة تحديد مستوى، هنستفيد من التقييم في خطتك.",
          "كرّر جدولًا أسبوعيًا مختلفًا كل شهر. في الأيام المشغولة خمس دقايق كفاية. ارجع في أي وقت وجدّد خطتك بعد ثلاثة شهور.",
        ],
      },
    },
  },
  {
    version: "2.26.16",
    date: "2026-12-28",
    tags: [{ en: "Reading Audio", ar: "صوتيات القراءة", type: "feature" }],
    title: {
      en: "Full audiobook added for The Call of the Wild",
      ar: "إضافة الكتاب الصوتي الكامل لرواية نداء البرية",
    },
    description: {
      en: "Stream all 7 chapters (~3h 21m) with synced paragraph highlighting and an American narrator.",
      ar: "استمع إلى الفصول الـ 7 كاملة (حوالي 3 ساعات و21 دقيقة) مع تظليل متزامن للفقرات وبصوت أمريكي.",
    },
    sections: {
      features: {
        en: [
          "The Call of the Wild Audiobook: Listen to all 7 complete chapters with an American narrator, synchronized paragraph highlighting, and playback controls right inside the reader.",
          "US Narrator Badge: The Call of the Wild now shows its US narrator badge on the reading library card and inside the reader.",
        ],
        ar: [
          "الكتاب الصوتي لرواية نداء البرية: استمع إلى الفصول الـ 7 كاملة بصوت أمريكي وتظليل متزامن للفقرات وأدوات تحكم بالتشغيل مباشرة داخل القارئ.",
          "شارة اللهجة الأمريكية (US): تظهر الآن شارة الراوي الأمريكي على بطاقة الرواية في مكتبة القراءة وداخل القارئ.",
        ],
      },
    },
  },
  {
    version: "2.26.15",
    date: "2026-12-27",
    tags: [{ en: "Career Tracks", ar: "المسارات المهنية", type: "feature" }],
    title: {
      en: "Redesigned Career Tracks with unit-based browsing & instant saving",
      ar: "تطوير شامل للمسارات المهنية بنظام الوحدات والحفظ السريع",
    },
    description: {
      en: "Explore all 8 career tracks freely across 64 thematic units (1,600 words) with instant search, quick saving, audio, Arabic hints, and short unit quizzes.",
      ar: "تصفّح جميع المسارات المهنية الـ 8 بحرية عبر 64 وحدة موضوعية (1,600 كلمة) مع بحث فوري وحفظ سريع ونطق وتلميحات عربية واختبارات قصيرة لكل وحدة.",
    },
    sections: {
      features: {
        en: [
          "64 Thematic Career Units: Every track (Business, Tech, Medicine, Legal, Travel, Academic, Customer Service, and Idioms) is now organized into 8 focused 25-word units—all open to every learner with no daily locks.",
          "Quick Save & Word Details: Press the + button next to any word to save it right away, or tap a word to view its meaning, Arabic hint, pronunciation, and example sentence.",
          "Instant Search & Unit Quizzes: Search across all 1,600 career terms in English or Arabic, and pass any 5-question unit quiz to track your progress, earn points, and save the remaining words in one click.",
        ],
        ar: [
          "64 وحدة مهنية موضوعية: قُسّم كل مسار (الأعمال، التقنية، الطب، القانون، السفر، الأكاديمية، خدمة العملاء، والمحادثات) إلى 8 وحدات مركّزة من 25 كلمة—مفتوحة للجميع بلا قيود يومية.",
          "حفظ سريع وتفاصيل الكلمة: اضغط زر + بجانب أي كلمة لحفظها فوراً، أو اضغط على الكلمة لعرض المعنى والتلميح العربي والنطق والجملة التوضيحية.",
          "بحث فوري واختبارات للوحدات: ابحث في جميع المصطلحات المهنية الـ 1,600 بالإنجليزية أو العربية، واجتز اختبار الوحدة (5 أسئلة) لتتبع تقدمك وكسب النقاط وحفظ باقي الكلمات بضغطة واحدة.",
        ],
      },
      improvements: {
        en: [
          "Refreshed Royal Blue Design: Replaced the older 3D book shelves and daily unlock menus with clean modern track cards, progress bars, and a new Career Tracks icon across the app.",
        ],
        ar: [
          "تصميم أزرق ملكي عصري: استبدلنا الكتب ثلاثية الأبعاد وقوائم الفتح اليومية القديمة ببطاقات مسارات واضحة وأشرطة تقدم وأيقونة جديدة للمسارات المهنية عبر التطبيق.",
        ],
      },
    },
  },
  {
    version: "2.26.14",
    date: "2026-12-27",
    tags: [{ en: "Study", ar: "المذاكرة", type: "improvement" }],
    title: { en: "Smoother flashcard reviews", ar: "مراجعة أسهل للكروت" },
    description: {
      en: "Spend less time waiting for your cards and their pronunciation.",
      ar: "وقت انتظار أقل لتحميل الكروت وسماع نطق الكلمات.",
    },
    sections: {
      improvements: {
        en: ["Study totals load together. Reviews take fewer steps to save during busy periods."],
        ar: ["أعداد الكروت بتظهر مع بعض، وحفظ المراجعة بقى محتاج خطوات أقل وقت الزحمة."],
      },
      fixes: {
        en: ["Silent prompts no longer load audio in advance."],
        ar: ["وقفنا التحميل المسبق للصوت في أسئلة المراجعة الصامتة."],
      },
    },
  },
  {
    version: "2.26.13",
    date: "2026-12-27",
    tags: [{ en: "Design", ar: "التصميم", type: "improvement" }],
    title: {
      en: "Refreshed Royal Blue look across ChunkMaster",
      ar: "هوية بصرية جديدة باللون الأزرق الملكي في كل ChunkMaster",
    },
    description: {
      en: "Replaced the purple accents with a calmer, higher-contrast royal blue and sky palette across the app, podcast studio, icons, and share cards.",
      ar: "استبدلنا درجات الموف بلوحة أزرق ملكي وسماوي أهدأ وأوضح للتباين عبر التطبيق واستوديو البودكاست والأيقونات وبطاقات المشاركة.",
    },
    sections: {
      improvements: {
        en: [
          "Unified Brand Palette: Updated buttons, highlights, active navigation, course badges, and progress bars across light and dark modes from purple to royal blue and sky accents.",
          "Podcast Studio & Waveform: Refreshed the play button, progress scrubber, wave animation, narrator badges, and synced script highlights to match the new blue look.",
          "App Icons & Share Cards: Updated the ChunkMaster logo, home-screen app icons, browser favicon, certificates, and link-preview cards to the new royal blue gradient.",
        ],
        ar: [
          "توحيد ألوان الهوية: تحديث الأزرار والتظليلات والتنقل النشط وشارات الكورسات وأشرطة التقدم في الوضعين المضيء والداكن من الموف إلى الأزرق الملكي والسماوي.",
          "استوديو البودكاست والموجة الصوتية: تجديد زر التشغيل وشريط التقدم وحركة الموجة وشارات الراوي وتظليل النص المتزامن لتتناسق مع الهوية الزرقاء الجديدة.",
          "أيقونات التطبيق وبطاقات المشاركة: تحديث شعار ChunkMaster وأيقونات الشاشة الرئيسية وأيقونة المتصفح والشهادات وبطاقات معاينة الروابط بالتدرج الأزرق الملكي الجديد.",
        ],
      },
    },
  },
  {
    version: "2.26.12",
    date: "2026-12-27",
    tags: [{ en: "Podcasts", ar: "البودكاست", type: "feature" }],
    title: {
      en: "New Cold Files episode: The Mystery of D.B. Cooper",
      ar: "حلقة جديدة في ملفات غامضة: لغز دي بي كوبر",
    },
    description: {
      en: "Listen to Episode 2 of Cold Files (28:48) with British narration, synced word-by-word captions, and offline download.",
      ar: "استمع إلى الحلقة الثانية من ملفات غامضة (28:48) بسرد بريطاني وتزامن كلمة بكلمة مع إمكانية التحميل للاستماع دون إنترنت.",
    },
    sections: {
      features: {
        en: [
          "Published Cold Files Episode 2, The Mystery of D.B. Cooper (28:48, UK narrator Arthur) with unique cover art, word-by-word synced captions, click-to-lookup words, and offline saving.",
        ],
        ar: [
          "إضافة الحلقة الثانية من ملفات غامضة «لغز دي بي كوبر» (28:48، بصوت الراوي البريطاني Arthur) مع غلاف خاص ونص متزامن كلمة بكلمة وترجمة فورية عند الضغط وحفظ للاستماع دون إنترنت.",
        ],
      },
    },
  },
  {
    version: "2.26.11",
    date: "2026-12-27",
    tags: [{ en: "Reading Audio", ar: "صوتيات القراءة", type: "feature" }],
    title: {
      en: "Full audiobook added for Dr. Jekyll and Mr. Hyde",
      ar: "إضافة الكتاب الصوتي الكامل لرواية دكتور جيكل والسيد هايد",
    },
    description: {
      en: "Stream all 10 chapters (~2h 40m) with synced paragraph highlighting and a British narrator.",
      ar: "استمع إلى الفصول الـ 10 كاملة (حوالي ساعتين و40 دقيقة) مع تظليل متزامن للفقرات وبصوت بريطاني.",
    },
    sections: {
      features: {
        en: [
          "Added complete narration for Dr. Jekyll and Mr. Hyde (10 chapters, ~2h 40m; 21 of 34 reading works now narrated) with paragraph-synced playback and the UK narrator badge.",
        ],
        ar: [
          "إضافة قراءة صوتية كاملة لرواية دكتور جيكل والسيد هايد (10 فصول، حوالي ساعتين و40 دقيقة؛ أصبح 21 من أصل 34 عملاً قرائياً مسجلاً الآن) مع تشغيل متزامن للفقرات وشارة اللهجة البريطانية.",
        ],
      },
    },
  },
  {
    version: "2.26.10",
    date: "2026-12-27",
    tags: [{ en: "Reading Audio", ar: "صوتيات القراءة", type: "feature" }],
    title: {
      en: "Full audiobook added for New City, New Start",
      ar: "إضافة الكتاب الصوتي الكامل لرواية مدينة جديدة، بداية جديدة",
    },
    description: {
      en: "Listen to all 14 chapters with synced paragraph highlighting and an American narrator paced for A1 learners.",
      ar: "استمع إلى الفصول الـ 14 كاملة مع تظليل متزامن للفقرات وبصوت أمريكي مضبوط على سرعة مريحة لمستوى A1.",
    },
    sections: {
      features: {
        en: [
          "Added full narration across all 14 chapters of New City, New Start (~16 minutes, 20 of 34 reading works now narrated) with paragraph-by-paragraph audio playback and the US narrator badge.",
        ],
        ar: [
          "إضافة قراءة صوتية كاملة لجميع فصول رواية مدينة جديدة، بداية جديدة (14 فصلاً، ~16 دقيقة؛ أصبح 20 من أصل 34 عملاً قرائياً مسجلاً الآن) مع تشغيل متزامن للفقرات وشارة اللهجة الأمريكية.",
        ],
      },
    },
  },
  {
    version: "2.26.9",
    date: "2026-12-26",
    tags: [{ en: "Exam listening", ar: "الاستماع في الاختبارات", type: "feature" }],
    title: { en: "Real-life conversations in your level test", ar: "حوارات من الحياة اليومية في اختبار تحديد المستوى" },
    description: {
      en: "Follow a family outing, a change of flights or a radio interview. Each recording has three questions.",
      ar: "استمع إلى عائلة في الحديقة أو مسافر يغيّر رحلته أو مقابلة إذاعية، ثم أجب عن ثلاثة أسئلة لكل تسجيل.",
    },
    sections: {
      features: {
        en: ["Six new conversations feature adults and children with American and British accents. The current speaker lights up as you listen."],
        ar: ["ستة حوارات جديدة بأصوات كبار وأطفال ولهجات أمريكية وبريطانية، مع إبراز المتحدث أثناء الاستماع."],
      },
      improvements: {
        en: ["Exam voices and speed are set for you. Play each recording twice and pause without using another play. Spelling words and examples have separate limits."],
        ar: ["الصوت والسرعة محددان مسبقًا في الاختبارات. يمكنك تشغيل كل تسجيل مرتين والإيقاف المؤقت دون خسارة محاولة. للكلمة وجملة المثال محاولات منفصلة."],
      },
      fixes: {
        en: ["Weekly questions based on a recorded lesson now play the full conversation so you can hear the details you need."],
        ar: ["أسئلة الاختبار الأسبوعي المرتبطة بتسجيل درس تعرض الحوار كاملًا لتسمع التفاصيل المطلوبة للإجابة."],
      },
    },
  },
  {
    version: "2.26.8",
    date: "2026-12-26",
    tags: [
      { en: "Reading Library", ar: "مكتبة القراءة", type: "feature" },
      { en: "Full Novels", ar: "روايات كاملة", type: "feature" },
    ],
    title: {
      en: "15 Classic & Graded Novels Added (Text-First Reading Mode)",
      ar: "إضافة 15 رواية كلاسيكية ومتدرجة (وضع القراءة النصية)",
    },
    description: {
      en: "Expanded the Reading Library from 19 to 34 works with 15 full novels across A1 to B2. New novels open cleanly in text-first reading mode — hiding Listen buttons and narrator badges until their studio audiobooks are added later.",
      ar: "توسيع مكتبة القراءة من 19 إلى 34 عملاً بإضافة 15 رواية كاملة عبر مستويات A1 إلى B2. تفتح الروايات الجديدة في وضع القراءة النصية النظيف مع إخفاء أزرار الاستماع وشارات لهجة الراوي حتى يتم تسجيل صوتياتها لاحقاً.",
    },
    sections: {
      features: {
        en: [
          "Added 5 full graded novels for beginners and elementary learners (A1: New City, New Start & The Secret Garden; A2: The Adventures of Tom Sawyer, The Wonderful Wizard of Oz & Anne of Green Gables).",
          "Added 10 full classic novels across B1 and B2 (The Call of the Wild, White Fang, Dr. Jekyll and Mr. Hyde, The Time Machine, The Great Gatsby, Heart of Darkness, Frankenstein, The Picture of Dorian Gray, Great Expectations & Pride and Prejudice) with complete chapter comprehension quizzes.",
        ],
        ar: [
          "إضافة 5 روايات متدرجة كاملة للمبتدئين (A1: New City, New Start وThe Secret Garden؛ وA2: The Adventures of Tom Sawyer وThe Wonderful Wizard of Oz وAnne of Green Gables).",
          "إضافة 10 روايات كلاسيكية كاملة لمستويي B1 وB2 (The Call of the Wild وWhite Fang وDr. Jekyll and Mr. Hyde وThe Time Machine وThe Great Gatsby وHeart of Darkness وFrankenstein وThe Picture of Dorian Gray وGreat Expectations وPride and Prejudice) مع اختبارات فهم كاملة.",
        ],
      },
      improvements: {
        en: [
          "Automatically hides Listen buttons, paragraph speaker icons, and narrator badges on text-only books so the reader stays clean and distraction-free until audio arrives.",
          "Updated the Grand Reader achievement target and library guides to reflect all 34 reading works (19 with studio audio + 15 text-first novels).",
        ],
        ar: [
          "إخفاء أزرار الاستماع وأيقونات الفقرات وشارات لهجة الراوي تلقائياً على الكتب النصية فقط ليبقى القارئ نظيفاً وخالياً من أي تشتيت حتى إضافة الصوتيات.",
          "تحديث هدف إنجاز القارئ الأكبر وأدلة المكتبة لتعكس كل الأعمال الـ 34 (19 عملاً بصوت استوديو + 15 رواية نصية).",
        ],
      },
    },
  },
  {
    version: "2.26.7",
    date: "2026-12-26",
    tags: [
      { en: "Audiobooks", ar: "الكتب الصوتية", type: "feature" },
      { en: "Fast Streaming", ar: "بث سريع", type: "improvement" },
    ],
    title: {
      en: "100% Studio-Recorded Reading Library (Alice in Wonderland Added)",
      ar: "تسجيل كامل لمكتبة القراءة بصوت استوديو (إضافة رواية أليس)",
    },
    description: {
      en: "All 19 books, novels, short stories, and articles now feature fixed studio narration with zero voice switching. Alice's Adventures in Wonderland (12 full chapters, ~2h 51m) streams directly from our global audio network.",
      ar: "جميع الأعمال القرائية الـ 19 الآن مسجّلة بصوت استوديو ثابت بدون تبديل أصوات حي. تم تسجيل الفصول الـ 12 الكاملة لرواية أليس في بلاد العجائب (حوالي ساعتين و51 دقيقة) لتعمل مباشرة عبر شبكتنا الصوتية السريعة.",
    },
    sections: {
      features: {
        en: [
          "Recorded all 12 full chapters of Alice's Adventures in Wonderland (769 paragraphs, ~160 WPM calibrated narration) with paragraph-by-paragraph synced highlighting.",
          "Launched fast global audiobook streaming so full-length novels load and seek instantly with zero impact on app speed.",
        ],
        ar: [
          "تسجيل جميع الفصول الـ 12 الكاملة لرواية أليس في بلاد العجائب (769 فقرة بسرعة ~160 كلمة/دقيقة) مع مزامنة وتظليل تلقائي لكل فقرة.",
          "إطلاق بث سريع وعالمي للكتب الصوتية لضمان تشغيل وتقديم فوري للروايات الكاملة دون إبطاء التطبيق.",
        ],
      },
      improvements: {
        en: [
          "Removed legacy live voice and accent switcher buttons from the reader toolbar — every reading work now displays its fixed US or UK narrator accent badge.",
        ],
        ar: [
          "إزالة أزرار تبديل الصوت واللهجة الحية من شريط القارئ، ليظهر الآن كل عمل مع شارة لهجة الراوي الثابتة (US أو UK).",
        ],
      },
    },
  },
  {
    version: "2.26.6",
    date: "2026-12-26",
    tags: [
      { en: "Reading Library", ar: "مكتبة القراءة", type: "feature" },
      { en: "US / UK Audio", ar: "لهجة الراوي", type: "improvement" },
    ],
    title: {
      en: "US/UK Narrator Badges & Fiction-Focused Reading Library",
      ar: "شارات لهجة الراوي (US/UK) وتخصيص مكتبة القراءة للروايات والقصص",
    },
    description: {
      en: "Every book and story now shows clearly whether its narrator speaks American (US) or British (UK) English, and the Reading Library has been focused on novels, stories, and core learning articles ahead of full-length studio audiobooks.",
      ar: "يعرض كل كتاب وقصة الآن بوضوح ما إذا كان الراوي يتحدث بالإنجليزية الأمريكية (US) أو البريطانية (UK)، مع تركيز مكتبة القراءة على الروايات والقصص والمقالات التعليمية تمهيداً لإضافة الروايات الكاملة المسجلة.",
    },
    sections: {
      features: {
        en: [
          "Added crisp US and UK narrator accent badges on every Reading Library card, book info page, and inside the reader toolbar so you always know the narrator's accent before pressing Play.",
          "Prepared external audio CDN support for upcoming full-length studio-recorded novels so chapters stream quickly with zero slowdown.",
        ],
        ar: [
          "إضافة شارات واضحة للهجة الراوي (US / UK) على كارت كل كتاب في المكتبة وصفحة التفاصيل وشريط القارئ حتى تعرف اللهجة قبل تشغيل الصوت.",
          "تجهيز دعم بث الصوتيات عبر CDN خارجي لاستيعاب الروايات الطويلة المسجلة بجودة استوديو وسرعة عالية.",
        ],
      },
      improvements: {
        en: [
          "Streamlined the Reading Library from 26 to 19 works (16 novels & short stories plus the 3 learning-science articles), removing 6 non-fiction books and The Prisoner of Zenda while keeping every Career Track intact.",
          "Updated reader achievement goals and blog links to match the refreshed 19-item library.",
        ],
        ar: [
          "تنظيم مكتبة القراءة من 26 إلى 19 عملاً (16 رواية وقصة بالإضافة إلى المقالات التعليمية الـ 3) بحذف 6 كتب غير روائية ورواية The Prisoner of Zenda مع الإبقاء الكامل على كل المسارات المهنية.",
          "تحديث هدف إنجاز القراءة وروابط المدونة لتتوافق مع المكتبة الجديدة.",
        ],
      },
    },
  },
  {
    version: "2.26.5",
    date: "2026-12-25",
    tags: [
      { en: "Podcasts", ar: "البودكاست", type: "feature" },
      { en: "Interactive Script", ar: "السكريبت التفاعلي", type: "feature" },
    ],
    title: {
      en: "Word-by-Word Podcast Tracking, Tap-to-Define Cards & Cleaner Transcripts",
      ar: "تتبع كلمة بكلمة في البودكاست، وبطاقة الكلمة التفاعلية، وسكريبت أدق",
    },
    description: {
      en: "Follow every spoken word live as the narrator talks, tap any word or phrase in the podcast script to open its full learning card with auto-pause, and enjoy freshly audited word-accurate transcripts across all three episodes.",
      ar: "تابع كل كلمة مضاءة لحظة بلحظة مع صوت الراوي، واضغط على أي كلمة أو عبارة داخل السكريبت لفتح بطاقتها الكاملة مع إيقاف مؤقت تلقائي، واستمتع بنصوص مراجعة وأكثر دقة في جميع الحلقات.",
    },
    sections: {
      features: {
        en: [
          "Added smooth word-by-word karaoke highlighting inside the Podcast CC Script so every spoken word lights up in sync with the narrator, plus a saved Word highlight toggle if you prefer calm line-only reading.",
          "Tap any word to open the same rich learning card used in Reading (IPA, US/UK audio, English definition, word type, example, Arabic hint, and 1-tap FSRS save) — playback automatically pauses while you study and resumes when you close the card.",
          "Added a Select Phrase toggle to highlight and look up multi-word expressions, while tapping a line's timestamp button jumps directly to that moment.",
        ],
        ar: [
          "إضافة التتبع كلمة بكلمة داخل سكريبت البودكاست بحيث تضيء كل كلمة بالتزامن مع صوت الراوي، مع خيار محفوظ لإيقاف تظليل الكلمات والبقاء على تظليل السطر فقط لمن يفضّل القراءة الهادئة.",
          "الضغط على أي كلمة يفتح نفس بطاقة التعلم الغنية المستخدمة في القراءة (النطق الأمريكي والبريطاني، المعنى، النوع، المثال، التلميح العربي، والحفظ للبطاقات بضغطة واحدة) مع إيقاف تلقائي للصوت واستئنافه عند إغلاق البطاقة.",
          "إضافة وضع تحديد عبارة للبحث عن التعابير متعددة الكلمات، مع زر وقت منفصل للانتقال المباشر لأي سطر.",
        ],
      },
      improvements: {
        en: [
          "Added a native Light Mode design for the podcast player, animated sound wave, and synced script sheet — matching your active theme automatically while keeping the cinematic dark look in Dark Mode.",
          "Re-transcribed and audited all 3 published podcast episodes with word-level timestamps and proofreading checks, fixing proper nouns, missing punctuation, repeated words, and ASR typos across 767 lines (8,628 words).",
        ],
        ar: [
          "إضافة تصميم متناسق للوضع المضيء (Light Mode) في مشغل البودكاست والموجة الصوتية والسكريبت المتزامن يتكيّف تلقائياً مع مظهر التطبيق مع الحفاظ على الشكل الداكن في الوضع المظلم.",
          "إعادة تفريغ وتدقيق الحلقات الـ 3 المنشورة بتوقيت كل كلمة ومراجعة شاملة لإصلاح الأسماء الأعلام وعلامات الترقيم والكلمات المكررة وأخطاء التفريغ عبر 767 سطراً (8,628 كلمة).",
        ],
      },
    },
  },
  {
    version: "2.26.4",
    date: "2026-12-25",
    tags: [
      { en: "Profile & Leaderboard", ar: "الملف الشخصي ولوحة الصدارة", type: "improvement" },
      { en: "Mobile UI", ar: "واجهة الموبايل", type: "improvement" },
    ],
    title: {
      en: "Two-Word English Display Names & Cleaner Mobile Leaderboard",
      ar: "الأسماء الثنائية بالإنجليزية وعرض أوضح في لوحة الصدارة على الموبايل",
    },
    description: {
      en: "Leaderboard rows now display clean two-word English names that fit comfortably on mobile screens, backed by consistent formatting across your profile, sidebar, and certificates.",
      ar: "أصبحت لوحة الصدارة تعرض الأسماء الثنائية بالإنجليزية بوضوح أكبر على شاشات الموبايل، مع توحيد شكل الاسم في الملف الشخصي والشريط الجانبي والشهادات.",
    },
    sections: {
      improvements: {
        en: [
          "Updated the Competitive Leaderboard to show two-word display names with tighter mobile spacing and a dedicated (You) badge that stays visible even on narrow phones.",
          "Standardized display names to English letters (up to 2 words, 2–25 characters, with `_` or `-` allowed between letters) with a live character counter and instant leaderboard refresh after editing.",
          "Added automatic name cleanup for new sign-ins so accounts always start with a neat, readable display name without ever interrupting login.",
        ],
        ar: [
          "تطوير لوحة الصدارة لعرض الأسماء الثنائية بمسافات مريحة على الموبايل وفصل شارة (أنت) لتبقى ظاهرة دائماً حتى على الشاشات الصغيرة.",
          "تنظيم أسماء العرض بالإنجليزية (كلمتان كحد أقصى، من 2 إلى 25 حرفاً، مع السماح بـ `_` أو `-` داخل الكلمة) مع عدّاد حروف مباشر وتحديث فوري للوحة الصدارة بعد الحفظ.",
          "تنظيف تلقائي وآمن للأسماء عند تسجيل الدخول الجديد لتظهر جميع الحسابات بشكل منسق ومقروء دون أي تأثير على سلاسة الدخول.",
        ],
      },
    },
  },
  {
    version: "2.26.3",
    date: "2026-12-25",
    tags: [
      { en: "Performance", ar: "الأداء", type: "improvement" },
      { en: "Caching & Speed", ar: "السرعة والتخزين", type: "improvement" },
    ],
    title: {
      en: "Faster Page Loads, Smarter Offline Asset Caching & Lighter Covers",
      ar: "تحميل أسرع للصفحات، وتخزين مؤقت أذكى، وأغلفة كتب أخف بـ 94%",
    },
    description: {
      en: "Behind-the-scenes speed and reliability upgrades make ChunkMaster load instantly for repeat visitors, trim redundant background requests, and shrink six oversized book covers from 13.3 MB down to under 1 MB.",
      ar: "تحسينات سرعة وموثوقية تجعل ChunkMaster يفتح بشكل أسرع للزوار المتكررين، وتقلل الطلبات الخلفية غير الضرورية، وتضغط 6 أغلفة كتب كبيرة من 13.3 ميجابايت إلى أقل من 1 ميجابايت.",
    },
    sections: {
      improvements: {
        en: [
          "Static page delivery for What's New and Podcasts plus smarter browser caching for fonts, scripts, avatars, covers, and audio files makes repeat navigation noticeably faster while keeping audio seeking smooth.",
          "Deduplicated background settings checks, lazy-loaded the Leaderboard only when you open its tab, and compressed six large PNG book covers into crisp lightweight JPGs (saving 12.5 MB).",
        ],
        ar: [
          "تقديم صفحات ما الجديد والبودكاست كصفحات ثابتة مع تخزين مؤقت أذكى لملفات الموقع والصور والصوتيات يجعل التنقل والعودة للموقع أسرع مع الحفاظ على سلاسة تقديم وتأخير الصوت.",
          "توحيد قراءة الإعدادات لتقليل الطلبات المتكررة، وتحميل لوحة المتصدرين فقط عند فتح تبويبها، وضغط 6 أغلفة كتب PNG ضخمة إلى JPG خفيفة وواضحة (توفير 12.5 ميجابايت).",
        ],
      },
    },
  },
  {
    version: "2.26.2",
    date: "2026-12-25",
    tags: [
      { en: "Shadowing", ar: "الترديد الصوتي", type: "improvement" },
      { en: "Sync & Subtitles", ar: "المزامنة والترجمة", type: "fix" },
    ],
    title: {
      en: "Short Single-Sentence Shadowing Subtitles & Tighter End-to-End Sync",
      ar: "ترجمات شادوينج قصيرة بجملة واحدة ومزامنة أدق من أول كلمة لآخر ثانية",
    },
    description: {
      en: "Every single Shadowing scene now displays crisp, short single-sentence subtitles timed closely to the speaker—eliminating long multi-sentence blocks, lingering text during silence, and missing spoken lines.",
      ar: "أصبحت جميع مشاهد الشادوينج تعرض ترجمات قصيرة بجملة واحدة فقط متزامنة بدقة مع صوت المتحدث — دون كتل طويلة أو نص يظل على الشاشة في الصمت أو جمل منطوقة مفقودة.",
    },
    sections: {
      improvements: {
        en: [
          "All 60 Shadowing scenes were re-timed into **1,002 crisp single-sentence lines** (up to 8 words for A1–A2 and 9 words for B1–B2, max 3.5s per line) so only what the speaker is saying appears on screen.",
          "Upgraded our end-to-end audio verification across all 60 clips to check line starts, line endings, pauses, and missing spoken words.",
        ],
        ar: [
          "إعادة تقطيع وتوقيت جميع مشاهد الشادوينج الـ 60 إلى **1,002 جملة واحدة قصيرة** (حتى 8 كلمات للمستويين A1–A2 و9 كلمات للمستويين B1–B2، وبحد أقصى 3.5 ثانية للسطر) لتظهر فقط الجملة المنطوقة لحظتها.",
          "تطوير فحص المزامنة الشامل عبر جميع المشاهد الـ 60 للتحقق من بداية ونهاية كل سطر والفواصل الصامتة وأي كلمات منطوقة غير مكتوبة.",
        ],
      },
      fixes: {
        en: [
          "Added previously missing spoken lines across roughly a dozen movie and animation scenes so subtitles stay complete from start to finish.",
          "Cleanly trimmed the ending of *Find Your Exit Buddy!* so the clip stops smoothly right after Squirt finishes his line without cutting into the next sentence.",
        ],
        ar: [
          "إضافة الجمل المنطوقة التي كانت مفقودة في نحو 12 مشهداً من الأفلام والأنيميشن لتكتمل الترجمة من البداية للنهاية.",
          "ضبط نهاية مشهد *Find Your Exit Buddy!* بدقة ليتوقف بسلاسة بعد نهاية جملة سكوِرت مباشرة دون الدخول في الجملة التالية.",
        ],
      },
    },
  },
  {
    version: "2.26.1",
    date: "2026-12-25",
    tags: [
      { en: "Placement Test", ar: "تحديد المستوى", type: "feature" },
      { en: "Audio", ar: "الصوتيات", type: "improvement" },
    ],
    title: {
      en: "Studio Audio & Interactive Speaker Stage in the Placement Test",
      ar: "صوت استوديو ومنصة متحدث تفاعلية في اختبار تحديد المستوى",
    },
    description: {
      en: "The Placement Test Listening section now matches Guided Listening lessons with instant pre-recorded studio voices, character speaker avatars, and a glowing audio-reactive wave horizon.",
      ar: "أصبح قسم الاستماع في اختبار تحديد المستوى يطابق دروس الاستماع المتدرج بصوت استوديو جاهز وفوري، وأفاتار للمتحدث، وموجة صوتية تفاعلية.",
    },
    sections: {
      features: {
        en: [
          "Pre-recorded **studio-quality audio** for all 6 Placement Test listening clips across both test forms with character speaker portraits (`Claire`, `Hannah`, `David`, `Arthur`, `Omar`, `Nadia`).",
          "Interactive **Live Speaker Stage** with a glowing audio-reactive wave horizon and real-time playback timer.",
        ],
        ar: [
          "تسجيلات صوتية جاهزة **بجودة الاستوديو** لجميع مقاطع الاستماع الـ 6 في نموذجي اختبار تحديد المستوى مع صور متحدثين مخصصة (`Claire` و`Hannah` و`David` و`Arthur` و`Omar` و`Nadia`).",
          "منصة **Live Speaker Stage** التفاعلية بموجة صوتية متفاعلة ومؤقت تشغيل مباشر.",
        ],
      },
      improvements: {
        en: [
          "Pause and resume inside the same play attempt without losing one of your 2 allowed plays, with single-clip exclusivity and automatic backup speech if audio fails to load.",
        ],
        ar: [
          "إيقاف مؤقت واستكمال داخل نفس المحاولة دون فقدان أي من المحاولتين المسموحتين، مع تشغيل مقطع واحد فقط في نفس الوقت ومسار احتياطي تلقائي للنطق عند تعثّر تحميل الملف.",
        ],
      },
    },
  },
  {
    version: "2.26.0",
    date: "2026-12-25",
    tags: [
      { en: "Shadowing", ar: "الترديد الصوتي", type: "feature" },
      { en: "Sync & Audio", ar: "المزامنة والصوت", type: "fix" },
    ],
    title: {
      en: "60 Shadowing Scenes from Movies, TV & Animation + Crisp First-Word Sync",
      ar: "60 مشهد شادوينج من الأفلام والمسلسلات والأنيميشن مع مزامنة دقيقة لأول كلمة",
    },
    description: {
      en: "Shadowing jumped from 40 to 60 curated scenes across A1–B2 with famous movies, classic TV sitcoms, and beloved animations — plus tighter caption sync so clips open right on the first spoken word with smoother replay and transcript jumps.",
      ar: "قفزت مكتبة الشادوينج من 40 إلى 60 مشهداً مختاراً عبر المستويات A1–B2 من أفلام مشهورة ومسلسلات وأنيميشن — مع ضبط دقيق للمزامنة لتبدأ المقاطع من الكلمة الأولى مباشرة وانتقال أنعم عند الإعادة أو الضغط على أي سطر.",
    },
    sections: {
      features: {
        en: [
          "20 New Shadowing Scenes (40 → 60 Total): Added fresh scenes across A1 (14), A2 (16), B1 (17), and B2 (13), including Winnie the Pooh, Monsters University, Friends, The Office, Monsters, Inc., Paddington, How to Train Your Dragon, Sherlock, 12 Angry Men, Moneyball, Dead Poets Society, The Incredibles, The Shawshank Redemption, Catch Me If You Can, and The King's Speech.",
        ],
        ar: [
          "20 مشهد شادوينج جديداً (40 ← 60): إضافة مشاهد جديدة عبر المستويات A1 (14) وA2 (16) وB1 (17) وB2 (13)، تشمل Winnie the Pooh وMonsters University وFriends وThe Office وMonsters, Inc. وPaddington وHow to Train Your Dragon وSherlock و12 Angry Men وMoneyball وDead Poets Society وThe Incredibles وThe Shawshank Redemption وCatch Me If You Can وThe King's Speech.",
        ],
      },
      improvements: {
        en: [
          "Tighter Caption Timing & Cleaner Seeking: Every scene now includes extra lead-in breathing room before the first word, smoother end-of-clip stopping, and a tiny head start when tapping a transcript line so you hear every opening syllable.",
          "Updated Counts & Achievements: Progress badges, galleries, and the Shadowing mastery goal now reflect all 60 scenes.",
        ],
        ar: [
          "توقيت أدق للترجمة وانتقال أنعم بين الأسطر: كل مشهد الآن يبدأ بمساحة بسيطة قبل الكلمة الأولى مع توقف أنعم في النهاية وتقديم لحظي عند الضغط على أي سطر لتسمع البداية كاملة بوضوح.",
          "تحديث الأعداد والإنجازات: أصبحت العدادات وصفحات المكتبة وهدف إنجاز الشادوينج تعكس المشاهد الـ 60 كاملة.",
        ],
      },
      fixes: {
        en: [
          "Fixed First-Word Cutoffs Across Existing Clips: Re-timed 26 earlier scenes so clips no longer open on the second word or drift out of sync with the speaker.",
          "More Reliable Start & Replay: Eliminated a playback hiccup that could interrupt deep-start clips or restarting a scene mid-playback.",
        ],
        ar: [
          "إصلاح قطع الكلمة الأولى في المشاهد القديمة: إعادة ضبط توقيت 26 مشهداً قديماً حتى لا تبدأ من الكلمة الثانية أو تتأخر الترجمة عن صوت المتكلم.",
          "بدء وإعادة تشغيل أكثر ثباتاً: معالجة تقطّع كان قد يحدث أحياناً عند بدء بعض المشاهد أو إعادة تشغيلها أثناء العرض.",
        ],
      },
    },
  },
  {
    version: "2.25.1",
    date: "2026-12-25",
    tags: [
      { en: "Podcasts", ar: "بودكاست", type: "feature" },
      { en: "Design", ar: "تصميم", type: "improvement" },
    ],
    title: {
      en: "Podcast Shows: Mind Traps & Cold Files with Big Cover Artwork & Narrators",
      ar: "سلاسل البودكاست: خدع العقل وملفات غامضة بأغلفة كبيرة وأسماء الرواة",
    },
    description: {
      en: "Podcasts now organize episodes into distinct documentary shows with large cover boxes, YouTube-style episode pages, unique episode covers, and named narrators — featuring Mind Traps (Enzo, US: Why Your Memory Tricks You & The Mandela Effect) and Cold Files (Arthur, UK: The Zodiac Cipher).",
      ar: "أصبحت صفحة البودكاست تنظّم الحلقات في سلاسل وثائقية مستقلة بأغلفة كبيرة وصفحة خاصة لكل سلسلة بتصميم يشبه يوتيوب وأغلفة مستقلة لكل حلقة وأسماء الرواة — مع خدع العقل (Enzo، أمريكي: لماذا تخدعك ذاكرتك؟ وتأثير مانديلا) وملفات غامضة (Arthur، بريطاني: شيفرة زودياك).",
    },
    sections: {
      features: {
        en: [
          "Two Distinct Documentary Shows: Explore Mind Traps (psychology & memory stories) and Cold Files (unsolved mysteries), each with its own large 16:9 cover artwork opening into a clean YouTube-style episode grid with no intimidating level tags.",
          "Two New Episodes — The Zodiac Cipher & The Mandela Effect: Listen to Arthur's 27-minute British mystery documentary (6.5 MB) and Enzo's crisp 10-minute Mandela Effect episode (2.3 MB), each with unique artwork and a synced English script.",
          "Named Narrators & Distinct Episode Covers: Every episode now carries its own artwork alongside the narrator's name on cards, the player header, lock-screen controls, and Episode Details.",
        ],
        ar: [
          "سلسلتان وثائقيتان مستقلتان: تصفّح خدع العقل (قصص علم النفس والذاكرة) وملفات غامضة (تحقيقات وألغاز مشوّقة) بأغلفة 16:9 كبيرة تفتح صفحة خاصة لكل سلسلة بتصميم يوتيوب نظيف وبدون شارات مستوى مقلقة.",
          "حلقتان جديدتان — شيفرة زودياك وتأثير مانديلا: استمع لوثائقي Arthur البريطاني (27 دقيقة، 6.5 ميجا) وحلقة Enzo عن تأثير مانديلا (10 دقائق، 2.3 ميجا)، لكل منهما غلاف مستقل وسكريبت إنجليزي متزامن.",
          "أسماء الرواة وأغلفة مستقلة للحلقات: تحمل كل حلقة الآن صورتها الخاصة بجانب اسم الراوي في الكروت ورأس المشغّل وشاشة القفل وتفاصيل الحلقة.",
        ],
      },
      improvements: {
        en: [
          "Cleaner Navigation Between Shows & Episodes: Browse just the two big shows on the Podcasts home page, then jump straight into each show's episodes and return cleanly with the player back button.",
        ],
        ar: [
          "تنقّل أنظف بين السلاسل والحلقات: تصفّح السلسلتين فقط في الصفحة الرئيسية للبودكاست، ثم ادخل مباشرة لحلقات كل سلسلة وارجع إليها بسلاسة من زر الرجوع في المشغّل.",
        ],
      },
    },
  },
  {
    version: "2.25.0",
    date: "2026-12-25",
    tags: [
      { en: "Podcasts", ar: "بودكاست", type: "feature" },
      { en: "Offline", ar: "أوفلاين", type: "feature" },
    ],
    title: {
      en: "Podcasts: Long-Form Audio Stories with Offline Download & Synced Script",
      ar: "بودكاست القصص: حلقات صوتية طويلة مع تحميل أوفلاين وسكريبت متزامن",
    },
    description: {
      en: "Introducing Podcasts—starting with Why Your Memory Tricks You (28 min, American English). Listen through a calm dark wave player, download light audio files for offline commutes, spot US/UK accents instantly, and pull up a synced script anytime with the CC button.",
      ar: "إطلاق قسم بودكاست القصص بحلقة Why Your Memory Tricks You (28 دقيقة، لهجة أمريكية). استمع عبر مشغّل داكن هادئ بموجة مضيئة، وحمّل ملفات خفيفة للاستماع أوفلاين في المواصلات، وتعرّف على اللهجة (US/UK) فوراً، وافتح السكريبت المتزامن وقت ما تحتاج من زر CC.",
    },
    sections: {
      features: {
        en: [
          "New Podcasts Library (Episode 1: Why Your Memory Tricks You): Long-form true storytelling built for commutes, with light audio downloads (~6.6 MB for 28 minutes), auto-resume playback, and lock-screen controls.",
          "Offline Commute Modes: Download the audio file directly to your phone for zero-internet listening, or save it inside the app to replay without using mobile data.",
          "Clear US / UK Accent Badges & Filters: Every episode clearly highlights its spoken accent in the gallery and player header.",
          "On-Demand Synced Script (CC): Keep the screen distraction-free or tap CC to follow along line by line, jump to any moment, translate a single sentence, or save expressions to your flashcards.",
        ],
        ar: [
          "مكتبة بودكاست القصص (الحلقة 1: لماذا تخدعك ذاكرتك؟): قصص إنجليزية طويلة مصممة للمواصلات بحجم خفيف (~6.6 ميجا لـ 28 دقيقة)، واستكمال تلقائي من آخر ثانية، وتحكم من شاشة القفل.",
          "وضعان للاستماع أوفلاين: حمّل الملف مباشرة على موبايلك لتسمعه بدون إنترنت نهائياً، أو احفظه داخل التطبيق لإعادة سماعه بدون استهلاك الباقة.",
          "شارات وفلاتر واضحة للهجة (US / UK): تظهر لهجة كل حلقة بوضوح بجانب العنوان وفي المعرض والمشغّل.",
          "سكريبت متزامن عند الطلب (CC): استمع بشاشة هادئة تماماً أو اضغط CC لمتابعة النص، والانتقال لأي جملة، وترجمة أي سطر، وحفظ التعبيرات في بطاقاتك.",
        ],
      },
      improvements: {
        en: [
          "Cleaner Navigation Menu: The 4 Core Courses (Shadowing, Listening, Reading, Vocabulary) now sit together, while Career Tracks and Podcasts have their own Explore & Tracks section on desktop, mobile, and the Learn hub.",
        ],
        ar: [
          "تنظيم أوضح للقوائم: بقيت الكورسات الأساسية الأربعة معاً، وأصبح لكل من الكورسات المتخصصة وبودكاست القصص قسم مستقل (مسارات واستكشاف) في القائمة الجانبية والموبايل والصفحة الرئيسية.",
        ],
      },
    },
  },
  {
    version: "2.24.0",
    date: "2026-12-25",
    tags: [
      { en: "Pronunciation", ar: "النطق", type: "feature" },
      { en: "Listening", ar: "الاستماع", type: "improvement" },
    ],
    title: {
      en: "American (US) & British (UK) Accent Choice on Every Listen Button",
      ar: "اختيار اللهجة الأمريكية (US) والبريطانية (UK) من كل زر استماع",
    },
    description: {
      en: "Tap any Listen button anywhere in ChunkMaster to pick UK or US English on the spot—powered by authentic British and American voices, saved as your default for study auto-play, exams, live reading, and Settings, with zero-cost US/UK audio across the public dictionary.",
      ar: "اضغط على أي زر استماع في أي مكان داخل ChunkMaster لاختيار النطق البريطاني (UK) أو الأمريكي (US) فوراً—بأصوات بريطانية وأمريكية أصلية، مع حفظ اختيارك تلقائياً للتشغيل التلقائي في المذاكرة والاختبارات والقراءة والإعدادات، ودعم مجاني كامل في القاموس العام.",
    },
    sections: {
      features: {
        en: [
          "Instant UK / US Accent Menu on Every Listen Button: Works across Study flashcards, Dictation (auto-refocusing the typing box), My Cards, Word Details, Add/Edit Card, Core Vocabulary, Quick Search, Listening & Grammar notes, Reading lookups, and Public Dictionary.",
          "Accent Toggle in Exams, Live Reading & Settings: Pick US or UK inside Placement, Track, and Weekly exams, the live-audio reading novels, and Settings—synced live across the whole app.",
        ],
        ar: [
          "قائمة UK / US فورية عند كل زر استماع: تعمل في بطاقات المذاكرة والإملاء (مع إعادة التركيز على الكتابة)، وبطاقاتي، وتفاصيل الكلمة، وإضافة/تعديل البطاقات، والكلمات الأساسية، والبحث السريع، والاستماع والقواعد، وترجمة القراءة، والقاموس العام.",
          "مبدّل اللهجة في الاختبارات والقراءة والإعدادات: اختر US أو UK في اختبارات تحديد المستوى والمسار والأسبوعي، وروايات القراءة الحية، والإعدادات مع مزامنة لحظية في كامل الموقع.",
        ],
      },
      improvements: {
        en: [
          "Authentic British & American Voices: British English now uses native UK voices first, while both accents cache separately on your device for instant replay.",
          "Smarter Dictionary & Offline Voices: Public dictionary pages and offline playback strictly prioritize exact UK vs US browser voices.",
        ],
        ar: [
          "أصوات بريطانية وأمريكية أصلية: تستخدم اللهجة البريطانية أصواتاً بريطانية أصلية أولاً، وتُحفظ اللهجتان بشكل منفصل على جهازك لإعادة تشغيل فورية.",
          "دقة أعلى في القاموس العام وبدون اتصال: تلتزم صفحات القاموس العام وأصوات المتصفح بالتمييز الدقيق بين أصوات UK وUS.",
        ],
      },
    },
  },
  {
    version: "2.23.0",
    date: "2026-12-25",
    tags: [
      { en: "Flashcards", ar: "البطاقات", type: "feature" },
      { en: "Vocabulary", ar: "المفردات", type: "feature" },
    ],
    title: {
      en: "Color-Coded Word Type Badges (v., n., adj.) Everywhere Across ChunkMaster",
      ar: "شارات نوع الكلمة الملوّنة والمختصرة (v.، n.، adj.) في جميع أنحاء المنصة",
    },
    description: {
      en: "Every single Essential Word and learning card now displays a crisp, color-coded part-of-speech pill—like v., n., adj., adv., phr. v., and idiom—so you can instantly recognize how each word works while studying, browsing courses, or saving new cards.",
      ar: "تظهر الآن شارة ملوّنة ومختصرة لنوع كل كلمة—مثل v. وn. وadj. وadv. وphr. v. وidiom—عبر جميع الكلمات الأساسية والبطاقات لتعرف دور الكلمة النحوي فورياً أثناء المراجعة وتصفح الكورسات وحفظ الكلمات الجديدة.",
    },
    sections: {
      features: {
        en: [
          "Compact Color-Coded Word Type Badges: 12 clear, color-coded part-of-speech tags (n., v., adj., adv., phr. v., idiom, phr., prep., conj., pron., interj., det.) with full bilingual hover tooltips.",
          "100% Coverage on All 3,600 Core Essential Words: Every single word across Books 1–6 is now accurately tagged based on its exact definition and example sentence.",
        ],
        ar: [
          "شارات نوع كلمة ملوّنة ومختصرة: 12 تصنيفاً واضحاً ومميّزاً بالألوان (n.، v.، adj.، adv.، phr. v.، idiom، phr.، prep.، conj.، pron.، interj.، det.) مع الاسم الكامل بالعربية والإنجليزية عند التمرير.",
          "تغطية كاملة لجميع الكلمات الأساسية الـ3,600: تم تصنيف كل كلمة عبر الكتب 1–6 بدقة حسب تعريفها وجملتها التوضيحية.",
        ],
      },
      improvements: {
        en: [
          "Visible in Every Study & Course Screen: Word type badges now appear on flashcard fronts and backs, as a helpful grammar hint in Meaning → Word and Listen & Type reviews, inside the quick card editor, My Cards, Core Vocabulary, Listening, Shadowing, Reading lookups, Career Tracks, Quick Search, and Public Dictionary.",
          "Consistent Saving & Filtering: Saving words from Core Vocabulary, courses, or search now stores the exact word type automatically, and card filters and forms now support all 12 types.",
        ],
        ar: [
          "ظاهرة في كل شاشات الدراسة والكورسات: تظهر الشارات على وجه وظهر البطاقة، وكتلميح نحوي في وضعي من المعنى للكلمة والاستماع والكتابة، وداخل التعديل السريع، وبطاقاتي، والكلمات الأساسية، والاستماع، والشادوينج، والقراءة، والمسارات، والبحث السريع، والقاموس العام.",
          "حفظ وتصفية متسقة في كل مكان: حفظ الكلمات من الكلمات الأساسية أو الكورسات أو البحث يحفظ نوع الكلمة الصحيح تلقائياً، مع دعم جميع الأنواع الـ12 في الفلاتر ونماذج الإضافة والتعديل.",
        ],
      },
    },
  },
  {
    version: "2.22.16",
    date: "2026-12-25",
    tags: [
      { en: "My Cards", ar: "بطاقاتي", type: "improvement" },
      { en: "Mobile & Arabic", ar: "الهاتف والعربية", type: "fix" },
    ],
    title: {
      en: "Cleaner Add & Edit Flashcard Form with Arabic Hint & Smart Duplicate Check",
      ar: "تطوير صفحة إضافة وتعديل البطاقات مع تلميح عربي ومنع التكرار",
    },
    description: {
      en: "Creating and editing flashcards is now simpler, cleaner on mobile, and aligned with the rest of your library: removed obsolete fields, added an optional Arabic meaning behind the globe button (also filled automatically by AI), localized page titles, and fixed duplicate-card alerts.",
      ar: "أصبحت صفحة إضافة وتعديل البطاقات أبسط وأوضح على الهاتف ومتناسقة مع باقي المكتبة: إزالة الحقول القديمة، إضافة حقل المعنى العربي الاختياري خلف زر الكرة الأرضية (ويُعبّأ تلقائياً بالذكاء الاصطناعي)، ترجمة عناوين الصفحات، وإصلاح تنبيهات الكلمات المكررة.",
    },
    sections: {
      improvements: {
        en: [
          "Simpler Add & Edit Form: Removed the outdated pronunciation language picker and unused legacy fields, widened the Word Type menu, and kept English fields clearly left-to-right.",
          "Optional Arabic Meaning Behind Globe Button: Add or edit a separate Arabic hint tucked cleanly behind the globe icon—and when you use AI Auto-fill, it fills the Arabic meaning automatically too.",
          "Mobile & Arabic Polish: Fixed header button wrapping on narrow phones, localized the Add and Edit page titles, flipped directional arrows and icons for Arabic reading order, and opened populated optional details automatically while editing.",
        ],
        ar: [
          "نموذج إضافة وتعديل أبسط: إزالة اختيار لغة النطق القديم والحقول غير المستخدمة، وتوسيع قائمة نوع الكلمة، وضبط اتجاه الحقول الإنجليزية من اليسار لليمين.",
          "معنى عربي اختياري خلف زر الكرة الأرضية: يمكنك الآن إضافة أو تعديل تلميح عربي منفصل يظهر عند الحاجة فقط، كما يعبّئه زر التوليد بالذكاء الاصطناعي تلقائياً.",
          "تحسينات الهاتف والعربية: إصلاح تكدس الأزرار على الشاشات الضيقة، وترجمة عناوين صفحة الإضافة والتعديل، وضبط اتجاه الأسهم والأيقونات في الوضع العربي، وفتح التفاصيل الاختيارية تلقائياً عند التعديل.",
        ],
      },
      fixes: {
        en: [
          "Accurate Duplicate-Card Alerts: Saving a word that is already in your library now shows a clear notice instead of claiming a new card was added or increasing your due count.",
        ],
        ar: [
          "تنبيهات دقيقة للبطاقات المكررة: عند محاولة حفظ كلمة موجودة مسبقاً في مكتبتك تظهر رسالة واضحة بأنها محفوظة بالفعل بدلاً من عرض رسالة إضافة جديدة أو زيادة عداد المراجعات.",
        ],
      },
    },
  },
  {
    version: "2.22.15",
    date: "2026-12-25",
    tags: [
      { en: "Listening", ar: "الاستماع", type: "feature" },
      { en: "B1–B2", ar: "المستوى المتوسط وفوق المتوسط", type: "feature" },
    ],
    title: {
      en: "Complete Guided Listening Library: All 96 A1–B2 Lessons Now Live",
      ar: "اكتمال مكتبة الاستماع المتدرج: جميع الدروس الـ96 عبر A1–B2 متاحة الآن",
    },
    description: {
      en: "The full A1–B2 Guided Listening course is now 100% complete with 24 brand-new intermediate and upper-intermediate multi-speaker dialogues covering real workplace, academic, and everyday scenarios—each with natural voices, Grammar in Context breakdowns, key chunks, and comprehension quizzes.",
      ar: "اكتمل كورس الاستماع المتدرج عبر مستويات A1–B2 بنسبة 100% بإضافة 24 حواراً جديداً للمستويين المتوسط وفوق المتوسط في مواقف عملية وأكاديمية ويومية حقيقية—كل درس يضم أصواتاً طبيعية، وشرح القواعد في السياق، والتعابير الأساسية، واختبار فهم.",
    },
    sections: {
      features: {
        en: [
          "8 New Intermediate (B1) Listening Lessons (24/24 Complete): Practice ability across tenses, advanced conditionals, relative clauses, quantifiers, make/let/allow, geography and institution articles, purpose/cause connectors, and narrative tenses.",
          "16 New Upper-Intermediate (B2) Listening Lessons (24/24 Complete): Master future perfect continuous, future probability, inverted conditionals, unreal past, advanced passive/causative, clefts and fronting, full inversion, comparisons, habit nuances, subjunctive, complex relatives, ellipsis, verb patterns, discourse markers, extreme adjectives, and subject-verb agreement.",
        ],
        ar: [
          "8 دروس استماع جديدة للمستوى المتوسط B1 (اكتمال 24/24): تدرّب على القدرة عبر الأزمنة، والروابط الشرطية المتوسعة، وجمل الوصل، ومحددات الكمية، وأفعال السببية والإذن، وأدوات التعريف، وروابط الغرض والسبب، وأزمنة السرد.",
          "16 درس استماع جديداً للمستوى فوق المتوسط B2 (اكتمال 24/24): أتقن المستقبل التام المستمر، والاحتمالات المستقبلية، والشرط المقلوب، والماضي غير الحقيقي، والسببية والمجهول، والتوكيد البلاغي، والقلب النحوي الكامل، والمقارنات، والعادات، والصيغة الافتراضية، والوصل المعقد، والحذف والاستعاضة، وأنماط الأفعال، وأدوات الربط، والصفات القصوى، ومطابقة الفعل.",
        ],
      },
      improvements: {
        en: [
          "Full 96-Track Listening Milestone & Achievement Target: The Master Listener achievement now celebrates completing the entire 96-lesson A1–B2 Guided Listening journey.",
        ],
        ar: [
          "اكتمال إنجاز الاستماع الكامل (96 درساً): يحتفي وسام «سيّد الاستماع» الآن بإتمام كامل رحلة الاستماع المتدرج المكونة من 96 درساً عبر مستويات A1–B2.",
        ],
      },
    },
  },
  {
    version: "2.22.14",
    date: "2026-12-23",
    tags: [
      { en: "Shadowing", ar: "التقليد الصوتي", type: "fix" },
      { en: "Arabic Hints", ar: "التلميحات العربية", type: "improvement" },
    ],
    title: {
      en: "Cleaner Arabic Meanings & Tidy Shadowing Card Saving",
      ar: "معاني عربية أنقى وحفظ أنظف لبطاقات الشادوينج",
    },
    description: {
      en: "Saving a sentence from Shadowing now keeps English and Arabic meanings neatly separated, with the Arabic meaning tucked behind the familiar globe button. Arabic translations are also cleaned of stray English words so hints always read naturally in Arabic.",
      ar: "حفظ الجملة من الشادوينج يفصل الآن المعنى الإنجليزي عن المعنى العربي بشكل مرتب، مع إخفاء المعنى العربي خلف زر الكرة الأرضية المألوف. كما تُنقّى الترجمات العربية من أي كلمات إنجليزية دخيلة لتظهر التلميحات بعربية سليمة دائماً.",
    },
    sections: {
      improvements: {
        en: [
          "Separate English & Arabic Meaning Fields When Saving from Shadowing: Type the English meaning clearly, while the optional Arabic meaning stays hidden behind the globe button until you tap it.",
        ],
        ar: [
          "حقلان منفصلان للمعنى الإنجليزي والعربي عند الحفظ من الشادوينج: اكتب المعنى الإنجليزي بوضوح، بينما يبقى المعنى العربي الاختياري مخفياً خلف زر الكرة الأرضية حتى تضغط عليه.",
        ],
      },
      fixes: {
        en: [
          "Arabic-Only Hints: Arabic translations no longer include leftover English words or explanations in parentheses, and previously saved hints refresh cleanly the next time you view them.",
        ],
        ar: [
          "تلميحات عربية خالصة: لم تعد الترجمات العربية تحتوي على كلمات إنجليزية متبقية أو شروحات بين قوسين، وتُحدَّث التلميحات المحفوظة سابقاً تلقائياً عند عرضها من جديد.",
        ],
      },
    },
  },
  {
    version: "2.22.13",
    date: "2026-12-23",
    tags: [
      { en: "Privacy", ar: "الخصوصية", type: "improvement" },
      { en: "Performance", ar: "الأداء", type: "improvement" },
    ],
    title: {
      en: "Lighter & More Private Browsing",
      ar: "تصفح أخف وخصوصية أعلى",
    },
    description: {
      en: "Removed session-recording tracking across the site based on user feedback, making every page lighter, faster, and more respectful of your privacy.",
      ar: "بناءً على ملاحظات المستخدمين، أزلنا أداة تسجيل الجلسات من جميع صفحات الموقع ليصبح التصفح أخف وأسرع وبخصوصية أعلى.",
    },
    sections: {
      improvements: {
        en: [
          "No Session Recording: Removed background session-replay tracking from all pages so browsing stays private and distraction-free.",
          "Lighter Page Loads: Fewer background scripts run while you study, keeping the app snappier on mobile and desktop.",
        ],
        ar: [
          "إزالة تسجيل الجلسات: أُوقف تتبّع تسجيل الجلسات في الخلفية من جميع الصفحات لخصوصية أكبر وتجربة أهدأ.",
          "تحميل أخف للصفحات: عدد أقل من السكربتات التي تعمل أثناء المذاكرة لاستجابة أسرع على الموبايل والكمبيوتر.",
        ],
      },
    },
  },
  {
    version: "2.22.12",
    date: "2026-12-23",
    tags: [
      { en: "Shadowing", ar: "التقليد الصوتي", type: "improvement" },
      { en: "Sync Quality", ar: "دقة المزامنة", type: "feature" },
    ],
    title: {
      en: "Sentence-by-Sentence Shadowing Sync Across All 40 Scenes",
      ar: "مزامنة الشادوينج جملة بجملة بدقة عالية في جميع المشاهد الـ40",
    },
    description: {
      en: "Every Shadowing scene now displays crisp, single-speaker subtitles timed tightly to the real audio instead of long script blocks, paired with speaker labels, snappier playback sync, and a collapsible full transcript.",
      ar: "كل مشهد شادوينج يعرض الآن جملاً قصيرة لمتكلم واحد متزامنة بدقة مع الصوت الحقيقي بدلاً من الفقرات الطويلة، مع إظهار اسم المتكلم، ومزامنة أسرع، وخيار طيّ النص الكامل.",
    },
    sections: {
      features: {
        en: [
          "Automated Sync Verification: Every scene is now verified against real caption timings with strict line-length and single-speaker checks before shipping.",
        ],
        ar: [
          "تحقق تلقائي من المزامنة: يتم الآن فحص كل مشهد مقابل توقيتات الترجمة الحقيقية مع قواعد صارمة لطول الجملة وفصل المتكلمين قبل النشر.",
        ],
      },
      improvements: {
        en: [
          "Sentence-by-Sentence Lines (40/40 Scenes): Split crowded blocks and multi-speaker lines across all 40 clips (now 479 concise cues, max 14 words and under 5 seconds each) for effortless shadowing.",
          "Speaker Labels & Faster Cue Tracking: See who is speaking right above the active subtitle line, with tighter real-time updates during playback.",
          "Collapsible Full Transcript: The full scene transcript now starts collapsed with a one-tap Show/Hide button so your focus stays on the current spoken line.",
        ],
        ar: [
          "عرض جملة بجملة (40/40 مشهداً): تقسيم الفقرات الطويلة وفصل حوارات المتكلمين في جميع المشاهد (479 جملة قصيرة، بحد أقصى 14 كلمة وأقل من 5 ثوانٍ للجملة) لترديد أسهل وأوضح.",
          "اسم المتكلم وتتبع أسرع: يظهر اسم المتكلم مباشرة فوق الجملة الحالية مع تحديث لحظي أدق أثناء التشغيل.",
          "نص كامل قابل للطي: يبدأ النص الكامل للمشهد مطوياً بزر إظهار/إخفاء سريع ليبقى تركيزك على الجملة المنطوقة حالياً.",
        ],
      },
    },
  },
  {
    version: "2.22.11",
    date: "2026-12-23",
    tags: [
      { en: "Performance", ar: "الأداء", type: "improvement" },
      { en: "Stability", ar: "الاستقرار", type: "fix" },
    ],
    title: {
      en: "Faster Mobile Loading, Smarter Caching & Smoother Account Sync",
      ar: "تحميل أسرع على الموبايل، تخزين مؤقت أذكى ومزامنة أكثر استقراراً",
    },
    description: {
      en: "Behind-the-scenes performance tuning cuts unnecessary background network activity on mobile, caches audio lessons and covers on your device for instant replay, and stabilizes account syncing after sign-in.",
      ar: "تحسينات شاملة للأداء تقلّل الطلبات غير الضرورية في الخلفية على الموبايل، وتخزّن الصوتيات والأغلفة مؤقتاً على جهازك لإعادة تشغيل فورية، وتزيد استقرار مزامنة الحساب بعد تسجيل الدخول.",
    },
    sections: {
      improvements: {
        en: [
          "Lighter Mobile Browsing: Navigation links now load pages only when you tap them, keeping data usage lower and initial page loads noticeably snappier on mobile networks.",
          "Instant Replay Caching: App icons, audio lessons, and book covers stay cached longer on your device so returning learners replay lessons faster while using less mobile data.",
          "Faster Video Thumbnails: Shadowing scene thumbnails now load directly with less overhead for quicker gallery browsing.",
        ],
        ar: [
          "تصفح أخف على الموبايل: روابط التنقل تحمّل الصفحات عند الضغط عليها فقط، مما يقلل استهلاك الباقة ويسرّع فتح الصفحة الأولى على شبكات الهاتف.",
          "تخزين مؤقت لإعادة التشغيل الفوري: تبقى أيقونات التطبيق والدروس الصوتية وأغلفة الكتب محفوظة مؤقتاً لفترة أطول على جهازك لتسريع العودة وتوفير الإنترنت.",
          "تحميل أسرع لصور الشادوينج: تُعرض الصور المصغرة لمشاهد الشادوينج مباشرة بعبء أقل لتصفح أسرع للمعرض.",
        ],
      },
      fixes: {
        en: [
          "Cleaner Background Sync: Fixed duplicate background sync checks after signing in and stopped redundant session refreshes when switching back to the app.",
        ],
        ar: [
          "مزامنة أنظف في الخلفية: إصلاح تكرار فحوصات المزامنة بعد تسجيل الدخول وإيقاف تحديثات الجلسة الزائدة عند العودة للتطبيق.",
        ],
      },
    },
  },
  {
    version: "2.22.10",
    date: "2026-12-23",
    tags: [
      { en: "Guided Listening", ar: "الاستماع الموجه", type: "feature" },
      { en: "Grammar Review", ar: "مراجعة القواعد", type: "improvement" },
    ],
    title: {
      en: "Redesigned Grammar in Context: Rule Spotlight, Visual Formula Rows & Highlighted Examples",
      ar: "إعادة تصميم القواعد في السياق: إبراز القاعدة، صفوف الصيغ البصرية وأمثلة مظللة مع الصوت",
    },
    description: {
      en: "Every Guided Listening grammar pop-up now opens with the rule name and purpose framed at the top, followed by color-coded formula rows, scannable bullet points with form-change chips, an optional Arabic explanation button, and dialogue quotes with inline highlights and audio.",
      ar: "تبدأ كل نافذة قواعد في الاستماع الموجه الآن باسم القاعدة ووظيفتها في الأعلى، تليها صفوف صيغ ملونة، ونقاط شرح سريعة مع بطاقات تغيّر الشكل وزر شرح عربي اختياري، وأمثلة حوار مظللة مباشرة مع زر استماع.",
    },
    sections: {
      features: {
        en: [
          "Rule Spotlight Hero Card: Every lesson now frames the rule's full name and purpose prominently at the very top so you grasp what it does in two seconds.",
          "Visual Formula Builder: Long patterns split into clean Form, Question, Negative, and Note rows with block tokens, and long verb lists inside parentheses move into tidy example chips underneath.",
          "Scannable How It Works Section: Multi-sentence notes turn into crisp bullet points with highlighted endings and warning words, plus automatic before → after transformation chips.",
          "On-Demand Arabic Explanation: When browsing in English, tap the Arabic explanation button inside any rule to read a concise Arabic summary without cluttering the screen.",
          "Inline Highlighted Dialogue Examples with Audio: Key phrases are highlighted right inside each real dialogue sentence, paired with a quick Listen button.",
        ],
        ar: [
          "بطاقة إبراز القاعدة في الأعلى: تعرض اسم القاعدة الكامل ووظيفتها بوضوح فور فتح النافذة لتفهم دورها خلال ثانيتين.",
          "بنّاء الصيغ البصري: تُقسم الصيغ الطويلة إلى صفوف منظمة (الصيغة، سؤال، نفي، ملاحظة) على شكل مكعبات واضحة مع فصل القوائم الطويلة بين قوسين كأمثلة صغيرة بالأسفل.",
          "شرح مريح بنقاط سريعة: تتحول الفقرات الطويلة إلى نقاط مرتبة مع إبراز اللواحق والتحذيرات واستخراج بطاقات تغيّر الشكل (→) تلقائياً.",
          "زر شرح عربي عند الطلب: أثناء التصفح بالإنجليزية يمكنك إظهار ملخص الشرح العربي بضغطة واحدة وقت الحاجة دون ازدحام الشاشة.",
          "أمثلة حوار مظللة مع الصوت: تُظلَّل القاعدة مباشرة داخل جملة الحوار الحقيقية مع زر استماع سريع لكل مثال.",
        ],
      },
      improvements: {
        en: [
          "Short Rule Badge on Check Grammar Card: The unlocked grammar trigger card now displays the short rule name before you open the pop-up while keeping the formula and explanation tucked inside.",
        ],
        ar: [
          "شارة اسم القاعدة المختصر على بطاقة الفتح: تظهر القاعدة المستهدفة على بطاقة Check Grammar قبل فتح النافذة مع إبقاء الصيغة والشرح بالداخل.",
        ],
      },
    },
  },
  {
    version: "2.22.9",
    date: "2026-12-23",
    tags: [
      { en: "Guided Listening", ar: "الاستماع الموجه", type: "improvement" },
      { en: "Grammar Review", ar: "مراجعة القواعد", type: "improvement" },
    ],
    title: {
      en: "Color-Coded Grammar Patterns Make Rule Groups Easy to Tell Apart",
      ar: "صيغ قواعد ملونة تساعدك على تمييز كل مجموعة بسهولة",
    },
    description: {
      en: "Grammar patterns inside Guided Listening lessons now split into color-coded groups, so related words and verbs stand out together at a glance.",
      ar: "تُقسم صيغ القواعد داخل دروس الاستماع الموجه الآن إلى مجموعات ملونة، لتظهر الكلمات والأفعال المرتبطة معاً بوضوح من النظرة الأولى.",
    },
    sections: {
      improvements: {
        en: [
          "Clear Color Groups for Every Rule Pattern: Each part of a grammar pattern now sits in its own colored tag, so groups like \"I am\", \"He / She / It is\", and \"We / You / They are\" are instantly distinguishable.",
          "Same Group, Same Color: Alternative forms that share a rule keep one shared color, helping you connect pronouns with their matching verb before reading the explanation.",
        ],
        ar: [
          "مجموعات ملونة واضحة لكل صيغة قاعدة: أصبح كل جزء من صيغة القاعدة داخل بطاقة ملونة مستقلة، لتتمكن من تمييز مجموعات مثل «I am» و«He / She / It is» و«We / You / They are» فوراً.",
          "نفس المجموعة بنفس اللون: تحتفظ الصيغ البديلة التي تشترك في قاعدة واحدة بلون موحد، مما يساعدك على ربط الضمائر بفعلها المناسب قبل قراءة الشرح.",
        ],
      },
    },
  },
  {
    version: "2.22.8",
    date: "2026-12-22",
    tags: [
      { en: "Guided Listening", ar: "الاستماع الموجه", type: "feature" },
      { en: "Grammar Review", ar: "مراجعة القواعد", type: "improvement" },
    ],
    title: {
      en: "Check Grammar Opens a Clear Window That Starts With the Rule's Role",
      ar: "زر تحقق من القاعدة يفتح نافذة واضحة تبدأ بوظيفة القاعدة",
    },
    description: {
      en: "Guided Listening lessons now tuck grammar notes behind a friendly Check Grammar button. Each lesson opens with a plain summary of what the rule does, then explains its pattern, and finishes with real examples from the dialogue.",
      ar: "تُخفي دروس الاستماع الموجه ملاحظات القواعد الآن خلف زر «تحقق من القاعدة» الأنيق. يبدأ كل درس بملخص واضح لما تؤديه القاعدة، ثم يشرح صيغتها، ويختتم بأمثلة حقيقية من الحوار.",
    },
    sections: {
      features: {
        en: [
          "Role First, Then Explanation and Examples: Every grammar view now starts with the job the rule does in real conversation, followed by its simple pattern and explanation, then the lines from the dialogue that show it in action.",
          "Focused Check Grammar Card: The lesson page stays clean and distraction-free with a friendly Check Grammar card. Tap it to open the grammar notes only when you want them, in English or Arabic.",
        ],
        ar: [
          "وظيفة القاعدة أولاً ثم الشرح والأمثلة: تبدأ كل نافذة قواعد الآن بالمهمة التي تؤديها القاعدة في المحادثة الحقيقية، ثم صيغتها وشرحها المبسط، ثم الجمل من الحوار التي تطبقها عملياً.",
          "بطاقة تحقق من القاعدة موجّهة: تبقى صفحة الدرس مرتبة وخالية من التشتيت مع بطاقة «تحقق من القاعدة» الودودة. اضغطها لعرض ملاحظات القواعد عند رغبتك فقط، بالإنجليزية أو العربية.",
        ],
      },
      improvements: {
        en: [
          "Clearer Rule Roles on All 72 Lessons: Every listening lesson now includes a short bilingual note explaining what its grammar rule is used for, so you know why the pattern matters before memorizing it.",
          "Same Unlock Rule: Grammar notes, key phrases, and the full conversation still unlock right after your first quiz attempt, so your first listen stays focused on real understanding.",
        ],
        ar: [
          "توضيح وظيفة القاعدة في جميع الدروس الـ 72: يتضمن كل درس استماع الآن ملاحظة قصيرة ثنائية اللغة تشرح الغرض من قاعدة النحو، لتفهم أهميتها قبل حفظها.",
          "نفس قاعدة الفتح: تبقى ملاحظات القواعد والعبارات المهمة والمحادثة الكاملة تُفتح مباشرة بعد أول محاولة للاختبار، ليظل استماعك الأول مركّزاً على الفهم الحقيقي.",
        ],
      },
    },
  },
  {
    version: "2.22.7",
    date: "2026-12-22",
    tags: [
      { en: "Reading Audio", ar: "صوتيات القراءة", type: "feature" },
      { en: "Audio Polish", ar: "تحسين الصوت", type: "improvement" },
    ],
    title: {
      en: "Instant Studio Narration for 23 Graded Reading Books & Stories",
      ar: "سرد صوتي فوري بجودة استوديو لـ 23 كتاباً وقصة متدرجة",
    },
    description: {
      en: "23 books, short stories, and articles in the Reading Library now feature instant pre-recorded narration with synced paragraph highlighting, smoother pacing, and English-only pronunciation across the site.",
      ar: "أصبح 23 كتاباً وقصة قصيرة ومقالاً في مكتبة القراءة يدعم السرد الصوتي الفوري المسجل مسبقاً مع تظليل الفقرة النشطة تلقائياً وإيقاع متوازن وقصر النطق الصوتي على الإنجليزية فقط.",
    },
    sections: {
      features: {
        en: [
          "Instant Reading Audiobooks (23 Works): Tap Listen on 23 graded A1–B2 stories, books, and articles (115 chapters) to hear smooth studio narration immediately with zero waiting.",
          "Synced Paragraph Highlighting & Smart Pause: Follow along effortlessly as each paragraph highlights in time with the audio, jump directly to any paragraph, rewind 5 seconds, and pause automatically when tapping a word to hear its pronunciation.",
        ],
        ar: [
          "كتب وقصص صوتية فورية (23 عملاً): اضغط «استمع» في 23 كتاباً وقصة ومقالاً متدرجاً من A1 إلى B2 (115 فصلاً) للاستمتاع بسرد صوتي سلس وفوري دون انتظار.",
          "تظليل متزامن للفقرات وإيقاف ذكي: تابع القراءة بسهولة مع تظليل كل فقرة بالتزامن مع الصوت، وانتقل لأي فقرة مباشرة، وارجع 5 ثوانٍ للخلف، مع إيقاف مؤقت تلقائي عند الضغط على أي كلمة لسماع نطقها.",
        ],
      },
      improvements: {
        en: [
          "Natural Level-Matched Reading Pace: Narration speeds are tuned gently for each level so A1/A2 learners follow comfortably while B1/B2 readers hear crisp natural flow.",
          "English-Only Pronunciation Experience: Audio playback now focuses strictly on clear English pronunciation across flashcards, vocabulary, and reading; Arabic hints remain clean and visual for effortless reading.",
        ],
        ar: [
          "إيقاع سرد مناسب لكل مستوى: ضُبطت سرعة القراءة بعناية لتناسب كل مستوى، بوتيرة مريحة في A1/A2 وتدفق طبيعي واضح في B1/B2.",
          "نطق صوتي إنجليزي فقط: يركّز الصوت الآن بالكامل على النطق الإنجليزي الواضح في البطاقات والمفردات والقراءة، بينما تبقى التلميحات العربية مرئية للقراءة المباشرة فقط.",
        ],
      },
    },
  },
  {
    version: "2.22.6",
    date: "2026-12-21",
    tags: [
      { en: "My Cards", ar: "بطاقاتي", type: "improvement" },
      { en: "Interface Polish", ar: "تحسين الواجهة", type: "improvement" },
    ],
    title: {
      en: "My Cards Is Now a Clean Word List — Tap Any Word for Full Details",
      ar: "بطاقاتي أصبحت قائمة كلمات أنيقة — اضغط أي كلمة لتفاصيلها الكاملة",
    },
    description: {
      en: "Your My Cards page now shows many more words at a glance in one tidy list. Tap any word to open a clear card with its meaning, Arabic hint, example, audio, review status, and quick Listen in Context, Edit, and Delete actions.",
      ar: "تعرض صفحة بطاقاتي الآن كلمات أكثر بكثير في لمحة واحدة ضمن قائمة مرتبة. اضغط أي كلمة لتفتح بطاقة واضحة فيها المعنى والتلميح العربي والمثال والصوت وحالة المراجعة مع إجراءات سريعة للاستماع في السياق والتعديل والحذف.",
    },
    sections: {
      improvements: {
        en: [
          "See More Words at Once: My Cards switched from large spaced-out cards to a compact single-column word list showing up to 24 words per page, with each word's pronunciation, category, and review status right beside it.",
          "Tap a Word for the Full Small Card: Clicking any word opens the same clean detail view used in the Vocabulary course — word, pronunciation and audio, meaning with an optional Arabic hint, example with Listen, and Previous/Next to move between words.",
          "Quick Actions Right Inside the Card: Watch the word in real context, edit the card, or delete it directly from the detail view, while search, filters, and pagination keep working as before.",
        ],
        ar: [
          "شاهد كلمات أكثر في آنٍ واحد: انتقلت بطاقاتي من بطاقات كبيرة متباعدة إلى قائمة كلمات مدمجة من عمود واحد تعرض حتى 24 كلمة في الصفحة، مع نطق الكلمة وتصنيفها وحالة مراجعتها بجانبها مباشرة.",
          "اضغط أي كلمة لتظهر بطاقتها الصغيرة الكاملة: فتح الكلمة يعرض نفس بطاقة التفاصيل الأنيقة المستخدمة في كورس الكلمات — الكلمة والنطق والصوت، والمعنى مع تلميح عربي اختياري، والمثال مع زر الاستماع، وأزرار السابق/التالي للتنقل بين الكلمات.",
          "إجراءات سريعة داخل البطاقة: استمع إلى الكلمة في سياق حقيقي، أو عدّل البطاقة، أو احذفها مباشرة من نافذة التفاصيل، بينما يستمر البحث والتصفية والتنقل بين الصفحات كما هو.",
        ],
      },
    },
  },
  {
    version: "2.22.5",
    date: "2026-12-21",
    tags: [
      { en: "Guided Listening", ar: "الاستماع الموجه", type: "improvement" },
      { en: "Interface Polish", ar: "تحسين الواجهة", type: "improvement" },
    ],
    title: {
      en: "Clearer Guided Listening Cards: Rule Name & Situation Summary at a Glance",
      ar: "بطاقات استماع موجه أوضح: اسم القاعدة وملخص الموقف في لمحة",
    },
    description: {
      en: "Guided Listening gallery cards now show the grammar rule's short name and a concise one-sentence summary of the situation on every lesson, so you can pick what to listen to at a glance — before and after completing it.",
      ar: "تعرض بطاقات معرض الاستماع الموجه الآن الاسم المختصر لقاعدة النحو وملخصاً قصيراً من جملة واحدة لموقف الدرس في كل حصة، لتختار ما تريد سماعه بنظرة سريعة — قبل إكمال الدرس وبعده.",
    },
    sections: {
      improvements: {
        en: [
          "Short, Readable Rule Names on Cards: Each lesson card now displays just the grammar rule's short name instead of a long formula, so titles fit neatly in two lines while the full rule stays inside the lesson.",
          "One Concise Situation Summary per Card: The same repeated hint is gone — every card now has its own short description of the scene (who meets whom and about what), visible before and after completion so the card never jumps or changes meaning.",
        ],
        ar: [
          "أسماء قواعد قصيرة وسهلة القراءة على البطاقات: تعرض كل بطاقة درس الآن الاسم المختصر لقاعدة النحو فقط بدلاً من المعادلة الطويلة، لتظهر العناوين بأناقة في سطرين بينما تبقى القاعدة الكاملة داخل الدرس.",
          "ملخص موقف قصير لكل بطاقة: اختفت العبارة الإرشادية المكررة — وأصبح لكل بطاقة وصف قصير خاص بمشهدها (من يلتقي بمن وفي أي موضوع) يظهر قبل الإكمال وبعده، فلا تتغير البطاقة أو يتبدل معناها.",
        ],
      },
    },
  },
  {
    version: "2.22.4",
    date: "2026-12-20",
    tags: [
      { en: "Guided Listening", ar: "الاستماع الموجه", type: "feature" },
      { en: "Interface Polish", ar: "تحسين الواجهة", type: "improvement" },
    ],
    title: {
      en: "Character Avatars for Every Listening Speaker: Gender, Age & Profession at a Glance",
      ar: "صور شخصية مميزة لكل متحدث في الاستماع: النوع والعمر والمهنة في لمحة",
    },
    description: {
      en: "The Live Speaker Stage in Guided Listening now shows a unique illustrated portrait for every character — reflecting their gender, age, and role, with a small profession badge — so you can instantly tell who is speaking, even at a glance.",
      ar: "يعرض مسرح المتحدثين المباشر في الاستماع الموجه الآن صورة مرسومة مميزة لكل شخصية — تعكس نوعها وعمرها ودورها، مع شارة صغيرة لمهنتها — لتتعرف على من يتحدث فوراً وبلمحة واحدة.",
    },
    sections: {
      features: {
        en: [
          "Unique Character Portraits in Listening: Every speaker in the Live Speaker Stage now has a one-of-a-kind illustrated avatar — female or male characters across child, young, adult, and senior ages, with outfits and accessories that fit their role like a chef's hat and apron, a lab coat, a hard hat, a graduation cap, or a headset.",
          "Instant Profession Badges & Consistent Faces: A small colored badge on each portrait points to the speaker's role (chef, doctor, researcher, coordinator, guide, student, and more), and the same character keeps the same face and look across all listening lessons and in both English and Arabic.",
        ],
        ar: [
          "صور شخصية فريدة لكل متحدث في الاستماع: لكل متحدث في مسرح المتحدثين المباشر الآن صورة مرسومة خاصة به — شخصيات نسائية ورجالية بأعمار مختلفة (طفل، شاب، بالغ، مسنّ) مع ملابس وإكسسوارات تناسب دورها مثل قبعة الطاهي ومريوله، ومعطف المختبر، والخوذة، وقبعة التخرج، وسماعة الرأس.",
          "شارات مهنة فورية وملامح ثابتة للشخصية: شارة ملونة صغيرة على كل صورة تحدد دور المتحدث (طاهٍ، طبيب، باحث، منسق، مرشد، طالب وغيرهم)، وتحتفظ الشخصية الواحدة بنفس الملامح في جميع دروس الاستماع وباللغتين الإنجليزية والعربية.",
        ],
      },
    },
  },
  {
    version: "2.22.3",
    date: "2026-12-19",
    tags: [
      { en: "Course Experience", ar: "تجربة الكورسات", type: "improvement" },
      { en: "Interface Polish", ar: "تحسين الواجهة", type: "improvement" },
    ],
    title: {
      en: "Level-Separated Course Pages: Pick A1, A2, B1, or B2 Up Front",
      ar: "صفحات الكورسات مفصولة بالمستوى: اختر A1 أو A2 أو B1 أو B2 من البداية",
    },
    description: {
      en: "Every course page now opens with a clear, always-visible level picker so you only see the lessons, videos, books, and units for the level you choose — no more mixing all levels on one page.",
      ar: "كل صفحة كورس تفتح الآن باختيار مستوى واضح وظاهر دائماً، فلا ترى إلا دروس وفيديوهات وكتب ووحدات المستوى الذي تختاره — دون خلط كل المستويات في صفحة واحدة.",
    },
    sections: {
      improvements: {
        en: [
          "Visible A1–B2 Level Picker in Every Course: Vocabulary, Listening, Reading, and Shadowing now show four clear level cards at the top with the number of items in each level and a lock icon on levels you haven't unlocked yet.",
          "Only Your Chosen Level on Screen: Clicking a level immediately shows just its content — one vocabulary book (or two for B1/B2), that level's listening lessons, reading works, or shadowing scenes — and remembers the level in the link.",
          "Cleaner Filters, Less Clutter: Status, type, and genre filters stay in the filter panel, while a course page now opens on your active level instead of piling every level together.",
        ],
        ar: [
          "اختيار مستوى واضح من A1 إلى B2 في كل كورس: الكلمات والاستماع والقراءة والشادوينج تعرض الآن أربع بطاقات مستوى في الأعلى مع عدد العناصر في كل مستوى وأيقونة قفل للمستويات غير المفتوحة بعد.",
          "محتوى مستواك فقط على الشاشة: بمجرد الضغط على مستوى تظهر عناصره فقط — كتاب كلمات واحد (أو كتابان لـ B1/B2)، ودروس الاستماع وأعمال القراءة ومشاهد الشادوينج الخاصة به — مع حفظ المستوى في الرابط.",
          "فلاتر أهدأ وواجهة أوضح: فلاتر الحالة والنوع والتصنيف تبقى في لوحة الفلاتر، بينما تفتح صفحة الكورس على مستواك النشط بدلاً من تكديس جميع المستويات معاً.",
        ],
      },
    },
  },
  {
    version: "2.22.2",
    date: "2026-12-19",
    tags: [
      { en: "Course Icons", ar: "أيقونات الكورسات", type: "improvement" },
      { en: "Interface Polish", ar: "تحسين الواجهة", type: "improvement" },
    ],
    title: {
      en: "Colorful 3D Course Icons for Vocabulary, Listening, Reading & Shadowing",
      ar: "أيقونات ملونة جديدة للكورسات: الكلمات والاستماع والقراءة والشادوينج",
    },
    description: {
      en: "Replaced the plain line icons with vibrant illustrated 3D-style icons across the Level Hub course cards, navigation menus, completion history, and course page headers — realistic headphones for Listening, a movie clapperboard for Shadowing, an open storybook for Reading, and glossy letter cubes for Vocabulary.",
      ar: "استبدلنا الأيقونات الخطية البسيطة بأيقونات ملونة بتصميم ثلاثي الأبعاد في بطاقات الكورسات بمركز المستويات والقوائم وسجل الإنجازات وعناوين صفحات الكورسات — سماعات واقعية للاستماع، ولوحة تصوير سينمائية للشادوينج، وكتاب قصص مفتوح للقراءة، ومكعبات حروف لامعة للكلمات.",
    },
    sections: {
      improvements: {
        en: [
          "Vibrant 3D-Style Course Icons Everywhere: The four core courses now share colorful illustrated icons in the Level Hub cards, sidebar, mobile More menu, completion rows, and each course page header — each with its own signature accent color (indigo for Vocabulary, rose for Shadowing, emerald for Reading, and sky blue for Listening).",
          "Colorful Hover & Progress Accents: Course cards now glow and tint their border, title, and progress bar to match the course color, and the new emerald Reading header badge matches the rest of the course pages for a cohesive look in both Light and Dark mode.",
        ],
        ar: [
          "أيقونات ملونة بتصميم ثلاثي الأبعاد في كل مكان: الكورسات الأربعة تستخدم الآن أيقونات توضيحية جذابة في بطاقات مركز المستويات والقائمة الجانبية وقائمة المزيد على الموبايل وسجل الإنجازات وعناوين صفحات الكورسات — ولكل كورس لونه المميز (بنفسجي للكلمات، وردي للشادوينج، زمردي للقراءة، وأزرق سماوي للاستماع).",
          "ألوان تفاعلية متناسقة مع شريط التقدم: بطاقات الكورسات تتوهج الآن وتلوّن حدودها وعنوانها وشريط تقدمها بلون الكورس، مع شارة زمردية جديدة أعلى صفحة القراءة لتتناسق مع بقية صفحات الكورسات في الوضعين المضيء والداكن.",
        ],
      },
    },
  },
  {
    version: "2.22.1",
    date: "2026-12-19",
    tags: [
      { en: "Profile & Avatars", ar: "الصورة الشخصية", type: "feature" },
    ],
    title: {
      en: "8 New Profile Picture Icons to Personalize Your Account",
      ar: "8 أيقونات جديدة لصورة ملفك الشخصي لتخصيص حسابك",
    },
    description: {
      en: "Expanded the profile picture picker in Settings with 8 fresh built-in icons — Penguin, Frog, Octopus, Robot, Cat, Ghost, Crown, and Fire — alongside your existing favorites.",
      ar: "أضفنا 8 أيقونات جديدة لاختيار صورة ملفك الشخصي من الإعدادات — البطريق والضفدع والأخطبوط والروبوت والقطة والشبح والتاج والنار — بجانب أيقوناتك المفضلة الحالية.",
    },
    sections: {
      features: {
        en: [
          "8 New Avatar Icons in Settings: Choose from 16 ready-made profile icons now, including Penguin, Frog, Octopus, Robot, Cat, Ghost, Crown, and Fire — all neatly centered inside their circles — and switch between them with one tap.",
        ],
        ar: [
          "8 أيقونات جديدة للصور الرمزية في الإعدادات: اختر الآن من بين 16 صورة رمزية جاهزة، منها البطريق والضفدع والأخطبوط والروبوت والقطة والشبح والتاج والنار، وكلها في منتصف الدائرة تماماً، وبدّلها بضغطة واحدة.",
        ],
      },
    },
  },
  {
    version: "2.22.0",
    date: "2026-12-15",
    tags: [
      { en: "AI Upgrade", ar: "تحسينات الذكاء الاصطناعي", type: "feature" },
      { en: "Voice & Audio", ar: "النطق الصوتي", type: "improvement" },
    ],
    title: {
      en: "AI Reliability & Capacity Upgrade & Smoother Voice Playback",
      ar: "تحسينات في الذكاء الاصطناعي وزيادة السعة وتطوير النطق الصوتي",
    },
    description: {
      en: "Improved the speed, availability, and daily capacity of the AI assistant, exam grading, and English pronunciation so your study sessions stay smooth and responsive.",
      ar: "تحسين سرعة واستقرار وسعة المساعد الذكي وتصحيح الاختبارات والنطق الصوتي الإنجليزي لتجربة مذاكرة أكثر سلاسة واستمرارية طوال اليوم.",
    },
    sections: {
      features: {
        en: [
          "Higher AI Availability & Capacity: Expanded daily capacity for word explanations, translations, card autofill, and exam grading so smart study tools stay ready whenever you need them.",
          "Smoother English Voice Playback: Enhanced live English pronunciation for clearer, more consistent audio across lessons and flashcards.",
        ],
        ar: [
          "سعة أكبر واستقرار أعلى للذكاء الاصطناعي: توسيع القدرة التشغيلية للشرح والترجمة وتعبئة البطاقات وتصحيح الاختبارات لضمان استجابة مستمرة أثناء المذاكرة.",
          "نطق إنجليزي أكثر ثباتاً ووضوحاً: تحسين تشغيل النطق الصوتي للجمل والكلمات ليعمل بسلاسة أكبر في الدروس والبطاقات.",
        ],
      },
      improvements: {
        en: [
          "Faster Response Times: Improved handling during busy hours so pages and AI tools respond more quickly without delays.",
        ],
        ar: [
          "استجابة أسرع وقت الذروة: تحسين سرعة الاستجابة وتقليل أوقات الانتظار لتبقى صفحات المذاكرة سريعة ومستقرة.",
        ],
      },
      fixes: {
        en: [
          "General Stability & Notification Improvements: Resolved background compatibility issues to keep alerts and app updates running reliably.",
        ],
        ar: [
          "تحسينات عامة للاستقرار والإشعارات: إصلاح مشاكل طفيفة لضمان عمل التنبيهات وتحديثات المنصة بثبات.",
        ],
      },
    },
  },
  {
    version: "2.21.2",
    date: "2026-12-14",
    tags: [
      { en: "Push & Badge", ar: "إشعارات وشارة التطبيق", type: "feature" },
      { en: "App Alerts", ar: "تطبيق الويب", type: "improvement" },
    ],
    title: {
      en: "External Review Notifications & Red App Icon Badge",
      ar: "إشعارات المراجعة الخارجية والشارة الحمراء على أيقونة التطبيق",
    },
    description: {
      en: "Added external review notifications and a live red badge counter on the installed ChunkMaster app icon, synced automatically with your due flashcards.",
      ar: "إضافة إشعارات المراجعة الخارجية مع شارة حمراء لعدد البطاقات المستحقة على أيقونة التطبيق المثبّت، مع تصفير تلقائي عند إنهاء المراجعة.",
    },
    sections: {
      features: {
        en: [
          "Red App Icon Badge & Push Alerts: Installed ChunkMaster apps now display a live red badge count for due flashcards and deliver daily morning push reminders even when the app is closed.",
          "One-Tap Test Alert in Settings: Enable Daily Alerts on your device to subscribe and tap Send Test Alert to preview the external notification and app icon badge right away.",
        ],
        ar: [
          "شارة التطبيق الحمراء وإشعارات المراجعة: التطبيق المثبّت على الموبايل أو الكمبيوتر يعرض شارة بعدد البطاقات المستحقة مع تنبيهات يومية صباحية حتى والتطبيق مغلق، وتختفي الشارة تلقائياً عند إتمام المراجعة.",
          "إشعار تجريبي فوري من الإعدادات: فعّل التنبيهات اليومية على جهازك واضغط «إرسال إشعار تجريبي» لتجربة التنبيه والشارة مباشرة.",
        ],
      },
      improvements: {
        en: [
          "Platform-Aware Setup Guidance: Added device status indicators, browser permission warnings, and iPhone Home Screen install instructions inside Settings.",
        ],
        ar: [
          "توضيحات ذكية حسب الجهاز: إضافة مؤشر حالة التفعيل على الجهاز، وتنبيهات أذونات المتصفح، وإرشادات التثبيت على الشاشة الرئيسية لأجهزة آيفون.",
        ],
      },
    },
  },
  {
    version: "2.21.1",
    date: "2026-12-13",
    tags: [
      { en: "Mobile Layout", ar: "أبعاد الموبايل", type: "fix" },
      { en: "Clean UI", ar: "تبسيط الواجهة", type: "improvement" },
    ],
    title: {
      en: "Mobile Arabic Layout Fix & Guided Tour Removal",
      ar: "إصلاح أبعاد التليفون في الوضع العربي وإزالة الجولة التعليمية",
    },
    description: {
      en: "Fixed horizontal overflow and header clipping on mobile screens across portrait and landscape sizes, aligned Arabic dialog close buttons, and removed the legacy Guided Tour for a cleaner interface.",
      ar: "إصلاح تمدد الشريط العلوي وقص المحتوى على شاشات الهواتف بمختلف أحجامها ووضعياتها، وضبط زر إغلاق النوافذ في العربي، وإزالة الجولة التعليمية بالكامل لتبسيط الواجهة.",
    },
    sections: {
      improvements: {
        en: [
          "Cleaner Workspace: Removed the legacy Guided Tour button and interactive overlay across Home, Cards, and Study for a lighter, distraction-free experience.",
        ],
        ar: [
          "واجهة أبسط وأخف: إزالة زر «بدء الجولة التعليمية» والطبقة التفاعلية المرتبطة بها من الرئيسية والبطاقات وجلسة المذاكرة.",
        ],
      },
      fixes: {
        en: [
          "Mobile & Arabic Screen Fit: Fixed mobile header overflow across compact and large phone screens in both portrait and landscape orientations, aligned Arabic dialog close buttons, and kept chapter selectors neatly inside screen bounds.",
        ],
        ar: [
          "توافق كامل مع جميع شاشات الموبايل: إصلاح خروج الشريط العلوي وقص الصفحة في الوضع العربي والإنجليزي على مختلف مقاسات الهواتف في الوضعين الرأسي والأفقي، وضبط زر إغلاق النوافذ وشريط الفصول.",
        ],
      },
    },
  },
  {
    version: "2.21.0",
    date: "2026-12-13",
    tags: [
      { en: "Learn by Specialty", ar: "تعلّم بالتخصص", type: "feature" },
      { en: "Reading Quizzes", ar: "اختبارات القراءة", type: "feature" },
      { en: "Arabic Hint", ar: "تلميح عربي", type: "improvement" },
    ],
    title: {
      en: "Learn by Specialty, Reading Comprehension Quizzes, Smart Review Modes & Clean Arabic Hints",
      ar: "تعلّم بالتخصص، اختبارات الفهم في القراءة، تبسيط أوضاع المراجعة وإخفاء الترجمة العربية تلقائياً",
    },
    description: {
      en: "A focused upgrade across search, flashcards, and reading: pick a career specialty to practice words at work, test your reading comprehension with 80% mastery quizzes, switch smoothly across 4 review methods (including Mix Mode), and reveal Arabic hints only when needed.",
      ar: "تحديث شامل في البحث والمراجعة والقراءة: تعلّم أي كلمة داخل تخصصك المهني عبر 10 مجالات جاهزة، واختبر فهمك في نهاية الكتب أو الفصول بنجاح 80%، وراجع بأربعة أنماط سهلة منها النمط المتنوع مع إظهار المعنى العربي عند الحاجة فقط.",
    },
    sections: {
      features: {
        en: [
          "Learn by Specialty (10 Career Fields): Inside general vocabulary, reading, listening, shadowing, and personal cards, tap Learn by Specialty to see real workplace explanations and 3 to 5 practical sentences in Legal, Accounting, Tech, Medical, Customer Service, and 5 more fields.",
          "Reading Comprehension Quizzes (80% Passing): Graded beginner stories, articles, and A1/A2 books now include a 10-question end-of-book quiz, while B1 and B2 books feature focused 5-question quizzes after every chapter.",
          "Unified Arabic Hint Button: Arabic meanings stay neatly hidden behind a clean globe button across Study, Vocabulary, Reading, Listening, and Quick Search so you practice thinking in English first (with an optional Settings toggle for Arabic readers).",
          "Four Simple Review Methods + Mix Mode: Study setup now offers Flashcard, Writing & Dictation, Meaning-to-Word (silent recall), and Mix Mode alongside one-tap buttons for Difficult Cards and Free Practice.",
        ],
        ar: [
          "تعلّم بالتخصص (10 مجالات مهنية): داخل بطاقاتك العامة وكلمات الوحدات والقراءة والاستماع والشادوينج، اختر التخصص لتشاهد شرح الاستخدام العملي مع 3 إلى 5 جمل واقعية في القانون والمحاسبة والتقنية والطب وخدمة العملاء و5 مجالات أخرى.",
          "اختبارات الفهم في القراءة (نسبة نجاح 80%): تشمل كتب وقصص A1 وA2 والمقالات اختباراً من 10 أسئلة في نهاية العمل، بينما تضم كتب B1 وB2 اختبارات مركّزة من 5 أسئلة في نهاية كل فصل.",
          "أيقونة التلميح العربي الموحدة (🌐 عربي): تبقى الترجمة العربية مخفية خلف زر أنيق في صفحات الدراسة والكلمات والقراءة والاستماع والبحث السريع لتدريب عقلك بالإنجليزية أولاً، مع خيار في الإعدادات لإظهارها دائماً لمن يفضل ذلك.",
          "أربعة أنماط مراجعة سهلة + النمط المتنوع: أصبحت صفحة المراجعة تضم بطاقة الاستذكار، الإملاء، من المعنى للكلمة (بدون نطق تلقائي)، والنمط المتنوع، مع أزرار مستقلة لمراجعة الكلمات الصعبة أو التدريب الحر.",
        ],
      },
      improvements: {
        en: [
          "Cleaner Vocabulary Cards & Unified Word Counts: Removed bulky card illustrations for a calmer, faster review screen and unified displayed word counts to the actual 3,600 core Essential Words and 1,600 specialized terms (5,200 total).",
          "Streamlined Settings Screen & Manual Track Unlocks: Removed the unused global daily target box from Settings and disabled background auto-unlocking so Career Tracks unlock new batches only when you tap Unlock inside Career Tracks.",
        ],
        ar: [
          "بطاقات دراسة أنظف وتوحيد عدد الكلمات: إزالة صور البطاقات الثقيلة لتسريع المراجعة وتخفيف الواجهة، وتوحيد الأرقام الظاهرة في الموقع إلى العدد الفعلي (3,600 كلمة أساسية و1,600 مصطلح متخصص بإجمالي 5,200 كلمة).",
          "تنظيم صفحة الإعدادات والتحكم اليدوي بالدفعات: إزالة الإعداد العام غير المستخدم لهدف الدراسة اليومي وإيقاف الفتح التلقائي في الخلفية، لتفتح دفعات المسارات المهنية يدوياً وقتما تشاء من داخل صفحة المسارات المهنية.",
        ],
      },
      fixes: {
        en: [
          "Saved Status Detection in Search: Word search, vocabulary lists, and quick dictionary lookup now show 'Saved ✓' with the next scheduled review date accurately regardless of letter case, and never overwrite existing flashcards.",
          "Legacy Track Cleanup: Stopped hidden legacy CEFR auto-unlocks and cleaned up outdated placeholder cards from appearing unexpectedly in study sessions.",
          "Public Dictionary & Guide Link Fixes: Fixed broken dictionary links inside learning guides, improved abbreviation lookups (such as etc.), and focused the public dictionary exclusively on all 5,200 curated entries with updated guidance.",
        ],
        ar: [
          "كشف حالة الحفظ في البحث: تعرض نتائج البحث وقوائم الكلمات والقاموس السريع حالة الحفظ وموعد المراجعة القادمة بدقة مهما اختلفت حالة الأحرف الكبيرة أو الصغيرة، مع منع الكتابة فوق بطاقاتك المعدّلة.",
          "تنظيف المسارات القديمة ومنع الكلمات التالفة: إيقاف فتح مسارات المستويات القديمة تلقائياً وحذف البطاقات التالفة القديمة حتى لا تظهر فجأة أثناء المراجعة.",
          "تحسين القاموس العام وروابط المدونة: إصلاح الروابط المكسورة في مقالات المدونة وتحسين البحث عن الاختصارات مثل etc.، والتركيز في القاموس العام على الـ 5,200 مصطلح المعتمدين مع تحديث الصفحات الإرشادية لأحدث الميزات.",
        ],
      },
    },
  },
  {
    version: "2.20.3",
    date: "2026-12-09",
    tags: [
      { en: "Daily Changelog", ar: "تجميع التحديثات", type: "feature" },
      { en: "Cleaner Reading", ar: "قراءة أوضح", type: "improvement" },
    ],
    title: {
      en: "Unified Daily Release Notes, Expandable Sections & Quick Version Index",
      ar: "توحيد التحديثات اليومية، أقسام قابلة للفتح والطي وفهرس سريع للإصدارات",
    },
    description: {
      en: "Redesigned the What's New page so updates released on the same day appear together in one clean daily post with expandable feature, improvement, and fix counters plus a quick version index.",
      ar: "أعدنا تصميم صفحة «ما الجديد» لتجميع التحديثات الصادرة في نفس اليوم داخل منشور واحد مرتب، مع عدّادات واضحة وأقسام قابلة للفتح والطي وفهرس سريع للتنقل بين الإصدارات.",
    },
    sections: {
      features: {
        en: [
          "Same-Day Release Grouping: Multiple updates shipped on the same calendar day now merge automatically into one unified post so the timeline stays neat and easy to follow.",
          "Expandable Sections with Counts & Expand All: New Features, Improvements, and Fixes start neatly collapsed with exact item counts—tap any category to read details, or use Expand all to view everything at once.",
          "Quick Version Index: Jump directly to any daily release from the sticky version index on desktop or the quick version strip on mobile.",
        ],
        ar: [
          "توحيد التحديثات اليومية تلقائياً: عندما يصدر أكثر من تحديث في نفس اليوم يتم جمعها معاً في منشور يومي واحد ليبقى سجل التطورات منظماً وسهل المتابعة.",
          "أقسام قابلة للطي والفتح مع العدّادات: تظهر أقسام الميزات الجديدة والتحسينات والإصلاحات مطوية بوضوح مع عدد عناصر كل قسم، ويمكنك فتح أي قسم بالضغط عليه أو فتح الجميع بزر «توسيع الكل».",
          "فهرس تنقل سريع للإصدارات: انتقل فوراً إلى أي إصدار عبر قائمة الإصدارات الجانبية على الكمبيوتر أو شريط الإصدارات السريع على الهاتف.",
        ],
      },
      improvements: {
        en: [
          "Calm, Readable Release Cards: Dates now appear in natural readable text alongside bold highlight lead-ins and balanced spacing across both Light and Dark themes.",
        ],
        ar: [
          "بطاقات تحديث أوضح وأكثر راحة: عرض التواريخ بصيغة واضحة ومقروءة مع إبراز عناوين كل نقطة وتنسيق مريح للعين في المظهرين المضيء والداكن.",
        ],
      },
    },
  },
  {
    version: "2.20.2",
    date: "2026-12-08",
    tags: [
      { en: "Quick Language Switch", ar: "تبديل اللغة الفوري", type: "feature" },
      { en: "English Default", ar: "الإعداد الافتراضي", type: "improvement" },
    ],
    title: {
      en: "English-First Experience & Instant Header Language Switcher",
      ar: "فتح المنصة بالإنجليزية افتراضياً ومبدّل لغة فوري في الشريط العلوي",
    },
    description: {
      en: "New visitors now start in English by default, with a clear EN/AR switcher right in the top bar across desktop, mobile, and dictionary pages so anyone can switch to Arabic in one click.",
      ar: "تبدأ المنصة الآن بالإنجليزية افتراضياً للزوار والحسابات الجديدة، مع إضافة زر EN/AR واضح في الشريط العلوي على الكمبيوتر والجوال والقاموس للتبديل الفوري إلى العربية بضغطة واحدة دون الدخول للإعدادات.",
    },
    sections: {
      features: {
        en: [
          "Instant Header Language Switcher: Added an easy-to-spot EN / AR dropdown menu directly in the desktop top bar (next to a quick Light/Dark theme switch), the mobile top header, and the dictionary bar—so you can switch languages from anywhere without hunting inside Settings.",
        ],
        ar: [
          "مبدّل لغة فوري في الشريط العلوي: إضافة قائمة EN / AR واضحة ومميزة مباشرةً في أعلى الشاشة على الكمبيوتر (بجانب زر تبديل المظهر المضيء/الداكن السريع) وفي شريط الجوال وأعلى القاموس، لتبديل اللغة فوراً من أي صفحة دون البحث داخل الإعدادات.",
        ],
      },
      improvements: {
        en: [
          "English-First Default with Saved Preference Memory: First-time visitors and newly created accounts now start in English with Light Mode by default, while returning Arabic learners keep their Arabic interface seamlessly from the very first moment the page loads.",
        ],
        ar: [
          "البدء بالإنجليزية مع حفظ تفضيلك تلقائياً: يبدأ الزوار الجدد والحسابات الجديدة باللغة الإنجليزية والوضع المضيء تلقائياً، بينما يحتفظ المتعلمون الذين اختاروا العربية بتجربتهم العربية فوراً عند فتح الموقع.",
        ],
      },
    },
  },
  {
    version: "2.20.1",
    date: "2026-12-08",
    tags: [
      { en: "AI Upgrade", ar: "ترقية الذكاء الاصطناعي", type: "improvement" },
      { en: "Reliability", ar: "الاستقرار", type: "fix" },
    ],
    title: {
      en: "Smarter, Faster AI Assistant & Improved Exam Reliability",
      ar: "ذكاء اصطناعي أحدث وأسرع واستقرار أعلى للتقييم",
    },
    description: {
      en: "Upgraded AI explanations, translations, flashcard autofill, and exam grading with higher capacity and smoother reliability so study tools respond faster even during busy hours.",
      ar: "قمنا بترقية شروحات الذكاء الاصطناعي والترجمة وتعبئة البطاقات التلقائية وتصحيح الاختبارات بسعة أكبر لضمان سرعة واستمرارية أفضل وقت الذروة.",
    },
    sections: {
      improvements: {
        en: [
          "Smarter AI for Exams & Grading: Writing evaluations, weekly exams, and track assessments now deliver clearer feedback and more accurate formatting.",
          "Faster Everyday Study Tools: Word explanations, Arabic translations, and card autofill now respond faster with higher daily capacity.",
          "Improved Answer Consistency: Enhanced behind-the-scenes reliability for clear, well-structured answers across English and Arabic.",
        ],
        ar: [
          "تقييم أدق للاختبارات والكتابة: أصبح تصحيح الكتابة والاختبار الأسبوعي واختبارات المسارات أكثر دقة ووضوحاً في تقديم الملاحظات.",
          "أدوات دراسة يومية أسرع: أصبحت الشروحات والترجمة والتعبئة التلقائية للبطاقات أسرع استجابة وبسعة يومية أكبر أثناء المذاكرة.",
          "تحسين جودة وتنسيق الإجابات: تعزيز ثبات وتنسيق الردود التلقائية باللغتين العربية والإنجليزية.",
        ],
      },
      fixes: {
        en: [
          "Smoother AI Availability: Fixed an issue that could occasionally interrupt AI responses during high demand, ensuring consistent answers without failed requests.",
        ],
        ar: [
          "استقرار أكبر لطلبات الذكاء الاصطناعي: إصلاح مشكلة كانت تؤدي أحياناً لتعثر بعض الردود وقت الضغط، لضمان استمرارية أفضل وتنسيق سليم للإجابات.",
        ],
      },
    },
  },
  {
    version: "2.20.0",
    date: "2026-12-06",
    tags: [
      { en: "A1 Listening Complete", ar: "اكتمال استماع A1", type: "feature" },
      { en: "Grammar Roadmap", ar: "خريطة القواعد", type: "improvement" },
    ],
    title: {
      en: "Complete Beginner (A1) Guided Listening Course — All 24 Grammar Dialogues Ready",
      ar: "اكتمال كورس الاستماع لمستوى المبتدئ (A1) — جميع الحوارات الـ 24 جاهزة الآن",
    },
    description: {
      en: "Added 14 new multi-speaker audio dialogues to complete the entire CEFR A1 Guided Listening track (24 of 24 lessons, bringing the platform to 48 total listening lessons), covering pronouns, plurals, questions, polite offers, prepositions, quantifiers, adverbs, connectors, dates, suggestions, and zero articles.",
      ar: "أضفنا 14 حواراً صوتياً جديداً لاستكمال منهج الاستماع لمستوى المبتدئ A1 بالكامل (24 من أصل 24 درساً، ليصل إجمالي دروس الاستماع إلى 48 درساً)، وتغطي الضمائر، والجمع، وأدوات الاستفهام، والعروض المهذبة، وحروف الجر، والكميات، والظروف، والروابط، والتواريخ، والاقتراحات، وحالات حذف الأداة.",
    },
    sections: {
      features: {
        en: [
          "14 New A1 Audio Lessons (Lessons 11–24): Completed every essential beginner grammar topic in order—object pronouns and possessive 's, demonstratives and irregular plurals, have / have got, Wh- and How- questions, Present Simple negatives and like/love/hate + -ing, routine vs. right now, would like vs. like, prepositions of place and movement, quantifiers and containers, adjectives and manner adverbs, conjunctions, introductory It and ordinal dates, everyday suggestions, and zero article vs. a/an/the.",
        ],
        ar: [
          "14 درس استماع جديد لمستوى A1 (الدروس 11–24): استكمال جميع قواعد المبتدئ بالترتيب المنهجي عبر حوارات طبيعية بين متحدثَين — ضمائر المفعول و s الملكية، أسماء الإشارة والجمع الشاذ، have و have got، أدوات الاستفهام، نفي المضارع وأفعال الميول، المقارنة بين العادة واللحظة، الطلب المهذب would like، حروف المكان والحركة، محددات الكمية والعبوات، الصفات وظروف الكيفية، أدوات الربط، الضمير التمهيدي It والأعداد الترتيبية، الاقتراحات اليومية، وحالات غياب الأداة.",
        ],
      },
      improvements: {
        en: [
          "Full Grammar-in-Context & Bilingual Explanations: Every new lesson includes Arabic and plain A1-English grammar guides, 3 highlighted examples straight from the dialogue, 6 practical chunks ready to save for review, and a 5-question comprehension and grammar quiz.",
        ],
        ar: [
          "شرح كامل للقواعد في السياق باللغتين: يضم كل درس جديد شرحاً مبسطاً بالعربية وبالإنجليزية المبسطة لمستوى A1، مع 3 أمثلة مظللة من الحوار، و6 تعابير يومية جاهزة للحفظ في بطاقات المراجعة، واختبار فهم وقواعد من 5 أسئلة.",
        ],
      },
      fixes: {
        en: [
          "A1 Shadowing Subtitle Sync & Translations: Re-timed all 8 beginner (A1) shadowing scenes to match spoken audio closely, split merged dialogue lines by speaker, restored missing lines, and polished Arabic translations and speaker labels.",
        ],
        ar: [
          "ضبط مزامنة وترجمة مشاهد الشادوينج للمستوى A1: إعادة ضبط توقيت جميع مشاهد المبتدئين الثمانية لتتطابق بدقة مع الصوت، وفصل جمل كل متحدث على حدة، واستكمال السطور الناقصة، وتدقيق أسماء المتحدثين والترجمة العربية.",
        ],
      },
    },
  },
  {
    version: "2.19.0",
    date: "2026-12-06",
    tags: [
      { en: "Arabic Dictionary & Blog", ar: "القاموس والمدونة", type: "feature" },
      { en: "Comparisons & Trust", ar: "المقارنات والثقة", type: "improvement" },
      { en: "Arabic Lookup Fix", ar: "إصلاح الترجمة العربية", type: "fix" },
    ],
    title: {
      en: "Complete Arabic Dictionary Meanings, 90 Rich Word Comparisons, 20 Learning Guides & Trust Pages",
      ar: "تغطية عربية كاملة للقاموس، 90 صفحة مقارنة مطوّرة، 20 دليلاً تعليمياً وصفحات الثقة",
    },
    description: {
      en: "Completed Arabic translations across all 5,200 core and specialized dictionary terms, expanded the blog to 20 structured guides with comparison tables and FAQs, upgraded 90 word comparison pages with pronunciation audio and mistake examples, and launched dedicated About, Contact, Privacy, and Terms pages.",
      ar: "أكملنا المعاني العربية لجميع المصطلحات الأساسية والمتخصصة البالغ عددها 5,200 مصطلح، ووسّعنا المدونة إلى 20 دليلاً تعليمياً بجداول واضحة وأسئلة شائعة، وطوّرنا 90 صفحة مقارنة بين الكلمات بالنطق الفوري وأمثلة الأخطاء الشائعة، مع إطلاق صفحات من نحن وتواصل معنا والخصوصية والشروط.",
    },
    sections: {
      features: {
        en: [
          "Official About, Contact, Privacy & Terms Pages: Added four clear bilingual pages so every learner and visitor can read about our teaching method, reach support directly through an inline form, and review clear privacy and usage terms.",
          "20 In-Depth Learning Guides: Added 4 new bilingual guides—covering English chunking, spaced repetition vs. cramming, the A1 to B2 grammar roadmap, and AI practice vs. traditional courses—and refreshed all 16 existing guides with quick-answer summaries, comparison tables, and FAQs.",
        ],
        ar: [
          "صفحات من نحن وتواصل معنا والخصوصية والشروط: أطلقنا 4 صفحات ثنائية اللغة واضحة ليتعرف المتعلم على منهجيتنا، ويتواصل معنا مباشرة عبر نموذج مراسلة فوري، ويطّلع على سياسة الخصوصية وشروط الاستخدام.",
          "20 دليلاً تعليمياً شاملاً: أضفنا 4 أدلة جديدة حول تعلم التعابير الجاهزة، والمقارنة بين التكرار المتباعد والحفظ التقليدي، وخريطة القواعد من A1 إلى B2، والتدريب الذكي مقابل الكورسات التقليدية، مع تحديث المقالات الـ 16 السابقة بملخصات سريعة وجداول وأسئلة شائعة.",
        ],
      },
      improvements: {
        en: [
          "Full Arabic Meanings Across 5,200 Dictionary Words: Populated verified Arabic translations for all 3,600 essential words and all 1,600 specialized career terms across Technology, Business, Medicine, Law, Academic English, Tourism, Customer Service, and Conversation.",
          "Upgraded 90 Word Comparisons: Compare confusing word pairs side by side with a quick summary table, instant pronunciation bars for both words, and Correct vs. Common Mistake examples across top everyday pairs.",
          "Helpful Course Previews Before Unlocking: Visitors and learners browsing higher-level lessons now see a clear sample preview of the unit's vocabulary, grammar, or topic before unlocking it.",
        ],
        ar: [
          "ترجمات عربية شاملة لـ 5,200 مصطلح في القاموس: استكمال المعاني العربية لجميع الكلمات الأساسية الـ 3,600 والمصطلحات التخصصية الـ 1,600 عبر مجالات التقنية والأعمال والطب والقانون والدراسة الأكاديمية والسياحة وخدمة العملاء والمحادثة.",
          "تطوير 90 صفحة مقارنة بين الكلمات: قارن الكلمات المتشابهة بسهولة عبر جدول تلخيصي سريع، ومشغّل نطق مستقل لكل كلمة، وأمثلة واضحة للاستخدام الصحيح مقابل الخطأ الشائع في أهم الأزواج.",
          "معاينة واضحة لمحتوى الدروس: أصبحت صفحات الوحدات والدروس المتقدمة تعرض معاينة مفيدة للمفردات والقاعدة وموضوع الدرس قبل فتح المستوى.",
        ],
      },
      fixes: {
        en: [
          "Arabic Meanings on Essential Dictionary Pages: Fixed missing Arabic definitions on essential English word pages and synced the displayed Shadowing clip count cleanly to 40 curated scenes.",
        ],
        ar: [
          "إظهار المعاني العربية في القاموس: إصلاح عدم ظهور الترجمة العربية في صفحات الكلمات الأساسية، وتوحيد عدد مشاهد الترديد الصوتي المعروضة إلى 40 مشهداً مختاراً.",
        ],
      },
    },
  },
  {
    version: "2.18.1",
    date: "2026-12-05",
    tags: [
      { en: "Speed & Stability", ar: "السرعة والاستقرار", type: "improvement" },
      { en: "Dictionary Fixes", ar: "إصلاحات القاموس", type: "fix" },
    ],
    title: {
      en: "Faster Dictionary Lookup & Smoother Directory Browsing",
      ar: "بحث أسرع في القاموس وتصفح أخف لقوائم الكلمات",
    },
    description: {
      en: "Improved dictionary word loading speed and link responsiveness across word lists, while fixing apostrophe handling when opening words from reading passages or search.",
      ar: "تحسين سرعة فتح صفحات الكلمات وتصفح قوائم القاموس بسلاسة أكبر، مع إصلاح فتح الكلمات التي تحتوي على فاصلة عليا عند الانتقال من البحث أو القراءة.",
    },
    sections: {
      improvements: {
        en: [
          "Faster Word Pages & Lighter Browsing: Dictionary pages load definitions and related words more quickly, and browsing long word lists uses noticeably less data on mobile and desktop.",
        ],
        ar: [
          "صفحات كلمات أسرع وتصفح أخف: أصبحت صفحات القاموس تعرض التعريفات والكلمات المرتبطة بسرعة أكبر، وأصبح تصفح قوائم الكلمات الطويلة يستهلك بيانات أقل على الهاتف والكمبيوتر.",
        ],
      },
      fixes: {
        en: [
          "Curly Apostrophe Word Lookup: Fixed page errors when opening words containing curly apostrophes (such as o’clock) from stories or vocabulary search by routing them cleanly to the dictionary.",
        ],
        ar: [
          "إصلاح الكلمات ذات الفاصلة العليا: معالجة الأخطاء التي كانت تظهر عند فتح كلمات تحتوي على فاصلة عليا معقوفة مثل (o’clock) من القصص أو البحث وتوجيهها بشكل سليم داخل القاموس.",
        ],
      },
    },
  },
  {
    version: "2.18.0",
    date: "2026-12-05",
    tags: [
      { en: "Audio & Listening", ar: "الاستماع والقراءة", type: "feature" },
      { en: "App Polish", ar: "تحسينات التجربة", type: "improvement" },
      { en: "Fixes", ar: "إصلاحات", type: "fix" },
    ],
    title: {
      en: "Upgraded Book Audio Controls, Quiz-First Listening Unlock & Smoother Mobile Experience",
      ar: "تطوير مشغل الصوت في الكتب، فتح شرح الاستماع بعد المحاولة، وتجربة أنعم على الموبايل",
    },
    description: {
      en: "A major comfort update across Reading, Listening, Profile Avatars, Activity Charts, and installed app styling: pause and resume book chapters from any paragraph, see Listening grammar topics right away with study notes unlocking after your first quiz try, and enjoy cleaner dark mode bars and mobile cards.",
      ar: "تحديث شامل للراحة وسلاسة الاستخدام في القراءة والاستماع والملف الشخصي وخريطة النشاط: تحكّم كامل في صوت الكتاب مع الإيقاف المؤقت والتشغيل من أي فقرة، وعناوين واضحة لدروس الاستماع مع فتح الشرح والنص فور تسليم الاختبار للمراجعة، بالإضافة إلى تناسق أجمل في الوضع الداكن والموبايل.",
    },
    sections: {
      features: {
        en: [
          "Upgraded Book Audio Player: Pause and resume chapter reading from the exact spot, rewind 5 seconds, jump to previous or next sections, stop to reset, or tap the speaker icon beside any paragraph to start reading right from there.",
          "Listening Lessons by Grammar Topic & Quiz-First Unlock: Every Listening lesson now displays its grammar topic from the start while keeping the story blind until you finish your first listen and submit the quiz—then grammar notes, full transcript, and key phrases unlock right away so you can review mistakes and retake for 100%.",
        ],
        ar: [
          "مشغل صوت مطوّر في الكتب: أوقف القراءة الصوتية مؤقتاً وأكمل من نفس اللحظة، أو ارجع 5 ثوانٍ، أو تنقّل بين المقاطع، أو اضغط على أيقونة الصوت بجانب أي فقرة للبدء منها مباشرة.",
          "عناوين القواعد وفتح المراجعة بعد الاختبار في الاستماع: يظهر اسم القاعدة في كل درس استماع من البداية مع بقاء الحوار سرياً حتى تسمع وتسلّم الاختبار؛ وبعد المحاولة مباشرة يُفتح لك النص الكامل وشرح القاعدة وأهم التعبيرات لتراجع أخطاءك وتعيد الاختبار لتحقيق 100%.",
        ],
      },
      improvements: {
        en: [
          "Seamless Dark Mode Title Bar & Rounded Scrollbar: In installed app mode and mobile browsers, switching between Light and Dark mode updates the top bar color smoothly alongside a thin, rounded scrollbar.",
          "Full-Width Mobile What's New & Focused Career Tracks: What's New cards now use the full screen width comfortably on phones, Career Tracks highlights the 8 specialized tracks clearly, and Dictionary pages include a quick Back to App bar.",
        ],
        ar: [
          "تناسق الوضع الداكن وشريط التمرير: يتلون الشريط العلوي للتطبيق تلقائياً في الوضع الداكن على الكمبيوتر والهاتف مع شريط تمرير ناعم ومستدير الحواف.",
          "عرض أوسع في «ما الجديد» وتركيز المسارات المهنية: أصبحت بطاقات التحديثات تمتد بكامل عرض الشاشة على الموبايل، وتركّز صفحة المسارات المهنية على المجالات الثمانية المتخصصة، مع شريط علوي للعودة السريعة من صفحات القاموس.",
        ],
      },
      fixes: {
        en: [
          "Profile Avatar Presets & Mobile Fixes: Fixed saving preset emoji avatars in Settings, prevented long grammar formulas from overflowing on small phone screens, fixed overlapping Arabic month labels in the yearly activity chart with automatic scrolling to recent weeks, and removed the non-clickable play circle on Shadowing preview cards.",
        ],
        ar: [
          "إصلاح حفظ الصور الرمزية وتفاصيل الموبايل: حل مشكلة حفظ الصور الرمزية الجاهزة في الإعدادات، ومنع امتداد صيغ القواعد الطويلة خارج شاشة الهاتف، وإصلاح تداخل أسماء الأشهر العربية في خريطة النشاط السنوية مع التمرير التلقائي لأحدث الأسابيع، وإزالة أيقونة التشغيل غير التفاعلية من بطاقات الترديد الصوتي.",
        ],
      },
    },
  },
  {
    version: "2.17.0",
    date: "2026-12-04",
    tags: [
      { en: "Answer Key & Filters", ar: "نموذج التصحيح والفلاتر", type: "feature" },
      { en: "Levels & Clarity", ar: "المستويات والوضوح", type: "improvement" },
      { en: "Writing & Icon", ar: "الكتابة والأيقونة", type: "fix" },
    ],
    title: {
      en: "Placement Answer Key, Unified Filters, Compact Home Progress & Writing Polish",
      ar: "نموذج تصحيح الامتحان العام، الفلاتر الموحدة، تبسيط الإنجازات وإصلاح الكتابة",
    },
    description: {
      en: "Added a full 31-question Answer Key review after the Placement Test, simplified filters into a clean single bar across courses and flashcards, organized completed lessons into compact expandable rows on Home, and kept all writing prompts cleanly in English.",
      ar: "أضفنا مراجعة الإجابات الكاملة لـ 31 سؤالاً بعد اختبار تحديد المستوى، ووحدنا الفلاتر في شريط أنيق عبر الكورسات والبطاقات، وبسطنا عرض الدروس المكتملة في الصفحة الرئيسية في 4 صفوف مرتبة، مع إبقاء أسئلة الكتابة بالإنجليزية دائماً.",
    },
    sections: {
      features: {
        en: [
          "Placement Test Answer Key: Review all 31 objective questions across Grammar & Vocabulary, Reading, and Listening with All, Wrong Only, and Correct filters—available for both visitors and signed-in learners while keeping shared certificates private.",
          "Unified Filter Bar Across Courses & Cards: Filter Reading, Listening, Shadowing, Vocabulary, and Flashcards from one clean row with removable active tags and a new Not Completed / 100% Completed filter in Shadowing.",
          "Compact Completed Courses on Home: View your 100%-completed lessons organized into 4 tidy collapsible rows (Vocabulary, Shadowing, Reading, Listening) with sorted unit badges and quick Start links.",
        ],
        ar: [
          "نموذج تصحيح اختبار تحديد المستوى: راجع إجاباتك في 31 سؤالاً (القواعد والمفردات، القراءة، الاستماع) مع فلاتر الكل أو الخاطئة فقط أو الصحيحة لكل من الزوار والمسجّلين، مع إبقاء روابط الشهادات الخاصة محمية.",
          "شريط تصفية موحّد وأنيق: صفّي الدروس والبطاقات بسهولة في القراءة والاستماع والترديد الصوتي والكلمات والبطاقات من صف واحد مع فلتر «غير مكتمل / مكتمل 100%» في الترديد الصوتي.",
          "تبسيط الإنجازات المكتملة في الرئيسية: عرض الدروس المكتملة بنسبة 100% داخل 4 صفوف مدمجة قابلة للطي والفتح مع ترتيب واضح للوحدات وروابط بدء سريعة.",
        ],
      },
      improvements: {
        en: [
          "Streamlined A1–B2 Learning Path: Unified the entire site cleanly around levels A1 through B2 with 5,290 curated words, preserving 100% of learners' flashcards, review history, and previous progress.",
          "Categorized What's New Sections: Organized every release into New Features, Improvements, and Bug Fixes so updates are quick to scan.",
        ],
        ar: [
          "تنظيم المنهج في 4 مستويات واضحة (A1–B2): توحيد مسارات المنصة بسلاسة عبر مستويات A1 حتى B2 مع الحفاظ الكامل على كل بطاقاتك وتقدمك السابق وسجل المراجعة.",
          "تصنيف سجل التحديثات: تقسيم كل تحديث إلى ميزات جديدة وتحسينات وإصلاحات لتسهيل المتابعة.",
        ],
      },
      fixes: {
        en: [
          "Browser Tab Icon & English Writing Prompts: Restored the crisp ChunkMaster brain icon across browser tabs, kept test writing prompts in English even in Arabic mode, and fixed left-to-right typing inside English writing boxes.",
        ],
        ar: [
          "أيقونة المتصفح واتجاه الكتابة الإنجليزية: تثبيت شعار ChunkMaster الواضح في تبويبات المتصفح، وعرض أسئلة الكتابة في الاختبارات بالإنجليزية دائماً مع إصلاح محاذاة الكتابة من اليسار لليمين داخل مربعات الإجابة.",
        ],
      },
    },
  },
  {
    version: "2.16.1",
    date: "2026-11-27",
    tags: [
      { en: "Listening Study", ar: "دراسة الاستماع", type: "feature" },
      { en: "Mobile Polish", ar: "راحة الموبايل", type: "improvement" },
      { en: "Shadowing UX", ar: "تجربة الترديد الصوتي", type: "fix" },
    ],
    title: {
      en: "Steady Shadowing Controls, Simple English Grammar Notes & Dialogue Sentence Saving",
      ar: "ثبات أزرار الترديد الصوتي، شروحات القواعد بالإنجليزي البسيط، وحفظ جمل الحوار",
    },
    description: {
      en: "Polished everyday study comfort in Shadowing and Listening: subtitle capture buttons stay steady between spoken lines, grammar explanations support plain A1-level English, any dialogue sentence or phrase can be saved to flashcards, and the floating mobile quiz card can be dismissed cleanly.",
      ar: "تحسينات مريحة أثناء المذاكرة: بقاء أزرار الحفظ ثابتة في الترديد الصوتي دون اهتزاز بين الجمل، وشرح القواعد بإنجليزي بسيط عند اختيار الواجهة الإنجليزية، وحفظ أي جملة أو عبارة مباشرة من نص الاستماع، مع زر لإغلاق شريط الاختبار العائم على الموبايل.",
    },
    sections: {
      features: {
        en: [
          "Save Sentences & Phrases from Listening Transcripts: Tap any word, highlight a multi-word phrase, or save an entire sentence from unlocked dialogue lines straight into your spaced-repetition deck.",
          "Plain A1-Level English Grammar Notes: Added clear, easy-to-read English grammar notes and quiz explanations across all 34 Listening lessons when browsing in English.",
        ],
        ar: [
          "حفظ الجمل والعبارات من نص الحوار: اضغط على أي كلمة أو حدد عبارة أو احفظ جملة كاملة مباشرة من نص الاستماع إلى بطاقات المراجعة.",
          "شروحات إنجليزية مبسطة: توفير شروحات واضحة وسهلة للقواعد وإجابات الاختبارات في كل دروس الاستماع الـ 34 عند تفعيل اللغة الإنجليزية.",
        ],
      },
      improvements: {
        en: [
          "Dismissible Mobile Quiz Banner: Added a close button on the floating mobile quiz card while keeping Start Test easy to reach at the bottom of the lesson.",
        ],
        ar: [
          "إغلاق شريط الاختبار العائم: إضافة زر لإخفاء الشريط العائم لاختبار الفهم على الهاتف مع بقاء زر بدء الاختبار متاحاً في أسفل الدرس.",
        ],
      },
      fixes: {
        en: [
          "Steady Shadowing Capture Bar: Kept Save Full Sentence, Select Phrase, and audio buttons smoothly in place across silent gaps so nothing jumps while you watch.",
        ],
        ar: [
          "ثبات شريط الحفظ في الترديد الصوتي: إبقاء أزرار حفظ الجملة وتحديد العبارة والصوت ثابتة ومنسقة خلال الفواصل الصامتة بدون اهتزاز.",
        ],
      },
    },
  },
  {
    version: "2.16.0",
    date: "2026-11-27",
    tags: [
      { en: "Level Access", ar: "تنظيم المستويات", type: "feature" },
      { en: "Real Practice", ar: "جودة التعلم", type: "improvement" },
      { en: "Progress Sync", ar: "مزامنة التقدم", type: "fix" },
    ],
    title: {
      en: "Guided Level Progression, Anti-Skip First Watch & Automatic Vocabulary Credit",
      ar: "التدرج المنظم للمستويات، منع القفز في المشاهدة الأولى، واحتساب التقدم السابق 100%",
    },
    description: {
      en: "Strengthened how progress works across courses: higher CEFR levels unlock step-by-step as you complete each level, rewinding stays open while skipping ahead is locked on your first watch or listen, and previously completed Essential Vocabulary units automatically show 100%.",
      ar: "تحسين مسار التقدم عبر الكورسات: تفتح المستويات الأعلى تدريجياً مع إتمامك للمستوى الحالي، ويتاح الترجيع بحرية بينما يُقفل التقديم للأمام في أول مشاهدة أو استماع لضمان التدريب الحقيقي، مع احتساب وحدات الكلمات المنجزة سابقاً بنسبة 100% تلقائياً.",
    },
    sections: {
      features: {
        en: [
          "Step-by-Step Level Unlocking (A1–B2): Access your current CEFR level and earlier levels for review, and automatically unlock the next level as soon as you hit 100%.",
        ],
        ar: [
          "فتح المستويات بالتدريج (A1–B2): تصفّح مستواك الحالي والمستويات السابقة للمراجعة بحرية، وينفتح لك المستوى التالي تلقائياً فور إتمامك 100%.",
        ],
      },
      improvements: {
        en: [
          "No-Skip First Watch & Listen: Rewind and replay anytime to catch what you missed, while forward skipping unlocks right after your genuine first watch or listen.",
        ],
        ar: [
          "منع التقديم في المرة الأولى: يمكنك الترجيع والإعادة في أي لحظة، ويُفتح تقديم الشريط للأمام بمجرد إتمام المشاهدة أو الاستماع الأول.",
        ],
      },
      fixes: {
        en: [
          "Automatic 100% Vocabulary Credit: Previously studied Essential Words books, completed vocabulary decks, and passed book exams now count automatically toward your level progress.",
        ],
        ar: [
          "احتساب التقدم السابق 100%: تم ربط الكلمات الأساسية المنجزة واختبارات الكتب الناجحة تلقائياً بنسبة 100% في صفحة المستويات وكورس الكلمات.",
        ],
      },
    },
  },
  {
    version: "2.15.0",
    date: "2026-11-27",
    tags: [
      { en: "Level Hub A1–B2", ar: "مركز المستويات", type: "feature" },
      { en: "Listening & Weekly Exam", ar: "الاستماع والاختبار الأسبوعي", type: "feature" },
      { en: "Mobile Experience", ar: "تجربة الموبايل", type: "improvement" },
    ],
    title: {
      en: "Level Hub (A1–B2), 4 Standalone Courses, 34 Listening Lessons, Weekly Exam & Quick Search",
      ar: "مركز المستويات (A1–B2)، 4 كورسات متكاملة، 34 درس استماع، الاختبار الأسبوعي، والبحث السريع",
    },
    description: {
      en: "Launched a unified Home hub guiding learners from A1 to B2 across 4 structured courses—Vocabulary (3,600 words), Guided Listening (34 multi-speaker dialogues), Immersive Reading (31 works), and Animation Shadowing (41 scenes)—alongside a Personalized Weekly Exam and instant Quick Dictionary search.",
      ar: "إطلاق الواجهة الرئيسية الجديدة بتنظيم A1–B2 عبر 4 كورسات متكاملة: الكلمات الأساسية (3,600 كلمة)، والاستماع المتدرج (34 حواراً بصوتيات نقية)، والقراءة التفاعلية (31 عملاً)، والترديد الصوتي (41 مشهداً)، مع الاختبار الأسبوعي المخصص والبحث السريع في القاموس.",
    },
    sections: {
      features: {
        en: [
          "A1–B2 Level Hub & 4 Courses: Start at A1 or take the Placement Test from Home, then track 100% completion across Vocabulary (180 units), Guided Listening (34 dialogues), Reading (31 books & stories), and Shadowing (41 clips).",
          "Guided Listening Course: Train your ear with 34 natural dialogues featuring pen-and-paper guidance, Grammar in Context notes, key phrases, and comprehension quizzes.",
          "Weekly Personalized Exam & Quick Dictionary: Every 7 days, take a smart exam built strictly from lessons you completed 100%, with coaching feedback and 1-tap lookup from the Quick Dictionary search button.",
        ],
        ar: [
          "مركز المستويات A1–B2 والكورسات الأربعة: ابدأ من A1 أو من اختبار تحديد المستوى، وتابع إتمامك بنسبة 100% عبر الكلمات (180 وحدة)، والاستماع (34 درساً)، والقراءة (31 عملاً)، والترديد الصوتي (41 مشهداً).",
          "كورس الاستماع المتدرج: 34 حواراً طبيعياً بأسلوب الورقة والقلم مع شرح القاعدة في السياق وأهم التعبيرات واختبار فهم شامل.",
          "الاختبار الأسبوعي المخصص والبحث السريع: اختبار يتجدد كل 7 أيام مبني حصرياً على الدروس التي أتممتها 100% مع تقرير نصائح، بالإضافة لزر البحث السريع في القاموس بأعلى الصفحة.",
        ],
      },
      improvements: {
        en: [
          "Clean Typography & 5-Tab Mobile Navigation: Crisp Arabic and English fonts, a balanced 5-tab mobile bottom bar with a quiet Weekly Exam ready dot, smoother writing cards, and distraction-free study without install popups.",
        ],
        ar: [
          "خطوط أوضح وتنقل سلس على الهاتف: تحسين خطوط العربية والإنجليزية، وشريط تنقل سفلي متوازن من 5 تبويبات مع نقطة تنبيه هادئة للاختبار الأسبوعي، وتحسين بطاقات الكتابة ومنع إشعارات التثبيت أثناء المذاكرة.",
        ],
      },
    },
  },
  {
    version: "2.14.0",
    date: "2026-11-26",
    tags: [
      { en: "Career Tracks", ar: "المسارات المهنية", type: "feature" },
      { en: "Book Management", ar: "إدارة الكتب", type: "improvement" },
    ],
    title: {
      en: "Multi-Track Learning — Study Multiple Books, Pause/Resume, or Remove from Library",
      ar: "الدراسة المتعددة — فتح أكثر من مسار معاً، الإيقاف المؤقت، أو الإزالة بأمان",
    },
    description: {
      en: "Take full control of your active books: study multiple tracks side-by-side, pause daily words on any track without losing flashcards, change daily targets anytime, or cleanly remove a track from your personal library.",
      ar: "تحكم كامل في مساراتك الدراسية: ادرس أكثر من مسار في نفس الوقت، أو أوقف الكلمات اليومية لأي مسار مؤقتاً مع الاحتفاظ بكل بطاقاتك، أو عدّل الهدف اليومي، أو احذف المسار من مكتبتك الشخصية بكل أمان.",
    },
    sections: {
      features: {
        en: [
          "My Enrolled Books Panel: View every active and paused track together at the top, with daily batches unlocking automatically for every active track.",
          "Safe Library Removal: Remove a track and only its unlocked cards after confirming the exact card count, keeping all your other tracks and manual cards safe.",
        ],
        ar: [
          "لوحة «كتبي ومساراتي»: عرض جميع مساراتك النشطة والمتوقفة في مكان واحد مع فتح الدفعات اليومية لكل مسار نشط تلقائياً.",
          "حذف آمن من المكتبة: أزل أي مسار مع بطاقاته التابعة فقط بعد تأكيد العدد الدقيق، دون المساس ببقية مساراتك أو بطاقاتك اليدوية.",
        ],
      },
      improvements: {
        en: [
          "Pause, Resume & Daily Targets: Pause new daily words in one click while keeping existing cards in your review queue, or update your daily word goal anytime.",
        ],
        ar: [
          "إيقاف مؤقت واستئناف وتعديل الهدف: أوقف وصول الكلمات الجديدة بضغطة واحدة مع بقاء بطاقاتك في جدول المراجعة، أو عدّل عدد الكلمات اليومي في أي وقت.",
        ],
      },
    },
  },
  {
    version: "2.13.0",
    date: "2026-11-24",
    tags: [
      { en: "Reading A1 & A2", ar: "كتب A1 و A2", type: "feature" },
      { en: "Graded Books", ar: "كتب متدرجة", type: "improvement" },
    ],
    title: {
      en: "13 New Graded A1 & A2 Books — Expanding the Reading Library to 31 Works",
      ar: "إضافة 13 كتاباً متدرجاً لمستويَي A1 و A2 — مكتبة القراءة تصل إلى 31 عملاً",
    },
    description: {
      en: "Expanded the Reading Library from 18 to 31 graded works by adding 8 joyful A1 books and 5 engaging A2 classics—complete with custom storybook covers, beginner-first ordering, and live counts on every level filter.",
      ar: "توسيع مكتبة القراءة من 18 إلى 31 عملاً متدرجاً بإضافة 8 كتب ممتعة لمستوى A1 و5 كلاسيكيات شيّقة لمستوى A2 مع أغلفة فنية مخصصة وترتيب يبدأ من المبتدئ وعدّادات مباشرة لكل مستوى.",
    },
    sections: {
      features: {
        en: [
          "8 New A1 Books (6 chapters each): The Little Prince, Robinson Crusoe on the Island, The Clever Fox & Other Fables, A Cup of Coffee in Cairo, Oliver's Big Day in London, The Funny Tales of Juha, Small Steps Big Days, and Amazing Animals & Wild Places.",
          "5 New A2 Books (8 chapters each): Around the World in 80 Days, Treasure Island, Oliver Twist, A Christmas Carol, and The Mystery of the Silver Clock.",
        ],
        ar: [
          "8 كتب جديدة لمستوى A1 (6 فصول لكل كتاب): الأمير الصغير (نسخة مبسطة)، روبنسون كروزو، الثعلب الذكي وحكايات إيسوب، فنجان قهوة في القاهرة، يوم أوليفر في لندن، طرائف جحا، خطوات صغيرة لأيام عظيمة، وحيوانات مدهشة وعوالم برية.",
          "5 كتب جديدة لمستوى A2 (8 فصول لكل كتاب): حول العالم في 80 يوماً، جزيرة الكنز، أوليفر تويست، ترنيمة عيد الميلاد، ولغز الساعة الفضية.",
        ],
      },
      improvements: {
        en: [
          "Storybook Covers & Beginner-First Sorting: Paired all 13 books with custom covers, sorted the library starting from A1, and added live counts on every level filter alongside 1-tap word saving.",
        ],
        ar: [
          "أغلفة فنية وتصفح أسرع: أغلفة مخصصة للكتب الجديدة وترتيب المكتبة بدءاً من مستوى A1 مع عدّادات واضحة لكل مستوى وحفظ فوري للمفردات.",
        ],
      },
    },
  },
  {
    version: "2.12.0",
    date: "2026-11-24",
    tags: [
      { en: "Shadowing A2 & B1", ar: "الترديد الصوتي A2 و B1", type: "feature" },
      { en: "Fluency", ar: "الطلاقة والنطق", type: "improvement" },
    ],
    title: {
      en: "16 New A2 & B1 Shadowing Scenes — Expanded Library to 36 Clips",
      ar: "إضافة 16 مشهداً جديداً لمستويَي A2 و B1 — مكتبة الترديد الصوتي تصل إلى 36 مشهداً",
    },
    description: {
      en: "Added 8 new A2 clips and 8 new B1 clips from family-friendly animation and cinema classics—each carefully reviewed with accurate English & Arabic captions and clickable phrases ready to save.",
      ar: "توسيع مكتبة الترديد الصوتي بإضافة 8 مشاهد لمستوى A2 و8 مشاهد لمستوى B1 من أعمال أنيميشن وسينما نظيفة ومراجعة بعناية مع ترجمة متزامنة وعبارات جاهزة للحفظ في بطاقاتك.",
    },
    sections: {
      features: {
        en: [
          "8 New A2 Scenes: Cars, Finding Nemo, Shrek, Zootopia, Winnie the Pooh, Ratatouille, and Toy Story clips tailored for everyday conversation.",
          "8 New B1 Scenes: The Lion King, Kung Fu Panda, Toy Story, Shrek, Ratatouille, Madagascar, Ice Age, and The Lord of the Rings clips for idioms and natural rhythm.",
        ],
        ar: [
          "8 مشاهد جديدة لمستوى A2: مقاطع مختارة من Cars وFinding Nemo وShrek وZootopia وWinnie the Pooh وRatatouille وToy Story لمحادثات الحياة اليومية.",
          "8 مشاهد جديدة لمستوى B1: مقاطع ملهمة من The Lion King وKung Fu Panda وMadagascar وIce Age وThe Lord of the Rings لتطوير التعبيرات والاستماع الطبيعي.",
        ],
      },
      improvements: {
        en: [
          "Tightly Synced Subtitles & Clean Previews: Verified playback reliability, clean visuals, accurate sentence timing, and 1-tap phrase saving across every clip.",
        ],
        ar: [
          "فحص بصري وتزامن دقيق: مراجعة نظافة كل مشهد ودقة توقيت الجمل وسهولة حفظ التعبيرات بضغطة واحدة.",
        ],
      },
    },
  },
  {
    version: "2.11.0",
    date: "2026-11-24",
    tags: [
      { en: "Study Guides", ar: "الأدلة التعليمية", type: "feature" },
      { en: "Word Comparisons", ar: "مقارنات الكلمات", type: "improvement" },
    ],
    title: {
      en: "10 New Bilingual Study Guides & 90 Confusing Word Comparisons",
      ar: "10 أدلة دراسية جديدة ومضاعفة مقارنات الكلمات إلى 90 مقارنة",
    },
    description: {
      en: "Expanded the blog to 16 Arabic & English guides covering the 4,000 Essential Words plan, Call Center, Legal, Business, Tech, Medical, Shadowing, and level testing—plus tripled confusing word comparisons to 90 pairs and added helpful FAQ sections.",
      ar: "إضافة 10 أدلة تعليمية شاملة بالعربية والإنجليزية تغطي خطة الـ 4000 كلمة وإنجليزي الكول سنتر والقانون والأعمال والتقنية والطب والترديد الصوتي واختبار المستوى، مع توسيع مقارنات الكلمات المتشابهة إلى 90 مقارنة وأسئلة شائعة مفيدة.",
    },
    sections: {
      features: {
        en: [
          "10 New Bilingual Guides: Practical study roadmaps for 4000 Essential Words, Call Center, Legal, Business, Tech, Medical, Shadowing, CEFR testing, interviews, and spaced-repetition comparisons.",
          "90 Confusing Word Comparisons: Expanded side-by-side guides from 30 to 90 commonly confused pairs with English definitions, Arabic meanings, and usage tips.",
        ],
        ar: [
          "10 أدلة جديدة في المدونة: خطط دراسة عملية لكتاب 4000 كلمة، وإنجليزي الكول سنتر، والقانون، والأعمال، والبرمجة، والطب، والترديد الصوتي، واختبار المستوى، والمقابلات.",
          "90 مقارنة بين الكلمات المتشابهة: توسيع دليل الفروقات الدقيقة من 30 إلى 90 مقارنة ثنائية اللغة مع أمثلة ونصائح استخدام.",
        ],
      },
      improvements: {
        en: [
          "Visible FAQs Across Pages: Added clear FAQ sections on study guides, Tests, and Shadowing to answer common learner questions directly.",
        ],
        ar: [
          "أسئلة شائعة واضحة: إضافة أقسام أسئلة شائعة مباشرة داخل المقالات وصفحات الاختبارات والترديد الصوتي لمساعدة المتعلمين.",
        ],
      },
    },
  },
  {
    version: "2.10.0",
    date: "2026-11-24",
    tags: [
      { en: "Placement & Certificates", ar: "الاختبار والشهادات", type: "feature" },
      { en: "App Experience", ar: "تجربة التطبيق", type: "improvement" },
      { en: "Arabic-First", ar: "العربية أولاً", type: "improvement" },
    ],
    title: {
      en: "Open Guest Placement Test, Shareable Certificates, Light App Redesign & Arabic-First Launch",
      ar: "اختبار المستوى مجاناً للزوار، الشهادات القابلة للمشاركة، المظهر المضيء والبدء بالعربية",
    },
    description: {
      en: "Opened the 35-question Placement Test to visitors with instant scoring and +50 XP upon signing in, launched shareable certificates with PNG export, redesigned the app icon and splash in clean Light Mode, and made Arabic + Light Mode the default on first visit.",
      ar: "إتاحة اختبار تحديد المستوى (35 سؤالاً) للزوار مجاناً مع حفظ النتيجة وإضافة 50 نقطة XP فور التسجيل، وإطلاق الشهادات القابلة للمشاركة وتنزيلها كصورة PNG، وتجديد أيقونة التطبيق بالمظهر المضيء، وجعل العربية والوضع المضيء هما الافتراضي لأي زائر جديد.",
    },
    sections: {
      features: {
        en: [
          "Open Guest Placement Test: Take the full 35-question exam—including listening—without signing in, see your level report right away, and automatically keep your result plus 50 XP when you create an account.",
          "Shareable Certificates: Create or revoke a public certificate link for your completed Placement Test, download a clean PNG image, and share it with friends.",
        ],
        ar: [
          "اختبار تحديد المستوى للزوار: خُض الاختبار الكامل بأقسامه الأربعة بدون تسجيل، واحصل على تقرير مستواك فوراً ثم احفظه مع +50 XP تلقائياً عند تسجيل الدخول.",
          "شهادات قابلة للمشاركة: أنشئ رابطاً عاماً لشهادة اختبار المستوى مع إمكانية تنزيلها كصورة PNG عالية الدقة أو إلغاء المشاركة في أي وقت.",
        ],
      },
      improvements: {
        en: [
          "Crisp Light Mode App Icon & Splash: Fresh Light Mode app icon, smooth startup screen without jump effects, smart install banner for phones, and custom social preview cards.",
          "Arabic & Light Mode Default: First-time visitors and new accounts now start comfortably in Arabic and Light Mode.",
        ],
        ar: [
          "تجربة تثبيت ناعمة بالمظهر المضيء: أيقونة جديدة وشاشة بداية بيضاء متناسقة وإشعار تثبيت ذكي للهواتف وبطاقات مشاركة مخصصة.",
          "العربية والمظهر المضيء كإعداد افتراضي: تبدأ المنصة تلقائياً باللغة العربية والوضع المضيء عند أول زيارة.",
        ],
      },
    },
  },
  {
    version: "2.9.0",
    date: "2026-11-23",
    tags: [
      { en: "Tests & Placement", ar: "الاختبارات وتحديد المستوى", type: "feature" },
      { en: "Shadowing & Voice", ar: "الترديد الصوتي والنطق", type: "improvement" },
      { en: "Arabic Experience", ar: "تحسين العربية", type: "improvement" },
    ],
    title: {
      en: "Level Assessment Hub, 14 Book & Track Exams, AI Reports & Shadowing Phrase Capture",
      ar: "مركز الاختبارات وتحديد المستوى، 14 امتحاناً للكتب والمسارات، وتحديد الجمل في الترديد الصوتي",
    },
    description: {
      en: "Launched the 35-question General Level Test and 14 dynamic Book & Career Track exams with clear section intros, smart writing feedback, standalone report pages, full-sentence capture in Shadowing, page controls, and an in-app Send Feedback option.",
      ar: "إطلاق مركز الاختبارات الشامل مع امتحان تحديد المستوى العام (35 سؤالاً كل 30 يوماً) و14 امتحاناً للكتب والمسارات (كل 15 يوماً) مع شاشات تمهيد قبل كل قسم، وتقارير ذكية مستقلة، وحفظ الجمل في الترديد الصوتي، وترقيم الصفحات، ونافذة إرسال الملاحظات.",
    },
    sections: {
      features: {
        en: [
          "General Level Placement Test: 35 questions across Grammar & Vocabulary, Reading, Listening, and AI-evaluated Writing, with a 30-day retake window and a level badge on your profile.",
          "14 Book & Career Track Exams: Dedicated exams across all 6 Essential Books and 8 Career Tracks (15-day cooldown) with 1-click missed-word saving to flashcards.",
          "Clear Section Briefings & Standalone Reports: Intro screens before each exam section, reliable background grading, and dedicated report pages showing strengths, writing corrections, and a 30-day plan.",
          "Shadowing Full-Sentence Capture & Feedback Form: Expanded clips to 22 with Save Full Sentence and Select Phrase tools, plus a Send Feedback button to message the developer directly.",
        ],
        ar: [
          "امتحان تحديد المستوى العام: 35 سؤالاً تغطي القواعد والمفردات والقراءة والاستماع والكتابة بتقييم ذكي مع شارة المستوى في ملفك الشخصي وإعادة متاحة كل 30 يوماً.",
          "14 امتحاناً للكتب والمسارات المهنية: اختبارات متخصصة لكل كتاب ومسار مهني كل 15 يوماً مع إضافة الكلمات الفائتة لبطاقات المراجعة بضغطة زر.",
          "شاشات تمهيد وتقارير مستقلة: شرح واضح قبل كل قسم وصفحة تقرير مفصلة بنقاط القوة والضعف وتصحيح الكتابة وخطة الـ 30 يوماً.",
          "حفظ الجمل في الترديد الصوتي ونظام الملاحظات: توسيع المشاهد إلى 22 مشهداً مع حفظ الجملة الكاملة وتحديد أي عبارة، وإضافة نافذة إرسال الملاحظات والاقتراحات.",
        ],
      },
      improvements: {
        en: [
          "Clean Page Navigation & Full Arabic Polish: Added 9-item page controls across Reading and Shadowing plus refined Arabic phrasing across the entire app.",
        ],
        ar: [
          "ترقيم الصفحات ومراجعة شاملة للعربية: تقسيم مكتبة القراءة والترديد الصوتي إلى صفحات منظمة من 9 عناصر مع صياغة عربية أدق في جميع الشاشات.",
        ],
      },
      fixes: {
        en: [
          "Mobile Voice Playback Fix: Improved neural voice audio startup on mobile browsers so pronunciation plays reliably on first tap.",
        ],
        ar: [
          "إصلاح تشغيل الصوت على الهواتف: تحسين تشغيل النطق العصبي الطبيعي على متصفحات الموبايل ليعمل من أول ضغطة.",
        ],
      },
    },
  },
  {
    version: "2.8.0",
    date: "2026-11-13",
    tags: [
      { en: "Dictionary", ar: "القاموس", type: "feature" },
      { en: "Learning Content", ar: "المحتوى التعليمي", type: "improvement" },
    ],
    title: {
      en: "8 Career Topic Dictionaries, Rich Bilingual Word Pages & 30 Word Comparisons",
      ar: "القواميس التخصصية الثمانية، صفحات الكلمات الغنية بالعربية، و30 مقارنة لغوية",
    },
    description: {
      en: "Opened all 8 specialized career topic dictionaries (1,600+ terms), enriched word pages with Arabic meanings, FAQs, and related links, added 3 new study guides, and introduced 30 confusing word comparisons.",
      ar: "إتاحة 8 قواميس تخصصية عامة (أكثر من 1,600 كلمة وتعبير)، وإثراء صفحات الكلمات بالمعاني العربية والأسئلة الشائعة والكلمات ذات الصلة، مع إضافة 3 أدلة جديدة و30 مقارنة بين الكلمات المتشابهة.",
    },
    sections: {
      features: {
        en: [
          "8 Career Topic Dictionaries: Browse Legal, Business, Tech & IT, Medicine, Academic, Tourism, Customer Service, and Conversational English collections.",
          "30 Word Comparisons & New Guides: Side-by-side confusing word guides alongside practical spaced-repetition and business chunk articles.",
        ],
        ar: [
          "8 قواميس مهنية متخصصة: تصفّح قوائم القانون والأعمال والتقنية والطب والدراسة الأكاديمية والسياحة وخدمة العملاء والمحادثة اليومية.",
          "30 مقارنة لغوية ومقالات جديدة: دليل واضح للفروقات بين الكلمات المتشابهة مع 3 أدلة استراتيجية في المدونة.",
        ],
      },
      improvements: {
        en: [
          "Richer Word Pages: Added clear Arabic meanings, helpful FAQs, and 12 related word suggestions on every dictionary word page.",
        ],
        ar: [
          "صفحات كلمات أكثر ثراءً: عرض المعنى بالعربية وأسئلة شائعة تلقائية و12 كلمة مرتبطة داخل كل صفحة كلمة في القاموس.",
        ],
      },
      fixes: {
        en: [
          "Fixed Sign-In Links & Copy Consistency: Corrected sign-in call-to-action links across public dictionary and reading pages.",
        ],
        ar: [
          "إصلاح روابط تسجيل الدخول: تصحيح روابط الدعوة لبدء التعلم عبر صفحات القاموس والقراءة العامة.",
        ],
      },
    },
  },
  {
    version: "2.7.0",
    date: "2026-11-13",
    tags: [
      { en: "Study Engine", ar: "محرك المذاكرة", type: "feature" },
      { en: "Voice & Spelling", ar: "النطق والإملاء", type: "improvement" },
      { en: "Account Safety", ar: "الأمان", type: "general" },
    ],
    title: {
      en: "Neural Voice, Reverse Recall, Undo Review & Smart Spelling",
      ar: "النطق العصبي البشري، الاسترجاع العكسي، التراجع عن التقييم وتحسينات الإملاء",
    },
    description: {
      en: "Major upgrade to study sessions: added Reverse Recall and Rescue study modes, natural male/female neural pronunciation cached locally, smart word hiding in definitions and examples, Ctrl+Z undo, mid-session card editing, and Legal English reader context.",
      ar: "ترقية كبيرة لجلسات المذاكرة تضيف وضع الاسترجاع العكسي ووضع الإنقاذ، ونطقاً عصبياً بشرياً بصوت رجل وامرأة بتخزين محلي سريع، وإخفاء الكلمة داخل المعاني والأمثلة في الإملاء، والتراجع بـ Ctrl+Z وتعديل البطاقة أثناء الجلسة ومحتوى الإنجليزية القانونية.",
    },
    sections: {
      features: {
        en: [
          "Reverse Recall & Rescue Study Modes: Recall the English phrase from its meaning and hidden-word example, or focus strictly on challenging and forgotten cards in Rescue Mode.",
          "Undo Review (Ctrl+Z), Quick Edit & Missed Words Drill: Undo accidental ratings in one tap, edit cards during a session, view your session summary, and re-drill missed words right away.",
          "Natural Neural Voice & Legal English: Human-like male and female voices stored locally for instant replay, plus Legal English reading and save-to-notes study support.",
        ],
        ar: [
          "وضع الاسترجاع العكسي ووضع الإنقاذ: اختبر تذكر الكلمة الإنجليزية من معناها والمثال المخفي، أو ركّز على الكلمات الصعبة والمتعثرة في وضع الإنقاذ.",
          "التراجع عن التقييم (Ctrl+Z) والتعديل السريع: استعد التقييم السابق بضغطة واحدة، وعدّل أي بطاقة أثناء الجلسة، وأعد مراجعة كلماتك الفائتة فور الانتهاء.",
          "نطق عصبي طبيعي وإنجليزية قانونية: أصوات بشرية نقية (رجل وامرأة) تُحفظ محلياً لإعادة سريعة، مع محتوى قراءة متخصص في الإنجليزية القانونية.",
        ],
      },
      improvements: {
        en: [
          "Upgraded Writing & Spelling Mode: Automatically hides the target word inside meanings and examples, adds 0.8x slow dictation playback, progressive letter hints, and character-by-character mistake highlighting.",
          "Unified Folder Categories & Stronger Account Protection: Cleaner default deck categories and tighter input validation across accounts.",
        ],
        ar: [
          "تطوير وضع الكتابة والإملاء: إخفاء الكلمة المستهدفة وتصريفاتها تلقائياً داخل المعنى والمثال، مع نطق بطيء 0.8x وتلميحات متدرجة وتلوين أخطاء الحروف بدقة.",
          "توحيد تصنيفات المجلدات وحماية أقوى: ترتيب المجموعات القياسية تلقائياً وتعزيز حماية البيانات والحسابات.",
        ],
      },
    },
  },
  {
    version: "2.6.0",
    date: "2026-06-21",
    tags: [
      { en: "Feature", ar: "ميزة جديدة", type: "feature" },
      { en: "Reading & Practice", ar: "القراءة والتدريب", type: "general" },
    ],
    title: {
      en: "Roleplay Conversations & Reading Progress Sync",
      ar: "محادثات تفاعلية ومزامنة تقدم القراءة",
    },
    description: {
      en: "Practice realistic conversations, explore expanded books and career word lists, and pick up reading right where you left off.",
      ar: "تدرب على مواقف واقعية، واستكشف كتباً وقوائم مفردات أكثر، وتابع القراءة من نفس النقطة التي توقفت عندها.",
    },
    sections: {
      features: {
        en: [
          "Interactive Roleplay Conversations: Practice everyday dialogues and real-life scenarios with guided AI feedback.",
          "Reading Progress Sync & Rewards: Save your place automatically across chapters and earn points as you read.",
        ],
        ar: [
          "محادثات المواقف اليومية: تدرب على حوارات واقعية مع تصحيح وملاحظات فورية.",
          "مزامنة تقدم القراءة والمكافآت: احفظ موضعك في الكتاب تلقائياً واكسب نقاط خبرة مع تقدمك.",
        ],
      },
      improvements: {
        en: [
          "Expanded Learning Library: Added new books and career vocabulary collections across multiple fields.",
        ],
        ar: [
          "توسيع المكتبة التعليمية: إضافة كتب جديدة ومجموعات مفردات تخصصية في مجالات متنوعة.",
        ],
      },
    },
  },
  {
    version: "2.5.0",
    date: "2026-06-08",
    tags: [
      { en: "Feature", ar: "ميزة جديدة", type: "feature" },
      { en: "Practice", ar: "التدريب", type: "general" },
    ],
    title: {
      en: "Interactive Practice Challenges & AI Tutor Feedback",
      ar: "التحديات التفاعلية وتقييم المعلم الذكي",
    },
    description: {
      en: "Practice using your vocabulary chunks in real sentences with voice and text challenges plus instant feedback from the AI Tutor.",
      ar: "تدرّب على توظيف مفرداتك وتعبيراتك في جمل حقيقية عبر تحديات بالصوت والكتابة مع تقييم فوري من المعلم الذكي.",
    },
    sections: {
      features: {
        en: [
          "Sentence Brainstorming & Scenario Practice: Build original sentences using target phrases in realistic everyday situations.",
          "Timed Speaking & Writing Challenges: Compose accurate answers under a countdown timer with instant grammar and usage corrections.",
        ],
        ar: [
          "العصف الذهني وتطبيق المواقف: صِغ جملاً إبداعية بالتعبيرات المستهدفة في مواقف حياتية واقعية.",
          "تحديات السرعة بالصوت والكتابة: أنتج جملاً صحيحة تحت مؤقت زمني مع تصحيحات فورية للقواعد والاستخدام.",
        ],
      },
    },
  },
  {
    version: "2.4.1",
    date: "2026-06-06",
    tags: [
      { en: "Reliability", ar: "استقرار الأداء", type: "improvement" },
      { en: "Bug Fix", ar: "إصلاح", type: "fix" },
    ],
    title: {
      en: "Faster, More Reliable AI Assistant Responses",
      ar: "استجابة أسرع وأكثر استقراراً للمساعد الذكي",
    },
    description: {
      en: "Improved AI reliability and clearer localized messages so study tools work smoothly without interruption.",
      ar: "تحسين استقرار المساعد الذكي وتقديم رسائل أوضح بالعربية والإنجليزية لضمان عمل أدوات الدراسة دون انقطاع.",
    },
    sections: {
      improvements: {
        en: [
          "Smoother Reliability & Clear Messages: Keeps AI card generation and tutor tips running smoothly with friendly guidance whenever traffic spikes.",
        ],
        ar: [
          "استقرار أعلى ورسائل واضحة: استمرار عمل المساعد الذكي وتوليد البطاقات بسلاسة مع رسائل توضيحية مفهومة عند الضغط.",
        ],
      },
      fixes: {
        en: [
          "Resolved an issue so smart explanations and card auto-fill respond consistently.",
        ],
        ar: [
          "إصلاح مشكلة في المساعد الذكي لضمان عمل الشروحات وتعبئة البطاقات بثبات.",
        ],
      },
    },
  },
  {
    version: "2.4.0",
    date: "2026-06-06",
    tags: [
      { en: "Feature", ar: "ميزة جديدة", type: "feature" },
      { en: "Reading Library", ar: "مكتبة القراءة", type: "fix" },
    ],
    title: {
      en: "Books & Articles Reading Library & Smart Selection",
      ar: "إطلاق مكتبة الكتب والمقالات والتحديد الذكي",
    },
    description: {
      en: "Read graded novels and articles to absorb vocabulary naturally in context, with 1-tap word lookup and mobile-friendly Smart Selection.",
      ar: "اقرأ روايات ومقالات متدرجة الصعوبة لتتعلم الكلمات في سياقها الطبيعي مع ترجمة فورية بالضغط ووضع التحديد الذكي على الهواتف.",
    },
    sections: {
      features: {
        en: [
          "Graded Books & Articles Library: Explore classic literature and modern level-graded articles directly inside ChunkMaster.",
          "Interactive Reader & Smart Selection: Tap any word for instant meaning and pronunciation, bookmark paragraphs, adjust font size, or tap start and end words to save whole phrases.",
        ],
        ar: [
          "مكتبة الكتب والمقالات المتدرجة: استمتع بالروايات الكلاسيكية والمقالات التعليمية المصنفة حسب المستوى.",
          "قارئ تفاعلي وتحديد ذكي: اضغط على أي كلمة لمعرفة معناها ونطقها، واحفظ علامة توقفك، وحدد العبارات بنقر أول وآخر كلمة.",
        ],
      },
      fixes: {
        en: [
          "Fixed text drag selection so highlighting a multi-word phrase no longer triggers single-word translation unexpectedly.",
        ],
        ar: [
          "إصلاح تداخل السحب والتحديد حتى لا تظهر ترجمة الكلمة المفردة فجأة عند تحديد عبارة كاملة.",
        ],
      },
    },
  },
  {
    version: "2.3.1",
    date: "2026-06-03",
    tags: [
      { en: "Feature", ar: "ميزة جديدة", type: "feature" },
      { en: "Fix", ar: "إصلاح", type: "fix" },
    ],
    title: {
      en: "Interactive Onboarding Tour & Sign-In Fixes",
      ar: "الجولة الإرشادية التفاعلية وتصحيحات تسجيل الدخول",
    },
    description: {
      en: "Introduced an interactive step-by-step welcome tour for new learners and improved sign-in reliability.",
      ar: "أضفنا جولة إرشادية تفاعلية خطوة بخطوة لمساعدتك عند البدء، مع تحسين استقرار تسجيل الدخول واستعادة الجلسة.",
    },
    sections: {
      features: {
        en: [
          "Interactive Guide Tour: Walkthrough covering adding cards, AI auto-fill, daily study sessions, and instant pronunciation.",
        ],
        ar: [
          "الجولة الإرشادية التفاعلية: شرح عملي لإنشاء البطاقات والتعبئة الذكية وجلسات المذاكرة والاستماع للنطق.",
        ],
      },
      fixes: {
        en: [
          "Sign-In Stability Fixes: Resolved edge cases during login and session restoration.",
        ],
        ar: [
          "إصلاحات تسجيل الدخول: معالجة حالات متفرقة لضمان دخول سلس واستعادة موثوقة لحسابك.",
        ],
      },
    },
  },
  {
    version: "2.3.0",
    date: "2026-06-02",
    tags: [
      { en: "Feature", ar: "ميزة جديدة", type: "feature" },
      { en: "AI Assistant", ar: "المساعد الذكي", type: "general" },
    ],
    title: {
      en: "AI-Powered Learning Assistant & Smart Auto-Fill",
      ar: "المساعد التعليمي الذكي والتعبئة التلقائية للبطاقات",
    },
    description: {
      en: "Ask the AI Tutor for natural examples and explanations while studying, and auto-fill meanings, phonetics, and notes when adding new cards.",
      ar: "اسأل المعلم الذكي عن الأمثلة والاستخدام اليومي أثناء المذاكرة، واملأ المعنى والنطق الصوتي والأمثلة تلقائياً عند إضافة بطاقة جديدة.",
    },
    sections: {
      features: {
        en: [
          "AI Tutor Helper: Get instant explanations, common everyday phrases, and usage contexts for any flashcard.",
          "Smart Card Auto-Fill: Automatically populate meanings, phonetic transcription (IPA), examples, and memory tips in seconds.",
        ],
        ar: [
          "نافذة المعلم الذكي: احصل على شرح مبسط وأمثلة شائعة وسياقات استخدام واقعية لأي بطاقة.",
          "التعبئة التلقائية الذكية: توليد المعنى واللفظ الصوتي (IPA) والجمل التوضيحية ونصائح التذكر في ثوانٍ.",
        ],
      },
    },
  },
  {
    version: "2.2.0",
    date: "2026-06-01",
    tags: [
      { en: "Feature", ar: "ميزة جديدة", type: "feature" },
      { en: "Account Safety", ar: "أمان الحساب", type: "improvement" },
    ],
    title: {
      en: "Writing & Spelling Practice Mode & Account Verification",
      ar: "وضع الكتابة والإملاء والتحقق الآمن للحساب",
    },
    description: {
      en: "Introduced active Writing & Spelling practice to cement words from memory, email verification codes, study badges, and custom profile settings.",
      ar: "إطلاق وضع التدريب بالكتابة والإملاء لترسيخ التهجئة من الذاكرة، مع رمز التحقق بالبريد الإلكتروني وشارات الإنجاز وإعدادات الملف الشخصي.",
    },
    sections: {
      features: {
        en: [
          "Writing & Spelling Practice Mode: Type words actively from memory instead of only flipping cards.",
          "Email Verification Codes & Achievement Badges: Secure sign-ups via email verification and unlock visual milestone badges.",
        ],
        ar: [
          "وضع الكتابة والإملاء: تدرّب على كتابة الكلمات وتهجئتها بنشاط بدلاً من الاكتفاء بقلب البطاقة.",
          "التحقق عبر البريد ونظام الأوسمة: تأمين التسجيل برمز تحقق وإظهار شارات الإنجاز الدراسي.",
        ],
      },
      improvements: {
        en: [
          "Profile Customization: Choose or upload an avatar, update your display name, and manage your password in Settings.",
        ],
        ar: [
          "تخصيص الملف الشخصي: اختر أو ارفع صورتك الرمزية وحدّث اسمك وكلمة مرورك بسهولة من الإعدادات.",
        ],
      },
    },
  },
  {
    version: "2.1.2",
    date: "2026-05-31",
    tags: [
      { en: "Feature", ar: "ميزة جديدة", type: "feature" },
      { en: "Motivation", ar: "التحفيز", type: "improvement" },
    ],
    title: {
      en: "Competitive Study Streak Leaderboard",
      ar: "لوحة الصدارة التنافسية لسلاسل الدراسة",
    },
    description: {
      en: "Stay motivated alongside fellow learners with a live leaderboard tracking current and all-time study streaks.",
      ar: "حافظ على حماسك بالمنافسة الودية مع المتعلمين عبر لوحة صدارة تعرض السلسلة الحالية وأفضل سلسلة أيام متواصلة.",
    },
    sections: {
      features: {
        en: [
          "Interactive Streak Leaderboard: Switch between Current Streak and Best Streak and always see your personal rank highlighted.",
        ],
        ar: [
          "لوحة الصدارة التفاعلية: بدّل بين السلسلة الحالية وأفضل سلسلة مع إبراز ترتيبك الشخصي دائماً.",
        ],
      },
      improvements: {
        en: [
          "Clean Streak Cards: Responsive mobile and desktop cards with active flame indicators.",
        ],
        ar: [
          "بطاقات متجاوبة للسلاسل: تصميم أنيق على الهاتف والكمبيوتر مع مؤشرات النشاط اليومي.",
        ],
      },
    },
  },
  {
    version: "2.1.1",
    date: "2026-05-30",
    tags: [
      { en: "Feature", ar: "ميزة جديدة", type: "feature" },
      { en: "Safety", ar: "الأمان", type: "improvement" },
    ],
    title: {
      en: "Reset Study Progress & Start Fresh",
      ar: "إعادة ضبط التقدم الدراسي والبدء من جديد",
    },
    description: {
      en: "Added a safe reset option in Settings so learners can clear their flashcards and stats and start fresh whenever they want.",
      ar: "إضافة خيار آمن في الإعدادات لإعادة ضبط البطاقات والإحصائيات والبدء من الصفر متى أردت.",
    },
    sections: {
      features: {
        en: [
          "Reset Study Data Option: Clear flashcards, review history, and track progress directly from Settings.",
        ],
        ar: [
          "إعادة ضبط بيانات الدراسة: مسح البطاقات وسجل المراجعة والتقدم بالكامل من صفحة الإعدادات.",
        ],
      },
      improvements: {
        en: [
          "Double Confirmation Protection: Requires typing RESET before clearing anything to prevent accidental data loss.",
        ],
        ar: [
          "حماية بتأكيد مزدوج: يتطلب كتابة RESET قبل المسح لمنع حذف تقدمك بالخطأ.",
        ],
      },
    },
  },
  {
    version: "2.1.0",
    date: "2026-05-30",
    tags: [
      { en: "Feature", ar: "ميزة جديدة", type: "feature" },
      { en: "UX", ar: "تجربة المستخدم", type: "improvement" },
    ],
    title: {
      en: "Choose Your Daily Word Limit Right When Starting a Book",
      ar: "تحديد عدد الكلمات اليومي مباشرة عند اختيار الكتاب",
    },
    description: {
      en: "Pick your comfortable daily pace—from 1 to 50 words per day—right when enrolling in any vocabulary book or track.",
      ar: "اختر وتيرتك اليومية المريحة (من 1 إلى 50 كلمة يومياً) فور اختيار أي كتاب أو مسار مفردات.",
    },
    sections: {
      features: {
        en: [
          "Direct Daily Word Targets: Choose Casual, Standard, Active, or Intense presets or enter any custom daily count from 1 to 50.",
        ],
        ar: [
          "تحديد الهدف اليومي مباشرة: اختر بين المستويات الجاهزة (بسيط، قياسي، نشط، مكثف) أو أي رقم مخصص بين 1 و50 كلمة يومياً.",
        ],
      },
      improvements: {
        en: [
          "Smoother Track Setup: Faster onboarding flow when starting new level books and vocabulary lists.",
        ],
        ar: [
          "تهيئة أسرع للمسارات: خطوات أسهل وأوضح لبدء كتب المستويات وقوائم المفردات.",
        ],
      },
    },
  },
  {
    version: "2.0.0",
    date: "2026-05-25",
    tags: [{ en: "Major Release", ar: "تحديث رئيسي", type: "feature" }],
    title: {
      en: "Welcome to ChunkMaster v2!",
      ar: "مرحباً بكم في ChunkMaster الإصدار الثاني!",
    },
    description: {
      en: "A complete rebuild of ChunkMaster powered by modern spaced repetition, level-structured vocabulary books, pronunciation lookup, and bilingual Arabic & English support.",
      ar: "إعادة بناء شاملة لمنصة ChunkMaster مع محرك التكرار المتباعد الذكي، وكتب المستويات، ومراقبة التقدم، ودعم كامل للغتين العربية والإنجليزية.",
    },
    sections: {
      features: {
        en: [
          "Smart Spaced-Repetition Engine (FSRS): Schedules each review at the optimal moment so words stick in long-term memory.",
          "Hear in Context & Activity Heatmaps: Real-context pronunciation lookup paired with weekly and yearly study activity charts.",
        ],
        ar: [
          "محرك التكرار المتباعد الذكي (FSRS): جدولة المراجعات في الوقت المثالي لترسيخ المفردات في الذاكرة طويلة المدى.",
          "السماع في السياق وخرائط النشاط: الاستماع لنطق الكلمات مع خرائط حرارية أسبوعية وسنوية لمتابعة التزامك.",
        ],
      },
      improvements: {
        en: [
          "Full Bilingual Interface: Seamless Arabic and English support paired with level-organized progress books.",
        ],
        ar: [
          "واجهة ثنائية اللغة بالكامل: دعم متكامل للعربية والإنجليزية مع كتب تقدم مرتبة حسب المستوى.",
        ],
      },
    },
  },
];

/**
 * Curated bilingual titles & descriptions for dates that received multiple updates.
 * Any future same-day releases without an explicit entry still merge automatically.
 */
export const dailyReleaseSummaries: Record<string, DailySummaryOverride> = {
  "2026-12-29": {
    title: {
      en: "The Great Gatsby audiobook, exact dictionary links, and balanced listening quizzes",
      ar: "الكتاب الصوتي لغاتسبي العظيم وروابط القاموس الدقيقة واختبارات الاستماع المتوازنة",
    },
    description: {
      en: "Listen to all 9 chapters of The Great Gatsby in our first complete B2 novel audiobook, open exact word definitions directly from dictionary links, practice with varied listening quiz answer orders, and enjoy smoother mobile layouts.",
      ar: "استمع إلى الفصول الـ 9 كاملة من رواية غاتسبي العظيم في أول كتاب صوتي كامل لمستوى B2، وافتح معنى الكلمة مباشرة من روابط القاموس، وتدرّب على اختبارات الاستماع بترتيب متجدد للاختيارات مع تحسينات على الشاشات الصغيرة.",
    },
  },
  "2026-12-27": {
    title: {
      en: "Royal Blue redesign, two novel audiobooks, and Cold Files Episode 2",
      ar: "هوية زرقاء جديدة وكتابان صوتيان والحلقة الثانية من ملفات غامضة",
    },
    description: {
      en: "ChunkMaster moves from purple to a fresh royal blue and sky palette across the app, icons, and podcast player—plus complete narrated editions of Dr. Jekyll and Mr. Hyde and New City, New Start alongside The Mystery of D.B. Cooper.",
      ar: "انتقلت ChunkMaster من الموف إلى هوية أزرق ملكي وسماوي جديدة في التطبيق والأيقونات ومشغّل البودكاست، إلى جانب نسختين صوتيتين كاملتين لروايتي دكتور جيكل والسيد هايد ومدينة جديدة، بداية جديدة، والحلقة الثانية من ملفات غامضة «لغز دي بي كوبر».",
    },
  },
  "2026-12-26": {
    title: {
      en: "34 works to read and six new exam conversations",
      ar: "34 عملاً للقراءة وستة حوارات جديدة للاختبارات",
    },
    description: {
      en: "Read 15 new novels or listen to 19 narrated works. In the level test, follow conversations between adults and children and answer three questions per recording.",
      ar: "اقرأ 15 رواية جديدة أو استمع إلى 19 عملاً مسجّلًا. وفي اختبار المستوى، تابع حوارات الكبار والأطفال وأجب عن ثلاثة أسئلة لكل تسجيل.",
    },
  },
  "2026-12-25": {
    title: {
      en: "Faster Caching & Lighter Covers, Single-Sentence Shadowing Sync, Placement Audio, 60 Scenes, Podcasts, US/UK Accents & 96 Listening Lessons",
      ar: "سرعة أعلى وأغلفة أخف، ترجمات شادوينج بجملة واحدة، صوت استوديو لاختبار المستوى، 60 مشهداً، بودكاست، لهجتا US/UK و96 درس استماع",
    },
    description: {
      en: "Nine major upgrades in one day: static page delivery, smarter asset caching, and 94% lighter covers; 1,002 crisp single-sentence Shadowing subtitles across 60 scenes; Placement Test studio audio with Live Speaker Stage; Podcasts with dark wave player and CC script; US/UK accents on every Listen button; word type badges; complete Guided Listening (96 lessons); and a modernized Add/Edit Flashcard form.",
      ar: "تسع ترقيات كبرى في يوم واحد: صفحات ثابتة وتخزين مؤقت أذكى وأغلفة أخف بنسبة 94%؛ وضبط جميع مشاهد الشادوينج الـ 60 إلى 1,002 جملة واحدة قصيرة؛ وصوت استوديو مع منصة المتحدث لاختبار تحديد المستوى؛ وإطلاق البودكاست؛ ولهجتي US/UK لكل زر استماع؛ وشارات نوع الكلمة؛ واكتمال الاستماع المتدرج (96 درساً)؛ وتطوير صفحة إضافة وتعديل البطاقات.",
    },
  },
  "2026-12-23": {
    title: {
      en: "Sentence-by-Sentence Shadowing Sync, Redesigned Grammar in Context, Faster Mobile, Better Privacy & Cleaner Arabic Meanings",
      ar: "مزامنة الشادوينج جملة بجملة، تطوير نافذة القواعد، أداء أسرع، خصوصية أعلى ومعاني عربية أنقى",
    },
    description: {
      en: "A big polish day across core learning, speed, and privacy: all 40 Shadowing scenes were re-timed into crisp single-speaker lines with speaker badges and a collapsible transcript; Guided Listening Check Grammar got a full visual redesign; smarter caching makes mobile browsing lighter; session-recording tracking was removed; and Shadowing card saving now separates English and Arabic meanings behind the globe button while Arabic translations stay pure Arabic.",
      ar: "يوم تحسينات كبير في التعلم والسرعة والخصوصية: إعادة تقطيع ومزامنة جميع مشاهد الشادوينج الـ40 لجمل قصيرة لمتكلم واحد مع اسم المتكلم ونص قابل للطي، وإعادة تصميم نافذة القواعد في الاستماع الموجه، وتحسينات التخزين المؤقت لتصفح أسرع، وإزالة أداة تسجيل الجلسات لخصوصية أعلى، مع فصل المعنى الإنجليزي عن العربي عند حفظ بطاقات الشادوينج وإبقاء الترجمة العربية خالصة.",
    },
  },
  "2026-12-19": {
    title: {
      en: "Colorful 3D Course Icons, Level-Separated Course Pages & 8 New Profile Avatars",
      ar: "أيقونات ملونة للكورسات وصفحات مفصولة بالمستوى و8 صور رمزية جديدة للملف الشخصي",
    },
    description: {
      en: "Three updates in one day: every course now wears a vibrant illustrated 3D-style icon across the Level Hub, navigation, and course pages; all four course pages separate content by A1, A2, B1, and B2 with a clear level picker; and Settings offers 8 more ready-made profile avatars.",
      ar: "ثلاثة تحديثات في يوم واحد: كل كورس أصبح بأيقونة ملونة ثلاثية الأبعاد في مركز المستويات والقوائم وصفحات الكورسات، وصفحات الكورسات الأربعة تفصل المحتوى حسب A1 وA2 وB1 وB2 باختيار مستوى واضح، مع 8 صور رمزية جاهزة إضافية في الإعدادات.",
    },
  },
  "2026-12-13": {
    title: {
      en: "Learn by Specialty, Reading Quizzes, Smart Review Modes & Mobile Arabic Fit",
      ar: "تعلّم بالتخصص، اختبارات القراءة، أوضاع المراجعة المطوّرة وإصلاح أبعاد الموبايل",
    },
    description: {
      en: "A major upgrade across learning and mobile polish: learn words across 10 career fields, take 80% reading comprehension quizzes, enjoy 4 simplified review methods with toggleable Arabic hints, and browse cleanly across every mobile screen size without the legacy tour clutter.",
      ar: "ترقية شاملة للمذاكرة وتجربة الهاتف: تعلّم الكلمات داخل 10 مجالات عمل، واختبر فهمك في القراءة بنسبة 80%، واستمتع بـ 4 أنماط مراجعة مع إظهار التلميح العربي عند الحاجة وتجربة هاتف متزنة تماماً في العربية والإنجليزية بدون الجولة التعليمية.",
    },
  },
  "2026-12-08": {
    title: {
      en: "English-First Experience, Header Language Switcher & AI Upgrades",
      ar: "فتح المنصة بالإنجليزية افتراضياً، مبدّل لغة فوري في الأعلى وتحسينات الذكاء الاصطناعي",
    },
    description: {
      en: "Combined today's two updates: new visitors now start in English with a quick EN/AR switcher right in the top bar, while AI explanations, translations, flashcard autofill, and exam grading run faster with higher capacity and smoother reliability.",
      ar: "تحديثان في يوم واحد: تبدأ المنصة الآن بالإنجليزية افتراضياً مع زر EN/AR في الشريط العلوي للتبديل الفوري إلى العربية، مع ترقية شروحات الذكاء الاصطناعي والترجمة وتعبئة البطاقات وتصحيح الاختبارات بسرعة واستقرار أكبر.",
    },
  },
  "2026-12-06": {
    title: {
      en: "Complete A1 Listening Course (24 Lessons), Full Arabic Dictionary & 20 Learning Guides",
      ar: "اكتمال استماع المستوى المبتدئ (24 درساً)، تغطية عربية كاملة للقاموس و20 دليلاً تعليمياً",
    },
    description: {
      en: "A landmark day completing all 24 Beginner (A1) Guided Listening dialogues (48 total lessons), adding verified Arabic meanings across all 5,200 dictionary words, upgrading 90 word comparisons, expanding the blog to 20 guides, and launching About, Contact, Privacy, and Terms pages.",
      ar: "يوم حافل بالإنجازات: اكتمل كورس الاستماع لمستوى المبتدئ A1 بالكامل (24 درساً ليصل الإجمالي إلى 48 درساً)، واكتملت المعاني العربية لـ 5,200 مصطلح في القاموس، مع تطوير 90 صفحة مقارنة وتوسيع المدونة إلى 20 دليلاً وإطلاق صفحات من نحن وتواصل معنا والخصوصية والشروط.",
    },
  },
  "2026-12-05": {
    title: {
      en: "Upgraded Book Audio Player, Quiz-First Listening Unlock & Faster Dictionary Browsing",
      ar: "تطوير مشغل صوت الكتب، فتح مراجعة الاستماع بعد المحاولة وتسريع القاموس",
    },
    description: {
      en: "Pause and resume book reading from any paragraph, see Listening grammar topics immediately with notes unlocking right after your first quiz try, enjoy smoother mobile and dark-mode styling, and load dictionary word pages faster.",
      ar: "تحكّم كامل في القراءة الصوتية للكتب من أي فقرة، وعرض عناوين القواعد في الاستماع مع فتح الشرح والنص فور المحاولة الأولى للاختبار، وتجربة أنعم على الموبايل والوضع الداكن، مع تصفح وبحث أسرع في القاموس.",
    },
  },
  "2026-11-27": {
    title: {
      en: "A1–B2 Level Hub, 4 Structured Courses, Weekly Exam, Level Gating & Listening Study Tools",
      ar: "مركز المستويات A1–B2، أربعة كورسات متكاملة، الاختبار الأسبوعي، وتدرج المستويات",
    },
    description: {
      en: "Three major updates unified into one milestone: launched the A1–B2 Home hub across Vocabulary, Guided Listening, Reading, and Shadowing with a Weekly Personalized Exam and Quick Dictionary search, introduced step-by-step level unlocking and anti-skip first practice, and added sentence saving plus English grammar notes.",
      ar: "ثلاثة تحديثات كبرى في يوم واحد: إطلاق مركز المستويات A1–B2 عبر الكورسات الأربعة والاختبار الأسبوعي والبحث السريع، وتنظيم التدرج بين المستويات ومنع القفز في أول مشاهدة مع احتساب التقدم السابق 100%، بالإضافة إلى حفظ الجمل والشروحات الإنجليزية المبسطة.",
    },
  },
  "2026-11-24": {
    title: {
      en: "13 Graded Books, 16 Shadowing Scenes, 90 Word Comparisons, Guest Placement & Shareable Certificates",
      ar: "13 كتاباً جديداً، 16 مشهد شادوينج، 90 مقارنة، اختبار المستوى للزوار والشهادات",
    },
    description: {
      en: "Four packed releases expanding the Reading Library to 31 books and Shadowing to 36 clips, growing study guides to 16 articles and 90 word comparisons, opening the 35-question Placement Test to visitors, and launching shareable certificates in a fresh Light Mode app design.",
      ar: "أربعة تحديثات شاملة وسّعت مكتبة القراءة إلى 31 عملاً والترديد الصوتي إلى 36 مشهداً، وأضافت 10 أدلة دراسية و90 مقارنة كلمات، وأتاحت اختبار تحديد المستوى للزوار مجاناً مع الشهادات القابلة للمشاركة وتجديد واجهة التطبيق بالمظهر المضيء.",
    },
  },
  "2026-11-13": {
    title: {
      en: "Neural Voice, Reverse Recall, Undo Review & 8 Career Topic Dictionaries",
      ar: "النطق العصبي، الاسترجاع العكسي، التراجع عن التقييم والقواميس التخصصية الثمانية",
    },
    description: {
      en: "Upgraded study sessions with natural male and female neural voices, Reverse Recall and Rescue modes, Ctrl+Z undo, and smart spelling hiding—alongside 8 public career topic dictionaries, richer bilingual word pages, and 30 word comparisons.",
      ar: "ترقية شاملة لجلسات المذاكرة بالنطق العصبي البشري وأوضاع الاسترجاع العكسي والإنقاذ والتراجع Ctrl+Z، بالتوازي مع إطلاق القواميس التخصصية الثمانية الغنية بالمعاني العربية و30 مقارنة لغوية.",
    },
  },
  "2026-06-06": {
    title: {
      en: "Books & Articles Reading Library, Smart Selection & More Reliable AI Assistant",
      ar: "إطلاق مكتبة الكتب والمقالات، التحديد الذكي واستقرار أكبر للمساعد الذكي",
    },
    description: {
      en: "Launched the interactive Reading Library with graded novels, 1-tap word lookup, and mobile Smart Selection, paired with faster, more reliable AI explanations and flashcard auto-fill.",
      ar: "إطلاق مكتبة القراءة التفاعلية للروايات والمقالات المتدرجة مع الترجمة بالضغط والتحديد الذكي على الهواتف، بالتزامن مع تحسين سرعة واستقرار استجابات المساعد الذكي.",
    },
  },
  "2026-05-30": {
    title: {
      en: "Custom Daily Word Targets & Safe Study Progress Reset",
      ar: "تحديد الهدف اليومي للكلمات وإعادة ضبط التقدم بأمان",
    },
    description: {
      en: "Choose your comfortable daily pace from 1 to 50 words right when starting any vocabulary book, and safely reset study progress anytime from Settings with double confirmation.",
      ar: "اختر عدد الكلمات اليومي المناسب لك من 1 إلى 50 كلمة فور بدء أي كتاب، مع خيار آمن في الإعدادات لإعادة ضبط تقدمك الدراسي والبدء من جديد بتأكيد مزدوج.",
    },
  },
};
