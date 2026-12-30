import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import RootOgImage from "@/app/opengraph-image";
import TestsOgImage from "@/app/(app)/tests/opengraph-image";
import ShadowingOgImage from "@/app/(app)/practice/shadowing/opengraph-image";
import DictionaryOgImage from "@/app/dictionary/opengraph-image";
import TopicOgImage, {
  generateStaticParams as generateTopicOgStaticParams,
} from "@/app/dictionary/topics/[topic]/opengraph-image";
import BlogOgImage, {
  generateStaticParams as generateBlogOgStaticParams,
} from "@/app/blog/[slug]/opengraph-image";
import { blogPosts } from "@/data/blog-posts";
import { SPECIALIZED_BOOKS } from "@/data/specialized-books";
import { toOgSafeText } from "@/lib/og-theme";

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47] as const;

async function expectValidPngResponse(response: Response) {
  expect(response.headers.get("content-type")).toContain("image/png");
  const buffer = Buffer.from(await response.arrayBuffer());
  expect(buffer.byteLength).toBeGreaterThan(1000);
  expect([...buffer.subarray(0, 4)]).toEqual([...PNG_MAGIC]);
}

describe("PWA manifest, icons, splash assets & dynamic OG images", () => {
  it("provides a rich PWA manifest with icons, screenshots, and shortcuts", () => {
    const raw = readFileSync(join(process.cwd(), "public", "manifest.json"), "utf8");
    const manifest = JSON.parse(raw) as {
      name: string;
      short_name: string;
      background_color: string;
      theme_color: string;
      icons: Array<{ src: string; sizes: string; purpose?: string }>;
      screenshots: Array<{ src: string; form_factor: string }>;
      shortcuts: Array<{ url: string }>;
    };

    expect(manifest.name).toBe("ChunkMaster");
    expect(manifest.short_name).toBe("Chunk");
    expect(manifest.background_color).toBe("#ffffff");
    expect(manifest.theme_color).toBe("#ffffff");
    expect(manifest.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ src: "/pwa/icon-192.png?v=7", sizes: "192x192", purpose: "any" }),
        expect.objectContaining({ src: "/pwa/icon-512.png?v=7", sizes: "512x512", purpose: "any" }),
        expect.objectContaining({
          src: "/pwa/icon-maskable-512.png?v=7",
          sizes: "512x512",
          purpose: "maskable",
        }),
      ])
    );
    expect(manifest.icons.some((icon) => icon.src.includes("icon.svg"))).toBe(false);
    expect(manifest.screenshots).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ src: "/pwa/screenshot-mobile.png?v=7", form_factor: "narrow" }),
        expect.objectContaining({ src: "/pwa/screenshot-wide.png?v=7", form_factor: "wide" }),
      ])
    );
    expect(manifest.shortcuts.map((s) => s.url)).toEqual(
      expect.arrayContaining(["/study", "/tests", "/practice/shadowing", "/listening"])
    );
  });

  it("ships all 7 valid PNG PWA assets, multi-size favicon.ico, public Brain icon.svg, and Light Mode layout", () => {
    const pwaFiles = [
      "icon-192.png",
      "icon-512.png",
      "icon-maskable-512.png",
      "apple-touch-icon.png",
      "splash-portrait.png",
      "screenshot-mobile.png",
      "screenshot-wide.png",
    ];

    for (const file of pwaFiles) {
      const fullPath = join(process.cwd(), "public", "pwa", file);
      expect(existsSync(fullPath), `${file} missing`).toBe(true);
      const data = readFileSync(fullPath);
      expect(data.byteLength, `${file} too small`).toBeGreaterThan(1000);
      expect([...data.subarray(0, 4)], `${file} invalid PNG header`).toEqual([...PNG_MAGIC]);
    }

    for (const smallFavicon of ["favicon-16x16.png", "favicon-32x32.png"]) {
      const fullPath = join(process.cwd(), "public", "pwa", smallFavicon);
      expect(existsSync(fullPath), `${smallFavicon} missing`).toBe(true);
      const data = readFileSync(fullPath);
      expect(data.byteLength, `${smallFavicon} too small`).toBeGreaterThan(100);
      expect([...data.subarray(0, 4)], `${smallFavicon} invalid PNG header`).toEqual([...PNG_MAGIC]);
    }

    const icoPath = join(process.cwd(), "public", "favicon.ico");
    expect(existsSync(icoPath), "public/favicon.ico missing").toBe(true);
    const ico = readFileSync(icoPath);
    expect([...ico.subarray(0, 4)]).toEqual([0x00, 0x00, 0x01, 0x00]);
    expect(ico.readUInt16LE(4)).toBe(3);

    const icoSizes: number[] = [];
    for (let i = 0; i < 3; i += 1) {
      const base = 6 + i * 16;
      const width = ico.readUInt8(base) || 256;
      const height = ico.readUInt8(base + 1) || 256;
      const bytesInRes = ico.readUInt32LE(base + 8);
      const imageOffset = ico.readUInt32LE(base + 12);
      expect(width).toBe(height);
      expect(imageOffset + bytesInRes).toBeLessThanOrEqual(ico.byteLength);
      expect([...ico.subarray(imageOffset, imageOffset + 4)]).toEqual([...PNG_MAGIC]);
      icoSizes.push(width);
    }
    expect(icoSizes).toEqual([16, 32, 48]);

    // Single-source favicon: no app/ file-convention icon files competing with metadata.icons
    expect(existsSync(join(process.cwd(), "src", "app", "icon.svg"))).toBe(false);
    expect(existsSync(join(process.cwd(), "src", "app", "favicon.ico"))).toBe(false);
    expect(existsSync(join(process.cwd(), "src", "app", "apple-icon.svg"))).toBe(false);

    const iconSvgContent = readFileSync(
      join(process.cwd(), "public", "icon.svg"),
      "utf8"
    );
    expect(iconSvgContent).toContain("M12 5V18");

    const layoutContent = readFileSync(
      join(process.cwd(), "src", "app", "layout.tsx"),
      "utf8"
    );
    expect(layoutContent).toContain("/manifest.json?v=7");
    expect(layoutContent).toContain("/icon.svg?v=7");
    expect(layoutContent).toContain("/pwa/favicon-32x32.png?v=7");
    expect(layoutContent).toContain("/pwa/favicon-16x16.png?v=7");
    expect(layoutContent).toContain("/pwa/icon-192.png?v=7");
    expect(layoutContent).toContain("/favicon.ico?v=7");
    expect(layoutContent).toContain("/pwa/apple-touch-icon.png?v=7");
    expect(layoutContent).toContain("/pwa/splash-portrait.png?v=7");
    expect(layoutContent).toContain('title: "Chunk"');
    expect(layoutContent).not.toMatch(/themeColor\s*:/);
    expect(layoutContent).toContain("@/lib/theme-color");
    expect(layoutContent).not.toContain("#090d1a");
    expect(layoutContent).not.toContain('id="chunkmaster-pwa-splash"');
    expect(layoutContent).not.toContain("data-pwa-boot");

    const nextConfigContent = readFileSync(
      join(process.cwd(), "next.config.ts"),
      "utf8"
    );
    expect(nextConfigContent).toContain('source: "/favicon.ico"');

    const pwaExpContent = readFileSync(
      join(process.cwd(), "src", "components", "shared", "pwa-experience.tsx"),
      "utf8"
    );
    expect(pwaExpContent).toContain("unoptimized");
    expect(pwaExpContent).not.toContain("splashState");
    expect(pwaExpContent).not.toContain("data-pwa-boot");
  });

  it("sanitizes non-Latin text safely for Satori OG cards", () => {
    expect(
      toOgSafeText("الدليل الشامل لحفظ الكلمات (FSRS)", "Fallback Title")
    ).toBe("Fallback Title");
    expect(
      toOgSafeText("الدليل الشامل بدون إنجليزي", "Fallback Title")
    ).toBe("Fallback Title");
    expect(toOgSafeText('Meaning of "agree" (موافق)', "Fallback Title")).toBe(
      'Meaning of "agree"'
    );
    expect(toOgSafeText("Legal English Chunks", "Fallback Title")).toBe(
      "Legal English Chunks"
    );
  });

  it("generates valid PNG OpenGraph images across public routes without per-word dynamic OG routes", async () => {
    expect(
      existsSync(
        join(process.cwd(), "src", "app", "dictionary", "[word]", "opengraph-image.tsx")
      )
    ).toBe(false);
    expect(
      existsSync(
        join(process.cwd(), "src", "app", "dictionary", "[word]", "twitter-image.tsx")
      )
    ).toBe(false);

    const blogOgParams = await generateBlogOgStaticParams();
    expect(blogOgParams.length).toBeGreaterThanOrEqual(16);
    expect(blogOgParams).toEqual(
      blogPosts.map((post) => ({ slug: post.slug }))
    );

    const topicOgParams = await generateTopicOgStaticParams();
    expect(topicOgParams).toHaveLength(SPECIALIZED_BOOKS.length);
    expect(topicOgParams).toEqual(
      SPECIALIZED_BOOKS.map((book) => ({ topic: book.topicSlug }))
    );

    await expectValidPngResponse(RootOgImage());
    await expectValidPngResponse(TestsOgImage());
    await expectValidPngResponse(ShadowingOgImage());
    await expectValidPngResponse(DictionaryOgImage());
    await expectValidPngResponse(
      await TopicOgImage({ params: Promise.resolve({ topic: "legal-english" }) })
    );
    await expectValidPngResponse(
      await BlogOgImage({
        params: Promise.resolve({ slug: "fsrs-vs-sm2-spaced-repetition" }),
      })
    );
    await expectValidPngResponse(
      await BlogOgImage({
        params: Promise.resolve({
          slug: "arabic-guide-spaced-repetition-english-vocabulary",
        }),
      })
    );
  }, 15000);
});
