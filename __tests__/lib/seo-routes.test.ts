import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { LISTENING_TRACKS } from "@/data/listening-tracks";
import { buildLlmsFullTxt, buildLlmsTxt } from "@/lib/llms-content";
import { NON_INDEXABLE_PATHS, PUBLIC_LLM_REFERENCE_PATHS } from "@/lib/seo";

function asArray<T>(value: T | T[] | undefined): T[] {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

describe("Phase 2 SEO & route consolidation", () => {
  it("removes legacy /practice from NON_INDEXABLE_PATHS and keeps /practice/shadowing public", () => {
    expect(NON_INDEXABLE_PATHS).not.toContain("/practice");
    expect(PUBLIC_LLM_REFERENCE_PATHS).toContain("/practice/shadowing");
    expect(PUBLIC_LLM_REFERENCE_PATHS).not.toContain("/practice");
  });

  it("allows /practice/shadowing and does not disallow /practice in robots()", () => {
    const route = robots();
    const rules = asArray(route.rules);

    expect(rules.length).toBeGreaterThan(0);
    for (const rule of rules) {
      expect(asArray(rule.disallow)).not.toContain("/practice");
      expect(asArray(rule.allow)).toContain("/practice/shadowing");
    }
  });

  it("includes /practice/shadowing and excludes legacy /practice in sitemap()", () => {
    const urls = sitemap().map((entry) => entry.url);

    expect(urls).toContain("https://chunkmaster-v2.vercel.app/practice/shadowing");
    expect(urls).not.toContain("https://chunkmaster-v2.vercel.app/practice");
  });

  it("removes roleplay, legacy AI practice copy, and /practice from llms.txt and llms-full.txt", () => {
    const llms = buildLlmsTxt("https://chunkmaster-v2.vercel.app");
    const full = buildLlmsFullTxt("https://chunkmaster-v2.vercel.app");

    const legacyPattern = /roleplay|AI-assisted practice|private AI practice|authenticated AI practice/i;

    expect(llms).not.toMatch(legacyPattern);
    expect(full).not.toMatch(legacyPattern);

    expect(llms).not.toContain("private practice routes");
    expect(full).not.toContain("private practice routes");
    expect(llms).not.toContain("- `/practice`");
    expect(full).not.toContain("- `/practice`");

    expect(llms).toContain("https://chunkmaster-v2.vercel.app/practice/shadowing");
    expect(full).toContain("https://chunkmaster-v2.vercel.app/practice/shadowing");
  });

  it("configures permanent redirects from /practice to /practice/shadowing in next.config.ts and practice/page.tsx", () => {
    const nextConfigSource = readFileSync(join(process.cwd(), "next.config.ts"), "utf8");
    expect(nextConfigSource).toMatch(
      /\{[^}]*source:\s*["']\/practice["'][^}]*destination:\s*["']\/practice\/shadowing["'][^}]*permanent:\s*true[^}]*\}/
    );

    const practicePageSource = readFileSync(
      join(process.cwd(), "src", "app", "(app)", "practice", "page.tsx"),
      "utf8"
    );
    expect(practicePageSource).toMatch(
      /permanentRedirect\(\s*["']\/practice\/shadowing["']\s*\)/
    );
  });

  it("includes /listening across PUBLIC_LLM_REFERENCE_PATHS, sitemap() (including tracks), llms.txt, llms-full.txt, and removes noindex from /listening page", () => {
    expect(PUBLIC_LLM_REFERENCE_PATHS).toContain("/listening");

    const urls = sitemap().map((entry) => entry.url);
    expect(urls).toContain("https://chunkmaster-v2.vercel.app/listening");
    for (const track of LISTENING_TRACKS) {
      expect(urls).toContain(
        `https://chunkmaster-v2.vercel.app/listening/${encodeURIComponent(track.id)}`
      );
    }

    const llms = buildLlmsTxt("https://chunkmaster-v2.vercel.app");
    const full = buildLlmsFullTxt("https://chunkmaster-v2.vercel.app");
    expect(llms).toContain("https://chunkmaster-v2.vercel.app/listening");
    expect(full).toContain("https://chunkmaster-v2.vercel.app/listening");

    const listeningPageSource = readFileSync(
      join(process.cwd(), "src", "app", "(app)", "listening", "page.tsx"),
      "utf8"
    );
    expect(listeningPageSource).not.toMatch(/index:\s*false/);
    expect(listeningPageSource).toMatch(/canonical:\s*["']\/listening["']/);
    expect(listeningPageSource).toContain("serializeJsonLd(jsonLd)");
  });
});
