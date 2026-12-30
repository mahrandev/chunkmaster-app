// Optional extension of the isolated rehearsal. Only the external coach response is simulated here.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createJiti } from "jiti";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const load = createJiti(import.meta.url, { alias: { "@": join(process.cwd(), "src") } });
const { exampleCoach, exampleAnswers } = load("../helpers/study-plan.ts");
const { questions } = load("../../src/data/study-plan-survey.ts");
const { surveyPath } = load("../../src/lib/study-plan/survey.ts");
const { plan } = require("../../src/locales/en.json");
const topics = require("../../src/lib/discord/topics.json");

Object.assign(process.env, {
  GEMINI_API_KEY: "offline", CEREBRAS_API_KEY: "", GROQ_API_KEY: "", MISTRAL_API_KEY: "",
  CLOUDFLARE_API_TOKEN: "", OPENROUTER_API_KEY: "", STUDY_PLAN_DISABLED: "false",
  DISCORD_ROOM_A1: "210000000000000003",
});

let generations = 0;
export async function coach(request) {
  assert.match(await request.text(), /practical English self-study plan/);
  generations++;
  return Response.json({ candidates: [{ finishReason: "STOP", content: {
    role: "model", parts: [{ text: JSON.stringify(exampleCoach(4)) }],
  } }] });
}

async function withBrowser({ origin, cookie }, run) {
  assert.match(origin, /^http:\/\/localhost:\d+$/);
  const browser = await chromium.launch({ executablePath: process.env.CM_CHROMIUM });
  const page = await browser.newPage({ viewport: { width: 1280, height: 820 }, serviceWorkers: "block" });
  const errors = [];
  try {
    page.setDefaultTimeout(8500);
    const session = cookie.split(";")[0];
    await page.context().addCookies([{ url: origin, name: session.split("=")[0],
      value: session.slice(session.indexOf("=") + 1), httpOnly: true }]);
    await page.route("**/*", route => new URL(route.request().url()).origin === origin
      ? route.continue() : route.abort());
    // Hosting injects this script on Vercel. Never send analytics from the local fixture.
    await page.route("**/_vercel/insights/script.js*", route => route.fulfill({ status: 204 }));
    page.on("pageerror", e => errors.push(e.message.slice(0, 125)));
    page.on("response", r => {
      if (r.status() >= 400) errors.push(new URL(r.url()).pathname + " " + r.status());
    });
    await run(page);
    assert.deepEqual(errors, []);
    assert.equal(generations, 1);
  } catch (error) {
    console.error("Browser checkpoint", new URL(page.url()).pathname, errors,
      (await page.locator("body").innerText()).slice(-400));
    throw error;
  } finally { await browser.close(); }
}

async function capture(page, name) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  if (process.env.CM_SCREENS) await page.screenshot({ path: join(process.env.CM_SCREENS, name + ".png") });
}

export async function makePlan(context) {
  await withBrowser(context, async page => {
    await page.goto(context.origin + "/my-plan");
    const answers = exampleAnswers();
    const path = surveyPath(answers, null);
    const button = name => page.locator("fieldset").getByRole("button", { name, exact: true });
    for (const key of path) {
      await page.locator("#plan-question").getByText(questions[key][0], { exact: true }).waitFor();
      if (key !== "note") {
        await button(questions[key][2][answers.choices[key]][0]).click();
      }
      await button(key === "note" ? plan.review : plan.next).click();
    }
    const save = page.waitForResponse(r => r.url().endsWith("/api/study-plan") && r.request().method() === "POST");
    await button(plan.make).click();
    const res = await save;
    assert.equal(res.status(), 201);
    const data = await res.json();
    assert.equal(data.plan.version, 2);
    assert.equal(data.plan.partner, true);
    assert.equal(data.plan.months.length, 3);
    for (const month of data.plan.months) {
      assert.deepEqual(month.days.map(d => d.tasks.reduce((s, t) => s + t.minutes, 0)), [30, 30, 30, 30]);
    }
    await page.reload();
    await page.getByText(exampleCoach(4).summary).waitFor();
    const discord = page.locator('a[href="/api/discord/open"]').first();
    await discord.scrollIntoViewIfNeeded();
    await capture(page, "simulation-plan");
    const jump = await page.request.get(new URL(await discord.getAttribute("href"), context.origin).href,
      { maxRedirects: 0 });
    assert.match(jump.headers().location, /discord\.com\/channels\/\d+\/210000000000000003$/);
    await page.locator('main a[href="/speaking"]').first().click();
    await page.locator("#workshop li").first().waitFor();
    console.log("PASS browser survey, saved 3 months, 30/15 minutes, solo club and linked A1 room, one generation");
  });
}

export async function checkRecap(context) {
  await withBrowser(context, async page => {
    const url = context.recap.components.flatMap(row => row.components).find(c => c.url?.includes("?recap=")).url;
    assert.equal(new URL(url).origin, context.origin);
    await page.goto(url);
    const open = page.locator("details[open]");
    await open.getByText("pan", { exact: true }).waitFor();
    await open.scrollIntoViewIfNeeded();
    await capture(page, "simulation-recap");
    await open.getByRole("button", { name: /Add to My Cards/ }).click();
    await open.getByText(/Saved to My Cards/).waitFor();
    await open.getByText("Added 0 of 1 · Already saved 1").waitFor();
    await open.getByText("Repeat the questions").click();
    const workshop = page.locator("#workshop");
    await workshop.getByText(topics[0].questions[0]).waitFor();
    assert.ok(context.first.content.includes(topics[0].questions[0]));
    const prompts = await workshop.locator("li").allTextContents();
    assert.equal(prompts.length, 4);
    await page.setViewportSize({ width: 360, height: 800 });
    for (let i = 1; i <= 4; i++) {
      await workshop.locator("button[title][aria-label]").nth(i).click();
      await workshop.getByText((i + 1) + " / 5", { exact: true }).waitFor();
      if (i === 3) await capture(page, "simulation-sound");
      if (i === 4) {
        const add = workshop.getByRole("button", { name: "Add to My Cards" });
        await add.click();
        await workshop.getByText("Added 3 of 3 · Already saved 0").waitFor();
        await capture(page, "speaking-saved");
        const readCards = async () => {
          const result = await page.request.get(context.origin + "/api/cards");
          assert.equal(result.status(), 200);
          return (await result.json()).cards;
        };
        const saved = await readCards();
        for (const [chunk, meaning, meaningAr] of topics[0].phrases) {
          const matches = saved.filter(card => card.chunk === chunk);
          assert.equal(matches.length, 1);
          assert.equal(matches[0].meaning, meaning);
          assert.equal(matches[0].meaningAr, meaningAr);
        }
        await page.reload();
        await workshop.locator("button[title][aria-label]").nth(4).click();
        await workshop.getByRole("button", { name: "Saved to My Cards" }).waitFor();
        const savedBtn = workshop.getByRole("button", { name: "Saved to My Cards" });
        assert.equal(await savedBtn.isDisabled(), true);
        assert.deepEqual((await readCards()).map(card => card.id).sort(), saved.map(card => card.id).sort());
        console.log("PASS workshop saved all three new phrases and detected saved state on reload");
      }
    }
    await workshop.getByText(topics[0].mission).waitFor();
    await capture(page, "speaking-challenge");
    await page.goto(context.origin + "/my-plan");
    await page.getByText(exampleCoach().summary).waitFor();
    console.log("PASS Discord recap deep link, duplicate save, workshop 5 steps, matching prompts, persisted plan");
  });
}
