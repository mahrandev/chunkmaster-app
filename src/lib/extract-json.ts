/**
 * Robust JSON Extraction Utility
 * 
 * Extracts a valid JSON object from AI model responses that may contain:
 * - Markdown code blocks (```json ... ```)
 * - Text before/after the JSON object
 * - Raw JSON objects
 * 
 * This is essential for OpenRouter free models that don't always respect
 * the `response_format: { type: "json_object" }` parameter.
 */

/**
 * Attempts to extract and parse a JSON object from a raw text string.
 * Tries multiple strategies in order of reliability:
 * 1. Direct JSON.parse of the trimmed text
 * 2. Strip markdown code blocks and parse
 * 3. Find the first { ... } or [ ... ] in the text
 * 
 * @param rawText - The raw text response from the AI model
 * @returns The parsed JSON object, or null if extraction failed
 */
export function extractJsonFromText(rawText: string): Record<string, unknown> | null {
  if (!rawText || typeof rawText !== "string") {
    return null;
  }

  const text = rawText.trim();

  // Strategy 1: Direct JSON.parse
  try {
    const parsed = JSON.parse(text);
    if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
    // Not valid JSON, continue to next strategy
  }

  // Strategy 2: Strip markdown code block wrappers (```json ... ``` or ``` ... ```)
  const codeBlockRegex = /```(?:json)?\s*\n?([\s\S]*?)\n?\s*```/i;
  const codeBlockMatch = text.match(codeBlockRegex);
  if (codeBlockMatch) {
    try {
      const parsed = JSON.parse(codeBlockMatch[1].trim());
      if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
        console.info("[JSON Extractor] Extracted JSON from markdown code block.");
        return parsed;
      }
    } catch {
      // Code block content is not valid JSON, continue
    }
  }

  // Strategy 3: Find the first balanced { ... } in the text
  const firstBrace = text.indexOf("{");
  if (firstBrace !== -1) {
    // Find the matching closing brace by counting nesting
    let depth = 0;
    let inString = false;
    let escaped = false;

    for (let i = firstBrace; i < text.length; i++) {
      const ch = text[i];
      
      if (escaped) {
        escaped = false;
        continue;
      }
      
      if (ch === "\\") {
        escaped = true;
        continue;
      }
      
      if (ch === '"') {
        inString = !inString;
        continue;
      }
      
      if (inString) continue;
      
      if (ch === "{") depth++;
      if (ch === "}") {
        depth--;
        if (depth === 0) {
          const candidate = text.slice(firstBrace, i + 1);
          try {
            const parsed = JSON.parse(candidate);
            if (typeof parsed === "object" && parsed !== null) {
              console.info(`[JSON Extractor] Extracted JSON from text at position ${firstBrace}-${i + 1}.`);
              return parsed;
            }
          } catch {
            // This brace pair wasn't valid JSON, continue looking
          }
          break;
        }
      }
    }
  }

  // Strategy 4: Fuzzy Key-Value Line Parser (Fuzzy Recovery)
  // If JSON parsing fails completely, scan the text line-by-line for key-value structures
  try {
    const fuzzyObj = extractFuzzyKeyValues(text);
    if (fuzzyObj && Object.keys(fuzzyObj).length > 0) {
      console.info("[JSON Extractor] Extracted key-values using fuzzy line parsing. Found keys:", Object.keys(fuzzyObj));
      return fuzzyObj;
    }
  } catch (err) {
    console.warn("[JSON Extractor] Fuzzy recovery error:", err);
  }

  console.warn("[JSON Extractor] All extraction strategies failed. Raw text:", text.substring(0, 200));
  return null;
}

// Regex patterns to match keys regardless of capitalization, spacing, underscores, or language.
const KEY_PATTERNS: Record<string, RegExp[]> = {
  translationAr: [
    /translationAr/i,
    /translation_ar/i,
    /arabic_translation/i,
    /meaning_ar/i,
    /arabic/i,
    /translation/i,
    /الترجمة/i,
    /\bar\b/i
  ],
  meaning: [
    /meaning/i,
    /definition/i,
    /description/i,
    /english_meaning/i,
    /english_definition/i,
    /meaning_en/i,
    /english/i,
    /\bdef\b/i
  ],
  ipa: [
    /ipa/i,
    /phonetic/i,
    /pronunciation/i,
    /phonetics/i,
    /ipa_pronunciation/i
  ],
  wordType: [
    /wordType/i,
    /word_type/i,
    /partOfSpeech/i,
    /part_of_speech/i,
    /type/i,
    /pos/i,
    /category/i
  ],
  example: [
    /example/i,
    /sentence/i,
    /usage/i,
    /example_sentence/i,
    /sample_sentence/i,
    /context/i
  ],
  conclusions: [
    /conclusions/i,
    /conclusion/i,
    /mnemonic/i,
    /note/i,
    /grammar/i,
    /tip/i,
    /grammar_note/i,
    /memory_tip/i,
    /hint/i
  ],
  explanation: [
    /explanation/i,
    /content/i,
    /text/i,
    /result/i,
    /response/i
  ]
};

/**
 * Parses raw text line-by-line, matching lines that look like key-value pairs (e.g. key: value).
 * Maps matched keys to canonical API keys using regex definitions.
 */
function extractFuzzyKeyValues(text: string): Record<string, unknown> | null {
  const result: Record<string, unknown> = {};
  
  // Split into lines
  const lines = text.split(/\r?\n/);
  
  for (const line of lines) {
    const trimmedLine = line.trim();
    if (!trimmedLine) continue;

    // Look for separators like ":" or "="
    // We avoid matching URLs (e.g. http://) or sentences with colons followed by no clear value
    const match = trimmedLine.match(/^[-*\s"']*([a-zA-Z0-9_\u0600-\u06FF\s\/\-]+)["']?\s*[:=]\s*(.+)$/);
    if (!match) continue;

    const rawKey = match[1].trim();
    let rawVal = match[2].trim();

    // Clean value (strip outer quotes, trailing comma, trailing quote)
    rawVal = rawVal.replace(/^["']|["']\s*,?\s*$/g, "").trim();

    // Convert string representations of primitives to actual JS primitives
    let finalVal: unknown = rawVal;
    if (rawVal.toLowerCase() === "null") {
      finalVal = null;
    } else if (rawVal.toLowerCase() === "true") {
      finalVal = true;
    } else if (rawVal.toLowerCase() === "false") {
      finalVal = false;
    }

    // Match rawKey against our patterns
    for (const [canonicalKey, regexes] of Object.entries(KEY_PATTERNS)) {
      const isMatch = regexes.some(regex => regex.test(rawKey));
      if (isMatch) {
        // Only set if not already set, or if the new value is longer/better (and is a string)
        const currentVal = result[canonicalKey];
        const shouldUpdate =
          currentVal === undefined ||
          (typeof currentVal === "string" && typeof finalVal === "string" && finalVal.length > currentVal.length) ||
          (currentVal === null && finalVal !== null);

        if (shouldUpdate) {
          result[canonicalKey] = finalVal;
        }
        break;
      }
    }
  }

  // If we couldn't parse anything line-by-line, let's see if we can find a single long paragraph
  // and map it as the 'explanation' key if the target is an explanation.
  if (Object.keys(result).length === 0 && text.length > 20) {
    result.explanation = text;
  }

  return Object.keys(result).length > 0 ? result : null;
}
