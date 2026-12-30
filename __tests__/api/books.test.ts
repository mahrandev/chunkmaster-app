import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { NextRequest } from "next/server";
import { GET as getBooks } from "@/app/api/books/route";
import { GET as getBookDetails } from "@/app/api/books/[id]/route";
import { testPrisma } from "../helpers/test-prisma";

const TEST_BOOK_ID = "test_book_123";

interface BookMetadataResponse {
  id: string;
  titleEn: string;
}

beforeAll(async () => {
  // Create a mock book in test DB
  await testPrisma.book.create({
    data: {
      id: TEST_BOOK_ID,
      titleEn: "Test Book English",
      titleAr: "كتاب تجريبي",
      author: "Test Author",
      difficulty: "B1",
      genre: "Science",
      genreAr: "علم",
      category: "Physics",
      descriptionEn: "Test description English",
      descriptionAr: "وصف تجريبي",
      type: "BOOK",
      coverGradient: { from: "#000", to: "#fff" },
      chapters: {
        create: [
          {
            chapterIndex: 0,
            titleEn: "Chapter 1 Test",
            titleAr: "الفصل الأول تجربة",
            paragraphs: [
              { index: 0, text: "Paragraph 1" },
              { index: 1, text: "Paragraph 2" }
            ]
          }
        ]
      }
    }
  });
});

afterAll(async () => {
  // Clean up
  await testPrisma.book.deleteMany({
    where: { id: TEST_BOOK_ID }
  });
});

describe("GET /api/books", () => {
  it("returns all books metadata", async () => {
    const res = await getBooks();
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(Array.isArray(data)).toBe(true);
    const testBook = (data as BookMetadataResponse[]).find((b) => b.id === TEST_BOOK_ID);
    expect(testBook).toBeDefined();
    expect(testBook?.titleEn).toBe("Test Book English");
  });
});

describe("GET /api/books/[id]", () => {
  it("returns 404 when book is not found", async () => {
    const req = new NextRequest("http://localhost:3000/api/books/nonexistent_id", {
      method: "GET",
    });

    const res = await getBookDetails(req, { params: Promise.resolve({ id: "nonexistent_id" }) });
    expect(res.status).toBe(404);
  });

  it("returns book metadata and chapters when book is found", async () => {
    const req = new NextRequest(`http://localhost:3000/api/books/${TEST_BOOK_ID}`, {
      method: "GET",
    });

    const res = await getBookDetails(req, { params: Promise.resolve({ id: TEST_BOOK_ID }) });
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.id).toBe(TEST_BOOK_ID);
    expect(data.chapters.length).toBe(1);
    expect(data.chapters[0].titleEn).toBe("Chapter 1 Test");
    expect(Array.isArray(data.chapters[0].paragraphs)).toBe(true);
    expect(data.chapters[0].paragraphs[0].text).toBe("Paragraph 1");
  });
});
