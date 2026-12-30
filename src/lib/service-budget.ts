import { createHmac } from "node:crypto";

const dayMs = 86_400_000;
const defaults = {
  ai: { user: 300, total: 30_000 },
  tts: { user: 1_000, total: 75_000 },
  exam: { user: 40, total: 10_000 },
  plan: { user: 10, total: 2_000 },
};
type Service = keyof typeof defaults;
export type BudgetDecision = "allowed" | "limited" | "unavailable";
export class BudgetDenied extends Error {
  constructor(readonly reason: Exclude<BudgetDecision, "allowed">) {
    super("Generation budget " + reason);
  }
}
type Limits = { user: number; total: number };

function readLimit(name: string, fallback: number) {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : fallback;
}

function limitsFor(service: Service): Limits {
  const prefix = "API_DAILY_" + service.toUpperCase();
  return {
    user: readLimit(prefix + "_USER", defaults[service].user),
    total: readLimit(prefix + "_TOTAL", defaults[service].total),
  };
}

// One synchronous admission per generation, before any provider attempts.
// UTC midnight rotates the entire bucket. Never evict an active user's count.
export class DailyBudget {
  private day = -1;
  private total = 0;
  private readonly counts = new Map<string, number>();

  take(userId: string, limits: Limits, now = Date.now()): BudgetDecision {
    const day = Math.floor(now / dayMs);
    if (day !== this.day) {
      this.day = day;
      this.total = 0;
      this.counts.clear();
    }
    const count = this.counts.get(userId) ?? 0;
    if (this.total >= limits.total || count >= limits.user) return "limited";
    if (!count && this.counts.size >= 100_000) return "unavailable";
    this.counts.set(userId, count + 1);
    this.total++;
    return "allowed";
  }
}

// Share counters across route bundles loaded by the same Node process.
const runtime = globalThis as typeof globalThis & {
  chunkmasterBudgets?: Map<Service, DailyBudget>;
};
const budgets = runtime.chunkmasterBudgets ??= new Map<Service, DailyBudget>();

async function takeShared(service: Service, userId: string, limits: Limits): Promise<BudgetDecision> {
  const key = process.env.API_BUDGET_SECRET?.trim();
  const endpoint = process.env.API_BUDGET_URL?.trim();
  if (!endpoint || !key || key.length < 32) return "unavailable";
  const url = URL.parse(endpoint);
  if (!url || url.protocol !== "https:" || url.username || url.password || url.search || url.hash) {
    return "unavailable";
  }
  const subject = createHmac("sha256", key).update(service + ":" + userId).digest("hex");
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({ service, subject, limits }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(1200),
    });
    if (response.status === 204) return "allowed";
    return response.status === 429 ? "limited" : "unavailable";
  } catch {
    // A timeout can follow a committed reservation. Never retry or double-spend.
    return "unavailable";
  }
}

export async function takeBudget(service: Service, userId: string): Promise<BudgetDecision> {
  const limits = limitsFor(service);
  if (!userId) return "unavailable";
  if (!limits.total || !limits.user) return "limited";
  const mode = process.env.API_BUDGET_MODE?.trim() || "local";
  if (mode === "shared") return takeShared(service, userId, limits);
  if (mode !== "local") return "unavailable";
  const bucket = budgets.get(service) ?? new DailyBudget();
  budgets.set(service, bucket);
  return bucket.take(userId, limits);
}

export function budgetResponse(reason: Exclude<BudgetDecision, "allowed">, ar = false) {
  const limited = reason === "limited";
  const seconds = limited ? Math.ceil((dayMs - Date.now() % dayMs) / 1000) : 60;
  const error = limited
    ? (ar ? "بلغت الخدمة حد الاستخدام اليومي. حاول بعد منتصف الليل بتوقيت غرينتش." : "Daily limit reached. Try again after midnight UTC.")
    : (ar ? "الخدمة غير متاحة مؤقتًا. حاول بعد قليل." : "Service temporarily unavailable. Please try again shortly.");
  return Response.json({ error }, {
    status: limited ? 429 : 503,
    headers: { "Cache-Control": "private, no-store", "Retry-After": String(seconds) },
  });
}
