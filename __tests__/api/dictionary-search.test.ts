import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/dictionary/search/route";

interface DictionarySearchHit {
  word: string;
  meaning: string;
  meaningAr?: string;
  href: string;
  categoryLabel: string;
  source: string;
}

describe("GET /api/dictionary/search", () => {
  it("returns 200 { results: [] } when q is shorter than 2 characters", async () => {

    const emptyRes = await GET(
      new NextRequest("http://localhost:3000/api/dictionary/search?q=")
    );
    expect(emptyRes.status).toBe(200);
    expect(await emptyRes.json()).toEqual({ results: [] });

    const singleCharRes = await GET(
      new NextRequest("http://localhost:3000/api/dictionary/search?q=a")
    );
    expect(singleCharRes.status).toBe(200);
    expect(await singleCharRes.json()).toEqual({ results: [] });

    const whitespaceRes = await GET(
      new NextRequest("http://localhost:3000/api/dictionary/search?q=%20a%20")
    );
    expect(whitespaceRes.status).toBe(200);
    expect(await whitespaceRes.json()).toEqual({ results: [] });
  });

  it("returns matching essential word for ?q=abandon with required fields", async () => {

    const res = await GET(
      new NextRequest("http://localhost:3000/api/dictionary/search?q=abandon")
    );
    const json = (await res.json()) as { results: DictionarySearchHit[] };

    expect(res.status).toBe(200);
    const match = json.results.find(
      (item) => item.word.toLowerCase() === "abandon"
    );
    expect(match).toBeDefined();
    expect(match).toMatchObject({
      word: "abandon",
      href: "/dictionary/abandon",
    });
    expect(typeof match?.meaning).toBe("string");
    expect((match?.meaning ?? "").length).toBeGreaterThan(0);
    expect(typeof match?.meaningAr).toBe("string");
    expect((match?.meaningAr ?? "").length).toBeGreaterThan(0);
    expect(typeof match?.categoryLabel).toBe("string");
    expect((match?.categoryLabel ?? "").length).toBeGreaterThan(0);
    expect(typeof match?.source).toBe("string");
    expect((match?.source ?? "").length).toBeGreaterThan(0);
  });

  it("returns specialized Legal entry cleanly for ?q=breach%20of%20contract", async () => {

    const res = await GET(
      new NextRequest(
        "http://localhost:3000/api/dictionary/search?q=breach%20of%20contract"
      )
    );
    const json = (await res.json()) as { results: DictionarySearchHit[] };

    expect(res.status).toBe(200);
    const match = json.results.find(
      (item) => item.word.toLowerCase() === "breach of contract"
    );
    expect(match).toBeDefined();
    expect(match?.href).toBe("/dictionary/breach%20of%20contract");
    expect(match?.categoryLabel).toMatch(/legal/i);
    expect(match?.source).toMatch(/legal/i);
    expect(match?.meaning).toBeTruthy();
    expect(match?.meaningAr).toContain("العقد");
  });

  it("finds matching Arabic entries for ?q=العقد", async () => {

    const res = await GET(
      new NextRequest(
        `http://localhost:3000/api/dictionary/search?q=${encodeURIComponent("العقد")}`
      )
    );
    const json = (await res.json()) as { results: DictionarySearchHit[] };

    expect(res.status).toBe(200);
    expect(json.results.length).toBeGreaterThan(0);
    expect(
      json.results.some(
        (item) =>
          item.word.toLowerCase() === "breach of contract" ||
          (item.meaningAr ?? "").includes("العقد")
      )
    ).toBe(true);
  });

  it("caps results at <= 20 entries for broad queries", async () => {

    const res = await GET(
      new NextRequest("http://localhost:3000/api/dictionary/search?q=in")
    );
    const json = (await res.json()) as { results: DictionarySearchHit[] };

    expect(res.status).toBe(200);
    expect(json.results.length).toBeGreaterThan(0);
    expect(json.results.length).toBeLessThanOrEqual(20);
  });

  it("excludes retired Oxford/CEFR wordlist entries (e.g. about) and returns only curated book words", async () => {
    const res = await GET(
      new NextRequest("http://localhost:3000/api/dictionary/search?q=about")
    );
    const json = (await res.json()) as { results: DictionarySearchHit[] };

    expect(res.status).toBe(200);
    expect(
      json.results.some((item) => item.word.toLowerCase() === "about")
    ).toBe(false);
    expect(
      json.results.every(
        (item) =>
          !/^CEFR\s/i.test(item.categoryLabel) &&
          !/Oxford Wordlist/i.test(item.source)
      )
    ).toBe(true);
  });
});
