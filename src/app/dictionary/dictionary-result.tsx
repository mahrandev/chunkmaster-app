"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { DictionarySearchItem } from "@/types";
import { ListenAccentButton } from "@/components/shared/listen-accent-button";
import { WordTypeBadge } from "@/components/shared/word-type-badge";
import { useTranslation } from "@/hooks/use-translation";

export function DictionaryResult() {
  const term = useSearchParams().get("q")?.trim().toLowerCase();
  return term ? <Definition key={term} term={term} /> : null;
}

function Definition({ term }: { term: string }) {
  const { isRTL } = useTranslation();
  const [result, setResult] = useState<DictionarySearchItem | "missing" | "failed">();
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      if (term.length > 100) return setResult("missing");
      const query = term === "etc" ? "etc." : term;
      const response = await fetch(`/api/dictionary/search?q=${encodeURIComponent(query)}`, {
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("Dictionary unavailable");
      const { results }: { results: DictionarySearchItem[] } = await response.json();
      const match = results.find(item => item.word.trim().toLowerCase() === query);
      setResult(match ?? "missing");
    }
    load().catch(() => {
      if (!controller.signal.aborted) setResult("failed");
    });
    return () => controller.abort();
  }, [term]);

  if (!result || typeof result === "string") {
    const message = !result
      ? (isRTL ? "جارٍ البحث…" : "Looking up the word…")
      : result === "failed"
        ? (isRTL ? "تعذّر تحميل المعنى. أعد تحميل الصفحة للمحاولة مجددًا." : "Could not load the definition. Reload to try again.")
        : (isRTL ? "لم نجد هذه الكلمة في القاموس." : "No exact match in the dictionary.");
    return <p role="status" dir="auto" className="text-center">{message}</p>;
  }

  return (
    <article className="space-y-4 rounded-2xl border bg-card p-5 shadow-sm sm:p-8">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-3xl font-bold wrap-anywhere">{result.word}</h2>
        <WordTypeBadge wordType={result.type} variant="full" />
        <ListenAccentButton text={result.word} mode="browser-only" ariaLabel={`Listen to ${result.word}`} />
      </div>
      {result.ipa && <p className="text-muted-foreground">{result.ipa}</p>}
      <p className="text-lg">{result.meaning}</p>
      {result.meaningAr && <p lang="ar" dir="rtl" className="text-lg">{result.meaningAr}</p>}
      {result.example && <blockquote className="border-s-2 border-primary ps-4 italic">{result.example}</blockquote>}
    </article>
  );
}
