import { describe, it, expect, vi, beforeEach } from "vitest";
import { ThinkingLevel } from "@google/genai";
import { generateContentWithGemini, parseGeminiError } from "@/lib/gemini";

// Mock the generateContent function
const mockGenerateContent = vi.fn();

// Mock @google/genai using a real class constructor
vi.mock("@google/genai", () => {
  return {
    ThinkingLevel: {
      LOW: "LOW",
      MEDIUM: "MEDIUM",
      HIGH: "HIGH",
      MINIMAL: "MINIMAL",
    },
    GoogleGenAI: class {
      models = {
        generateContent: mockGenerateContent,
      };
    },
  };
});

describe("Gemini Library Utility - Pure functions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("generateContentWithGemini", () => {
    it("calls Gemini model directly and returns response on success", async () => {
      const mockResponse = { text: "gemini success response" };
      mockGenerateContent.mockResolvedValueOnce(mockResponse);

      const result = await generateContentWithGemini(
        "test-key",
        "gemini-3.5-flash-lite",
        "Hello",
        {}
      );

      expect(result).toEqual(mockResponse);
    });

    it("forwards options.abortSignal into GoogleGenAI config.abortSignal", async () => {
      const mockResponse = { text: "ok" };
      mockGenerateContent.mockResolvedValueOnce(mockResponse);
      const controller = new AbortController();

      await generateContentWithGemini("test-key", "gemini-3.8-flash", "Hello", {
        responseMimeType: "application/json",
        abortSignal: controller.signal,
      });

      expect(mockGenerateContent).toHaveBeenCalledWith(
        expect.objectContaining({
          config: expect.objectContaining({
            responseMimeType: "application/json",
            abortSignal: controller.signal,
          }),
        })
      );
    });

    it("automatically sets thinkingConfig LOW for gemini-helium and gemini-4-* models", async () => {
      mockGenerateContent
        .mockResolvedValueOnce({ text: "ok" })
        .mockResolvedValueOnce({ text: "ok" });

      await generateContentWithGemini("test-key", "gemini-helium", "Hello", {
        responseMimeType: "application/json",
      });

      expect(mockGenerateContent).toHaveBeenCalledWith(
        expect.objectContaining({
          model: "gemini-helium",
          config: expect.objectContaining({
            responseMimeType: "application/json",
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          }),
        })
      );

      await generateContentWithGemini("test-key", "gemini-4-helium", "Hello", {
        responseMimeType: "application/json",
      });

      expect(mockGenerateContent).toHaveBeenCalledWith(
        expect.objectContaining({
          model: "gemini-4-helium",
          config: expect.objectContaining({
            responseMimeType: "application/json",
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          }),
        })
      );
    });

    it("does not attach thinkingConfig to non-Gemini-4 models unless explicitly requested", async () => {
      mockGenerateContent.mockResolvedValueOnce({ text: "ok" });

      await generateContentWithGemini("test-key", "gemini-3.5-flash-lite", "Hello", {
        responseMimeType: "application/json",
      });

      const callConfig = mockGenerateContent.mock.calls[0][0].config;
      expect(callConfig.thinkingConfig).toBeUndefined();
    });
  });

  describe("parseGeminiError", () => {
    // 429 Rate limits
    it("handles 429 / RESOURCE_EXHAUSTED errors", () => {
      const err = { status: 429, message: "Quota exceeded" };
      expect(parseGeminiError(err, "ar")).toContain("تم تجاوز حد طلبات");
      expect(parseGeminiError(err, "en")).toContain("limit exceeded");

      const errString = "Error: RESOURCE_EXHAUSTED details...";
      expect(parseGeminiError(errString, "ar")).toContain("تم تجاوز حد طلبات");
      expect(parseGeminiError(errString, "en")).toContain("limit exceeded");
    });

    // 503 Overloads
    it("handles 503 / UNAVAILABLE errors", () => {
      const err = { status: 503, message: "Service Unavailable" };
      expect(parseGeminiError(err, "ar")).toContain("تواجه ضغطاً كبيراً");
      expect(parseGeminiError(err, "en")).toContain("temporarily overloaded");

      const errString = "Error details: UNAVAILABLE or high demand";
      expect(parseGeminiError(errString, "ar")).toContain("تواجه ضغطاً كبيراً");
      expect(parseGeminiError(errString, "en")).toContain("temporarily overloaded");
    });

    // 403 API keys
    it("handles 403 / 401 API key errors", () => {
      const err = { status: 403, message: "API key not valid" };
      expect(parseGeminiError(err, "ar")).toContain("مفتاح الـ API");
      expect(parseGeminiError(err, "en")).toContain("API key configuration");

      const errString = "API key expired or invalid";
      expect(parseGeminiError(errString, "ar")).toContain("مفتاح الـ API");
      expect(parseGeminiError(errString, "en")).toContain("API key configuration");
    });

    // Generic error
    it("keeps raw provider details out of both localized errors", () => {
      const err = new Error("Network timeout");
      expect(parseGeminiError(err, "ar")).toContain("فشل الاتصال");
      expect(parseGeminiError(err, "ar")).not.toContain("Network timeout");
      expect(parseGeminiError(err, "en")).toContain("Failed to contact");
      expect(parseGeminiError(err, "en")).not.toContain("Network timeout");
    });
  });
});
