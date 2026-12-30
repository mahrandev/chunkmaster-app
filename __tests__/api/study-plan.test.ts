import { afterEach, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { GET, POST } from "@/app/api/study-plan/route";
import { generateContentWithFallback } from "@/lib/ai-orchestrator";
import { reservePlan, savePlan } from "@/lib/study-plan/store";
import { makeSchedule } from "@/lib/study-plan/schedule";
import { mockSession, mockUnauthenticated } from "../helpers/test-auth";
import {
  createTestUser,
  cleanupTestData,
  testPrisma,
} from "../helpers/test-prisma";
import {
  exampleAnswers,
  exampleCoach,
  exampleLevelMeta,
} from "../helpers/study-plan";

// Only the network provider and Next's request cookies are outside this DB integration.
vi.mock("@/lib/ai-orchestrator", () => ({
  generateContentWithFallback: vi.fn(),
}));
vi.mock("next/headers", () => ({ cookies: async () => new Map() }));

const users: string[] = [];
async function member() {
  const id = randomUUID();
  await createTestUser(id);
  users.push(id);
  mockSession(id);
  return id;
}
afterEach(async () => {
  for (const id of users.splice(0)) await cleanupTestData(id);
  vi.unstubAllEnvs();
  vi.mocked(generateContentWithFallback).mockReset();
});

const url = "http://localhost/api/study-plan";
const read = () => GET(new NextRequest(url));
const body = (choiceOverrides?: Record<string, string>) => ({
  version: 2 as const,
  language: "en" as const,
  requestId: randomUUID(),
  answers: exampleAnswers(choiceOverrides),
  placementId: null,
});
const submit = (input: unknown) =>
  POST(new NextRequest(url, { method: "POST", body: JSON.stringify(input) }));
const validReply = () =>
  vi
    .mocked(generateContentWithFallback)
    .mockResolvedValue({ text: JSON.stringify(exampleCoach(4)) });

describe("Private plan lifecycle", () => {
  it("keeps guests out before sending any AI request", async () => {
    mockUnauthenticated();
    expect((await read()).status).toBe(401);
    expect((await submit(body())).status).toBe(401);
    expect(generateContentWithFallback).not.toHaveBeenCalled();
  });

  it("saves once across simultaneous tabs, replays safely and isolates the next account", async () => {
    const id = await member();
    validReply();
    const original = body();
    const responses = await Promise.all([submit(original), submit(original)]);
    expect(responses.map((response) => response.status)).toContain(201);
    expect(generateContentWithFallback).toHaveBeenCalledTimes(1);
    const replay = await submit(original);
    expect(replay.status).toBe(200);
    expect((await replay.json()).plan.months).toHaveLength(3);
    expect((await submit(body())).status).toBe(409);
    expect(generateContentWithFallback).toHaveBeenCalledTimes(1);
    expect(
      (await testPrisma.user.findUniqueOrThrow({ where: { id } })).xp,
    ).toBe(0);
    await member();
    const other = await read();
    expect(other.headers.get("Cache-Control")).toContain("no-store");
    expect(await other.json()).toMatchObject({ plan: null, status: "new" });
  });

  it("skips failed grades and only forwards safe evidence from the owner's test", async () => {
    const owner = await member();
    const exam = await testPrisma.testAttempt.create({
      data: {
        userId: owner,
        testType: "PLACEMENT",
        cefrLevel: "A2",
        overallScore: 50,
        sectionScores: {},
        details: {
          gradingStatus: "COMPLETED",
          examinerReport: { weaknessesEn: ["Listening"] },
          submittedAnswers: { grammar: "PRIVATE_ANSWERS" },
        },
      },
    });
    await testPrisma.testAttempt.create({
      data: {
        userId: owner,
        testType: "PLACEMENT",
        overallScore: 0,
        sectionScores: {},
        details: { gradingStatus: "FAILED" },
      },
    });
    expect((await (await read()).json()).placement.id).toBe(exam.id);
    const request = { ...body(), placementId: exam.id };
    delete request.answers.choices.level;
    await member();
    expect((await submit(request)).status).toBe(422);
    mockSession(owner);
    validReply();
    expect((await submit(request)).status).toBe(201);
    const prompt = vi.mocked(generateContentWithFallback).mock.calls[0][2];
    expect(prompt).toContain("Listening");
    expect(prompt).not.toContain("PRIVATE_ANSWERS");
    expect(prompt).not.toContain(owner);
  });

  it("serves a later exam tip without modifying the plan, even when generation is off", async () => {
    const userId = await member();
    validReply();
    const original = await (await submit(body())).json();
    vi.stubEnv("STUDY_PLAN_DISABLED", "true");
    await testPrisma.testAttempt.create({
      data: {
        userId,
        testType: "PLACEMENT",
        cefrLevel: "A2",
        overallScore: 60,
        sectionScores: {},
        createdAt: new Date(Date.now() + 1000),
        details: {
          gradingStatus: "COMPLETED",
          examinerReport: { actionPlanEn: ["Repeat each line."] },
        },
      },
    });
    expect(await (await read()).json()).toMatchObject({
      plan: original.plan,
      renewAt: original.renewAt,
      tip: { en: "Repeat each line." },
    });
    expect(generateContentWithFallback).toHaveBeenCalledTimes(1);
  });

  it("does not charge a cycle for invalid JSON or lose a previous plan on failed renewal", async () => {
    const userId = await member();
    vi.mocked(generateContentWithFallback).mockResolvedValue({ text: "{}" });
    expect((await submit(body())).status).toBe(503);
    expect(await (await read()).json()).toMatchObject({
      status: "new",
      renewAt: null,
    });
    validReply();
    const saved = await (await submit(body())).json();
    await testPrisma.studyPlan.update({
      where: { userId },
      data: { renewAt: new Date(0) },
    });
    vi.mocked(generateContentWithFallback).mockRejectedValue(new Error("busy"));
    for (let i = 0; i < 3; i++) expect((await submit(body())).status).toBe(503);
    expect((await submit(body())).status).toBe(429);
    expect(await (await read()).json()).toMatchObject({
      status: "renewable",
      plan: saved.plan,
    });
  });

  it("prevents a stale provider response overwriting a reclaimed lease", async () => {
    const id = await member();
    const request = body();
    const old = await reservePlan(id, request.requestId);
    if (old.status !== "reserved") throw new Error("No lease");
    await testPrisma.studyPlan.update({
      where: { userId: id },
      data: { leaseUntil: new Date(0) },
    });
    const next = await reservePlan(id, randomUUID());
    expect(next.status).toBe("reserved");
    expect(
      await savePlan(
        id,
        old.leaseId,
        request,
        makeSchedule(
          exampleCoach(4),
          request.answers,
          "en",
          exampleLevelMeta({ level: "A1" }),
        ),
      ),
    ).toBe(false);
  });

  it("sets levelSource and needsPlacementCheck accurately for self-selected higher level and unsure", async () => {
    await member();
    validReply();
    const higher = await submit(body({ level: "B2" }));
    expect(higher.status).toBe(201);
    const higherPlan = (await higher.json()).plan;
    expect(higherPlan.level).toBe("B2");
    expect(higherPlan.levelSource).toBe("self");
    expect(higherPlan.needsPlacementCheck).toBe(true);

    await member();
    validReply();
    const unsure = await submit(body({ level: "unsure" }));
    expect(unsure.status).toBe(201);
    const unsurePlan = (await unsure.json()).plan;
    expect(unsurePlan.levelSource).toBe("unsure");
    expect(unsurePlan.needsPlacementCheck).toBe(true);
  });
});
