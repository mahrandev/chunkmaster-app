import fs from "node:fs";
import path from "node:path";

const DATA_DIR = path.join(process.cwd(), "src", "data");
const ESSENTIAL_PATH = path.join(DATA_DIR, "4000-essential-words.json");
const ESSENTIAL_AR_PATH = path.join(DATA_DIR, "essential-words-ar.json");

const SPECIALIZED_FILES = [
  "academic-words.json",
  "business-words.json",
  "conversational-words.json",
  "customer-words.json",
  "legal-words.json",
  "medicine-words.json",
  "tech-words.json",
  "tourism-words.json",
];

const ARABIC_CHAR_REGEX = /[\u0600-\u06FF]/;
const PLACEHOLDER_REGEX = /\b(todo|tbd|n\/a|null|undefined|placeholder|unknown)\b|\?\?\?/i;

function isValidArabic(value) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 160) return false;
  if (!ARABIC_CHAR_REGEX.test(trimmed)) return false;
  if (PLACEHOLDER_REGEX.test(trimmed)) return false;
  return true;
}

let hasError = false;

// 1. Validate 8 Specialized Track files
let specializedTotal = 0;
let specializedValid = 0;
for (const filename of SPECIALIZED_FILES) {
  const entries = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, filename), "utf8")
  ).filter((entry) => entry.type === "main");
  const invalid = entries.filter((entry) => !isValidArabic(entry.meaning_ar));
  specializedTotal += entries.length;
  specializedValid += entries.length - invalid.length;
  console.log(
    `[specialized] ${filename}: ${entries.length - invalid.length}/${entries.length} valid Arabic meanings`
  );
  if (invalid.length > 0) {
    hasError = true;
    console.error(
      `  Missing/invalid sample IDs: ${invalid
        .slice(0, 5)
        .map((e) => e.id)
        .join(", ")}`
    );
  }
}

// 2. Validate essential-words-ar.json against 4000-essential-words.json
const essentialMain = JSON.parse(fs.readFileSync(ESSENTIAL_PATH, "utf8")).filter(
  (entry) => entry.type === "main"
);
const essentialAr = JSON.parse(fs.readFileSync(ESSENTIAL_AR_PATH, "utf8"));

const invalidMapEntries = Object.entries(essentialAr).filter(
  ([, value]) => !isValidArabic(value)
);
if (invalidMapEntries.length > 0) {
  hasError = true;
  console.error(
    `[essential] Invalid Arabic map entries: ${invalidMapEntries
      .slice(0, 5)
      .map(([k]) => k)
      .join(", ")}`
  );
}

const missingEssential = essentialMain.filter(
  (entry) => !isValidArabic(essentialAr[entry.id])
);
console.log(
  `[essential] essential-words-ar.json: ${essentialMain.length - missingEssential.length}/${essentialMain.length} valid Arabic meanings`
);
if (missingEssential.length > 0) {
  hasError = true;
  console.error(
    `  Missing essential sample IDs: ${missingEssential
      .slice(0, 5)
      .map((e) => `${e.id}(${e.word})`)
      .join(", ")}`
  );
}

console.log(
  `SUMMARY: specialized=${specializedValid}/${specializedTotal}, essential=${essentialMain.length - missingEssential.length}/${essentialMain.length}`
);

if (hasError) {
  process.exit(1);
}
