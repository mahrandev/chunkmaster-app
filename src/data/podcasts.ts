export type PodcastAccent = "US" | "UK" | "AU" | "CA" | "MIXED";
export type PodcastLevel = "A2" | "B1" | "B2";
export type PodcastShowId = "mind-traps" | "cold-files";

export interface PodcastShowMeta {
  id: PodcastShowId;
  titleEn: string;
  titleAr: string;
  taglineEn: string;
  taglineAr: string;
  descriptionEn: string;
  descriptionAr: string;
  categoryEn: string;
  categoryAr: string;
  narratorName: string;
  narratorBioEn: string;
  narratorBioAr: string;
  accent: PodcastAccent;
  levelRange: string;
  formatStyleEn: string;
  formatStyleAr: string;
  coverImage: string;
  accentGradient: string;
  upcomingTitleEn?: string;
  upcomingTitleAr?: string;
}

export interface PodcastEpisodeMeta {
  slug: string;
  showId: PodcastShowId;
  episodeNumber: number;
  titleEn: string;
  titleAr: string;
  descriptionEn: string;
  descriptionAr: string;
  topicEn: string;
  topicAr: string;
  accent: PodcastAccent;
  level: PodcastLevel;
  narratorName: string;
  durationSec: number;
  fileSizeBytes: number;
  /** Local `/audio/podcasts/...` path or external `https://...` R2 / HF CDN URL. */
  audioUrl: string;
  coverImage?: string;
  downloadFilename: string;
  publishedAt: string;
}

export const PODCAST_SHOWS: readonly PodcastShowMeta[] = [
  {
    id: "mind-traps",
    titleEn: "Mind Traps",
    titleAr: "خدع العقل",
    taglineEn: "How your own brain quietly bends memory, judgment, and belief.",
    taglineAr: "كيف يعيد عقلك بهدوء تشكيل الذاكرة والحكم والقناعات.",
    descriptionEn:
      "Calm, gripping single-narrator documentaries exploring true psychology stories and the hidden glitches inside human memory.",
    descriptionAr:
      "وثائقيات هادئة ومشوّقة بصوت راوٍ واحد تستكشف قصصاً حقيقية في علم النفس وثغرات الذاكرة البشرية.",
    categoryEn: "Psychology & True Stories",
    categoryAr: "علم النفس وقصص حقيقية",
    narratorName: "Enzo",
    narratorBioEn: "Crisp, steady General American narrator guiding calm single-voice documentaries.",
    narratorBioAr: "راوٍ أمريكي هادئ وواثق يقود وثائقيات علم النفس بصوت واحد متزن.",
    accent: "US",
    levelRange: "B1–B2",
    formatStyleEn: "Single-Narrator Documentary",
    formatStyleAr: "وثائقي بصوت راوٍ واحد",
    coverImage: "/covers/podcasts/mind-traps.jpg",
    accentGradient: "from-blue-950 via-slate-950 to-sky-950",
  },
  {
    id: "cold-files",
    titleEn: "Cold Files",
    titleAr: "ملفات غامضة",
    taglineEn: "Unsolved investigations, secret ciphers, and human errors from the archives.",
    taglineAr: "تحقيقات لم تُغلق، وشفرات سرية، وأخطاء بشرية من قلب الأرشيف.",
    descriptionEn:
      "Atmospheric neo-noir audio documentaries with natural scene sound effects and subtle transitions built around famous unsolved mysteries.",
    descriptionAr:
      "وثائقيات صوتية غامرة بمؤثرات طبيعية ولمسات انتقالية سينمائية تروي أشهر الألغاز والتحقيقات الغامضة.",
    categoryEn: "Unsolved Mysteries",
    categoryAr: "تحقيقات وملفات غامضة",
    narratorName: "Arthur",
    narratorBioEn: "Deep, authoritative British narrator leading immersive investigative case files.",
    narratorBioAr: "راوٍ بريطاني عميق ورزين يقود ملفات التحقيق الغامضة بأسلوب سينمائي.",
    accent: "UK",
    levelRange: "B1–B2",
    formatStyleEn: "Immersive Audio Documentary",
    formatStyleAr: "وثائقي صوتي غامر",
    coverImage: "/covers/podcasts/cold-files.jpg",
    accentGradient: "from-rose-950 via-zinc-950 to-slate-950",
  },
] as const;

