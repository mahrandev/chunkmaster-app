// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CourseSeoPreview } from "@/components/courses/course-seo-preview";
import { LISTENING_TRACKS } from "@/data/listening-tracks";
import { SHADOWING_CLIPS } from "@/data/shadowing-clips";
import type { ReadingItem } from "@/types";
import type { EssentialMainWord } from "@/types/vocabulary";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
    href: string | { pathname?: string };
    children?: ReactNode;
  }) => (
    <a href={typeof href === "string" ? href : (href?.pathname ?? "#")} {...props}>
      {children}
    </a>
  ),
}));

describe("CourseSeoPreview", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("stays a pure Server Component with zero client directives", () => {
    const source = readFileSync(
      join(process.cwd(), "src", "components", "courses", "course-seo-preview.tsx"),
      "utf8"
    );
    expect(source).not.toContain('"use client"');
    expect(source).not.toContain("'use client'");
  });

  it("renders reading excerpt (first 2 paragraphs), chapter list, and placement CTA when locked", () => {
    const item: ReadingItem = {
      id: "alice_wonderland",
      type: "BOOK",
      genre: "Novels",
      genreAr: "روايات",
      title: "Alice's Adventures in Wonderland",
      titleAr: "أليس في بلاد العجائب",
      author: "Lewis Carroll",
      difficulty: "B1",
      category: "Literature",
      coverGradient: { from: "#2563eb", to: "#0ea5e9" },
      iconName: "BookOpen",
      description: "A classic novel following Alice down the rabbit hole.",
      descriptionAr: "رواية كلاسيكية تتبع مغامرة أليس في عالم عجيب.",
      chapters: [
        {
          index: 0,
          title: "Down the Rabbit-Hole",
          titleAr: "إلى جحر الأرنب",
          paragraphs: [
            { index: 0, text: "First preview paragraph of Wonderland." },
            { index: 1, text: "Second preview paragraph of Wonderland." },
            { index: 2, text: "Third gated paragraph should not appear." },
          ],
        },
        {
          index: 1,
          title: "The Pool of Tears",
          paragraphs: [{ index: 0, text: "Chapter 2 content." }],
        },
      ],
    };

    const { container } = render(
      <CourseSeoPreview
        kind="reading"
        item={item}
        requiredLevel="B1"
        maxUnlockedLevel="A1"
        backHref="/reading?level=A1"
      />
    );

    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain(
      "Alice's Adventures in Wonderland"
    );
    expect(container.textContent).toContain("First preview paragraph of Wonderland.");
    expect(container.textContent).toContain("Second preview paragraph of Wonderland.");
    expect(container.textContent).not.toContain("Third gated paragraph should not appear.");
    expect(container.textContent).toContain("The Pool of Tears");
    expect(container.querySelector('a[href="/tests?tab=placement"]')).not.toBeNull();
  });

  it("renders listening grammar & key chunks preview while keeping dialogue segments hidden", () => {
    const track = LISTENING_TRACKS.find((t) => t.level === "B2") ?? LISTENING_TRACKS[0];

    const { container } = render(
      <CourseSeoPreview
        kind="listening"
        track={track}
        requiredLevel={track.level}
        maxUnlockedLevel="A1"
        backHref="/listening?level=A1"
      />
    );

    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain(
      track.grammarFocus.topicEn
    );
    expect(container.textContent).toContain(track.grammarFocus.patternFormula);
    expect(container.textContent).toContain(track.keyChunks[0].chunk);
    // Blind first listen protection: full dialogue segments stay hidden
    expect(container.textContent).not.toContain(track.segments[0].text);
    expect(container.querySelector('a[href="/tests?tab=placement"]')).not.toBeNull();
  });

  it("renders shadowing scene title, description, and key chunks preview", () => {
    const clip = SHADOWING_CLIPS.find((c) => c.difficulty === "A2") ?? SHADOWING_CLIPS[0];

    const { container } = render(
      <CourseSeoPreview
        kind="shadowing"
        clip={clip}
        requiredLevel={clip.difficulty}
        maxUnlockedLevel="A1"
        backHref="/practice/shadowing?level=A1"
      />
    );

    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain(clip.titleEn);
    expect(container.textContent).toContain(clip.descriptionEn);
    const firstChunk = clip.cues.flatMap((c) => c.keyChunks ?? [])[0];
    if (firstChunk) {
      expect(container.textContent).toContain(firstChunk.chunk);
    }
    expect(container.querySelector('a[href="/tests?tab=placement"]')).not.toBeNull();
  });

  it("renders vocabulary unit reference table with prefetch={false} dictionary links", () => {
    const words: EssentialMainWord[] = [
      {
        id: "w1",
        book: 2,
        unit: 1,
        word: "anxious",
        ipa: "ˈæŋkʃəs",
        type: "main",
        meaning_clean: "Feeling worried or nervous.",
        meaningAr: "قلق / متوتر",
        example_clean: "She felt anxious before the exam.",
      },
    ];

    const { container } = render(
      <CourseSeoPreview
        kind="vocabulary"
        bookNum={2}
        unitNum={1}
        words={words}
        requiredLevel="A2"
        maxUnlockedLevel="A1"
        backHref="/vocabulary?level=A1"
      />
    );

    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("Book 2 · Unit 1");
    expect(container.querySelector('a[href="/dictionary/anxious"]')).not.toBeNull();
    expect(container.textContent).toContain("Feeling worried or nervous.");
    expect(container.textContent).toContain("قلق / متوتر");
  });
});
