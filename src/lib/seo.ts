export const SITE_NAME = "ChunkMaster";
export const DEFAULT_SITE_URL = "https://chunkmaster-v2.vercel.app";

export const SITE_DESCRIPTION =
  "ChunkMaster is a free web app for learning and remembering English vocabulary with FSRS spaced repetition, CEFR level placement & track exams, animation shadowing, CEFR & Essential word lists, a public dictionary, and reading practice.";

export const SITE_KEYWORDS = [
  "ChunkMaster",
  "English vocabulary app",
  "FSRS spaced repetition",
  "spaced repetition flashcards",
  "CEFR English word lists",
  "Core Essential English Words",
  "English dictionary with examples",
  "English reading practice",
  "English animation shadowing",
  "CEFR English placement test",
  "Neural TTS English pronunciation",
  "Legal English vocabulary",
  "Business English chunks",
  "حفظ كلمات انجليزي",
  "تعلم الإنجليزية",
  "تكرار متباعد",
] as const;

export const PUBLIC_LLM_REFERENCE_PATHS = [
  "/",
  "/tests",
  "/practice/shadowing",
  "/listening",
  "/vocabulary",
  "/journey",
  "/dictionary",
  "/reading",
  "/blog",
  "/whats-new",
  "/about",
  "/contact",
  "/privacy",
  "/terms",
  "/feed.xml",
  "/llms.txt",
  "/llms-full.txt",
] as const;

export const NON_INDEXABLE_PATHS = [
  "/api/",
  "/dashboard",
  "/register",
  "/study",
  "/cards",
  "/settings",
  "/login",
  "/tests/report/",
] as const;

export const AI_SEARCH_USER_AGENTS = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "PerplexityBot",
  "Perplexity-User",
  "Claude-Web",
  "Google-Extended",
  "Applebot-Extended",
  "DuckAssistBot",
  "YouBot",
] as const;

export const AI_TRAINING_USER_AGENTS = [
  "GPTBot",
  "ClaudeBot",
  "anthropic-ai",
  "Amazonbot",
  "amzn-searchbot",
  "GoogleOther",
  "meta-webindexer",
  "Meta-ExternalAgent",
  "Meta-ExternalFetcher",
  "ExaSearchBot",
  "Bytespider",
  "CCBot",
] as const;

export const AI_CRAWLER_USER_AGENTS = [
  ...AI_SEARCH_USER_AGENTS,
  ...AI_TRAINING_USER_AGENTS,
] as const;

function normalizeOriginUrl(raw: string) {
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  return withScheme.replace(/\/+$/, "");
}

export function getSiteUrl() {
  const publicUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const productionUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  const vercelUrl = process.env.VERCEL_URL?.trim();
  const rawUrl = publicUrl || productionUrl || vercelUrl || DEFAULT_SITE_URL;

  return normalizeOriginUrl(rawUrl);
}

export function absoluteUrl(path = "/", siteUrl = getSiteUrl()) {
  if (/^https?:\/\//i.test(path)) return path.replace(/\/+$/, "");
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${siteUrl}${normalizedPath}`;
}

export function serializeJsonLd(value: unknown) {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function buildSiteJsonLd(siteUrl = getSiteUrl()) {
  const rootUrl = absoluteUrl("/", siteUrl);
  const organizationId = `${siteUrl}/#organization`;
  const websiteId = `${siteUrl}/#website`;
  const webappId = `${siteUrl}/#webapp`;
  const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim();

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": organizationId,
        name: SITE_NAME,
        url: rootUrl,
        description: SITE_DESCRIPTION,
        logo: {
          "@type": "ImageObject",
          url: absoluteUrl("/pwa/icon-512.png", siteUrl),
          width: 512,
          height: 512,
        },
        address: {
          "@type": "PostalAddress",
          addressLocality: "Cairo",
          addressCountry: "EG",
        },
        knowsAbout: [
          "English vocabulary",
          "FSRS spaced repetition",
          "CEFR A1-B2 assessment",
          "English pronunciation",
          "Legal English",
          "Business English",
          "Arabic-to-English language learning",
        ],
        contactPoint: {
          "@type": "ContactPoint",
          contactType: "customer support",
          url: absoluteUrl("/contact", siteUrl),
          availableLanguage: ["English", "Arabic"],
          ...(supportEmail ? { email: supportEmail } : {}),
        },
      },
      {
        "@type": "WebSite",
        "@id": websiteId,
        name: SITE_NAME,
        alternateName: ["Chunk Master", "ChunkMaster English"],
        url: rootUrl,
        inLanguage: ["en", "ar"],
        publisher: {
          "@id": organizationId,
        },
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: absoluteUrl("/dictionary/{search_term_string}", siteUrl),
          },
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "WebApplication",
        "@id": webappId,
        name: SITE_NAME,
        applicationCategory: "EducationalApplication",
        operatingSystem: "Web",
        url: rootUrl,
        description: SITE_DESCRIPTION,
        isAccessibleForFree: true,
        inLanguage: ["en", "ar"],
        publisher: {
          "@id": organizationId,
        },
        featureList: [
          "FSRS spaced repetition flashcards with 4 Review Methods (Flashcard, Dictation, Meaning-to-Word, and Mix), Rescue Mode, and Ctrl+Z undo",
          "Learn by Specialty AI tutor across 10 workplace domains (Legal, Accounting, Customer Service, Medicine, Tech, Marketing, HR, Business, Tourism, Academic)",
          "Free CEFR Level Placement Test (A1–B2) and 14 Book & Specialized Track Exams",
          "60 Shadowing scenes (movies, TV series, and animation) with toggleable Off, English, and Arabic subtitles",
          "96 Guided Listening MP3 dialogues (A1–B2) with Grammar in Context notes and 80%+ quizzes",
          "Gemini 3.8 Flash Neural TTS pronunciation with slow 0.8x playback and offline audio caching",
          "5,200+ curated bilingual dictionary entries (3,600 Core Essential Words across Books 1–6 + 1,600 Specialized Career Terms across 8 tracks)",
          "34 graded reading novels, short stories, and articles with interactive lookup, >= 80% comprehension quizzes, and studio audio on 22 recorded works",
        ],
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
      },
    ],
  };
}
