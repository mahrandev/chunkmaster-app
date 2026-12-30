import { config } from "dotenv";
config();

import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";

const connectionString = process.env.DATABASE_URL!;
const pool = new pg.Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter } as ConstructorParameters<typeof PrismaClient>[0]);

function calculateStreaks(dates: string[]): { currentStreak: number; bestStreak: number } {
  if (dates.length === 0) return { currentStreak: 0, bestStreak: 0 };
  
  // Filter duplicates and sort ascending
  const uniqueDates = Array.from(new Set(dates)).sort();
  if (uniqueDates.length === 0) return { currentStreak: 0, bestStreak: 0 };

  let bestStreak = 0;
  let currentStreak = 0;
  
  // Calculate best streak (longest consecutive run)
  let tempStreak = 0;
  let prevDate: Date | null = null;
  
  for (const dateStr of uniqueDates) {
    // Parse date in UTC to avoid local timezone shift discrepancies
    const [year, month, day] = dateStr.split("-").map(Number);
    const currentDate = new Date(Date.UTC(year, month - 1, day));
    
    if (!prevDate) {
      tempStreak = 1;
    } else {
      const diffTime = Math.abs(currentDate.getTime() - prevDate.getTime());
      const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
      if (diffDays === 1) {
        tempStreak++;
      } else if (diffDays > 1) {
        tempStreak = 1;
      }
    }
    if (tempStreak > bestStreak) {
      bestStreak = tempStreak;
    }
    prevDate = currentDate;
  }

  // Calculate current streak (ending today or yesterday in local/server time)
  const todayStr = new Date().toISOString().split("T")[0];
  const yesterdayStr = new Date(Date.now() - 86400000).toISOString().split("T")[0];
  const dateSet = new Set(uniqueDates);
  
  if (dateSet.has(todayStr) || dateSet.has(yesterdayStr)) {
    const startFrom = dateSet.has(todayStr) ? new Date() : new Date(Date.now() - 86400000);
    const checkDate = new Date(startFrom.getFullYear(), startFrom.getMonth(), startFrom.getDate());
    while (true) {
      const dateStr = checkDate.toISOString().split("T")[0];
      if (dateSet.has(dateStr)) {
        currentStreak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        break;
      }
    }
  }

  // Make sure bestStreak is at least currentStreak
  if (currentStreak > bestStreak) {
    bestStreak = currentStreak;
  }

  return { currentStreak, bestStreak };
}

async function main() {
  const users = await prisma.user.findMany();
  console.log(`Found ${users.length} users to update streaks.`);
  for (const user of users) {
    const stats = await prisma.studyStat.findMany({
      where: { userId: user.id, cardsStudied: { gt: 0 } },
      orderBy: { date: "asc" },
    });
    const dates = stats.map((s) => s.date);
    const { currentStreak, bestStreak } = calculateStreaks(dates);
    
    await prisma.user.update({
      where: { id: user.id },
      data: { currentStreak, bestStreak },
    });
    console.log(`Updated user ${user.email}: currentStreak=${currentStreak}, bestStreak=${bestStreak}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
