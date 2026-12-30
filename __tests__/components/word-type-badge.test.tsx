// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { WordTypeBadge } from "@/components/shared/word-type-badge";

describe("WordTypeBadge", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders short dictionary abbreviations with dir=ltr and EN tooltip", () => {
    render(<WordTypeBadge wordType="Verb" />);
    const badge = screen.getByText("v.");
    expect(badge.getAttribute("dir")).toBe("ltr");
    expect(badge.getAttribute("lang")).toBe("en");
    expect(badge.getAttribute("title")).toBe("Verb");
    expect(badge.getAttribute("aria-label")).toBe("Verb");
  });

  it("normalizes granular tags and displays bilingual tooltip in Arabic locale", () => {
    render(<WordTypeBadge wordType="noun phrase" locale="ar" size="xs" />);
    const badge = screen.getByText("phr.");
    expect(badge.getAttribute("title")).toBe("Phrase · عبارة");
  });

  it("supports full readable variant for public dictionary pages", () => {
    render(<WordTypeBadge wordType="adj." variant="full" size="md" />);
    expect(screen.getByText("Adjective")).not.toBeNull();
  });

  it("returns null for N/A, Word, and empty values", () => {
    const { container } = render(
      <>
        <WordTypeBadge wordType="N/A" />
        <WordTypeBadge wordType="Word" />
        <WordTypeBadge wordType="" />
        <WordTypeBadge wordType={null} />
      </>
    );
    expect(container.innerHTML).toBe("");
  });
});
