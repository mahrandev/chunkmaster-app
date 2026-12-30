import { setTimeout as delay } from "node:timers/promises";
import { encode } from "next-auth/jwt";

async function seedStudents(db, userIds) {
  await db.query(`INSERT INTO "User" (id, name, email, xp, "cefrLevel", "updatedAt")
    SELECT id, 'Load User', id || '@load.invalid', 0, 'A1', now()
    FROM unnest($1::text[]) AS id`, [userIds]);
  await db.query(`INSERT INTO "Card" (id, "userId", chunk, meaning, "wordType", category, "updatedAt", due)
    SELECT id || '-' || k, id, 'word ' || k, 'meaning ' || k, 'n.', 'Daily Conversation',
      now(), timestamp '2020-01-01'
    FROM unnest($1::text[]) AS id CROSS JOIN generate_series(1,20) k`, [userIds]);
}

async function checkProgress(db, ids) {
  const { rows } = await db.query(`
    SELECT count(*)::int AS complete FROM "User" u
    WHERE u.id = ANY($1::text[]) AND xp = 25
      AND (SELECT sum("cardsStudied") FROM "StudyStat" WHERE "userId" = u.id) = 20
      AND (SELECT count(DISTINCT "cardId") FROM "ReviewLog" WHERE "userId" = u.id) = 20
      AND (SELECT count(*) FROM "Card" WHERE "userId" = u.id AND reps = 1) = 20
      AND (SELECT count(*) FROM "XpEvent" WHERE "userId" = u.id AND reason = 'clean_bonus') = 1
      AND (SELECT count(*) FROM "XpEvent" WHERE "userId" = u.id AND reason = 'card_review') = 20
  `, [ids]);
  return rows[0].complete;
}

export async function runStudyStages({ db, origin, salt, secret, percentile, paced }) {
  const stages = [];
  for (const users of paced ? [1, 50, 100] : [1, 10, 25, 50, 100]) {
    const ids = Array.from({ length: users }, (_, i) => `study-${users}-${i}`);
    await seedStudents(db, ids);
    const statuses = {};
    const reviews = [];
    const started = performance.now();

    async function study(id, i) {
      const token = await encode({ secret, salt, maxAge: 600, token: {
        id, sub: id, name: "Load User", email: id + "@load.invalid",
      } });
      const headers = { cookie: salt + "=" + token, origin, "content-type": "application/json" };
      async function request(path, body) {
        const start = performance.now();
        const res = await fetch(origin + "/api/cards/" + path, {
          headers, redirect: "error", signal: AbortSignal.timeout(15000),
          ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
        });
        statuses[res.status] = (statuses[res.status] ?? 0) + 1;
        const data = await res.json();
        if (body) reviews.push(performance.now() - start);
        return res.ok ? data : null;
      }
      const deck = await request("due?limit=20");
      if (deck?.cards?.length !== 20 || deck.cards.some(c => c.userId !== id)) return false;
      for (const [index, card] of deck.cards.entries()) {
        if (paced && users > 1) await delay(2000 + (i * 983 + index * 443) % 2000);
        const result = await request("review", { cardId: card.id, rating: 4, durationMinutes: 0.1 });
        if (!result?.reviewLogId || result.card?.id !== card.id || result.card.userId !== id) return false;
      }
      return true;
    }

    const results = await Promise.allSettled(ids.map(study));
    const complete = await checkProgress(db, ids);
    const errors = results.filter(r => r.status === "rejected").length;
    const passed = complete === users && results.every(r => r.status === "fulfilled" && r.value);
    const stage = { users, paced, statuses, complete, errors, passed,
      reviewP50Ms: percentile(reviews, 50), reviewP95Ms: percentile(reviews, 95),
      elapsedMs: Math.round(performance.now() - started) };
    console.log(JSON.stringify(stage));
    stages.push(stage);
    if (!passed && users < 50) break;
  }
  return stages;
}
