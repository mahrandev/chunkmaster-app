import type { Metadata } from "next";
import { WhatsNewClient } from "./whats-new-client";

export const metadata: Metadata = {
  title: "What's New — Release Notes & Changelog",
  description:
    "Explore the latest ChunkMaster releases, including FSRS spaced repetition upgrades, Gemini Neural TTS, Reverse Recall, Rescue Mode, Legal English, and dictionary features.",
  alternates: {
    canonical: "/whats-new",
  },
};

export default function WhatsNewPage() {
  return <WhatsNewClient />;
}
