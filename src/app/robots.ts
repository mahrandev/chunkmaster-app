import type { MetadataRoute } from "next";
import {
  AI_SEARCH_USER_AGENTS,
  AI_TRAINING_USER_AGENTS,
  NON_INDEXABLE_PATHS,
  PUBLIC_LLM_REFERENCE_PATHS,
  getSiteUrl,
} from "@/lib/seo";

const STATIC_DICTIONARY_HUB_PATHS = [
  "/dictionary$",
  "/dictionary/topics/",
  "/dictionary/levels/",
  "/dictionary/books/",
  "/dictionary/letters/",
  "/dictionary/compare/",
] as const;

export default function robots(): MetadataRoute.Robots {
  const url = getSiteUrl();
  // Stop bots from crawling 5,200 dynamic /dictionary/[word] leaf routes (now Edge-redirected)
  // while keeping static hubs, blog guides, comparisons, and /llms*.txt open at 0 CPU.
  const allow = [...PUBLIC_LLM_REFERENCE_PATHS, ...STATIC_DICTIONARY_HUB_PATHS];
  const disallow = [...NON_INDEXABLE_PATHS, "/dictionary/"];

  const aiSearchAllow = [...PUBLIC_LLM_REFERENCE_PATHS, ...STATIC_DICTIONARY_HUB_PATHS];
  const aiSearchDisallow = [...NON_INDEXABLE_PATHS, "/dictionary/"];

  const aiTrainingAllow = [
    ...PUBLIC_LLM_REFERENCE_PATHS,
    "/dictionary/topics/",
    "/dictionary/levels/",
    "/dictionary/books/",
    "/dictionary/compare/",
  ];
  const aiTrainingDisallow = [...NON_INDEXABLE_PATHS, "/dictionary/"];

  return {
    rules: [
      {
        userAgent: "*",
        allow,
        disallow,
      },
      ...AI_SEARCH_USER_AGENTS.map((userAgent) => ({
        userAgent,
        allow: aiSearchAllow,
        disallow: aiSearchDisallow,
      })),
      ...AI_TRAINING_USER_AGENTS.map((userAgent) => ({
        userAgent,
        allow: aiTrainingAllow,
        disallow: aiTrainingDisallow,
      })),
    ],
    sitemap: `${url}/sitemap.xml`,
    host: url,
  };
}
