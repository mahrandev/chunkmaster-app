import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

function readRepoFile(...segments: string[]): string {
  return readFileSync(join(ROOT, ...segments), "utf8");
}

function extractCssBlock(css: string, selectorPattern: RegExp): string {
  const match = css.match(selectorPattern);
  expect(match, `Expected CSS block matching ${selectorPattern}`).not.toBeNull();
  return match?.[1] ?? "";
}

function extractCssVarValue(block: string, varName: string): string {
  const regex = new RegExp(`${varName}\\s*:\\s*([^;]+);`);
  const match = block.match(regex);
  expect(match, `Expected ${varName} declaration in CSS block`).not.toBeNull();
  return match?.[1] ?? "";
}

describe("Typography font configuration (next/font/google + globals.css)", () => {
  it("loads Cairo and Outfit variable fonts in src/app/layout.tsx and attaches variables to <html>", () => {
    const layoutSource = readRepoFile("src", "app", "layout.tsx");

    const fontImportMatch = layoutSource.match(
      /import\s*\{([^}]+)\}\s*from\s*["']next\/font\/google["']/
    );
    expect(fontImportMatch).not.toBeNull();
    const importedFonts = fontImportMatch?.[1] ?? "";
    expect(importedFonts).toMatch(/\bCairo\b/);
    expect(importedFonts).toMatch(/\bOutfit\b/);

    const cairoConfigMatch = layoutSource.match(
      /const\s+cairo\s*=\s*Cairo\s*\(\s*\{([^}]*)\}\s*\)/
    );
    expect(cairoConfigMatch).not.toBeNull();
    const cairoConfig = cairoConfigMatch?.[1] ?? "";
    const cairoSubsetsMatch = cairoConfig.match(/subsets\s*:\s*\[([^\]]*)\]/);
    expect(cairoSubsetsMatch).not.toBeNull();
    const cairoSubsets = cairoSubsetsMatch?.[1] ?? "";
    expect(cairoSubsets).toMatch(/["']arabic["']/);
    expect(cairoSubsets).toMatch(/["']latin["']/);
    expect(cairoConfig).toMatch(/weight\s*:\s*["']variable["']/);
    expect(cairoConfig).toMatch(/display\s*:\s*["']swap["']/);
    expect(cairoConfig).toMatch(/variable\s*:\s*["']--font-cairo-loaded["']/);

    const outfitConfigMatch = layoutSource.match(
      /const\s+outfit\s*=\s*Outfit\s*\(\s*\{([^}]*)\}\s*\)/
    );
    expect(outfitConfigMatch).not.toBeNull();
    const outfitConfig = outfitConfigMatch?.[1] ?? "";
    const outfitSubsetsMatch = outfitConfig.match(/subsets\s*:\s*\[([^\]]*)\]/);
    expect(outfitSubsetsMatch).not.toBeNull();
    const outfitSubsets = outfitSubsetsMatch?.[1] ?? "";
    expect(outfitSubsets).toMatch(/["']latin["']/);
    expect(outfitConfig).toMatch(/weight\s*:\s*["']variable["']/);
    expect(outfitConfig).toMatch(/display\s*:\s*["']swap["']/);
    expect(outfitConfig).toMatch(/variable\s*:\s*["']--font-outfit-loaded["']/);

    const htmlTagMatch = layoutSource.match(/<html\b([\s\S]*?)>/);
    expect(htmlTagMatch).not.toBeNull();
    const htmlTag = htmlTagMatch?.[0] ?? "";
    expect(htmlTag).toMatch(/className=\{[\s\S]*\$\{cairo\.variable\}/);
    expect(htmlTag).toMatch(/className=\{[\s\S]*\$\{outfit\.variable\}/);
  });

  it("wires --font-outfit-loaded and --font-cairo-loaded across @theme inline, :root, and html[lang=\"ar\"] without .dark overrides", () => {
    const globalsCss = readRepoFile("src", "app", "globals.css");

    const themeBlock = extractCssBlock(globalsCss, /@theme\s+inline\s*\{([^}]*)\}/);
    const rootBlock = extractCssBlock(globalsCss, /:root\s*\{([^}]*)\}/);
    const darkBlock = extractCssBlock(globalsCss, /\.dark\s*\{([^}]*)\}/);
    const htmlArBlock = extractCssBlock(
      globalsCss,
      /html\[lang=["']ar["']\]\s*\{([^}]*)\}/
    );
    const htmlArFontOutfitBlock = extractCssBlock(
      globalsCss,
      /html\[lang=["']ar["']\]\s+\.font-outfit\s*\{([^}]*)\}/
    );

    const fontSans = extractCssVarValue(themeBlock, "--font-sans");
    const sansOutfitIdx = fontSans.indexOf("var(--font-outfit-loaded)");
    const sansCairoIdx = fontSans.indexOf("var(--font-cairo-loaded)");
    expect(sansOutfitIdx).toBeGreaterThanOrEqual(0);
    expect(sansCairoIdx).toBeGreaterThan(sansOutfitIdx);

    const fontHeading = extractCssVarValue(themeBlock, "--font-heading");
    const headingOutfitIdx = fontHeading.indexOf("var(--font-outfit-loaded)");
    const headingCairoIdx = fontHeading.indexOf("var(--font-cairo-loaded)");
    expect(headingOutfitIdx).toBeGreaterThanOrEqual(0);
    expect(headingCairoIdx).toBeGreaterThan(headingOutfitIdx);

    expect(extractCssVarValue(themeBlock, "--font-outfit")).toContain(
      "var(--font-outfit-loaded)"
    );
    expect(extractCssVarValue(themeBlock, "--font-cairo")).toContain(
      "var(--font-cairo-loaded)"
    );

    expect(extractCssVarValue(rootBlock, "--font-outfit")).toContain(
      "var(--font-outfit-loaded)"
    );
    expect(extractCssVarValue(rootBlock, "--font-cairo")).toContain(
      "var(--font-cairo-loaded)"
    );

    const normalizedHtmlAr = htmlArBlock.replace(/\s+/g, " ").trim();
    expect(normalizedHtmlAr).toContain(
      "font-family: var(--font-cairo-loaded), var(--font-outfit-loaded), sans-serif;"
    );

    const normalizedHtmlArFontOutfit = htmlArFontOutfitBlock
      .replace(/\s+/g, " ")
      .trim();
    const htmlArFontOutfitFamilyMatch = normalizedHtmlArFontOutfit.match(
      /font-family\s*:\s*([^;}]+)/
    );
    expect(htmlArFontOutfitFamilyMatch).not.toBeNull();
    const htmlArFontOutfitFamily = htmlArFontOutfitFamilyMatch?.[1]?.trim() ?? "";
    expect(htmlArFontOutfitFamily.startsWith("var(--font-cairo-loaded)")).toBe(
      true
    );

    expect(darkBlock).not.toMatch(/font-family\s*:|--font-/);
  });
});
