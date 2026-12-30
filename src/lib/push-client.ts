"use client";

export type PushSubscribeOutcome =
  | { status: "subscribed"; subscription: PushSubscription }
  | { status: "denied" }
  | { status: "unsupported" }
  | { status: "ios_install_required" };

type NavigatorWithBadge = Navigator & {
  setAppBadge?: (contents?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
  standalone?: boolean;
};

let swRegistrationPromise: Promise<ServiceWorkerRegistration | null> | null = null;

/**
 * Checks whether the current browser exposes the Badging API (`setAppBadge`).
 */
export function isAppBadgeSupported(): boolean {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as NavigatorWithBadge;
  return typeof nav.setAppBadge === "function";
}

/**
 * Checks whether Service Workers, PushManager, and Notifications are available.
 */
export function isPushSupported(): boolean {
  if (typeof window === "undefined") return false;
  return (
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

/**
 * Detects whether the app is currently running as an installed standalone PWA.
 */
export function isStandalonePwa(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as NavigatorWithBadge;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    nav.standalone === true
  );
}

/**
 * Detects iOS / iPadOS browsers where Web Push requires Home Screen installation.
 */
export function isIosDevice(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  return /iPhone|iPad|iPod/i.test(ua);
}

/**
 * Converts a URL-safe base64 VAPID public key into a Uint8Array for PushManager.subscribe.
 */
export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Registers `/sw.js` once per session so push events and badge sync work smoothly.
 */
export async function registerPushServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }
  if (!swRegistrationPromise) {
    swRegistrationPromise = navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch(() => {
        swRegistrationPromise = null;
        return null;
      });
  }
  return swRegistrationPromise;
}

/**
 * Synchronizes the PWA home-screen / taskbar red badge with the live due-card count,
 * and asks the Service Worker to clear stale review notifications when count hits 0.
 */
export async function syncAppBadge(rawCount: number): Promise<void> {
  if (typeof navigator === "undefined") return;
  const count = Number.isFinite(rawCount) && rawCount > 0 ? Math.floor(rawCount) : 0;
  const nav = navigator as NavigatorWithBadge;

  try {
    if (count > 0 && typeof nav.setAppBadge === "function") {
      await nav.setAppBadge(count);
    } else if (count === 0 && typeof nav.clearAppBadge === "function") {
      await nav.clearAppBadge();
    }
  } catch {
    // Ignore unsupported platform/permission errors
  }

  if ("serviceWorker" in navigator) {
    try {
      const controller = navigator.serviceWorker.controller;
      if (controller) {
        controller.postMessage({ type: "SET_APP_BADGE", count });
        return;
      }
      const registration = await navigator.serviceWorker.getRegistration("/");
      const targetWorker =
        registration?.active ?? registration?.waiting ?? registration?.installing;
      targetWorker?.postMessage({ type: "SET_APP_BADGE", count });
    } catch {
      // Ignore SW messaging failures
    }
  }
}

/**
 * Returns the browser's current active PushSubscription, if any.
 */
export async function getCurrentPushSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null;
  try {
    const registration =
      (await navigator.serviceWorker.getRegistration("/")) ??
      (await registerPushServiceWorker());
    if (!registration) return null;
    return await registration.pushManager.getSubscription();
  } catch {
    return null;
  }
}

/**
 * Requests notification permission and subscribes the browser to Web Push.
 */
export async function subscribeBrowserToPush(
  vapidPublicKey: string
): Promise<PushSubscribeOutcome> {
  if (isIosDevice() && !isStandalonePwa()) {
    return { status: "ios_install_required" };
  }

  if (!isPushSupported()) {
    return { status: "unsupported" };
  }

  const permission =
    Notification.permission === "granted"
      ? "granted"
      : await Notification.requestPermission();

  if (permission !== "granted") {
    return { status: "denied" };
  }

  const registration =
    (await registerPushServiceWorker()) ?? (await navigator.serviceWorker.ready);
  if (!registration || !registration.pushManager) {
    return { status: "unsupported" };
  }

  const existing = await registration.pushManager.getSubscription();
  if (existing) {
    return { status: "subscribed", subscription: existing };
  }

  const applicationServerKey = urlBase64ToUint8Array(vapidPublicKey);
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey,
  });

  return { status: "subscribed", subscription };
}

/**
 * Unsubscribes the current browser PushSubscription and returns its endpoint (if any).
 */
export async function unsubscribeBrowserFromPush(): Promise<{ endpoint: string | null }> {
  const existing = await getCurrentPushSubscription();
  if (!existing) {
    return { endpoint: null };
  }
  const endpoint = existing.endpoint;
  try {
    await existing.unsubscribe();
  } catch {
    // Still return endpoint so server can clean up
  }
  return { endpoint };
}
