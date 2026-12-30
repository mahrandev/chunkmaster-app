import { rejectUnsafeWrite } from "@/lib/api-write";
import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/error-handler";
import { checkAndUnlockAchievements } from "@/lib/achievements";

// POST /api/achievements/check — Check and unlock achievements
export async function POST(req: Request) {
  const rejection = rejectUnsafeWrite(req);
  if (rejection) return rejection;
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const newlyUnlocked = await checkAndUnlockAchievements(session.user.id);

    return NextResponse.json({ success: true, newlyUnlocked });
  } catch (error) {
    return handleApiError(error, "Failed to check achievements");
  }
}
