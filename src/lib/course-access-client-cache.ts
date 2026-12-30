"use client";

import type { CurriculumLevel } from "@/data/curriculum-levels";

export interface CourseAccessProgressItem {
  itemId: string;
  itemType: "BOOK" | "STORY" | "ARTICLE";
  chapterIndex: number;
  paragraphIndex: number;
  progressPercentage: number;
  maxProgressPercentage: number;
  updatedAt: string;
}

export interface CourseAccessPayload {
  maxUnlockedLevel: CurriculumLevel;
  activeLevel: CurriculumLevel;
  isStaff?: boolean;
  completedVocabUnits: string[];
  completedListeningIds: string[];
  completedShadowingIds: string[];
  readingProgress: CourseAccessProgressItem[];
}

const CACHE_KEY_PREFIX = "cm_course_access:";
const CACHE_TTL_MS = 60_000;

const memCache = new Map<string, { data: CourseAccessPayload; expiresAt: number }>();
let inflight: { userId: string; promise: Promise<CourseAccessPayload | null> } | null = null;

function readSessionCache(userId: string): CourseAccessPayload | null {
  const mem = memCache.get(userId);
  if (mem && Date.now() < mem.expiresAt) return mem.data;
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(`${CACHE_KEY_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      data?: CourseAccessPayload;
      expiresAt?: number;
    } | null;
    if (!parsed?.data || typeof parsed.expiresAt !== "number" || Date.now() >= parsed.expiresAt) {
      window.sessionStorage.removeItem(`${CACHE_KEY_PREFIX}${userId}`);
      return null;
    }
    memCache.set(userId, { data: parsed.data, expiresAt: parsed.expiresAt });
    return parsed.data;
  } catch {
    return null;
  }
}

function writeSessionCache(userId: string, data: CourseAccessPayload): void {
  const entry = { data, expiresAt: Date.now() + CACHE_TTL_MS };
  memCache.set(userId, entry);
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(`${CACHE_KEY_PREFIX}${userId}`, JSON.stringify(entry));
  } catch {
    // Ignore storage errors
  }
}

export function clearCourseAccessCache(userId?: string): void {
  if (userId) {
    memCache.delete(userId);
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.removeItem(`${CACHE_KEY_PREFIX}${userId}`);
      } catch {}
    }
    return;
  }
  memCache.clear();
}

export async function fetchCourseAccess(
  userId: string,
  forceRefresh = false
): Promise<CourseAccessPayload | null> {
  if (!userId) return null;
  if (!forceRefresh) {
    const cached = readSessionCache(userId);
    if (cached) return cached;
    if (inflight?.userId === userId) return inflight.promise;
  }

  const promise = fetch("/api/user/course-access", { cache: "no-store" })
    .then(async (res) => {
      if (!res.ok) return null;
      const json = (await res.json()) as CourseAccessPayload;
      if (!json || typeof json !== "object") return null;
      writeSessionCache(userId, json);
      return json;
    })
    .catch(() => null)
    .finally(() => {
      if (inflight?.userId === userId && inflight.promise === promise) {
        inflight = null;
      }
    });

  inflight = { userId, promise };
  return promise;
}
