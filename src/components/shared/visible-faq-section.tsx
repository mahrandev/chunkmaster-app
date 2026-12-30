import { HelpCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export interface VisibleFaqItem {
  question: string;
  answer: string;
  lang?: "en" | "ar";
}

interface VisibleFaqSectionProps {
  title: string;
  items: readonly VisibleFaqItem[];
  className?: string;
}

const ARABIC_CHAR_REGEX = /[\u0600-\u06FF]/;

/**
 * Locale visibility is driven by `<html lang>` (set pre-paint by LOCALE_PREPAINT_SCRIPT
 * and LanguageProvider), so statically rendered pages stay static while the visitor
 * only sees FAQ entries in their selected language. Both languages remain in the
 * server HTML for crawlers and FAQPage JSON-LD.
 */
const HIDE_WHEN_NOT_ARABIC = "[html:not([lang=ar])_&]:hidden";
const HIDE_WHEN_ARABIC = "[html[lang=ar]_&]:hidden";

/**
 * Pure Server Component rendering visible FAQ entries matching FAQPage JSON-LD
 * so structured data complies strictly with search engine visibility policies.
 */
export function VisibleFaqSection({
  title,
  items,
  className,
}: VisibleFaqSectionProps) {
  if (items.length === 0) return null;

  // Titles written as "English · العربية" are split so each locale sees only its own half.
  const titleParts = title.split(" · ").map((part) => part.trim());
  const [firstPart, secondPart] = titleParts;
  const hasBilingualTitle =
    titleParts.length === 2 &&
    !ARABIC_CHAR_REGEX.test(firstPart) &&
    ARABIC_CHAR_REGEX.test(secondPart);
  if (!hasBilingualTitle) titleParts.length = 0;

  return (
    <section
      aria-label={title}
      className={cn(
        "rounded-2xl border border-border/60 bg-card/70 p-5 sm:p-6 space-y-4",
        className
      )}
    >
      <h2 className="text-base sm:text-lg font-extrabold text-foreground flex items-center gap-2">
        <HelpCircle className="size-4 sm:size-5 text-blue-500 shrink-0" aria-hidden="true" />
        {titleParts.length === 2 ? (
          <>
            <span className={HIDE_WHEN_ARABIC}>{titleParts[0]}</span>
            <span className={HIDE_WHEN_NOT_ARABIC}>{titleParts[1]}</span>
          </>
        ) : (
          <span>{title}</span>
        )}
      </h2>
      <div className="grid grid-cols-1 gap-3.5">
        {items.map((item) => {
          const isAr = item.lang ? item.lang === "ar" : ARABIC_CHAR_REGEX.test(item.question);
          return (
            <article
              key={item.question}
              dir={isAr ? "rtl" : "ltr"}
              lang={isAr ? "ar" : "en"}
              className={cn(
                "rounded-xl border border-border/50 bg-background/70 p-4 space-y-1.5",
                isAr ? HIDE_WHEN_NOT_ARABIC : HIDE_WHEN_ARABIC
              )}
            >
              <h3 className="text-xs sm:text-sm font-bold text-foreground leading-snug">
                {item.question}
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {item.answer}
              </p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
