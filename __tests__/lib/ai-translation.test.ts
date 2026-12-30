import { describe, expect, it } from "vitest";
import { sanitizeArabicTranslation } from "@/lib/ai-translation";

describe("sanitizeArabicTranslation", () => {
  it("removes parenthetical English expansions from an Arabic translation", () => {
    expect(
      sanitizeArabicTranslation(
        "لَيْسَ (اختصار عامي لـ am not, is not, are not, has not, have not)"
      )
    ).toBe("لَيْسَ");
  });

  it("removes bracketed or inline Latin text while keeping the Arabic meaning", () => {
    expect(sanitizeArabicTranslation("يوافق (agree)")).toBe("يوافق");
    expect(sanitizeArabicTranslation("كلمة [word]")).toBe("كلمة");
    expect(sanitizeArabicTranslation("يذهب am/is/are إلى المدرسة")).toBe(
      "يذهب إلى المدرسة"
    );
  });

  it("keeps already-clean Arabic translations unchanged", () => {
    expect(sanitizeArabicTranslation("من ناحية أخرى")).toBe("من ناحية أخرى");
    expect(sanitizeArabicTranslation("  اتفاق  ")).toBe("اتفاق");
  });

  it("leaves non-Arabic values untouched so cache fixtures and Latin fallbacks are preserved", () => {
    expect(sanitizeArabicTranslation("testword-123")).toBe("testword-123");
    expect(sanitizeArabicTranslation("")).toBe("");
  });
});
