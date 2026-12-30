import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const VALID_WAV_DATA_URL =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

describe("splitTextForTts", () => {
  it("returns empty array for blank or whitespace-only strings", async () => {
    const { splitTextForTts } = await import("@/lib/tts");
    expect(splitTextForTts("")).toEqual([]);
    expect(splitTextForTts("   \n\t  ")).toEqual([]);
  });

  it("keeps short text in a single segment", async () => {
    const { splitTextForTts } = await import("@/lib/tts");
    const sample = "Learning vocabulary in context builds real fluency.";
    expect(splitTextForTts(sample, 450)).toEqual([sample]);
  });

  it("splits a >1,000-char multi-paragraph chapter cleanly under 450 chars per segment", async () => {
    const { splitTextForTts } = await import("@/lib/tts");
    const paragraph1 =
      "In the heart of the bustling legal district, every contract clause matters. " +
      "Careful readers examine definitions, obligations, and remedies before signing any agreement. " +
      "Precision in wording prevents costly disputes years later. " +
      "When teams communicate clearly across borders, shared expectations keep partnerships strong and productive. " +
      "Daily reading practice trains your eye to spot subtle idioms and formal expressions right away.";

    const paragraph2 =
      "During the evening seminar, the senior counsel walked through three real case studies. " +
      "First, she explained how liability caps work under commercial law. " +
      "Second, she highlighted common misunderstandings around force majeure events. " +
      "Finally, everyone practiced summarizing lengthy provisions in clear, natural English sentences that clients could grasp at a glance.";

    const chapterText = `${paragraph1}\n\n${paragraph2}\n\n${paragraph1}`;
    expect(chapterText.length).toBeGreaterThan(1000);

    const segments = splitTextForTts(chapterText, 450);
    expect(segments.length).toBeGreaterThanOrEqual(3);
    for (const seg of segments) {
      expect(seg.length).toBeGreaterThan(0);
      expect(seg.length).toBeLessThanOrEqual(450);
    }

    // Ensure no words were dropped when rejoining
    const normalizedOriginal = chapterText.replace(/\s+/g, " ").trim();
    const normalizedJoined = segments.join(" ").replace(/\s+/g, " ").trim();
    expect(normalizedJoined).toBe(normalizedOriginal);
  });

  it("splits single oversized sentences and unspaced tokens strictly within maxLength", async () => {
    const { splitTextForTts } = await import("@/lib/tts");
    const longSentence = Array.from({ length: 40 }, (_, i) => `word${i}`).join(" ");
    const segs = splitTextForTts(longSentence, 120);
    expect(segs.length).toBeGreaterThan(1);
    for (const s of segs) {
      expect(s.length).toBeLessThanOrEqual(120);
    }

    const giantToken = "a".repeat(250);
    const tokenSegs = splitTextForTts(giantToken, 100);
    expect(tokenSegs).toEqual(["a".repeat(100), "a".repeat(100), "a".repeat(50)]);
  });
});

describe("buildChapterTtsSegments", () => {
  it("skips blank paragraphs and maps segments sequentially with owning paragraphIndex", async () => {
    const { buildChapterTtsSegments } = await import("@/lib/tts");
    const longPara = Array.from({ length: 12 }, (_, i) => `Sentence number ${i} in paragraph two.`).join(" ");
    const segs = buildChapterTtsSegments(
      [
        { index: 0, text: "First paragraph." },
        { index: 1, text: "   " },
        { index: 2, text: longPara },
      ],
      120
    );

    expect(segs.length).toBeGreaterThan(2);
    expect(segs[0]).toEqual({
      segmentIndex: 0,
      paragraphIndex: 0,
      text: "First paragraph.",
    });
    expect(segs.every((s, idx) => s.segmentIndex === idx)).toBe(true);
    expect(segs.slice(1).every((s) => s.paragraphIndex === 2)).toBe(true);
  });
});

