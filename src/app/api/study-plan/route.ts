import { takeBudget } from "@/lib/service-budget";
import { rejectUnsafeWrite, readApiText } from "@/lib/api-write";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  getLevelRank,
  resolveActiveCurriculumLevel,
} from "@/lib/active-level";
import { getServerLevelAccess } from "@/lib/level-access";
import { createSlidingWindowRateLimiter, getClientIp } from "@/lib/rate-limit";
import { generatePlan } from "@/lib/study-plan/generator";
import { placementFor } from "@/lib/study-plan/placement";
import type { LevelMeta } from "@/lib/study-plan/schedule";
import {
  readPlan,
  releasePlan,
  reservePlan,
  savePlan,
} from "@/lib/study-plan/store";
import { planRequestSchema, type PlanRequest } from "@/lib/study-plan/survey";

export const maxDuration = 60;
const limiter = createSlidingWindowRateLimiter({
  windowMs: 60000,
  maxRequests: 20,
  maxEntries: 5000,
});
function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function GET(req: NextRequest) {
  const userId = (await auth())?.user?.id;
  if (!userId) return json({ error: "unauthorized" }, 401);
  const attempt = req.nextUrl.searchParams.get("attempt");
  if (attempt && attempt.length > 80) return json({ error: "invalid" }, 422);
  return json(await readPlan(userId, attempt || undefined));
}

async function createPlan(userId: string, request: PlanRequest) {
  const exam = request.placementId
    ? await placementFor(userId, request.placementId)
    : null;
  if (request.placementId && !exam) return json({ error: "invalid" }, 422);
  const reservation = await reservePlan(userId, request.requestId);
  if (reservation.status === "replay") return json(await readPlan(userId));
  if (reservation.status === "limited") return json({ error: "limited" }, 429);
  if (reservation.status !== "reserved")
    return json({ error: reservation.status }, 409);
  const { leaseId } = reservation;
  try {
    const admission = await takeBudget("plan", userId);
    if (admission !== "allowed") {
      await releasePlan(userId, leaseId);
      return admission === "limited" ? json({ error: "limited" }, 429) : json({ error: "unavailable" }, 503);
    }
    const { maxUnlockedLevel } = await getServerLevelAccess({ userId });
    let levelMeta: LevelMeta;
    if (exam) {
      levelMeta = {
        level:
          resolveActiveCurriculumLevel(exam.meta.level) ?? maxUnlockedLevel,
        levelSource: "placement",
        needsPlacementCheck: false,
      };
    } else if (request.answers.choices.level === "unsure") {
      levelMeta = {
        level: maxUnlockedLevel,
        levelSource: "unsure",
        needsPlacementCheck: true,
      };
    } else {
      const selected =
        resolveActiveCurriculumLevel(request.answers.choices.level) ??
        maxUnlockedLevel;
      levelMeta = {
        level: selected,
        levelSource: "self",
        needsPlacementCheck:
          getLevelRank(selected) > getLevelRank(maxUnlockedLevel),
      };
    }
    const content = await generatePlan(
      request,
      exam?.evidence(request.language) ?? null,
      levelMeta,
      maxUnlockedLevel,
    );
    if (!(await savePlan(userId, leaseId, request, content)))
      return json({ error: "expired" }, 409);
  } catch {
    // Provider and validation errors can include private text. Never echo or log them.
    await releasePlan(userId, leaseId);
    return json({ error: "unavailable" }, 503);
  }
  return json(await readPlan(userId), 201);
}

export async function POST(req: NextRequest) {
  const rejection = rejectUnsafeWrite(req, true);
  if (rejection?.status === 403) return json({ error: "origin" }, 403);
  if (rejection) return rejection;
  const userId = (await auth())?.user?.id;
  if (!userId) return json({ error: "unauthorized" }, 401);
  if (process.env.STUDY_PLAN_DISABLED === "true")
    return json({ error: "disabled" }, 503);
  if (limiter.isRateLimited(getClientIp(req)))
    return json({ error: "limited" }, 429);
  const raw = await readApiText(req).catch(() => null);
  if (raw === null || raw.length > 6000) return json({ error: "invalid" }, 422);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: "invalid" }, 422);
  }
  const parsed = planRequestSchema.safeParse(body);
  if (!parsed.success) return json({ error: "invalid" }, 422);
  return createPlan(userId, parsed.data);
}
