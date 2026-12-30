import type { Metadata, Viewport } from "next";
import { Cairo, Outfit } from "next/font/google";
import { ThemeProvider } from "@/components/shared/theme-provider";
import { ThemeColorSync } from "@/components/shared/theme-color-sync";
import { THEME_COLOR_PREPAINT_SCRIPT } from "@/lib/theme-color";
import { LOCALE_PREPAINT_SCRIPT } from "@/lib/locale-prepaint";
import { LanguageProvider } from "@/components/shared/language-context";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SmartSessionProvider } from "@/components/shared/smart-session-provider";
import { AuthModalProvider } from "@/components/shared/auth-modal-context";
import { LazyAuthModal } from "@/components/shared/lazy-auth-modal";
import { LazyToaster } from "@/components/shared/lazy-toaster";
import { AnalyticsProviders } from "@/components/shared/analytics-providers";
import {
  SITE_DESCRIPTION,
  SITE_KEYWORDS,
  SITE_NAME,
  buildSiteJsonLd,
  getSiteUrl,
  serializeJsonLd,
} from "@/lib/seo";
import "./globals.css";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: "variable",
  display: "swap",
  variable: "--font-cairo-loaded",
});

const outfit = Outfit({
  subsets: ["latin"],
  weight: "variable",
  display: "swap",
  variable: "--font-outfit-loaded",
});

const APP_URL = getSiteUrl();
const SITE_JSON_LD = buildSiteJsonLd(APP_URL);

// themeColor is intentionally omitted here because Next.js App Router remounts
// <Head> on every client-side navigation, which would reset dark mode back to
// white. THEME_COLOR_PREPAINT_SCRIPT + <ThemeColorSync /> manage it in document.head.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: {
    default: "ChunkMaster — Spaced Repetition for English | حفظ كلمات الإنجليزية بالتكرار المتباعد",
    template: "%s | ChunkMaster",
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [...SITE_KEYWORDS],
  authors: [{ name: SITE_NAME, url: APP_URL }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  category: "education",
  referrer: "origin-when-cross-origin",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  metadataBase: new URL(APP_URL),
  alternates: {
    types: {
      "application/rss+xml": "/feed.xml",
      "text/plain": [
        { title: "LLMs reference", url: "/llms.txt" },
        { title: "Full LLM reference", url: "/llms-full.txt" },
      ],
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: APP_URL,
    siteName: "ChunkMaster",
    title: "ChunkMaster — Spaced Repetition for Language Learners | حفظ كلمات الإنجليزية بالتكرار المتباعد",
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: "ChunkMaster — Spaced Repetition for Language Learners",
    description: SITE_DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  manifest: "/manifest.json?v=7",
  icons: {
    icon: [
      { url: "/icon.svg?v=7", type: "image/svg+xml" },
      { url: "/pwa/favicon-32x32.png?v=7", sizes: "32x32", type: "image/png" },
      { url: "/pwa/favicon-16x16.png?v=7", sizes: "16x16", type: "image/png" },
      { url: "/pwa/icon-192.png?v=7", sizes: "192x192", type: "image/png" },
    ],
    shortcut: [{ url: "/favicon.ico?v=7" }],
    apple: [
      { url: "/pwa/apple-touch-icon.png?v=7", sizes: "180x180", type: "image/png" },
    ],
  },
  appleWebApp: {
    capable: true,
    title: "Chunk",
    statusBarStyle: "default",
    startupImage: ["/pwa/splash-portrait.png?v=7"],
  },
  other: {
    "llms-txt": `${APP_URL}/llms.txt`,
    "llms-full": `${APP_URL}/llms-full.txt`,
  },
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
    other: process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION
      ? { "msvalidate.01": process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION }
      : undefined,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      dir="ltr"
      className={`h-full antialiased ${cairo.variable} ${outfit.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col bg-background text-foreground overflow-x-clip">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(SITE_JSON_LD) }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: THEME_COLOR_PREPAINT_SCRIPT,
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: LOCALE_PREPAINT_SCRIPT,
          }}
        />
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          disableTransitionOnChange
        >
          <ThemeColorSync />
          <SmartSessionProvider>
            <LanguageProvider defaultLocale="en">
              <AuthModalProvider>
                <TooltipProvider delayDuration={0}>
                  {children}
                </TooltipProvider>
                <LazyAuthModal />
              </AuthModalProvider>
            </LanguageProvider>
          </SmartSessionProvider>
        </ThemeProvider>
        <LazyToaster />
        <AnalyticsProviders />
      </body>
    </html>
  );
}
