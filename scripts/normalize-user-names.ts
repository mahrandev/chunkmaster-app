import dotenv from "dotenv";

dotenv.config({ path: ".env" });
dotenv.config({ path: ".env.local", override: true });

const SYSTEM_USER_ID = "system-ai-cache";

async function main() {
  const apply = process.argv.includes("--apply");
  const { prisma } = await import("@/lib/prisma");
  const {
    isValidDisplayName,
    normalizeDisplayNameInput,
    sanitizeEnglishDisplayName,
  } = await import("@/lib/profile-name");

  const users = await prisma.user.findMany({
    where: { id: { not: SYSTEM_USER_ID } },
    select: { id: true, name: true, email: true },
    orderBy: { createdAt: "asc" },
  });

  const plannedUpdates: Array<{ id: string; oldName: string | null; nextName: string }> = [];

  for (const user of users) {
    const rawName = user.name ?? "";
    const normalized = normalizeDisplayNameInput(rawName);
    const needsUpdate = !rawName || !isValidDisplayName(rawName) || rawName !== normalized;
    if (!needsUpdate) continue;

    const nextName = sanitizeEnglishDisplayName(user.name, user.email);
    if (!isValidDisplayName(nextName)) {
      throw new Error(`Sanitizer returned invalid name "${nextName}" for user ${user.id}`);
    }

    if (nextName !== user.name) {
      plannedUpdates.push({ id: user.id, oldName: user.name, nextName });
    }
  }

  console.log(
    JSON.stringify({
      mode: apply ? "apply" : "dry-run",
      totalUsersChecked: users.length,
      toUpdate: plannedUpdates.length,
    })
  );

  for (const row of plannedUpdates) {
    console.log(`${row.id} | ${JSON.stringify(row.oldName)} -> ${JSON.stringify(row.nextName)}`);
  }

  if (apply && plannedUpdates.length > 0) {
    let updated = 0;
    for (const row of plannedUpdates) {
      await prisma.user.update({
        where: { id: row.id },
        data: { name: row.nextName },
      });
      updated += 1;
    }
    console.log(`Applied ${updated} user name updates.`);
  }

  await prisma.$disconnect();
}

main().catch((err) => {
  console.error("Failed to normalize user names:", err);
  process.exit(1);
});
