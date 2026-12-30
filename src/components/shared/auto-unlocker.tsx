"use client";

/**
 * Automatic background daily word unlocking is intentionally disabled.
 * Users unlock new batches manually on demand from /journey.
 */
export function AutoUnlocker({ isGuest = false }: { isGuest?: boolean }) {
  void isGuest;
  return null;
}
