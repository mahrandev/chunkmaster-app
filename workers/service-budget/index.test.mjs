import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import assert from "node:assert/strict";
import worker, { ServiceBudget } from "./index.mjs";

function stateFor(db) {
  return { storage: {
    sql: { exec(query, ...params) {
      const rows = db.prepare(query).all(...params);
      return { toArray: () => rows };
    } },
    transactionSync(work) {
      db.exec("BEGIN");
      try {
        const result = work();
        db.exec("COMMIT");
        return result;
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
  } };
}

test("guards the worker binding, shares limits between callers and survives object restarts", async () => {
  const db = new DatabaseSync(":memory:");
  const state = stateFor(db);
  const key = "k".repeat(40);
  const env = {
    API_BUDGET_SECRET: key,
    BUDGETS: {
      idFromName: name => name,
      get: () => ({ fetch: (url, init) => new ServiceBudget(state).fetch(new Request(url, init)) }),
    },
  };
  const limits = { user: 1, total: 2 };
  async function request(subject, token = key) {
    const response = await worker.fetch(new Request("https://example.invalid/reserve", {
      method: "POST", headers: { authorization: "Bearer " + token },
      body: JSON.stringify({ service: "ai", subject, limits }),
    }), env);
    return response.status;
  }
  const first = "a".repeat(64);
  assert.equal(await request(first, "bad"), 401);
  assert.equal(await request("raw-user-id"), 400);
  assert.equal(await request(first), 204);
  assert.equal(await request(first), 429);
  assert.equal(await request("b".repeat(64)), 204);
  assert.equal(await request("c".repeat(64)), 429);
  assert.equal(new ServiceBudget(state).reserve(first, limits, Date.now() + 86400000), true);
  db.close();
});
