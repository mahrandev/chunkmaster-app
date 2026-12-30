import { afterEach, describe, expect, it } from "vitest";
import {
  getStaticMediaCdnBaseUrl,
  isStaticMediaCdnEnabled,
  resolveStaticMediaUrl,
} from "@/lib/media-cdn";

describe("media-cdn reversible URL resolver", () => {
  const originalEnabled = process.env.NEXT_PUBLIC_STATIC_MEDIA_CDN_ENABLED;
  const originalUrl = process.env.NEXT_PUBLIC_STATIC_MEDIA_CDN_URL;
  const originalAudioUrl = process.env.NEXT_PUBLIC_AUDIO_CDN_URL;

  afterEach(() => {
    process.env.NEXT_PUBLIC_STATIC_MEDIA_CDN_ENABLED = originalEnabled;
    process.env.NEXT_PUBLIC_STATIC_MEDIA_CDN_URL = originalUrl;
    process.env.NEXT_PUBLIC_AUDIO_CDN_URL = originalAudioUrl;
  });

  it("keeps placement on the app origin and uses the CDN for course media", () => {
    process.env.NEXT_PUBLIC_STATIC_MEDIA_CDN_ENABLED = "true";
    process.env.NEXT_PUBLIC_STATIC_MEDIA_CDN_URL = "https://cdn.example.com/";
    expect(resolveStaticMediaUrl("/audio/placement/clip.mp3")).toBe("/audio/placement/clip.mp3");
    for (const folder of ["listening", "reading", "podcasts"]) {
      const path = "/audio/" + folder + "/clip.mp3";
      expect(resolveStaticMediaUrl(path)).toBe("https://cdn.example.com" + path);
    }
  });

  it("defaults to local paths when feature flag is off", () => {
    expect(
      isStaticMediaCdnEnabled({
        NEXT_PUBLIC_STATIC_MEDIA_CDN_ENABLED: "false",
        NEXT_PUBLIC_STATIC_MEDIA_CDN_URL: "https://chunkmaster-audio.pages.dev",
      })
    ).toBe(false);
    expect(
      resolveStaticMediaUrl("/audio/listening/a1-listening-01.mp3", {
        enabled: false,
        baseUrl: "https://chunkmaster-audio.pages.dev",
      })
    ).toBe("/audio/listening/a1-listening-01.mp3");
  });

  it("rewrites only /audio/ and /covers/ when enabled with HTTPS base", () => {
    expect(
      resolveStaticMediaUrl("/audio/listening/a1-listening-01.mp3", {
        enabled: true,
        baseUrl: "https://chunkmaster-audio.pages.dev/",
      })
    ).toBe("https://chunkmaster-audio.pages.dev/audio/listening/a1-listening-01.mp3");

    expect(
      resolveStaticMediaUrl("/covers/alice.jpg", {
        enabled: true,
        baseUrl: "https://chunkmaster-audio.pages.dev",
      })
    ).toBe("https://chunkmaster-audio.pages.dev/covers/alice.jpg");

    expect(
      resolveStaticMediaUrl("/api/tts", {
        enabled: true,
        baseUrl: "https://chunkmaster-audio.pages.dev",
      })
    ).toBe("/api/tts");
  });

  it("rejects non-HTTPS or credentialed CDN base URLs", () => {
    expect(
      getStaticMediaCdnBaseUrl({
        NEXT_PUBLIC_STATIC_MEDIA_CDN_ENABLED: "true",
        NEXT_PUBLIC_STATIC_MEDIA_CDN_URL: "http://insecure.example.com",
      })
    ).toBeNull();
    expect(
      getStaticMediaCdnBaseUrl({
        NEXT_PUBLIC_STATIC_MEDIA_CDN_ENABLED: "true",
        NEXT_PUBLIC_STATIC_MEDIA_CDN_URL: "https://user:pass@cdn.example.com",
      })
    ).toBeNull();
    expect(
      resolveStaticMediaUrl("https://other-cdn.example.com/a.mp3", {
        enabled: true,
        baseUrl: "https://chunkmaster-audio.pages.dev",
      })
    ).toBe("https://other-cdn.example.com/a.mp3");
  });
});
