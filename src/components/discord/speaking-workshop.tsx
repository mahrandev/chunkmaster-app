"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck2,
  Check,
  CheckCircle2,
  ChevronLeft,
  Eye,
  EyeOff,
  ListPlus,
  MessageSquareQuote,
  Mic2,
  Plus,
  Sparkles,
  Users,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ListenAccentButton } from "@/components/shared/listen-accent-button";
import { normalizeChunkKey } from "@/lib/chunk-key";
import type { Lesson, LessonUnlockStatus } from "@/lib/discord/lessons";
import type { Archive } from "@/lib/discord/club";

type Cards = Archive["items"][number]["cards"];

function cleanDrillSpoken(item: string): string {
  return item
    .replace(/\([^)]*\)/g, "")
    .replace(/\/[^/]+\//g, "")
    .replace(/["“”]/g, "")
    .replace(/[_↗↘→/]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function PhraseList({
  cards,
  ar,
  signedIn,
}: {
  cards: Cards;
  ar: boolean;
  signedIn: boolean;
}) {
  const [savedBySig, setSavedBySig] = useState<{ sig: string; keys: Set<string> }>(() => ({
    sig: "",
    keys: new Set(),
  }));
  const [savingAll, setSavingAll] = useState(false);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [receipt, setReceipt] = useState<{ addedCount: number; skippedCount: number; total: number } | null>(null);

  const chunksSignature = useMemo(
    () => cards.map(card => normalizeChunkKey(card.chunk)).join("\n"),
    [cards]
  );

  const checking = signedIn && cards.length > 0 && savedBySig.sig !== chunksSignature;
  const savedKeys = useMemo(
    () => (signedIn && savedBySig.sig === chunksSignature ? savedBySig.keys : new Set<string>()),
    [signedIn, savedBySig, chunksSignature]
  );

  useEffect(() => {
    if (!signedIn || !cards.length) return;
    const controller = new AbortController();
    let keys = new Set<string>();
    void fetch("/api/cards/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chunks: cards.map(card => card.chunk) }),
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async res => {
        if (!res.ok) return;
        const data: { saved?: Record<string, unknown> } = await res.json();
        if (data?.saved && typeof data.saved === "object") {
          keys = new Set(Object.keys(data.saved));
        }
      })
      .catch(() => {
        // Degrade silently so users can still save manually if check fails.
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setSavedBySig({ sig: chunksSignature, keys });
        }
      });
    return () => controller.abort();
  }, [signedIn, chunksSignature, cards]);

  const unsavedCards = useMemo(
    () => cards.filter(card => !savedKeys.has(normalizeChunkKey(card.chunk))),
    [cards, savedKeys]
  );
  const allSaved = signedIn && !checking && cards.length > 0 && unsavedCards.length === 0;

  async function saveOne(card: Cards[number]) {
    const key = normalizeChunkKey(card.chunk);
    if (!key || savingKey || savingAll || savedKeys.has(key)) return;
    setSavingKey(key);
    setError(false);
    try {
      const result = await fetch("/api/cards/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cards: [{ ...card, category: "Daily Conversation" }] }),
      });
      if (!result.ok) throw new Error("Save failed");
      const { addedCount, skippedCount } = await result.json();
      if (
        ![addedCount, skippedCount].every(n => Number.isInteger(n) && n >= 0) ||
        addedCount + skippedCount !== 1
      ) {
        throw new Error("Invalid card counts");
      }
      setSavedBySig(prev => {
        const next = new Set(prev.sig === chunksSignature ? prev.keys : []);
        next.add(key);
        return { sig: chunksSignature, keys: next };
      });
      setReceipt({ addedCount, skippedCount, total: 1 });
    } catch {
      setError(true);
    } finally {
      setSavingKey(null);
    }
  }

  async function saveRemaining() {
    if (savingAll || savingKey || checking || !unsavedCards.length) return;
    const batch = unsavedCards;
    setSavingAll(true);
    setError(false);
    try {
      const result = await fetch("/api/cards/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cards: batch.map(card => ({ ...card, category: "Daily Conversation" })),
        }),
      });
      if (!result.ok) throw new Error("Save failed");
      const { addedCount, skippedCount } = await result.json();
      if (
        ![addedCount, skippedCount].every(n => Number.isInteger(n) && n >= 0) ||
        addedCount + skippedCount !== batch.length
      ) {
        throw new Error("Invalid card counts");
      }
      setSavedBySig(prev => {
        const next = new Set(prev.sig === chunksSignature ? prev.keys : []);
        for (const card of batch) {
          const key = normalizeChunkKey(card.chunk);
          if (key) next.add(key);
        }
        return { sig: chunksSignature, keys: next };
      });
      setReceipt({ addedCount, skippedCount, total: batch.length });
    } catch {
      setError(true);
    } finally {
      setSavingAll(false);
    }
  }

  if (!cards.length) return null;

  return (
    <div className="space-y-4">
      <ul className="space-y-3">
        {cards.map(card => {
          const key = normalizeChunkKey(card.chunk);
          const isSaved = signedIn && savedKeys.has(key);
          const isSavingThis = savingKey === key;
          return (
            <li
              key={card.chunk}
              className="rounded-2xl border bg-background/70 p-4 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p dir="ltr" lang="en" className="text-base font-bold text-foreground">
                    {card.chunk}
                  </p>
                  <p className="text-sm text-muted-foreground" dir="auto">
                    {ar && card.meaningAr ? card.meaningAr : card.meaning}
                  </p>
                  {card.example && (
                    <p
                      lang="en"
                      dir="ltr"
                      className="rounded-lg bg-muted/60 px-3 py-2 text-sm leading-6 text-foreground/90"
                    >
                      {card.example}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-2">
                  <ListenAccentButton
                    text={card.example || card.chunk}
                    ariaLabel={(ar ? "استمع إلى " : "Listen to ") + card.chunk}
                  />
                  {signedIn && (
                    isSaved ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        <Check className="size-3.5" aria-hidden="true" />
                        {ar ? "محفوظة" : "Saved"}
                      </span>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={checking || savingAll || Boolean(savingKey)}
                        onClick={() => void saveOne(card)}
                        className="h-7 px-2.5 text-xs"
                        aria-label={(ar ? "احفظ " : "Save ") + card.chunk}
                      >
                        <Plus className="size-3.5" aria-hidden="true" />
                        {isSavingThis ? (ar ? "جاري…" : "Saving…") : (ar ? "حفظ" : "Save")}
                      </Button>
                    )
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {signedIn && (
        <p className="text-sm text-muted-foreground">
          {ar
            ? "احفظ التعبيرات التي تريد مراجعتها لاحقًا في بطاقاتك. البطاقات المحفوظة مسبقًا تبقى كما هي."
            : "Save useful phrases to review later in My Cards. Cards you already have stay unchanged."}
        </p>
      )}
      {signedIn ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            size="sm"
            disabled={checking || savingAll || Boolean(savingKey) || allSaved}
            onClick={() => void saveRemaining()}
          >
            {allSaved ? <Check /> : <ListPlus />}
            {checking
              ? (ar ? "جاري فحص البطاقات…" : "Checking saved cards…")
              : allSaved
                ? (ar ? "محفوظة في بطاقاتي" : "Saved to My Cards")
                : savingAll
                  ? (ar ? "جاري الحفظ…" : "Saving…")
                  : unsavedCards.length < cards.length
                    ? (ar
                      ? `أضف المتبقي (${unsavedCards.length}) إلى بطاقاتي`
                      : `Add remaining (${unsavedCards.length}) to My Cards`)
                    : (ar ? "أضف إلى بطاقاتي" : "Add to My Cards")}
          </Button>
          {error && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {ar ? "تعذّر الحفظ، حاول مرة أخرى." : "Couldn’t save. Try again."}
            </p>
          )}
          <Link prefetch={false} className="text-sm font-semibold text-primary hover:underline" href="/cards">
            {ar ? "افتح بطاقاتي" : "View My Cards"}
          </Link>
          {receipt && (
            <p role="status" className="w-full text-sm font-medium text-emerald-700 dark:text-emerald-300">
              {ar
                ? `اتضافت ${receipt.addedCount} من ${receipt.total} · موجودة من قبل ${receipt.skippedCount}`
                : `Added ${receipt.addedCount} of ${receipt.total} · Already saved ${receipt.skippedCount}`}
            </p>
          )}
        </div>
      ) : (
        <Link href="/settings" prefetch={false} className="text-sm font-semibold text-primary hover:underline">
          {ar ? "سجّل دخولك لحفظ التعبيرات في بطاقاتك" : "Sign in to save phrases to My Cards"}
        </Link>
      )}
    </div>
  );
}

function Questions({ topic, ar }: { topic: Lesson; ar: boolean }) {
  return (
    <ol lang="en" dir="ltr" className="divide-y rounded-2xl border bg-background/60">
      {topic.questions.map((question, index) => (
        <li key={question} className="flex items-center gap-3 px-4 py-3.5">
          <span className="shrink-0 font-bold tabular-nums text-primary">0{index + 1}</span>
          <p className="flex-1 text-sm font-medium leading-6 sm:text-base">{question}</p>
          <ListenAccentButton
            text={question}
            ariaLabel={(ar ? "اسمع السؤال " : "Hear question ") + (index + 1)}
          />
        </li>
      ))}
    </ol>
  );
}

export function Workshop({
  topic,
  ar,
  signedIn,
  review,
  statusInfo,
}: {
  topic: Lesson;
  ar: boolean;
  signedIn: boolean;
  review: boolean;
  statusInfo?: LessonUnlockStatus;
}) {
  const [step, setStep] = useState(review ? 4 : 0);
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});

  const stages = ar
    ? ["أسئلة المحاضرة", "أخطاء شائعة", "القاعدة الأساسية", "تدريب النطق", "تعبيرات جاهزة"]
    : ["Session questions", "Common mistakes", "Key grammar", "Pronunciation", "Useful phrases"];
  const shortStages = ar
    ? ["الأسئلة", "الأخطاء", "القاعدة", "النطق", "التعبيرات"]
    : ["Questions", "Mistakes", "Grammar", "Sound", "Phrases"];
  const last = step === stages.length - 1;
  const allRevealed = topic.mistakes.length > 0 && topic.mistakes.every((_, i) => revealed[i]);

  const toggleAllMistakes = () => {
    if (allRevealed) {
      setRevealed({});
      return;
    }
    const next: Record<number, boolean> = {};
    topic.mistakes.forEach((_, i) => {
      next[i] = true;
    });
    setRevealed(next);
  };

  return (
    <section id="workshop" className="min-w-0 scroll-mt-24 overflow-hidden rounded-3xl border bg-card shadow-sm">
      <div className="relative isolate overflow-hidden bg-linear-to-br from-blue-800 via-blue-700 to-sky-600 px-5 py-6 text-white sm:p-7">
        <svg
          aria-hidden="true"
          className="absolute end-0 top-0 -z-10 h-full w-2/5 opacity-15"
          viewBox="0 0 190 140"
          fill="none"
        >
          {[16, 32, 54, 27, 68, 102, 64, 120, 76, 46, 89, 55, 22, 38, 15].map((h, i) => (
            <path
              key={i}
              d={`M${i * 13 + 4} ${70 - h / 2}v${h}`}
              stroke="currentColor"
              strokeWidth="7"
              strokeLinecap="round"
            />
          ))}
        </svg>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-white/95">
            <Mic2 size={17} aria-hidden="true" />
            <span>
              {ar ? "المحاضرة" : "Lesson"} {topic.number} · <bdi>{topic.band}</bdi>
            </span>
          </div>
          {statusInfo?.status === "done" && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 px-3 py-1 text-xs font-semibold text-white ring-1 ring-white/25">
              <CheckCircle2 className="size-3.5" aria-hidden="true" />
              {statusInfo.date
                ? (ar ? `تمت · ${statusInfo.date}` : `Completed · ${statusInfo.date}`)
                : (ar ? "تمت المحاضرة" : "Completed")}
            </span>
          )}
          {statusInfo?.status === "next" && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold text-white ring-1 ring-white/30">
              <CalendarCheck2 className="size-3.5" aria-hidden="true" />
              {ar ? "المحاضرة القادمة" : "Up next"}
            </span>
          )}
          {statusInfo?.status === "locked" && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-3 py-1 text-xs font-semibold text-white ring-1 ring-white/30">
              <Eye className="size-3.5" aria-hidden="true" />
              {ar ? "معاينة الاستاف · مغلقة للطلبة" : "Staff preview · locked for students"}
            </span>
          )}
        </div>
        <h2 className="mt-3 max-w-xl text-2xl font-bold leading-snug sm:text-3xl">
          {ar ? topic.ar : topic.title}
        </h2>
        {ar && (
          <p className="mt-1 text-sm text-white/85" dir="ltr">
            {topic.title}
          </p>
        )}
      </div>

      <div className="space-y-5 p-5 sm:p-7">
        <nav
          aria-label={ar ? "أقسام المحاضرة" : "Lesson sections"}
          className="grid grid-cols-5 gap-1.5 sm:gap-2"
        >
          {stages.map((title, i) => {
            const active = step === i;
            return (
              <button
                type="button"
                key={title}
                title={title}
                aria-label={title}
                aria-current={active ? "step" : undefined}
                onClick={() => setStep(i)}
                className={
                  "min-w-0 flex flex-col items-center justify-center gap-1 rounded-xl border px-0.5 py-2 text-center text-[10px] font-semibold leading-tight transition-colors sm:px-2 sm:text-xs " +
                  (active
                    ? "border-primary bg-primary/10 text-primary"
                    : i < step
                      ? "border-primary/20 bg-primary/5 text-foreground"
                      : "border-border bg-muted/40 text-muted-foreground hover:bg-muted")
                }
              >
                <span
                  className={
                    "flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums " +
                    (active
                      ? "bg-primary text-primary-foreground"
                      : i < step
                        ? "bg-primary/20 text-primary"
                        : "bg-background text-muted-foreground")
                  }
                >
                  {i + 1}
                </span>
                <span className="max-w-full truncate">{shortStages[i]}</span>
              </button>
            );
          })}
        </nav>

        <div aria-live="polite" className="flex items-center justify-between gap-2">
          <h3 className="text-xl font-bold">{stages[step]}</h3>
          <bdi className="text-sm tabular-nums text-muted-foreground">
            {step + 1} / {stages.length}
          </bdi>
        </div>

        {step === 0 && (
          <div className="space-y-4">
            <p className="flex items-center gap-2 rounded-xl bg-primary/5 px-3.5 py-2.5 text-sm text-muted-foreground">
              <MessageSquareQuote className="size-4 shrink-0 text-primary" aria-hidden="true" />
              <span>
                {ar
                  ? "أسئلة المناقشة مع المدرّس في Discord."
                  : "Questions you’ll discuss live on Discord."}
              </span>
            </p>
            <Questions topic={topic} ar={ar} />
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-primary/5 px-3.5 py-2.5">
              <p className="min-w-0 flex-1 text-sm text-muted-foreground">
                {ar
                  ? "اكتشف الخطأ ثم اكشف الصياغة الصحيحة."
                  : "Spot the error, then reveal the fix."}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={toggleAllMistakes}
                className="shrink-0"
              >
                {allRevealed ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                {allRevealed
                  ? (ar ? "إخفاء الكل" : "Hide all")
                  : (ar ? "اكشف الكل" : "Reveal all")}
              </Button>
            </div>
            <ol className="space-y-3">
              {topic.mistakes.map((mistake, idx) => {
                const isOpen = Boolean(revealed[idx]);
                return (
                  <li key={mistake.before} className="overflow-hidden rounded-2xl border bg-background/70">
                    <div className="space-y-2.5 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/12 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
                          <XCircle className="size-3.5" aria-hidden="true" />
                          {ar ? `خطأ شائع · 0${idx + 1}` : `Common mistake · 0${idx + 1}`}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setRevealed(prev => ({ ...prev, [idx]: !prev[idx] }))
                          }
                          aria-expanded={isOpen}
                          className="h-7 px-2.5 text-xs font-semibold text-primary"
                        >
                          {isOpen
                            ? (ar ? "إخفاء التصحيح" : "Hide correction")
                            : (ar ? "اعرض الصياغة الطبيعية" : "Reveal a natural version")}
                        </Button>
                      </div>
                      <p
                        dir="ltr"
                        lang="en"
                        className="rounded-xl border border-rose-500/20 bg-rose-500/5 px-3.5 py-2.5 text-sm font-medium leading-6 text-foreground sm:text-base"
                      >
                        {mistake.before}
                      </p>
                      {isOpen && (
                        <div className="space-y-2 rounded-xl border border-emerald-500/25 bg-emerald-500/8 p-3.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 space-y-1">
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                                {ar ? "الصياغة الطبيعية" : "Natural version"}
                              </span>
                              <p
                                dir="ltr"
                                lang="en"
                                className="text-sm font-semibold leading-6 text-foreground sm:text-base"
                              >
                                {mistake.after}
                              </p>
                            </div>
                            <ListenAccentButton
                              text={mistake.after}
                              ariaLabel={(ar ? "استمع إلى التصحيح " : "Listen to correction ") + (idx + 1)}
                            />
                          </div>
                          <p dir="auto" className="text-xs leading-6 text-muted-foreground sm:text-sm">
                            {ar ? mistake.noteAr : mistake.noteEn}
                          </p>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="rounded-2xl border bg-background/70 p-4 sm:p-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-primary">
                <Sparkles className="size-3.5" aria-hidden="true" />
                {ar ? "القاعدة المستهدفة" : "Target rule"}
              </div>
              <h4 dir="ltr" lang="en" className="mt-2 text-lg font-bold text-foreground sm:text-xl">
                {topic.grammar}
              </h4>
              <p dir="auto" className="mt-3 text-sm leading-8 text-muted-foreground sm:text-base">
                {ar ? topic.grammarAr : topic.grammar}
              </p>
            </div>
            <div className="flex items-start justify-between gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4 sm:p-5">
              <div className="min-w-0 space-y-1">
                <span className="text-xs font-semibold text-primary">
                  {ar ? "مثال في السياق" : "Example in context"}
                </span>
                <p dir="ltr" lang="en" className="text-base font-medium leading-8 sm:text-lg">
                  {topic.example}
                </p>
              </div>
              <ListenAccentButton
                text={topic.example}
                ariaLabel={ar ? "استمع إلى المثال" : "Listen to example"}
              />
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="rounded-2xl border bg-background/70 p-4 sm:p-5">
              <h4 dir="ltr" lang="en" className="text-lg font-bold text-foreground sm:text-xl">
                {topic.sound}
              </h4>
              <p dir="auto" className="mt-2 text-sm leading-8 text-muted-foreground sm:text-base">
                {ar ? topic.soundAr : topic.sound}
              </p>
            </div>
            <div dir="ltr" className="space-y-2.5 rounded-2xl border border-primary/20 bg-primary/5 p-4">
              {topic.drill.split(/ • | vs\. /).map((item, index) => {
                const spoken = cleanDrillSpoken(item);
                return (
                  <div
                    className="flex items-center justify-between gap-3 rounded-xl bg-background/80 px-3.5 py-2.5 text-base font-medium sm:text-lg"
                    key={index}
                  >
                    <span className="min-w-0 break-words">{item}</span>
                    {spoken && (
                      <ListenAccentButton
                        text={spoken}
                        ariaLabel={(ar ? "استمع إلى " : "Listen to ") + spoken}
                      />
                    )}
                  </div>
                );
              })}
            </div>
            <p className="text-sm text-muted-foreground">
              {ar
                ? "اضغط على أيقونة الصوت لسماع النطق (US / UK)."
                : "Tap any speaker to hear US or UK AI pronunciation."}
            </p>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <p className="text-sm text-muted-foreground">
              {ar
                ? "تعبيرات جاهزة للاستخدام في المحاضرة وحفظها في بطاقاتك."
                : "Ready phrases for the session — save what you need."}
            </p>
            <PhraseList
              ar={ar}
              signedIn={signedIn}
              cards={topic.phrases.map(([chunk, meaning, meaningAr, example, wordType]) => ({
                chunk,
                meaning,
                meaningAr,
                example,
                wordType,
              }))}
            />
            <div className="space-y-2 rounded-2xl border border-primary/20 bg-primary/5 p-4">
              <h4 className="flex items-center gap-2 text-sm font-bold text-primary">
                <Users className="size-4" aria-hidden="true" />
                {ar ? "نشاط المحاضرة على Discord" : "In-class Discord activity"}
              </h4>
              <p dir="auto" className="text-sm leading-7 text-foreground/90">
                {ar ? topic.missionAr : topic.mission}
              </p>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 border-t pt-4">
          <Button type="button" variant="ghost" disabled={!step} onClick={() => setStep(step - 1)}>
            <ChevronLeft className="rtl:rotate-180" />
            {ar ? "السابق" : "Back"}
          </Button>
          <Button type="button" onClick={() => setStep(last ? 0 : step + 1)}>
            {last ? (ar ? "العودة لأسئلة المحاضرة" : "Back to questions") : stages[step + 1]}
            <ArrowRight className="rtl:rotate-180" />
          </Button>
        </div>
      </div>
    </section>
  );
}
