// @vitest-environment happy-dom

import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

let mockShowArabicAlways = false;

vi.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({
    locale: "en",
    isRTL: false,
    showArabicAlways: mockShowArabicAlways,
    setShowArabicAlways: vi.fn(),
    setLocale: vi.fn(),
    isPending: false,
    t: (key: string) => key,
  }),
}));

import { ArabicHint } from "@/components/shared/arabic-hint";

describe("ArabicHint", () => {
  beforeEach(() => {
    mockShowArabicAlways = false;
  });

  it("renders nothing when meaningAr is empty or null", () => {
    const { container } = render(<ArabicHint meaningAr={null} />);
    expect(container.firstChild).toBeNull();
  });

  it("hides Arabic text from the DOM by default and reveals it with dir='rtl' on click", () => {
    render(<ArabicHint meaningAr="يوافق" />);

    expect(screen.queryByText("يوافق")).toBeNull();

    const btn = screen.getByRole("button", { name: "vocabulary.arabicHintShow" });
    expect(btn.getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(btn);

    const revealed = screen.getByText("يوافق");
    expect(revealed).toBeTruthy();
    expect(revealed.getAttribute("dir")).toBe("rtl");
    expect(revealed.getAttribute("lang")).toBe("ar");
    expect(btn.getAttribute("aria-expanded")).toBe("true");
  });

  it("reveals Arabic immediately when showArabicAlways is enabled", () => {
    mockShowArabicAlways = true;
    render(<ArabicHint meaningAr="اتفاق" />);

    const revealed = screen.getByText("اتفاق");
    expect(revealed).toBeTruthy();
    expect(revealed.getAttribute("dir")).toBe("rtl");
  });

  it("supports custom revealed content and a toggle when Arabic is empty", () => {
    render(
      <ArabicHint meaningAr="" showToggleWhenEmpty>
        <input aria-label="Arabic draft" defaultValue="مسودة" dir="rtl" />
      </ArabicHint>
    );

    expect(screen.queryByLabelText("Arabic draft")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "vocabulary.arabicHintShow" }));
    expect(screen.getByLabelText("Arabic draft")).toBeTruthy();
  });
});
