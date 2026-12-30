import { prisma } from "@/lib/prisma";
import { normalizeChunkKey } from "@/lib/chunk-normalizer";
import { createNewCardFields } from "@/lib/srs";
import { awardXP } from "@/lib/xp";
import { findSavedCards } from "@/lib/card-lookup";
import { materialWords } from "./material-words";
import { lessonById, type Lesson } from "./lessons";
import { button, link as siteLink, message, type Job } from "./practice-commands";

const source = "DISCORD_SPEAKING";
const unavailable = "A synced ChunkMaster account is required. Check Account Settings and try again.";

function milestones(days: number) {
  const titles = [[1, "First Words"], [5, "Conversation Starter"], [30, "Speaking Champion"]] as const;
  return titles.filter(([goal]) => days >= goal).map(([, title]) => title).join(" · ") ||
    "Take part in a class to earn First Words.";
}

function topicCards(topic?: Lesson) {
  return topic?.phrases.map(([chunk, meaning, meaningAr, example, wordType]) =>
    ({ chunk, meaning, meaningAr, example, wordType })) ?? [];
}

export async function publishRecap(job: Extract<Job, { kind: "recap" }>, guildId: string, origin: string) {
  const { id, topic, title, grammar, sound, correction, words, material } = job;
  const lesson = lessonById(topic);
  const cards = words ? materialWords(words)?.cards : topicCards(lesson);
  if (!cards) return message("Check the vocabulary format.");
  const result = await prisma.speakingRecap.createMany({
    data: [{ id, guildId, topic, title, grammar, sound, correction, words, material }], skipDuplicates: true,
  });
  if (!result.count) return message("Recap already saved.");
  const actions = [siteLink("Practise on ChunkMaster", origin + "/speaking?recap=" + id)];
  if (cards.length) actions.push(button("Add to My Cards (" + cards.length + ")", "recards:" + id));
  if (material) actions.push(siteLink("Session PDF", material));
  return message([
    "**Session recap · " + title + "**", "Grammar · " + grammar, "Pronunciation · " + sound,
    correction, lesson && "Answer the same four questions again. Give a reason and an example.",
    cards.length && cards.map(card => card.chunk).join(" · ").slice(0, 480),
  ].filter(Boolean).join("\n"), actions, false);
}

export type AccountJob = Exclude<Job, { kind: "publish-material" | "classroom" | "recap" }>;

export async function accountReply(job: AccountJob, guildId: string, now = new Date(), origin = "") {
  const where = { discordUserId: job.user, guildId, status: "synced", unlinkAt: null };
  if (job.kind !== "recards" && job.kind !== "save" && job.kind !== "words" && job.kind !== "attendance") {
    const link = await prisma.discordLink.findFirst({
      where, select: { userId: true, appliedLevel: true, user: { select: {
        xp: true, currentStreak: true, speakingDays: true,
        _count: { select: { cards: true } },
      } } },
    });
    if (!link) return message(unavailable);
    const { xp, currentStreak, _count } = link.user;
    const progress = "Speaking days · " + link.user.speakingDays + "\n" + milestones(link.user.speakingDays);
    if (job.kind === "profile") return message([
      "**ChunkMaster · " + (link.appliedLevel ?? "Pending") + "**",
      xp + " XP · " + currentStreak + " day study streak · " + _count.cards + " cards", progress,
    ].join("\n"));
    const top = await prisma.user.findMany({
      where: { speakingDays: { gt: 0 }, discordLink: { guildId, unlinkAt: null, status: "synced" } },
      select: { id: true, speakingDays: true }, orderBy: [{ speakingDays: "desc" }, { id: "asc" }], take: 5,
    });
    return message(progress + "\n\n**Active members · top speaking days**\n" +
      (top.map((row, i) => (i + 1) + ". " + (row.id === link.userId ? "You" : "Learner") +
        " · " + row.speakingDays).join("\n") || "No confirmed days yet."));
  }

  const writeJob = job;
  return prisma.$transaction(async tx => {
    // Serialize concurrent button clicks and an unlink against the same confirmed link.
    const [link] = await tx.$queryRaw<{ userId: string }[]>`
      SELECT "userId" FROM "DiscordLink"
      WHERE "discordUserId" = ${writeJob.user} AND "guildId" = ${guildId}
        AND status = 'synced' AND "unlinkAt" IS NULL FOR UPDATE`;
    if (!link) return message(unavailable);
    const { userId } = link;
    if (writeJob.kind === "attendance") {
      const day = now.toISOString().slice(0, 10);
      const result = await awardXP(userId, 5, "Speaking · " + writeJob.lessonTitle, tx, {
        sourceType: source, sourceId: "speaking-session", dedupeKey: "speaking:" + day,
      });
      return message(result.awarded ? "Participation confirmed · +5 XP." : "Already counted today (UTC). No extra XP.");
    }
    const recap = writeJob.kind === "recards" ? await tx.speakingRecap.findFirst({
      where: { id: writeJob.id, guildId }, select: { words: true, topic: true },
    }) : null;
    const cards = writeJob.kind === "words" ? writeJob.cards :
      writeJob.kind === "save" ? topicCards(writeJob.lesson) :
      recap?.words ? materialWords(recap.words)?.cards : topicCards(lessonById(recap?.topic ?? undefined));
    if (!cards?.length) return message("This vocabulary list is unavailable.");
    const existing = await findSavedCards(userId, new Set(cards.map(card => normalizeChunkKey(card.chunk))), tx);
    const keys = new Set(existing.map(card => normalizeChunkKey(card.chunk)));
    const data = cards.filter(card => !keys.has(normalizeChunkKey(card.chunk)))
      .map(card => ({
        userId, ...card, category: "Daily Conversation",
        ...createNewCardFields(),
      }));
    if (data.length) await tx.card.createMany({ data });
    const path = writeJob.kind === "recards" ? "/speaking?recap=" + writeJob.id :
      writeJob.kind === "save" ? "/speaking?topic=" + writeJob.lesson.id + "&review=1" : "/cards";
    return message("My Cards · " + data.length + " added · " + (cards.length - data.length) + " already saved.",
      origin ? [siteLink("Review now", origin + path), siteLink("Study due cards", origin + "/study")] : []);
  });
}
