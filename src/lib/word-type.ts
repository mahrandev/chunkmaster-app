export const CANONICAL_WORD_TYPES = [
  "Noun",
  "Verb",
  "Adjective",
  "Adverb",
  "Phrasal Verb",
  "Idiom",
  "Phrase",
  "Preposition",
  "Conjunction",
  "Pronoun",
  "Interjection",
  "Determiner",
] as const;

export type CanonicalWordType = (typeof CANONICAL_WORD_TYPES)[number];

export interface WordTypeMeta {
  canonical: CanonicalWordType;
  short: string;
  labelEn: string;
  labelAr: string;
  badgeClassName: string;
}

export const WORD_TYPE_META: Record<CanonicalWordType, WordTypeMeta> = {
  Noun: {
    canonical: "Noun",
    short: "n.",
    labelEn: "Noun",
    labelAr: "اسم",
    badgeClassName:
      "bg-sky-500/15 text-sky-700 border-sky-500/25 dark:bg-sky-950/75 dark:text-sky-300 dark:border-sky-500/30",
  },
  Verb: {
    canonical: "Verb",
    short: "v.",
    labelEn: "Verb",
    labelAr: "فعل",
    badgeClassName:
      "bg-emerald-500/15 text-emerald-700 border-emerald-500/25 dark:bg-emerald-950/75 dark:text-emerald-300 dark:border-emerald-500/30",
  },
  Adjective: {
    canonical: "Adjective",
    short: "adj.",
    labelEn: "Adjective",
    labelAr: "صفة",
    badgeClassName:
      "bg-amber-500/15 text-amber-800 border-amber-500/30 dark:bg-[#4d3210] dark:text-[#f6c478] dark:border-amber-500/30",
  },
  Adverb: {
    canonical: "Adverb",
    short: "adv.",
    labelEn: "Adverb",
    labelAr: "ظرف",
    badgeClassName:
      "bg-lime-500/15 text-lime-700 border-lime-500/25 dark:bg-lime-950/75 dark:text-lime-300 dark:border-lime-500/30",
  },
  "Phrasal Verb": {
    canonical: "Phrasal Verb",
    short: "phr. v.",
    labelEn: "Phrasal Verb",
    labelAr: "فعل مركّب",
    badgeClassName:
      "bg-teal-500/15 text-teal-700 border-teal-500/25 dark:bg-teal-950/75 dark:text-teal-300 dark:border-teal-500/30",
  },
  Idiom: {
    canonical: "Idiom",
    short: "idiom",
    labelEn: "Idiom",
    labelAr: "تعبير اصطلاحي",
    badgeClassName:
      "bg-rose-500/15 text-rose-700 border-rose-500/25 dark:bg-rose-950/75 dark:text-rose-300 dark:border-rose-500/30",
  },
  Phrase: {
    canonical: "Phrase",
    short: "phr.",
    labelEn: "Phrase",
    labelAr: "عبارة",
    badgeClassName:
      "bg-blue-500/15 text-blue-700 border-blue-500/25 dark:bg-blue-950/75 dark:text-blue-300 dark:border-blue-500/30",
  },
  Preposition: {
    canonical: "Preposition",
    short: "prep.",
    labelEn: "Preposition",
    labelAr: "حرف جر",
    badgeClassName:
      "bg-cyan-500/15 text-cyan-700 border-cyan-500/25 dark:bg-cyan-950/75 dark:text-cyan-300 dark:border-cyan-500/30",
  },
  Conjunction: {
    canonical: "Conjunction",
    short: "conj.",
    labelEn: "Conjunction",
    labelAr: "أداة ربط",
    badgeClassName:
      "bg-yellow-500/15 text-yellow-800 border-yellow-500/30 dark:bg-yellow-950/75 dark:text-yellow-300 dark:border-yellow-500/30",
  },
  Pronoun: {
    canonical: "Pronoun",
    short: "pron.",
    labelEn: "Pronoun",
    labelAr: "ضمير",
    badgeClassName:
      "bg-slate-500/15 text-slate-700 border-slate-500/25 dark:bg-slate-800/80 dark:text-slate-300 dark:border-slate-600/40",
  },
  Interjection: {
    canonical: "Interjection",
    short: "interj.",
    labelEn: "Interjection",
    labelAr: "تعجّب",
    badgeClassName:
      "bg-orange-500/15 text-orange-700 border-orange-500/25 dark:bg-orange-950/75 dark:text-orange-300 dark:border-orange-500/30",
  },
  Determiner: {
    canonical: "Determiner",
    short: "det.",
    labelEn: "Determiner",
    labelAr: "محدّد",
    badgeClassName:
      "bg-zinc-500/15 text-zinc-700 border-zinc-500/25 dark:bg-zinc-800/80 dark:text-zinc-300 dark:border-zinc-600/40",
  },
};

