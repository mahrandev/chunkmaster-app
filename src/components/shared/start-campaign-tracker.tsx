"use client";

import { useEffect, useRef } from "react";
import { trackEvent } from "@/lib/analytics";

/**
 * Fires a single anonymous landing-page campaign view event when UTM parameters are present.
 * Never reads or sends cookies, account data, or any PII.
 */
export function StartCampaignTracker() {
  const firedRef = useRef(false);

  useEffect(() => {
    if (firedRef.current || typeof window === "undefined") return;
    firedRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const utmSource = params.get("utm_source")?.slice(0, 64);
    const utmMedium = params.get("utm_medium")?.slice(0, 64);
    const utmCampaign = params.get("utm_campaign")?.slice(0, 64);
    if (!utmSource && !utmCampaign) return;
    trackEvent("landing_start_view", {
      ...(utmSource ? { utm_source: utmSource } : {}),
      ...(utmMedium ? { utm_medium: utmMedium } : {}),
      ...(utmCampaign ? { utm_campaign: utmCampaign } : {}),
    });
  }, []);

  return null;
}
