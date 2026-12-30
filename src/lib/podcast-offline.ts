const OFFLINE_CACHE_NAME = "chunkmaster-podcasts-offline-v1";

export function isOfflineCacheSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "caches" in window &&
    typeof window.caches?.open === "function" &&
    typeof URL !== "undefined" &&
    typeof URL.createObjectURL === "function"
  );
}

export async function isPodcastCachedOffline(audioUrl: string): Promise<boolean> {
  if (!audioUrl || !isOfflineCacheSupported()) return false;
  try {
    const cache = await window.caches.open(OFFLINE_CACHE_NAME);
    const match = await cache.match(audioUrl);
    return Boolean(match);
  } catch {
    return false;
  }
}

export async function getOfflinePodcastBlobUrl(audioUrl: string): Promise<string | null> {
  if (!audioUrl || !isOfflineCacheSupported()) return null;
  try {
    const cache = await window.caches.open(OFFLINE_CACHE_NAME);
    const match = await cache.match(audioUrl);
    if (!match) return null;
    const blob = await match.blob();
    if (blob.size === 0) return null;
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export async function cachePodcastOffline(
  audioUrl: string,
  onProgress?: (percent: number) => void
): Promise<boolean> {
  if (!audioUrl || !isOfflineCacheSupported()) return false;
  try {
    const isSameOrigin =
      typeof window !== "undefined" &&
      new URL(audioUrl, window.location.origin).origin === window.location.origin;
    const response = await fetch(audioUrl, {
      credentials: isSameOrigin ? "same-origin" : "omit",
    });
    if (!response.ok) return false;

    const contentLengthHeader = response.headers.get("content-length");
    const totalBytes = contentLengthHeader ? Number(contentLengthHeader) : 0;
    const contentType = response.headers.get("content-type") || "audio/mp4";

    let blob: Blob;
    if (response.body && typeof response.body.getReader === "function") {
      const reader = response.body.getReader();
      const chunks: Uint8Array<ArrayBuffer>[] = [];
      let received = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          const copy = new Uint8Array(new ArrayBuffer(value.byteLength));
          copy.set(value);
          chunks.push(copy);
          received += value.byteLength;
          if (onProgress && totalBytes > 0) {
            onProgress(Math.min(99, Math.round((received / totalBytes) * 100)));
          }
        }
      }
      blob = new Blob(chunks, { type: contentType });
    } else {
      blob = await response.blob();
    }

    if (blob.size === 0) return false;

    const cache = await window.caches.open(OFFLINE_CACHE_NAME);
    await cache.put(
      audioUrl,
      new Response(blob, {
        status: 200,
        headers: {
          "Content-Type": contentType,
          "Content-Length": String(blob.size),
        },
      })
    );
    onProgress?.(100);
    return true;
  } catch {
    return false;
  }
}

export async function removeOfflinePodcast(audioUrl: string): Promise<void> {
  if (!audioUrl || !isOfflineCacheSupported()) return;
  try {
    const cache = await window.caches.open(OFFLINE_CACHE_NAME);
    await cache.delete(audioUrl);
  } catch {
    // Ignore cache deletion errors
  }
}

export async function triggerPodcastFileDownload(
  audioUrl: string,
  filename: string
): Promise<void> {
  if (typeof document === "undefined" || !audioUrl) return;

  const safeFilename = filename || "chunkmaster-podcast.m4a";

  // Prefer the offline cache copy so users who already cached spend 0 KB extra
  const cachedBlobUrl = await getOfflinePodcastBlobUrl(audioUrl);
  if (cachedBlobUrl) {
    const anchor = document.createElement("a");
    anchor.href = cachedBlobUrl;
    anchor.download = safeFilename;
    anchor.rel = "noopener";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(cachedBlobUrl), 2_000);
    return;
  }

  const isCrossOrigin =
    new URL(audioUrl, window.location.origin).origin !== window.location.origin;

  if (isCrossOrigin) {
    try {
      const response = await fetch(audioUrl, { credentials: "omit" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = blobUrl;
      anchor.download = safeFilename;
      anchor.rel = "noopener";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 2_000);
      return;
    } catch {
      const anchor = document.createElement("a");
      anchor.href = audioUrl;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      return;
    }
  }

  const anchor = document.createElement("a");
  anchor.href = audioUrl;
  anchor.download = safeFilename;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}
