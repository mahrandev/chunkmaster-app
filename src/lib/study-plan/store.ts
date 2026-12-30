import { randomUUID } from "node:crypto";
import type { StudyPlan } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { discordConfig } from "@/lib/discord/config";
import { placementFor } from "./placement";
import { contentSchema, type PlanContent, type PlanState } from "./schema";
import { renewalFrom } from "./schedule";
import type { PlanRequest } from "./survey";

export function planStatus(
  row: StudyPlan | null,
  now: Date,
): PlanState["status"] {
  if (row?.leaseUntil && row.leaseUntil > now) return "generating";
  if (!row?.renewAt) return "new";
  return row.renewAt > now ? "active" : "renewable";
}

export async function readPlan(
  userId: string,
  attemptId?: string,
): Promise<PlanState> {
  const row = await prisma.studyPlan.findUnique({ where: { userId } });
  const status = planStatus(row, new Date());
  const canCreate = status === "new" || status === "renewable";
  const latest = await placementFor(userId);
  const selected =
    canCreate && attemptId && latest?.meta.id !== attemptId
      ? ((await placementFor(userId, attemptId)) ?? latest)
      : latest;
  const newer =
    latest && row?.generatedAt && new Date(latest.meta.date) > row.generatedAt;
  const discord = discordConfig();
  return {
    status,
    enabled: process.env.STUDY_PLAN_DISABLED !== "true",
    discord: Boolean(discord && !discord.drain),
    plan: row?.content ? contentSchema.parse(row.content) : null,
    renewAt: row?.renewAt?.toISOString() ?? null,
    placement: selected?.meta ?? null,
    tip: newer ? latest.tip : null,
  };
}

const windowMs = 15 * 60 * 1000;
export async function reservePlan(userId: string, requestId: string) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"study-plan:" + userId}))`;
    const row = await tx.studyPlan.findUnique({ where: { userId } });
    const now = new Date();
    if (row?.completedKey === requestId) return { status: "replay" } as const;
    const status = planStatus(row, now);
    if (status === "active" || status === "generating")
      return { status } as const;
    const recent =
      row?.windowStart && now.getTime() - row.windowStart.getTime() < windowMs;
    if (recent && row.attempts >= 3) return { status: "limited" } as const;
    const lease = {
      leaseId: randomUUID(),
      leaseUntil: new Date(now.getTime() + 90000),
      windowStart: recent ? row.windowStart : now,
      attempts: recent ? row.attempts + 1 : 1,
    };
    await tx.studyPlan.upsert({
      where: { userId },
      create: { userId, ...lease },
      update: lease,
    });
    return { status: "reserved", leaseId: lease.leaseId } as const;
  });
}

export async function savePlan(
  userId: string,
  leaseId: string,
  request: PlanRequest,
  content: PlanContent,
) {
  const generatedAt = new Date();
  const saved = await prisma.studyPlan.updateMany({
    where: { userId, leaseId, leaseUntil: { gt: generatedAt } },
    data: {
      content,
      generatedAt,
      renewAt: renewalFrom(generatedAt),
      completedKey: request.requestId,
      placementId: request.placementId,
      leaseId: null,
      leaseUntil: null,
      attempts: 0,
      windowStart: null,
    },
  });
  return saved.count === 1;
}

export async function releasePlan(userId: string, leaseId: string) {
  await prisma.studyPlan.updateMany({
    where: { userId, leaseId },
    data: { leaseId: null, leaseUntil: null },
  });
}
