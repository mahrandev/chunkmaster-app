import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { dynamic as llmsTxtDynamic } from "@/app/llms.txt/route";
import { dynamic as llmsFullDynamic } from "@/app/llms-full.txt/route";
import { dynamic as feedXmlDynamic } from "@/app/feed.xml/route";
import { GET as searchDictionary } from "@/app/api/dictionary/search/route";
import { GET as searchVocabulary } from "@/app/api/vocabulary/search/route";
import { findWordDetails, getRelatedWords } from "@/lib/dictionary-data";
import {
  AI_SEARCH_USER_AGENTS,
  AI_TRAINING_USER_AGENTS,
} from "@/lib/seo";

function asArray<T>(value: T | T[] | undefined): T[] {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

describe("Vercel Hobby quota hardening & runtime stability", () => {
  it("removes src/proxy.ts so static assets and pages incur zero proxy Fluid Active CPU", () => {
    expect(existsSync(join(process.cwd(), "src", "proxy.ts"))).toBe(false);
  });

  it("disallows /dictionary/ leaf crawls while keeping static dictionary hubs and AI search open", () => {
    const route = robots();
    const rules = asArray(route.rules);

    const wildcardRule = rules.find((rule) =>
      asArray(rule.userAgent).includes("*")
    );
    expect(wildcardRule).toBeDefined();
    expect(asArray(wildcardRule?.disallow)).toContain("/dictionary/");
    expect(asArray(wildcardRule?.allow)).toEqual(
      expect.arrayContaining([
        "/dictionary$",
        "/dictionary/topics/",
        "/dictionary/levels/",
        "/dictionary/books/",
        "/dictionary/letters/",
        "/dictionary/compare/",
      ])
    );

    for (const userAgent of AI_SEARCH_USER_AGENTS) {
      const rule = rules.find((entry) =>
        asArray(entry.userAgent).includes(userAgent)
      );
      expect(rule, `${userAgent} rule`).toBeDefined();
      expect(asArray(rule?.disallow)).toContain("/dictionary/");
      expect(asArray(rule?.allow)).toEqual(
        expect.arrayContaining([
          "/dictionary$",
          "/dictionary/levels/",
          "/dictionary/compare/",
        ])
      );
    }

    for (const userAgent of AI_TRAINING_USER_AGENTS) {
      const rule = rules.find((entry) =>
        asArray(entry.userAgent).includes(userAgent)
      );
      expect(rule, `${userAgent} rule`).toBeDefined();
      expect(asArray(rule?.disallow)).toContain("/dictionary/");
      expect(asArray(rule?.allow)).toEqual(
        expect.arrayContaining([
          "/dictionary/topics/",
          "/dictionary/levels/",
          "/dictionary/books/",
          "/dictionary/compare/",
        ])
      );
    }
  });

  it("produces deterministic sitemap lastModified timestamps across repeated invocations", () => {
    const first = sitemap();
    const second = sitemap();

    expect(first.length).toBe(second.length);
    for (let i = 0; i < first.length; i += 1) {
      expect(first[i].url).toBe(second[i].url);
      expect(new Date(first[i].lastModified ?? 0).getTime()).toBe(
        new Date(second[i].lastModified ?? 0).getTime()
      );
    }
  });

  it("normalizes curly apostrophes and preserves lookup priority & O(1) resolution in dictionary-data", () => {
    expect(findWordDetails("o’clock")).toBeNull();
    expect(findWordDetails("o%E2%80%99clock")).toBeNull();

    const agree = findWordDetails("agree");
    expect(agree).not.toBeNull();
    expect(agree?.bookNumber).toBe(1);
    expect(getRelatedWords(agree!, 6)).toHaveLength(6);

    const legal = findWordDetails("breach%20of%20contract");
    expect(legal?.topicSlug).toBe("legal-english");
    expect(getRelatedWords(legal!, 6)).toHaveLength(6);

    expect(findWordDetails("youngster")).toBeNull();
    expect(findWordDetails("etc")?.word).toBe("etc.");

    const cafe = findWordDetails("café");
    expect(cafe?.word.toLowerCase()).toBe("café");

    const aLaCarte = findWordDetails("à la carte");
    expect(aLaCarte?.word.toLowerCase()).toBe("à la carte");
  });

  it("marks llms.txt, llms-full.txt, and feed.xml as force-static", () => {
    expect(llmsTxtDynamic).toBe("force-static");
    expect(llmsFullDynamic).toBe("force-static");
    expect(feedXmlDynamic).toBe("force-static");
  });

  it("sets prefetch={false} on bulk dictionary directory links", () => {
    const filesToCheck = [
      ["src", "app", "dictionary", "page.tsx"],
      ["src", "app", "dictionary", "levels", "[level]", "page.tsx"],
      ["src", "app", "dictionary", "books", "[book]", "page.tsx"],
      ["src", "app", "dictionary", "letters", "[letter]", "page.tsx"],
      ["src", "app", "dictionary", "topics", "[topic]", "page.tsx"],
      ["src", "app", "dictionary", "[word]", "page.tsx"],
      ["src", "app", "dictionary", "compare", "[slug]", "page.tsx"],
    ];

    for (const segments of filesToCheck) {
      const content = readFileSync(join(process.cwd(), ...segments), "utf8");
      expect(content, segments.join("/")).toContain("prefetch={false}");
    }
  });

  it("caches public dictionary and vocabulary search responses at the CDN", async () => {
    const dictRes = await searchDictionary(
      new NextRequest("http://localhost:3000/api/dictionary/search?q=agree")
    );
    expect(dictRes.status).toBe(200);
    expect(dictRes.headers.get("cache-control")).toContain("s-maxage=86400");

    const vocabRes = await searchVocabulary(
      new NextRequest("http://localhost:3000/api/vocabulary/search?q=agree")
    );
    expect(vocabRes.status).toBe(200);
    expect(vocabRes.headers.get("cache-control")).toContain("s-maxage=86400");
  });

  it("keeps next.config.ts redirects() strictly pure-ASCII with no NUL/curly escapes to prevent 502 ROUTER_CANNOT_MATCH", () => {
    const configSource = readFileSync(join(process.cwd(), "next.config.ts"), "utf8");
    const match = configSource.match(/async redirects\(\)\s*\{[\s\S]*?\n\s*\},/);
    expect(match).not.toBeNull();
    const redirectsBlock = match![0];

    expect(redirectsBlock).not.toContain("\\u0000");
    expect(redirectsBlock).not.toContain("\\u2018");
    expect(redirectsBlock).not.toContain("\\u2019");
    expect(/[^\x00-\x7f]/.test(redirectsBlock)).toBe(false);
  });

  it("removes Speed Insights to eliminate the 10K Hobby quota ceiling and extra CDN beacon", () => {
    const analyticsSource = readFileSync(
      join(process.cwd(), "src", "components", "shared", "analytics-providers.tsx"),
      "utf8"
    );
    expect(analyticsSource).not.toContain("<SpeedInsights");
  });

  it("classifies bulk AI & SEO scrapers under AI_TRAINING_USER_AGENTS so robots.txt blocks /dictionary/ scraping", () => {
    expect(AI_TRAINING_USER_AGENTS).toEqual(
      expect.arrayContaining([
        "meta-webindexer",
        "GoogleOther",
        "amzn-searchbot",
        "ExaSearchBot",
        "Bytespider",
        "CCBot",
      ])
    );
  });

  it("locks all fixed-set SSG routes with dynamicParams = false and revalidate = false", () => {
    const fixedSsgRoutes = [
      ["src", "app", "blog", "[slug]", "page.tsx"],
      ["src", "app", "dictionary", "books", "[book]", "page.tsx"],
      ["src", "app", "dictionary", "levels", "[level]", "page.tsx"],
      ["src", "app", "dictionary", "letters", "[letter]", "page.tsx"],
      ["src", "app", "dictionary", "topics", "[topic]", "page.tsx"],
      ["src", "app", "dictionary", "compare", "[slug]", "page.tsx"],
    ];

    for (const segments of fixedSsgRoutes) {
      const content = readFileSync(join(process.cwd(), ...segments), "utf8");
      expect(content, segments.join("/")).toContain("export const dynamicParams = false;");
      expect(content, segments.join("/")).toContain("export const revalidate = false;");
    }
  });

  it("returns empty generateStaticParams for /dictionary/[word] while preserving on-demand ISR caching", () => {
    const content = readFileSync(
      join(process.cwd(), "src", "app", "dictionary", "[word]", "page.tsx"),
      "utf8"
    );
    expect(content).toContain("export const dynamicParams = true;");
    expect(content).toContain("export const revalidate = false;");
    expect(content).toMatch(/export async function generateStaticParams\(\)\s*\{\s*return \[\];\s*\}/);
  });

  it("uses SmartSessionProvider with disabled focus and offline refetches in RootLayout", () => {
    const layoutSource = readFileSync(
      join(process.cwd(), "src", "app", "layout.tsx"),
      "utf8"
    );
    expect(layoutSource).toContain("<SmartSessionProvider>");

    const smartProviderSource = readFileSync(
      join(process.cwd(), "src", "components", "shared", "smart-session-provider.tsx"),
      "utf8"
    );
    expect(smartProviderSource).toContain("refetchOnWindowFocus={false}");
    expect(smartProviderSource).toContain("refetchWhenOffline={false}");
  });

  it("sets prefetch={false} on core navigation, hub, and vocabulary links", () => {
    const filesToCheck = [
      ["src", "components", "layout", "app-sidebar.tsx"],
      ["src", "components", "layout", "mobile-bottom-nav.tsx"],
      ["src", "components", "hub", "entry-gate.tsx"],
      ["src", "components", "hub", "level-hub-client.tsx"],
      ["src", "app", "(app)", "vocabulary", "vocabulary-client.tsx"],
      ["src", "components", "podcasts", "podcast-gallery-client.tsx"],
      ["src", "components", "podcasts", "podcast-show-client.tsx"],
      ["src", "components", "podcasts", "podcast-player-client.tsx"],
    ];

    for (const segments of filesToCheck) {
      const content = readFileSync(join(process.cwd(), ...segments), "utf8");
      expect(content, segments.join("/")).toContain("prefetch={false}");
    }
  });

  it("sets long-term Cache-Control on versioned static icons, avatars, audio, and covers while keeping sw.js no-store", () => {
    const configSource = readFileSync(join(process.cwd(), "next.config.ts"), "utf8");
    expect(configSource).toMatch(/source:\s*"\/sw\.js"[\s\S]*?no-cache, no-store, must-revalidate/);
    expect(configSource).toMatch(/source:\s*"\/favicon\.ico"[\s\S]*?max-age=2592000/);
    expect(configSource).toMatch(/source:\s*"\/icon\.svg"[\s\S]*?max-age=2592000/);
    expect(configSource).toMatch(/source:\s*"\/pwa\/:path\*"[\s\S]*?max-age=2592000/);
    expect(configSource).toMatch(/source:\s*"\/avatars\/:path\*"[\s\S]*?max-age=2592000/);
    expect(configSource).toMatch(/source:\s*"\/audio\/:path\*"[\s\S]*?max-age=2592000/);
    expect(configSource).toMatch(/source:\s*"\/covers\/:path\*"[\s\S]*?max-age=2592000/);
  });

  it("keeps (app)/layout.tsx static, podcasts SSG, home-seo-hub unprefetched, and sw.js range-safe", () => {
    const appLayoutSource = readFileSync(
      join(process.cwd(), "src", "app", "(app)", "layout.tsx"),
      "utf8"
    );
    expect(appLayoutSource).not.toContain("auth(");
    expect(appLayoutSource).not.toContain("prisma");
    expect(appLayoutSource).toContain("<AppShellClient>");

    const podcastShowSource = readFileSync(
      join(process.cwd(), "src", "app", "(app)", "podcasts", "shows", "[showId]", "page.tsx"),
      "utf8"
    );
    expect(podcastShowSource).toContain("export const dynamicParams = false;");
    expect(podcastShowSource).toContain("export const revalidate = false;");
    expect(podcastShowSource).toContain("generateStaticParams");

    const podcastEpisodeSource = readFileSync(
      join(process.cwd(), "src", "app", "(app)", "podcasts", "[slug]", "page.tsx"),
      "utf8"
    );
    expect(podcastEpisodeSource).toContain("export const dynamicParams = false;");
    expect(podcastEpisodeSource).toContain("export const revalidate = false;");
    expect(podcastEpisodeSource).toContain("generateStaticParams");
    expect(podcastEpisodeSource).not.toContain("auth(");

    const homeSeoHubSource = readFileSync(
      join(process.cwd(), "src", "components", "shared", "home-seo-hub.tsx"),
      "utf8"
    );
    expect(homeSeoHubSource).toContain("prefetch={false}");

    const swSource = readFileSync(join(process.cwd(), "public", "sw.js"), "utf8");
    expect(swSource).toContain("/_next/static/");
    expect(swSource).toContain('request.headers.has("range")');
    expect(swSource).toContain('request.mode === "navigate"');
    expect(swSource).toContain("chunkmaster-static-");
  });

  it("marks external YouTube thumbnail Image tags unoptimized in shadowing views", () => {
    const filesToCheck = [
      ["src", "app", "(app)", "practice", "shadowing", "shadowing-gallery-client.tsx"],
      ["src", "app", "(app)", "practice", "shadowing", "[id]", "shadowing-studio-client.tsx"],
      ["src", "components", "practice", "shadowing-player.tsx"],
    ];

    for (const segments of filesToCheck) {
      const content = readFileSync(join(process.cwd(), ...segments), "utf8");
      expect(content, segments.join("/")).toContain("unoptimized");
    }
  });
});
