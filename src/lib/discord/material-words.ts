import { sha256Hex } from "./sha256";
import { normalizeChunkKey } from "../chunk-key";
import { CANONICAL_WORD_TYPES } from "../word-type";
import { wordsLimit } from "./commands";

export const wordHeader = "\n\n**My Cards · vocabulary**\n";
export const wordsId = (text: string) => "words:" + sha256Hex(text);

export function materialWords(raw: string) {
  if (raw.length > wordsLimit) return null;
  const lines = raw.split(/[;؛\n]/).map(line => line.trim()).filter(Boolean);
  if (!lines.length || lines.length > 20) return null;
  const cards = [];
  const seen = new Set<string>();
  for (const line of lines) {
    const fields = line.split("|").map(s => s.trim());
    const [chunk, meaning, ar, example, type] = fields;
    const key = normalizeChunkKey(chunk);
    const wordType = type ? CANONICAL_WORD_TYPES.find(t => t.toLowerCase() === type.toLowerCase()) : "N/A";
    if (!key || !/[a-z]/i.test(chunk) || chunk.length > 300 || !meaning || meaning.length > 1000 ||
        (ar && ar.length > 500) || fields.length > 5 || !wordType || Array.from(line).some(c => c.charCodeAt(0) < 32)) return null;
    if (seen.has(key)) continue;
    seen.add(key);
    cards.push({ chunk, meaning, meaningAr: ar || null, example: example || null, wordType });
  }
  return { cards, text: lines.join("\n") };
}
