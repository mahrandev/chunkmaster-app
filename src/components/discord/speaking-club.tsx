"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Eye,
  Headphones,
  History,
  Lock,
  Trophy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { MANUAL_COMPLETED_TOPICS } from "@/lib/discord/completed-lessons";
import {
  computeUnlockState,
  getLessonStatus,
  lessons,
  lessonById,
} from "@/lib/discord/lessons";
import type { Archive, ClubLinkStatus } from "@/lib/discord/club";
import { PhraseList, Workshop } from "./speaking-workshop";

type Club = {
  discordEnabled?: boolean;
  isStaff?: boolean;
  member: { level: string | null; days: number } | null;
  linkStatus?: ClubLinkStatus | null;
  schedule?: string;
  room?: string;
  archive?: Archive | null;
  completedTopics?: Record<string, string>;
};

function getLinkStatusCopy(status: ClubLinkStatus, ar: boolean): { label: string; note: string } {
  switch (status) {
    case "review":
      return {
        label: ar ? "مراجعة ربط Discord" : "Review Discord link",
        note: ar
          ? "حسابك مربوط بالفعل، لكن مزامنة الرتب متوقفة للمراجعة في الإعدادات."
          : "Your Discord account is already linked, but role sync needs review in Settings.",
      };
    case "join":
      return {
        label: ar ? "أكمل مزامنة Discord" : "Complete Discord sync",
        note: ar
          ? "حسابك مربوط بالفعل. انضم للسيرفر ثم اضغط مزامنة في الإعدادات."
          : "Your Discord account is already linked. Join the server, then sync in Settings.",
      };
    case "removing":
      return {
        label: ar ? "حالة فك ربط Discord" : "Check Discord unlink",
        note: ar
          ? "جاري فك ربط حساب Discord من الإعدادات."
          : "Your Discord unlink is still pending in Settings.",
      };
    case "pending":
      return {
        label: ar ? "أكمل مزامنة Discord" : "Complete Discord sync",
        note: ar
          ? "حسابك مربوط بالفعل، لكن مزامنة الرتب لم تكتمل بعد."
          : "Your Discord account is already linked, but role sync is still pending.",
      };
  }
}

