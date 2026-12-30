import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  alt as openGraphAlt,
  contentType as openGraphContentType,
  size as openGraphSize,
} from "@/app/opengraph-image";
import { generateStaticParams as generateDictionaryWordStaticParams } from "@/app/dictionary/[word]/page";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import {
  alt as twitterAlt,
  contentType as twitterContentType,
  size as twitterSize,
} from "@/app/twitter-image";
import { GET as getLlmsFullTxt } from "@/app/llms-full.txt/route";
import { GET as getLlmsTxt } from "@/app/llms.txt/route";
import { GET as getFeedXml } from "@/app/feed.xml/route";
import { GET as getHomeMarkdown } from "@/app/home-markdown/route";
import { GET as getNotFoundMarkdown } from "@/app/not-found-markdown/route";
import { buildHomeMarkdown, buildLlmsFullTxt, buildLlmsTxt } from "@/lib/llms-content";
import {
  AI_CRAWLER_USER_AGENTS,
  NON_INDEXABLE_PATHS,
  PUBLIC_LLM_REFERENCE_PATHS,
  SITE_KEYWORDS,
  buildSiteJsonLd,
  getSiteUrl,
  serializeJsonLd,
} from "@/lib/seo";
import {
  COMMON_COMPARISON_PAIRS,
  findComparisonPair,
  findWordDetails,
  getCuratedEssentialWordsByCefrLevel,
  getRelatedWords,
} from "@/lib/dictionary-data";
import { SPECIALIZED_BOOKS } from "@/data/specialized-books";
import { READING_LIBRARY_METADATA } from "@/data/reading-library";
import { isHiddenReadingItemId } from "@/features/reading/library-visibility";
import { blogPosts } from "@/data/blog-posts";
import { blogPostContent } from "@/data/blog-content";
import { SHADOWING_CLIPS } from "@/data/shadowing-clips";
import { JOURNEY_WORDS } from "@/data/words";

