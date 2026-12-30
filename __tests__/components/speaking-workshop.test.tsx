// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/components/shared/language-context";
import { Workshop } from "@/components/discord/speaking-workshop";
import { computeUnlockState, getLessonStatus, lessons } from "@/lib/discord/lessons";
import { normalizeChunkKey } from "@/lib/chunk-key";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated", data: { user: { id: "learner" } } }),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("walks through all 5 Discord prep steps, reveals 5 mistakes, checks saved cards, and saves individually or in bulk", async () => {
  const topic = lessons[4];
  const savedSet = new Set<string>([normalizeChunkKey(topic.phrases[0][0])]);
  const sentBatches: string[][] = [];
  const checkCalls: string[][] = [];

  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (url === "/api/cards/check") {
      const { chunks } = JSON.parse(String(init.body)) as { chunks: string[] };
      checkCalls.push(chunks);
      const saved: Record<string, { id: string; chunk: string; due: string; fsrsState: number }> = {};
      for (const chunk of chunks) {
        const key = normalizeChunkKey(chunk);
        if (savedSet.has(key)) {
          saved[key] = { id: "card-" + key, chunk, due: new Date().toISOString(), fsrsState: 0 };
        }
      }
      return Response.json({ saved });
    }
    if (url === "/api/cards/bulk") {
      const { cards } = JSON.parse(String(init.body)) as { cards: { chunk: string }[] };
      sentBatches.push(cards.map(card => card.chunk));
      for (const card of cards) savedSet.add(normalizeChunkKey(card.chunk));
      return Response.json({ addedCount: cards.length, skippedCount: 0 });
    }
    throw new Error("Unexpected network request: " + url);
  });

  render(
    <LanguageProvider>
      <Workshop
        ar={false}
        signedIn
        topic={topic}
        review={false}
        statusInfo={{ status: "next", date: null, unlocked: true }}
      />
    </LanguageProvider>
  );

  // Step 1: 4 session questions
  const prompts = () => screen.getAllByRole("listitem").map(row => row.querySelector("p")?.textContent);
  expect(prompts()).toEqual(topic.questions);
  expect(screen.getByText("Up next")).toBeTruthy();

  const goStep = (name: string) => fireEvent.click(screen.getAllByRole("button", { name })[0]);

  // Step 2: 5 common mistakes with individual reveal and Reveal all
  goStep("Common mistakes");
  expect(screen.getAllByText(/Common mistake · 0/)).toHaveLength(5);
  expect(screen.queryByText(topic.mistakes[0].after)).toBeNull();
  fireEvent.click(screen.getAllByRole("button", { name: "Reveal a natural version" })[0]);
  expect(screen.getByText(topic.mistakes[0].after)).toBeTruthy();
  expect(screen.getByText(topic.mistakes[0].noteEn)).toBeTruthy();
  expect(screen.queryByText(topic.mistakes[4].after)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Reveal all" }));
  expect(screen.getByText(topic.mistakes[4].after)).toBeTruthy();

  // Step 3: Key grammar
  goStep("Key grammar");
  expect(screen.getByRole("heading", { name: topic.grammar })).toBeTruthy();
  expect(screen.getByText(topic.example)).toBeTruthy();

  // Step 4: Pronunciation
  goStep("Pronunciation");
  expect(screen.getByRole("heading", { name: topic.sound })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Listen to seat" })).toBeTruthy();

  // Step 5: Useful phrases — calls /api/cards/check automatically
  goStep("Useful phrases");
  await waitFor(() => expect(checkCalls).toHaveLength(1));
  await waitFor(() => expect(screen.getByText("Saved")).toBeTruthy());
  expect(sentBatches).toHaveLength(0);
  expect(screen.getByText(topic.mission)).toBeTruthy();

  // Save second card individually
  fireEvent.click(screen.getByRole("button", { name: "Save " + topic.phrases[1][0] }));
  await waitFor(() => expect(sentBatches).toEqual([[topic.phrases[1][0]]]));
  await waitFor(() => expect(screen.getByRole("button", { name: "Add remaining (1) to My Cards" })).toBeTruthy());

  // Save remaining card via bulk button
  fireEvent.click(screen.getByRole("button", { name: "Add remaining (1) to My Cards" }));
  await waitFor(() => expect(screen.getByText("Saved to My Cards")).toBeTruthy());
  expect(sentBatches[1]).toEqual([topic.phrases[2][0]]);
  expect(screen.getByText("Added 1 of 1 · Already saved 0")).toBeTruthy();
});

