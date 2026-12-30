import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      { protocol: "https", hostname: "avatars.githubusercontent.com" },
      { protocol: "https", hostname: "i.ytimg.com" },
      { protocol: "https", hostname: "chunkmaster-audio.pages.dev" },
    ],
  },
  async redirects() {
    return [
      {
        source: "/dashboard",
        destination: "/",
        permanent: true,
      },
      {
        source: "/register",
        destination: "/login",
        permanent: true,
      },
      {
        source: "/sitemap",
        destination: "/sitemap.xml",
        permanent: true,
      },
      {
        source: "/practice",
        destination: "/practice/shadowing",
        permanent: true,
      },
      {
        source: "/dictionary/levels/c1",
        destination: "/dictionary/levels/b2",
        permanent: true,
      },
      // Redirect individual /dictionary/:word leaf pages at the Edge (0 ISR Writes / 0 Function CPU)
      // while preserving all static dictionary hub routes (levels, books, letters, topics, compare).
      {
        source: "/dictionary/:word((?!levels$|books$|letters$|topics$|compare$)[^/]+)",
        destination: "/dictionary?q=:word",
        permanent: false,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
      {
        source: "/manifest.json",
        headers: [
          { key: "Cache-Control", value: "public, max-age=3600, must-revalidate" },
        ],
      },
      {
        source: "/favicon.ico",
        headers: [
          { key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=86400" },
        ],
      },
      {
        source: "/icon.svg",
        headers: [
          { key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=86400" },
        ],
      },
      {
        source: "/pwa/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=86400" },
        ],
      },
      {
        source: "/avatars/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=86400" },
        ],
      },
      {
        source: "/audio/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=2592000" },
        ],
      },
      {
        source: "/covers/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=2592000" },
        ],
      },
      {
        source: "/(.*)",
        headers: (() => {
          const isProd = process.env.NODE_ENV === "production";
          const cspDirectives = [
            "default-src 'self'",
            "base-uri 'self'",
            "form-action 'self' https://accounts.google.com",
            "frame-ancestors 'none'",
            "object-src 'none'",
            "script-src 'self' 'unsafe-inline' https://www.youtube.com https://s.ytimg.com https://www.googletagmanager.com https://va.vercel-scripts.com https://youglish.com",
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data: blob: https:",
            "font-src 'self' data:",
            "media-src 'self' data: blob: https:",
            "connect-src 'self' https: wss:",
            "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://youglish.com",
            "worker-src 'self' blob:",
            ...(isProd ? ["upgrade-insecure-requests"] : []),
          ];

          return [
            { key: "X-Content-Type-Options", value: "nosniff" },
            { key: "X-Frame-Options", value: "DENY" },
            { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
            { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self)" },
            { key: "Content-Security-Policy", value: cspDirectives.join("; ") },
            ...(isProd
              ? [
                  {
                    key: "Strict-Transport-Security",
                    value: "max-age=31536000; includeSubDomains",
                  },
                ]
              : []),
          ];
        })(),
      },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  silent: true,
});
