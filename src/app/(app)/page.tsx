import type { Metadata } from "next";
import { HomeSeoHub } from "@/components/shared/home-seo-hub";
import { HomeStaticShell } from "./home-static-shell";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: {
    absolute:
      "ChunkMaster — Spaced Repetition for English | حفظ كلمات الإنجليزية بالتكرار المتباعد",
  },
  description:
    "Master English vocabulary with ChunkMaster — a premium spaced repetition flashcard app powered by FSRS. Access 3600+ essential words, CEFR levels A1–B2, animation shadowing, graded reading, and real-world pronunciation. احفظ الكلمات الإنجليزية بالتكرار المتباعد العلمي.",
  alternates: { canonical: "/" },
};

export default function AppIndexPage() {
  return (
    <>
      <HomeStaticShell />
      <HomeSeoHub variant="guest" locale="en" />
    </>
  );
}