describe("speak and voice gender propagation", () => {
  const storage = new Map<string, string>();
  let fetchMock: ReturnType<typeof vi.fn>;
  let lastAudioInstance: {
    currentTime: number;
    duration: number;
    paused: boolean;
    ended: boolean;
    triggerEnded: () => void;
  } | null = null;
  let manualAudioEnd = false;

  beforeEach(() => {
    vi.resetModules();
    storage.clear();
    lastAudioInstance = null;
    manualAudioEnd = false;

    fetchMock = vi.fn(async () => {
      return {
        ok: true,
        json: async () => ({ audioDataUrl: VALID_WAV_DATA_URL }),
      } as unknown as Response;
    });

    class MockAudio {
      src = "";
      muted = false;
      preload = "";
      playbackRate = 1;
      preservesPitch = true;
      currentTime = 0;
      duration = 12;
      paused = true;
      ended = false;
      onplay: (() => void) | null = null;
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;

      setAttribute = vi.fn();
      pause = vi.fn(() => {
        this.paused = true;
      });

      triggerEnded = () => {
        this.ended = true;
        this.paused = true;
        this.onended?.();
      };

      play(): Promise<void> {
        if (!this.muted) {
          setLastAudio(this);
          this.paused = false;
          this.ended = false;
          queueMicrotask(() => {
            this.onplay?.();
            if (!manualAudioEnd) {
              setTimeout(() => {
                if (!this.paused) {
                  this.triggerEnded();
                }
              }, 0);
            }
          });
        }
        return Promise.resolve();
      }
    }

    function setLastAudio(inst: MockAudio) {
      lastAudioInstance = inst;
    }

    const mockWindow = {
      localStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, val: string) => {
          storage.set(key, val);
        },
        removeItem: (key: string) => {
          storage.delete(key);
        },
      },
      dispatchEvent: vi.fn(),
    };

    vi.stubGlobal("window", mockWindow);
    vi.stubGlobal("localStorage", mockWindow.localStorage);
    vi.stubGlobal("Audio", MockAudio);
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("splits long chapter text into <=200 char /api/tts requests, honors male/female voiceGender, prefetches next segment, and fires onStart/onEnd once", async () => {
    const { speak, setTtsVoiceGender, TTS_SEGMENT_MAX_CHARS } = await import("@/lib/tts");
    expect(TTS_SEGMENT_MAX_CHARS).toBe(200);

    const longText = [
      "Sentence one introduces an important legal concept cleanly.",
      "Sentence two adds further context for everyday readers practicing listening.",
      "Sentence three builds natural rhythm across longer passages of prose.",
      "Sentence four helps verify multi-segment streaming without exceeding character limits.",
      "Sentence five rounds out the first section with clear phrasing.",
      "Sentence six ensures a second neural segment is definitely created for playback.",
      "Sentence seven checks that lookahead prefetch avoids duplicate API requests.",
      "Sentence eight confirms seamless sequential completion at the end of playback.",
    ].join(" ");
    expect(longText.length).toBeGreaterThan(200);

    setTtsVoiceGender("female");
    const onStart = vi.fn();
    const onEnd = vi.fn();

    await speak(longText, "en-US", { onStart, onEnd });

    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(2);

    for (const call of fetchMock.mock.calls) {
      const [url, init] = call as [string, RequestInit];
      expect(url).toBe("/api/tts");
      const parsed = JSON.parse(String(init.body)) as {
        text: string;
        voiceGender: string;
        lang: string;
      };
      expect(parsed.text.length).toBeLessThanOrEqual(200);
      expect(parsed.voiceGender).toBe("female");
      expect(parsed.lang).toBe("en-US");
    }

    // Switching to male immediately propagates on subsequent requests
    fetchMock.mockClear();
    setTtsVoiceGender("male");
    const onStartMale = vi.fn();
    const onEndMale = vi.fn();
    await speak("A brand new male sentence for voice check.", "en-US", {
      onStart: onStartMale,
      onEnd: onEndMale,
    });

    expect(onStartMale).toHaveBeenCalledTimes(1);
    expect(onEndMale).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const maleBody = JSON.parse(String(fetchMock.mock.calls[0][1].body)) as {
      voiceGender: string;
    };
    expect(maleBody.voiceGender).toBe("male");
  });

  it("supports pauseSpeaking, resumeSpeaking, seekSpeakingBy, startSegmentIndex, onSegmentChange, and onInterrupted cleanly", async () => {
    const {
      speak,
      stopSpeaking,
      pauseSpeaking,
      resumeSpeaking,
      isSpeakingPaused,
      seekSpeakingBy,
    } = await import("@/lib/tts");

    expect(seekSpeakingBy(-5)).toBe("unsupported");

    manualAudioEnd = true;
    const segmentEvents: Array<[number, number]> = [];
    const onInterrupted = vi.fn();
    const onEnd = vi.fn();
    const onStart = vi.fn();

    const longTwoPara = `${"Word ".repeat(35).trim()}.\n\n${"Second ".repeat(20).trim()}.`;
    const runPromise = speak(longTwoPara, "en-US", {
      startSegmentIndex: 1,
      onStart,
      onSegmentChange: (idx, total) => segmentEvents.push([idx, total]),
      onInterrupted,
      onEnd,
    });

    // Wait for audio to start playing segment 1
    await vi.waitFor(() => {
      expect(onStart).toHaveBeenCalledTimes(1);
      expect(lastAudioInstance).not.toBeNull();
    });
    expect(segmentEvents).toEqual([[1, 2]]);

    // Rewind within segment 1
    lastAudioInstance!.currentTime = 8;
    expect(seekSpeakingBy(-5)).toBe("ok");
    expect(lastAudioInstance!.currentTime).toBe(3);
    expect(seekSpeakingBy(-5)).toBe("before-start");

    // Pause & resume
    expect(pauseSpeaking()).toBe(true);
    expect(isSpeakingPaused()).toBe(true);
    expect(lastAudioInstance!.paused).toBe(true);

    expect(resumeSpeaking()).toBe(true);
    expect(isSpeakingPaused()).toBe(false);
    expect(lastAudioInstance!.paused).toBe(false);

    // Finish naturally -> onEnd fires once, onInterrupted NOT called
    lastAudioInstance!.triggerEnded();
    await runPromise;
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onInterrupted).not.toHaveBeenCalled();

    // External interruption while playing triggers onInterrupted once
    const onInterrupted2 = vi.fn();
    const onEnd2 = vi.fn();
    const p2 = speak("Segment interrupted mid-flight.", "en-US", {
      onInterrupted: onInterrupted2,
      onEnd: onEnd2,
    });
    await vi.waitFor(() => {
      expect(lastAudioInstance).not.toBeNull();
    });
    stopSpeaking();
    await p2;
    expect(onInterrupted2).toHaveBeenCalledTimes(1);
    expect(onEnd2).not.toHaveBeenCalled();
  });

  it("defers lookahead prefetch for the next segment until the current segment fetch resolves", async () => {
    const { speak, stopSpeaking } = await import("@/lib/tts");

    let resolveFirstFetch!: (res: Response) => void;
    const firstFetchPromise = new Promise<Response>((resolve) => {
      resolveFirstFetch = resolve;
    });

    fetchMock.mockImplementationOnce(() => firstFetchPromise);

    const twoSegments = `${"First sentence with enough words. ".repeat(4).trim()}\n\nSecond paragraph starts right after.`;
    const speakPromise = speak(twoSegments, "en-US");

    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    // Give microtasks a chance to flush — segment 1 must NOT be prefetched yet
    await Promise.resolve();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    resolveFirstFetch({
      ok: true,
      json: async () => ({ audioDataUrl: VALID_WAV_DATA_URL }),
    } as unknown as Response);

    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    stopSpeaking();
    await speakPromise;
  });

  it("skips Arabic text across speak, prefetchTts, and speakBrowserOnly with zero /api/tts or speechSynthesis calls", async () => {
    const { speak, prefetchTts, speakBrowserOnly } = await import("@/lib/tts");
    const speechSpeakMock = vi.fn();
    vi.stubGlobal("speechSynthesis", {
      speaking: false,
      pending: false,
      cancel: vi.fn(),
      getVoices: () => [],
      speak: speechSpeakMock,
    });
    (globalThis.window as unknown as { speechSynthesis?: unknown }).speechSynthesis =
      globalThis.speechSynthesis;

    const onEndSpeak = vi.fn();
    await speak("مرحبا", "en-US", { onEnd: onEndSpeak });
    expect(onEndSpeak).toHaveBeenCalledTimes(1);

    await prefetchTts("مرحبا", "en-US");

    const onEndBrowser = vi.fn();
    await speakBrowserOnly("مرحبا", { onEnd: onEndBrowser });
    expect(onEndBrowser).toHaveBeenCalledTimes(1);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(speechSpeakMock).not.toHaveBeenCalled();
  });

  it("persists accent preference, defaults speak() to getTtsAccent(), and caches en-US and en-GB separately", async () => {
    const {
      getTtsAccent,
      setTtsAccent,
      speak,
      TTS_ACCENT_STORAGE_KEY,
    } = await import("@/lib/tts");

    const dispatchSpy = vi.spyOn(window, "dispatchEvent");
    expect(getTtsAccent()).toBe("en-US");

    setTtsAccent("en-GB");
    expect(storage.get(TTS_ACCENT_STORAGE_KEY)).toBe("en-GB");
    expect(getTtsAccent()).toBe("en-GB");
    expect(dispatchSpy).toHaveBeenCalledWith(
      expect.objectContaining({ type: "chunkmaster-tts-settings-changed" })
    );

    // Omitting lang should default to stored en-GB
    await speak("water");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body))).toMatchObject({
      text: "water",
      lang: "en-GB",
    });

    // Explicit en-US uses a distinct cache key and fetches separately
    await speak("water", "en-US");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.parse(String(fetchMock.mock.calls[1][1].body))).toMatchObject({
      text: "water",
      lang: "en-US",
    });

    // Replaying en-GB hits memory cache (no 3rd fetch)
    await speak("water", "en-GB");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("strongly prioritizes exact locale match in speakBrowserOnly so US Natural voices cannot override en-GB", async () => {
    const { speakBrowserOnly } = await import("@/lib/tts");

    const usNaturalVoice = {
      name: "Microsoft Ava Online (Natural) - English (United States)",
      lang: "en-US",
    } as SpeechSynthesisVoice;
    const ukVoice = {
      name: "Microsoft Libby Desktop - English (United Kingdom)",
      lang: "en-GB",
    } as SpeechSynthesisVoice;

    const capturedUtterances: Array<{ lang: string; voice?: SpeechSynthesisVoice }> = [];
    vi.stubGlobal(
      "SpeechSynthesisUtterance",
      class {
        lang = "";
        rate = 1;
        pitch = 1;
        voice?: SpeechSynthesisVoice;
        onstart?: () => void;
        onend?: () => void;
        onerror?: () => void;
        constructor(public text: string) {}
      }
    );
    const synthMock = {
      speaking: false,
      pending: false,
      cancel: vi.fn(),
      getVoices: () => [usNaturalVoice, ukVoice],
      speak: vi.fn((utt: { lang: string; voice?: SpeechSynthesisVoice; onend?: () => void }) => {
        capturedUtterances.push(utt);
        utt.onend?.();
      }),
    };
    vi.stubGlobal("speechSynthesis", synthMock);
    (globalThis.window as unknown as { speechSynthesis?: unknown }).speechSynthesis = synthMock;

    await speakBrowserOnly("schedule", { lang: "en-GB", gender: "female" });
    expect(capturedUtterances[0]?.lang).toBe("en-GB");
    expect(capturedUtterances[0]?.voice).toBe(ukVoice);

    await speakBrowserOnly("schedule", { lang: "en-US", gender: "female" });
    expect(capturedUtterances[1]?.lang).toBe("en-US");
    expect(capturedUtterances[1]?.voice).toBe(usNaturalVoice);
  });
});
