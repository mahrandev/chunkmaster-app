// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CardForm } from "@/components/cards/card-form";

let mockIsRTL = false;

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

vi.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({
    t: (key: string) => {
      const dict: Record<string, string> = {
        "cards.addNewTitle": mockIsRTL ? "إضافة بطاقة جديدة" : "Add New Flashcard",
        "cards.editTitle": mockIsRTL ? "تعديل البطاقة" : "Edit Flashcard",
        "vocabulary.arabicHintShow": "Show Arabic meaning",
        "vocabulary.arabicHintHide": "Hide Arabic meaning",
      };
      return dict[key] ?? key;
    },
    isRTL: mockIsRTL,
    showArabicAlways: false,
  }),
}));

vi.mock("@/components/shared/auth-modal-context", () => ({
  useAuthModal: () => ({
    openModal: vi.fn(),
  }),
}));

vi.mock("@/lib/tts", () => ({
  isArabicText: (text: string) => /[\u0600-\u06FF]/.test(text),
  speak: vi.fn(),
}));

describe("CardForm", () => {
  beforeEach(() => {
    mockIsRTL = false;
  });

  afterEach(() => {
    cleanup();
  });

  it("removes the obsolete TTS Language selector and keeps Word Type full-width when expanded", () => {
    render(<CardForm categories={["General"]} />);

    expect(screen.queryByText(/TTS Language/i)).toBeNull();
    expect(screen.queryByText(/لغة نطق الكلمات/i)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Optional Details/i }));

    const wordTypeTrigger = document.getElementById("word-type");
    expect(wordTypeTrigger).not.toBeNull();
    expect(wordTypeTrigger?.className).toContain("w-full");

    const nativeWordTypeSelect = document.querySelector<HTMLSelectElement>(
      'select[name="wordType"]'
    );
    expect(nativeWordTypeSelect?.textContent).toContain("Phrasal Verb (phr. v.)");
    expect(nativeWordTypeSelect?.textContent).toContain("Preposition (prep.)");
  });

  it("keeps the Arabic Meaning input hidden behind the globe button until toggled", () => {
    render(<CardForm categories={["General"]} />);

    expect(document.getElementById("meaning-ar")).toBeNull();

    const toggle = screen.getByRole("button", { name: "Show Arabic meaning" });
    fireEvent.click(toggle);

    const input = document.getElementById("meaning-ar") as HTMLInputElement | null;
    expect(input).not.toBeNull();
    expect(input?.getAttribute("dir")).toBe("rtl");
    expect(input?.getAttribute("lang")).toBe("ar");
  });

  it("renders a localized Arabic title when isRTL is true and no title prop is passed", () => {
    mockIsRTL = true;
    render(<CardForm categories={["General"]} />);

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("إضافة بطاقة جديدة");
  });
});
