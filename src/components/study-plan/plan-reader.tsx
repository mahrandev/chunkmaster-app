"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  BookOpenCheck,
  CalendarDays,
  ChevronDown,
  Clock3,
  Compass,
  Lightbulb,
  Repeat,
  Sparkles,
} from "lucide-react";
import { SpeakingLink } from "@/components/discord/practice";
import { useTranslation } from "@/hooks/use-translation";
import {
  dayNames,
  dayNumberNames,
  weekdays,
} from "@/data/study-plan-survey";
import { catalog, legacyCatalog } from "@/lib/study-plan/catalog";
import {
  continuityRules,
  getPlanActivities,
  sectionStudyGuides,
} from "@/lib/study-plan/guides";
import type {
  PlanContent,
  PlanContentV1,
  PlanContentV2,
  PlanState,
} from "@/lib/study-plan/schema";
import { RenewalDate } from "./plan-invite";

function FiveMinuteFallback({ ar }: { ar: boolean }) {
  return (
    <div className="flex items-start gap-2 rounded-xl bg-emerald-500/10 p-4 text-sm leading-6">
      <Clock3 className="mt-1 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
      <span>
        <strong>
          {ar ? "خمس دقائق تكفي في اليوم المزدحم. " : "Five minutes is enough on busy days. "}
        </strong>
        <Link
          prefetch={false}
          href="/study"
          className="font-semibold underline"
        >
          {ar ? "راجع بطاقاتك" : "Review your cards"}
        </Link>
        {ar ? " أو احفظ " : " or learn "}
        <Link
          href="/vocabulary"
          prefetch={false}
          className="font-semibold underline"
        >
          {ar ? "خمس كلمات" : "five words"}
        </Link>
        {ar ? " بدلًا من جلسة اليوم." : " instead of today’s full session."}
      </span>
    </div>
  );
}

function LegacyPlanReader({
  plan,
  state,
}: {
  plan: PlanContentV1;
  state: PlanState;
}) {
  const ar = plan.language === "ar";
  const unit = ar ? "د" : "min";
  const partner = state.discord && plan.partner;
  return (
    <article
      lang={plan.language}
      dir={ar ? "rtl" : "ltr"}
      className="space-y-5"
    >
      <header className="space-y-3 rounded-2xl border bg-card p-5 shadow-sm">
        <h2 className="text-lg font-bold">
          {ar ? "أولويتك" : "Your focus"} · {plan.level}
        </h2>
        <p className="leading-7">{plan.summary}</p>
        <div className="flex gap-2 text-sm leading-6 text-muted-foreground">
          <Lightbulb className="mt-1 size-4 shrink-0 text-amber-500" />
          <span>{plan.tip}</span>
        </div>
        <p className="text-sm font-medium">
          {ar
            ? "إذا غبت عن المذاكرة، أكمل من حيث توقفت؛ لا حاجة إلى تعويض الأيام الفائتة."
            : "Been away? Pick up where you left off. No catch-up days needed."}
        </p>
      </header>
      <nav className="grid grid-cols-3 gap-2">
        {plan.months.map((month, i) => (
          <a
            key={month.goal}
            href={"#month-" + i}
            className="rounded-xl bg-primary/10 py-3 text-center text-sm font-semibold text-primary hover:bg-primary/20"
          >
            {ar ? "الشهر" : "Month"} {i + 1}
          </a>
        ))}
      </nav>
      {plan.months.map((month, i) => (
        <section
          key={month.goal}
          id={"month-" + i}
          className="scroll-mt-24 rounded-2xl border bg-card p-4 shadow-sm sm:p-6"
        >
          <p className="flex items-center gap-2 text-sm font-bold text-primary">
            <CalendarDays className="size-4" />
            {ar ? "الشهر" : "Month"} {i + 1}
          </p>
          <h3 className="mb-2 mt-3 text-xl font-bold">{month.goal}</h3>
          <p className="text-sm leading-6 text-muted-foreground">
            {ar ? "كرّر هذا الجدول كل أسبوع. " : "Repeat this schedule each week. "}
            {month.progress}
          </p>
          <div className="mt-4 border-t">
            {month.days.map((schedule) => (
              <div
                key={schedule.day}
                className="grid gap-3 border-b py-5 last:border-none sm:grid-cols-[8rem_1fr]"
              >
                <div>
                  <h4 className="font-bold">
                    {dayNames[plan.language][weekdays.indexOf(schedule.day)]}
                  </h4>
                  <span className="text-sm text-muted-foreground">
                    {schedule.tasks.reduce((sum, task) => sum + task.minutes, 0)}{" "}
                    {unit}
                  </span>
                </div>
                <ol className="space-y-4">
                  {schedule.tasks.map(
                    ({ activity, instruction, minutes }, idx) => {
                      const { href, [plan.language]: label } =
                        legacyCatalog[activity];
                      return (
                        <li key={idx} className="flex items-start gap-3">
                          <span className="min-w-12 rounded-lg bg-primary/10 p-1.5 text-center text-xs font-bold text-primary">
                            {minutes} {unit}
                          </span>
                          <div className="min-w-0 text-sm leading-6">
                            {href ? (
                              <Link
                                href={href}
                                prefetch={false}
                                className="inline-flex items-center gap-1 font-bold text-primary hover:underline"
                              >
                                {label}
                                <ArrowUpRight className="size-3.5 rtl:-scale-x-100" />
                              </Link>
                            ) : (
                              <strong>{label}</strong>
                            )}
                            <p>{instruction}</p>
                            {activity === "speaking" && (
                              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                                <Link
                                  href="/speaking"
                                  prefetch={false}
                                  className="font-semibold text-primary hover:underline"
                                >
                                  {ar ? "تدرّب بمفردك" : "Practise alone"}
                                </Link>
                                {partner && <SpeakingLink />}
                              </div>
                            )}
                          </div>
                        </li>
                      );
                    },
                  )}
                </ol>
              </div>
            ))}
          </div>
          <div className="space-y-3 border-t pt-4">
            <p className="text-sm leading-6">
              <strong>{ar ? "خارج الموقع" : "Offline practice"} · </strong>
              {month.outside}
            </p>
            <FiveMinuteFallback ar={ar} />
          </div>
        </section>
      ))}
    </article>
  );
}