function formatShortDate(isoDate: string, ar: boolean): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString(ar ? "ar-EG" : "en-US", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

function SessionsCard({
  ar,
  club,
  recap,
  busy,
  cursor,
  onResetCursor,
  onLoadOlder,
}: {
  ar: boolean;
  club: Club;
  recap: string | null;
  busy: boolean;
  cursor: string;
  onResetCursor: () => void;
  onLoadOlder: (next: string) => void;
}) {
  const { member, archive, linkStatus } = club;
  const days = member?.days ?? 0;
  const linkCopy = !member && linkStatus ? getLinkStatusCopy(linkStatus, ar) : null;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap justify-between gap-4 rounded-2xl border bg-card p-5">
        <div className="min-w-0 flex-1 basis-56">
          <h2 className="flex items-center gap-2 font-bold">
            <CalendarDays size={18} className="text-primary" />
            {ar ? "المحاضرة القادمة" : "Upcoming session"}
          </h2>
          <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">
            {club.schedule ||
              (ar ? "الموعد سيُعلن قريبًا في سيرفر Discord." : "No date announced yet on Discord.")}
          </p>
        </div>
        {linkCopy && (
          <div className="min-w-0 flex-1 basis-56 self-center">
            <p className="text-sm text-amber-800 dark:text-amber-200">{linkCopy.note}</p>
          </div>
        )}
        {member && (
          <div className="min-w-0 flex-1 basis-56">
            <h2 className="flex items-center gap-2 font-bold">
              <Trophy size={18} className="text-amber-500" />
              {ar ? "تقدّمك في المحادثة" : "Speaking progress"}
            </h2>
            <p className="mt-2 text-sm">
              {member.level} · {days}{" "}
              {ar
                ? days === 1
                  ? "يوم معتمد"
                  : "أيام معتمدة"
                : days === 1
                  ? "approved day"
                  : "approved days"}{" "}
              · {days * 5} XP
            </p>
            <p className="text-sm text-primary">
              {days >= 30
                ? "Speaking Champion"
                : days >= 5
                  ? "Conversation Starter"
                  : days
                    ? "First Words"
                    : ar
                      ? "احضر أول محاضرة على Discord"
                      : "Join your first live session"}
            </p>
          </div>
        )}
        <Button asChild className="self-center">
          {member ? (
            <a href={club.room} target="_blank" rel="noopener noreferrer">
              <Headphones />
              {ar ? "افتح روم المحادثة" : "Open Discord"}
            </a>
          ) : (
            <Link href="/settings#discord" prefetch={false}>
              {linkCopy ? linkCopy.label : ar ? "اربط حساب Discord" : "Link Discord"}
            </Link>
          )}
        </Button>
      </div>

      {archive && (
        <div className="rounded-2xl border bg-card p-5">
          <h2 className="mb-3 flex items-center gap-2 font-bold">
            <History size={18} />
            {ar ? "ملخصات المحاضرات" : "Session recaps"}
          </h2>
          {!archive.items.length && (
            <p className="text-sm text-muted-foreground">
              {ar ? "لا توجد ملخصات منشورة بعد." : "No recaps published yet."}
            </p>
          )}
          {archive.items.map(item => {
            const topic = lessonById(item.topic ?? undefined);
            return (
              <details key={item.id} className="border-t py-3" open={recap === item.id || undefined}>
                <summary className="cursor-pointer font-semibold">
                  <bdi>{item.title}</bdi>{" "}
                  <time className="ms-2 text-xs text-muted-foreground">{item.date}</time>
                </summary>
                <div className="mt-4 space-y-3 px-1 text-sm">
                  <p>
                    <strong>{ar ? "القاعدة" : "Grammar"}</strong> · <bdi>{item.grammar}</bdi>
                  </p>
                  <p>
                    <strong>{ar ? "النطق" : "Pronunciation"}</strong> · <bdi>{item.sound}</bdi>
                  </p>
                  {item.correction && (
                    <p dir="auto" className="rounded-lg bg-muted p-3">
                      {item.correction}
                    </p>
                  )}
                  <PhraseList
                    ar={ar}
                    signedIn
                    cards={
                      item.cards.length
                        ? item.cards
                        : topic?.phrases.map(([chunk, meaning, meaningAr, example, wordType]) => ({
                            chunk,
                            meaning,
                            meaningAr,
                            example,
                            wordType,
                          })) ?? []
                    }
                  />
                  <div className="flex flex-wrap gap-4 font-semibold text-primary">
                    {topic && (
                      <Link href={"/speaking?topic=" + topic.id + "#workshop"} prefetch={false}>
                        {ar ? "راجع المحاضرة" : "Review lesson"}
                      </Link>
                    )}
                    {item.material && (
                      <a href={item.material} target="_blank" rel="noopener noreferrer">
                        {ar ? "رسالة المرجع على Discord" : "Reference on Discord"}
                      </a>
                    )}
                  </div>
                </div>
              </details>
            );
          })}
          {recap && (
            <Link className="mt-2 inline-block text-sm font-semibold text-primary" prefetch={false} href="/speaking">
              {ar ? "كل المحاضرات" : "All sessions"}
            </Link>
          )}
          {cursor && (
            <Button variant="ghost" size="sm" onClick={onResetCursor}>
              {ar ? "الأحدث" : "Newest"}
            </Button>
          )}
          {archive.next && (
            <Button
              disabled={busy}
              variant="outline"
              size="sm"
              onClick={() => onLoadOlder(archive.next!)}
            >
              {ar ? "محاضرات أقدم" : "Older sessions"}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}

function TopicLibrary({
  ar,
  initial,
  signedIn,
  review,
  completedDates,
  isStaff,
}: {
  ar: boolean;
  initial: string | null;
  signedIn: boolean;
  review: boolean;
  completedDates: Record<string, string>;
  isStaff: boolean;
}) {
  const { completedCount, defaultLesson } = useMemo(
    () => computeUnlockState(completedDates),
    [completedDates]
  );

  const requested = lessonById(initial ?? "");
  const requestedUnlocked = requested
    ? isStaff || getLessonStatus(requested, completedDates).unlocked
    : false;
  const resolvedInitial = requested && requestedUnlocked ? requested : defaultLesson;
  const wasLockedRedirect = Boolean(requested && !requestedUnlocked);

  const [selectedId, setSelectedId] = useState(resolvedInitial.id);
  const [band, setBand] = useState(resolvedInitial.band);
  const userPickedRef = useRef(false);

  // Sync selection if completedDates or isStaff updates after fetching /api/discord/club.
  useEffect(() => {
    const current = lessonById(selectedId);
    const currentUnlocked = current
      ? isStaff || getLessonStatus(current, completedDates).unlocked
      : false;
    if (requested && requestedUnlocked && !userPickedRef.current) {
      setSelectedId(requested.id);
      setBand(requested.band);
      return;
    }
    if (!currentUnlocked || (!requested && !userPickedRef.current)) {
      setSelectedId(defaultLesson.id);
      setBand(defaultLesson.band);
    }
  }, [completedDates, defaultLesson, isStaff, requested, requestedUnlocked, selectedId]);

  const selected = lessonById(selectedId) ?? defaultLesson;
  const selectedStatus = getLessonStatus(selected, completedDates);

  return (
    <div className="space-y-4">
      {wasLockedRedirect && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-sm text-amber-800 dark:text-amber-200"
        >
          <Lock className="size-4 shrink-0" aria-hidden="true" />
          {ar
            ? "الموضوع الذي طلبته لم يُفتح بعد. تُفتح المحاضرات بالتسلسل واحدة تلو الأخرى بعد انتهاء كل محاضرة على Discord."
            : "That topic isn’t unlocked yet. Lessons unlock sequentially, one after each live Discord session finishes."}
        </p>
      )}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Workshop
          key={selected.id}
          topic={selected}
          ar={ar}
          signedIn={signedIn}
          review={review && selected.id === requested?.id}
          statusInfo={selectedStatus}
        />
        <aside className="min-w-0 rounded-3xl border bg-card p-4">
          <div className="flex items-center justify-between gap-2 px-1">
            <h2 className="text-lg font-bold">{ar ? "منهج المحاضرات" : "Lesson roadmap"}</h2>
            <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-primary">
              {completedCount} / {lessons.length}
            </span>
          </div>
          <p className="mt-1 px-1 text-xs text-muted-foreground">
            {isStaff
              ? ar
                ? "وضع الاستاف: كل المحاضرات الـ 30 مفتوحة للمعاينة والتحضير."
                : "Staff access: all 30 lessons unlocked for prep & review."
              : ar
                ? "يُفتح كل موضوع بعد انتهاء المحاضرة السابقة."
                : "Unlocks one session at a time."}
          </p>
          <div className="my-4 flex rounded-xl bg-muted p-1">
            {["A1–A2", "A2–B1", "B1–B2"].map(level => (
              <button
                type="button"
                key={level}
                onClick={() => setBand(level)}
                aria-pressed={band === level}
                className={
                  "flex-1 rounded-lg py-2 text-sm font-semibold " +
                  (band === level ? "bg-background text-primary shadow-sm" : "text-muted-foreground")
                }
              >
                <bdi>{level}</bdi>
              </button>
            ))}
          </div>
          <ol className="space-y-1">
            {lessons
              .filter(topic => topic.band === band)
              .map(topic => {
                const info = getLessonStatus(topic, completedDates);
                const canOpen = info.unlocked || isStaff;
                const isSelected = topic.id === selected.id;
                if (!canOpen) {
                  return (
                    <li key={topic.id}>
                      <button
                        type="button"
                        disabled
                        title={
                          ar
                            ? "يُفتح بعد انتهاء المحاضرة السابقة على Discord"
                            : "Unlocks after the previous Discord session finishes"
                        }
                        className="flex w-full cursor-not-allowed items-center gap-3 rounded-xl px-3 py-3 text-start text-sm font-medium text-muted-foreground/60"
                      >
                        <span className="font-bold tabular-nums">
                          {String(topic.number).padStart(2, "0")}
                        </span>
                        <span className="min-w-0 flex-1 truncate">
                          {ar ? topic.ar : topic.title}
                        </span>
                        <Lock size={15} className="shrink-0 opacity-70" aria-hidden="true" />
                      </button>
                    </li>
                  );
                }
                return (
                  <li key={topic.id}>
                    <a
                      href={"/speaking?topic=" + topic.id + "#workshop"}
                      aria-current={isSelected ? "true" : undefined}
                      onClick={event => {
                        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                        event.preventDefault();
                        userPickedRef.current = true;
                        setSelectedId(topic.id);
                        window.history.replaceState(null, "", event.currentTarget.href);
                        document.getElementById("workshop")?.scrollIntoView({ block: "start" });
                      }}
                      className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium hover:bg-muted aria-current:bg-primary/10 aria-current:text-primary"
                    >
                      <span className="font-bold tabular-nums opacity-70">
                        {String(topic.number).padStart(2, "0")}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block leading-snug">{ar ? topic.ar : topic.title}</span>
                        {info.status === "done" && (
                          <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="size-3" aria-hidden="true" />
                            {info.date ? formatShortDate(info.date, ar) : ar ? "مكتملة" : "Done"}
                          </span>
                        )}
                        {info.status === "next" && (
                          <span className="mt-0.5 inline-block text-[11px] font-semibold text-primary">
                            {ar ? "المحاضرة القادمة" : "Up next"}
                          </span>
                        )}
                        {info.status === "locked" && isStaff && (
                          <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
                            <Eye className="size-3" aria-hidden="true" />
                            {ar ? "معاينة · مغلقة للطلبة" : "Preview · locked"}
                          </span>
                        )}
                      </span>
                      <ChevronRight size={16} className="shrink-0 rtl:rotate-180" aria-hidden="true" />
                    </a>
                  </li>
                );
              })}
          </ol>
        </aside>
      </div>
    </div>
  );
}

export function SpeakingClub() {
  const { locale } = useTranslation();
  const ar = locale === "ar";
  const params = useSearchParams();
  const { data: session, status } = useSession();
  const recap = params.get("recap");
  const topic = params.get("topic");
  const owner = session?.user?.id;

  const [club, setClub] = useState<Club | null>(null);
  const [cursor, setCursor] = useState("");
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(true);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const qs = new URLSearchParams();
    if (recap) qs.set("recap", recap);
    if (cursor) qs.set("cursor", cursor);
    void fetch("/api/discord/club?" + qs, { signal: controller.signal, cache: "no-store" })
      .then(async res => {
        if (!res.ok) throw new Error();
        const result: Club | null = await res.json();
        if (!controller.signal.aborted) {
          setClub(result);
          setFailed(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, [cursor, recap, retry, owner]);

  const completedDates = useMemo(
    () => ({ ...MANUAL_COMPLETED_TOPICS, ...(club?.completedTopics ?? {}) }),
    [club?.completedTopics]
  );

  return (
    <div className="mx-auto w-full max-w-6xl min-w-0 space-y-6 break-words sm:px-2 sm:py-3">
      <header>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          {ar ? "نادي المحادثة" : "Speaking Club"}
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
          {ar
            ? "مذكرة التحضير والمراجعة لمحاضرات المحادثة على Discord."
            : "Prep and reference sheet for live Discord speaking sessions."}
        </p>
      </header>

      {failed && (
        <Button
          variant="outline"
          onClick={() => {
            setBusy(true);
            setRetry(retry + 1);
          }}
        >
          {ar ? "أعد تحميل حالة المحاضرات" : "Retry loading sessions"}
        </Button>
      )}

      {club && club.discordEnabled !== false && (
        <SessionsCard
          ar={ar}
          club={club}
          recap={recap}
          busy={busy}
          cursor={cursor}
          onResetCursor={() => {
            setBusy(true);
            setCursor("");
          }}
          onLoadOlder={next => {
            setBusy(true);
            setCursor(next);
          }}
        />
      )}

      {(!club || club.discordEnabled === false) && !busy && !failed && (
        <div className="flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4 text-sm text-muted-foreground">
          <Headphones className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
          <p className="leading-6">
            {ar
              ? "يُدار حضور المحاضرات وفتح المواضيع تلقائيًا عبر بوت Discord الرسمي. بمجرد تفعيل الربط وبدء المحاضرات، ستظهر هنا المواعيد وتقدّمك وتُفتح المحاضرات بالتسلسل بعد كل سيشن."
              : "Live attendance and sequential topic unlocking run through the official Discord bot. Once linking is enabled and sessions begin, your schedule, speaking days, and unlocked lessons will sync here automatically."}
          </p>
        </div>
      )}

      {recap && (!club || club.discordEnabled === false) && !busy && status === "authenticated" && (
        <p className="text-sm text-muted-foreground">
          {ar ? "ملخصات المحاضرات غير متاحة حاليًا." : "Session recaps are currently unavailable."}
        </p>
      )}
      {recap && status === "unauthenticated" && (
        <Link href="/settings#discord" prefetch={false} className="text-sm font-semibold text-primary hover:underline">
          {ar ? "سجّل الدخول واربط حسابك لعرض الملخص" : "Sign in and link your account to read the recap"}
        </Link>
      )}

      <TopicLibrary
        key={(topic ?? "") + ":" + (owner ?? "")}
        initial={topic}
        signedIn={Boolean(owner)}
        ar={ar}
        review={params.has("review")}
        completedDates={completedDates}
        isStaff={Boolean(club?.isStaff)}
      />
    </div>
  );
}
