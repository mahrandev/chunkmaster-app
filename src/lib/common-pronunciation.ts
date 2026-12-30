import { unstable_cache } from "next/cache";
import { BudgetDenied, takeBudget } from "./service-budget";
import commonWords from "@/data/common-pronunciations.json";
import { normalizeTtsAccent } from "./tts-accent";
import { synthesizeSpeechWithFallback, type TtsSynthesisInput, type TtsSynthesisResult } from "./tts-orchestrator";

// Only public Book 1 vocabulary may enter a shared cache. No learner text or credentials.
const vocabulary = new Set(commonWords);
const pending = new Map<string, Promise<TtsSynthesisResult>>();
async function generateAudio(input: TtsSynthesisInput, userId: string) {
  const decision = await takeBudget("tts", userId);
  if (decision !== "allowed") throw new BudgetDenied(decision);
  return synthesizeSpeechWithFallback(input);
}

export function pronounce(input: TtsSynthesisInput, userId: string) {
  const { text, voiceGender } = input;
  if (!vocabulary.has(text)) return generateAudio(input, userId);

  const accent = normalizeTtsAccent(input.lang);
  const key = [text, voiceGender, accent].join(":");
  const current = pending.get(key);
  if (current) return current;

  // Identity authorizes generation on misses only. The cached public audio is identical
  // for everyone, so no identifier belongs in the cache arguments or return value.
  const cachedWord = unstable_cache(
    async (word: string, gender: TtsSynthesisInput["voiceGender"], lang: string) =>
      generateAudio({ text: word, voiceGender: gender, lang }, userId),
    ["common-pronunciation-v1"],
    { revalidate: 30 * 24 * 60 * 60 }
  );
  const request = cachedWord(text, voiceGender, accent).finally(() => pending.delete(key));
  pending.set(key, request);
  return request;
}
