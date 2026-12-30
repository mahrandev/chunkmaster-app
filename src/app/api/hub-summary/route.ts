import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { handleApiError } from "@/lib/error-handler";
import {
  ACTIVE_LEVEL_COOKIE,
  UNLOCKED_LEVEL_COOKIE,
  computeEffectiveMaxUnlockedLevel,
  isLevelUnlocked,
  resolveActiveCurriculumLevel,
} from "@/lib/active-level";
import { getAuthenticatedHubData } from "@/lib/hub-summary-server";
import { discordConfig } from "@/lib/discord/config";
import { syncDue } from "@/lib/discord/sync";
import { isStaffUser } from "@/lib/staff-access";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [
      cookieStore,
      { hubData, dbCefrLevel, serverNowIso, byLevel, discordLink },
      isStaff,
    ] = await Promise.all([
      cookies(),
      getAuthenticatedHubData(session.user.id),
      isStaffUser({ userId: session.user.id, email: session.user.email }),
    ]);

    const cookieLevel = resolveActiveCurriculumLevel(
      cookieStore.get(ACTIVE_LEVEL_COOKIE)?.value
    );
    const cookieUnlocked = resolveActiveCurriculumLevel(
      cookieStore.get(UNLOCKED_LEVEL_COOKIE)?.value
    );
    const dbLevel = resolveActiveCurriculumLevel(dbCefrLevel);
    const hasExistingProgress =
      hubData.totalCards > 0 || hubData.completions.length > 0;
    const earnedMaxUnlockedLevel = computeEffectiveMaxUnlockedLevel(
      dbLevel ?? "A1",
      byLevel
    );
    const maxUnlockedLevel = isStaff ? "B2" : earnedMaxUnlockedLevel;
    const initialLevel =
      cookieLevel && isLevelUnlocked(cookieLevel, maxUnlockedLevel)
        ? cookieLevel
        : earnedMaxUnlockedLevel;

    const discord = discordConfig();
    const showSpeakingLink = Boolean(discord && !discord.drain);
    const showSyncPractice = Boolean(
      discord &&
        (!discord.drain || discordLink?.unlinkAt) &&
        syncDue(discordLink, earnedMaxUnlockedLevel)
    );

    return NextResponse.json(
      {
        showEntryGate:
          !isStaff &&
          !dbLevel &&
          !cookieLevel &&
          !cookieUnlocked &&
          !hasExistingProgress,
        initialLevel,
        maxUnlockedLevel,
        isStaff,
        hubData,
        serverNowIso,
        showSpeakingLink,
        showSyncPractice,
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  } catch (error) {
    return handleApiError(error, "Failed to load hub summary");
  }
}
