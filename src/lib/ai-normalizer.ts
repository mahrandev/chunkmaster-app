/**
 * AI Response Normalization Utility
 * 
 * Standardizes responses from fallback models (like OpenRouter free models)
 * before validating them against Zod schemas.
 * 
 * Rules:
 * 1. Ensure type-safety: rawJson must be a non-null object.
 * 2. Key prioritization: The original key always takes priority.
 * 3. Logging: Log warnings when fallback mapping occurs or when validation structure is compromised.
 */

type RouteType = 'explain' | 'generate' | 'translate';

export function normalizeAIResponse(rawJson: unknown, routeType: RouteType): Record<string, unknown> {
  // 1. Enforce type-safety: Must be a non-null object
  if (typeof rawJson !== "object" || rawJson === null || Array.isArray(rawJson)) {
    console.warn(`[AI Normalizer] Input is not a valid JSON object (got ${typeof rawJson}). Returning empty object.`);
    return {};
  }

  const obj = rawJson as Record<string, unknown>;
  const normalized: Record<string, unknown> = { ...obj };

  // Helper to map fallback keys safely
  const mapFallback = (targetKey: string, fallbacks: string[]) => {
    // If the original key exists and is non-empty, keep it (Priority Rule)
    if (targetKey in obj && obj[targetKey] !== undefined && obj[targetKey] !== null && obj[targetKey] !== "") {
      return;
    }

    // Try fallback keys in order
    for (const fb of fallbacks) {
      if (fb in obj && obj[fb] !== undefined && obj[fb] !== null && obj[fb] !== "") {
        normalized[targetKey] = obj[fb];
        console.info(`[AI Normalizer] [${routeType}] Mapped missing key "${targetKey}" from fallback key "${fb}".`);
        return;
      }
    }
  };

  // 2. Perform route-specific normalization
  if (routeType === "explain") {
    // If 'explanation' key is missing or empty, search for alternative text fields
    const hasExplanation = "explanation" in obj && typeof obj.explanation === "string" && obj.explanation.trim().length > 0;
    
    if (!hasExplanation) {
      const alternatives = ["content", "text", "result", "response"];
      let mapped = false;

      for (const alt of alternatives) {
        if (alt in obj && typeof obj[alt] === "string" && (obj[alt] as string).trim().length > 0) {
          normalized.explanation = obj[alt];
          console.info(`[AI Normalizer] [explain] Mapped missing "explanation" from fallback key "${alt}".`);
          mapped = true;
          break;
        }
      }

      // If no standard alternative, check for any string value of length > 10
      if (!mapped) {
        const firstLongString = Object.entries(obj).find(
          ([, val]) => typeof val === "string" && val.trim().length > 10
        );
        if (firstLongString) {
          normalized.explanation = firstLongString[1];
          console.info(`[AI Normalizer] [explain] Mapped missing "explanation" from arbitrary long string key "${firstLongString[0]}".`);
          mapped = true;
        }
      }

      if (!mapped) {
        console.warn(`[AI Normalizer] [explain] Failed to find any suitable explanation text in keys: ${Object.keys(obj).join(", ")}`);
      }
    }
  } 
  else if (routeType === "generate") {
    mapFallback("meaning", ["definition", "description", "def", "english_meaning", "english_definition", "meaning_en"]);
    mapFallback("meaningAr", ["meaning_ar", "translationAr", "translation_ar", "arabic_meaning", "arabic", "ar"]);
    mapFallback("ipa", ["phonetic", "pronunciation", "phonetics", "ipa_pronunciation"]);
    mapFallback("example", ["sentence", "usage", "context", "example_sentence", "sample_sentence"]);
    mapFallback("wordType", ["type", "partOfSpeech", "pos", "word_type", "part_of_speech", "category"]);
    mapFallback("conclusions", ["conclusion", "mnemonic", "note", "grammar", "tip", "grammar_note", "memory_tip", "hint"]);
  } 
  else if (routeType === "translate") {
    mapFallback("translationAr", ["translation_ar", "translation", "arabic", "ar", "arabic_translation", "meaning_ar", "الترجمة"]);
    mapFallback("meaning", ["definition", "description", "def", "english_meaning", "english_definition", "meaning_en", "english"]);
    mapFallback("ipa", ["phonetic", "pronunciation", "phonetics", "ipa_pronunciation"]);
    mapFallback("wordType", ["type", "partOfSpeech", "pos", "word_type", "part_of_speech", "category"]);
    mapFallback("example", ["sentence", "usage", "example_sentence", "sample_sentence", "context"]);
  }

  // Detect and log unrecognized keys that might help future maintenance
  const standardKeysMap: Record<RouteType, string[]> = {
    explain: ["explanation"],
    generate: ["meaning", "meaningAr", "ipa", "example", "wordType", "conclusions"],
    translate: ["translationAr", "meaning", "ipa", "wordType", "example"]
  };

  const standardKeys = standardKeysMap[routeType];
  const unknownKeys = Object.keys(obj).filter(k => !standardKeys.includes(k));
  if (unknownKeys.length > 0) {
    console.info(`[AI Normalizer] [${routeType}] Detected extra/unrecognized keys: ${unknownKeys.join(", ")}`);
  }

  return normalized;
}