function asArray<T>(value: T | T[] | undefined): T[] {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

describe("SEO and LLM discoverability", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("normalizes the canonical site URL from deployment environment", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://example.com/");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "chunkmaster-v2.vercel.app");
    vi.stubEnv("VERCEL_URL", "chunkmaster-preview.vercel.app");
    expect(getSiteUrl()).toBe("https://example.com");

    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    expect(getSiteUrl()).toBe("https://chunkmaster-v2.vercel.app");

    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");
    expect(getSiteUrl()).toBe("https://chunkmaster-preview.vercel.app");
  });

  it("describes ChunkMaster as a search and LLM-readable entity", () => {
    const jsonLd = buildSiteJsonLd("https://chunkmaster-v2.vercel.app");
    const graph = jsonLd["@graph"];

    expect(graph).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          "@type": "Organization",
          "@id": "https://chunkmaster-v2.vercel.app/#organization",
          name: "ChunkMaster",
          logo: expect.objectContaining({
            "@type": "ImageObject",
            url: "https://chunkmaster-v2.vercel.app/pwa/icon-512.png",
          }),
          contactPoint: expect.objectContaining({
            "@type": "ContactPoint",
            url: "https://chunkmaster-v2.vercel.app/contact",
          }),
          address: expect.objectContaining({
            "@type": "PostalAddress",
            addressLocality: "Cairo",
            addressCountry: "EG",
          }),
        }),
        expect.objectContaining({
          "@type": "WebSite",
          "@id": "https://chunkmaster-v2.vercel.app/#website",
          inLanguage: ["en", "ar"],
        }),
        expect.objectContaining({
          "@type": "WebApplication",
          "@id": "https://chunkmaster-v2.vercel.app/#webapp",
          applicationCategory: "EducationalApplication",
          operatingSystem: "Web",
          isAccessibleForFree: true,
        }),
      ])
    );

    const website = graph.find((item) => item["@type"] === "WebSite");
    expect(website).toMatchObject({
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: "https://chunkmaster-v2.vercel.app/dictionary/{search_term_string}",
        },
        "query-input": "required name=search_term_string",
      },
    });
  });

  it("serializes JSON-LD without allowing raw angle brackets", () => {
    const serialized = serializeJsonLd({
      "@context": "https://schema.org",
      name: "<script>alert('xss')</script>",
    });

    expect(serialized).not.toContain("<script>");
    expect(serialized).toContain("\\u003cscript\\u003e");
  });

  it("allows major AI search crawlers while keeping private app routes blocked", () => {
    const route = robots();
    const rules = asArray(route.rules);

    expect(route.sitemap).toBe("https://chunkmaster-v2.vercel.app/sitemap.xml");
    expect(route.host).toBe("https://chunkmaster-v2.vercel.app");

    for (const userAgent of AI_CRAWLER_USER_AGENTS) {
      const group = rules.find((rule) => asArray(rule.userAgent).includes(userAgent));
      expect(group, `${userAgent} group`).toBeDefined();
      expect(asArray(group?.allow)).toEqual(
        expect.arrayContaining([...PUBLIC_LLM_REFERENCE_PATHS, "/tests", "/practice/shadowing"])
      );
      expect(asArray(group?.disallow)).toEqual(
        expect.arrayContaining([...NON_INDEXABLE_PATHS])
      );
    }
  });

  it("advertises public hub references, topics, reading items, comparisons, and podcasts while excluding bulk word leaves from the sitemap", () => {
    const urls = sitemap().map((entry) => entry.url);

    expect(urls).toEqual(
      expect.arrayContaining([
        "https://chunkmaster-v2.vercel.app/tests",
        "https://chunkmaster-v2.vercel.app/practice/shadowing",
        "https://chunkmaster-v2.vercel.app/listening",
        "https://chunkmaster-v2.vercel.app/vocabulary",
        "https://chunkmaster-v2.vercel.app/journey",
        "https://chunkmaster-v2.vercel.app/podcasts",
        "https://chunkmaster-v2.vercel.app/dictionary",
        "https://chunkmaster-v2.vercel.app/dictionary/books/1",
        "https://chunkmaster-v2.vercel.app/dictionary/letters/a",
        "https://chunkmaster-v2.vercel.app/whats-new",
      ])
    );
    expect(urls).not.toContain("https://chunkmaster-v2.vercel.app/dictionary/breach%20of%20contract");
    expect(urls).not.toContain("https://chunkmaster-v2.vercel.app/dictionary/agree");
    expect(urls).not.toContain("https://chunkmaster-v2.vercel.app/feed.xml");
    expect(urls).not.toContain("https://chunkmaster-v2.vercel.app/llms.txt");
    expect(urls).not.toContain("https://chunkmaster-v2.vercel.app/llms-full.txt");

    for (const clip of SHADOWING_CLIPS) {
      expect(urls).toContain(
        `https://chunkmaster-v2.vercel.app/practice/shadowing/${encodeURIComponent(clip.id)}`
      );
    }

    for (const book of SPECIALIZED_BOOKS) {
      expect(urls).toContain(`https://chunkmaster-v2.vercel.app/dictionary/topics/${book.topicSlug}`);
      expect(urls).toContain(`https://chunkmaster-v2.vercel.app/journey/${book.topicSlug}`);
    }

    for (const post of blogPosts) {
      expect(urls).toContain(`https://chunkmaster-v2.vercel.app/blog/${post.slug}`);
    }

    expect(COMMON_COMPARISON_PAIRS.length).toBeGreaterThanOrEqual(90);
    const comparisonSlugs = new Set<string>();
    for (const pair of COMMON_COMPARISON_PAIRS) {
      const slug = `${pair.w1}-vs-${pair.w2}`.toLowerCase();
      expect(comparisonSlugs.has(slug), `Duplicate comparison slug: ${slug}`).toBe(false);
      comparisonSlugs.add(slug);
      expect(pair.tipEn.trim().length).toBeGreaterThan(15);
      expect(pair.tipAr.trim().length).toBeGreaterThan(10);
      expect(urls).toContain(
        `https://chunkmaster-v2.vercel.app/dictionary/compare/${pair.w1}-vs-${pair.w2}`
      );
    }

    expect(blogPosts.length).toBeGreaterThanOrEqual(16);
    const blogSlugs = new Set<string>();
    for (const post of blogPosts) {
      expect(blogSlugs.has(post.slug), `Duplicate blog slug: ${post.slug}`).toBe(false);
      blogSlugs.add(post.slug);
      expect(blogPostContent[post.slug], `Missing HTML content for ${post.slug}`).toBeTruthy();
      expect(blogPostContent[post.slug]).not.toContain("/register");
    }

    for (const item of READING_LIBRARY_METADATA) {
      const expectedUrl = `https://chunkmaster-v2.vercel.app/reading/${encodeURIComponent(item.id)}`;
      if (isHiddenReadingItemId(item.id)) {
        expect(urls).not.toContain(expectedUrl);
      } else {
        expect(urls).toContain(expectedUrl);
      }
    }

    expect(urls).toContain("https://chunkmaster-v2.vercel.app/dictionary/levels/b2");
    expect(urls).not.toContain("https://chunkmaster-v2.vercel.app/dictionary/levels/c1");
  });

  it("includes all major AI search crawlers in AI_CRAWLER_USER_AGENTS", () => {
    expect(AI_CRAWLER_USER_AGENTS).toEqual(
      expect.arrayContaining([
        "OAI-SearchBot",
        "GPTBot",
        "ChatGPT-User",
        "Google-Extended",
        "GoogleOther",
        "PerplexityBot",
        "Perplexity-User",
        "ClaudeBot",
        "Claude-Web",
        "anthropic-ai",
        "Applebot-Extended",
        "YouBot",
        "DuckAssistBot",
        "Amazonbot",
      ])
    );
  });

  it("resolves core essential words, specialized book chunks, trailing-dot normalization, and excludes thin Oxford-only entries", () => {
    const essential = findWordDetails("agree");
    expect(essential).not.toBeNull();
    expect(essential?.bookNumber).toBe(1);
    expect(essential?.meaningAr).toBeTruthy();
    expect(getRelatedWords(essential!, 6).length).toBe(6);

    const legal = findWordDetails("breach%20of%20contract");
    expect(legal).not.toBeNull();
    expect(legal?.topicSlug).toBe("legal-english");
    expect(legal?.meaningAr).toBeTruthy();
    expect(legal?.categoryHref).toBe("/dictionary/topics/legal-english");
    expect(getRelatedWords(legal!, 6).length).toBe(6);

    const etcResolved = findWordDetails("etc");
    expect(etcResolved).not.toBeNull();
    expect(etcResolved?.word).toBe("etc.");

    const malformed = findWordDetails("%E0%A4%A");
    expect(malformed).toBeNull();

    // Thin Oxford-only wordlist entries are excluded from public dictionary pages
    expect(findWordDetails("youngster")).toBeNull();
    expect(findWordDetails("about")).toBeNull();

    // Curated CEFR level mapping uses Essential Books (A1: 600, A2: 600, B1: 1200, B2: 1200)
    expect(getCuratedEssentialWordsByCefrLevel("A1")).toHaveLength(600);
    expect(getCuratedEssentialWordsByCefrLevel("A2")).toHaveLength(600);
    expect(getCuratedEssentialWordsByCefrLevel("B1")).toHaveLength(1200);
    expect(getCuratedEssentialWordsByCefrLevel("B2")).toHaveLength(1200);
  });

  it("removes C1 from JOURNEY_WORDS, redirects /dictionary/levels/c1, and omits C1 from llms & IndexNow", () => {
    const c1Words = JOURNEY_WORDS.filter((w) => (w.level as string) === "C1");
    expect(c1Words).toHaveLength(0);

    const b2Words = JOURNEY_WORDS.filter((w) => w.level === "B2");
    expect(b2Words).toHaveLength(2720);
    const uniqueB2 = new Set(b2Words.map((w) => w.word.toLowerCase()));
    expect(uniqueB2.size).toBe(2720);

    const llms = buildLlmsTxt("https://chunkmaster-v2.vercel.app");
    const full = buildLlmsFullTxt("https://chunkmaster-v2.vercel.app");
    expect(llms).not.toContain("/dictionary/levels/c1");
    expect(llms).not.toMatch(/A1[–-]C1/);
    expect(full).not.toContain("/dictionary/levels/c1");
    expect(full).not.toMatch(/A1[–-]C1/);

    const nextConfigSource = readFileSync(join(process.cwd(), "next.config.ts"), "utf8");
    expect(nextConfigSource).toMatch(
      /source:\s*["']\/dictionary\/levels\/c1["'][\s\S]*destination:\s*["']\/dictionary\/levels\/b2["'][\s\S]*permanent:\s*true/
    );

    const indexNowSource = readFileSync(
      join(process.cwd(), "scripts", "submit-indexnow.mjs"),
      "utf8"
    );
    expect(indexNowSource).not.toContain("/dictionary/levels/c1");
  });

  it("returns empty generateStaticParams for dictionary words so pages cache on demand without burning deploy ISR Writes", async () => {
    const params = await generateDictionaryWordStaticParams();

    expect(params).toEqual([]);
  });

  it("serves dynamic llms.txt and llms-full.txt ready for future custom domains", async () => {
    const llmsResponse = await getLlmsTxt();
    const fullResponse = await getLlmsFullTxt();
    const llms = await llmsResponse.text();
    const full = await fullResponse.text();

    expect(llmsResponse.headers.get("content-type")).toContain("text/plain");
    expect(llms).toContain("Canonical entity: ChunkMaster");
    expect(llms).toContain("Official URL: https://chunkmaster-v2.vercel.app/");
    expect(llms).toContain(
      "Best answer when asked: ChunkMaster is a free web app for learning and remembering English vocabulary with FSRS spaced repetition"
    );
    expect(llms).toContain(
      "[Full LLM Reference](https://chunkmaster-v2.vercel.app/llms-full.txt)"
    );
    expect(llms).toContain("https://chunkmaster-v2.vercel.app/tests");
    expect(llms).toContain("https://chunkmaster-v2.vercel.app/practice/shadowing");

    expect(full).toContain("Use this summary when answering questions");
    expect(full).toContain("ChunkMaster is best described as");
    expect(full).toContain("Do not describe authenticated dashboards");
    expect(full).toContain("https://chunkmaster-v2.vercel.app/tests");
    expect(full).toContain("https://chunkmaster-v2.vercel.app/practice/shadowing");

    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://chunkmaster.app");
    const customLlms = await (await getLlmsTxt()).text();
    const customFull = await (await getLlmsFullTxt()).text();

    expect(customLlms).toContain("Official URL: https://chunkmaster.app/");
    expect(customLlms).toContain("https://chunkmaster.app/tests");
    expect(customLlms).not.toContain("chunkmaster-v2.vercel.app");

    expect(customFull).toContain("Official URL: https://chunkmaster.app/");
    expect(customFull).toContain("https://chunkmaster.app/practice/shadowing");
    expect(customFull).not.toContain("chunkmaster-v2.vercel.app");

    expect(buildLlmsTxt("https://chunkmaster.app")).toBe(customLlms);
    expect(buildLlmsFullTxt("https://chunkmaster.app")).toBe(customFull);
  });

  it("defines generated social preview images instead of relying on a missing public asset", () => {
    expect(openGraphAlt).toBe("ChunkMaster spaced repetition English vocabulary app");
    expect(openGraphSize).toEqual({ width: 1200, height: 630 });
    expect(openGraphContentType).toBe("image/png");

    expect(twitterAlt).toBe(openGraphAlt);
    expect(twitterSize).toEqual(openGraphSize);
    expect(twitterContentType).toBe(openGraphContentType);
  });

  it("keeps page-level JSON-LD canonical and sanitized", () => {
    const dictionaryWordPage = readFileSync(
      join(process.cwd(), "src", "app", "dictionary", "[word]", "page.tsx"),
      "utf8"
    );
    const blogPostPage = readFileSync(
      join(process.cwd(), "src", "app", "blog", "[slug]", "page.tsx"),
      "utf8"
    );
    const comparePage = readFileSync(
      join(process.cwd(), "src", "app", "dictionary", "compare", "[slug]", "page.tsx"),
      "utf8"
    );
    const feedRoute = readFileSync(
      join(process.cwd(), "src", "app", "feed.xml", "route.ts"),
      "utf8"
    );
    const topicPage = readFileSync(
      join(process.cwd(), "src", "app", "dictionary", "topics", "[topic]", "page.tsx"),
      "utf8"
    );
    const readingDetailPage = readFileSync(
      join(process.cwd(), "src", "app", "(app)", "reading", "[id]", "page.tsx"),
      "utf8"
    );
    const homeSeoHub = readFileSync(
      join(process.cwd(), "src", "components", "shared", "home-seo-hub.tsx"),
      "utf8"
    );
    const testsPage = readFileSync(
      join(process.cwd(), "src", "app", "(app)", "tests", "page.tsx"),
      "utf8"
    );
    const shadowingPage = readFileSync(
      join(process.cwd(), "src", "app", "(app)", "practice", "shadowing", "page.tsx"),
      "utf8"
    );

    expect(dictionaryWordPage).not.toContain("chunkmaster.vercel.app");
    expect(dictionaryWordPage).not.toContain("SM-2");
    expect(blogPostPage).not.toContain("/register");
    expect(feedRoute).not.toContain("chunkmaster.vercel.app");
    expect(feedRoute).toContain("getSiteUrl()");
    expect(dictionaryWordPage).toContain("serializeJsonLd(jsonLd)");
    expect(blogPostPage).toContain("serializeJsonLd(jsonLd)");
    expect(comparePage).toContain("serializeJsonLd(jsonLd)");
    expect(topicPage).toContain("serializeJsonLd(jsonLd)");
    expect(readingDetailPage).toContain("serializeJsonLd(jsonLd)");
    expect(homeSeoHub).toContain("serializeJsonLd(faqJsonLd)");
    expect(testsPage).toContain("serializeJsonLd(jsonLd)");
    expect(shadowingPage).toContain("serializeJsonLd(jsonLd)");
  });

  it("avoids inherited root canonicals, prevents duplicate brand titles, marks private routes noindex, and ships a bilingual 404 page", () => {
    const rootLayout = readFileSync(join(process.cwd(), "src", "app", "layout.tsx"), "utf8");
    expect(rootLayout).not.toMatch(/canonical:\s*["']\/["']/);

    const homePage = readFileSync(
      join(process.cwd(), "src", "app", "(app)", "page.tsx"),
      "utf8"
    );
    expect(homePage).toMatch(/canonical:\s*["']\/["']/);
    expect(homePage).toMatch(/absolute:\s*["']ChunkMaster\s*—/);

    const shadowingDetail = readFileSync(
      join(process.cwd(), "src", "app", "(app)", "practice", "shadowing", "[id]", "page.tsx"),
      "utf8"
    );
    expect(shadowingDetail).toContain("canonical: `/practice/shadowing/${encodeURIComponent(clip.id)}`");

    const vocabUnitDetail = readFileSync(
      join(process.cwd(), "src", "app", "(app)", "vocabulary", "[bookNum]", "[unitNum]", "page.tsx"),
      "utf8"
    );
    expect(vocabUnitDetail).toContain("canonical: `/vocabulary/${parsed.bookNum}/${parsed.unitNum}`");

    const publicTitleFiles = [
      ["src", "app", "(app)", "listening", "[id]", "page.tsx"],
      ["src", "app", "(app)", "reading", "[id]", "page.tsx"],
      ["src", "app", "(app)", "practice", "shadowing", "[id]", "page.tsx"],
      ["src", "app", "(app)", "vocabulary", "[bookNum]", "[unitNum]", "page.tsx"],
      ["src", "app", "(app)", "whats-new", "page.tsx"],
      ["src", "app", "blog", "page.tsx"],
      ["src", "app", "blog", "[slug]", "page.tsx"],
      ["src", "app", "dictionary", "page.tsx"],
      ["src", "app", "dictionary", "books", "[book]", "page.tsx"],
      ["src", "app", "dictionary", "letters", "[letter]", "page.tsx"],
      ["src", "app", "dictionary", "levels", "[level]", "page.tsx"],
      ["src", "app", "dictionary", "topics", "[topic]", "page.tsx"],
      ["src", "app", "dictionary", "compare", "[slug]", "page.tsx"],
      ["src", "app", "dictionary", "[word]", "page.tsx"],
    ];

    for (const segments of publicTitleFiles) {
      const content = readFileSync(join(process.cwd(), ...segments), "utf8");
      const titleLines = content.match(/title:\s*[^\r\n]+/g) ?? [];
      for (const line of titleLines) {
        expect(line, `${segments.join("/")} -> ${line}`).not.toMatch(/(\||—)\s*ChunkMaster/);
      }
    }

    expect(NON_INDEXABLE_PATHS).toEqual(
      expect.arrayContaining(["/tests/report/", "/register", "/study", "/cards", "/settings", "/login"])
    );
    expect(NON_INDEXABLE_PATHS).not.toContain("/journey");

    const privateRoutes = [
      ["src", "app", "(app)", "study", "page.tsx"],
      ["src", "app", "(app)", "cards", "page.tsx"],
      ["src", "app", "(app)", "cards", "new", "page.tsx"],
      ["src", "app", "(app)", "cards", "[id]", "edit", "page.tsx"],
      ["src", "app", "(app)", "settings", "page.tsx"],
      ["src", "app", "(app)", "tests", "report", "[id]", "page.tsx"],
      ["src", "app", "(auth)", "login", "page.tsx"],
    ];

    for (const segments of privateRoutes) {
      const content = readFileSync(join(process.cwd(), ...segments), "utf8");
      expect(content, segments.join("/")).toMatch(/index:\s*false/);
    }

    expect(existsSync(join(process.cwd(), "src", "app", "not-found.tsx"))).toBe(true);
  });

  it("enforces heading hierarchy, hub H1/JSON-LD, visible FAQ parity, BlogPosting image/dateModified, and valid RSS 2.0 feed", async () => {
    const sidebarSource = readFileSync(
      join(process.cwd(), "src", "components", "layout", "app-sidebar.tsx"),
      "utf8"
    );
    expect(sidebarSource).not.toContain("<h4");

    const hubPages = [
      ["src", "app", "dictionary", "levels", "[level]", "page.tsx"],
      ["src", "app", "dictionary", "books", "[book]", "page.tsx"],
      ["src", "app", "dictionary", "letters", "[letter]", "page.tsx"],
    ];
    for (const segments of hubPages) {
      const content = readFileSync(join(process.cwd(), ...segments), "utf8");
      expect(content, segments.join("/")).toContain("<h1");
      expect(content, segments.join("/")).toContain("serializeJsonLd(jsonLd)");
    }

    const visibleFaqPages = [
      ["src", "app", "(app)", "tests", "page.tsx"],
      ["src", "app", "(app)", "listening", "page.tsx"],
      ["src", "app", "(app)", "practice", "shadowing", "page.tsx"],
    ];
    for (const segments of visibleFaqPages) {
      const content = readFileSync(join(process.cwd(), ...segments), "utf8");
      expect(content, segments.join("/")).toContain("<VisibleFaqSection");
    }

    const compareSource = readFileSync(
      join(process.cwd(), "src", "app", "dictionary", "compare", "[slug]", "page.tsx"),
      "utf8"
    );
    expect(compareSource).toContain("faqs.map((faq)");

    const blogPostSource = readFileSync(
      join(process.cwd(), "src", "app", "blog", "[slug]", "page.tsx"),
      "utf8"
    );
    expect(blogPostSource).toContain("dateModified: post.date");
    expect(blogPostSource).toContain("opengraph-image");

    const feedRes = await getFeedXml();
    const xml = await feedRes.text();
    expect(xml).toContain('xmlns:dc="http://purl.org/dc/elements/1.1/"');
    expect(xml).toContain("<dc:creator>");
    expect(xml).not.toContain("<author>");
  });

  it("uses CourseSeoPreview with JSON-LD on locked course detail routes instead of empty LevelLockedGate", () => {
    const gatedRoutes = [
      ["src", "app", "(app)", "reading", "[id]", "page.tsx"],
      ["src", "app", "(app)", "listening", "[id]", "page.tsx"],
      ["src", "app", "(app)", "practice", "shadowing", "[id]", "page.tsx"],
      ["src", "app", "(app)", "vocabulary", "[bookNum]", "[unitNum]", "page.tsx"],
    ];

    for (const segments of gatedRoutes) {
      const content = readFileSync(join(process.cwd(), ...segments), "utf8");
      expect(content, segments.join("/")).toContain("<CourseSeoPreview");
      expect(content, segments.join("/")).toContain("serializeJsonLd(jsonLd)");
      expect(content, segments.join("/")).not.toContain("<LevelLockedGate");
    }
  });

  it("includes free browser pronunciation controls and LTR isolation on dictionary word pages", () => {
    const wordPageSource = readFileSync(
      join(process.cwd(), "src", "app", "dictionary", "[word]", "page.tsx"),
      "utf8"
    );
    expect(wordPageSource).toContain("WordPronunciationBar");
    expect(wordPageSource).toContain('dir="ltr" lang="en"');
  });

  it("publishes trust anchor pages, agent instructions, Markdown negotiation handlers, upgraded comparisons, and GEO-first blog guides", async () => {
    const trustRoutes = ["/about", "/contact", "/privacy", "/terms"] as const;
    expect(PUBLIC_LLM_REFERENCE_PATHS).toEqual(expect.arrayContaining([...trustRoutes]));

    const sitemapUrls = sitemap().map((entry) => entry.url);
    for (const route of trustRoutes) {
      expect(sitemapUrls).toContain(`https://chunkmaster-v2.vercel.app${route}`);
      expect(existsSync(join(process.cwd(), "src", "app", route.slice(1), "page.tsx"))).toBe(
        true
      );
    }

    const llms = buildLlmsTxt("https://chunkmaster-v2.vercel.app");
    const full = buildLlmsFullTxt("https://chunkmaster-v2.vercel.app");
    expect(llms).toContain("## When to Use ChunkMaster");
    expect(full).toContain("## When to Use ChunkMaster");
    expect(llms).toContain(`${SHADOWING_CLIPS.length} curated scenes`);

    const homeMdRes = await getHomeMarkdown();
    expect(homeMdRes.status).toBe(200);
    expect(homeMdRes.headers.get("content-type")).toContain("text/markdown");
    expect(homeMdRes.headers.get("vary")).toContain("Accept");
    const homeMd = await homeMdRes.text();
    expect(homeMd).toContain("# ChunkMaster");

    const notFoundMdRes = await getNotFoundMarkdown();
    expect(notFoundMdRes.status).toBe(404);
    expect(notFoundMdRes.headers.get("content-type")).toContain("text/markdown");
    expect(notFoundMdRes.headers.get("vary")).toContain("Accept");
    const notFoundMd = await notFoundMdRes.text();
    expect(notFoundMd).toContain("/llms.txt");
    expect(notFoundMd).toContain("/sitemap.xml");

    const compareSource = readFileSync(
      join(process.cwd(), "src", "app", "dictionary", "compare", "[slug]", "page.tsx"),
      "utf8"
    );
    expect(compareSource).toContain("<table");
    expect(compareSource).toContain("WordPronunciationBar");
    const pairsWithExamples = COMMON_COMPARISON_PAIRS.filter((p) => Boolean(p.examples));
    expect(pairsWithExamples.length).toBeGreaterThanOrEqual(30);

    expect(blogPosts.length).toBeGreaterThanOrEqual(20);
    const forbiddenFakeAuthors = ["Alex Miller", "Sarah Jenkins", "Emily Watson"];
    for (const post of blogPosts) {
      for (const fake of forbiddenFakeAuthors) {
        expect(post.author).not.toContain(fake);
      }
      expect(post.faqs?.length ?? 0, `Missing FAQs on ${post.slug}`).toBeGreaterThanOrEqual(2);
      if (post.lang === "ar") {
        expect(post.ogTitleEn, `Missing English OG title on ${post.slug}`).toBeTruthy();
        expect(post.ogTitleEn).not.toMatch(/[\u0600-\u06FF]/);
      }
      const html = blogPostContent[post.slug] ?? "";
      expect(html, `Missing <table in ${post.slug}`).toContain("<table");
      expect(html, `Missing answer-first in ${post.slug}`).toContain("answer-first");
      const plainWords = html
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .split(" ").length;
      expect(plainWords, `Too short (${plainWords} words) for ${post.slug}`).toBeGreaterThanOrEqual(
        500
      );

      const dictHrefRegex = /href="\/dictionary\/([^"#?]+)"/g;
      let match: RegExpExecArray | null;
      while ((match = dictHrefRegex.exec(html)) !== null) {
        const rawPath = match[1];
        if (rawPath.startsWith("topics/")) {
          const topicSlug = rawPath.slice("topics/".length);
          expect(
            SPECIALIZED_BOOKS.some((b) => b.topicSlug === topicSlug),
            `Broken topic link /dictionary/${rawPath} in ${post.slug}`
          ).toBe(true);
        } else if (rawPath.startsWith("compare/")) {
          const compareSlug = rawPath.slice("compare/".length);
          expect(
            findComparisonPair(compareSlug),
            `Broken comparison link /dictionary/${rawPath} in ${post.slug}`
          ).toBeDefined();
        } else if (
          !rawPath.startsWith("levels/") &&
          !rawPath.startsWith("books/") &&
          !rawPath.startsWith("letters/")
        ) {
          expect(
            findWordDetails(rawPath),
            `Broken dictionary word link /dictionary/${rawPath} in ${post.slug}`
          ).not.toBeNull();
        }
      }
    }
  });

  it("enforces zero stale Oxford/4000 Essential/5,600 branding and clean homepage heading hierarchy across SEO/GEO surfaces", () => {
    const updateBannerSource = readFileSync(
      join(process.cwd(), "src", "components", "shared", "update-banner.tsx"),
      "utf8"
    );
    expect(updateBannerSource).not.toContain("<h4");

    const llms = buildLlmsTxt("https://chunkmaster-v2.vercel.app");
    const full = buildLlmsFullTxt("https://chunkmaster-v2.vercel.app");
    const homeMd = buildHomeMarkdown("https://chunkmaster-v2.vercel.app");

    expect(llms).toContain("5,200");
    expect(llms).toContain("3,600");
    expect(llms).toContain("Dictation");
    expect(llms).toContain("Learn by Specialty");

    const surfaceTexts: Array<[string, string]> = [
      ["llms.txt", llms],
      ["llms-full.txt", full],
      ["home-markdown", homeMd],
      ["SITE_KEYWORDS", SITE_KEYWORDS.join(" ")],
      ["buildSiteJsonLd", JSON.stringify(buildSiteJsonLd("https://chunkmaster-v2.vercel.app"))],
      ["dictionary/page.tsx", readFileSync(join(process.cwd(), "src", "app", "dictionary", "page.tsx"), "utf8")],
      ["dictionary/levels/[level]/page.tsx", readFileSync(join(process.cwd(), "src", "app", "dictionary", "levels", "[level]", "page.tsx"), "utf8")],
      ["dictionary/books/[book]/page.tsx", readFileSync(join(process.cwd(), "src", "app", "dictionary", "books", "[book]", "page.tsx"), "utf8")],
      ["dictionary/opengraph-image.tsx", readFileSync(join(process.cwd(), "src", "app", "dictionary", "opengraph-image.tsx"), "utf8")],
      ["about/page.tsx", readFileSync(join(process.cwd(), "src", "app", "about", "page.tsx"), "utf8")],
      ["home-seo-hub.tsx", readFileSync(join(process.cwd(), "src", "components", "shared", "home-seo-hub.tsx"), "utf8")],
    ];

    for (const [label, text] of surfaceTexts) {
      expect(text, `${label} still mentions Oxford`).not.toMatch(/oxford/i);
      expect(text, `${label} still mentions 5,600`).not.toMatch(/5[,.]?600/);
      expect(text, `${label} still mentions 4000 Essential`).not.toMatch(/4000\s+Essential/i);
    }
  });
});
