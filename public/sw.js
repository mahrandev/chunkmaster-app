// ChunkMaster Service Worker — Web Push, App Icon Badge Sync & Immutable Static Cache
// Only caches immutable/versioned static assets; never intercepts HTML navigations,
// API calls, RSC payloads, or HTTP Range requests (keeps audio seeking flawless).

const STATIC_CACHE_PREFIX = "chunkmaster-static-";
const STATIC_CACHE_NAME = `${STATIC_CACHE_PREFIX}v3`;
const CDN_COVERS_ORIGIN = "https://chunkmaster-audio.pages.dev";
const STATIC_CACHE_PREFIXES = [
  "/_next/static/",
  "/avatars/",
  "/covers/",
  "/pwa/",
  "/audio/listening/",
  "/audio/placement/",
];

function isCacheableStaticRequest(request) {
  if (request.method !== "GET") return false;
  if (request.mode === "navigate") return false;
  if (request.headers.has("range")) return false;

  const url = new URL(request.url);
  // Cache immutable cover images from our Cloudflare Pages CDN (never intercept audio or Range).
  if (url.origin === CDN_COVERS_ORIGIN && url.pathname.startsWith("/covers/")) {
    return true;
  }
  if (url.origin !== self.location.origin) return false;
  const isLocalDevHost =
    url.hostname === "localhost" ||
    url.hostname === "127.0.0.1" ||
    url.hostname === "[::1]";
  if (isLocalDevHost && url.pathname.startsWith("/_next/static/")) return false;
  if (url.pathname === "/sw.js" || url.pathname === "/manifest.json") return false;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/_next/data/")) return false;
  if (url.searchParams.has("_rsc")) return false;

  return STATIC_CACHE_PREFIXES.some((prefix) => url.pathname.startsWith(prefix));
}

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      if (typeof self.caches?.keys === "function") {
        const keys = await self.caches.keys();
        await Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith(STATIC_CACHE_PREFIX) && key !== STATIC_CACHE_NAME
            )
            .map((key) => self.caches.delete(key))
        );
      }
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (!isCacheableStaticRequest(request)) return;

  event.respondWith(
    (async () => {
      const cache = await self.caches.open(STATIC_CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) {
        return cached;
      }

      const response = await fetch(request);
      if (
        response &&
        response.ok &&
        response.status === 200 &&
        (response.type === "basic" || response.type === "cors")
      ) {
        await cache.put(request, response.clone());
      }
      return response;
    })()
  );
});

async function updateAppIconBadge(rawCount) {
  const count = Number(rawCount);
  const safeCount = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;

  try {
    if (safeCount > 0 && typeof self.navigator?.setAppBadge === "function") {
      await self.navigator.setAppBadge(safeCount);
    } else if (safeCount === 0 && typeof self.navigator?.clearAppBadge === "function") {
      await self.navigator.clearAppBadge();
    }
  } catch {
    // Ignore unsupported platform/permission errors gracefully
  }

  if (safeCount === 0 && typeof self.registration?.getNotifications === "function") {
    try {
      const notifications = await self.registration.getNotifications({
        tag: "chunkmaster-due-review",
      });
      for (const notification of notifications) {
        notification.close();
      }
    } catch {
      // Ignore notification cleanup errors
    }
  }
}

self.addEventListener("push", (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      try {
        payload = { body: event.data.text() };
      } catch {
        payload = {};
      }
    }
  }

  const title = typeof payload.title === "string" && payload.title.trim()
    ? payload.title.trim()
    : "ChunkMaster";
  const body = typeof payload.body === "string" && payload.body.trim()
    ? payload.body.trim()
    : "You have flashcards due for FSRS review today.";
  const badgeCount = Number.isFinite(Number(payload.badgeCount))
    ? Math.max(0, Math.floor(Number(payload.badgeCount)))
    : 1;
  const rawUrl = typeof payload.url === "string" ? payload.url : "/study";
  const url = rawUrl.startsWith("/") && !rawUrl.startsWith("//") ? rawUrl : "/study";
  const tag = typeof payload.tag === "string" && payload.tag.trim()
    ? payload.tag.trim()
    : "chunkmaster-due-review";
  const lang = typeof payload.lang === "string" ? payload.lang : "en";

  event.waitUntil(
    Promise.all([
      updateAppIconBadge(badgeCount),
      self.registration.showNotification(title, {
        body,
        icon: "/pwa/icon-192.png?v=7",
        badge: "/pwa/favicon-32x32.png?v=7",
        tag,
        renotify: true,
        lang,
        data: { url, badgeCount },
      }),
    ])
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const rawUrl = event.notification?.data?.url;
  const targetPath =
    typeof rawUrl === "string" && rawUrl.startsWith("/") && !rawUrl.startsWith("//")
      ? rawUrl
      : "/study";

  event.waitUntil(
    (async () => {
      const targetUrl = new URL(targetPath, self.location.origin).href;
      const clientList = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });

      for (const client of clientList) {
        if (client.url.startsWith(self.location.origin) && "focus" in client) {
          await client.focus();
          if ("navigate" in client && typeof client.navigate === "function") {
            try {
              await client.navigate(targetUrl);
            } catch {
              // Fallback if client cannot navigate
            }
          }
          return;
        }
      }

      if (self.clients.openWindow) {
        await self.clients.openWindow(targetUrl);
      }
    })()
  );
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || typeof data !== "object") return;

  if (data.type === "SET_APP_BADGE") {
    event.waitUntil(updateAppIconBadge(data.count));
  }
});
