"use client";

import { useCallback, useEffect, useState } from "react";
import { Headphones, ExternalLink } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { Button } from "@/components/ui/button";

type State =
  | { kind: "empty" }
  | { kind: "preview"; username: string; confirmation: string; level: string }
  | { kind: "linked"; status: string; level: string | null; removing: boolean;
      retryAt: string | null; promoted: boolean; due: boolean };

type Action = "status" | "link/start" | "confirm" | "cancel" | "sync" | "unlink";

async function request(action: Action, confirmation?: string) {
  const res = await fetch("/api/discord/" + action, {
    method: action === "status" ? "GET" : "POST", cache: "no-store",
    headers: confirmation ? { "x-discord-confirmation": confirmation } : {},
  });
  if (!res.ok) throw res.status;
  return res.json();
}

function description(link: Extract<State, { kind: "linked" }>, ar: boolean) {
  if (link.removing) return ar
    ? "فك الربط لسه ما اكتملش. ممكن تقدر تدخل الصوت مؤقتًا. اطلب من الإدارة سحب رتبة Linked وجرّب تاني."
    : "Removal is pending. Voice access may still work. Ask staff to remove Linked and retry.";
  if (link.status === "join") return ar
    ? "انضم للسيرفر الأول وبعدين جرّب المزامنة." : "Join the server first, then retry sync.";
  if (link.status === "review") return ar
    ? "الرتب محتاجة مراجعة من الإدارة. تواصل مع الدعم في السيرفر." : "Ask server staff to review your roles.";
  if (link.status !== "synced" || link.promoted) return ar
    ? "المزامنة لسه ما اكتملتش. لو المشكلة استمرت تواصل مع الدعم." : "Sync is pending. Contact support if this continues.";
  return ar ? "تم ربط الحساب. آخر رتبة مؤكدة" : "Account linked. Last confirmed role";
}

