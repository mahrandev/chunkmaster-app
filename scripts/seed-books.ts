import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import * as fs from "fs";
import * as path from "path";
import { config } from "dotenv";
import {
  CHAPTERS_FILE_BY_ID,
  READING_LIBRARY_METADATA,
} from "../src/data/reading-library";
import { HIDDEN_READING_ITEM_IDS } from "../src/features/reading/library-visibility";

config({ path: [".env.local", ".env"], quiet: true });
const connectionString = process.env.DATABASE_URL!;
const pool = new pg.Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter } as ConstructorParameters<typeof PrismaClient>[0]);

interface RawParagraph {
  index: number;
  text: string;
}

interface RawChapter {
  index: number;
  title: string;
  titleAr?: string;
  paragraphs: RawParagraph[];
}

async function main() {
  console.log("Starting book seeding...");

  for (const meta of READING_LIBRARY_METADATA) {
    console.log(`Processing: ${meta.title} (${meta.id})`);

    const chaptersFile = CHAPTERS_FILE_BY_ID[meta.id];
    if (!chaptersFile) {
      throw new Error(`Missing chapters file mapping for reading item: ${meta.id}`);
    }

    const jsonPath = path.join(__dirname, "..", "src", "data", chaptersFile);
    if (!fs.existsSync(jsonPath)) {
      console.error(`Chapters file not found at: ${jsonPath}`);
      continue;
    }

    const rawChapters = JSON.parse(fs.readFileSync(jsonPath, "utf-8")) as RawChapter[];

    const book = await prisma.book.upsert({
      where: { id: meta.id },
      update: {
        titleEn: meta.title,
        titleAr: meta.titleAr,
        author: meta.author,
        difficulty: meta.difficulty,
        genre: meta.genre,
        genreAr: meta.genreAr,
        category: meta.category,
        coverGradient: meta.coverGradient,
        iconName: meta.iconName,
        coverImage: meta.coverImage ?? null,
        pagesCount: meta.pagesCount ?? 1,
        descriptionEn: meta.description ?? "",
        descriptionAr: meta.descriptionAr ?? "",
        type: meta.type,
      },
      create: {
        id: meta.id,
        titleEn: meta.title,
        titleAr: meta.titleAr,
        author: meta.author,
        difficulty: meta.difficulty,
        genre: meta.genre,
        genreAr: meta.genreAr,
        category: meta.category,
        coverGradient: meta.coverGradient,
        iconName: meta.iconName,
        coverImage: meta.coverImage ?? null,
        pagesCount: meta.pagesCount ?? 1,
        descriptionEn: meta.description ?? "",
        descriptionAr: meta.descriptionAr ?? "",
        type: meta.type,
      },
    });

    console.log(`Saved Book metadata. Now seeding ${rawChapters.length} chapters...`);

    for (const ch of rawChapters) {
      const paragraphs = ch.paragraphs.map((p) => ({
        index: p.index,
        text: p.text,
      }));

      await prisma.chapter.upsert({
        where: {
          bookId_chapterIndex: {
            bookId: book.id,
            chapterIndex: ch.index,
          },
        },
        update: {
          titleEn: ch.title,
          titleAr: ch.titleAr || ch.title,
          paragraphs: paragraphs,
        },
        create: {
          bookId: book.id,
          chapterIndex: ch.index,
          titleEn: ch.title,
          titleAr: ch.titleAr || ch.title,
          paragraphs: paragraphs,
        },
      });
    }
    console.log(`Finished seeding chapters for ${book.id}`);
  }

  const pruned = await prisma.book.deleteMany({
    where: { id: { in: [...HIDDEN_READING_ITEM_IDS] } },
  });
  if (pruned.count > 0) {
    console.log(`Pruned ${pruned.count} removed reading item(s) from database.`);
  }

  console.log("Seeding completed successfully!");
}

main()
  .catch((e) => {
    console.error("Error during seeding:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
