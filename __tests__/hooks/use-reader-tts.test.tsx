// @vitest-environment happy-dom
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SpeakOptions, TtsVoiceGender } from "@/lib/tts";

let currentGender: TtsVoiceGender = "male";
let lastSpeakArgs: {
  text: string;
  lang: string;
  options?: SpeakOptions;
} | null = null;
let mockPauseReturn = true;
let mockResumeReturn = true;
let mockSeekResult: "ok" | "before-start" | "unsupported" = "ok";

const mockSpeak = vi.fn(
  async (text: string, lang = "en-US", options?: SpeakOptions) => {
    lastSpeakArgs = { text, lang, options };
  }
);
const mockStopSpeaking = vi.fn();
const mockPauseSpeaking = vi.fn(() => mockPauseReturn);
const mockResumeSpeaking = vi.fn(() => mockResumeReturn);
const mockSeekSpeakingBy = vi.fn(() => mockSeekResult);
const mockSetTtsVoiceGender = vi.fn((g: TtsVoiceGender) => {
  currentGender = g;
});

vi.mock("@/lib/tts", async () => {
  const actual = await vi.importActual<typeof import("@/lib/tts")>("@/lib/tts");
  return {
    ...actual,
    speak: (...args: Parameters<typeof actual.speak>) => mockSpeak(...args),
    stopSpeaking: () => mockStopSpeaking(),
    pauseSpeaking: () => mockPauseSpeaking(),
    resumeSpeaking: () => mockResumeSpeaking(),
    seekSpeakingBy: () => mockSeekSpeakingBy(),
    getTtsVoiceGender: () => currentGender,
    setTtsVoiceGender: (g: TtsVoiceGender) => mockSetTtsVoiceGender(g),
  };
});

import { useReaderTts } from "@/hooks/use-reader-tts";

const PARAGRAPHS = [
  {
    index: 0,
    text: `${"First paragraph sentence. ".repeat(18).trim()} ${"Tail sentence. ".repeat(18).trim()}`,
  },
  {
    index: 1,
    text: "Second paragraph starts cleanly right here.",
  },
];

