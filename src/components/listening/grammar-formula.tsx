import React from "react";
import { cn } from "@/lib/utils";
import {
  parseFormulaGroup,
  type FormulaGroupKind,
} from "@/lib/grammar-display";

/**
 * Distinct color tones for each top-level rule group in a compact preview
 * formula (groups are separated by ` | `). Each group keeps one consistent
 * color so learners can visually pair pronouns/patterns with their matching
 * verb, e.g. `I am` | `He / She / It is` | `We / You / They are`.
 */
const FORMULA_GROUP_TONES = [
  "border-blue-500/35 bg-blue-500/10 text-blue-700 dark:border-blue-400/35 dark:bg-blue-400/10 dark:text-blue-200",
  "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/35 dark:bg-emerald-400/10 dark:text-emerald-200",
  "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:border-amber-400/35 dark:bg-amber-400/10 dark:text-amber-200",
  "border-sky-500/35 bg-sky-500/10 text-sky-700 dark:border-sky-400/35 dark:bg-sky-400/10 dark:text-sky-200",
  "border-rose-500/35 bg-rose-500/10 text-rose-700 dark:border-rose-400/35 dark:bg-rose-400/10 dark:text-rose-200",
  "border-cyan-500/35 bg-cyan-500/10 text-cyan-700 dark:border-cyan-400/35 dark:bg-cyan-400/10 dark:text-cyan-200",
] as const;

const POSITIVE_ROW_STYLES = [
  {
    row: "border-emerald-500/25 bg-emerald-500/[0.06] dark:border-emerald-400/25 dark:bg-emerald-400/[0.06]",
    badge:
      "border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-400/15 dark:text-emerald-200",
    token:
      "border-emerald-500/20 bg-background/90 dark:border-emerald-400/20 dark:bg-background/55",
  },
  {
    row: "border-blue-500/25 bg-blue-500/[0.06] dark:border-blue-400/25 dark:bg-blue-400/[0.06]",
    badge:
      "border-blue-500/30 bg-blue-500/15 text-blue-700 dark:border-blue-400/30 dark:bg-blue-400/15 dark:text-blue-200",
    token:
      "border-blue-500/20 bg-background/90 dark:border-blue-400/20 dark:bg-background/55",
  },
  {
    row: "border-cyan-500/25 bg-cyan-500/[0.06] dark:border-cyan-400/25 dark:bg-cyan-400/[0.06]",
    badge:
      "border-cyan-500/30 bg-cyan-500/15 text-cyan-700 dark:border-cyan-400/30 dark:bg-cyan-400/15 dark:text-cyan-200",
    token:
      "border-cyan-500/20 bg-background/90 dark:border-cyan-400/20 dark:bg-background/55",
  },
  {
    row: "border-teal-500/25 bg-teal-500/[0.06] dark:border-teal-400/25 dark:bg-teal-400/[0.06]",
    badge:
      "border-teal-500/30 bg-teal-500/15 text-teal-700 dark:border-teal-400/30 dark:bg-teal-400/15 dark:text-teal-200",
    token:
      "border-teal-500/20 bg-background/90 dark:border-teal-400/20 dark:bg-background/55",
  },
] as const;

const KIND_ROW_STYLES: Record<
  Exclude<FormulaGroupKind, "positive">,
  { row: string; badge: string; token: string; glyph: string }
> = {
  question: {
    row: "border-sky-500/25 bg-sky-500/[0.06] dark:border-sky-400/25 dark:bg-sky-400/[0.06]",
    badge:
      "border-sky-500/30 bg-sky-500/15 text-sky-700 dark:border-sky-400/30 dark:bg-sky-400/15 dark:text-sky-200",
    token:
      "border-sky-500/20 bg-background/90 dark:border-sky-400/20 dark:bg-background/55",
    glyph: "?",
  },
  negative: {
    row: "border-rose-500/25 bg-rose-500/[0.06] dark:border-rose-400/25 dark:bg-rose-400/[0.06]",
    badge:
      "border-rose-500/30 bg-rose-500/15 text-rose-700 dark:border-rose-400/30 dark:bg-rose-400/15 dark:text-rose-200",
    token:
      "border-rose-500/20 bg-background/90 dark:border-rose-400/20 dark:bg-background/55",
    glyph: "−",
  },
  note: {
    row: "border-amber-500/30 bg-amber-500/[0.06] dark:border-amber-400/25 dark:bg-amber-400/[0.06]",
    badge:
      "border-amber-500/35 bg-amber-500/15 text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/15 dark:text-amber-200",
    token:
      "border-amber-500/25 bg-background/90 dark:border-amber-400/20 dark:bg-background/55",
    glyph: "★",
  },
};

export interface GrammarFormulaLabels {
  positive?: string;
  question?: string;
  negative?: string;
  note?: string;
  examples?: string;
}