export const PODCAST_EPISODES: readonly PodcastEpisodeMeta[] = [
  {
    slug: "why-your-memory-tricks-you",
    showId: "mind-traps",
    episodeNumber: 1,
    titleEn: "Why Your Memory Tricks You",
    titleAr: "لماذا تخدعك ذاكرتك؟",
    descriptionEn:
      "A gripping true story about Jennifer Thompson and Ronald Cotton that reveals how confident eyewitness memories can quietly rewrite the truth.",
    descriptionAr:
      "قصة حقيقية مشوّقة عن جينيفر طومسون ورونالد كوتون تكشف كيف يمكن للذاكرة الواثقة أن تعيد كتابة الحقيقة دون أن نشعر.",
    topicEn: "Psychology & True Story",
    topicAr: "علم النفس وقصة حقيقية",
    accent: "US",
    level: "B1",
    narratorName: "Enzo",
    durationSec: 1670,
    fileSizeBytes: 6949732,
    audioUrl: "/audio/podcasts/why-your-memory-tricks-you.m4a",
    coverImage: "/covers/podcasts/why-your-memory-tricks-you.jpg",
    downloadFilename: "Why_Your_Memory_Tricks_You_ChunkMaster.m4a",
    publishedAt: "2026-12-25",
  },
  {
    slug: "the-zodiac-cipher",
    showId: "cold-files",
    episodeNumber: 1,
    titleEn: "The Zodiac Cipher",
    titleAr: "شيفرة زودياك",
    descriptionEn:
      "A midnight police call, front-page secret ciphers, a missed streetlamp encounter, and the 51-year codebreaking hunt behind California's most haunting unsolved mystery.",
    descriptionAr:
      "مكالمة شرطة بعد منتصف الليل، وشفرات سرية على الصفحات الأولى، وخطأ لاسلكي قاتل، ومطاردة استمرت 51 عاماً لفك أشهر ألغاز كاليفورنيا الغامضة.",
    topicEn: "Unsolved Mystery & Ciphers",
    topicAr: "لغز غامض وشفرات",
    accent: "UK",
    level: "B1",
    narratorName: "Arthur",
    durationSec: 1640,
    fileSizeBytes: 6826715,
    audioUrl: "/audio/podcasts/the-zodiac-cipher.m4a",
    coverImage: "/covers/podcasts/the-zodiac-cipher.jpg",
    downloadFilename: "The_Zodiac_Cipher_ChunkMaster.m4a",
    publishedAt: "2026-12-25",
  },
  {
    slug: "the-mandela-effect",
    showId: "mind-traps",
    episodeNumber: 2,
    titleEn: "The Mandela Effect",
    titleAr: "تأثير مانديلا",
    descriptionEn:
      "Why millions of strangers who have never met share the exact same false memories—from Nelson Mandela and the Monopoly Man to the science of cognitive schemas and online echo chambers.",
    descriptionAr:
      "لماذا يشترك ملايين الغرباء حول العالم في نفس الذكريات الزائفة بالضبط — من نيلسون مانديلا ورجل المونوبولي إلى علم القوالب الذهنية وغرف الصدى على الإنترنت.",
    topicEn: "Psychology & Collective Memory",
    topicAr: "علم النفس والذاكرة الجماعية",
    accent: "US",
    level: "B1",
    narratorName: "Enzo",
    durationSec: 585,
    fileSizeBytes: 2437596,
    audioUrl: "/audio/podcasts/the-mandela-effect.m4a",
    coverImage: "/covers/podcasts/the-mandela-effect.jpg",
    downloadFilename: "The_Mandela_Effect_ChunkMaster.m4a",
    publishedAt: "2026-12-25",
  },
  {
    slug: "the-mystery-of-db-cooper",
    showId: "cold-files",
    episodeNumber: 2,
    titleEn: "The Mystery of D.B. Cooper",
    titleAr: "لغز دي بي كوبر",
    descriptionEn:
      "On a rainy Thanksgiving Eve in 1971, a polite stranger in dark sunglasses hijacked Flight 305, collected $200,000, and stepped off a Boeing 727 into a freezing storm—leaving behind only a clip-on tie and America's sole unsolved skyjacking.",
    descriptionAr:
      "في ليلة ممطرة عشية عيد الشكر عام 1971، اختطف غريب مهذّب يرتدي نظارة شمسية داكنة الرحلة 305، وحصل على 200 ألف دولار ثم قفز من طائرة بوينغ 727 إلى قلب عاصفة متجمّدة — تاركاً وراءه ربطة عنق وأشهر لغز اختطاف جوي لم يُحل في تاريخ أمريكا.",
    topicEn: "Unsolved Skyjacking & Forensics",
    topicAr: "اختطاف جوي غامض وأدلة جنائية",
    accent: "UK",
    level: "B1",
    narratorName: "Arthur",
    durationSec: 1728,
    fileSizeBytes: 7187657,
    audioUrl: "/audio/podcasts/the-mystery-of-db-cooper.m4a",
    coverImage: "/covers/podcasts/the-mystery-of-db-cooper.jpg",
    downloadFilename: "The_Mystery_of_DB_Cooper_ChunkMaster.m4a",
    publishedAt: "2026-12-27",
  },
] as const;

export function getPodcastShowById(
  id: PodcastShowId
): PodcastShowMeta | undefined {
  if (!id) return undefined;
  return PODCAST_SHOWS.find((show) => show.id === id);
}

export function getPodcastEpisodesByShow(
  showId: PodcastShowId
): PodcastEpisodeMeta[] {
  return PODCAST_EPISODES.filter((ep) => ep.showId === showId);
}

export function getPodcastEpisodeBySlug(
  slug: string
): PodcastEpisodeMeta | undefined {
  if (!slug) return undefined;
  return PODCAST_EPISODES.find((ep) => ep.slug === slug);
}
