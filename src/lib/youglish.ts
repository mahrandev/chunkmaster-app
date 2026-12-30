/**
 * YouGlish Widget API Utility
 * Manages script loading, widget creation, and cleanup.
 */

const WIDGET_SCRIPT_URL = "https://youglish.com/public/emb/widget.js";

let scriptLoading = false;
let loadPromise: Promise<void> | null = null;

interface YouGlishWidget {
  fetch: (query: string, language: string, accent?: string) => void;
}

interface YouGlishApi {
  Widget: new (
    containerId: string,
    options: {
      width: number | null;
      components: number;
      autoStart: number;
      videoQuality: string;
      events: {
        onFetchDone: (event: unknown) => void;
        onVideoChange: () => void;
        onCaptionConsumed: () => void;
      };
    }
  ) => YouGlishWidget;
}

declare global {
  interface Window {
    YG?: YouGlishApi;
    onYouglishAPIReady?: () => void;
  }
}

/**
 * Helper to detect mobile devices.
 */
export function isMobileDevice(): boolean {
  if (typeof window === "undefined") return false;
  return (
    "ontouchstart" in window ||
    (navigator.maxTouchPoints !== undefined && navigator.maxTouchPoints > 0) ||
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
  );
}

/**
 * Loads the YouGlish widget script (idempotent).
 * Returns a Promise that resolves when the API is ready.
 */
export function loadYouGlishScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.resolve();
  }

  // Handle both scriptLoaded variable and existence of window.YG directly (robust against HMR)
  if (window.YG) {
    scriptLoading = false;
    return Promise.resolve();
  }

  if (scriptLoading && loadPromise) {
    return loadPromise;
  }

  scriptLoading = true;

  loadPromise = new Promise<void>((resolve, reject) => {
    // Set up the global callback that YouGlish expects
    window.onYouglishAPIReady = () => {
      scriptLoading = false;
      resolve();
    };

    const tag = document.createElement("script");
    tag.src = WIDGET_SCRIPT_URL;
    tag.async = true;
    tag.onerror = () => {
      scriptLoading = false;
      loadPromise = null;
      reject(new Error("Failed to load YouGlish widget script"));
    };

    const firstScript = document.getElementsByTagName("script")[0];
    if (firstScript && firstScript.parentNode) {
      firstScript.parentNode.insertBefore(tag, firstScript);
    } else {
      document.head.appendChild(tag);
    }
  });

  return loadPromise;
}

/**
 * Creates a YouGlish widget in the given container.
 */
export function createYouGlishWidget(
  containerId: string,
  query: string,
  options: {
    width?: number;
    showSearch?: boolean;
    accent?: string;
    onFetchDone?: (event: unknown) => void;
    onVideoChange?: () => void;
    onCaptionConsumed?: () => void;
  } = {}
): YouGlishWidget {
  if (typeof window === "undefined" || !window.YG) {
    throw new Error("YouGlish API not loaded. Call loadYouGlishScript() first.");
  }

  // Component IDs (bitmask):
  // 1  = Search box
  // 8  = Caption
  // 16 = Speed controls
  // 64 = Control Buttons
  let components = 8 + 16 + 64; // Caption + Speed + Controls = 88
  if (options.showSearch) {
    components += 1; // Add search box = 89
  }

  const isMobile = isMobileDevice();
  const autoStart = isMobile ? 0 : 1;
  const videoQuality = isMobile ? "small" : "default";

  const widget = new window.YG.Widget(containerId, {
    width: options.width || null, // null = expand to container
    components,
    autoStart,
    videoQuality,
    events: {
      onFetchDone: options.onFetchDone || (() => {}),
      onVideoChange: options.onVideoChange || (() => {}),
      onCaptionConsumed: options.onCaptionConsumed || (() => {}),
    },
  });

  // Trigger the search
  widget.fetch(query, "english", options.accent || undefined);

  return widget;
}

/**
 * Destroys a widget by clearing its container DOM.
 */
export function destroyWidget(containerId: string) {
  if (typeof window === "undefined") return;
  const container = document.getElementById(containerId);
  if (container) {
    container.innerHTML = "";
  }
}