const DEFAULT_LABELS: Required<GrammarFormulaLabels> = {
  positive: "Form",
  question: "Question",
  negative: "Negative",
  note: "Note",
  examples: "Common examples",
};

export function splitGrammarFormulaGroups(formula: string): string[] {
  return formula.split(" | ");
}

export interface GrammarFormulaProps {
  formula: string;
  testId?: string;
  variant?: "dialog" | "preview";
  labels?: GrammarFormulaLabels;
  className?: string;
}

export function GrammarFormula({
  formula,
  testId,
  variant = "dialog",
  labels,
  className,
}: GrammarFormulaProps) {
  const groups = splitGrammarFormulaGroups(formula);

  if (variant === "preview") {
    return (
      <code
        dir="ltr"
        data-testid={testId}
        className={cn(
          "flex w-full max-w-full flex-wrap items-center gap-x-1.5 gap-y-1.5 whitespace-normal break-words rounded-lg border border-border/60 bg-muted/25 px-2.5 py-2 font-mono text-xs leading-relaxed sm:text-sm",
          className
        )}
      >
        {groups.map((group, index) => (
          <React.Fragment key={`${index}-${group}`}>
            <span
              data-formula-group={index}
              className={cn(
                "inline-block max-w-full rounded-lg border px-2 py-0.5 font-semibold",
                FORMULA_GROUP_TONES[index % FORMULA_GROUP_TONES.length]
              )}
            >
              {group}
            </span>
            {index < groups.length - 1 && (
              <span className="select-none font-normal text-muted-foreground/45">
                {" | "}
              </span>
            )}
          </React.Fragment>
        ))}
      </code>
    );
  }

  const resolvedLabels: Required<GrammarFormulaLabels> = {
    positive: labels?.positive ?? DEFAULT_LABELS.positive,
    question: labels?.question ?? DEFAULT_LABELS.question,
    negative: labels?.negative ?? DEFAULT_LABELS.negative,
    note: labels?.note ?? DEFAULT_LABELS.note,
    examples: labels?.examples ?? DEFAULT_LABELS.examples,
  };

  let positiveCursor = 0;

  return (
    <div
      dir="ltr"
      data-testid={testId}
      className={cn(
        "w-full max-w-full space-y-2 whitespace-normal break-words",
        className
      )}
    >
      {groups.map((group, index) => {
        const parsed = parseFormulaGroup(group);
        const positivePalette =
          parsed.kind === "positive"
            ? POSITIVE_ROW_STYLES[
                positiveCursor++ % POSITIVE_ROW_STYLES.length
              ]
            : null;
        const style =
          parsed.kind === "positive"
            ? positivePalette!
            : KIND_ROW_STYLES[parsed.kind];
        const glyph =
          parsed.kind === "positive"
            ? "+"
            : KIND_ROW_STYLES[parsed.kind].glyph;
        const badgeText = parsed.label ?? resolvedLabels[parsed.kind];

        return (
          <div
            key={`${index}-${group}`}
            data-formula-group={index}
            data-formula-kind={parsed.kind}
            className={cn(
              "rounded-xl border px-3 py-2.5 space-y-2 transition-colors",
              style.row
            )}
          >
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1.5">
              <span
                className={cn(
                  "me-1 inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider",
                  style.badge
                )}
              >
                <span aria-hidden="true" className="font-mono text-[11px] leading-none">
                  {glyph}
                </span>
                <span>{badgeText}</span>
              </span>

              <div className="flex min-w-0 flex-wrap items-center gap-y-1.5">
                {parsed.tokens.map((token, tokenIdx) => (
                  <React.Fragment key={`${tokenIdx}-${token}`}>
                    {tokenIdx > 0 && (
                      <span className="select-none px-0.5 font-mono text-xs font-bold text-muted-foreground">
                        {" + "}
                      </span>
                    )}
                    <span
                      data-formula-token={tokenIdx}
                      className={cn(
                        "inline-block max-w-full whitespace-normal break-words rounded-lg border px-2 py-0.5 font-mono text-xs font-semibold leading-snug text-foreground shadow-[0_1px_0_rgba(0,0,0,0.03)] sm:text-[13px]",
                        style.token
                      )}
                    >
                      {token.replace(/->/g, "→")}
                    </span>
                  </React.Fragment>
                ))}
              </div>
            </div>

            {parsed.examples.length > 0 && (
              <div
                data-formula-examples={index}
                className="flex flex-wrap items-center gap-1.5 border-t border-border/40 pt-2"
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  {resolvedLabels.examples}
                </span>
                {parsed.examples.map((example, exampleIdx) => (
                  <span
                    key={`${exampleIdx}-${example}`}
                    className="rounded-md border border-border/60 bg-background/70 px-1.5 py-0.5 font-mono text-[11px] font-medium text-muted-foreground dark:bg-background/40"
                  >
                    {example}
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