it("disables Add to My Cards immediately when all phrases are already saved", async () => {
  const topic = lessons[0];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (url !== "/api/cards/check") throw new Error("Unexpected request: " + url);
    const { chunks } = JSON.parse(String(init.body)) as { chunks: string[] };
    const saved = Object.fromEntries(
      chunks.map(chunk => [
        normalizeChunkKey(chunk),
        { id: "existing", chunk, due: new Date().toISOString(), fsrsState: 1 },
      ])
    );
    return Response.json({ saved });
  });

  render(
    <LanguageProvider>
      <Workshop ar={false} signedIn topic={topic} review />
    </LanguageProvider>
  );

  await waitFor(() => expect(screen.getByRole("button", { name: "Saved to My Cards" })).toBeTruthy());
  const btn = screen.getByRole("button", { name: "Saved to My Cards" }) as HTMLButtonElement;
  expect(btn.disabled).toBe(true);
});

it("unlocks Speaking Club lessons sequentially one-by-one based on completed recap dates", () => {
  const empty = computeUnlockState({});
  expect(empty.completedCount).toBe(0);
  expect(empty.nextNumber).toBe(1);
  expect(empty.defaultLesson.id).toBe(lessons[0].id);
  expect(getLessonStatus(lessons[0], {})).toEqual({ status: "next", date: null, unlocked: true });
  expect(getLessonStatus(lessons[1], {})).toEqual({ status: "locked", date: null, unlocked: false });

  const afterOne = { [lessons[0].id]: "2026-12-28" };
  expect(computeUnlockState(afterOne).defaultLesson.id).toBe(lessons[1].id);
  expect(getLessonStatus(lessons[0], afterOne)).toEqual({
    status: "done",
    date: "2026-12-28",
    unlocked: true,
  });
  expect(getLessonStatus(lessons[1], afterOne)).toEqual({ status: "next", date: null, unlocked: true });
  expect(getLessonStatus(lessons[2], afterOne)).toEqual({ status: "locked", date: null, unlocked: false });

  const afterTwo = { [lessons[0].id]: "2026-12-28", [lessons[1].id]: "2026-12-31" };
  expect(computeUnlockState(afterTwo).completedCount).toBe(2);
  expect(computeUnlockState(afterTwo).defaultLesson.id).toBe(lessons[2].id);
  expect(getLessonStatus(lessons[2], afterTwo)).toEqual({ status: "next", date: null, unlocked: true });
  expect(getLessonStatus(lessons[3], afterTwo)).toEqual({ status: "locked", date: null, unlocked: false });
});

it("validates 5 clean mistakes and 3 complete English phrase examples across all 30 topics", () => {
  const arabicRegex = /[\u0600-\u06FF]/;
  expect(lessons).toHaveLength(30);
  for (const lesson of lessons) {
    expect(lesson.mistakes).toHaveLength(5);
    expect(lesson.mistakes[0].before).toBe(lesson.before);
    expect(lesson.mistakes[0].after).toBe(lesson.after);
    expect(arabicRegex.test(lesson.example)).toBe(false);
    for (const mistake of lesson.mistakes) {
      expect(mistake.before.trim()).toBeTruthy();
      expect(mistake.after.trim()).toBeTruthy();
      expect(mistake.noteAr).toMatch(arabicRegex);
      expect(mistake.noteEn.trim()).toBeTruthy();
      expect(arabicRegex.test(mistake.before)).toBe(false);
      expect(arabicRegex.test(mistake.after)).toBe(false);
      expect(arabicRegex.test(mistake.noteEn)).toBe(false);
    }
    expect(lesson.phrases).toHaveLength(3);
    for (const [chunk, meaning, meaningAr, example] of lesson.phrases) {
      expect(chunk.trim()).toBeTruthy();
      expect(meaning.trim()).toBeTruthy();
      expect(meaningAr).toMatch(arabicRegex);
      expect(typeof example).toBe("string");
      expect(example.trim().length).toBeGreaterThan(8);
      expect(arabicRegex.test(example)).toBe(false);
    }
  }
});
