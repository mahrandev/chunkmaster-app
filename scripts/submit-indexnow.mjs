import { readFileSync } from "node:fs";
import { join } from "node:path";

function loadDotEnvIntoProcess() {
  for (const file of [".env.local", ".env"]) {
    try {
      const content = readFileSync(join(process.cwd(), file), "utf8");
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) continue;
        const eqIdx = line.indexOf("=");
        if (eqIdx <= 0) continue;
        const key = line.slice(0, eqIdx).trim();
        let value = line.slice(eqIdx + 1).trim();
        if (
          (value.startsWith('"') && value.endsWith('"')) ||
          (value.startsWith("'") && value.endsWith("'"))
        ) {
          value = value.slice(1, -1);
        }
        if (!(key in process.env)) {
          process.env[key] = value;
        }
      }
    } catch {
      // Optional env file
    }
  }
}

function extractBlogSlugs() {
  try {
    const content = readFileSync(
      join(process.cwd(), "src", "data", "blog-posts.ts"),
      "utf8"
    );
    return Array.from(content.matchAll(/slug:\s*"([^"]+)"/g), (m) => `/blog/${m[1]}`);
  } catch {
    return [];
  }
}

function extractComparisonPaths() {
  try {
    const content = readFileSync(
      join(process.cwd(), "src", "lib", "dictionary-comparisons.ts"),
      "utf8"
    );
    const matches = content.matchAll(/w1:\s*"([^"]+)",\s*\r?\n\s*w2:\s*"([^"]+)"/g);
    return Array.from(matches, (m) => `/dictionary/compare/${m[1]}-vs-${m[2]}`);
  } catch {
    return [];
  }
}

function extractListeningPaths() {
  try {
    const content = readFileSync(
      join(process.cwd(), "src", "data", "listening-tracks.ts"),
      "utf8"
    );
    const matches = content.matchAll(/"id":\s*"([^"]+)",\s*\r?\n\s*"level":/g);
    return Array.from(
      matches,
      (m) => `/listening/${encodeURIComponent(m[1])}`
    );
  } catch {
    return [];
  }
}

function extractHiddenReadingIds() {
  try {
    const content = readFileSync(
      join(process.cwd(), "src", "features", "reading", "library-visibility.ts"),
      "utf8"
    );
    const blockMatch = content.match(/HIDDEN_READING_ITEM_IDS\s*=\s*\[([\s\S]*?)\]/);
    if (!blockMatch) return new Set();
    return new Set(
      Array.from(blockMatch[1].matchAll(/"([^"]+)"/g), (m) => m[1])
    );
  } catch {
    return new Set();
  }
}

function extractReadingPaths() {
  try {
    const hiddenIds = extractHiddenReadingIds();
    const content = readFileSync(
      join(process.cwd(), "src", "data", "reading-library.ts"),
      "utf8"
    );
    const matches = content.matchAll(
      /\bid:\s*"([^"]+)",\s*\r?\n\s*type:\s*"(?:BOOK|STORY|ARTICLE)"/g
    );
    const paths = [];
    for (const match of matches) {
      if (!hiddenIds.has(match[1])) {
        paths.push(`/reading/${encodeURIComponent(match[1])}`);
      }
    }
    return paths;
  } catch {
    return [];
  }
}

function extractPodcastPaths() {
  try {
    const content = readFileSync(
      join(process.cwd(), "src", "data", "podcasts.ts"),
      "utf8"
    );
    const showBlockMatch = /PODCAST_SHOWS[^=]*=\s*\[([\s\S]*?)\]\s*as const;/.exec(
      content
    );
    const showPaths = showBlockMatch
      ? Array.from(
          showBlockMatch[1].matchAll(/\bid:\s*"([^"]+)"/g),
          (m) => `/podcasts/shows/${encodeURIComponent(m[1])}`
        )
      : [];
    const episodePaths = Array.from(
      content.matchAll(/\bslug:\s*"([^"]+)"/g),
      (m) => `/podcasts/${encodeURIComponent(m[1])}`
    );
    return [...showPaths, ...episodePaths];
  } catch {
    return [];
  }
}

function extractShadowingPaths() {
  try {
    const content = readFileSync(
      join(process.cwd(), "src", "data", "shadowing-clips.ts"),
      "utf8"
    );
    const matches = content.matchAll(/\bid:\s*"([^"]+)",\s*\r?\n\s*titleEn:/g);
    return Array.from(
      matches,
      (m) => `/practice/shadowing/${encodeURIComponent(m[1])}`
    );
  } catch {
    return [];
  }
}

