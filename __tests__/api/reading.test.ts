import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { randomUUID } from "crypto";
import { NextRequest } from "next/server";

import { GET, POST } from "@/app/api/reading/progress/route";
import { createTestUser, cleanupTestData, testPrisma } from "../helpers/test-prisma";
import { mockSession, mockUnauthenticated } from "../helpers/test-auth";
import { cleanupTestArtifacts, createUniqueTestBook } from "../helpers/factories";

const TEST_USER_ID = randomUUID();
const TEST_ITEM_ID = `test_item_${randomUUID()}`;

beforeAll(async () => {
  await createTestUser(TEST_USER_ID);
  await testPrisma.book.upsert({
    where: { id: TEST_ITEM_ID },
    update: {},
    create: {
      id: TEST_ITEM_ID,
      titleEn: "Test Reading Item",
      titleAr: "عنصر قراءة اختباري",
      author: "ChunkMaster Test",
      difficulty: "B1",
      genre: "Tests",
      genreAr: "اختبارات",
      category: "Testing",
      pagesCount: 1,
      descriptionEn: "A deterministic reading item for API tests.",
      descriptionAr: "عنصر قراءة ثابت لاختبارات API.",
      type: "BOOK",
      chapters: {
        create: [
          {
            chapterIndex: 0,
            titleEn: "Chapter 1",
            titleAr: "الفصل الأول",
            paragraphs: ["p1", "p2", "p3", "p4", "p5"],
          },
          {
            chapterIndex: 1,
            titleEn: "Chapter 2",
            titleAr: "الفصل الثاني",
            paragraphs: ["p6", "p7", "p8", "p9", "p10"],
          },
          {
            chapterIndex: 2,
            titleEn: "Chapter 3",
            titleAr: "الفصل الثالث",
            paragraphs: ["p11", "p12", "p13", "p14", "p15", "p16", "p17", "p18", "p19", "p20"],
          },
        ],
      },
    },
  });
});

afterAll(async () => {
  await cleanupTestData(TEST_USER_ID);
  // Clean up any test progress records
  await testPrisma.readingProgress.deleteMany({
    where: { userId: TEST_USER_ID }
  });
  await testPrisma.book.deleteMany({
    where: { id: TEST_ITEM_ID }
  });
});

