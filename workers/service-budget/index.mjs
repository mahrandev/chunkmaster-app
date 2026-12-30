import { timingSafeEqual } from "node:crypto";

const reply = status => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

function authorized(request, secret) {
  if (!secret || secret.length < 32) return false;
  const encoder = new TextEncoder();
  const expected = encoder.encode("Bearer " + secret);
  const provided = encoder.encode(request.headers.get("authorization") ?? "");
  return expected.length === provided.length && timingSafeEqual(expected, provided);
}

function validLimit(limit) {
  return Number.isSafeInteger(limit) && limit >= 0;
}

const worker = {
  async fetch(request, env) {
    if (request.method !== "POST" || new URL(request.url).pathname !== "/reserve") return reply(404);
    if (!authorized(request, env.API_BUDGET_SECRET)) return reply(401);
    const payload = await request.json().catch(() => null);
    if (!["ai", "tts", "exam", "plan"].includes(payload?.service) ||
        typeof payload.subject !== "string" || !/^[a-f0-9]{64}$/.test(payload.subject) ||
        !validLimit(payload.limits?.user) || !validLimit(payload.limits?.total)) return reply(400);
    const id = env.BUDGETS.idFromName(payload.service);
    return env.BUDGETS.get(id).fetch("https://internal/reserve", {
      method: "POST", body: JSON.stringify({ subject: payload.subject, limits: payload.limits }),
    });
  },
};
export default worker;

// A single SQLite-backed object owns each service. The worker supplies the clock.
export class ServiceBudget {
  constructor(state) {
    this.storage = state.storage;
    this.sql = state.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS counts (subject TEXT PRIMARY KEY, used INTEGER NOT NULL)");
  }

  count(subject) {
    return this.sql.exec("SELECT used FROM counts WHERE subject = ?", subject).toArray()[0]?.used ?? 0;
  }

  reserve(subject, limits, now) {
    return this.storage.transactionSync(() => {
      const day = Math.floor(now / 86_400_000);
      if (this.count("day") !== day) {
        this.sql.exec("DELETE FROM counts");
        this.sql.exec("INSERT INTO counts VALUES ('day', ?)", day);
      }
      if (this.count("total") >= limits.total || this.count(subject) >= limits.user) return false;
      this.sql.exec("INSERT INTO counts VALUES ('total', 1), (?, 1) ON CONFLICT(subject) DO UPDATE SET used = used + 1", subject);
      return true;
    });
  }

  async fetch(request) {
    const { subject, limits } = await request.json();
    return reply(this.reserve(subject, limits, Date.now()) ? 204 : 429);
  }
}
