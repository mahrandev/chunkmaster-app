"use client";

import Link from "next/link";
import { CalendarDays, MoveRight } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuthModal } from "@/components/shared/auth-modal-context";
import { useTranslation } from "@/hooks/use-translation";
import { Button } from "@/components/ui/button";
import type { PlanState } from "@/lib/study-plan/schema";

export function RenewalDate({ date }: { date: string }) {
  const { t, locale } = useTranslation();
  return (
    <p className="text-xs text-muted-foreground">
      {t("plan.renewAt")}{" "}
      <time dateTime={date}>
        {new Date(date).toLocaleString(locale, {
          dateStyle: "medium",
          timeStyle: "short",
        })}
      </time>
    </p>
  );
}

export function PlanInvite({
  guest,
  attemptId,
}: {
  guest: boolean;
  attemptId?: string;
}) {
  const { t, locale } = useTranslation();
  const { openPlanLogin } = useAuthModal();
  const [state, setState] = useState<PlanState | null>(null);
  const query = attemptId ? "?attempt=" + encodeURIComponent(attemptId) : "";
  useEffect(() => {
    if (guest || !query) return;
    const controller = new AbortController();
    fetch("/api/study-plan" + query, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((plan) => {
        if (!controller.signal.aborted) setState(plan);
      })
      .catch(() => {
        if (!controller.signal.aborted) setState(null);
      });
    return () => controller.abort();
  }, [guest, query]);
  const active = !guest && state?.status === "active";
  return (
    <section className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-blue-500/20 bg-gradient-to-br from-blue-500/10 to-sky-500/5 p-4 text-start sm:flex-row sm:items-center">
      <div className="flex gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-600 text-white">
          <CalendarDays className="size-5" />
        </div>
        <div className="space-y-1">
          <h2 className="text-sm font-bold">{t("plan.tag")}</h2>
          <p className="text-sm text-muted-foreground">
            {active && state.tip?.[locale]
              ? state.tip[locale]
              : t("plan.pitch")}
          </p>
          {active && state.renewAt && <RenewalDate date={state.renewAt} />}
        </div>
      </div>
      {guest ? (
        <Button
          className="w-full bg-blue-600 text-white hover:bg-blue-700 sm:w-auto"
          onClick={() => openPlanLogin(t("plan.login"))}
        >
          {t("plan.make")}
          <MoveRight className="rtl:rotate-180" />
        </Button>
      ) : (
        <Button
          asChild
          className="w-full bg-blue-600 text-white hover:bg-blue-700 sm:w-auto"
        >
          <Link prefetch={false} href={"/my-plan" + query}>
            {t(
              active
                ? "plan.view"
                : state?.status === "new"
                  ? "plan.make"
                  : "plan.title",
            )}
            <MoveRight className="rtl:rotate-180" />
          </Link>
        </Button>
      )}
    </section>
  );
}
