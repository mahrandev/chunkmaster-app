// @vitest-environment happy-dom
import type { FormEvent } from "react";
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { useCardForm } from "@/hooks/use-card-form";

const mockPush = vi.fn();
const mockRefresh = vi.fn();
const mockGuestAdd = vi.fn();
const mockGuestUpdate = vi.fn();
const mockGuestToArray = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    refresh: mockRefresh,
  }),
}));

vi.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    isRTL: false,
  }),
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock("@/lib/db/guest-db", () => ({
  getGuestDb: () => ({
    guestCards: {
      add: mockGuestAdd,
      update: mockGuestUpdate,
      toArray: mockGuestToArray,
    },
  }),
  generateGuestId: () => "guest-card-generated-1",
}));

function makeSubmitEvent(): FormEvent {
  return { preventDefault: vi.fn() } as unknown as FormEvent;
}

describe("useCardForm", () => {
  let dueDeltas: Array<number | undefined>;
  let onDueChanged: (event: Event) => void;

  beforeEach(() => {
    vi.clearAllMocks();
    mockGuestAdd.mockResolvedValue(undefined);
    mockGuestUpdate.mockResolvedValue(1);
    mockGuestToArray.mockResolvedValue([]);
    dueDeltas = [];
    onDueChanged = (event: Event) => {
      const custom = event as CustomEvent<{ delta?: number }>;
      dueDeltas.push(custom.detail?.delta);
    };
    window.addEventListener("chunkmaster-due-changed", onDueChanged);
  });

  afterEach(() => {
    cleanup();
    window.removeEventListener("chunkmaster-due-changed", onDueChanged);
    vi.unstubAllGlobals();
  });

  it("dispatches delta 1 and sends meaningAr on authenticated POST /api/cards returning status 201", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: vi.fn().mockResolvedValue({ card: { id: "auth-new-1" }, alreadyExists: false }),
    });
    vi.stubGlobal("fetch", mockFetch);

    const { result } = renderHook(() =>
      useCardForm({ categories: ["General"], isGuest: false })
    );

    act(() => {
      result.current.setChunk("break a leg");
      result.current.setMeaning("good luck");
      result.current.setMeaningAr("بالتوفيق");
    });

    await act(async () => {
      await result.current.handleSubmit(makeSubmitEvent());
    });

    expect(mockFetch).toHaveBeenCalledWith(
      "/api/cards",
      expect.objectContaining({
        method: "POST",
        body: expect.any(String),
      })
    );
    const body = JSON.parse(mockFetch.mock.calls[0][1].body as string);
    expect(body.meaningAr).toBe("بالتوفيق");
    expect(body.language).toBe("en-US");
    expect(body).not.toHaveProperty("imageUrl");
    expect(body).not.toHaveProperty("imageRef");
    expect(toast.success).toHaveBeenCalledWith("cards.cardAdded");
    expect(dueDeltas).toEqual([1]);
  });

  it("shows alreadyInLibrary info toast and dispatches nothing on authenticated POST /api/cards returning alreadyExists true", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({ card: { id: "auth-existing-1" }, alreadyExists: true }),
    });
    vi.stubGlobal("fetch", mockFetch);

    const { result } = renderHook(() =>
      useCardForm({ categories: ["General"], isGuest: false })
    );

    act(() => {
      result.current.setChunk("break a leg");
      result.current.setMeaning("updated meaning");
    });

    await act(async () => {
      await result.current.handleSubmit(makeSubmitEvent());
    });

    expect(mockFetch).toHaveBeenCalledWith(
      "/api/cards",
      expect.objectContaining({ method: "POST" })
    );
    expect(toast.info).toHaveBeenCalledWith("cards.alreadyInLibrary");
    expect(toast.success).not.toHaveBeenCalled();
    expect(dueDeltas).toEqual([]);
  });

  it("populates meaningAr and other fields from handleAiFill", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({
        meaning: "To have the same opinion.",
        meaningAr: "يوافق",
        ipa: "/əˈɡriː/",
        example: "I agree with you.",
        wordType: "Verb",
        conclusions: "Followed by 'with'.",
      }),
    });
    vi.stubGlobal("fetch", mockFetch);

    const { result } = renderHook(() =>
      useCardForm({ categories: ["General"], isGuest: false })
    );

    act(() => {
      result.current.setChunk("agree");
    });

    await act(async () => {
      await result.current.handleAiFill();
    });

    expect(result.current.meaning).toBe("To have the same opinion.");
    expect(result.current.meaningAr).toBe("يوافق");
    expect(result.current.ipa).toBe("/əˈɡriː/");
    expect(result.current.example).toBe("I agree with you.");
    expect(result.current.wordType).toBe("Verb");
    expect(result.current.conclusions).toBe("Followed by 'with'.");
    expect(result.current.showOptionalDetails).toBe(true);
  });

  it("calls db.guestCards.add with meaningAr and dispatches delta 1 when guest handleSubmit creates a new card", async () => {
    const { result } = renderHook(() =>
      useCardForm({ categories: ["General"], isGuest: true })
    );

    act(() => {
      result.current.setChunk("silver lining");
      result.current.setMeaning("positive aspect in a bad situation");
      result.current.setMeaningAr("الجانب المشرق");
    });

    await act(async () => {
      await result.current.handleSubmit(makeSubmitEvent());
    });

    expect(mockGuestAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "guest-card-generated-1",
        chunk: "silver lining",
        meaning: "positive aspect in a bad situation",
        meaningAr: "الجانب المشرق",
        language: "en-US",
      })
    );
    const addedCard = mockGuestAdd.mock.calls[0][0];
    expect(addedCard).not.toHaveProperty("imageUrl");
    expect(addedCard).not.toHaveProperty("imageRef");
    expect(dueDeltas).toEqual([1]);
  });

  it("skips guest add and shows alreadyInLibrary info toast when normalized chunk already exists", async () => {
    mockGuestToArray.mockResolvedValue([
      { id: "existing-guest-1", chunk: "  Silver   Lining! " },
    ]);

    const { result } = renderHook(() =>
      useCardForm({ categories: ["General"], isGuest: true })
    );

    act(() => {
      result.current.setChunk("silver lining");
      result.current.setMeaning("positive aspect");
    });

    await act(async () => {
      await result.current.handleSubmit(makeSubmitEvent());
    });

    expect(mockGuestAdd).not.toHaveBeenCalled();
    expect(toast.info).toHaveBeenCalledWith("cards.alreadyInLibrary");
    expect(toast.success).not.toHaveBeenCalled();
    expect(dueDeltas).toEqual([]);
    expect(mockPush).toHaveBeenCalledWith("/cards");
  });

  it("includes meaningAr when guest updates an existing card", async () => {
    const { result } = renderHook(() =>
      useCardForm({
        categories: ["General"],
        isGuest: true,
        initialData: {
          id: "guest-edit-1",
          chunk: "agree",
          meaning: "say yes",
          meaningAr: "يوافق",
          example: "I agree.",
        },
      })
    );

    expect(result.current.showOptionalDetails).toBe(true);

    act(() => {
      result.current.setMeaningAr("يتفق");
    });

    await act(async () => {
      await result.current.handleSubmit(makeSubmitEvent());
    });

    expect(mockGuestUpdate).toHaveBeenCalledWith(
      "guest-edit-1",
      expect.objectContaining({
        meaningAr: "يتفق",
        language: "en-US",
      })
    );
  });
});