function extractTopDictionaryPaths(limit = 220) {
  const safeWordRegex = /^[a-z0-9][a-z0-9 -]*$/;
  const selected = [];
  const seen = new Set();

  const tryAdd = (raw) => {
    if (!raw || selected.length >= limit) return;
    const normalized = String(raw).trim().toLowerCase();
    if (!safeWordRegex.test(normalized) || seen.has(normalized)) return;
    seen.add(normalized);
    selected.push(`/dictionary/${encodeURIComponent(normalized)}`);
  };

  try {
    const dictSource = readFileSync(
      join(process.cwd(), "src", "lib", "dictionary-data.ts"),
      "utf8"
    );
    const seedMatch = dictSource.match(
      /HIGH_VALUE_DICTIONARY_SEEDS\s*=\s*\[([\s\S]*?)\]\s*as const/
    );
    if (seedMatch) {
      for (const m of seedMatch[1].matchAll(/"([^"]+)"/g)) {
        tryAdd(m[1]);
      }
    }
  } catch {
    // ignore
  }

  const specializedFiles = [
    "tourism-words.json",
    "business-words.json",
    "tech-words.json",
    "medicine-words.json",
    "academic-words.json",
    "customer-words.json",
    "legal-words.json",
    "conversational-words.json",
  ];
  for (const filename of specializedFiles) {
    try {
      const entries = JSON.parse(
        readFileSync(join(process.cwd(), "src", "data", filename), "utf8")
      ).filter((item) => item.type === "main");
      for (const entry of entries.slice(0, 15)) {
        tryAdd(entry.word);
      }
    } catch {
      // ignore
    }
  }

  try {
    const compareSource = readFileSync(
      join(process.cwd(), "src", "lib", "dictionary-comparisons.ts"),
      "utf8"
    );
    const matches = Array.from(
      compareSource.matchAll(/w1:\s*"([^"]+)",\s*\r?\n\s*w2:\s*"([^"]+)"/g)
    ).slice(0, 35);
    for (const m of matches) {
      tryAdd(m[1].replace("-", " "));
      tryAdd(m[2].replace("-", " "));
    }
  } catch {
    // ignore
  }

  return selected;
}

loadDotEnvIntoProcess();

const isDryRun = process.argv.includes("--dry-run");
const key = process.env.INDEXNOW_KEY?.trim();
if (!isDryRun && !key) {
  console.error("Missing INDEXNOW_KEY in environment or .env/.env.local.");
  process.exit(1);
}

const allowLocal = process.argv.includes("--allow-local");
const envAppUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
const envProdUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
const isLocalEnvUrl =
  !!envAppUrl && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(envAppUrl);

const rawSiteUrl =
  (!isLocalEnvUrl || allowLocal ? envAppUrl : undefined) ||
  envProdUrl ||
  "https://chunkmaster-v2.vercel.app";
const siteUrl = (/^https?:\/\//i.test(rawSiteUrl) ? rawSiteUrl : `https://${rawSiteUrl}`).replace(
  /\/+$/,
  ""
);
const host = new URL(siteUrl).host;

const corePaths = [
  "/",
  "/tests",
  "/practice/shadowing",
  "/listening",
  "/vocabulary",
  "/journey",
  "/journey/tourism-travel",
  "/journey/business-english",
  "/journey/technology-it",
  "/journey/medicine-healthcare",
  "/journey/academic-english",
  "/journey/customer-service",
  "/journey/legal-english",
  "/journey/conversational-idioms",
  "/podcasts",
  "/dictionary",
  "/reading",
  "/blog",
  "/whats-new",
  "/about",
  "/contact",
  "/privacy",
  "/terms",
  "/dictionary/topics/legal-english",
  "/dictionary/topics/business-english",
  "/dictionary/topics/technology-it",
  "/dictionary/topics/medicine-healthcare",
  "/dictionary/topics/academic-english",
  "/dictionary/topics/tourism-travel",
  "/dictionary/topics/customer-service",
  "/dictionary/topics/conversational-idioms",
  "/dictionary/levels/a1",
  "/dictionary/levels/a2",
  "/dictionary/levels/b1",
  "/dictionary/levels/b2",
  "/dictionary/books/1",
  "/dictionary/books/2",
  "/dictionary/books/3",
  "/dictionary/books/4",
  "/dictionary/books/5",
  "/dictionary/books/6",
];

const blogPaths = extractBlogSlugs();
const comparisonPaths = extractComparisonPaths();
const listeningPaths = extractListeningPaths();
const podcastPaths = extractPodcastPaths();
const readingPaths = extractReadingPaths();
const shadowingPaths = extractShadowingPaths();
const topDictionaryPaths = extractTopDictionaryPaths(220);

const allPaths = Array.from(
  new Set([
    ...corePaths,
    ...blogPaths,
    ...comparisonPaths,
    ...listeningPaths,
    ...podcastPaths,
    ...readingPaths,
    ...shadowingPaths,
    ...topDictionaryPaths,
  ])
);

const urlList = allPaths.map((path) => `${siteUrl}${path === "/" ? "/" : path}`);

async function main() {
  if (isDryRun) {
    console.log(
      JSON.stringify(
        {
          host,
          counts: {
            core: corePaths.length,
            blog: blogPaths.length,
            comparisons: comparisonPaths.length,
            listening: listeningPaths.length,
            podcasts: podcastPaths.length,
            reading: readingPaths.length,
            shadowing: shadowingPaths.length,
            topDictionary: topDictionaryPaths.length,
            totalUnique: urlList.length,
          },
          sample: urlList.slice(0, 10),
        },
        null,
        2
      )
    );
    return;
  }

  const MAX_URLS_PER_BATCH = 10_000;
  for (let i = 0; i < urlList.length; i += MAX_URLS_PER_BATCH) {
    const batch = urlList.slice(i, i + MAX_URLS_PER_BATCH);
    const payload = {
      host,
      key,
      keyLocation: `${siteUrl}/indexnow-key.txt`,
      urlList: batch,
    };

    const response = await fetch("https://www.bing.com/indexnow", {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8",
      },
      body: JSON.stringify(payload),
    });

    const bodyText = await response.text();
    console.log(
      `IndexNow batch ${Math.floor(i / MAX_URLS_PER_BATCH) + 1}: HTTP ${response.status} (${batch.length} URLs submitted)`
    );
    if (bodyText) {
      console.log(bodyText);
    }
    if (!response.ok) {
      process.exit(1);
    }
  }
}

main().catch((err) => {
  console.error("IndexNow submission failed:", err);
  process.exit(1);
});
