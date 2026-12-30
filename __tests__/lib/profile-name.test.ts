import { describe, expect, it } from "vitest";
import {
  DISPLAY_NAME_MAX_LENGTH,
  formatTwoPartDisplayName,
  getDisplayNameInitials,
  isValidDisplayName,
  normalizeDisplayNameInput,
  sanitizeEnglishDisplayName,
} from "@/lib/profile-name";
import { profileUpdateSchema } from "@/lib/profile-validation";

describe("profile-name helpers & validation", () => {
  it("normalizes repeated spaces and enforces strict English 2-word rules", () => {
    expect(normalizeDisplayNameInput("  Alex   Taylor  ")).toBe("Alex Taylor");

    const validNames = [
      "Alex Taylor",
      "Abdel_Rahman Ali",
      "Al-Mansour",
      "Nadia",
      "K Airk",
      "Alex_Ali",
      "A".repeat(DISPLAY_NAME_MAX_LENGTH),
    ];
    for (const name of validNames) {
      expect(isValidDisplayName(name), `Expected valid: ${name}`).toBe(true);
      expect(profileUpdateSchema.safeParse({ name }).success, `Schema valid: ${name}`).toBe(true);
    }

    const invalidNames = [
      "",
      "A",
      "A".repeat(DISPLAY_NAME_MAX_LENGTH + 1),
      "أحمد علي",
      "Alex Ali Taylor",
      "Ahmed 123",
      "Alex 😀",
      "Abdo_",
      "_Abdo",
      "Abdo__Ali",
      "Abdo--Ali",
      "learner@example.com",
      "Dr. Alex",
    ];
    for (const name of invalidNames) {
      expect(isValidDisplayName(name), `Expected invalid: ${name}`).toBe(false);
      expect(profileUpdateSchema.safeParse({ name }).success, `Schema invalid: ${name}`).toBe(false);
    }
  });

  it("sanitizes Arabic names, honorifics, diacritics, compounds, junk, and fallbacks without throwing", () => {
    const cases: Array<[string | null | undefined, string | null | undefined, string]> = [
      ["سارة عبد الرحيم كريم كريم", null, "Sara Abdelrahim"],
      ["د. طارق إبراهيم سالم", null, "Tarek Ibrahim"],
      ["عبد الرحمن سامي", null, "Abdelrahman Samy"],
      ["آسر ابوالليل", null, "Asser Abolleil"],
      ["نور المنصوري", null, "Nour Elmnswry"],
      ["Omar Abd Elazem", null, "Omar Abdelazem"],
      ["Karim Abd ElRazik", null, "Karim Abdelrazik"],
      ["Youssef EL TAWEL", null, "Youssef Eltawel"],
      ["ben salem lina", null, "Bensalem Lina"],
      ["Hana Apo Dalal", null, "Hana Abodalal"],
      ["Darliné", null, "Darline"],
      ["Baccalauréat Student", null, "Baccalaureat Student"],
      ["Matteo “Matt”", null, "Matteo Matt"],
      ["Sami Farid (top.007)", null, "Sami Farid"],
      ["Exampleuser32agmaıl. Com Rana", null, "Rana"],
      ["sa3780 Sa", null, "Sa"],
      ["sunrise girl -شروق", null, "Sunrise Girl"],
      ["LAYLA HASSAN FAHMY", null, "Layla Hassan"],
      ["", "john.doe_99@example.com", "John Doe"],
      [null, "!!!@example.com", "Learner"],
      ["😀🔥🚀", "", "Learner"],
      ["عبدالرحمن_خالد المنصور", null, "Abdelrahman Khaled"],
    ];

    for (const [raw, email, expected] of cases) {
      const output = sanitizeEnglishDisplayName(raw, email);
      expect(output, `Input ${JSON.stringify(raw)}`).toBe(expected);
      expect(isValidDisplayName(output), `Output not valid: ${output}`).toBe(true);
    }

    // Overly long 2-word names clamp safely to 25 chars
    const longTwoWords = sanitizeEnglishDisplayName("Mohammed AbdelrahmanElmasry");
    expect(longTwoWords.length).toBeLessThanOrEqual(DISPLAY_NAME_MAX_LENGTH);
    expect(isValidDisplayName(longTwoWords)).toBe(true);
  });

  it("formats up to two words and computes clean initials", () => {
    expect(formatTwoPartDisplayName("Alex Taylor Ali")).toBe("Alex Taylor");
    expect(formatTwoPartDisplayName("  Nadia  ")).toBe("Nadia");
    expect(formatTwoPartDisplayName("")).toBe("Learner");
    expect(formatTwoPartDisplayName(null, "User")).toBe("User");

    expect(getDisplayNameInitials("Alex Taylor")).toBe("AT");
    expect(getDisplayNameInitials("Abdel_Rahman Ali")).toBe("AA");
    expect(getDisplayNameInitials("Nadia")).toBe("NA");
    expect(getDisplayNameInitials("")).toBe("U");
  });
});
