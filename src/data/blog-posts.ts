export interface BlogFaqItem {
  q: string;
  a: string;
}

export interface BlogPost {
  slug: string;
  title: string;
  description: string;
  date: string;
  author: string;
  category: string;
  readTime: string;
  lang?: "en" | "ar";
  dir?: "ltr" | "rtl";
  ogTitleEn?: string;
  ogSubtitleEn?: string;
  faqs?: BlogFaqItem[];
}

export const blogPosts: BlogPost[] = [
  {
    slug: "best-spaced-repetition-apps-for-arabic-learners-2026",
    title: "أفضل تطبيقات حفظ الكلمات الإنجليزية بالتكرار المتباعد للعرب (مقارنة 2026)",
    description:
      "مقارنة موضوعية بين ChunkMaster وAnki وQuizlet وMemrise للمتعلم العربي من حيث خوارزمية FSRS، الترجمة العربية، النطق العصبي، واختبارات CEFR.",
    date: "2026-12-06",
    author: "فريق التحرير العلمي — ChunkMaster",
    category: "مقارنات التطبيقات",
    readTime: "9 دقائق قراءة",
    lang: "ar",
    dir: "rtl",
    ogTitleEn: "Best Spaced Repetition Apps for Arabic Learners (2026)",
    ogSubtitleEn:
      "Objective comparison of ChunkMaster, Anki, Quizlet, and Memrise across FSRS, Arabic RTL, Neural TTS, and price.",
    faqs: [
      {
        q: "ما أفضل تطبيق مجاني لحفظ الكلمات الإنجليزية بالتكرار المتباعد للعرب في 2026؟",
        a: "يتميز ChunkMaster بأنه يجمع مجاناً بين خوارزمية FSRS الجاهزة بدون إعداد، والمناهج المرتبة (3,600 كلمة أساسية و8 مسارات مهنية بإجمالي 5,200 مصطلح)، والترجمة العربية الدقيقة، والنطق العصبي Gemini Neural TTS، وواجهة RTL كاملة من المتصفح فوراً.",
      },
      {
        q: "هل Anki أفضل أم ChunkMaster للمتعلم العربي؟",
        a: "Anki ممتاز لمن يحب بناء بطاقات طبية أو مخصصة بالكامل وتثبيت إضافات يدوياً، لكن ChunkMaster يوفر لك منهج الإنجليزية الكامل جاهزاً بالعربية والنطق والاختبارات من الدقيقة الأولى مجاناً.",
      },
      {
        q: "هل أحتاج لاشتراك مدفوع في Quizlet أو Memrise للحصول على مراجعة ذكية؟",
        a: "نعم، تضع معظم المنصات التجارية أوضاع الاختبار المتقدمة والإزالة الكاملة للقيود خلف اشتراكات شهرية، بينما يقدم ChunkMaster خوارزمية FSRS ومناهج A1–B2 مجاناً.",
      },
    ],
  },
  {
    slug: "call-center-english-interview-questions-answers",
    title: "أهم 30 سؤال إنترفيو كول سنتر بالإنجليزي وإجاباتها النموذجية (2026)",
    description:
      "دليل عملي لأسئلة مقابلات الكول سنتر وخدمة العملاء بالإنجليزية في مصر والخليج: أسئلة التعريف بالنفس، حل المشكلات، والـ Roleplay مع إجابات جاهزة.",
    date: "2026-12-06",
    author: "فريق التحرير العلمي — ChunkMaster",
    category: "إنجليزي الوظائف",
    readTime: "10 دقائق قراءة",
    lang: "ar",
    dir: "rtl",
    ogTitleEn: "Top 30 Call Center English Interview Questions & Answers",
    ogSubtitleEn:
      "Model B2 answers, de-escalation roleplay scripts, and pronunciation drills for English customer support interviews.",
    faqs: [
      {
        q: "ما الأسئلة المضمونة في كل إنترفيو كول سنتر بالإنجليزي؟",
        a: "يتكرر دائماً: Tell me about yourself، ولماذا تركت عملك السابق أو تريد العمل معنا، وسؤال التحدث لمدة دقيقة عن موضوع عام (1-minute topic) لقياس الطلاقة، ومشهد تمثيل دور عميل غاضب (Angry Customer Roleplay).",
      },
      {
        q: "كيف أرفع مستواي إلى B2 قبل التقديم لشركات الكول سنتر؟",
        a: "ابدأ باختبار تحديد المستوى في ChunkMaster لتحديد فجوتك، ثم ركّز على مسار خدمة العملاء (200 تعبير)، و15 دقيقة يومياً في الاستماع المتدرج والشادوينج لضبط النبرة والسرعة.",
      },
      {
        q: "ما الأخطاء التي تسبب الرفض السريع في مقابلة الكول سنتر؟",
        a: "الإجابات المحفوظة بنبرة آلية، التلعثم عند التهدئة مع العميل الغاضب، أخطاء النطق الأساسية، أو استخدام لغة حادة مثل You are wrong بدلاً من عبارات الاحتواء الاحترافية.",
      },
    ],
  },
  {
    slug: "blind-listening-english-practice-guide-a1-b2",
    title: "كيف تطوّر مهارة الاستماع بالإنجليزي من A1 إلى B2 بطريقة الاستماع الأعمى؟",
    description:
      "منهجية عملية لتقوية أذنك في اللغة الإنجليزية من المبتدئ A1 حتى B2 عبر الاستماع الأول بدون نص، ربط القواعد بالسياق، وتدوين التعبيرات الحية.",
    date: "2026-12-06",
    author: "فريق التحرير العلمي — ChunkMaster",
    category: "مهارة الاستماع",
    readTime: "8 دقائق قراءة",
    lang: "ar",
    dir: "rtl",
    ogTitleEn: "Blind Listening English Practice Guide (A1 to B2)",
    ogSubtitleEn:
      "Train your ear with first-listen audio drills, grammar-in-context unlocks, and 80%+ comprehension checks.",
    faqs: [
      {
        q: "ما هو الاستماع الأعمى (Blind Listening) ولماذا هو أفضل من قراءة الترجمة أثناء السماع؟",
        a: "الاستماع الأعمى يعني سماع الحوار أولاً بدون نص أو ترجمة حتى يضطر دماغك لفك رموز الأصوات والربط الصوتي بدلاً من القراءة السهلة، ثم فتح النص لاحقاً لسد الفجوات بدقة.",
      },
      {
        q: "كم دقيقة يومياً تكفي لتحسين الاستماع من A2 إلى B2؟",
        a: "20 دقيقة يومياً (درس واحد في كورس الاستماع المتدرج + 5 دقائق ترديد صوتي Shadowing) تحقق فرقاً ملموساً خلال 4 إلى 6 أسابيع.",
      },
      {
        q: "ماذا أفعل إذا لم أفهم سوى 40% في الاستماع الأول؟",
        a: "هذا طبيعي جداً: بعد تسليم محاولة الاختبار الأولى في كورس الاستماع يُفتح لك النص المزامن مع الترجمة وشرح القاعدة النحوية وأهم التعبيرات، لتستمع مجدداً وتصل لإتقان 80%+.",
      },
    ],
  },
  {
    slug: "best-free-cefr-english-placement-tests-online",
    title: "Best Free CEFR English Placement Tests Online (2026 Comparison)",
    description:
      "Compare top free online CEFR English level tests across skill coverage (Grammar, Reading, Listening, Writing), signup gates, Answer Keys, and certificates.",
    date: "2026-12-06",
    author: "ChunkMaster Editorial Team",
    category: "Assessments",
    readTime: "8 min read",
    lang: "en",
    dir: "ltr",
    ogTitleEn: "Best Free CEFR English Placement Tests Online (2026)",
    ogSubtitleEn:
      "Compare no-signup CEFR tests across 4 skills, AI writing grading, answer keys, and verifiable certificates.",
    faqs: [
      {
        q: "Which free CEFR placement test checks Listening and Writing without forcing signup?",
        a: "ChunkMaster's 35-item CEFR Placement Test (/tests) evaluates Grammar & Vocabulary, Reading, Recorded Conversations, and AI-evaluated Writing (A1–B2) with zero account creation required before seeing your score and 33-question Answer Key.",
      },
      {
        q: "Why do grammar-only level tests overestimate your CEFR score?",
        a: "Multiple-choice grammar tests measure passive recognition, not real-time listening speed or written sentence production. A balanced CEFR placement check needs Listening and Writing alongside Reading and Grammar.",
      },
      {
        q: "Can I get a shareable certificate from a free CEFR test?",
        a: "On ChunkMaster, after taking the placement test as a guest or signed-in user, signing in saves your attempt (+50 XP) and lets you toggle a verifiable public certificate link (/certificate/[token]) or export PNG.",
      },
    ],
  },
  {
    slug: "4000-essential-english-words-arabic-study-plan",
    title: "خطة حفظ 3,600 كلمة إنجليزية أساسية بالكامل من A1 إلى B2 بالتكرار المتباعد",
    description:
      "جدول عملي مجاني لحفظ أهم 3,600 كلمة إنجليزية أساسية عبر 6 كتب و180 وحدة من A1 إلى B2 بالترجمة العربية وخوارزمية FSRS في ChunkMaster.",
    date: "2026-12-06",
    author: "فريق التحرير العلمي — ChunkMaster",
    category: "خطة دراسية",
    readTime: "9 دقائق قراءة",
    lang: "ar",
    dir: "rtl",
    ogTitleEn: "3,600 Core Essential English Words Study Plan (A1-B2)",
    ogSubtitleEn:
      "Complete 6-book, 180-unit roadmap with Arabic meanings, CEFR mapping, and FSRS retention scheduling.",
    faqs: [
      {
        q: "كم من الوقت أحتاج لحفظ منهج الكلمات الأساسية الستة (3,600 كلمة)؟",
        a: "بمعدل وحدة واحدة كل يومين (10–15 كلمة يومياً) مع مراجعات FSRS الذكية (15 دقيقة في اليوم)، يمكنك إنهاء الكتاب الواحد (30 وحدة / 600 كلمة) خلال شهرين، والسلسلة كلها خلال 8–10 أشهر بثبات يتجاوز 90%.",
      },
      {
        q: "هل أبدأ بالكتاب الأول أم أحدد مستواي أولاً؟",
        a: "ننصح بأداء اختبار تحديد المستوى المجاني (CEFR) على صفحة الاختبارات في 10 دقائق؛ إذا كان مستواك B1 أو أعلى يفتح لك البرنامج الكتب والمستويات المطابقة تلقائياً.",
      },
      {
        q: "كيف أختبر نفسي بعد كل وحدة وكل كتاب؟",
        a: "كل وحدة من الوحدات الـ 180 تضم اختباراً سريعاً لقياس الاستيعاب (100% عند 80%+)، كما يوفّر مركز الاختبارات امتحاناً شاملاً لكل كتاب من الكتب الستة.",
      },
    ],
  },
  {
    slug: "call-center-customer-service-english-egypt-guide",
    title: "دليل إنجليزي الكول سنتر وخدمة العملاء: أهم الجمل والتعبيرات للقبول في الإنترفيو",
    description:
      "احفظ أهم 200 جملة وتعبير إنجليزي لوظائف الكول سنتر والدعم الفني وخدمة العملاء بالإنجليزية مع جدول 25 عبارة ذهبية والنطق الصحيح.",
    date: "2026-12-06",
    author: "فريق التحرير العلمي — ChunkMaster",
    category: "إنجليزي الوظائف",
    readTime: "9 دقائق قراءة",
    lang: "ar",
    dir: "rtl",
    ogTitleEn: "Call Center & Customer Service English Guide",
    ogSubtitleEn:
      "25 golden call-center phrases, de-escalation rules, and 200 specialized chunks for bilingual support roles.",
    faqs: [
      {
        q: "ما المستوى المطلوب للقبول في وظائف الكول سنتر بالإنجليزية؟",
        a: "تطلب معظم الحسابات الإنجليزية مستوى B2 في الاستماع والتحدث واللباقة، وتقبل بعض الحسابات مستوى B1+ مع نطق واضح؛ يمكنك قياس مستواك مجاناً عبر اختبار CEFR على ChunkMaster.",
      },
      {
        q: "هل يكفي حفظ كلمات مفردة أم جمل كاملة؟",
        a: "في مكالمات الكول سنتر، الطلاقة تعتمد على القوالب الجاهزة (Chunks) مثل How may I assist you? وI completely understand how frustrating this is لترد بسرعة وثقة دون ترجمة ذهنية.",
      },
      {
        q: "كيف أتدرّب على النطق السليم لمقابلة العمل؟",
        a: "ادمج بين مسار خدمة العملاء في القاموس (200 مصطلح بالمعنى العربي)، والترديد الصوتي في مكتبة Shadowing (60 مشهداً)، ووضع الكتابة والإملاء بنطق 0.8x.",
      },
    ],
  },
  {
    slug: "legal-english-contracts-arabic-guide",
    title: "دليل الإنجليزية القانونية للمحامين وطلاب الحقوق: مصطلحات العقود والمحاكم بالعربي",
    description:
      "أتقن مصطلحات العقود الدولية والتحكيم والقانون التجاري مثل Breach of contract وForce majeure وDue diligence بالشرح العربي والأمثلة.",
    date: "2026-12-06",
    author: "فريق التحرير العلمي — ChunkMaster",
    category: "الإنجليزي القانوني",
    readTime: "9 دقائق قراءة",
    lang: "ar",
    dir: "rtl",
    ogTitleEn: "Legal English & Contracts Guide (AR/EN)",
    ogSubtitleEn:
      "Master 200+ legal collocations from breach of contract and arbitration clauses to due diligence.",
    faqs: [
      {
        q: "لماذا تختلف الإنجليزية القانونية عن الإنجليزية اليومية؟",
        a: "العقود واللوائح تستخدم عبارات ثابتة دقيقة الدلالة مثل Force majeure وIndemnify وPursuant to وShall، والخطأ في فهمها يغير الالتزام القانوني بالكامل.",
      },
      {
        q: "هل يوجد قسم مخصص للقراءة القانونية في ChunkMaster؟",
        a: "نعم، يوفر القارئ التفاعلي كتاب Legal English in Action، إضافة إلى مسار Legal English التخصصي (200 مصطلح بالمعنى العربي) وامتحان مسار قانوني متكامل.",
      },
      {
        q: "هل يمكن حفظ شرح السياق القانوني لكل مصطلح؟",
        a: "نعم، داخل أي بطاقة غير متخصصة يمكنك فتح «تعلّم بالتخصص» واختيار تخصص القانون والعقود (legal) لحفظ الشرح والجمل مباشرة في ملاحظات البطاقة.",
      },
    ],
  },
  {
    slug: "free-cefr-english-level-test-guide",
    title: "اختبار تحديد مستوى الإنجليزية مجاناً (CEFR A1–B2) مع شهادة وتقرير ذكي في 10 دقائق",
    description:
      "اعرف مستواك الحقيقي في القواعد والقراءة والاستماع والكتابة مجاناً بدون تسجيل مسبق، مع جدول درجات CEFR وتصحيح 33 سؤالاً وشهادة قابلة للمشاركة.",
    date: "2026-12-06",
    author: "فريق التقييم اللغوي — ChunkMaster",
    category: "تحديد المستوى",
    readTime: "8 دقائق قراءة",
    lang: "ar",
    dir: "rtl",
    ogTitleEn: "Free 10-Minute CEFR English Level Test (A1-B2)",
    ogSubtitleEn:
      "Assess Grammar, Reading, Recorded Conversations, and AI Writing with Answer Key and no sign-up required.",
    faqs: [
      {
        q: "هل اختبار تحديد المستوى في ChunkMaster مجاني وهل يحتاج تسجيل دخول؟",
        a: "الاختبار العام مجاني بالكامل (35 بنداً) ويمكن لأي زائر خوضه فوراً بدون حساب، وعند ظهور النتيجة يظهر لك مفتاح التصحيح لـ 33 سؤالاً وتقرير الكتابة، ويمكنك تسجيل الدخول لحفظ مستواك والحصول على +50 XP.",
      },
      {
        q: "ما هي مستويات CEFR وكيف تُحسب نتيجتي؟",
        a: "تتدرج في المنصة من A1 (مبتدئ) ثم A2 وB1 وصولاً إلى B2 (فوق المتوسط). لا يكتفي التقييم بالدرجة الكلية بل يوازن بين القواعد والقراءة والاستماع والكتابة لضمان تقييم واقعي.",
      },
      {
        q: "هل يمكنني مشاركة الشهادة على LinkedIn أو WhatsApp؟",
        a: "نعم، بعد حفظ النتيجة في حسابك يمكنك تفعيل رابط الشهادة العام القابل للتحقق (/certificate/[token]) وتحميل صورة الشهادة بصيغة PNG.",
      },
    ],
  },
  {
    slug: "shadowing-technique-english-pronunciation-guide",
    title: "تقنية التظليل (Shadowing): كيف تطوّر نطقك وطلاقتك بالإنجليزية في 30 ثانية يومياً؟",
    description:
      "تعرّف على طريقة Shadowing العملية لتقليد نغمة المتحدث الأصلي وسرعة الكلام من خلال 60 مقطعاً منتقىً بترجمة ذكية وحفظ فوري للكلمات.",
    date: "2026-12-06",
    author: "فريق التحرير العلمي — ChunkMaster",
    category: "النطق والطلاقة",
    readTime: "8 دقائق قراءة",
    lang: "ar",
    dir: "rtl",
    ogTitleEn: "Animation Shadowing Technique for English Fluency",
    ogSubtitleEn:
      "Improve pronunciation, rhythm, and listening in 30-second daily drills across 60 curated scenes.",
    faqs: [
      {
        q: "ما هي الخطوات الثلاث الصحيحة لتطبيق التظليل (Shadowing)؟",
        a: "1) استمع للمقطع بدون ترجمة لفهم السياق، 2) شغّل الترجمة الإنجليزية أو الثنائية وردّد مع الصوت مباشرة بنفس النبرة والإيقاع، 3) احفظ الجمل والعبارات الجديدة في بطاقات المراجعة.",
      },
      {
        q: "لماذا مقاطع الـ 30 ثانية أفضل من مشاهدة أفلام كاملة للتدريب؟",
        a: "المقاطع القصيرة المركزة تتيح لك تكرار الجملة 5 مرات في دقيقتين دون ملل، مما يرسخ الإيقاع الصوتي والتراكيب الطبيعية.",
      },
      {
        q: "هل تدعم مكتبة Shadowing في ChunkMaster إخفاء الترجمة؟",
        a: "نعم، تضم المكتبة 60 مشهداً مختاراً (A1 إلى B2) مع 3 أوضاع عرض للترجمة (مخفية، إنجليزي فقط، إنجليزي + عربي) وزر حفظ الجملة أو تحديد أي عبارة مباشرة.",
      },
    ],
  },
  {
    slug: "chunkmaster-vs-anki-vs-quizlet-comparison",
    title: "ChunkMaster vs Anki vs Quizlet (2026): Best Free FSRS App for English & Arabic Learners",
    description:
      "Honest side-by-side comparison of ChunkMaster, Anki, and Quizlet across FSRS scheduling, Neural TTS audio, Arabic RTL dictionary, CEFR level exams, and price.",
    date: "2026-12-06",
    author: "ChunkMaster Editorial Team",
    category: "Comparisons",
    readTime: "9 min read",
    lang: "en",
    dir: "ltr",
    ogTitleEn: "ChunkMaster vs Anki vs Quizlet (2026 Comparison)",
    ogSubtitleEn:
      "Compare FSRS spaced repetition, Neural TTS, Arabic dictionary, CEFR placement tests, and $0 pricing.",
    faqs: [
      {
        q: "How does ChunkMaster compare to Anki for English learners?",
        a: "Both use modern FSRS spaced repetition, but ChunkMaster ships 3,600 Core Essential Words (CEFR A1–B2), 8 career tracks (1,600 terms), Gemini Neural TTS, 4 Review Methods (Flashcard, Dictation, Meaning-to-Word, Mix), Learn by Specialty AI coaching, and Arabic meanings with zero add-on setup.",
      },
      {
        q: "Why switch from Quizlet to ChunkMaster?",
        a: "Quizlet relies on legacy quiz loops rather than full DSR FSRS modeling and paywalls key study modes, whereas ChunkMaster provides FSRS, Rescue Mode, CEFR placement & track exams, and Neural TTS free.",
      },
      {
        q: "Can I try ChunkMaster without creating an account?",
        a: "Yes. ChunkMaster runs locally in your browser via IndexedDB with zero signup, lets guests take the full 35-item CEFR placement test immediately, and syncs seamlessly if you sign in later.",
      },
    ],
  },
  {
    slug: "business-english-meetings-emails-arabic-guide",
    title: "أهم تعبيرات إنجليزية الأعمال للاجتماعات والإيميلات الرسمية (Business English)",
    description:
      "أبرز التعبيرات الاحترافية المستخدمة في الشركات متعددة الجنسيات للاجتماعات والتقارير وتفويض المهام مع جدول صيغ الإيميلات والمعنى العربي الدقيق.",
    date: "2026-12-06",
    author: "فريق التحرير العلمي — ChunkMaster",
    category: "إنجليزي الأعمال",
    readTime: "8 دقائق قراءة",
    lang: "ar",
    dir: "rtl",
    ogTitleEn: "Business English for Meetings & Emails (AR/EN)",
    ogSubtitleEn:
      "Essential corporate collocations like action plan, touch base, and stakeholder alignment.",
    faqs: [
      {
        q: "ما الفرق بين Business English والإنجليزية العادية في الإيميلات؟",
        a: "الإنجليزية المهنية تعتمد على الاختصار والأدب والوضوح عبر تراكيب متعارف عليها مثل Attached please find وPlease let me know your thoughts وFollow up.",
      },
      {
        q: "كم مصطلحاً في مسار إنجليزية الأعمال على ChunkMaster؟",
        a: "يضم المسار 200 تعبير ومصطلح أساسي مع المعنى العربي الدقيق، والنطق، وأمثلة حقيقية من بيئة العمل، وامتحان تقييم خاص بالمسار.",
      },
      {
        q: "كيف أستخدم وضع الاسترجاع العكسي لإتقان لغة الاجتماعات؟",
        a: "يعرض لك الاسترجاع العكسي الموقف أو المعنى لتستحضر التعبير الإنجليزي بنفسك قبل أن تنطقه في الاجتماع الفعلي.",
      },
    ],
  },
  {
    slug: "tech-it-english-vocabulary-developers-guide",
    title: "دليل الإنجليزية للمبرمجين ومهندسي البرمجيات: مصطلحات Git والإنترفيو التقني",
    description:
      "تعلّم أهم 200 مصطلح وتعبير تقني بالإنجليزية لفهم التوثيق البرمجي والعمل مع فرق عالمية ومناقشة الـ Pull Requests بثقة مع جدول Git وCode Review.",
    date: "2026-12-06",
    author: "فريق التحرير العلمي — ChunkMaster",
    category: "إنجليزي البرمجة",
    readTime: "8 دقائق قراءة",
    lang: "ar",
    dir: "rtl",
    ogTitleEn: "Tech & Software Engineering English Guide",
    ogSubtitleEn:
      "Master 200+ IT & developer terms for code reviews, system architecture, and global tech interviews.",
    faqs: [
      {
        q: "ما أهم المهارات الإنجليزية المطلوبة في شغل السوفتوير ريموتلي؟",
        a: "قراءة التوثيق التقني (Docs)، كتابة مراجعات الكود (Code Reviews) بلطف ووضوح، وشرح قرارات التصميم في اجتماعات الـ Daily Standup.",
      },
      {
        q: "كيف أراجع مصطلحات البرمجة بالإنجليزية دون تشتت؟",
        a: "ابدأ بمسار Technology & IT (200 مصطلح) ثم اختبر إملاء الكلمات ونطقها داخل وضع الكتابة والإملاء في ChunkMaster.",
      },
      {
        q: "هل تتوفر مصطلحات الشبكات وقواعد البيانات والسحابة في المسار التقني؟",
        a: "نعم، يغطي المسار مصطلحات البرمجة مثل pull request وmerge conflict، وقواعد البيانات مثل nosql وcaching، والأمن والشبكات مثل denial of service وserverless.",
      },
    ],
  },
  {
    slug: "medical-english-terms-doctors-nurses-guide",
    title: "أهم المصطلحات الطبية بالإنجليزية للأطباء والتمريض وطلاب الطب مع النطق",
    description:
      "دليل شامل لأبرز 200 مصطلح طبي وتمريضي إنجليزي شائع في المستشفيات والتشخيص والوصفات الطبية مع جدول الترجمة العربية والنطق الصحيح.",
    date: "2026-12-06",
    author: "فريق التحرير العلمي — ChunkMaster",
    category: "الإنجليزي الطبي",
    readTime: "8 دقائق قراءة",
    lang: "ar",
    dir: "rtl",
    ogTitleEn: "Medical & Healthcare English Vocabulary Guide",
    ogSubtitleEn:
      "High-frequency clinical, nursing, diagnostic, and anatomy terms with Arabic meanings and pronunciation.",
    faqs: [
      {
        q: "لماذا يخطئ كثير من طلاب الطب والتمريض في نطق المصطلحات الإنجليزية؟",
        a: "لأن معظم المصطلحات الطبية مشتقة من جذور لاتينية ويونانية تختلف قواعد نطقها عن الكلمات اليومية؛ لذلك يساعد الاستماع المتكرر بالسرعة البطيئة 0.8x على تثبيت النطق.",
      },
      {
        q: "هل توجد بطاقات جاهزة للمصطلحات الطبية في التطبيق؟",
        a: "نعم، يغطي مسار Medicine & Healthcare في القاموس والرحلة التعليمية 200 مصطلح طبي وتمريضي أساسي بالمعنى العربي والأمثلة.",
      },
      {
        q: "ما أهم المصطلحات التمريضية والسريرية التي ينبغي إتقانها أولاً؟",
        a: "ابدأ بمصطلحات الفحص الحيوي والتشخيص مثل blood pressure، diagnosis، prescription، side effects، pathology lab، وadmissions office.",
      },
    ],
  },
  {
    slug: "ielts-job-interview-english-vocabulary-strategy",
    title: "أقوى استراتيجية لحفظ كلمات الآيلتس ومقابلات العمل دون نسيان قبل الامتحان",
    description:
      "خطة 30 يوماً عملية تجمع وضع الاسترجاع العكسي ووضع الإنقاذ (Rescue Mode) والإملاء الذكي لمضاعفة حصيلتك قبل الآيلتس أو الإنترفيو.",
    date: "2026-12-06",
    author: "فريق التحرير العلمي — ChunkMaster",
    category: "استراتيجيات الحفظ",
    readTime: "8 دقائق قراءة",
    lang: "ar",
    dir: "rtl",
    ogTitleEn: "IELTS & Interview English Retention Strategy",
    ogSubtitleEn:
      "30-day plan combining Reverse Recall, Rescue Mode, and Spelling Diffs to retain academic B2 vocabulary.",
    faqs: [
      {
        q: "كيف أمنع أخطاء الإملاء في قسم الكتابة والاستماع في الآيلتس؟",
        a: "تدرّب بوضع الكتابة والإملاء في ChunkMaster؛ لأنه يخفي الكلمة المستهدفة ويسمعك إياها بسرعة 0.8x ثم يلوّن لك الحروف الخاطئة حرفاً بحرف.",
      },
      {
        q: "ما فائدة وضع الإنقاذ (Rescue Mode) قبل الامتحان بأيام؟",
        a: "يجمع لك تلقائياً الكلمات التي نسيتها أكثر من مرة أو ذات الصعوبة العالية لتعالج نقاط ضعفك فقط في وقت قياسي.",
      },
      {
        q: "كيف أتجنب الخلط بين الكلمات المتشابهة في مقال الآيلتس؟",
        a: "راجع قسم المقارنات الـ 90 في القاموس مثل affect مقابل effect وfewer مقابل less وsince مقابل for.",
      },
    ],
  },
  {
    slug: "fsrs-vs-sm2-spaced-repetition",
    title: "FSRS vs SM-2: Why Modern Spaced Repetition Beats Legacy Flashcard Algorithms",
    description:
      "Compare FSRS (Free Spaced Repetition Scheduler) against SM-2 across the DSR memory model, workload reduction, ease-hell prevention, and 90% recall retention.",
    date: "2026-12-06",
    author: "ChunkMaster Editorial Team",
    category: "Algorithms & AI",
    readTime: "8 min read",
    lang: "en",
    dir: "ltr",
    ogTitleEn: "FSRS vs SM-2 Spaced Repetition Algorithms",
    ogSubtitleEn:
      "Deep comparison of DSR memory modeling, ease-hell prevention, and 20-30% review workload reduction.",
    faqs: [
      {
        q: "What is the main difference between FSRS and SM-2?",
        a: "SM-2 relies on a single Ease Factor multiplier that permanently punishes cards after lapses, whereas FSRS tracks Difficulty, Stability, and Retrievability independently to predict forgetting accurately.",
      },
      {
        q: "How many fewer reviews does FSRS need compared to SM-2?",
        a: "At an equivalent 90% target retention rate, FSRS typically schedules 20% to 30% fewer daily reviews by spacing strong memories further apart while catching fragile cards before they lapse.",
      },
      {
        q: "Does ChunkMaster require manual FSRS configuration?",
        a: "No. ChunkMaster runs ts-fsrs automatically at 90% target retention out of the box with Rescue Mode and atomic Ctrl+Z review undo.",
      },
    ],
  },
  {
    slug: "legal-and-business-english-chunks-guide",
    title: "200+ Essential Legal & Business English Chunks for Professionals and Lawyers",
    description:
      "Master high-value Legal English and Business English collocations—from breach of contract and force majeure to action plans and stakeholder alignment.",
    date: "2026-12-06",
    author: "ChunkMaster Editorial Team",
    category: "Career English",
    readTime: "8 min read",
    lang: "en",
    dir: "ltr",
    ogTitleEn: "Essential Legal & Business English Chunks",
    ogSubtitleEn:
      "Reference tables of high-frequency contract clauses, boardroom idioms, and client email collocations.",
    faqs: [
      {
        q: "Why should professionals learn legal and business chunks instead of single words?",
        a: "Contracts and executive emails use fixed collocations such as 'legally binding', 'due diligence', and 'touch base'. Word-for-word translation introduces ambiguity and sounds non-native.",
      },
      {
        q: "How many Legal and Business chunks are free in ChunkMaster?",
        a: "ChunkMaster provides 200 Legal English chunks and 200 Business English chunks with Arabic meanings, examples, and dedicated track exams.",
      },
      {
        q: "Where can I study Legal English phrases with examples and audio?",
        a: "Open the Legal English track (/dictionary/topics/legal-english) or enroll in it inside Career Tracks (/journey) to study 200 legal chunks with Arabic meanings, examples, pronunciation, and FSRS flashcards.",
      },
    ],
  },
  {
    slug: "arabic-guide-spaced-repetition-english-vocabulary",
    title: "الدليل الشامل لحفظ الكلمات والجمل الإنجليزية بالتكرار المتباعد (FSRS) دون نسيان",
    description:
      "كيف تتغلب على منحنى النسيان وتحفظ آلاف الكلمات والتعبيرات الإنجليزية بذكاء باستخدام خوارزمية FSRS، النطق العصبي، والاسترجاع العكسي في ChunkMaster.",
    date: "2026-12-06",
    author: "فريق التحرير العلمي — ChunkMaster",
    category: "دليل التعلم",
    readTime: "8 دقائق قراءة",
    lang: "ar",
    dir: "rtl",
    ogTitleEn: "Complete Arabic Guide to FSRS English Vocabulary Learning",
    ogSubtitleEn:
      "Beat the forgetting curve with FSRS spaced repetition, Reverse Recall, and Gemini Neural TTS.",
    faqs: [
      {
        q: "ما المدة المثالية لمراجعة البطاقات يومياً بالتكرار المتباعد؟",
        a: "الالتزام بـ 10 إلى 15 دقيقة يومياً لمراجعة البطاقات المستحقة أهم بكثير من المذاكرة لساعتين مرة واحدة في الأسبوع؛ لأن FSRS يعتمد على الانتظام في لحظة الاسترجاع الحرجة.",
      },
      {
        q: "هل أضيف كلمات مفردة أم تعبيرات كاملة (Chunks)؟",
        a: "حفظ التعبير الكامل مثل make a decision أو breach of contract مع مثال قصير يضاعف قدرتك على تكوين جمل صحيحة دون ترجمة حرفية.",
      },
      {
        q: "ماذا يحدث لو ضغطت على تقييم خاطئ بالخطأ أثناء المراجعة؟",
        a: "يدعم ChunkMaster التراجع الذري الفوري عبر Ctrl+Z أو زر التراجع لإرجاع جدولة البطاقة والنقاط كما كانت قبل الضغطة الأخيرة.",
      },
    ],
  },
  {
    slug: "spaced-repetition-language-learning",
    title: "The Science of Spaced Repetition in Language Learning",
    description:
      "Understand Ebbinghaus's Forgetting Curve, active recall, desirable difficulty, and how FSRS moves English vocabulary into long-term memory.",
    date: "2026-12-06",
    author: "ChunkMaster Editorial Team",
    category: "Science & Method",
    readTime: "8 min read",
    lang: "en",
    dir: "ltr",
    ogTitleEn: "The Science of Spaced Repetition in Language Learning",
    ogSubtitleEn:
      "How the forgetting curve, active recall, and FSRS turn short-term cramming into 90% long-term recall.",
    faqs: [
      {
        q: "Why does cramming vocabulary fail so quickly?",
        a: "Cramming exploits short-term working memory without triggering retrieval struggle. Without spaced retrieval, retention drops sharply within 24 to 72 hours along the forgetting curve.",
      },
      {
        q: "What retention rate should I target in spaced repetition?",
        a: "A 90% target retention rate (ChunkMaster's FSRS default) balances strong long-term memory with low daily review volume; pushing to 98% multiplies review time unnecessarily.",
      },
      {
        q: "How do Reverse Recall and Writing improve spaced repetition?",
        a: "Passive recognition (English-to-meaning) builds reading speed, whereas Reverse Recall and Writing force productive recall of spelling and phrasing needed for speaking and writing.",
      },
    ],
  },
  {
    slug: "supermemo-2-algorithm-explained",
    title: "Under the Hood: From SM-2 to Modern FSRS Spaced Repetition",
    description:
      "A clear technical walkthrough of SuperMemo-2 (SM-2) formulas, ease factors, why 'ease hell' occurs, and how FSRS solves them in ChunkMaster.",
    date: "2026-12-06",
    author: "ChunkMaster Editorial Team",
    category: "Algorithms",
    readTime: "8 min read",
    lang: "en",
    dir: "ltr",
    ogTitleEn: "From SuperMemo-2 (SM-2) to Modern FSRS Explained",
    ogSubtitleEn:
      "Compare SM-2 Ease Factor math against FSRS Difficulty, Stability, and Retrievability formulas.",
    faqs: [
      {
        q: "How does the classic SM-2 formula calculate intervals?",
        a: "SM-2 sets Interval 1 to 1 day, Interval 2 to 6 days, and multiplies subsequent intervals by an Ease Factor starting at 2.5 and clamped at a minimum of 1.3.",
      },
      {
        q: "What is 'ease hell' in SM-2 flashcards?",
        a: "When you miss a difficult word several times early on, SM-2 permanently lowers its Ease Factor toward 1.3, forcing endless short reviews even after you master the word.",
      },
      {
        q: "How does FSRS avoid SM-2's drawbacks?",
        a: "FSRS separates memory Stability from item Difficulty and models forgetting curves continuously, letting recovered cards expand their intervals naturally.",
      },
    ],
  },
  {
    slug: "mastering-collocations-essential-fluency",
    title: "Mastering Collocations: The Key to Natural English Fluency",
    description:
      "Why learning lexical chunks and collocations beats isolated word lists, with common Arabic-learner mistakes, collocation tables, and FSRS practice tips.",
    date: "2026-12-06",
    author: "ChunkMaster Editorial Team",
    category: "Fluency Tips",
    readTime: "8 min read",
    lang: "en",
    dir: "ltr",
    ogTitleEn: "Mastering English Collocations & Lexical Chunks",
    ogSubtitleEn:
      "Stop translating word-for-word by memorizing verb+noun and business collocations with FSRS.",
    faqs: [
      {
        q: "What is a collocation or lexical chunk in English?",
        a: "A collocation is a natural pairing of words native speakers habitually use together, such as 'make a decision', 'heavy rain', or 'breach of contract', rather than non-idiomatic literal translations.",
      },
      {
        q: "Why do single-word flashcards cause hesitation when speaking?",
        a: "If you memorize 'decision' alone, your brain has to guess the verb ('do' vs 'make') mid-sentence. Storing the full chunk 'make a decision' outputs fluent phrasing in one retrieval step.",
      },
      {
        q: "How can I practice collocations in ChunkMaster?",
        a: "Save phrases directly from Shadowing scenes, Listening transcripts, Graded Reading stories, or the 8 Specialized Career Tracks and drill them with Reverse Recall and Writing modes.",
      },
    ],
  },
];