const WORD_TYPE_ALIASES: Record<string, CanonicalWordType> = {
  noun: "Noun",
  n: "Noun",
  "n.": "Noun",
  verb: "Verb",
  v: "Verb",
  "v.": "Verb",
  adjective: "Adjective",
  adj: "Adjective",
  "adj.": "Adjective",
  comparative: "Adjective",
  superlative: "Adjective",
  adverb: "Adverb",
  adv: "Adverb",
  "adv.": "Adverb",
  "phrasal verb": "Phrasal Verb",
  "phrasal-verb": "Phrasal Verb",
  "phr. v.": "Phrasal Verb",
  "phr.v.": "Phrasal Verb",
  "phrasal v": "Phrasal Verb",
  "phrasal v.": "Phrasal Verb",
  idiom: "Idiom",
  idiomatic: "Idiom",
  "idiomatic expression": "Idiom",
  phrase: "Phrase",
  phr: "Phrase",
  "phr.": "Phrase",
  "noun phrase": "Phrase",
  "verb phrase": "Phrase",
  "prepositional phrase": "Phrase",
  "adjective phrase": "Phrase",
  "adverbial phrase": "Phrase",
  "adverb phrase": "Phrase",
  "time phrase": "Phrase",
  "time expression": "Phrase",
  "question phrase": "Phrase",
  "partitive phrase": "Phrase",
  "direction phrase": "Phrase",
  collocation: "Phrase",
  expression: "Phrase",
  "discourse marker": "Phrase",
  "polite request": "Phrase",
  preposition: "Preposition",
  prep: "Preposition",
  "prep.": "Preposition",
  conjunction: "Conjunction",
  conj: "Conjunction",
  "conj.": "Conjunction",
  pronoun: "Pronoun",
  pron: "Pronoun",
  "pron.": "Pronoun",
  interjection: "Interjection",
  interj: "Interjection",
  "interj.": "Interjection",
  exclamation: "Interjection",
  determiner: "Determiner",
  det: "Determiner",
  "det.": "Determiner",
  article: "Determiner",
  quantifier: "Determiner",
};

const EMPTY_WORD_TYPES = new Set([
  "",
  "n/a",
  "na",
  "none",
  "null",
  "word",
  "other",
  "unknown",
]);

export function normalizeWordType(
  raw?: string | null
): CanonicalWordType | "N/A" {
  if (typeof raw !== "string") return "N/A";
  const cleaned = raw.trim().toLowerCase().replace(/\s+/g, " ");
  if (EMPTY_WORD_TYPES.has(cleaned)) return "N/A";
  return WORD_TYPE_ALIASES[cleaned] ?? "N/A";
}

export function isCanonicalWordType(
  raw?: string | null
): raw is CanonicalWordType {
  if (typeof raw !== "string") return false;
  return (CANONICAL_WORD_TYPES as readonly string[]).includes(raw);
}

export function getWordTypeMeta(raw?: string | null): WordTypeMeta | null {
  const canonical = normalizeWordType(raw);
  if (canonical === "N/A") return null;
  return WORD_TYPE_META[canonical];
}

export function formatWordTypeOptionLabel(
  type: CanonicalWordType,
  isRTL: boolean
): string {
  const meta = WORD_TYPE_META[type];
  return isRTL ? `${meta.labelAr} (${meta.short})` : `${meta.labelEn} (${meta.short})`;
}