describe("GET /api/reading/progress", () => {
  it("returns 401 when user is unauthenticated", async () => {
    mockUnauthenticated();

    const req = new NextRequest("http://localhost:3000/api/reading/progress", {
      method: "GET",
    });

    const res = await GET(req);
    expect(res.status).toBe(401);
  });

  it("returns all progress records when authenticated without search parameters", async () => {
    mockSession(TEST_USER_ID);

    // Create a mock reading progress in test DB
    await testPrisma.readingProgress.create({
      data: {
        userId: TEST_USER_ID,
        itemId: TEST_ITEM_ID,
        itemType: "BOOK",
        chapterIndex: 1,
        paragraphIndex: 4,
        progressPercentage: 25.0,
      }
    });

    const req = new NextRequest("http://localhost:3000/api/reading/progress", {
      method: "GET",
    });

    const res = await GET(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(Array.isArray(data.progresses)).toBe(true);
    expect(data.progresses.length).toBeGreaterThan(0);
    expect(data.progresses[0].itemId).toBe(TEST_ITEM_ID);

    // Clean up
    await testPrisma.readingProgress.deleteMany({
      where: { userId: TEST_USER_ID }
    });
  });

  it("returns specific progress record when itemId is provided", async () => {
    mockSession(TEST_USER_ID);

    await testPrisma.readingProgress.create({
      data: {
        userId: TEST_USER_ID,
        itemId: TEST_ITEM_ID,
        itemType: "BOOK",
        chapterIndex: 0,
        paragraphIndex: 2,
        progressPercentage: 15.0,
      }
    });

    const req = new NextRequest(`http://localhost:3000/api/reading/progress?itemId=${TEST_ITEM_ID}`, {
      method: "GET",
    });

    const res = await GET(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.progress.itemId).toBe(TEST_ITEM_ID);
    expect(data.progress.chapterIndex).toBe(0);
    expect(data.progress.paragraphIndex).toBe(2);

    // Clean up
    await testPrisma.readingProgress.deleteMany({
      where: { userId: TEST_USER_ID }
    });
  });
});

describe("POST /api/reading/progress", () => {
  it("returns 401 when user is unauthenticated", async () => {
    mockUnauthenticated();

    const req = new NextRequest("http://localhost:3000/api/reading/progress", {
      method: "POST",
      body: JSON.stringify({
        itemId: TEST_ITEM_ID,
        itemType: "BOOK",
        chapterIndex: 0,
        paragraphIndex: 2,
        progressPercentage: 15.0,
      }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("returns 400 when progress parameters are invalid", async () => {
    mockSession(TEST_USER_ID);

    const req = new NextRequest("http://localhost:3000/api/reading/progress", {
      method: "POST",
      body: JSON.stringify({
        itemId: TEST_ITEM_ID,
        itemType: "INVALID_TYPE", // invalid enum
        chapterIndex: -1, // must be non-negative
        paragraphIndex: 0,
        progressPercentage: 105.0, // max is 100
      }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("creates or updates reading progress successfully", async () => {
    mockSession(TEST_USER_ID);

    const payload = {
      itemId: TEST_ITEM_ID,
      itemType: "BOOK",
      chapterIndex: 2,
      paragraphIndex: 5,
      progressPercentage: 45.5,
    };

    const req = new NextRequest("http://localhost:3000/api/reading/progress", {
      method: "POST",
      body: JSON.stringify(payload),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.progress.itemId).toBe(TEST_ITEM_ID);
    expect(data.progress.chapterIndex).toBe(2);
    expect(data.progress.paragraphIndex).toBe(5);
    expect(data.progress.progressPercentage).toBe(80);
    expect(data.xpAwarded).toBe(80);

    // Verify it is saved in database
    const saved = await testPrisma.readingProgress.findUnique({
      where: { userId_itemId: { userId: TEST_USER_ID, itemId: TEST_ITEM_ID } }
    });
    expect(saved).not.toBeNull();
    expect(saved?.chapterIndex).toBe(2);
  });
});

const READING_XP_USER_ID = randomUUID();
let READING_XP_BOOK_ID: string;

describe("POST /api/reading/progress XP regressions", () => {
  beforeAll(async () => {
    await createTestUser(READING_XP_USER_ID);
    const book = await createUniqueTestBook({
      chapterParagraphs: [
        ["p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8", "p9", "p10"],
      ],
    });
    READING_XP_BOOK_ID = book.id;
  });

  afterAll(async () => {
    await cleanupTestArtifacts({
      userIds: [READING_XP_USER_ID],
      bookIds: [READING_XP_BOOK_ID],
    });
  });

  function makeProgressRequest(paragraphIndex: number, progressPercentage?: number) {
    return new NextRequest("http://localhost:3000/api/reading/progress", {
      method: "POST",
      body: JSON.stringify({
        itemId: READING_XP_BOOK_ID,
        itemType: "BOOK",
        chapterIndex: 0,
        paragraphIndex,
        ...(progressPercentage === undefined ? {} : { progressPercentage }),
      }),
      headers: { "Content-Type": "application/json" },
    });
  }

  it("does not award XP or lower maxProgressPercentage when progress moves backward", async () => {
    mockSession(READING_XP_USER_ID);
    await testPrisma.readingProgress.create({
      data: {
        userId: READING_XP_USER_ID,
        itemId: READING_XP_BOOK_ID,
        itemType: "BOOK",
        chapterIndex: 0,
        paragraphIndex: 7,
        progressPercentage: 80,
        maxProgressPercentage: 80,
      },
    });

    const res = await POST(makeProgressRequest(1));
    const data = await res.json();

    const saved = await testPrisma.readingProgress.findUnique({
      where: { userId_itemId: { userId: READING_XP_USER_ID, itemId: READING_XP_BOOK_ID } },
    });
    const eventCount = await testPrisma.xpEvent.count({
      where: { userId: READING_XP_USER_ID, reason: "reading_progress" },
    });

    expect(res.status).toBe(200);
    expect(data.xpAwarded).toBe(0);
    expect(saved?.progressPercentage).toBe(20);
    expect(saved?.maxProgressPercentage).toBe(80);
    expect(eventCount).toBe(0);

    await testPrisma.readingProgress.deleteMany({ where: { userId: READING_XP_USER_ID } });
  });

  it("reset requests do not award negative XP or lower the historical max", async () => {
    mockSession(READING_XP_USER_ID);
    await testPrisma.readingProgress.create({
      data: {
        userId: READING_XP_USER_ID,
        itemId: READING_XP_BOOK_ID,
        itemType: "BOOK",
        chapterIndex: 0,
        paragraphIndex: 4,
        progressPercentage: 50,
        maxProgressPercentage: 50,
      },
    });

    const res = await POST(makeProgressRequest(0, 0));
    const data = await res.json();

    const saved = await testPrisma.readingProgress.findUnique({
      where: { userId_itemId: { userId: READING_XP_USER_ID, itemId: READING_XP_BOOK_ID } },
    });

    expect(res.status).toBe(200);
    expect(data.xpAwarded).toBe(0);
    expect(saved?.progressPercentage).toBe(0);
    expect(saved?.maxProgressPercentage).toBe(50);

    await testPrisma.readingProgress.deleteMany({ where: { userId: READING_XP_USER_ID } });
  });

  it("repeating the same floored progress does not duplicate reading XP", async () => {
    mockSession(READING_XP_USER_ID);

    const first = await POST(makeProgressRequest(0));
    const second = await POST(makeProgressRequest(0));
    const firstData = await first.json();
    const secondData = await second.json();

    const user = await testPrisma.user.findUnique({
      where: { id: READING_XP_USER_ID },
      select: { xp: true },
    });
    const eventCount = await testPrisma.xpEvent.count({
      where: { userId: READING_XP_USER_ID, reason: "reading_progress" },
    });

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(firstData.xpAwarded).toBe(10);
    expect(secondData.xpAwarded).toBe(0);
    expect(user?.xp).toBe(10);
    expect(eventCount).toBe(1);
  });
});
