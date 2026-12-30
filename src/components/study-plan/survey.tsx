"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Compass,
  Pencil,
  Sparkles,
} from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  choicesFor,
  questions,
  type Question,
} from "@/data/study-plan-survey";
import {
  answered,
  emptyAnswers,
  pruneAnswers,
  surveyPath,
  type Answers,
} from "@/lib/study-plan/survey";
import type { Placement } from "@/lib/study-plan/schema";

interface FieldProps {
  current: Question;
  placement: Placement | null;
  answers: Answers;
  change: (patch: Partial<Answers>) => void;
}

function Field({ current, placement, answers, change }: FieldProps) {
  const { locale, t } = useTranslation();
  if (current === "note") {
    return (
      <div className="space-y-2">
        <textarea
          aria-labelledby="plan-question"
          maxLength={300}
          rows={4}
          value={answers.note}
          onChange={(e) => change({ note: e.target.value })}
          className="w-full rounded-xl border bg-background p-3"
        />
        <p className="text-sm text-muted-foreground">
          {t("plan.note")} · {answers.note.length}/300
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      {current === "level" && !placement && (
        <aside className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-blue-500/20 bg-blue-500/5 p-4 text-sm sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <Compass className="mt-0.5 size-4 shrink-0 text-blue-600 dark:text-blue-400" />
            <p className="leading-6 text-muted-foreground">
              {t("plan.placementHint")}
            </p>
          </div>
          <Button asChild size="sm" variant="outline" className="shrink-0">
            <Link href="/tests" prefetch={false}>
              {t("plan.takePlacementCta")}
              <ArrowUpRight className="size-3.5 rtl:-scale-x-100" />
            </Link>
          </Button>
        </aside>
      )}
      <div className="grid gap-2.5 sm:grid-cols-2">
        {Object.entries(choicesFor(current)).map(([key, labels]) => {
          const selected = answers.choices[current] === key;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={selected}
              onClick={() =>
                change({ choices: { ...answers.choices, [current]: key } })
              }
              className={cn(
                "flex min-h-14 items-center gap-3 rounded-xl border px-4 py-3 text-start text-sm font-semibold leading-6 transition hover:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-500 sm:min-h-16",
                selected &&
                  "border-blue-500 bg-blue-500/10 text-blue-700 dark:text-blue-300",
              )}
            >
              <span
                className={cn(
                  "grid size-5 shrink-0 place-items-center rounded-full border",
                  selected && "border-blue-600 bg-blue-600 text-white",
                )}
              >
                {selected && <Check className="size-3.5" />}
              </span>
              <span>{labels[locale === "ar" ? 1 : 0]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Review({
  path,
  answers,
  edit,
}: {
  path: Question[];
  answers: Answers;
  edit: (index: number) => void;
}) {
  const { locale, t } = useTranslation();
  const lang = locale === "ar" ? 1 : 0;
  function answerLabel(key: Question) {
    if (key === "note") return answers.note || "—";
    return choicesFor(key)[answers.choices[key]]?.[lang] ?? "—";
  }
  return (
    <div className="divide-y">
      <p className="pb-4 text-sm leading-6 text-muted-foreground">
        {t("plan.privacy")}
      </p>
      <p className="py-3 font-bold">
        {t("plan.language")} · {lang ? "العربية" : "English"}
      </p>
      {path.map((key, index) => (
        <button
          key={key}
          type="button"
          onClick={() => edit(index)}
          className="flex w-full items-center justify-between gap-3 py-3 text-start text-sm hover:text-primary"
        >
          <span className="min-w-0 break-words">
            <span className="block text-xs text-muted-foreground">
              {questions[key][lang]}
            </span>
            <span className="font-semibold">{answerLabel(key)}</span>
          </span>
          <Pencil
            aria-label={t("plan.edit")}
            className="size-4 shrink-0 text-primary"
          />
        </button>
      ))}
    </div>
  );
}

interface SurveyProps {
  placement: Placement | null;
  submit: (answers: Answers) => void;
  cancel?: () => void;
  pending: boolean;
}

export function Survey({ placement, submit, cancel, pending }: SurveyProps) {
  const { t, locale } = useTranslation();
  const [answers, setAnswers] = useState<Answers>(emptyAnswers);
  const [index, setIndex] = useState(0);
  const examId = placement?.id ?? null;
  const path = surveyPath(answers, examId);
  const current = path[index];
  const change = (patch: Partial<Answers>) =>
    setAnswers((previous) => pruneAnswers({ ...previous, ...patch }, examId));
  const go = (next: number) => {
    setIndex(next);
    requestAnimationFrame(() =>
      document.getElementById("plan-question")?.focus(),
    );
  };
  return (
    <section className="rounded-3xl border bg-card p-4 shadow-sm sm:p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-muted-foreground">
        <span>
          {placement ? (
            <>
              {t("plan.placement")} · {placement.level} ·{" "}
              {new Date(placement.date).toLocaleDateString(locale)}{" "}
              {placement.estimated && t("plan.estimate")}
            </>
          ) : (
            t("plan.noExam")
          )}
        </span>
        {current && (
          <span className="font-bold text-blue-700 dark:text-blue-300">
            {t("plan.step")}{" "}
            <bdi dir="ltr">
              {index + 1} / {path.length}
            </bdi>
          </span>
        )}
      </div>
      <div className="mb-7 h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-blue-600 transition-[width]"
          style={{
            width:
              Math.min(100, (100 * (index + 1)) / (path.length + 1)) + "%",
          }}
        />
      </div>
      <h2
        id="plan-question"
        tabIndex={-1}
        className="mb-5 text-xl font-bold tracking-tight outline-none sm:text-2xl"
      >
        {current
          ? questions[current][locale === "ar" ? 1 : 0]
          : t("plan.review")}
      </h2>
      <fieldset
        disabled={pending}
        aria-labelledby="plan-question"
        className="min-w-0"
      >
        {current ? (
          <Field
            key={current}
            current={current}
            placement={placement}
            answers={answers}
            change={change}
          />
        ) : (
          <Review path={path} answers={answers} edit={go} />
        )}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t pt-5">
          {index > 0 ? (
            <Button type="button" variant="ghost" onClick={() => go(index - 1)}>
              {t("plan.back")}
            </Button>
          ) : (
            <span />
          )}
          {current ? (
            <Button
              type="button"
              className="h-11 min-w-32 bg-blue-600 text-white hover:bg-blue-700"
              disabled={!answered(current, answers)}
              onClick={() => go(index + 1)}
            >
              {index === path.length - 1 ? t("plan.review") : t("plan.next")}
              <ArrowRight className="rtl:rotate-180" />
            </Button>
          ) : (
            <Button
              type="button"
              className="h-11 bg-blue-600 text-white hover:bg-blue-700"
              onClick={() => submit(answers)}
            >
              <Sparkles />
              {t("plan.make")}
            </Button>
          )}
        </div>
        {cancel && (
          <Button type="button" variant="link" onClick={cancel}>
            {t("plan.keep")}
          </Button>
        )}
      </fieldset>
    </section>
  );
}
