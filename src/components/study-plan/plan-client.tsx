"use client";

import { useSession } from "next-auth/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, CalendarDays } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { Button } from "@/components/ui/button";
import { awaitPlacementSync } from "@/lib/study-plan/claim";
import type { PlanState } from "@/lib/study-plan/schema";
import type { Answers } from "@/lib/study-plan/survey";
import { PlanInvite } from "./plan-invite";
import { PlanReader } from "./plan-reader";
import { Survey } from "./survey";

function MemberPlan({ userId }: { userId: string }) {
  const { t, locale } = useTranslation();
  const [state, setState] = useState<PlanState | null>(null);
  const [error, setError] = useState("");
  const [claimFailed, setClaimFailed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState(false);
  const sending = useRef(false);
  const requestId = useRef<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    const attempt = new URLSearchParams(window.location.search).get("attempt");
    const url =
      "/api/study-plan" +
      (attempt ? "?attempt=" + encodeURIComponent(attempt) : "");
    try {
      const response = await fetch(url, { cache: "no-store", signal });
      if (!response.ok) throw new Error("Could not read plan");
      const next: PlanState = await response.json();
      if (signal?.aborted) return;
      setState(next);
      setError("");
      setEditing(next.status === "new");
    } catch {
      if (!signal?.aborted) setError("loadFailed");
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    awaitPlacementSync(userId, controller.signal).then((outcome) => {
      if (controller.signal.aborted) return;
      setClaimFailed(outcome === "failed");
      void load(controller.signal);
    });
    return () => controller.abort();
  }, [load, userId]);

  async function submit(answers: Answers) {
    if (sending.current || !state) return;
    sending.current = true;
    setPending(true);
    setError("");
    try {
      requestId.current ??= crypto.randomUUID();
      const response = await fetch("/api/study-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          version: 2,
          language: locale,
          answers,
          requestId: requestId.current,
          placementId: state.placement?.id ?? null,
        }),
      });
      if (response.status === 409) {
        await load();
        return;
      }
      if (!response.ok) {
        setError(response.status === 429 ? "limited" : "failed");
        return;
      }
      setState(await response.json());
      setEditing(false);
      requestId.current = null;
      window.scrollTo(0, 0);
    } catch {
      setError("failed");
    } finally {
      setPending(false);
      sending.current = false;
    }
  }

  if (!state && !error) return <p role="status">{t("plan.waiting")}</p>;
  return (
    <div className="space-y-5">
      {claimFailed && (
        <p className="rounded-xl bg-muted p-3 text-sm">
          {t("plan.claimFailed")}
        </p>
      )}
      {state?.status === "generating" && (
        <div className="space-y-3">
          <p role="status">{t("plan.busy")}</p>
          <Button variant="secondary" onClick={() => load()}>
            {t("plan.reload")}
          </Button>
        </div>
      )}
      {state && !state.enabled && <p>{t("plan.disabled")}</p>}
      {state?.plan && !editing && (
        <PlanReader state={state} plan={state.plan} />
      )}
      {state?.enabled && state.status === "renewable" && !editing && (
        <Button
          onClick={() => {
            setEditing(true);
            window.scrollTo(0, 0);
          }}
        >
          {t("plan.renew")}
        </Button>
      )}
      {state?.enabled && editing && (
        <Survey
          placement={state.placement}
          pending={pending}
          submit={submit}
          cancel={
            state.plan
              ? () => {
                  setEditing(false);
                  setError("");
                }
              : undefined
          }
        />
      )}
      {pending && (
        <p className="flex items-center gap-2" role="status">
          <Loader2 className="size-4 animate-spin" />
          {t("plan.busy")}
        </p>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-xl bg-destructive/10 p-4 text-sm text-destructive"
        >
          {t("plan." + error)}
          {error === "loadFailed" && (
            <Button variant="link" onClick={() => load()}>
              {t("plan.retry")}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

export function PlanClient() {
  const { data: session, status } = useSession();
  const { t } = useTranslation();
  const userId = session?.user?.id;
  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 py-4 sm:px-4 sm:py-10">
      <header className="flex items-center gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-blue-600 text-white shadow-sm sm:size-14">
          <CalendarDays className="size-7" />
        </span>
        <div>
          {userId && (
            <p className="text-sm font-medium text-blue-700 dark:text-blue-300">
              {t("plan.tag")}
            </p>
          )}
          <h1 className="text-3xl font-bold tracking-tight">
            {t("plan.title")}
          </h1>
        </div>
      </header>
      {status === "loading" ? (
        <p role="status">{t("plan.waiting")}</p>
      ) : userId ? (
        <MemberPlan key={userId} userId={userId} />
      ) : (
        <PlanInvite guest />
      )}
    </div>
  );
}
