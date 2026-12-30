"use client";

import { useEffect } from "react";
import Script from "next/script";
import { Analytics } from "@vercel/analytics/next";
import { captureUtmAttribution, isValidGaId } from "@/lib/analytics";

export function AnalyticsProviders() {
  const gaId = process.env.NEXT_PUBLIC_GA_ID?.trim();

  useEffect(() => {
    captureUtmAttribution();
  }, []);

  return (
    <>
      <Analytics />

      {isValidGaId(gaId) && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
            strategy="afterInteractive"
          />
          <Script id="ga4-init" strategy="afterInteractive">
            {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
window.gtag = gtag;
gtag('js', new Date());
gtag('config', ${JSON.stringify(gaId)});`}
          </Script>
        </>
      )}
    </>
  );
}