export function DiscordPanel({ invite, guest, drain }: { invite: string | null; guest: boolean; drain: boolean }) {
  const identityOnly = invite === null;
  const { isRTL: ar } = useTranslation();
  const [state, setState] = useState<State | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [removal, setRemoval] = useState(false);

  const run = useCallback(async (action: Action, confirmation?: string) => {
    setBusy(true);
    setNotice("");
    try {
      const data = await request(action, confirmation);
      if (action === "link/start") {
        window.location.assign(data.url);
        return;
      }
      setState(data);
      if (action === "status" && data.kind === "linked" && data.due) {
        setState(await request("sync"));
      }
      const result = new URLSearchParams(window.location.search).get("discord");
      if (action === "status" && data.kind === "empty" && result) {
        setNotice(result === "cancelled" ? "cancelled" : "failed");
      }
      if (action === "unlink" && data.kind === "empty") setNotice("removed");
    } catch (code) {
      setNotice(code === 409 ? "conflict" : "failed");
      setState(null);
    } finally {
      setRemoval(false);
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (guest) return;
    const timer = window.setTimeout(() => void run("status"), 0);
    return () => window.clearTimeout(timer);
  }, [guest, run]);

  const link = state?.kind === "linked" ? state : null;
  const retry = link?.retryAt ? new Date(link.retryAt) : null;
  const messages: Record<string, string> = {
    conflict: ar ? "التأكيد انتهى أو الحساب مربوط بالفعل. راجع الحساب وجرّب تاني." : "The preview expired or an account is already linked. Check and retry.",
    failed: ar ? "تعذّر التحقق. جرّب تاني بعد شوية." : "Couldn’t verify your account. Try again shortly.",
    cancelled: ar ? "ألغيت الربط." : "Link cancelled.",
    removed: ar ? "تم فك الربط. لو في مكالمة اخرج منها." : "Unlinked. Leave any active call.",
  };

  return (
    <section id="discord" aria-labelledby="discord-heading" className="scroll-mt-24 space-y-3 rounded-2xl border bg-card p-5 text-sm">
      <h2 id="discord-heading" className="flex items-center gap-2 text-base font-bold">
        <Headphones className="size-5 text-primary" />
        {ar ? "المحادثة على Discord" : "Speaking on Discord"}
      </h2>
      {identityOnly ? <p className="text-muted-foreground">
        {ar ? "تجربة محلية لعرض اسم حسابك على Discord والمستوى المتوقع. المعاينة صالحة لخمس دقائق، ومش هيتم ربط دائم أو تغيير أي رتبة."
          : "Local test of your Discord identity and expected level. The preview lasts five minutes. No permanent link or role changes."}
      </p> : <p className="text-muted-foreground">
        {ar ? "انضم للسيرفر واربط حسابك لدخول أي روم صوتية. الامتحان اختياري. بتبدأ من A1 لو لسه ما فتحتش مستوى أعلى، وبتحتفظ بأعلى رتبة وصلت لها."
          : "Join the server and link your account for all voice rooms. The test is optional. Start at A1 unless you’ve unlocked a higher level. Keep your highest practice role."}
      </p>}
      {!identityOnly && !guest && !link && !drain && <p className="text-muted-foreground">
        {ar ? "بنحفظ معرّف Discord لإدارة الرتب، ورتبتك بتكون ظاهرة للأعضاء. تقدر تفك الربط هنا."
          : "We store your Discord ID to manage roles. Members can see your role. You can unlink here."}
      </p>}
      <div role="status" className="space-y-1">
        {guest && <p>{ar ? "سجّل دخولك من حسابك بالأسفل عشان تربط." : "Sign in below to link your account."}</p>}
        {drain && <p>{ar ? "الربط والترقيات متوقفة مؤقتًا." : "New links and promotions are paused."}</p>}
        {notice && <p>{messages[notice]}</p>}
        {busy && <p>{ar ? "جارٍ التحقق…" : "Checking…"}</p>}
        {state?.kind === "preview" && <p className="break-words font-semibold">
          {identityOnly ? (ar ? "تم التحقق من الحساب" : "Verified account") : (ar ? "تأكيد ربط الحساب" : "Confirm account")} <bdi>@{state.username}</bdi> · {state.level}
        </p>}
        {link && <p>{description(link, ar)} <strong>{link.level}</strong></p>}
        {retry && <p className="text-xs text-muted-foreground">
          {ar ? "المحاولة التالية بعد " : "Retry after "}{retry.toLocaleString(ar ? "ar-EG" : "en")}
        </p>}
        {removal && <p>{ar ? "هتفقد دخول الرومات الصوتية. نفك الربط؟" : "You’ll lose access to voice rooms. Unlink?"}</p>}
      </div>
      <fieldset disabled={busy} className="flex min-w-0 flex-wrap items-center gap-2">
        {invite && <Button asChild variant="outline" size="sm">
          <a href={invite} target="_blank" rel="noopener noreferrer">
            {ar ? "افتح السيرفر" : "Join server"} <ExternalLink className="size-3.5" />
          </a>
        </Button>}
        {!guest && !state && !busy && <Button size="sm" onClick={() => run("status")}>{ar ? "إعادة المحاولة" : "Retry"}</Button>}
        {state?.kind === "empty" && !drain && <Button size="sm" onClick={() => run("link/start")}>
          {identityOnly ? (ar ? "جرّب التحقق من الحساب" : "Test Discord identity") : (ar ? "اربط حساب Discord" : "Link Discord")}
        </Button>}
        {state?.kind === "preview" && <>
          {!identityOnly && <Button size="sm" onClick={() => run("confirm", state.confirmation)}>{ar ? "تأكيد الربط" : "Confirm link"}</Button>}
          <Button variant="ghost" size="sm" onClick={() => run("cancel", state.confirmation)}>
            {identityOnly ? (ar ? "مسح المعاينة" : "Clear preview") : (ar ? "إلغاء" : "Cancel")}
          </Button>
        </>}
        {link && !removal && (!drain || link.removing) && <Button size="sm" onClick={() => run("sync")}>{ar ? "مزامنة" : "Sync roles"}</Button>}
        {link && !link.removing && <Button variant="outline" size="sm"
          onClick={() => removal ? run("unlink") : setRemoval(true)}>
          {removal ? (ar ? "تأكيد فك الربط" : "Confirm unlink") : (ar ? "فك الربط" : "Unlink")}
        </Button>}
        {removal && <Button variant="ghost" size="sm" onClick={() => setRemoval(false)}>{ar ? "إلغاء" : "Cancel"}</Button>}
      </fieldset>
    </section>
  );
}