function PlanV2Reader({
  plan,
  state,
}: {
  plan: PlanContentV2;
  state: PlanState;
}) {
  const ar = plan.language === "ar";
  const unit = ar ? "د" : "min";
  const partner = state.discord && plan.partner;
  const usedActivities = getPlanActivities(plan);
  const rules = continuityRules[plan.language];

  return (
    <article
      lang={plan.language}
      dir={ar ? "rtl" : "ltr"}
      className="space-y-6"
    >
      {/* 1. Focus & Barrier Summary */}
      <header className="space-y-4 rounded-3xl border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="rounded-full bg-blue-600 px-3 py-1 text-white">
            {ar ? "المستوى المستهدف" : "Target level"} · {plan.level}
          </span>
          <span className="rounded-full bg-muted px-3 py-1 text-foreground">
            {plan.daysPerWeek} {ar ? "أيام أسبوعيًا" : "days/week"}
          </span>
          <span className="rounded-full bg-muted px-3 py-1 text-foreground">
            {plan.minutesPerDay} {ar ? "دقيقة يوميًا" : "min/day"}
          </span>
        </div>

        <h2 className="text-xl font-bold tracking-tight">
          {ar ? "ملخص خطتك وأولوياتك" : "Your focus and priorities"}
        </h2>
        <p className="text-sm leading-7 sm:text-base">{plan.summary}</p>

        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4 text-sm leading-6">
          <Lightbulb className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="space-y-1">
            <strong className="block">
              {ar
                ? "كيف تتجاوز أكبر عائق لديك"
                : "Overcoming your main obstacle"}
            </strong>
            <p>{plan.barrierAdvice}</p>
          </div>
        </div>

        {plan.needsPlacementCheck && (
          <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-blue-500/25 bg-blue-500/10 p-4 text-sm sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5">
              <Compass className="mt-0.5 size-4 shrink-0 text-blue-600 dark:text-blue-400" />
              <p className="leading-6">
                {plan.levelSource === "unsure"
                  ? ar
                    ? "بدأنا معك بتدرّج آمن، ويمكنك إجراء اختبار تحديد المستوى في أي وقت للحصول على تقييم دقيق وفتح مستواك الفعلي."
                    : "We started you on a safe progression. Take the Placement Test anytime for an objective score and to unlock your exact level."
                  : ar
                    ? "اخترت مستوى أعلى من مستواك المفتوح حاليًا. يمكنك البدء فورًا بالبودكاست والمسارات المهنية ونادي المحادثة والمراجعة، أو إجراء اختبار تحديد المستوى لفتح كورسات هذا المستوى."
                    : "You picked a level higher than your currently unlocked courses. Start right away with Podcasts, Career Tracks, Speaking Club, and Smart Review—or take the Placement Test to unlock that level's courses."}
              </p>
            </div>
            <Link
              href="/tests"
              prefetch={false}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700"
            >
              {ar ? "اختبار تحديد المستوى" : "Open Placement Test"}
              <ArrowUpRight className="size-3.5 rtl:-scale-x-100" />
            </Link>
          </div>
        )}
      </header>

      {/* 2. Quick 3-Month Navigation */}
      <nav
        aria-label={ar ? "أشهر الخطة" : "Plan months"}
        className="grid gap-2 sm:grid-cols-3"
      >
        {plan.months.map((month, i) => (
          <a
            key={month.goal}
            href={"#month-" + i}
            className="rounded-2xl border bg-primary/5 px-4 py-3 text-center transition hover:border-primary/40 hover:bg-primary/10"
          >
            <span className="block text-xs font-bold text-primary">
              {ar ? "الشهر" : "Month"} {i + 1}
            </span>
            <span className="mt-0.5 block text-sm font-semibold leading-5">
              {month.title}
            </span>
          </a>
        ))}
      </nav>

      {/* 3. Monthly Schedules with Flexible Numbered Days */}
      {plan.months.map((month, monthIdx) => (
        <section
          key={month.goal}
          id={"month-" + monthIdx}
          className="scroll-mt-24 rounded-3xl border bg-card p-4 shadow-sm sm:p-6"
        >
          <div className="space-y-2">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-primary">
              <CalendarDays className="size-4" />
              {ar ? "الشهر" : "Month"} {monthIdx + 1} · {month.title}
            </p>
            <h3 className="text-xl font-bold leading-snug">{month.goal}</h3>
            <p className="flex items-start gap-2 text-sm leading-6 text-muted-foreground">
              <Repeat className="mt-1 size-4 shrink-0 text-primary/80" />
              <span>
                {ar
                  ? "كرّر هذه الدورة كل أسبوع بالترتيب نفسه، وأكمل من اليوم التالي متى توقفت. "
                  : "Repeat this cycle each week in order, picking up with the next Day whenever you pause. "}
                {month.progress}
              </span>
            </p>
          </div>

          <div className="mt-5 divide-y border-t">
            {month.days.map((schedule) => {
              const dayLabel =
                dayNumberNames[plan.language][schedule.dayNumber - 1] ??
                (ar ? `اليوم ${schedule.dayNumber}` : `Day ${schedule.dayNumber}`);
              const totalMinutes = schedule.tasks.reduce(
                (sum, task) => sum + task.minutes,
                0,
              );
              return (
                <div
                  key={schedule.dayNumber}
                  className="grid gap-4 py-5 sm:grid-cols-[11rem_1fr]"
                >
                  <div className="space-y-1">
                    <h4 className="text-base font-bold text-foreground">
                      {dayLabel}
                    </h4>
                    <p className="text-xs font-medium leading-5 text-muted-foreground">
                      {schedule.title}
                    </p>
                    <span className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
                      {totalMinutes} {unit}
                    </span>
                  </div>

                  <ol className="space-y-4">
                    {schedule.tasks.map(
                      ({ activity, instruction, minutes }, taskIdx) => {
                        const { href, [plan.language]: label } =
                          catalog[activity];
                        return (
                          <li
                            key={taskIdx}
                            className="flex items-start gap-3 rounded-2xl border bg-background/60 p-3.5"
                          >
                            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-blue-600 text-xs font-bold text-white">
                              {taskIdx + 1}
                            </span>
                            <div className="min-w-0 flex-1 space-y-1.5 text-sm leading-6">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <Link
                                  href={href}
                                  prefetch={false}
                                  className="inline-flex items-center gap-1 font-bold text-primary hover:underline"
                                >
                                  {label}
                                  <ArrowUpRight className="size-3.5 rtl:-scale-x-100" />
                                </Link>
                                <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">
                                  {minutes} {unit}
                                </span>
                              </div>
                              <p className="text-muted-foreground">
                                {instruction}
                              </p>
                              {activity === "speaking" && (
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1">
                                  <Link
                                    href="/speaking"
                                    prefetch={false}
                                    className="font-semibold text-primary hover:underline"
                                  >
                                    {ar ? "تدرّب بمفردك" : "Practise alone"}
                                  </Link>
                                  {partner && <SpeakingLink />}
                                </div>
                              )}
                            </div>
                          </li>
                        );
                      },
                    )}
                  </ol>
                </div>
              );
            })}
          </div>

          <div className="border-t pt-4">
            <FiveMinuteFallback ar={ar} />
          </div>
        </section>
      ))}

      {/* 4. Continuity Rules & Daily Immersion Guide */}
      <section className="space-y-5 rounded-3xl border bg-card p-5 shadow-sm sm:p-6">
        <div className="space-y-1">
          <h3 className="flex items-center gap-2 text-xl font-bold">
            <Sparkles className="size-5 text-amber-500" />
            {ar
              ? "قواعد ذهبية للاستمرارية"
              : "Golden rules for staying consistent"}
          </h3>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {rules.map((rule) => (
            <div
              key={rule.id}
              className="space-y-1.5 rounded-2xl border bg-muted/30 p-4 text-sm leading-6"
            >
              <h4 className="font-bold">{rule.title}</h4>
              <p className="text-muted-foreground">{rule.body}</p>
            </div>
          ))}
        </div>

        <div className="space-y-3 border-t pt-5">
          <div>
            <h3 className="text-lg font-bold">
              {ar
                ? "كيف تنغمس وتفكر بالإنجليزية يوميًا؟"
                : "Think in English: daily immersion"}
            </h3>
            <p className="text-sm text-muted-foreground">
              {ar
                ? "عادات بسيطة مع أمثلة جاهزة لتطبيقها في يومك العادي."
                : "Simple habits paired with ready-to-use examples for everyday life."}
            </p>
          </div>
          <div className="grid gap-3">
            {plan.immersionTips.map((tip, idx) => (
              <div
                key={idx}
                className="space-y-2 rounded-2xl border border-blue-500/20 bg-blue-500/5 p-4 text-sm leading-6"
              >
                <h4 className="font-bold text-blue-900 dark:text-blue-200">
                  {tip.title}
                </h4>
                <p>{tip.action}</p>
                <p className="rounded-xl border bg-background px-3.5 py-2.5 text-sm font-medium">
                  <span className="me-2 text-xs font-bold text-muted-foreground">
                    {ar ? "مثال عملي:" : "Example:"}
                  </span>
                  <bdi
                    dir="ltr"
                    lang="en"
                    className="font-semibold text-primary"
                  >
                    &ldquo;{tip.example}&rdquo;
                  </bdi>
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. How to Study on ChunkMaster Playbook */}
      <section className="space-y-4 rounded-3xl border bg-card p-5 shadow-sm sm:p-6">
        <div className="space-y-1">
          <h3 className="flex items-center gap-2 text-xl font-bold">
            <BookOpenCheck className="size-5 text-blue-600 dark:text-blue-400" />
            {ar
              ? "كيف تذاكر على كل قسم في ChunkMaster؟"
              : "How to study in each ChunkMaster section"}
          </h3>
          <p className="text-sm text-muted-foreground">
            {ar
              ? "دليلك العملي للتعامل مع كل أداة ضمن خطتك خطوةً بخطوة."
              : "Your practical guide to getting the most out of every tool in your plan."}
          </p>
        </div>
        <div className="space-y-2.5">
          {usedActivities.map((activity, idx) => {
            const guide = sectionStudyGuides[activity][plan.language];
            const info = catalog[activity];
            return (
              <details
                key={activity}
                open={idx < 2}
                className="group rounded-2xl border bg-background/60 p-4"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">
                      {info[plan.language]}
                    </span>
                    <span>{guide.title}</span>
                  </span>
                  <ChevronDown className="size-4 shrink-0 text-muted-foreground transition group-open:rotate-180" />
                </summary>
                <div className="mt-3 space-y-2.5 border-t pt-3 text-sm leading-6">
                  <p className="text-muted-foreground">{guide.summary}</p>
                  <ol className="list-decimal space-y-1.5 ps-5">
                    {guide.steps.map((step, stepIdx) => (
                      <li key={stepIdx}>{step}</li>
                    ))}
                  </ol>
                  <Link
                    href={info.href}
                    prefetch={false}
                    className="inline-flex items-center gap-1 pt-1 text-xs font-bold text-primary hover:underline"
                  >
                    {ar ? `افتح ${info.ar}` : `Open ${info.en}`}
                    <ArrowUpRight className="size-3.5 rtl:-scale-x-100" />
                  </Link>
                </div>
              </details>
            );
          })}
        </div>
      </section>
    </article>
  );
}

export function PlanReader({
  plan,
  state,
}: {
  plan: PlanContent;
  state: PlanState;
}) {
  const { locale, t } = useTranslation();
  return (
    <div className="space-y-5 break-words">
      {state.renewAt && <RenewalDate date={state.renewAt} />}
      {state.tip?.[locale] && (
        <aside className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm">
          <strong>
            {t("plan.tip")}
            {state.placement?.estimated && " · " + t("plan.estimate")}
          </strong>
          <p className="mt-1">{state.tip[locale]}</p>
        </aside>
      )}
      {plan.version === 2 ? (
        <PlanV2Reader plan={plan} state={state} />
      ) : (
        <LegacyPlanReader plan={plan} state={state} />
      )}
    </div>
  );
}