describe("useReaderTts hook", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    currentGender = "male";
    lastSpeakArgs = null;
    mockPauseReturn = true;
    mockResumeReturn = true;
    mockSeekResult = "ok";
  });

  it("handles Listen -> Pause -> Resume, Prev/Next, and Stop full reset", () => {
    const { result } = renderHook(() =>
      useReaderTts({ itemId: "book-1", chapterIndex: 0, paragraphs: PARAGRAPHS })
    );

    expect(result.current.status).toBe("idle");
    expect(result.current.totalSegments).toBeGreaterThanOrEqual(3);
    expect(result.current.activeParagraphIndex).toBeNull();

    // Start listening
    act(() => {
      result.current.togglePlayPause();
    });
    expect(result.current.status).toBe("loading");
    expect(lastSpeakArgs?.options?.startSegmentIndex).toBe(0);

    act(() => {
      lastSpeakArgs?.options?.onSegmentChange?.(0, result.current.totalSegments);
      lastSpeakArgs?.options?.onStart?.();
    });
    expect(result.current.status).toBe("playing");
    expect(result.current.activeParagraphIndex).toBe(0);

    // Pause and resume from exact spot
    act(() => {
      result.current.togglePlayPause();
    });
    expect(mockPauseSpeaking).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe("paused");

    act(() => {
      result.current.togglePlayPause();
    });
    expect(mockResumeSpeaking).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe("playing");

    // Step forward & backward
    act(() => {
      result.current.nextSegment();
    });
    expect(lastSpeakArgs?.options?.startSegmentIndex).toBe(1);
    act(() => {
      lastSpeakArgs?.options?.onSegmentChange?.(1, result.current.totalSegments);
      lastSpeakArgs?.options?.onStart?.();
    });
    expect(result.current.segmentIndex).toBe(1);

    act(() => {
      result.current.prevSegment();
    });
    expect(lastSpeakArgs?.options?.startSegmentIndex).toBe(0);

    // Stop resets to idle & segment 0
    act(() => {
      result.current.stop();
    });
    expect(mockStopSpeaking).toHaveBeenCalled();
    expect(result.current.status).toBe("idle");
    expect(result.current.segmentIndex).toBe(0);
    expect(result.current.activeParagraphIndex).toBeNull();
  });

  it("recovers seamlessly after word-lookup interruption, steps back on -5s before-start, supports playFromParagraph, and preserves segment on voice switch", () => {
    const { result } = renderHook(() =>
      useReaderTts({ itemId: "book-1", chapterIndex: 0, paragraphs: PARAGRAPHS })
    );

    const targetIdx = result.current.totalSegments - 1;

    // Play directly from paragraph 1
    act(() => {
      result.current.playFromParagraph(1);
    });
    expect(lastSpeakArgs?.options?.startSegmentIndex).toBe(targetIdx);
    act(() => {
      lastSpeakArgs?.options?.onSegmentChange?.(
        targetIdx,
        result.current.totalSegments
      );
      lastSpeakArgs?.options?.onStart?.();
    });
    expect(result.current.activeParagraphIndex).toBe(1);
    expect(result.current.status).toBe("playing");

    // External word-lookup interruption pauses chapter at targetIdx
    act(() => {
      lastSpeakArgs?.options?.onInterrupted?.();
    });
    expect(result.current.status).toBe("paused");
    expect(result.current.segmentIndex).toBe(targetIdx);

    // Since external speak() cleared shared audio, resumeSpeaking() returns false -> restarts from targetIdx
    mockResumeReturn = false;
    act(() => {
      result.current.togglePlayPause();
    });
    expect(mockSpeak).toHaveBeenLastCalledWith(
      expect.any(String),
      "en-US",
      expect.objectContaining({ startSegmentIndex: targetIdx })
    );
    act(() => {
      lastSpeakArgs?.options?.onStart?.();
    });
    expect(result.current.status).toBe("playing");

    // -5s "before-start" jumps back to previous segment
    mockSeekResult = "before-start";
    act(() => {
      result.current.rewind5s();
    });
    expect(lastSpeakArgs?.options?.startSegmentIndex).toBe(targetIdx - 1);
    act(() => {
      lastSpeakArgs?.options?.onSegmentChange?.(
        targetIdx - 1,
        result.current.totalSegments
      );
      lastSpeakArgs?.options?.onStart?.();
    });

    // Mid-chapter voice gender switch resumes from current segment (not 0)
    act(() => {
      result.current.switchGender();
    });
    expect(mockSetTtsVoiceGender).toHaveBeenCalledWith("female");
    expect(lastSpeakArgs?.options?.gender).toBe("female");
    expect(lastSpeakArgs?.options?.startSegmentIndex).toBe(targetIdx - 1);

    // Mid-chapter accent switch persists and restarts from current segment with en-GB
    act(() => {
      result.current.switchAccent("en-GB");
    });
    expect(result.current.voiceAccent).toBe("en-GB");
    expect(localStorage.getItem("chunkmaster_tts_accent")).toBe("en-GB");
    expect(lastSpeakArgs?.lang).toBe("en-GB");
    expect(lastSpeakArgs?.options?.startSegmentIndex).toBe(targetIdx - 1);

    // Tapping active paragraph again while playing pauses it
    act(() => {
      lastSpeakArgs?.options?.onStart?.();
    });
    act(() => {
      result.current.playFromParagraph(
        result.current.activeParagraphIndex as number
      );
    });
    expect(result.current.status).toBe("paused");
  });

  it("uses pre-generated static MP3 audio with synced cues, rewind, seek, and live-TTS pause without calling speak()", () => {
    const listeners = new Map<string, Array<() => void>>();
    const mockStaticAudio = {
      src: "",
      preload: "",
      playbackRate: 1,
      preservesPitch: true,
      currentTime: 0,
      paused: true,
      setAttribute: vi.fn(),
      addEventListener: (ev: string, fn: () => void) => {
        const list = listeners.get(ev) ?? [];
        list.push(fn);
        listeners.set(ev, list);
      },
      removeEventListener: (ev: string, fn: () => void) => {
        const list = listeners.get(ev) ?? [];
        listeners.set(
          ev,
          list.filter((item) => item !== fn)
        );
      },
      play: vi.fn(() => {
        mockStaticAudio.paused = false;
        listeners.get("playing")?.forEach((fn) => fn());
        return Promise.resolve();
      }),
      pause: vi.fn(() => {
        mockStaticAudio.paused = true;
      }),
    };
    vi.stubGlobal(
      "Audio",
      class {
        constructor() {
          return mockStaticAudio;
        }
      }
    );

    const { result } = renderHook(() =>
      useReaderTts({ itemId: "cinderella", chapterIndex: 0, paragraphs: PARAGRAPHS })
    );

    expect(result.current.isStaticAudio).toBe(true);
    expect(result.current.totalSegments).toBe(3);
    expect(mockStaticAudio.src).toContain("/audio/reading/cinderella/ch-00.mp3");

    // Start playing static chapter audio
    act(() => {
      result.current.togglePlayPause();
    });
    expect(mockSpeak).not.toHaveBeenCalled();
    expect(mockStaticAudio.play).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe("playing");
    expect(result.current.activeParagraphIndex).toBe(0);

    // timeupdate advances active paragraph cue automatically
    act(() => {
      mockStaticAudio.currentTime = 17.5;
      listeners.get("timeupdate")?.forEach((fn) => fn());
    });
    expect(result.current.segmentIndex).toBe(1);
    expect(result.current.activeParagraphIndex).toBe(1);

    // -5s rewind moves back into paragraph 0
    act(() => {
      result.current.rewind5s();
    });
    expect(mockStaticAudio.currentTime).toBe(12.5);
    expect(result.current.segmentIndex).toBe(0);

    // nextSegment jumps to paragraph 1 startSec (16.07)
    act(() => {
      result.current.nextSegment();
    });
    expect(mockStaticAudio.currentTime).toBeCloseTo(16.07, 1);
    expect(result.current.segmentIndex).toBe(1);

    // Live word pronunciation pauses static audiobook while keeping position
    act(() => {
      window.dispatchEvent(new CustomEvent("chunkmaster-live-tts-started"));
    });
    expect(mockStaticAudio.pause).toHaveBeenCalled();
    expect(result.current.status).toBe("paused");
    expect(result.current.segmentIndex).toBe(1);

    // playFromParagraph jumps directly to paragraph 2 (startSec 31.46)
    act(() => {
      result.current.playFromParagraph(2);
    });
    expect(mockStaticAudio.currentTime).toBeCloseTo(31.46, 1);
    expect(result.current.activeParagraphIndex).toBe(2);
    expect(result.current.status).toBe("playing");

    // Stop resets to idle & 0
    act(() => {
      result.current.stop();
    });
    expect(mockStaticAudio.currentTime).toBe(0);
    expect(result.current.status).toBe("idle");
    expect(result.current.segmentIndex).toBe(0);
    expect(mockSpeak).not.toHaveBeenCalled();

    vi.unstubAllGlobals();
  });
});
