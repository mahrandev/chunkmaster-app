import { resolveStaticMediaUrl } from "@/lib/media-cdn";

export interface ReadingAudioParagraphCue {
  index: number;
  startSec: number;
  endSec: number;
}

export interface ReadingChapterAudio {
  audioUrl: string;
  durationSec: number;
  voice: string;
  provider: "deepgram" | "cloudflare";
  storage?: "local" | "cdn";
  paragraphs: ReadingAudioParagraphCue[];
}

export const READING_AUDIO_MANIFEST: Record<string, ReadingChapterAudio> = {
  "aesop_fables_a1:0": {
    "audioUrl": "/audio/reading/aesop_fables_a1/ch-00.mp3",
    "durationSec": 59,
    "voice": "thalia",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 13.71
      },
      {
        "index": 1,
        "startSec": 14.26,
        "endSec": 29.82
      },
      {
        "index": 2,
        "startSec": 30.37,
        "endSec": 44.08
      },
      {
        "index": 3,
        "startSec": 44.63,
        "endSec": 59.43
      }
    ]
  },
  "aesop_fables_a1:1": {
    "audioUrl": "/audio/reading/aesop_fables_a1/ch-01.mp3",
    "durationSec": 55,
    "voice": "thalia",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 12.41
      },
      {
        "index": 1,
        "startSec": 12.96,
        "endSec": 24.83
      },
      {
        "index": 2,
        "startSec": 25.38,
        "endSec": 36.72
      },
      {
        "index": 3,
        "startSec": 37.27,
        "endSec": 54.7
      }
    ]
  },
  "aesop_fables_a1:2": {
    "audioUrl": "/audio/reading/aesop_fables_a1/ch-02.mp3",
    "durationSec": 57,
    "voice": "thalia",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 13.12
      },
      {
        "index": 1,
        "startSec": 13.67,
        "endSec": 28.61
      },
      {
        "index": 2,
        "startSec": 29.16,
        "endSec": 42.66
      },
      {
        "index": 3,
        "startSec": 43.21,
        "endSec": 56.64
      }
    ]
  },
  "aesop_fables_a1:3": {
    "audioUrl": "/audio/reading/aesop_fables_a1/ch-03.mp3",
    "durationSec": 54,
    "voice": "thalia",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 12.33
      },
      {
        "index": 1,
        "startSec": 12.88,
        "endSec": 25.79
      },
      {
        "index": 2,
        "startSec": 26.34,
        "endSec": 40.24
      },
      {
        "index": 3,
        "startSec": 40.79,
        "endSec": 54.24
      }
    ]
  },
  "aesop_fables_a1:4": {
    "audioUrl": "/audio/reading/aesop_fables_a1/ch-04.mp3",
    "durationSec": 57,
    "voice": "thalia",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 12.72
      },
      {
        "index": 1,
        "startSec": 13.27,
        "endSec": 27.75
      },
      {
        "index": 2,
        "startSec": 28.3,
        "endSec": 40.4
      },
      {
        "index": 3,
        "startSec": 40.95,
        "endSec": 56.66
      }
    ]
  },
  "aesop_fables_a1:5": {
    "audioUrl": "/audio/reading/aesop_fables_a1/ch-05.mp3",
    "durationSec": 57,
    "voice": "thalia",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 13.52
      },
      {
        "index": 1,
        "startSec": 14.07,
        "endSec": 27.16
      },
      {
        "index": 2,
        "startSec": 27.71,
        "endSec": 41.46
      },
      {
        "index": 3,
        "startSec": 42.01,
        "endSec": 56.84
      }
    ]
  },
  "aladdin:0": {
    "audioUrl": "/audio/reading/aladdin/ch-00.mp3",
    "durationSec": 52,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 18.09
      },
      {
        "index": 1,
        "startSec": 18.64,
        "endSec": 36.32
      },
      {
        "index": 2,
        "startSec": 36.87,
        "endSec": 52.41
      }
    ]
  },
  "aladdin:1": {
    "audioUrl": "/audio/reading/aladdin/ch-01.mp3",
    "durationSec": 50,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 17.63
      },
      {
        "index": 1,
        "startSec": 18.18,
        "endSec": 35.69
      },
      {
        "index": 2,
        "startSec": 36.24,
        "endSec": 50.04
      }
    ]
  },
  "aladdin:2": {
    "audioUrl": "/audio/reading/aladdin/ch-02.mp3",
    "durationSec": 56,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 18.62
      },
      {
        "index": 1,
        "startSec": 19.17,
        "endSec": 35.78
      },
      {
        "index": 2,
        "startSec": 36.33,
        "endSec": 55.54
      }
    ]
  },
  "aladdin:3": {
    "audioUrl": "/audio/reading/aladdin/ch-03.mp3",
    "durationSec": 54,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 20.18
      },
      {
        "index": 1,
        "startSec": 20.73,
        "endSec": 35.77
      },
      {
        "index": 2,
        "startSec": 36.32,
        "endSec": 54.34
      }
    ]
  },
  "ali_baba:0": {
    "audioUrl": "/audio/reading/ali_baba/ch-00.mp3",
    "durationSec": 52,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 16.35
      },
      {
        "index": 1,
        "startSec": 16.9,
        "endSec": 32.95
      },
      {
        "index": 2,
        "startSec": 33.5,
        "endSec": 51.52
      }
    ]
  },
  "ali_baba:1": {
    "audioUrl": "/audio/reading/ali_baba/ch-01.mp3",
    "durationSec": 51,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 16.95
      },
      {
        "index": 1,
        "startSec": 17.5,
        "endSec": 29.78
      },
      {
        "index": 2,
        "startSec": 30.33,
        "endSec": 50.62
      }
    ]
  },
  "ali_baba:2": {
    "audioUrl": "/audio/reading/ali_baba/ch-02.mp3",
    "durationSec": 49,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 15.36
      },
      {
        "index": 1,
        "startSec": 15.91,
        "endSec": 31.97
      },
      {
        "index": 2,
        "startSec": 32.52,
        "endSec": 49.33
      }
    ]
  },
  "ali_baba:3": {
    "audioUrl": "/audio/reading/ali_baba/ch-03.mp3",
    "durationSec": 59,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 21.09
      },
      {
        "index": 1,
        "startSec": 21.64,
        "endSec": 40
      },
      {
        "index": 2,
        "startSec": 40.55,
        "endSec": 59.33
      }
    ]
  },
  "alice_wonderland:0": {
    "audioUrl": "/reading/alice_wonderland/ch-00.m4a",
    "durationSec": 816,
    "voice": "thalia",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 20.78
      },
      {
        "index": 1,
        "startSec": 21.33,
        "endSec": 43.42
      },
      {
        "index": 2,
        "startSec": 43.97,
        "endSec": 94.23
      },
      {
        "index": 3,
        "startSec": 94.78,
        "endSec": 102.63
      },
      {
        "index": 4,
        "startSec": 103.18,
        "endSec": 118.17
      },
      {
        "index": 5,
        "startSec": 118.72,
        "endSec": 168.67
      },
      {
        "index": 6,
        "startSec": 169.22,
        "endSec": 188.01
      },
      {
        "index": 7,
        "startSec": 188.56,
        "endSec": 243.62
      },
      {
        "index": 8,
        "startSec": 244.17,
        "endSec": 291.08
      },
      {
        "index": 9,
        "startSec": 291.63,
        "endSec": 373.92
      },
      {
        "index": 10,
        "startSec": 374.47,
        "endSec": 414.57
      },
      {
        "index": 11,
        "startSec": 415.12,
        "endSec": 430.32
      },
      {
        "index": 12,
        "startSec": 430.87,
        "endSec": 469.52
      },
      {
        "index": 13,
        "startSec": 470.07,
        "endSec": 521.36
      },
      {
        "index": 14,
        "startSec": 521.91,
        "endSec": 550.05
      },
      {
        "index": 15,
        "startSec": 550.6,
        "endSec": 598.74
      },
      {
        "index": 16,
        "startSec": 599.29,
        "endSec": 620.13
      },
      {
        "index": 17,
        "startSec": 620.68,
        "endSec": 627
      },
      {
        "index": 18,
        "startSec": 627.55,
        "endSec": 666.34
      },
      {
        "index": 19,
        "startSec": 666.89,
        "endSec": 703.84
      },
      {
        "index": 20,
        "startSec": 704.39,
        "endSec": 747.56
      },
      {
        "index": 21,
        "startSec": 748.11,
        "endSec": 780.27
      },
      {
        "index": 22,
        "startSec": 780.82,
        "endSec": 810.32
      },
      {
        "index": 23,
        "startSec": 810.87,
        "endSec": 815.59
      }
    ]
  },
  "alice_wonderland:1": {
    "audioUrl": "/reading/alice_wonderland/ch-01.m4a",
    "durationSec": 798,
    "voice": "thalia",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 48.53
      },
      {
        "index": 1,
        "startSec": 49.08,
        "endSec": 63.71
      },
      {
        "index": 2,
        "startSec": 64.26,
        "endSec": 73.56
      },
      {
        "index": 3,
        "startSec": 74.11,
        "endSec": 85.54
      },
      {
        "index": 4,
        "startSec": 86.09,
        "endSec": 101.85
      },
      {
        "index": 5,
        "startSec": 102.4,
        "endSec": 123.3
      },
      {
        "index": 6,
        "startSec": 123.85,
        "endSec": 175.22
      },
      {
        "index": 7,
        "startSec": 175.77,
        "endSec": 215.38
      },
      {
        "index": 8,
        "startSec": 215.93,
        "endSec": 294.39
      },
      {
        "index": 9,
        "startSec": 294.94,
        "endSec": 313.52
      },
      {
        "index": 10,
        "startSec": 314.07,
        "endSec": 369.39
      },
      {
        "index": 11,
        "startSec": 369.94,
        "endSec": 405.08
      },
      {
        "index": 12,
        "startSec": 405.63,
        "endSec": 439.72
      },
      {
        "index": 13,
        "startSec": 440.27,
        "endSec": 483.49
      },
      {
        "index": 14,
        "startSec": 484.04,
        "endSec": 501.24
      },
      {
        "index": 15,
        "startSec": 501.79,
        "endSec": 521.59
      },
      {
        "index": 16,
        "startSec": 522.14,
        "endSec": 567.29
      },
      {
        "index": 17,
        "startSec": 567.84,
        "endSec": 606.7
      },
      {
        "index": 18,
        "startSec": 607.25,
        "endSec": 614
      },
      {
        "index": 19,
        "startSec": 614.55,
        "endSec": 664.76
      },
      {
        "index": 20,
        "startSec": 665.31,
        "endSec": 683.27
      },
      {
        "index": 21,
        "startSec": 683.82,
        "endSec": 747.98
      },
      {
        "index": 22,
        "startSec": 748.53,
        "endSec": 779.74
      },
      {
        "index": 23,
        "startSec": 780.29,
        "endSec": 797.52
      }
    ]
  },
  "alice_wonderland:2": {
    "audioUrl": "/reading/alice_wonderland/ch-02.m4a",
    "durationSec": 660,
    "voice": "thalia",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 12.23
      },
      {
        "index": 1,
        "startSec": 12.78,
        "endSec": 48.64
      },
      {
        "index": 2,
        "startSec": 49.19,
        "endSec": 73.81
      },
      {
        "index": 3,
        "startSec": 74.36,
        "endSec": 103.52
      },
      {
        "index": 4,
        "startSec": 104.07,
        "endSec": 106.8
      },
      {
        "index": 5,
        "startSec": 107.35,
        "endSec": 113.87
      },
      {
        "index": 6,
        "startSec": 114.42,
        "endSec": 117.44
      },
      {
        "index": 7,
        "startSec": 117.99,
        "endSec": 131.96
      },
      {
        "index": 8,
        "startSec": 132.51,
        "endSec": 135.1
      },
      {
        "index": 9,
        "startSec": 135.65,
        "endSec": 140.57
      },
      {
        "index": 10,
        "startSec": 141.12,
        "endSec": 151.84
      },
      {
        "index": 11,
        "startSec": 152.39,
        "endSec": 173.67
      },
      {
        "index": 12,
        "startSec": 174.22,
        "endSec": 180.28
      },
      {
        "index": 13,
        "startSec": 180.83,
        "endSec": 191
      },
      {
        "index": 14,
        "startSec": 191.55,
        "endSec": 207.82
      },
      {
        "index": 15,
        "startSec": 208.37,
        "endSec": 217.08
      },
      {
        "index": 16,
        "startSec": 217.63,
        "endSec": 230.81
      },
      {
        "index": 17,
        "startSec": 231.36,
        "endSec": 244.47
      },
      {
        "index": 18,
        "startSec": 245.02,
        "endSec": 283.1
      },
      {
        "index": 19,
        "startSec": 283.65,
        "endSec": 305.28
      },
      {
        "index": 20,
        "startSec": 305.83,
        "endSec": 310.86
      },
      {
        "index": 21,
        "startSec": 311.41,
        "endSec": 324.83
      },
      {
        "index": 22,
        "startSec": 325.38,
        "endSec": 343.3
      },
      {
        "index": 23,
        "startSec": 343.85,
        "endSec": 347.46
      },
      {
        "index": 24,
        "startSec": 348.01,
        "endSec": 355.1
      },
      {
        "index": 25,
        "startSec": 355.65,
        "endSec": 359.06
      },
      {
        "index": 26,
        "startSec": 359.61,
        "endSec": 362.09
      },
      {
        "index": 27,
        "startSec": 362.64,
        "endSec": 377.36
      },
      {
        "index": 28,
        "startSec": 377.91,
        "endSec": 393.63
      },
      {
        "index": 29,
        "startSec": 394.18,
        "endSec": 415.21
      },
      {
        "index": 30,
        "startSec": 415.76,
        "endSec": 426.92
      },
      {
        "index": 31,
        "startSec": 427.47,
        "endSec": 433.59
      },
      {
        "index": 32,
        "startSec": 434.14,
        "endSec": 449.6
      },
      {
        "index": 33,
        "startSec": 450.15,
        "endSec": 486.35
      },
      {
        "index": 34,
        "startSec": 486.9,
        "endSec": 492.74
      },
      {
        "index": 35,
        "startSec": 493.29,
        "endSec": 497.91
      },
      {
        "index": 36,
        "startSec": 498.46,
        "endSec": 508.31
      },
      {
        "index": 37,
        "startSec": 508.86,
        "endSec": 517.54
      },
      {
        "index": 38,
        "startSec": 518.09,
        "endSec": 523.55
      },
      {
        "index": 39,
        "startSec": 524.1,
        "endSec": 526.23
      },
      {
        "index": 40,
        "startSec": 526.78,
        "endSec": 540.48
      },
      {
        "index": 41,
        "startSec": 541.03,
        "endSec": 563.15
      },
      {
        "index": 42,
        "startSec": 563.7,
        "endSec": 571.87
      },
      {
        "index": 43,
        "startSec": 572.42,
        "endSec": 577.75
      },
      {
        "index": 44,
        "startSec": 578.3,
        "endSec": 594.84
      },
      {
        "index": 45,
        "startSec": 595.39,
        "endSec": 625.42
      },
      {
        "index": 46,
        "startSec": 625.97,
        "endSec": 660.12
      }
    ]
  },
  "alice_wonderland:3": {
    "audioUrl": "/reading/alice_wonderland/ch-03.m4a",
    "durationSec": 1000,
    "voice": "thalia",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 43.9
      },
      {
        "index": 1,
        "startSec": 44.45,
        "endSec": 68.75
      },
      {
        "index": 2,
        "startSec": 69.3,
        "endSec": 105.24
      },
      {
        "index": 3,
        "startSec": 105.79,
        "endSec": 139.13
      },
      {
        "index": 4,
        "startSec": 139.68,
        "endSec": 188.55
      },
      {
        "index": 5,
        "startSec": 189.1,
        "endSec": 213.35
      },
      {
        "index": 6,
        "startSec": 213.9,
        "endSec": 248.73
      },
      {
        "index": 7,
        "startSec": 249.28,
        "endSec": 266.14
      },
      {
        "index": 8,
        "startSec": 266.69,
        "endSec": 312.3
      },
      {
        "index": 9,
        "startSec": 312.85,
        "endSec": 330.7
      },
      {
        "index": 10,
        "startSec": 331.25,
        "endSec": 341.53
      },
      {
        "index": 11,
        "startSec": 342.08,
        "endSec": 354.76
      },
      {
        "index": 12,
        "startSec": 355.31,
        "endSec": 380.5
      },
      {
        "index": 13,
        "startSec": 381.05,
        "endSec": 397.97
      },
      {
        "index": 14,
        "startSec": 398.52,
        "endSec": 427.39
      },
      {
        "index": 15,
        "startSec": 427.94,
        "endSec": 442.1
      },
      {
        "index": 16,
        "startSec": 442.65,
        "endSec": 451.76
      },
      {
        "index": 17,
        "startSec": 452.31,
        "endSec": 455.48
      },
      {
        "index": 18,
        "startSec": 456.03,
        "endSec": 460.69
      },
      {
        "index": 19,
        "startSec": 461.24,
        "endSec": 467.87
      },
      {
        "index": 20,
        "startSec": 468.42,
        "endSec": 473.68
      },
      {
        "index": 21,
        "startSec": 474.23,
        "endSec": 478.46
      },
      {
        "index": 22,
        "startSec": 479.01,
        "endSec": 514.85
      },
      {
        "index": 23,
        "startSec": 515.4,
        "endSec": 581.88
      },
      {
        "index": 24,
        "startSec": 582.43,
        "endSec": 599.86
      },
      {
        "index": 25,
        "startSec": 600.41,
        "endSec": 620.81
      },
      {
        "index": 26,
        "startSec": 621.36,
        "endSec": 647.26
      },
      {
        "index": 27,
        "startSec": 647.81,
        "endSec": 670.01
      },
      {
        "index": 28,
        "startSec": 670.56,
        "endSec": 673.98
      },
      {
        "index": 29,
        "startSec": 674.53,
        "endSec": 684.35
      },
      {
        "index": 30,
        "startSec": 684.9,
        "endSec": 703.46
      },
      {
        "index": 31,
        "startSec": 704.01,
        "endSec": 728.59
      },
      {
        "index": 32,
        "startSec": 729.14,
        "endSec": 751.2
      },
      {
        "index": 33,
        "startSec": 751.75,
        "endSec": 783.52
      },
      {
        "index": 34,
        "startSec": 784.07,
        "endSec": 797.38
      },
      {
        "index": 35,
        "startSec": 797.93,
        "endSec": 817.4
      },
      {
        "index": 36,
        "startSec": 817.95,
        "endSec": 842.14
      },
      {
        "index": 37,
        "startSec": 842.69,
        "endSec": 906.19
      },
      {
        "index": 38,
        "startSec": 906.74,
        "endSec": 919.96
      },
      {
        "index": 39,
        "startSec": 920.51,
        "endSec": 950.24
      },
      {
        "index": 40,
        "startSec": 950.79,
        "endSec": 979.15
      },
      {
        "index": 41,
        "startSec": 979.7,
        "endSec": 999.62
      }
    ]
  },
  "alice_wonderland:4": {
    "audioUrl": "/reading/alice_wonderland/ch-04.m4a",
    "durationSec": 846,
    "voice": "thalia",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 12.78
      },
      {
        "index": 1,
        "startSec": 13.33,
        "endSec": 15.75
      },
      {
        "index": 2,
        "startSec": 16.3,
        "endSec": 34.89
      },
      {
        "index": 3,
        "startSec": 35.44,
        "endSec": 40.66
      },
      {
        "index": 4,
        "startSec": 41.21,
        "endSec": 47.7
      },
      {
        "index": 5,
        "startSec": 48.25,
        "endSec": 51.1
      },
      {
        "index": 6,
        "startSec": 51.65,
        "endSec": 63.57
      },
      {
        "index": 7,
        "startSec": 64.12,
        "endSec": 66.6
      },
      {
        "index": 8,
        "startSec": 67.15,
        "endSec": 84
      },
      {
        "index": 9,
        "startSec": 84.55,
        "endSec": 87.17
      },
      {
        "index": 10,
        "startSec": 87.72,
        "endSec": 96.03
      },
      {
        "index": 11,
        "startSec": 96.58,
        "endSec": 101.49
      },
      {
        "index": 12,
        "startSec": 102.04,
        "endSec": 117.74
      },
      {
        "index": 13,
        "startSec": 118.29,
        "endSec": 120.69
      },
      {
        "index": 14,
        "startSec": 121.24,
        "endSec": 132.49
      },
      {
        "index": 15,
        "startSec": 133.04,
        "endSec": 138.83
      },
      {
        "index": 16,
        "startSec": 139.38,
        "endSec": 144.3
      },
      {
        "index": 17,
        "startSec": 144.85,
        "endSec": 147.25
      },
      {
        "index": 18,
        "startSec": 147.8,
        "endSec": 153.28
      },
      {
        "index": 19,
        "startSec": 153.83,
        "endSec": 156.03
      },
      {
        "index": 20,
        "startSec": 156.58,
        "endSec": 175.39
      },
      {
        "index": 21,
        "startSec": 175.94,
        "endSec": 184.64
      },
      {
        "index": 22,
        "startSec": 185.19,
        "endSec": 188.6
      },
      {
        "index": 23,
        "startSec": 189.15,
        "endSec": 198.49
      },
      {
        "index": 24,
        "startSec": 199.04,
        "endSec": 202.7
      },
      {
        "index": 25,
        "startSec": 203.25,
        "endSec": 205.68
      },
      {
        "index": 26,
        "startSec": 206.23,
        "endSec": 306.31
      },
      {
        "index": 27,
        "startSec": 306.86,
        "endSec": 310.18
      },
      {
        "index": 28,
        "startSec": 310.73,
        "endSec": 317.19
      },
      {
        "index": 29,
        "startSec": 317.74,
        "endSec": 325.12
      },
      {
        "index": 30,
        "startSec": 325.67,
        "endSec": 328.29
      },
      {
        "index": 31,
        "startSec": 328.84,
        "endSec": 331.8
      },
      {
        "index": 32,
        "startSec": 332.35,
        "endSec": 340.35
      },
      {
        "index": 33,
        "startSec": 340.9,
        "endSec": 343.75
      },
      {
        "index": 34,
        "startSec": 344.3,
        "endSec": 352.75
      },
      {
        "index": 35,
        "startSec": 353.3,
        "endSec": 356.68
      },
      {
        "index": 36,
        "startSec": 357.23,
        "endSec": 365.03
      },
      {
        "index": 37,
        "startSec": 365.58,
        "endSec": 375.75
      },
      {
        "index": 38,
        "startSec": 376.3,
        "endSec": 385.65
      },
      {
        "index": 39,
        "startSec": 386.2,
        "endSec": 393.92
      },
      {
        "index": 40,
        "startSec": 394.47,
        "endSec": 418.65
      },
      {
        "index": 41,
        "startSec": 419.2,
        "endSec": 424.12
      },
      {
        "index": 42,
        "startSec": 424.67,
        "endSec": 433.96
      },
      {
        "index": 43,
        "startSec": 434.51,
        "endSec": 452.16
      },
      {
        "index": 44,
        "startSec": 452.71,
        "endSec": 467.29
      },
      {
        "index": 45,
        "startSec": 467.84,
        "endSec": 492.44
      },
      {
        "index": 46,
        "startSec": 492.99,
        "endSec": 514.94
      },
      {
        "index": 47,
        "startSec": 515.49,
        "endSec": 534.26
      },
      {
        "index": 48,
        "startSec": 534.81,
        "endSec": 569.59
      },
      {
        "index": 49,
        "startSec": 570.14,
        "endSec": 572.76
      },
      {
        "index": 50,
        "startSec": 573.31,
        "endSec": 578.03
      },
      {
        "index": 51,
        "startSec": 578.58,
        "endSec": 591.33
      },
      {
        "index": 52,
        "startSec": 591.88,
        "endSec": 596.24
      },
      {
        "index": 53,
        "startSec": 596.79,
        "endSec": 609.21
      },
      {
        "index": 54,
        "startSec": 609.76,
        "endSec": 617
      },
      {
        "index": 55,
        "startSec": 617.55,
        "endSec": 630.39
      },
      {
        "index": 56,
        "startSec": 630.94,
        "endSec": 637.06
      },
      {
        "index": 57,
        "startSec": 637.61,
        "endSec": 653.67
      },
      {
        "index": 58,
        "startSec": 654.22,
        "endSec": 659.73
      },
      {
        "index": 59,
        "startSec": 660.28,
        "endSec": 666.77
      },
      {
        "index": 60,
        "startSec": 667.32,
        "endSec": 676.66
      },
      {
        "index": 61,
        "startSec": 677.21,
        "endSec": 699.8
      },
      {
        "index": 62,
        "startSec": 700.35,
        "endSec": 711.29
      },
      {
        "index": 63,
        "startSec": 711.84,
        "endSec": 719.14
      },
      {
        "index": 64,
        "startSec": 719.69,
        "endSec": 736.46
      },
      {
        "index": 65,
        "startSec": 737.01,
        "endSec": 749.38
      },
      {
        "index": 66,
        "startSec": 749.93,
        "endSec": 785.87
      },
      {
        "index": 67,
        "startSec": 786.42,
        "endSec": 846.16
      }
    ]
  },
  "alice_wonderland:5": {
    "audioUrl": "/reading/alice_wonderland/ch-05.m4a",
    "durationSec": 1013,
    "voice": "thalia",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 42.95
      },
      {
        "index": 1,
        "startSec": 43.5,
        "endSec": 72.04
      },
      {
        "index": 2,
        "startSec": 72.59,
        "endSec": 76.81
      },
      {
        "index": 3,
        "startSec": 77.36,
        "endSec": 93.11
      },
      {
        "index": 4,
        "startSec": 93.66,
        "endSec": 97.13
      },
      {
        "index": 5,
        "startSec": 97.68,
        "endSec": 126.8
      },
      {
        "index": 6,
        "startSec": 127.35,
        "endSec": 131.58
      },
      {
        "index": 7,
        "startSec": 132.13,
        "endSec": 165.99
      },
      {
        "index": 8,
        "startSec": 166.54,
        "endSec": 170.05
      },
      {
        "index": 9,
        "startSec": 170.6,
        "endSec": 182.57
      },
      {
        "index": 10,
        "startSec": 183.12,
        "endSec": 190.37
      },
      {
        "index": 11,
        "startSec": 190.92,
        "endSec": 196.41
      },
      {
        "index": 12,
        "startSec": 196.96,
        "endSec": 202.74
      },
      {
        "index": 13,
        "startSec": 203.29,
        "endSec": 218.75
      },
      {
        "index": 14,
        "startSec": 219.3,
        "endSec": 230.79
      },
      {
        "index": 15,
        "startSec": 231.34,
        "endSec": 234.04
      },
      {
        "index": 16,
        "startSec": 234.59,
        "endSec": 238.59
      },
      {
        "index": 17,
        "startSec": 239.14,
        "endSec": 248.89
      },
      {
        "index": 18,
        "startSec": 249.44,
        "endSec": 266.88
      },
      {
        "index": 19,
        "startSec": 267.43,
        "endSec": 274.22
      },
      {
        "index": 20,
        "startSec": 274.77,
        "endSec": 296.48
      },
      {
        "index": 21,
        "startSec": 297.03,
        "endSec": 308.17
      },
      {
        "index": 22,
        "startSec": 308.72,
        "endSec": 313.09
      },
      {
        "index": 23,
        "startSec": 313.64,
        "endSec": 326.94
      },
      {
        "index": 24,
        "startSec": 327.49,
        "endSec": 334.74
      },
      {
        "index": 25,
        "startSec": 335.29,
        "endSec": 339.2
      },
      {
        "index": 26,
        "startSec": 339.75,
        "endSec": 347.98
      },
      {
        "index": 27,
        "startSec": 348.53,
        "endSec": 352.89
      },
      {
        "index": 28,
        "startSec": 353.44,
        "endSec": 393.51
      },
      {
        "index": 29,
        "startSec": 394.06,
        "endSec": 409.63
      },
      {
        "index": 30,
        "startSec": 410.18,
        "endSec": 418.99
      },
      {
        "index": 31,
        "startSec": 419.54,
        "endSec": 435.55
      },
      {
        "index": 32,
        "startSec": 436.1,
        "endSec": 440.39
      },
      {
        "index": 33,
        "startSec": 440.94,
        "endSec": 457.61
      },
      {
        "index": 34,
        "startSec": 458.16,
        "endSec": 475.12
      },
      {
        "index": 35,
        "startSec": 475.67,
        "endSec": 485.43
      },
      {
        "index": 36,
        "startSec": 485.98,
        "endSec": 490.46
      },
      {
        "index": 37,
        "startSec": 491.01,
        "endSec": 493.05
      },
      {
        "index": 38,
        "startSec": 493.6,
        "endSec": 505.89
      },
      {
        "index": 39,
        "startSec": 506.44,
        "endSec": 513.98
      },
      {
        "index": 40,
        "startSec": 514.53,
        "endSec": 515.55
      },
      {
        "index": 41,
        "startSec": 516.1,
        "endSec": 518.42
      },
      {
        "index": 42,
        "startSec": 518.97,
        "endSec": 537.38
      },
      {
        "index": 43,
        "startSec": 537.93,
        "endSec": 565.9
      },
      {
        "index": 44,
        "startSec": 566.45,
        "endSec": 605.07
      },
      {
        "index": 45,
        "startSec": 605.62,
        "endSec": 632.6
      },
      {
        "index": 46,
        "startSec": 633.15,
        "endSec": 655.23
      },
      {
        "index": 47,
        "startSec": 655.78,
        "endSec": 681.53
      },
      {
        "index": 48,
        "startSec": 682.08,
        "endSec": 717.42
      },
      {
        "index": 49,
        "startSec": 717.97,
        "endSec": 732.11
      },
      {
        "index": 50,
        "startSec": 732.66,
        "endSec": 752.73
      },
      {
        "index": 51,
        "startSec": 753.28,
        "endSec": 757.18
      },
      {
        "index": 52,
        "startSec": 757.73,
        "endSec": 761.2
      },
      {
        "index": 53,
        "startSec": 761.75,
        "endSec": 765.02
      },
      {
        "index": 54,
        "startSec": 765.57,
        "endSec": 769.63
      },
      {
        "index": 55,
        "startSec": 770.18,
        "endSec": 774.83
      },
      {
        "index": 56,
        "startSec": 775.38,
        "endSec": 782.31
      },
      {
        "index": 57,
        "startSec": 782.86,
        "endSec": 798.38
      },
      {
        "index": 58,
        "startSec": 798.93,
        "endSec": 803.3
      },
      {
        "index": 59,
        "startSec": 803.85,
        "endSec": 810.29
      },
      {
        "index": 60,
        "startSec": 810.84,
        "endSec": 814.02
      },
      {
        "index": 61,
        "startSec": 814.57,
        "endSec": 819.77
      },
      {
        "index": 62,
        "startSec": 820.32,
        "endSec": 828.34
      },
      {
        "index": 63,
        "startSec": 828.89,
        "endSec": 834.47
      },
      {
        "index": 64,
        "startSec": 835.02,
        "endSec": 837.52
      },
      {
        "index": 65,
        "startSec": 838.07,
        "endSec": 852.63
      },
      {
        "index": 66,
        "startSec": 853.18,
        "endSec": 858.03
      },
      {
        "index": 67,
        "startSec": 858.58,
        "endSec": 863.96
      },
      {
        "index": 68,
        "startSec": 864.51,
        "endSec": 870.01
      },
      {
        "index": 69,
        "startSec": 870.56,
        "endSec": 873.63
      },
      {
        "index": 70,
        "startSec": 874.18,
        "endSec": 885.32
      },
      {
        "index": 71,
        "startSec": 885.87,
        "endSec": 892.11
      },
      {
        "index": 72,
        "startSec": 892.66,
        "endSec": 899.16
      },
      {
        "index": 73,
        "startSec": 899.71,
        "endSec": 904
      },
      {
        "index": 74,
        "startSec": 904.55,
        "endSec": 939.23
      },
      {
        "index": 75,
        "startSec": 939.78,
        "endSec": 942.99
      },
      {
        "index": 76,
        "startSec": 943.54,
        "endSec": 952.49
      },
      {
        "index": 77,
        "startSec": 953.04,
        "endSec": 967.78
      },
      {
        "index": 78,
        "startSec": 968.33,
        "endSec": 979.09
      },
      {
        "index": 79,
        "startSec": 979.64,
        "endSec": 1012.79
      }
    ]
  },
  "alice_wonderland:6": {
    "audioUrl": "/reading/alice_wonderland/ch-06.m4a",
    "durationSec": 912,
    "voice": "thalia",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 24.24
      },
      {
        "index": 1,
        "startSec": 24.79,
        "endSec": 43.42
      },
      {
        "index": 2,
        "startSec": 43.97,
        "endSec": 48.08
      },
      {
        "index": 3,
        "startSec": 48.63,
        "endSec": 56.25
      },
      {
        "index": 4,
        "startSec": 56.8,
        "endSec": 59.02
      },
      {
        "index": 5,
        "startSec": 59.57,
        "endSec": 64.79
      },
      {
        "index": 6,
        "startSec": 65.34,
        "endSec": 71.03
      },
      {
        "index": 7,
        "startSec": 71.58,
        "endSec": 77.26
      },
      {
        "index": 8,
        "startSec": 77.81,
        "endSec": 87.36
      },
      {
        "index": 9,
        "startSec": 87.91,
        "endSec": 93.75
      },
      {
        "index": 10,
        "startSec": 94.3,
        "endSec": 101.51
      },
      {
        "index": 11,
        "startSec": 102.06,
        "endSec": 111.83
      },
      {
        "index": 12,
        "startSec": 112.38,
        "endSec": 117.54
      },
      {
        "index": 13,
        "startSec": 118.09,
        "endSec": 120.67
      },
      {
        "index": 14,
        "startSec": 121.22,
        "endSec": 125.19
      },
      {
        "index": 15,
        "startSec": 125.74,
        "endSec": 133.95
      },
      {
        "index": 16,
        "startSec": 134.5,
        "endSec": 143.73
      },
      {
        "index": 17,
        "startSec": 144.28,
        "endSec": 151.43
      },
      {
        "index": 18,
        "startSec": 151.98,
        "endSec": 162.64
      },
      {
        "index": 19,
        "startSec": 163.19,
        "endSec": 177.59
      },
      {
        "index": 20,
        "startSec": 178.14,
        "endSec": 194.78
      },
      {
        "index": 21,
        "startSec": 195.33,
        "endSec": 199.29
      },
      {
        "index": 22,
        "startSec": 199.84,
        "endSec": 208.1
      },
      {
        "index": 23,
        "startSec": 208.65,
        "endSec": 212.12
      },
      {
        "index": 24,
        "startSec": 212.67,
        "endSec": 221.61
      },
      {
        "index": 25,
        "startSec": 222.16,
        "endSec": 237
      },
      {
        "index": 26,
        "startSec": 237.55,
        "endSec": 249.4
      },
      {
        "index": 27,
        "startSec": 249.95,
        "endSec": 254.28
      },
      {
        "index": 28,
        "startSec": 254.83,
        "endSec": 262.48
      },
      {
        "index": 29,
        "startSec": 263.03,
        "endSec": 265.98
      },
      {
        "index": 30,
        "startSec": 266.53,
        "endSec": 280.88
      },
      {
        "index": 31,
        "startSec": 281.43,
        "endSec": 288.02
      },
      {
        "index": 32,
        "startSec": 288.57,
        "endSec": 297.66
      },
      {
        "index": 33,
        "startSec": 298.21,
        "endSec": 302.68
      },
      {
        "index": 34,
        "startSec": 303.23,
        "endSec": 307.95
      },
      {
        "index": 35,
        "startSec": 308.5,
        "endSec": 311.91
      },
      {
        "index": 36,
        "startSec": 312.46,
        "endSec": 315.1
      },
      {
        "index": 37,
        "startSec": 315.65,
        "endSec": 324.69
      },
      {
        "index": 38,
        "startSec": 325.24,
        "endSec": 331.83
      },
      {
        "index": 39,
        "startSec": 332.38,
        "endSec": 334.91
      },
      {
        "index": 40,
        "startSec": 335.46,
        "endSec": 344.36
      },
      {
        "index": 41,
        "startSec": 344.91,
        "endSec": 351.73
      },
      {
        "index": 42,
        "startSec": 352.28,
        "endSec": 378.45
      },
      {
        "index": 43,
        "startSec": 379,
        "endSec": 383.16
      },
      {
        "index": 44,
        "startSec": 383.71,
        "endSec": 390.81
      },
      {
        "index": 45,
        "startSec": 391.36,
        "endSec": 399.43
      },
      {
        "index": 46,
        "startSec": 399.98,
        "endSec": 402.7
      },
      {
        "index": 47,
        "startSec": 403.25,
        "endSec": 420.14
      },
      {
        "index": 48,
        "startSec": 420.69,
        "endSec": 424.72
      },
      {
        "index": 49,
        "startSec": 425.27,
        "endSec": 427.22
      },
      {
        "index": 50,
        "startSec": 427.77,
        "endSec": 430.41
      },
      {
        "index": 51,
        "startSec": 430.96,
        "endSec": 435.63
      },
      {
        "index": 52,
        "startSec": 436.18,
        "endSec": 442.42
      },
      {
        "index": 53,
        "startSec": 442.97,
        "endSec": 454.87
      },
      {
        "index": 54,
        "startSec": 455.42,
        "endSec": 465.4
      },
      {
        "index": 55,
        "startSec": 465.95,
        "endSec": 469.65
      },
      {
        "index": 56,
        "startSec": 470.2,
        "endSec": 477.69
      },
      {
        "index": 57,
        "startSec": 478.24,
        "endSec": 485.38
      },
      {
        "index": 58,
        "startSec": 485.93,
        "endSec": 495.76
      },
      {
        "index": 59,
        "startSec": 496.31,
        "endSec": 500.23
      },
      {
        "index": 60,
        "startSec": 500.78,
        "endSec": 505.8
      },
      {
        "index": 61,
        "startSec": 506.35,
        "endSec": 511.51
      },
      {
        "index": 62,
        "startSec": 512.06,
        "endSec": 522.72
      },
      {
        "index": 63,
        "startSec": 523.27,
        "endSec": 529.1
      },
      {
        "index": 64,
        "startSec": 529.65,
        "endSec": 536.8
      },
      {
        "index": 65,
        "startSec": 537.35,
        "endSec": 547.05
      },
      {
        "index": 66,
        "startSec": 547.6,
        "endSec": 550.52
      },
      {
        "index": 67,
        "startSec": 551.07,
        "endSec": 554.76
      },
      {
        "index": 68,
        "startSec": 555.31,
        "endSec": 560.47
      },
      {
        "index": 69,
        "startSec": 561.02,
        "endSec": 572.93
      },
      {
        "index": 70,
        "startSec": 573.48,
        "endSec": 579.99
      },
      {
        "index": 71,
        "startSec": 580.54,
        "endSec": 586.08
      },
      {
        "index": 72,
        "startSec": 586.63,
        "endSec": 591.51
      },
      {
        "index": 73,
        "startSec": 592.06,
        "endSec": 595.56
      },
      {
        "index": 74,
        "startSec": 596.11,
        "endSec": 608.1
      },
      {
        "index": 75,
        "startSec": 608.65,
        "endSec": 613.67
      },
      {
        "index": 76,
        "startSec": 614.22,
        "endSec": 620.18
      },
      {
        "index": 77,
        "startSec": 620.73,
        "endSec": 626.83
      },
      {
        "index": 78,
        "startSec": 627.38,
        "endSec": 630.3
      },
      {
        "index": 79,
        "startSec": 630.85,
        "endSec": 635.18
      },
      {
        "index": 80,
        "startSec": 635.73,
        "endSec": 649.05
      },
      {
        "index": 81,
        "startSec": 649.6,
        "endSec": 655.36
      },
      {
        "index": 82,
        "startSec": 655.91,
        "endSec": 670.39
      },
      {
        "index": 83,
        "startSec": 670.94,
        "endSec": 679.56
      },
      {
        "index": 84,
        "startSec": 680.11,
        "endSec": 693.01
      },
      {
        "index": 85,
        "startSec": 693.56,
        "endSec": 697.52
      },
      {
        "index": 86,
        "startSec": 698.07,
        "endSec": 702.37
      },
      {
        "index": 87,
        "startSec": 702.92,
        "endSec": 708.61
      },
      {
        "index": 88,
        "startSec": 709.16,
        "endSec": 733.78
      },
      {
        "index": 89,
        "startSec": 734.33,
        "endSec": 744.44
      },
      {
        "index": 90,
        "startSec": 744.99,
        "endSec": 754.54
      },
      {
        "index": 91,
        "startSec": 755.09,
        "endSec": 761.88
      },
      {
        "index": 92,
        "startSec": 762.43,
        "endSec": 766.35
      },
      {
        "index": 93,
        "startSec": 766.9,
        "endSec": 773.44
      },
      {
        "index": 94,
        "startSec": 773.99,
        "endSec": 787.97
      },
      {
        "index": 95,
        "startSec": 788.52,
        "endSec": 791.33
      },
      {
        "index": 96,
        "startSec": 791.88,
        "endSec": 794.11
      },
      {
        "index": 97,
        "startSec": 794.66,
        "endSec": 796.28
      },
      {
        "index": 98,
        "startSec": 796.83,
        "endSec": 821.82
      },
      {
        "index": 99,
        "startSec": 822.37,
        "endSec": 828.34
      },
      {
        "index": 100,
        "startSec": 828.89,
        "endSec": 831.53
      },
      {
        "index": 101,
        "startSec": 832.08,
        "endSec": 853.28
      },
      {
        "index": 102,
        "startSec": 853.83,
        "endSec": 863.25
      },
      {
        "index": 103,
        "startSec": 863.8,
        "endSec": 878.47
      },
      {
        "index": 104,
        "startSec": 879.02,
        "endSec": 911.67
      }
    ]
  },
  "alice_wonderland:7": {
    "audioUrl": "/reading/alice_wonderland/ch-07.m4a",
    "durationSec": 968,
    "voice": "thalia",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 23.49
      },
      {
        "index": 1,
        "startSec": 24.04,
        "endSec": 29.75
      },
      {
        "index": 2,
        "startSec": 30.3,
        "endSec": 36.28
      },
      {
        "index": 3,
        "startSec": 36.83,
        "endSec": 44.21
      },
      {
        "index": 4,
        "startSec": 44.76,
        "endSec": 48.39
      },
      {
        "index": 5,
        "startSec": 48.94,
        "endSec": 52.16
      },
      {
        "index": 6,
        "startSec": 52.71,
        "endSec": 62.72
      },
      {
        "index": 7,
        "startSec": 63.27,
        "endSec": 84.21
      },
      {
        "index": 8,
        "startSec": 84.76,
        "endSec": 90.6
      },
      {
        "index": 9,
        "startSec": 91.15,
        "endSec": 136.72
      },
      {
        "index": 10,
        "startSec": 137.27,
        "endSec": 190.7
      },
      {
        "index": 11,
        "startSec": 191.25,
        "endSec": 215.85
      },
      {
        "index": 12,
        "startSec": 216.4,
        "endSec": 229.7
      },
      {
        "index": 13,
        "startSec": 230.25,
        "endSec": 238.48
      },
      {
        "index": 14,
        "startSec": 239.03,
        "endSec": 251.16
      },
      {
        "index": 15,
        "startSec": 251.71,
        "endSec": 272.7
      },
      {
        "index": 16,
        "startSec": 273.25,
        "endSec": 279.6
      },
      {
        "index": 17,
        "startSec": 280.15,
        "endSec": 289.14
      },
      {
        "index": 18,
        "startSec": 289.69,
        "endSec": 297.29
      },
      {
        "index": 19,
        "startSec": 297.84,
        "endSec": 305.22
      },
      {
        "index": 20,
        "startSec": 305.77,
        "endSec": 311.14
      },
      {
        "index": 21,
        "startSec": 311.69,
        "endSec": 315.95
      },
      {
        "index": 22,
        "startSec": 316.5,
        "endSec": 330.85
      },
      {
        "index": 23,
        "startSec": 331.4,
        "endSec": 341.99
      },
      {
        "index": 24,
        "startSec": 342.54,
        "endSec": 352.31
      },
      {
        "index": 25,
        "startSec": 352.86,
        "endSec": 369.91
      },
      {
        "index": 26,
        "startSec": 370.46,
        "endSec": 385.08
      },
      {
        "index": 27,
        "startSec": 385.63,
        "endSec": 388.01
      },
      {
        "index": 28,
        "startSec": 388.56,
        "endSec": 393.94
      },
      {
        "index": 29,
        "startSec": 394.49,
        "endSec": 398.2
      },
      {
        "index": 30,
        "startSec": 398.75,
        "endSec": 404.2
      },
      {
        "index": 31,
        "startSec": 404.75,
        "endSec": 406.79
      },
      {
        "index": 32,
        "startSec": 407.34,
        "endSec": 415.82
      },
      {
        "index": 33,
        "startSec": 416.37,
        "endSec": 426.52
      },
      {
        "index": 34,
        "startSec": 427.07,
        "endSec": 430.58
      },
      {
        "index": 35,
        "startSec": 431.13,
        "endSec": 448.6
      },
      {
        "index": 36,
        "startSec": 449.15,
        "endSec": 451.41
      },
      {
        "index": 37,
        "startSec": 451.96,
        "endSec": 454.98
      },
      {
        "index": 38,
        "startSec": 455.53,
        "endSec": 463.41
      },
      {
        "index": 39,
        "startSec": 463.96,
        "endSec": 480.17
      },
      {
        "index": 40,
        "startSec": 480.72,
        "endSec": 513.12
      },
      {
        "index": 41,
        "startSec": 513.67,
        "endSec": 572.23
      },
      {
        "index": 42,
        "startSec": 572.78,
        "endSec": 591.49
      },
      {
        "index": 43,
        "startSec": 592.04,
        "endSec": 613.47
      },
      {
        "index": 44,
        "startSec": 614.02,
        "endSec": 634.88
      },
      {
        "index": 45,
        "startSec": 635.43,
        "endSec": 641.57
      },
      {
        "index": 46,
        "startSec": 642.12,
        "endSec": 667.86
      },
      {
        "index": 47,
        "startSec": 668.41,
        "endSec": 701.62
      },
      {
        "index": 48,
        "startSec": 702.17,
        "endSec": 705.97
      },
      {
        "index": 49,
        "startSec": 706.52,
        "endSec": 721.01
      },
      {
        "index": 50,
        "startSec": 721.56,
        "endSec": 724.02
      },
      {
        "index": 51,
        "startSec": 724.57,
        "endSec": 732.78
      },
      {
        "index": 52,
        "startSec": 733.33,
        "endSec": 739.59
      },
      {
        "index": 53,
        "startSec": 740.14,
        "endSec": 746.5
      },
      {
        "index": 54,
        "startSec": 747.05,
        "endSec": 749.17
      },
      {
        "index": 55,
        "startSec": 749.72,
        "endSec": 756.26
      },
      {
        "index": 56,
        "startSec": 756.81,
        "endSec": 763.99
      },
      {
        "index": 57,
        "startSec": 764.54,
        "endSec": 776.81
      },
      {
        "index": 58,
        "startSec": 777.36,
        "endSec": 787.66
      },
      {
        "index": 59,
        "startSec": 788.21,
        "endSec": 792.97
      },
      {
        "index": 60,
        "startSec": 793.52,
        "endSec": 818.26
      },
      {
        "index": 61,
        "startSec": 818.81,
        "endSec": 840.85
      },
      {
        "index": 62,
        "startSec": 841.4,
        "endSec": 865.59
      },
      {
        "index": 63,
        "startSec": 866.14,
        "endSec": 883.55
      },
      {
        "index": 64,
        "startSec": 884.1,
        "endSec": 898.73
      },
      {
        "index": 65,
        "startSec": 899.28,
        "endSec": 912.9
      },
      {
        "index": 66,
        "startSec": 913.45,
        "endSec": 921.13
      },
      {
        "index": 67,
        "startSec": 921.68,
        "endSec": 935.25
      },
      {
        "index": 68,
        "startSec": 935.8,
        "endSec": 942.43
      },
      {
        "index": 69,
        "startSec": 942.98,
        "endSec": 951.47
      },
      {
        "index": 70,
        "startSec": 952.02,
        "endSec": 968.03
      }
    ]
  },
  "alice_wonderland:8": {
    "audioUrl": "/reading/alice_wonderland/ch-08.m4a",
    "durationSec": 898,
    "voice": "thalia",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 10.63
      },
      {
        "index": 1,
        "startSec": 11.18,
        "endSec": 20.89
      },
      {
        "index": 2,
        "startSec": 21.44,
        "endSec": 56.99
      },
      {
        "index": 3,
        "startSec": 57.54,
        "endSec": 73.43
      },
      {
        "index": 4,
        "startSec": 73.98,
        "endSec": 77.97
      },
      {
        "index": 5,
        "startSec": 78.52,
        "endSec": 89.56
      },
      {
        "index": 6,
        "startSec": 90.11,
        "endSec": 110.26
      },
      {
        "index": 7,
        "startSec": 110.81,
        "endSec": 116.4
      },
      {
        "index": 8,
        "startSec": 116.95,
        "endSec": 128.02
      },
      {
        "index": 9,
        "startSec": 128.57,
        "endSec": 134.57
      },
      {
        "index": 10,
        "startSec": 135.12,
        "endSec": 152
      },
      {
        "index": 11,
        "startSec": 152.55,
        "endSec": 158.41
      },
      {
        "index": 12,
        "startSec": 158.96,
        "endSec": 171.11
      },
      {
        "index": 13,
        "startSec": 171.66,
        "endSec": 178.24
      },
      {
        "index": 14,
        "startSec": 178.79,
        "endSec": 188.09
      },
      {
        "index": 15,
        "startSec": 188.64,
        "endSec": 192.36
      },
      {
        "index": 16,
        "startSec": 192.91,
        "endSec": 199.86
      },
      {
        "index": 17,
        "startSec": 200.41,
        "endSec": 202.9
      },
      {
        "index": 18,
        "startSec": 203.45,
        "endSec": 218.2
      },
      {
        "index": 19,
        "startSec": 218.75,
        "endSec": 228.86
      },
      {
        "index": 20,
        "startSec": 229.41,
        "endSec": 253.5
      },
      {
        "index": 21,
        "startSec": 254.05,
        "endSec": 262.45
      },
      {
        "index": 22,
        "startSec": 263,
        "endSec": 269
      },
      {
        "index": 23,
        "startSec": 269.55,
        "endSec": 274.19
      },
      {
        "index": 24,
        "startSec": 274.74,
        "endSec": 281.31
      },
      {
        "index": 25,
        "startSec": 281.86,
        "endSec": 290.93
      },
      {
        "index": 26,
        "startSec": 291.48,
        "endSec": 296.48
      },
      {
        "index": 27,
        "startSec": 297.03,
        "endSec": 302.76
      },
      {
        "index": 28,
        "startSec": 303.31,
        "endSec": 309.12
      },
      {
        "index": 29,
        "startSec": 309.67,
        "endSec": 327.24
      },
      {
        "index": 30,
        "startSec": 327.79,
        "endSec": 332.65
      },
      {
        "index": 31,
        "startSec": 333.2,
        "endSec": 345.89
      },
      {
        "index": 32,
        "startSec": 346.44,
        "endSec": 350.02
      },
      {
        "index": 33,
        "startSec": 350.57,
        "endSec": 359.92
      },
      {
        "index": 34,
        "startSec": 360.47,
        "endSec": 375.75
      },
      {
        "index": 35,
        "startSec": 376.3,
        "endSec": 406.47
      },
      {
        "index": 36,
        "startSec": 407.02,
        "endSec": 413.37
      },
      {
        "index": 37,
        "startSec": 413.92,
        "endSec": 418.29
      },
      {
        "index": 38,
        "startSec": 418.84,
        "endSec": 422.26
      },
      {
        "index": 39,
        "startSec": 422.81,
        "endSec": 426.49
      },
      {
        "index": 40,
        "startSec": 427.04,
        "endSec": 431.72
      },
      {
        "index": 41,
        "startSec": 432.27,
        "endSec": 450.11
      },
      {
        "index": 42,
        "startSec": 450.66,
        "endSec": 485.45
      },
      {
        "index": 43,
        "startSec": 486,
        "endSec": 500.79
      },
      {
        "index": 44,
        "startSec": 501.34,
        "endSec": 503.34
      },
      {
        "index": 45,
        "startSec": 503.89,
        "endSec": 511.61
      },
      {
        "index": 46,
        "startSec": 512.16,
        "endSec": 521.05
      },
      {
        "index": 47,
        "startSec": 521.6,
        "endSec": 547.29
      },
      {
        "index": 48,
        "startSec": 547.84,
        "endSec": 554.39
      },
      {
        "index": 49,
        "startSec": 554.94,
        "endSec": 561.16
      },
      {
        "index": 50,
        "startSec": 561.71,
        "endSec": 570.3
      },
      {
        "index": 51,
        "startSec": 570.85,
        "endSec": 581.89
      },
      {
        "index": 52,
        "startSec": 582.44,
        "endSec": 588.2
      },
      {
        "index": 53,
        "startSec": 588.75,
        "endSec": 612.74
      },
      {
        "index": 54,
        "startSec": 613.29,
        "endSec": 628.63
      },
      {
        "index": 55,
        "startSec": 629.18,
        "endSec": 633.85
      },
      {
        "index": 56,
        "startSec": 634.4,
        "endSec": 640.95
      },
      {
        "index": 57,
        "startSec": 641.5,
        "endSec": 662.08
      },
      {
        "index": 58,
        "startSec": 662.63,
        "endSec": 666.54
      },
      {
        "index": 59,
        "startSec": 667.09,
        "endSec": 670.59
      },
      {
        "index": 60,
        "startSec": 671.14,
        "endSec": 673.5
      },
      {
        "index": 61,
        "startSec": 674.05,
        "endSec": 681.44
      },
      {
        "index": 62,
        "startSec": 681.99,
        "endSec": 686.93
      },
      {
        "index": 63,
        "startSec": 687.48,
        "endSec": 692.48
      },
      {
        "index": 64,
        "startSec": 693.03,
        "endSec": 697.13
      },
      {
        "index": 65,
        "startSec": 697.68,
        "endSec": 702
      },
      {
        "index": 66,
        "startSec": 702.55,
        "endSec": 705.56
      },
      {
        "index": 67,
        "startSec": 706.11,
        "endSec": 709.2
      },
      {
        "index": 68,
        "startSec": 709.75,
        "endSec": 721.28
      },
      {
        "index": 69,
        "startSec": 721.83,
        "endSec": 726.91
      },
      {
        "index": 70,
        "startSec": 727.46,
        "endSec": 734.28
      },
      {
        "index": 71,
        "startSec": 734.83,
        "endSec": 737.18
      },
      {
        "index": 72,
        "startSec": 737.73,
        "endSec": 749.67
      },
      {
        "index": 73,
        "startSec": 750.22,
        "endSec": 755.29
      },
      {
        "index": 74,
        "startSec": 755.84,
        "endSec": 766.09
      },
      {
        "index": 75,
        "startSec": 766.64,
        "endSec": 770.77
      },
      {
        "index": 76,
        "startSec": 771.32,
        "endSec": 778.17
      },
      {
        "index": 77,
        "startSec": 778.72,
        "endSec": 787.53
      },
      {
        "index": 78,
        "startSec": 788.08,
        "endSec": 812.61
      },
      {
        "index": 79,
        "startSec": 813.16,
        "endSec": 815.35
      },
      {
        "index": 80,
        "startSec": 815.9,
        "endSec": 823.3
      },
      {
        "index": 81,
        "startSec": 823.85,
        "endSec": 831.23
      },
      {
        "index": 82,
        "startSec": 831.78,
        "endSec": 838.82
      },
      {
        "index": 83,
        "startSec": 839.37,
        "endSec": 849.4
      },
      {
        "index": 84,
        "startSec": 849.95,
        "endSec": 856.63
      },
      {
        "index": 85,
        "startSec": 857.18,
        "endSec": 862.58
      },
      {
        "index": 86,
        "startSec": 863.13,
        "endSec": 866.36
      },
      {
        "index": 87,
        "startSec": 866.91,
        "endSec": 873
      },
      {
        "index": 88,
        "startSec": 873.55,
        "endSec": 882.82
      },
      {
        "index": 89,
        "startSec": 883.37,
        "endSec": 885.73
      },
      {
        "index": 90,
        "startSec": 886.28,
        "endSec": 890.79
      },
      {
        "index": 91,
        "startSec": 891.34,
        "endSec": 898.38
      }
    ]
  },
  "alice_wonderland:9": {
    "audioUrl": "/reading/alice_wonderland/ch-09.m4a",
    "durationSec": 800,
    "voice": "thalia",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 24.02
      },
      {
        "index": 1,
        "startSec": 24.57,
        "endSec": 44.25
      },
      {
        "index": 2,
        "startSec": 44.8,
        "endSec": 49
      },
      {
        "index": 3,
        "startSec": 49.55,
        "endSec": 54.9
      },
      {
        "index": 4,
        "startSec": 55.45,
        "endSec": 63.89
      },
      {
        "index": 5,
        "startSec": 64.44,
        "endSec": 67.23
      },
      {
        "index": 6,
        "startSec": 67.78,
        "endSec": 69.36
      },
      {
        "index": 7,
        "startSec": 69.91,
        "endSec": 73.68
      },
      {
        "index": 8,
        "startSec": 74.23,
        "endSec": 79.13
      },
      {
        "index": 9,
        "startSec": 79.68,
        "endSec": 84.35
      },
      {
        "index": 10,
        "startSec": 84.9,
        "endSec": 88.38
      },
      {
        "index": 11,
        "startSec": 88.93,
        "endSec": 92.74
      },
      {
        "index": 12,
        "startSec": 93.29,
        "endSec": 95.44
      },
      {
        "index": 13,
        "startSec": 95.99,
        "endSec": 99.17
      },
      {
        "index": 14,
        "startSec": 99.72,
        "endSec": 106.1
      },
      {
        "index": 15,
        "startSec": 106.65,
        "endSec": 111.1
      },
      {
        "index": 16,
        "startSec": 111.65,
        "endSec": 127.4
      },
      {
        "index": 17,
        "startSec": 127.95,
        "endSec": 131.44
      },
      {
        "index": 18,
        "startSec": 131.99,
        "endSec": 135.09
      },
      {
        "index": 19,
        "startSec": 135.64,
        "endSec": 138.37
      },
      {
        "index": 20,
        "startSec": 138.92,
        "endSec": 147.56
      },
      {
        "index": 21,
        "startSec": 148.11,
        "endSec": 152.74
      },
      {
        "index": 22,
        "startSec": 153.29,
        "endSec": 167.43
      },
      {
        "index": 23,
        "startSec": 167.98,
        "endSec": 256.81
      },
      {
        "index": 24,
        "startSec": 257.36,
        "endSec": 268.49
      },
      {
        "index": 25,
        "startSec": 269.04,
        "endSec": 274.35
      },
      {
        "index": 26,
        "startSec": 274.9,
        "endSec": 280.77
      },
      {
        "index": 27,
        "startSec": 281.32,
        "endSec": 288.09
      },
      {
        "index": 28,
        "startSec": 288.64,
        "endSec": 294.68
      },
      {
        "index": 29,
        "startSec": 295.23,
        "endSec": 312.22
      },
      {
        "index": 30,
        "startSec": 312.77,
        "endSec": 327.54
      },
      {
        "index": 31,
        "startSec": 328.09,
        "endSec": 334.8
      },
      {
        "index": 32,
        "startSec": 335.35,
        "endSec": 340.92
      },
      {
        "index": 33,
        "startSec": 341.47,
        "endSec": 344.39
      },
      {
        "index": 34,
        "startSec": 344.94,
        "endSec": 348.93
      },
      {
        "index": 35,
        "startSec": 349.48,
        "endSec": 355.82
      },
      {
        "index": 36,
        "startSec": 356.37,
        "endSec": 363.32
      },
      {
        "index": 37,
        "startSec": 363.87,
        "endSec": 370.38
      },
      {
        "index": 38,
        "startSec": 370.93,
        "endSec": 378.54
      },
      {
        "index": 39,
        "startSec": 379.09,
        "endSec": 383.86
      },
      {
        "index": 40,
        "startSec": 384.41,
        "endSec": 391.13
      },
      {
        "index": 41,
        "startSec": 391.68,
        "endSec": 401.14
      },
      {
        "index": 42,
        "startSec": 401.69,
        "endSec": 409.15
      },
      {
        "index": 43,
        "startSec": 409.7,
        "endSec": 413.65
      },
      {
        "index": 44,
        "startSec": 414.2,
        "endSec": 422.56
      },
      {
        "index": 45,
        "startSec": 423.11,
        "endSec": 425.71
      },
      {
        "index": 46,
        "startSec": 426.26,
        "endSec": 435.07
      },
      {
        "index": 47,
        "startSec": 435.62,
        "endSec": 446.19
      },
      {
        "index": 48,
        "startSec": 446.74,
        "endSec": 449.48
      },
      {
        "index": 49,
        "startSec": 450.03,
        "endSec": 457.62
      },
      {
        "index": 50,
        "startSec": 458.17,
        "endSec": 490.82
      },
      {
        "index": 51,
        "startSec": 491.37,
        "endSec": 495.06
      },
      {
        "index": 52,
        "startSec": 495.61,
        "endSec": 509.1
      },
      {
        "index": 53,
        "startSec": 509.65,
        "endSec": 514.88
      },
      {
        "index": 54,
        "startSec": 515.43,
        "endSec": 536.37
      },
      {
        "index": 55,
        "startSec": 536.92,
        "endSec": 569.15
      },
      {
        "index": 56,
        "startSec": 569.7,
        "endSec": 573.9
      },
      {
        "index": 57,
        "startSec": 574.45,
        "endSec": 582.04
      },
      {
        "index": 58,
        "startSec": 582.59,
        "endSec": 590.64
      },
      {
        "index": 59,
        "startSec": 591.19,
        "endSec": 594.31
      },
      {
        "index": 60,
        "startSec": 594.86,
        "endSec": 599.27
      },
      {
        "index": 61,
        "startSec": 599.82,
        "endSec": 606.54
      },
      {
        "index": 62,
        "startSec": 607.09,
        "endSec": 615.61
      },
      {
        "index": 63,
        "startSec": 616.16,
        "endSec": 622.62
      },
      {
        "index": 64,
        "startSec": 623.17,
        "endSec": 630.27
      },
      {
        "index": 65,
        "startSec": 630.82,
        "endSec": 657.17
      },
      {
        "index": 66,
        "startSec": 657.72,
        "endSec": 668.03
      },
      {
        "index": 67,
        "startSec": 668.58,
        "endSec": 675.17
      },
      {
        "index": 68,
        "startSec": 675.72,
        "endSec": 683.39
      },
      {
        "index": 69,
        "startSec": 683.94,
        "endSec": 699.36
      },
      {
        "index": 70,
        "startSec": 699.91,
        "endSec": 706.63
      },
      {
        "index": 71,
        "startSec": 707.18,
        "endSec": 764.31
      },
      {
        "index": 72,
        "startSec": 764.86,
        "endSec": 773.22
      },
      {
        "index": 73,
        "startSec": 773.77,
        "endSec": 780.62
      },
      {
        "index": 74,
        "startSec": 781.17,
        "endSec": 795.13
      },
      {
        "index": 75,
        "startSec": 795.68,
        "endSec": 800.19
      }
    ]
  },
  "alice_wonderland:10": {
    "audioUrl": "/reading/alice_wonderland/ch-10.m4a",
    "durationSec": 742,
    "voice": "thalia",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 49.07
      },
      {
        "index": 1,
        "startSec": 49.62,
        "endSec": 65.94
      },
      {
        "index": 2,
        "startSec": 66.49,
        "endSec": 80.11
      },
      {
        "index": 3,
        "startSec": 80.66,
        "endSec": 110.31
      },
      {
        "index": 4,
        "startSec": 110.86,
        "endSec": 122.06
      },
      {
        "index": 5,
        "startSec": 122.61,
        "endSec": 131.4
      },
      {
        "index": 6,
        "startSec": 131.95,
        "endSec": 151.85
      },
      {
        "index": 7,
        "startSec": 152.4,
        "endSec": 175.14
      },
      {
        "index": 8,
        "startSec": 175.69,
        "endSec": 206.59
      },
      {
        "index": 9,
        "startSec": 207.14,
        "endSec": 210.95
      },
      {
        "index": 10,
        "startSec": 211.5,
        "endSec": 219.82
      },
      {
        "index": 11,
        "startSec": 220.37,
        "endSec": 230.65
      },
      {
        "index": 12,
        "startSec": 231.2,
        "endSec": 234.22
      },
      {
        "index": 13,
        "startSec": 234.77,
        "endSec": 240.95
      },
      {
        "index": 14,
        "startSec": 241.5,
        "endSec": 249.88
      },
      {
        "index": 15,
        "startSec": 250.43,
        "endSec": 264.61
      },
      {
        "index": 16,
        "startSec": 265.16,
        "endSec": 270.41
      },
      {
        "index": 17,
        "startSec": 270.96,
        "endSec": 281.79
      },
      {
        "index": 18,
        "startSec": 282.34,
        "endSec": 284.9
      },
      {
        "index": 19,
        "startSec": 285.45,
        "endSec": 288.19
      },
      {
        "index": 20,
        "startSec": 288.74,
        "endSec": 302.43
      },
      {
        "index": 21,
        "startSec": 302.98,
        "endSec": 306.01
      },
      {
        "index": 22,
        "startSec": 306.56,
        "endSec": 308.67
      },
      {
        "index": 23,
        "startSec": 309.22,
        "endSec": 317.18
      },
      {
        "index": 24,
        "startSec": 317.73,
        "endSec": 324.89
      },
      {
        "index": 25,
        "startSec": 325.44,
        "endSec": 332.65
      },
      {
        "index": 26,
        "startSec": 333.2,
        "endSec": 338.65
      },
      {
        "index": 27,
        "startSec": 339.2,
        "endSec": 353.44
      },
      {
        "index": 28,
        "startSec": 353.99,
        "endSec": 374.53
      },
      {
        "index": 29,
        "startSec": 375.08,
        "endSec": 382.09
      },
      {
        "index": 30,
        "startSec": 382.64,
        "endSec": 387.06
      },
      {
        "index": 31,
        "startSec": 387.61,
        "endSec": 390.64
      },
      {
        "index": 32,
        "startSec": 391.19,
        "endSec": 396.53
      },
      {
        "index": 33,
        "startSec": 397.08,
        "endSec": 409.92
      },
      {
        "index": 34,
        "startSec": 410.47,
        "endSec": 429.89
      },
      {
        "index": 35,
        "startSec": 430.44,
        "endSec": 438.29
      },
      {
        "index": 36,
        "startSec": 438.84,
        "endSec": 454.64
      },
      {
        "index": 37,
        "startSec": 455.19,
        "endSec": 457.66
      },
      {
        "index": 38,
        "startSec": 458.21,
        "endSec": 461.24
      },
      {
        "index": 39,
        "startSec": 461.79,
        "endSec": 469.23
      },
      {
        "index": 40,
        "startSec": 469.78,
        "endSec": 476.71
      },
      {
        "index": 41,
        "startSec": 477.26,
        "endSec": 481.46
      },
      {
        "index": 42,
        "startSec": 482.01,
        "endSec": 484.43
      },
      {
        "index": 43,
        "startSec": 484.98,
        "endSec": 487.87
      },
      {
        "index": 44,
        "startSec": 488.42,
        "endSec": 492.48
      },
      {
        "index": 45,
        "startSec": 493.03,
        "endSec": 506.45
      },
      {
        "index": 46,
        "startSec": 507,
        "endSec": 512.25
      },
      {
        "index": 47,
        "startSec": 512.8,
        "endSec": 516.75
      },
      {
        "index": 48,
        "startSec": 517.3,
        "endSec": 519.96
      },
      {
        "index": 49,
        "startSec": 520.51,
        "endSec": 524.46
      },
      {
        "index": 50,
        "startSec": 525.01,
        "endSec": 533.95
      },
      {
        "index": 51,
        "startSec": 534.5,
        "endSec": 536.91
      },
      {
        "index": 52,
        "startSec": 537.46,
        "endSec": 557.78
      },
      {
        "index": 53,
        "startSec": 558.33,
        "endSec": 573.98
      },
      {
        "index": 54,
        "startSec": 574.53,
        "endSec": 579.51
      },
      {
        "index": 55,
        "startSec": 580.06,
        "endSec": 585.54
      },
      {
        "index": 56,
        "startSec": 586.09,
        "endSec": 589.07
      },
      {
        "index": 57,
        "startSec": 589.62,
        "endSec": 593.39
      },
      {
        "index": 58,
        "startSec": 593.94,
        "endSec": 599.84
      },
      {
        "index": 59,
        "startSec": 600.39,
        "endSec": 607.51
      },
      {
        "index": 60,
        "startSec": 608.06,
        "endSec": 617.59
      },
      {
        "index": 61,
        "startSec": 618.14,
        "endSec": 627.72
      },
      {
        "index": 62,
        "startSec": 628.27,
        "endSec": 631.3
      },
      {
        "index": 63,
        "startSec": 631.85,
        "endSec": 644.96
      },
      {
        "index": 64,
        "startSec": 645.51,
        "endSec": 647.79
      },
      {
        "index": 65,
        "startSec": 648.34,
        "endSec": 650.44
      },
      {
        "index": 66,
        "startSec": 650.99,
        "endSec": 658.96
      },
      {
        "index": 67,
        "startSec": 659.51,
        "endSec": 674.1
      },
      {
        "index": 68,
        "startSec": 674.65,
        "endSec": 677.62
      },
      {
        "index": 69,
        "startSec": 678.17,
        "endSec": 681.42
      },
      {
        "index": 70,
        "startSec": 681.97,
        "endSec": 694.06
      },
      {
        "index": 71,
        "startSec": 694.61,
        "endSec": 703.63
      },
      {
        "index": 72,
        "startSec": 704.18,
        "endSec": 720.18
      },
      {
        "index": 73,
        "startSec": 720.73,
        "endSec": 741.54
      }
    ]
  },
  "alice_wonderland:11": {
    "audioUrl": "/reading/alice_wonderland/ch-11.m4a",
    "durationSec": 822,
    "voice": "thalia",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 27.39
      },
      {
        "index": 1,
        "startSec": 27.94,
        "endSec": 46.23
      },
      {
        "index": 2,
        "startSec": 46.78,
        "endSec": 60.47
      },
      {
        "index": 3,
        "startSec": 61.02,
        "endSec": 85.59
      },
      {
        "index": 4,
        "startSec": 86.14,
        "endSec": 111.36
      },
      {
        "index": 5,
        "startSec": 111.91,
        "endSec": 115.97
      },
      {
        "index": 6,
        "startSec": 116.52,
        "endSec": 118.37
      },
      {
        "index": 7,
        "startSec": 118.92,
        "endSec": 121.95
      },
      {
        "index": 8,
        "startSec": 122.5,
        "endSec": 125.06
      },
      {
        "index": 9,
        "startSec": 125.61,
        "endSec": 147.06
      },
      {
        "index": 10,
        "startSec": 147.61,
        "endSec": 154.5
      },
      {
        "index": 11,
        "startSec": 155.05,
        "endSec": 163.33
      },
      {
        "index": 12,
        "startSec": 163.88,
        "endSec": 176.9
      },
      {
        "index": 13,
        "startSec": 177.45,
        "endSec": 189.97
      },
      {
        "index": 14,
        "startSec": 190.52,
        "endSec": 192.23
      },
      {
        "index": 15,
        "startSec": 192.78,
        "endSec": 195.8
      },
      {
        "index": 16,
        "startSec": 196.35,
        "endSec": 198.19
      },
      {
        "index": 17,
        "startSec": 198.74,
        "endSec": 201.99
      },
      {
        "index": 18,
        "startSec": 202.54,
        "endSec": 211.29
      },
      {
        "index": 19,
        "startSec": 211.84,
        "endSec": 215.34
      },
      {
        "index": 20,
        "startSec": 215.89,
        "endSec": 218.83
      },
      {
        "index": 21,
        "startSec": 219.38,
        "endSec": 227.66
      },
      {
        "index": 22,
        "startSec": 228.21,
        "endSec": 237.18
      },
      {
        "index": 23,
        "startSec": 237.73,
        "endSec": 239.73
      },
      {
        "index": 24,
        "startSec": 240.28,
        "endSec": 249.4
      },
      {
        "index": 25,
        "startSec": 249.95,
        "endSec": 256.98
      },
      {
        "index": 26,
        "startSec": 257.53,
        "endSec": 260.93
      },
      {
        "index": 27,
        "startSec": 261.48,
        "endSec": 275.12
      },
      {
        "index": 28,
        "startSec": 275.67,
        "endSec": 280.18
      },
      {
        "index": 29,
        "startSec": 280.73,
        "endSec": 288.56
      },
      {
        "index": 30,
        "startSec": 289.11,
        "endSec": 295.82
      },
      {
        "index": 31,
        "startSec": 296.37,
        "endSec": 304.51
      },
      {
        "index": 32,
        "startSec": 305.06,
        "endSec": 315.62
      },
      {
        "index": 33,
        "startSec": 316.17,
        "endSec": 323.06
      },
      {
        "index": 34,
        "startSec": 323.61,
        "endSec": 326.56
      },
      {
        "index": 35,
        "startSec": 327.11,
        "endSec": 333.12
      },
      {
        "index": 36,
        "startSec": 333.67,
        "endSec": 335.86
      },
      {
        "index": 37,
        "startSec": 336.41,
        "endSec": 343.01
      },
      {
        "index": 38,
        "startSec": 343.56,
        "endSec": 350.22
      },
      {
        "index": 39,
        "startSec": 350.77,
        "endSec": 353.39
      },
      {
        "index": 40,
        "startSec": 353.94,
        "endSec": 405.53
      },
      {
        "index": 41,
        "startSec": 406.08,
        "endSec": 414.14
      },
      {
        "index": 42,
        "startSec": 414.69,
        "endSec": 428.41
      },
      {
        "index": 43,
        "startSec": 428.96,
        "endSec": 437.53
      },
      {
        "index": 44,
        "startSec": 438.08,
        "endSec": 465.47
      },
      {
        "index": 45,
        "startSec": 466.02,
        "endSec": 475.66
      },
      {
        "index": 46,
        "startSec": 476.21,
        "endSec": 493.62
      },
      {
        "index": 47,
        "startSec": 494.17,
        "endSec": 499.43
      },
      {
        "index": 48,
        "startSec": 499.98,
        "endSec": 516.77
      },
      {
        "index": 49,
        "startSec": 517.32,
        "endSec": 538.41
      },
      {
        "index": 50,
        "startSec": 538.96,
        "endSec": 547.01
      },
      {
        "index": 51,
        "startSec": 547.56,
        "endSec": 559.58
      },
      {
        "index": 52,
        "startSec": 560.13,
        "endSec": 567.15
      },
      {
        "index": 53,
        "startSec": 567.7,
        "endSec": 574.49
      },
      {
        "index": 54,
        "startSec": 575.04,
        "endSec": 578.91
      },
      {
        "index": 55,
        "startSec": 579.46,
        "endSec": 581.65
      },
      {
        "index": 56,
        "startSec": 582.2,
        "endSec": 587.94
      },
      {
        "index": 57,
        "startSec": 588.49,
        "endSec": 597.32
      },
      {
        "index": 58,
        "startSec": 597.87,
        "endSec": 619.53
      },
      {
        "index": 59,
        "startSec": 620.08,
        "endSec": 626.23
      },
      {
        "index": 60,
        "startSec": 626.78,
        "endSec": 658.42
      },
      {
        "index": 61,
        "startSec": 658.97,
        "endSec": 677.02
      },
      {
        "index": 62,
        "startSec": 677.57,
        "endSec": 708.79
      },
      {
        "index": 63,
        "startSec": 709.34,
        "endSec": 751.64
      },
      {
        "index": 64,
        "startSec": 752.19,
        "endSec": 783.73
      },
      {
        "index": 65,
        "startSec": 784.28,
        "endSec": 822.47
      }
    ]
  },
  "around_the_world_80_days_a2:0": {
    "audioUrl": "/audio/reading/around_the_world_80_days_a2/ch-00.mp3",
    "durationSec": 62,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 15.5
      },
      {
        "index": 1,
        "startSec": 16.05,
        "endSec": 29.13
      },
      {
        "index": 2,
        "startSec": 29.68,
        "endSec": 43.63
      },
      {
        "index": 3,
        "startSec": 44.18,
        "endSec": 62.48
      }
    ]
  },
  "around_the_world_80_days_a2:1": {
    "audioUrl": "/audio/reading/around_the_world_80_days_a2/ch-01.mp3",
    "durationSec": 53,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 11.66
      },
      {
        "index": 1,
        "startSec": 12.21,
        "endSec": 27.51
      },
      {
        "index": 2,
        "startSec": 28.06,
        "endSec": 41.33
      },
      {
        "index": 3,
        "startSec": 41.88,
        "endSec": 52.97
      }
    ]
  },
  "around_the_world_80_days_a2:2": {
    "audioUrl": "/audio/reading/around_the_world_80_days_a2/ch-02.mp3",
    "durationSec": 55,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 12.22
      },
      {
        "index": 1,
        "startSec": 12.77,
        "endSec": 25.83
      },
      {
        "index": 2,
        "startSec": 26.38,
        "endSec": 41.16
      },
      {
        "index": 3,
        "startSec": 41.71,
        "endSec": 54.7
      }
    ]
  },
  "around_the_world_80_days_a2:3": {
    "audioUrl": "/audio/reading/around_the_world_80_days_a2/ch-03.mp3",
    "durationSec": 58,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 15.91
      },
      {
        "index": 1,
        "startSec": 16.46,
        "endSec": 27.64
      },
      {
        "index": 2,
        "startSec": 28.19,
        "endSec": 42.26
      },
      {
        "index": 3,
        "startSec": 42.81,
        "endSec": 57.63
      }
    ]
  },
  "around_the_world_80_days_a2:4": {
    "audioUrl": "/audio/reading/around_the_world_80_days_a2/ch-04.mp3",
    "durationSec": 58,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 11.67
      },
      {
        "index": 1,
        "startSec": 12.22,
        "endSec": 27.49
      },
      {
        "index": 2,
        "startSec": 28.04,
        "endSec": 43.28
      },
      {
        "index": 3,
        "startSec": 43.83,
        "endSec": 57.74
      }
    ]
  },
  "around_the_world_80_days_a2:5": {
    "audioUrl": "/audio/reading/around_the_world_80_days_a2/ch-05.mp3",
    "durationSec": 55,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 13.34
      },
      {
        "index": 1,
        "startSec": 13.89,
        "endSec": 26.4
      },
      {
        "index": 2,
        "startSec": 26.95,
        "endSec": 39.59
      },
      {
        "index": 3,
        "startSec": 40.14,
        "endSec": 54.57
      }
    ]
  },
  "around_the_world_80_days_a2:6": {
    "audioUrl": "/audio/reading/around_the_world_80_days_a2/ch-06.mp3",
    "durationSec": 56,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 13.87
      },
      {
        "index": 1,
        "startSec": 14.42,
        "endSec": 28.83
      },
      {
        "index": 2,
        "startSec": 29.38,
        "endSec": 46.13
      },
      {
        "index": 3,
        "startSec": 46.68,
        "endSec": 56.36
      }
    ]
  },
  "around_the_world_80_days_a2:7": {
    "audioUrl": "/audio/reading/around_the_world_80_days_a2/ch-07.mp3",
    "durationSec": 68,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 18.24
      },
      {
        "index": 1,
        "startSec": 18.79,
        "endSec": 33.72
      },
      {
        "index": 2,
        "startSec": 34.27,
        "endSec": 47.4
      },
      {
        "index": 3,
        "startSec": 47.95,
        "endSec": 67.99
      }
    ]
  },
  "call_of_the_wild:0": {
    "audioUrl": "/reading/call_of_the_wild/ch-00.m4a",
    "durationSec": 1426,
    "voice": "atlas",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 8.47
      },
      {
        "index": 1,
        "startSec": 9.02,
        "endSec": 50.47
      },
      {
        "index": 2,
        "startSec": 51.02,
        "endSec": 110.78
      },
      {
        "index": 3,
        "startSec": 111.33,
        "endSec": 162.72
      },
      {
        "index": 4,
        "startSec": 163.27,
        "endSec": 215.26
      },
      {
        "index": 5,
        "startSec": 215.81,
        "endSec": 289.52
      },
      {
        "index": 6,
        "startSec": 290.07,
        "endSec": 336.21
      },
      {
        "index": 7,
        "startSec": 336.76,
        "endSec": 366.83
      },
      {
        "index": 8,
        "startSec": 367.38,
        "endSec": 377.29
      },
      {
        "index": 9,
        "startSec": 377.84,
        "endSec": 384.34
      },
      {
        "index": 10,
        "startSec": 384.89,
        "endSec": 453.04
      },
      {
        "index": 11,
        "startSec": 453.59,
        "endSec": 490.6
      },
      {
        "index": 12,
        "startSec": 491.15,
        "endSec": 507.41
      },
      {
        "index": 13,
        "startSec": 507.96,
        "endSec": 517.27
      },
      {
        "index": 14,
        "startSec": 517.82,
        "endSec": 524.05
      },
      {
        "index": 15,
        "startSec": 524.6,
        "endSec": 531.03
      },
      {
        "index": 16,
        "startSec": 531.58,
        "endSec": 535.5
      },
      {
        "index": 17,
        "startSec": 536.05,
        "endSec": 541.51
      },
      {
        "index": 18,
        "startSec": 542.06,
        "endSec": 548.49
      },
      {
        "index": 19,
        "startSec": 549.04,
        "endSec": 555.9
      },
      {
        "index": 20,
        "startSec": 556.45,
        "endSec": 564.73
      },
      {
        "index": 21,
        "startSec": 565.28,
        "endSec": 589.56
      },
      {
        "index": 22,
        "startSec": 590.11,
        "endSec": 640.88
      },
      {
        "index": 23,
        "startSec": 641.43,
        "endSec": 696.2
      },
      {
        "index": 24,
        "startSec": 696.75,
        "endSec": 755.64
      },
      {
        "index": 25,
        "startSec": 756.19,
        "endSec": 802.25
      },
      {
        "index": 26,
        "startSec": 802.8,
        "endSec": 828.83
      },
      {
        "index": 27,
        "startSec": 829.38,
        "endSec": 833.24
      },
      {
        "index": 28,
        "startSec": 833.79,
        "endSec": 838.74
      },
      {
        "index": 29,
        "startSec": 839.29,
        "endSec": 849.24
      },
      {
        "index": 30,
        "startSec": 849.79,
        "endSec": 871.27
      },
      {
        "index": 31,
        "startSec": 871.82,
        "endSec": 884.59
      },
      {
        "index": 32,
        "startSec": 885.14,
        "endSec": 945.17
      },
      {
        "index": 33,
        "startSec": 945.72,
        "endSec": 996.49
      },
      {
        "index": 34,
        "startSec": 997.04,
        "endSec": 1008.35
      },
      {
        "index": 35,
        "startSec": 1008.9,
        "endSec": 1016.03
      },
      {
        "index": 36,
        "startSec": 1016.58,
        "endSec": 1025.71
      },
      {
        "index": 37,
        "startSec": 1026.26,
        "endSec": 1035
      },
      {
        "index": 38,
        "startSec": 1035.55,
        "endSec": 1069.78
      },
      {
        "index": 39,
        "startSec": 1070.33,
        "endSec": 1091.21
      },
      {
        "index": 40,
        "startSec": 1091.76,
        "endSec": 1172.85
      },
      {
        "index": 41,
        "startSec": 1173.4,
        "endSec": 1198.98
      },
      {
        "index": 42,
        "startSec": 1199.53,
        "endSec": 1212.65
      },
      {
        "index": 43,
        "startSec": 1213.2,
        "endSec": 1221.47
      },
      {
        "index": 44,
        "startSec": 1222.02,
        "endSec": 1231.98
      },
      {
        "index": 45,
        "startSec": 1232.53,
        "endSec": 1259.24
      },
      {
        "index": 46,
        "startSec": 1259.79,
        "endSec": 1263.37
      },
      {
        "index": 47,
        "startSec": 1263.92,
        "endSec": 1314.33
      },
      {
        "index": 48,
        "startSec": 1314.88,
        "endSec": 1363.39
      },
      {
        "index": 49,
        "startSec": 1363.94,
        "endSec": 1426.07
      }
    ]
  },
  "call_of_the_wild:1": {
    "audioUrl": "/reading/call_of_the_wild/ch-01.m4a",
    "durationSec": 1256,
    "voice": "atlas",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 43.68
      },
      {
        "index": 1,
        "startSec": 44.23,
        "endSec": 86.58
      },
      {
        "index": 2,
        "startSec": 87.13,
        "endSec": 136.36
      },
      {
        "index": 3,
        "startSec": 136.91,
        "endSec": 195.8
      },
      {
        "index": 4,
        "startSec": 196.35,
        "endSec": 285.27
      },
      {
        "index": 5,
        "startSec": 285.82,
        "endSec": 295.6
      },
      {
        "index": 6,
        "startSec": 296.15,
        "endSec": 380.67
      },
      {
        "index": 7,
        "startSec": 381.22,
        "endSec": 450.82
      },
      {
        "index": 8,
        "startSec": 451.37,
        "endSec": 510
      },
      {
        "index": 9,
        "startSec": 510.55,
        "endSec": 581.38
      },
      {
        "index": 10,
        "startSec": 581.93,
        "endSec": 609.47
      },
      {
        "index": 11,
        "startSec": 610.02,
        "endSec": 677.46
      },
      {
        "index": 12,
        "startSec": 678.01,
        "endSec": 688.77
      },
      {
        "index": 13,
        "startSec": 689.32,
        "endSec": 703.16
      },
      {
        "index": 14,
        "startSec": 703.71,
        "endSec": 764.15
      },
      {
        "index": 15,
        "startSec": 764.7,
        "endSec": 778.63
      },
      {
        "index": 16,
        "startSec": 779.18,
        "endSec": 847.53
      },
      {
        "index": 17,
        "startSec": 848.08,
        "endSec": 902.74
      },
      {
        "index": 18,
        "startSec": 903.29,
        "endSec": 942.71
      },
      {
        "index": 19,
        "startSec": 943.26,
        "endSec": 988.88
      },
      {
        "index": 20,
        "startSec": 989.43,
        "endSec": 994.59
      },
      {
        "index": 21,
        "startSec": 995.14,
        "endSec": 1042.92
      },
      {
        "index": 22,
        "startSec": 1043.47,
        "endSec": 1086.96
      },
      {
        "index": 23,
        "startSec": 1087.51,
        "endSec": 1162.1
      },
      {
        "index": 24,
        "startSec": 1162.65,
        "endSec": 1233.31
      },
      {
        "index": 25,
        "startSec": 1233.86,
        "endSec": 1256.38
      }
    ]
  },
  "call_of_the_wild:2": {
    "audioUrl": "/reading/call_of_the_wild/ch-02.m4a",
    "durationSec": 1953,
    "voice": "atlas",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 35.16
      },
      {
        "index": 1,
        "startSec": 35.71,
        "endSec": 99.96
      },
      {
        "index": 2,
        "startSec": 100.51,
        "endSec": 148.4
      },
      {
        "index": 3,
        "startSec": 148.95,
        "endSec": 163.27
      },
      {
        "index": 4,
        "startSec": 163.82,
        "endSec": 191.89
      },
      {
        "index": 5,
        "startSec": 192.44,
        "endSec": 251.89
      },
      {
        "index": 6,
        "startSec": 252.44,
        "endSec": 337.73
      },
      {
        "index": 7,
        "startSec": 338.28,
        "endSec": 394.66
      },
      {
        "index": 8,
        "startSec": 395.21,
        "endSec": 462.83
      },
      {
        "index": 9,
        "startSec": 463.38,
        "endSec": 474.98
      },
      {
        "index": 10,
        "startSec": 475.53,
        "endSec": 500.56
      },
      {
        "index": 11,
        "startSec": 501.11,
        "endSec": 550.73
      },
      {
        "index": 12,
        "startSec": 551.28,
        "endSec": 598.21
      },
      {
        "index": 13,
        "startSec": 598.76,
        "endSec": 620.98
      },
      {
        "index": 14,
        "startSec": 621.53,
        "endSec": 659.73
      },
      {
        "index": 15,
        "startSec": 660.28,
        "endSec": 682.84
      },
      {
        "index": 16,
        "startSec": 683.39,
        "endSec": 740.97
      },
      {
        "index": 17,
        "startSec": 741.52,
        "endSec": 824.21
      },
      {
        "index": 18,
        "startSec": 824.76,
        "endSec": 851.42
      },
      {
        "index": 19,
        "startSec": 851.97,
        "endSec": 857.83
      },
      {
        "index": 20,
        "startSec": 858.38,
        "endSec": 876.22
      },
      {
        "index": 21,
        "startSec": 876.77,
        "endSec": 927.85
      },
      {
        "index": 22,
        "startSec": 928.4,
        "endSec": 991.92
      },
      {
        "index": 23,
        "startSec": 992.47,
        "endSec": 1026.46
      },
      {
        "index": 24,
        "startSec": 1027.01,
        "endSec": 1082.22
      },
      {
        "index": 25,
        "startSec": 1082.77,
        "endSec": 1136.42
      },
      {
        "index": 26,
        "startSec": 1136.97,
        "endSec": 1184.02
      },
      {
        "index": 27,
        "startSec": 1184.57,
        "endSec": 1249.92
      },
      {
        "index": 28,
        "startSec": 1250.47,
        "endSec": 1295.57
      },
      {
        "index": 29,
        "startSec": 1296.12,
        "endSec": 1365.88
      },
      {
        "index": 30,
        "startSec": 1366.43,
        "endSec": 1429.51
      },
      {
        "index": 31,
        "startSec": 1430.06,
        "endSec": 1484.19
      },
      {
        "index": 32,
        "startSec": 1484.74,
        "endSec": 1517.12
      },
      {
        "index": 33,
        "startSec": 1517.67,
        "endSec": 1592.7
      },
      {
        "index": 34,
        "startSec": 1593.25,
        "endSec": 1638.15
      },
      {
        "index": 35,
        "startSec": 1638.7,
        "endSec": 1671.21
      },
      {
        "index": 36,
        "startSec": 1671.76,
        "endSec": 1731
      },
      {
        "index": 37,
        "startSec": 1731.55,
        "endSec": 1761.98
      },
      {
        "index": 38,
        "startSec": 1762.53,
        "endSec": 1812.29
      },
      {
        "index": 39,
        "startSec": 1812.84,
        "endSec": 1843.51
      },
      {
        "index": 40,
        "startSec": 1844.06,
        "endSec": 1894.98
      },
      {
        "index": 41,
        "startSec": 1895.53,
        "endSec": 1952.72
      }
    ]
  },
  "call_of_the_wild:3": {
    "audioUrl": "/reading/call_of_the_wild/ch-03.m4a",
    "durationSec": 1225,
    "voice": "atlas",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 19.09
      },
      {
        "index": 1,
        "startSec": 19.64,
        "endSec": 26.33
      },
      {
        "index": 2,
        "startSec": 26.88,
        "endSec": 35.68
      },
      {
        "index": 3,
        "startSec": 36.23,
        "endSec": 63.09
      },
      {
        "index": 4,
        "startSec": 63.64,
        "endSec": 75.03
      },
      {
        "index": 5,
        "startSec": 75.58,
        "endSec": 79.68
      },
      {
        "index": 6,
        "startSec": 80.23,
        "endSec": 102.88
      },
      {
        "index": 7,
        "startSec": 103.43,
        "endSec": 111.78
      },
      {
        "index": 8,
        "startSec": 112.33,
        "endSec": 171.42
      },
      {
        "index": 9,
        "startSec": 171.97,
        "endSec": 207.93
      },
      {
        "index": 10,
        "startSec": 208.48,
        "endSec": 254.47
      },
      {
        "index": 11,
        "startSec": 255.02,
        "endSec": 258.02
      },
      {
        "index": 12,
        "startSec": 258.57,
        "endSec": 276.29
      },
      {
        "index": 13,
        "startSec": 276.84,
        "endSec": 301.28
      },
      {
        "index": 14,
        "startSec": 301.83,
        "endSec": 338.77
      },
      {
        "index": 15,
        "startSec": 339.32,
        "endSec": 371.94
      },
      {
        "index": 16,
        "startSec": 372.49,
        "endSec": 391.89
      },
      {
        "index": 17,
        "startSec": 392.44,
        "endSec": 403.82
      },
      {
        "index": 18,
        "startSec": 404.37,
        "endSec": 431.56
      },
      {
        "index": 19,
        "startSec": 432.11,
        "endSec": 466.23
      },
      {
        "index": 20,
        "startSec": 466.78,
        "endSec": 513.11
      },
      {
        "index": 21,
        "startSec": 513.66,
        "endSec": 539.52
      },
      {
        "index": 22,
        "startSec": 540.07,
        "endSec": 613.54
      },
      {
        "index": 23,
        "startSec": 614.09,
        "endSec": 677.36
      },
      {
        "index": 24,
        "startSec": 677.91,
        "endSec": 762.28
      },
      {
        "index": 25,
        "startSec": 762.83,
        "endSec": 828.41
      },
      {
        "index": 26,
        "startSec": 828.96,
        "endSec": 861.97
      },
      {
        "index": 27,
        "startSec": 862.52,
        "endSec": 907.14
      },
      {
        "index": 28,
        "startSec": 907.69,
        "endSec": 963.75
      },
      {
        "index": 29,
        "startSec": 964.3,
        "endSec": 1007.17
      },
      {
        "index": 30,
        "startSec": 1007.72,
        "endSec": 1056.82
      },
      {
        "index": 31,
        "startSec": 1057.37,
        "endSec": 1100.51
      },
      {
        "index": 32,
        "startSec": 1101.06,
        "endSec": 1154.25
      },
      {
        "index": 33,
        "startSec": 1154.8,
        "endSec": 1199.68
      },
      {
        "index": 34,
        "startSec": 1200.23,
        "endSec": 1225.46
      }
    ]
  },
  "call_of_the_wild:4": {
    "audioUrl": "/reading/call_of_the_wild/ch-04.m4a",
    "durationSec": 2036,
    "voice": "atlas",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 37.2
      },
      {
        "index": 1,
        "startSec": 37.75,
        "endSec": 108.88
      },
      {
        "index": 2,
        "startSec": 109.43,
        "endSec": 123.43
      },
      {
        "index": 3,
        "startSec": 123.98,
        "endSec": 165.91
      },
      {
        "index": 4,
        "startSec": 166.46,
        "endSec": 222.1
      },
      {
        "index": 5,
        "startSec": 222.65,
        "endSec": 260.64
      },
      {
        "index": 6,
        "startSec": 261.19,
        "endSec": 306.4
      },
      {
        "index": 7,
        "startSec": 306.95,
        "endSec": 312.61
      },
      {
        "index": 8,
        "startSec": 313.16,
        "endSec": 323.06
      },
      {
        "index": 9,
        "startSec": 323.61,
        "endSec": 331.37
      },
      {
        "index": 10,
        "startSec": 331.92,
        "endSec": 336.27
      },
      {
        "index": 11,
        "startSec": 336.82,
        "endSec": 343.61
      },
      {
        "index": 12,
        "startSec": 344.16,
        "endSec": 346.28
      },
      {
        "index": 13,
        "startSec": 346.83,
        "endSec": 350.16
      },
      {
        "index": 14,
        "startSec": 350.71,
        "endSec": 360.61
      },
      {
        "index": 15,
        "startSec": 361.16,
        "endSec": 366.69
      },
      {
        "index": 16,
        "startSec": 367.24,
        "endSec": 373.37
      },
      {
        "index": 17,
        "startSec": 373.92,
        "endSec": 385.52
      },
      {
        "index": 18,
        "startSec": 386.07,
        "endSec": 395.17
      },
      {
        "index": 19,
        "startSec": 395.72,
        "endSec": 400.59
      },
      {
        "index": 20,
        "startSec": 401.14,
        "endSec": 417.12
      },
      {
        "index": 21,
        "startSec": 417.67,
        "endSec": 432.39
      },
      {
        "index": 22,
        "startSec": 432.94,
        "endSec": 439.79
      },
      {
        "index": 23,
        "startSec": 440.34,
        "endSec": 448.71
      },
      {
        "index": 24,
        "startSec": 449.26,
        "endSec": 457.05
      },
      {
        "index": 25,
        "startSec": 457.6,
        "endSec": 469.69
      },
      {
        "index": 26,
        "startSec": 470.24,
        "endSec": 498.04
      },
      {
        "index": 27,
        "startSec": 498.59,
        "endSec": 512.92
      },
      {
        "index": 28,
        "startSec": 513.47,
        "endSec": 519.66
      },
      {
        "index": 29,
        "startSec": 520.21,
        "endSec": 536.9
      },
      {
        "index": 30,
        "startSec": 537.45,
        "endSec": 606.74
      },
      {
        "index": 31,
        "startSec": 607.29,
        "endSec": 653.52
      },
      {
        "index": 32,
        "startSec": 654.07,
        "endSec": 699.86
      },
      {
        "index": 33,
        "startSec": 700.41,
        "endSec": 770.7
      },
      {
        "index": 34,
        "startSec": 771.25,
        "endSec": 825.49
      },
      {
        "index": 35,
        "startSec": 826.04,
        "endSec": 858.09
      },
      {
        "index": 36,
        "startSec": 858.64,
        "endSec": 908.32
      },
      {
        "index": 37,
        "startSec": 908.87,
        "endSec": 965.56
      },
      {
        "index": 38,
        "startSec": 966.11,
        "endSec": 1015.17
      },
      {
        "index": 39,
        "startSec": 1015.72,
        "endSec": 1061.3
      },
      {
        "index": 40,
        "startSec": 1061.85,
        "endSec": 1123.47
      },
      {
        "index": 41,
        "startSec": 1124.02,
        "endSec": 1210.72
      },
      {
        "index": 42,
        "startSec": 1211.27,
        "endSec": 1272.94
      },
      {
        "index": 43,
        "startSec": 1273.49,
        "endSec": 1295.17
      },
      {
        "index": 44,
        "startSec": 1295.72,
        "endSec": 1350.88
      },
      {
        "index": 45,
        "startSec": 1351.43,
        "endSec": 1405.02
      },
      {
        "index": 46,
        "startSec": 1405.57,
        "endSec": 1458.27
      },
      {
        "index": 47,
        "startSec": 1458.82,
        "endSec": 1529.08
      },
      {
        "index": 48,
        "startSec": 1529.63,
        "endSec": 1594.45
      },
      {
        "index": 49,
        "startSec": 1595,
        "endSec": 1635
      },
      {
        "index": 50,
        "startSec": 1635.55,
        "endSec": 1683.13
      },
      {
        "index": 51,
        "startSec": 1683.68,
        "endSec": 1703.08
      },
      {
        "index": 52,
        "startSec": 1703.63,
        "endSec": 1718.35
      },
      {
        "index": 53,
        "startSec": 1718.9,
        "endSec": 1730.03
      },
      {
        "index": 54,
        "startSec": 1730.58,
        "endSec": 1741.3
      },
      {
        "index": 55,
        "startSec": 1741.85,
        "endSec": 1792.71
      },
      {
        "index": 56,
        "startSec": 1793.26,
        "endSec": 1869.19
      },
      {
        "index": 57,
        "startSec": 1869.74,
        "endSec": 1894.06
      },
      {
        "index": 58,
        "startSec": 1894.61,
        "endSec": 1901.88
      },
      {
        "index": 59,
        "startSec": 1902.43,
        "endSec": 1908.62
      },
      {
        "index": 60,
        "startSec": 1909.17,
        "endSec": 1918.67
      },
      {
        "index": 61,
        "startSec": 1919.22,
        "endSec": 1950.04
      },
      {
        "index": 62,
        "startSec": 1950.59,
        "endSec": 1983.78
      },
      {
        "index": 63,
        "startSec": 1984.33,
        "endSec": 2028.1
      },
      {
        "index": 64,
        "startSec": 2028.65,
        "endSec": 2031.32
      },
      {
        "index": 65,
        "startSec": 2031.87,
        "endSec": 2035.73
      }
    ]
  },
  "call_of_the_wild:5": {
    "audioUrl": "/reading/call_of_the_wild/ch-05.m4a",
    "durationSec": 1809,
    "voice": "atlas",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 34.89
      },
      {
        "index": 1,
        "startSec": 35.44,
        "endSec": 97.92
      },
      {
        "index": 2,
        "startSec": 98.47,
        "endSec": 152.23
      },
      {
        "index": 3,
        "startSec": 152.78,
        "endSec": 228.87
      },
      {
        "index": 4,
        "startSec": 229.42,
        "endSec": 249.67
      },
      {
        "index": 5,
        "startSec": 250.22,
        "endSec": 315.23
      },
      {
        "index": 6,
        "startSec": 315.78,
        "endSec": 360.39
      },
      {
        "index": 7,
        "startSec": 360.94,
        "endSec": 410.48
      },
      {
        "index": 8,
        "startSec": 411.03,
        "endSec": 472.73
      },
      {
        "index": 9,
        "startSec": 473.28,
        "endSec": 528.98
      },
      {
        "index": 10,
        "startSec": 529.53,
        "endSec": 575.97
      },
      {
        "index": 11,
        "startSec": 576.52,
        "endSec": 623.97
      },
      {
        "index": 12,
        "startSec": 624.52,
        "endSec": 676.3
      },
      {
        "index": 13,
        "startSec": 676.85,
        "endSec": 681.79
      },
      {
        "index": 14,
        "startSec": 682.34,
        "endSec": 690.43
      },
      {
        "index": 15,
        "startSec": 690.98,
        "endSec": 698.89
      },
      {
        "index": 16,
        "startSec": 699.44,
        "endSec": 704.1
      },
      {
        "index": 17,
        "startSec": 704.65,
        "endSec": 742.43
      },
      {
        "index": 18,
        "startSec": 742.98,
        "endSec": 804.25
      },
      {
        "index": 19,
        "startSec": 804.8,
        "endSec": 839.62
      },
      {
        "index": 20,
        "startSec": 840.17,
        "endSec": 881.33
      },
      {
        "index": 21,
        "startSec": 881.88,
        "endSec": 936.03
      },
      {
        "index": 22,
        "startSec": 936.58,
        "endSec": 964.26
      },
      {
        "index": 23,
        "startSec": 964.81,
        "endSec": 1004.14
      },
      {
        "index": 24,
        "startSec": 1004.69,
        "endSec": 1051.79
      },
      {
        "index": 25,
        "startSec": 1052.34,
        "endSec": 1107.01
      },
      {
        "index": 26,
        "startSec": 1107.56,
        "endSec": 1136.65
      },
      {
        "index": 27,
        "startSec": 1137.2,
        "endSec": 1145.73
      },
      {
        "index": 28,
        "startSec": 1146.28,
        "endSec": 1199.27
      },
      {
        "index": 29,
        "startSec": 1199.82,
        "endSec": 1206.18
      },
      {
        "index": 30,
        "startSec": 1206.73,
        "endSec": 1215.59
      },
      {
        "index": 31,
        "startSec": 1216.14,
        "endSec": 1221.26
      },
      {
        "index": 32,
        "startSec": 1221.81,
        "endSec": 1236.98
      },
      {
        "index": 33,
        "startSec": 1237.53,
        "endSec": 1273.59
      },
      {
        "index": 34,
        "startSec": 1274.14,
        "endSec": 1285.12
      },
      {
        "index": 35,
        "startSec": 1285.67,
        "endSec": 1313.04
      },
      {
        "index": 36,
        "startSec": 1313.59,
        "endSec": 1317.38
      },
      {
        "index": 37,
        "startSec": 1317.93,
        "endSec": 1329.11
      },
      {
        "index": 38,
        "startSec": 1329.66,
        "endSec": 1396.83
      },
      {
        "index": 39,
        "startSec": 1397.38,
        "endSec": 1419.26
      },
      {
        "index": 40,
        "startSec": 1419.81,
        "endSec": 1427.26
      },
      {
        "index": 41,
        "startSec": 1427.81,
        "endSec": 1461.47
      },
      {
        "index": 42,
        "startSec": 1462.02,
        "endSec": 1521.79
      },
      {
        "index": 43,
        "startSec": 1522.34,
        "endSec": 1537.18
      },
      {
        "index": 44,
        "startSec": 1537.73,
        "endSec": 1540.79
      },
      {
        "index": 45,
        "startSec": 1541.34,
        "endSec": 1546.34
      },
      {
        "index": 46,
        "startSec": 1546.89,
        "endSec": 1564.2
      },
      {
        "index": 47,
        "startSec": 1564.75,
        "endSec": 1586.81
      },
      {
        "index": 48,
        "startSec": 1587.36,
        "endSec": 1611.35
      },
      {
        "index": 49,
        "startSec": 1611.9,
        "endSec": 1613.68
      },
      {
        "index": 50,
        "startSec": 1614.23,
        "endSec": 1620.43
      },
      {
        "index": 51,
        "startSec": 1620.98,
        "endSec": 1625.2
      },
      {
        "index": 52,
        "startSec": 1625.75,
        "endSec": 1638.66
      },
      {
        "index": 53,
        "startSec": 1639.21,
        "endSec": 1641.45
      },
      {
        "index": 54,
        "startSec": 1642,
        "endSec": 1658.54
      },
      {
        "index": 55,
        "startSec": 1659.09,
        "endSec": 1660.52
      },
      {
        "index": 56,
        "startSec": 1661.07,
        "endSec": 1714.14
      },
      {
        "index": 57,
        "startSec": 1714.69,
        "endSec": 1755.34
      },
      {
        "index": 58,
        "startSec": 1755.89,
        "endSec": 1770.5
      },
      {
        "index": 59,
        "startSec": 1771.05,
        "endSec": 1780.81
      },
      {
        "index": 60,
        "startSec": 1781.36,
        "endSec": 1794.78
      },
      {
        "index": 61,
        "startSec": 1795.33,
        "endSec": 1809.34
      }
    ]
  },
  "call_of_the_wild:6": {
    "audioUrl": "/reading/call_of_the_wild/ch-06.m4a",
    "durationSec": 2364,
    "voice": "atlas",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 47.44
      },
      {
        "index": 1,
        "startSec": 47.99,
        "endSec": 83.85
      },
      {
        "index": 2,
        "startSec": 84.4,
        "endSec": 127.55
      },
      {
        "index": 3,
        "startSec": 128.1,
        "endSec": 173.96
      },
      {
        "index": 4,
        "startSec": 174.51,
        "endSec": 225.05
      },
      {
        "index": 5,
        "startSec": 225.6,
        "endSec": 277.35
      },
      {
        "index": 6,
        "startSec": 277.9,
        "endSec": 315.86
      },
      {
        "index": 7,
        "startSec": 316.41,
        "endSec": 339.69
      },
      {
        "index": 8,
        "startSec": 340.24,
        "endSec": 418.28
      },
      {
        "index": 9,
        "startSec": 418.83,
        "endSec": 483.44
      },
      {
        "index": 10,
        "startSec": 483.99,
        "endSec": 550.12
      },
      {
        "index": 11,
        "startSec": 550.67,
        "endSec": 599.1
      },
      {
        "index": 12,
        "startSec": 599.65,
        "endSec": 654.9
      },
      {
        "index": 13,
        "startSec": 655.45,
        "endSec": 692.28
      },
      {
        "index": 14,
        "startSec": 692.83,
        "endSec": 730.31
      },
      {
        "index": 15,
        "startSec": 730.86,
        "endSec": 783.44
      },
      {
        "index": 16,
        "startSec": 783.99,
        "endSec": 824.64
      },
      {
        "index": 17,
        "startSec": 825.19,
        "endSec": 843.94
      },
      {
        "index": 18,
        "startSec": 844.49,
        "endSec": 887.22
      },
      {
        "index": 19,
        "startSec": 887.77,
        "endSec": 946.11
      },
      {
        "index": 20,
        "startSec": 946.66,
        "endSec": 1017.89
      },
      {
        "index": 21,
        "startSec": 1018.44,
        "endSec": 1118.55
      },
      {
        "index": 22,
        "startSec": 1119.1,
        "endSec": 1126.32
      },
      {
        "index": 23,
        "startSec": 1126.87,
        "endSec": 1130.24
      },
      {
        "index": 24,
        "startSec": 1130.79,
        "endSec": 1134.73
      },
      {
        "index": 25,
        "startSec": 1135.28,
        "endSec": 1198.13
      },
      {
        "index": 26,
        "startSec": 1198.68,
        "endSec": 1255.06
      },
      {
        "index": 27,
        "startSec": 1255.61,
        "endSec": 1307.4
      },
      {
        "index": 28,
        "startSec": 1307.95,
        "endSec": 1364.07
      },
      {
        "index": 29,
        "startSec": 1364.62,
        "endSec": 1402.71
      },
      {
        "index": 30,
        "startSec": 1403.26,
        "endSec": 1438.81
      },
      {
        "index": 31,
        "startSec": 1439.36,
        "endSec": 1479.85
      },
      {
        "index": 32,
        "startSec": 1480.4,
        "endSec": 1547.18
      },
      {
        "index": 33,
        "startSec": 1547.73,
        "endSec": 1585.12
      },
      {
        "index": 34,
        "startSec": 1585.67,
        "endSec": 1630.44
      },
      {
        "index": 35,
        "startSec": 1630.99,
        "endSec": 1671.69
      },
      {
        "index": 36,
        "startSec": 1672.24,
        "endSec": 1695.61
      },
      {
        "index": 37,
        "startSec": 1696.16,
        "endSec": 1758.48
      },
      {
        "index": 38,
        "startSec": 1759.03,
        "endSec": 1840.82
      },
      {
        "index": 39,
        "startSec": 1841.37,
        "endSec": 1903.91
      },
      {
        "index": 40,
        "startSec": 1904.46,
        "endSec": 1971.81
      },
      {
        "index": 41,
        "startSec": 1972.36,
        "endSec": 2028.73
      },
      {
        "index": 42,
        "startSec": 2029.28,
        "endSec": 2085.76
      },
      {
        "index": 43,
        "startSec": 2086.31,
        "endSec": 2136.32
      },
      {
        "index": 44,
        "startSec": 2136.87,
        "endSec": 2176.74
      },
      {
        "index": 45,
        "startSec": 2177.29,
        "endSec": 2227.22
      },
      {
        "index": 46,
        "startSec": 2227.77,
        "endSec": 2262.83
      },
      {
        "index": 47,
        "startSec": 2263.38,
        "endSec": 2297.2
      },
      {
        "index": 48,
        "startSec": 2297.75,
        "endSec": 2338.66
      },
      {
        "index": 49,
        "startSec": 2339.21,
        "endSec": 2363.88
      }
    ]
  },
  "christmas_carol_a2:0": {
    "audioUrl": "/audio/reading/christmas_carol_a2/ch-00.mp3",
    "durationSec": 60,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 13.77
      },
      {
        "index": 1,
        "startSec": 14.32,
        "endSec": 29.46
      },
      {
        "index": 2,
        "startSec": 30.01,
        "endSec": 44.54
      },
      {
        "index": 3,
        "startSec": 45.09,
        "endSec": 60.12
      }
    ]
  },
  "christmas_carol_a2:1": {
    "audioUrl": "/audio/reading/christmas_carol_a2/ch-01.mp3",
    "durationSec": 53,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 15.28
      },
      {
        "index": 1,
        "startSec": 15.83,
        "endSec": 30.2
      },
      {
        "index": 2,
        "startSec": 30.75,
        "endSec": 42.21
      },
      {
        "index": 3,
        "startSec": 42.76,
        "endSec": 52.97
      }
    ]
  },
  "christmas_carol_a2:2": {
    "audioUrl": "/audio/reading/christmas_carol_a2/ch-02.mp3",
    "durationSec": 53,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 14.2
      },
      {
        "index": 1,
        "startSec": 14.75,
        "endSec": 29.72
      },
      {
        "index": 2,
        "startSec": 30.27,
        "endSec": 40.68
      },
      {
        "index": 3,
        "startSec": 41.23,
        "endSec": 53
      }
    ]
  },
  "christmas_carol_a2:3": {
    "audioUrl": "/audio/reading/christmas_carol_a2/ch-03.mp3",
    "durationSec": 62,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 17.19
      },
      {
        "index": 1,
        "startSec": 17.74,
        "endSec": 31.72
      },
      {
        "index": 2,
        "startSec": 32.27,
        "endSec": 46.36
      },
      {
        "index": 3,
        "startSec": 46.91,
        "endSec": 61.84
      }
    ]
  },
  "christmas_carol_a2:4": {
    "audioUrl": "/audio/reading/christmas_carol_a2/ch-04.mp3",
    "durationSec": 53,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 15.74
      },
      {
        "index": 1,
        "startSec": 16.29,
        "endSec": 28.63
      },
      {
        "index": 2,
        "startSec": 29.18,
        "endSec": 39.38
      },
      {
        "index": 3,
        "startSec": 39.93,
        "endSec": 53.42
      }
    ]
  },
  "christmas_carol_a2:5": {
    "audioUrl": "/audio/reading/christmas_carol_a2/ch-05.mp3",
    "durationSec": 55,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 12.03
      },
      {
        "index": 1,
        "startSec": 12.58,
        "endSec": 24.03
      },
      {
        "index": 2,
        "startSec": 24.58,
        "endSec": 38.76
      },
      {
        "index": 3,
        "startSec": 39.31,
        "endSec": 55
      }
    ]
  },
  "christmas_carol_a2:6": {
    "audioUrl": "/audio/reading/christmas_carol_a2/ch-06.mp3",
    "durationSec": 58,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 13.64
      },
      {
        "index": 1,
        "startSec": 14.19,
        "endSec": 29.81
      },
      {
        "index": 2,
        "startSec": 30.36,
        "endSec": 42.96
      },
      {
        "index": 3,
        "startSec": 43.51,
        "endSec": 58.23
      }
    ]
  },
  "christmas_carol_a2:7": {
    "audioUrl": "/audio/reading/christmas_carol_a2/ch-07.mp3",
    "durationSec": 57,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 14.98
      },
      {
        "index": 1,
        "startSec": 15.54,
        "endSec": 27.47
      },
      {
        "index": 2,
        "startSec": 28.02,
        "endSec": 41.47
      },
      {
        "index": 3,
        "startSec": 42.02,
        "endSec": 56.54
      }
    ]
  },
  "cinderella:0": {
    "audioUrl": "/audio/reading/cinderella/ch-00.mp3",
    "durationSec": 42,
    "voice": "thalia",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 15.52
      },
      {
        "index": 1,
        "startSec": 16.07,
        "endSec": 30.91
      },
      {
        "index": 2,
        "startSec": 31.46,
        "endSec": 41.95
      }
    ]
  },
  "cinderella:1": {
    "audioUrl": "/audio/reading/cinderella/ch-01.mp3",
    "durationSec": 42,
    "voice": "thalia",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 11.59
      },
      {
        "index": 1,
        "startSec": 12.14,
        "endSec": 32.49
      },
      {
        "index": 2,
        "startSec": 33.04,
        "endSec": 42.37
      }
    ]
  },
  "cinderella:2": {
    "audioUrl": "/audio/reading/cinderella/ch-02.mp3",
    "durationSec": 45,
    "voice": "thalia",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 15.25
      },
      {
        "index": 1,
        "startSec": 15.8,
        "endSec": 31.52
      },
      {
        "index": 2,
        "startSec": 32.07,
        "endSec": 44.99
      }
    ]
  },
  "cinderella:3": {
    "audioUrl": "/audio/reading/cinderella/ch-03.mp3",
    "durationSec": 53,
    "voice": "thalia",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 15.49
      },
      {
        "index": 1,
        "startSec": 16.04,
        "endSec": 30.09
      },
      {
        "index": 2,
        "startSec": 30.64,
        "endSec": 52.8
      }
    ]
  },
  "frankenstein:0": {
    "audioUrl": "/reading/frankenstein/ch-00.m4a",
    "durationSec": 443,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 1.81
      },
      {
        "index": 1,
        "startSec": 2.36,
        "endSec": 5.17
      },
      {
        "index": 2,
        "startSec": 5.72,
        "endSec": 21.75
      },
      {
        "index": 3,
        "startSec": 22.3,
        "endSec": 161.49
      },
      {
        "index": 4,
        "startSec": 162.04,
        "endSec": 220.49
      },
      {
        "index": 5,
        "startSec": 221.04,
        "endSec": 255.99
      },
      {
        "index": 6,
        "startSec": 256.54,
        "endSec": 312.66
      },
      {
        "index": 7,
        "startSec": 313.21,
        "endSec": 354.96
      },
      {
        "index": 8,
        "startSec": 355.51,
        "endSec": 389.03
      },
      {
        "index": 9,
        "startSec": 389.58,
        "endSec": 425.81
      },
      {
        "index": 10,
        "startSec": 426.36,
        "endSec": 438.47
      },
      {
        "index": 11,
        "startSec": 439.02,
        "endSec": 440.55
      },
      {
        "index": 12,
        "startSec": 441.1,
        "endSec": 442.57
      }
    ]
  },
  "frankenstein:1": {
    "audioUrl": "/reading/frankenstein/ch-01.m4a",
    "durationSec": 482,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 1.61
      },
      {
        "index": 1,
        "startSec": 2.16,
        "endSec": 5.31
      },
      {
        "index": 2,
        "startSec": 5.86,
        "endSec": 25.6
      },
      {
        "index": 3,
        "startSec": 26.15,
        "endSec": 140.81
      },
      {
        "index": 4,
        "startSec": 141.36,
        "endSec": 192.4
      },
      {
        "index": 5,
        "startSec": 192.95,
        "endSec": 335.89
      },
      {
        "index": 6,
        "startSec": 336.44,
        "endSec": 377.1
      },
      {
        "index": 7,
        "startSec": 377.65,
        "endSec": 446.06
      },
      {
        "index": 8,
        "startSec": 446.61,
        "endSec": 478.53
      },
      {
        "index": 9,
        "startSec": 479.08,
        "endSec": 481.66
      }
    ]
  },
  "frankenstein:2": {
    "audioUrl": "/reading/frankenstein/ch-02.m4a",
    "durationSec": 113,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 1.96
      },
      {
        "index": 1,
        "startSec": 2.51,
        "endSec": 4.1
      },
      {
        "index": 2,
        "startSec": 4.65,
        "endSec": 5.74
      },
      {
        "index": 3,
        "startSec": 6.29,
        "endSec": 53.03
      },
      {
        "index": 4,
        "startSec": 53.58,
        "endSec": 71.08
      },
      {
        "index": 5,
        "startSec": 71.63,
        "endSec": 83.13
      },
      {
        "index": 6,
        "startSec": 83.68,
        "endSec": 104.02
      },
      {
        "index": 7,
        "startSec": 104.57,
        "endSec": 112.12
      },
      {
        "index": 8,
        "startSec": 112.67,
        "endSec": 113.09
      }
    ]
  },
  "frankenstein:3": {
    "audioUrl": "/reading/frankenstein/ch-03.m4a",
    "durationSec": 1013,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 1.43
      },
      {
        "index": 1,
        "startSec": 1.98,
        "endSec": 4.09
      },
      {
        "index": 2,
        "startSec": 4.64,
        "endSec": 15.54
      },
      {
        "index": 3,
        "startSec": 16.09,
        "endSec": 39.23
      },
      {
        "index": 4,
        "startSec": 39.78,
        "endSec": 84.79
      },
      {
        "index": 5,
        "startSec": 85.34,
        "endSec": 108.25
      },
      {
        "index": 6,
        "startSec": 108.8,
        "endSec": 129.75
      },
      {
        "index": 7,
        "startSec": 130.3,
        "endSec": 174.1
      },
      {
        "index": 8,
        "startSec": 174.65,
        "endSec": 185.78
      },
      {
        "index": 9,
        "startSec": 186.33,
        "endSec": 207.34
      },
      {
        "index": 10,
        "startSec": 207.89,
        "endSec": 255.59
      },
      {
        "index": 11,
        "startSec": 256.14,
        "endSec": 306.11
      },
      {
        "index": 12,
        "startSec": 306.66,
        "endSec": 330.94
      },
      {
        "index": 13,
        "startSec": 331.49,
        "endSec": 339.64
      },
      {
        "index": 14,
        "startSec": 340.19,
        "endSec": 343.07
      },
      {
        "index": 15,
        "startSec": 343.62,
        "endSec": 344.37
      },
      {
        "index": 16,
        "startSec": 344.92,
        "endSec": 354.5
      },
      {
        "index": 17,
        "startSec": 355.05,
        "endSec": 375.79
      },
      {
        "index": 18,
        "startSec": 376.34,
        "endSec": 383.8
      },
      {
        "index": 19,
        "startSec": 384.35,
        "endSec": 391.2
      },
      {
        "index": 20,
        "startSec": 391.75,
        "endSec": 412.02
      },
      {
        "index": 21,
        "startSec": 412.57,
        "endSec": 439.83
      },
      {
        "index": 22,
        "startSec": 440.38,
        "endSec": 482.12
      },
      {
        "index": 23,
        "startSec": 482.67,
        "endSec": 496.42
      },
      {
        "index": 24,
        "startSec": 496.97,
        "endSec": 504.03
      },
      {
        "index": 25,
        "startSec": 504.58,
        "endSec": 506.47
      },
      {
        "index": 26,
        "startSec": 507.02,
        "endSec": 533.47
      },
      {
        "index": 27,
        "startSec": 534.02,
        "endSec": 635.21
      },
      {
        "index": 28,
        "startSec": 635.76,
        "endSec": 651.56
      },
      {
        "index": 29,
        "startSec": 652.11,
        "endSec": 689.51
      },
      {
        "index": 30,
        "startSec": 690.06,
        "endSec": 721.81
      },
      {
        "index": 31,
        "startSec": 722.36,
        "endSec": 732.79
      },
      {
        "index": 32,
        "startSec": 733.34,
        "endSec": 766.35
      },
      {
        "index": 33,
        "startSec": 766.9,
        "endSec": 813.36
      },
      {
        "index": 34,
        "startSec": 813.91,
        "endSec": 815.9
      },
      {
        "index": 35,
        "startSec": 816.45,
        "endSec": 897.96
      },
      {
        "index": 36,
        "startSec": 898.51,
        "endSec": 921.74
      },
      {
        "index": 37,
        "startSec": 922.29,
        "endSec": 949.64
      },
      {
        "index": 38,
        "startSec": 950.19,
        "endSec": 1013.49
      }
    ]
  },
  "frankenstein:4": {
    "audioUrl": "/reading/frankenstein/ch-04.m4a",
    "durationSec": 647,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 34.44
      },
      {
        "index": 1,
        "startSec": 34.99,
        "endSec": 103.92
      },
      {
        "index": 2,
        "startSec": 104.47,
        "endSec": 155.05
      },
      {
        "index": 3,
        "startSec": 155.6,
        "endSec": 182.73
      },
      {
        "index": 4,
        "startSec": 183.28,
        "endSec": 220.94
      },
      {
        "index": 5,
        "startSec": 221.49,
        "endSec": 312.38
      },
      {
        "index": 6,
        "startSec": 312.93,
        "endSec": 386.4
      },
      {
        "index": 7,
        "startSec": 386.95,
        "endSec": 489.15
      },
      {
        "index": 8,
        "startSec": 489.7,
        "endSec": 546.54
      },
      {
        "index": 9,
        "startSec": 547.09,
        "endSec": 592.42
      },
      {
        "index": 10,
        "startSec": 592.97,
        "endSec": 647.33
      }
    ]
  },
  "frankenstein:5": {
    "audioUrl": "/reading/frankenstein/ch-05.m4a",
    "durationSec": 810,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 74.02
      },
      {
        "index": 1,
        "startSec": 74.57,
        "endSec": 145.09
      },
      {
        "index": 2,
        "startSec": 145.64,
        "endSec": 171.84
      },
      {
        "index": 3,
        "startSec": 172.39,
        "endSec": 213.6
      },
      {
        "index": 4,
        "startSec": 214.15,
        "endSec": 282.79
      },
      {
        "index": 5,
        "startSec": 283.34,
        "endSec": 321.93
      },
      {
        "index": 6,
        "startSec": 322.48,
        "endSec": 380.3
      },
      {
        "index": 7,
        "startSec": 380.85,
        "endSec": 429.6
      },
      {
        "index": 8,
        "startSec": 430.15,
        "endSec": 483.5
      },
      {
        "index": 9,
        "startSec": 484.05,
        "endSec": 522.71
      },
      {
        "index": 10,
        "startSec": 523.26,
        "endSec": 576.93
      },
      {
        "index": 11,
        "startSec": 577.48,
        "endSec": 622.9
      },
      {
        "index": 12,
        "startSec": 623.45,
        "endSec": 675.11
      },
      {
        "index": 13,
        "startSec": 675.66,
        "endSec": 754.24
      },
      {
        "index": 14,
        "startSec": 754.79,
        "endSec": 798.63
      },
      {
        "index": 15,
        "startSec": 799.18,
        "endSec": 810.08
      }
    ]
  },
  "frankenstein:6": {
    "audioUrl": "/reading/frankenstein/ch-06.m4a",
    "durationSec": 983,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 32.21
      },
      {
        "index": 1,
        "startSec": 32.76,
        "endSec": 115.68
      },
      {
        "index": 2,
        "startSec": 116.23,
        "endSec": 197.93
      },
      {
        "index": 3,
        "startSec": 198.48,
        "endSec": 231.35
      },
      {
        "index": 4,
        "startSec": 231.9,
        "endSec": 259.14
      },
      {
        "index": 5,
        "startSec": 259.69,
        "endSec": 297.24
      },
      {
        "index": 6,
        "startSec": 297.79,
        "endSec": 331.68
      },
      {
        "index": 7,
        "startSec": 332.23,
        "endSec": 399.65
      },
      {
        "index": 8,
        "startSec": 400.2,
        "endSec": 417.51
      },
      {
        "index": 9,
        "startSec": 418.06,
        "endSec": 464.83
      },
      {
        "index": 10,
        "startSec": 465.38,
        "endSec": 504.95
      },
      {
        "index": 11,
        "startSec": 505.5,
        "endSec": 529.79
      },
      {
        "index": 12,
        "startSec": 530.34,
        "endSec": 614.07
      },
      {
        "index": 13,
        "startSec": 614.62,
        "endSec": 644.03
      },
      {
        "index": 14,
        "startSec": 644.58,
        "endSec": 697.94
      },
      {
        "index": 15,
        "startSec": 698.49,
        "endSec": 747.29
      },
      {
        "index": 16,
        "startSec": 747.84,
        "endSec": 792.2
      },
      {
        "index": 17,
        "startSec": 792.75,
        "endSec": 914.81
      },
      {
        "index": 18,
        "startSec": 915.36,
        "endSec": 955.45
      },
      {
        "index": 19,
        "startSec": 956,
        "endSec": 977.85
      },
      {
        "index": 20,
        "startSec": 978.4,
        "endSec": 982.99
      }
    ]
  },
  "frankenstein:7": {
    "audioUrl": "/reading/frankenstein/ch-07.m4a",
    "durationSec": 929,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 71.52
      },
      {
        "index": 1,
        "startSec": 72.07,
        "endSec": 171.19
      },
      {
        "index": 2,
        "startSec": 171.74,
        "endSec": 325.48
      },
      {
        "index": 3,
        "startSec": 326.03,
        "endSec": 353.99
      },
      {
        "index": 4,
        "startSec": 354.54,
        "endSec": 408.42
      },
      {
        "index": 5,
        "startSec": 408.97,
        "endSec": 452.06
      },
      {
        "index": 6,
        "startSec": 452.61,
        "endSec": 551.01
      },
      {
        "index": 7,
        "startSec": 551.56,
        "endSec": 594.7
      },
      {
        "index": 8,
        "startSec": 595.25,
        "endSec": 705.35
      },
      {
        "index": 9,
        "startSec": 705.9,
        "endSec": 754.68
      },
      {
        "index": 10,
        "startSec": 755.23,
        "endSec": 778.55
      },
      {
        "index": 11,
        "startSec": 779.1,
        "endSec": 840.95
      },
      {
        "index": 12,
        "startSec": 841.5,
        "endSec": 847.97
      },
      {
        "index": 13,
        "startSec": 848.52,
        "endSec": 929.34
      }
    ]
  },
  "frankenstein:8": {
    "audioUrl": "/reading/frankenstein/ch-08.m4a",
    "durationSec": 871,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 35.26
      },
      {
        "index": 1,
        "startSec": 35.81,
        "endSec": 75.43
      },
      {
        "index": 2,
        "startSec": 75.98,
        "endSec": 209.86
      },
      {
        "index": 3,
        "startSec": 210.41,
        "endSec": 232.82
      },
      {
        "index": 4,
        "startSec": 233.37,
        "endSec": 263.83
      },
      {
        "index": 5,
        "startSec": 264.38,
        "endSec": 301.47
      },
      {
        "index": 6,
        "startSec": 302.02,
        "endSec": 338.67
      },
      {
        "index": 7,
        "startSec": 339.22,
        "endSec": 381.48
      },
      {
        "index": 8,
        "startSec": 382.03,
        "endSec": 460.91
      },
      {
        "index": 9,
        "startSec": 461.46,
        "endSec": 468.04
      },
      {
        "index": 10,
        "startSec": 468.59,
        "endSec": 493.28
      },
      {
        "index": 11,
        "startSec": 493.83,
        "endSec": 511.13
      },
      {
        "index": 12,
        "startSec": 511.68,
        "endSec": 586.2
      },
      {
        "index": 13,
        "startSec": 586.75,
        "endSec": 628.1
      },
      {
        "index": 14,
        "startSec": 628.65,
        "endSec": 639.91
      },
      {
        "index": 15,
        "startSec": 640.46,
        "endSec": 658.52
      },
      {
        "index": 16,
        "startSec": 659.07,
        "endSec": 675.14
      },
      {
        "index": 17,
        "startSec": 675.69,
        "endSec": 712.06
      },
      {
        "index": 18,
        "startSec": 712.61,
        "endSec": 749.2
      },
      {
        "index": 19,
        "startSec": 749.75,
        "endSec": 787.94
      },
      {
        "index": 20,
        "startSec": 788.49,
        "endSec": 810.34
      },
      {
        "index": 21,
        "startSec": 810.89,
        "endSec": 823.52
      },
      {
        "index": 22,
        "startSec": 824.07,
        "endSec": 831.54
      },
      {
        "index": 23,
        "startSec": 832.09,
        "endSec": 849.96
      },
      {
        "index": 24,
        "startSec": 850.51,
        "endSec": 861.18
      },
      {
        "index": 25,
        "startSec": 861.73,
        "endSec": 870.57
      }
    ]
  },
  "frankenstein:9": {
    "audioUrl": "/reading/frankenstein/ch-09.m4a",
    "durationSec": 1001,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 5.06
      },
      {
        "index": 1,
        "startSec": 5.61,
        "endSec": 7.14
      },
      {
        "index": 2,
        "startSec": 7.69,
        "endSec": 64.85
      },
      {
        "index": 3,
        "startSec": 65.4,
        "endSec": 121.11
      },
      {
        "index": 4,
        "startSec": 121.66,
        "endSec": 226.41
      },
      {
        "index": 5,
        "startSec": 226.96,
        "endSec": 286.29
      },
      {
        "index": 6,
        "startSec": 286.84,
        "endSec": 300.97
      },
      {
        "index": 7,
        "startSec": 301.52,
        "endSec": 391.42
      },
      {
        "index": 8,
        "startSec": 391.97,
        "endSec": 419.92
      },
      {
        "index": 9,
        "startSec": 420.47,
        "endSec": 468.13
      },
      {
        "index": 10,
        "startSec": 468.68,
        "endSec": 494.92
      },
      {
        "index": 11,
        "startSec": 495.47,
        "endSec": 497.07
      },
      {
        "index": 12,
        "startSec": 497.62,
        "endSec": 500.52
      },
      {
        "index": 13,
        "startSec": 501.07,
        "endSec": 521.24
      },
      {
        "index": 14,
        "startSec": 521.79,
        "endSec": 649.12
      },
      {
        "index": 15,
        "startSec": 649.67,
        "endSec": 706.68
      },
      {
        "index": 16,
        "startSec": 707.23,
        "endSec": 714.58
      },
      {
        "index": 17,
        "startSec": 715.13,
        "endSec": 806.35
      },
      {
        "index": 18,
        "startSec": 806.9,
        "endSec": 847.83
      },
      {
        "index": 19,
        "startSec": 848.38,
        "endSec": 876.95
      },
      {
        "index": 20,
        "startSec": 877.5,
        "endSec": 955.1
      },
      {
        "index": 21,
        "startSec": 955.65,
        "endSec": 986.12
      },
      {
        "index": 22,
        "startSec": 986.67,
        "endSec": 1000.76
      }
    ]
  },
  "frankenstein:10": {
    "audioUrl": "/reading/frankenstein/ch-10.m4a",
    "durationSec": 1353,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 3.82
      },
      {
        "index": 1,
        "startSec": 4.37,
        "endSec": 5.95
      },
      {
        "index": 2,
        "startSec": 6.5,
        "endSec": 55.87
      },
      {
        "index": 3,
        "startSec": 56.42,
        "endSec": 68.23
      },
      {
        "index": 4,
        "startSec": 68.78,
        "endSec": 74.59
      },
      {
        "index": 5,
        "startSec": 75.14,
        "endSec": 120.72
      },
      {
        "index": 6,
        "startSec": 121.27,
        "endSec": 158.16
      },
      {
        "index": 7,
        "startSec": 158.71,
        "endSec": 184.97
      },
      {
        "index": 8,
        "startSec": 185.52,
        "endSec": 217.97
      },
      {
        "index": 9,
        "startSec": 218.52,
        "endSec": 248.45
      },
      {
        "index": 10,
        "startSec": 249,
        "endSec": 271.49
      },
      {
        "index": 11,
        "startSec": 272.04,
        "endSec": 274.9
      },
      {
        "index": 12,
        "startSec": 275.45,
        "endSec": 277.75
      },
      {
        "index": 13,
        "startSec": 278.3,
        "endSec": 280.87
      },
      {
        "index": 14,
        "startSec": 281.42,
        "endSec": 298.15
      },
      {
        "index": 15,
        "startSec": 298.7,
        "endSec": 308.83
      },
      {
        "index": 16,
        "startSec": 309.38,
        "endSec": 321.96
      },
      {
        "index": 17,
        "startSec": 322.51,
        "endSec": 329.09
      },
      {
        "index": 18,
        "startSec": 329.64,
        "endSec": 335.38
      },
      {
        "index": 19,
        "startSec": 335.93,
        "endSec": 386.62
      },
      {
        "index": 20,
        "startSec": 387.17,
        "endSec": 403.51
      },
      {
        "index": 21,
        "startSec": 404.06,
        "endSec": 444.36
      },
      {
        "index": 22,
        "startSec": 444.91,
        "endSec": 466.89
      },
      {
        "index": 23,
        "startSec": 467.44,
        "endSec": 499.51
      },
      {
        "index": 24,
        "startSec": 500.06,
        "endSec": 525.31
      },
      {
        "index": 25,
        "startSec": 525.86,
        "endSec": 565.32
      },
      {
        "index": 26,
        "startSec": 565.87,
        "endSec": 618.81
      },
      {
        "index": 27,
        "startSec": 619.36,
        "endSec": 675.02
      },
      {
        "index": 28,
        "startSec": 675.57,
        "endSec": 779.33
      },
      {
        "index": 29,
        "startSec": 779.88,
        "endSec": 821.98
      },
      {
        "index": 30,
        "startSec": 822.53,
        "endSec": 858.67
      },
      {
        "index": 31,
        "startSec": 859.22,
        "endSec": 929.93
      },
      {
        "index": 32,
        "startSec": 930.48,
        "endSec": 941.5
      },
      {
        "index": 33,
        "startSec": 942.05,
        "endSec": 1028.91
      },
      {
        "index": 34,
        "startSec": 1029.46,
        "endSec": 1054.35
      },
      {
        "index": 35,
        "startSec": 1054.9,
        "endSec": 1067.72
      },
      {
        "index": 36,
        "startSec": 1068.27,
        "endSec": 1085.12
      },
      {
        "index": 37,
        "startSec": 1085.67,
        "endSec": 1113.2
      },
      {
        "index": 38,
        "startSec": 1113.75,
        "endSec": 1124.17
      },
      {
        "index": 39,
        "startSec": 1124.72,
        "endSec": 1145.34
      },
      {
        "index": 40,
        "startSec": 1145.89,
        "endSec": 1189.71
      },
      {
        "index": 41,
        "startSec": 1190.26,
        "endSec": 1202.96
      },
      {
        "index": 42,
        "startSec": 1203.51,
        "endSec": 1228.16
      },
      {
        "index": 43,
        "startSec": 1228.71,
        "endSec": 1241.24
      },
      {
        "index": 44,
        "startSec": 1241.79,
        "endSec": 1246.16
      },
      {
        "index": 45,
        "startSec": 1246.71,
        "endSec": 1257.8
      },
      {
        "index": 46,
        "startSec": 1258.35,
        "endSec": 1300.85
      },
      {
        "index": 47,
        "startSec": 1301.4,
        "endSec": 1309.23
      },
      {
        "index": 48,
        "startSec": 1309.78,
        "endSec": 1319.04
      },
      {
        "index": 49,
        "startSec": 1319.59,
        "endSec": 1337.04
      },
      {
        "index": 50,
        "startSec": 1337.59,
        "endSec": 1353.29
      }
    ]
  },
  "frankenstein:11": {
    "audioUrl": "/reading/frankenstein/ch-11.m4a",
    "durationSec": 1142,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 58.45
      },
      {
        "index": 1,
        "startSec": 59,
        "endSec": 116.05
      },
      {
        "index": 2,
        "startSec": 116.6,
        "endSec": 187.98
      },
      {
        "index": 3,
        "startSec": 188.53,
        "endSec": 207.92
      },
      {
        "index": 4,
        "startSec": 208.47,
        "endSec": 232.75
      },
      {
        "index": 5,
        "startSec": 233.3,
        "endSec": 305.65
      },
      {
        "index": 6,
        "startSec": 306.2,
        "endSec": 344.41
      },
      {
        "index": 7,
        "startSec": 344.96,
        "endSec": 362.81
      },
      {
        "index": 8,
        "startSec": 363.36,
        "endSec": 390.6
      },
      {
        "index": 9,
        "startSec": 391.15,
        "endSec": 480.97
      },
      {
        "index": 10,
        "startSec": 481.52,
        "endSec": 537.83
      },
      {
        "index": 11,
        "startSec": 538.38,
        "endSec": 559.97
      },
      {
        "index": 12,
        "startSec": 560.52,
        "endSec": 596.19
      },
      {
        "index": 13,
        "startSec": 596.74,
        "endSec": 613.26
      },
      {
        "index": 14,
        "startSec": 613.81,
        "endSec": 625.35
      },
      {
        "index": 15,
        "startSec": 625.9,
        "endSec": 652.91
      },
      {
        "index": 16,
        "startSec": 653.46,
        "endSec": 679.35
      },
      {
        "index": 17,
        "startSec": 679.9,
        "endSec": 698.88
      },
      {
        "index": 18,
        "startSec": 699.43,
        "endSec": 711.75
      },
      {
        "index": 19,
        "startSec": 712.3,
        "endSec": 724.59
      },
      {
        "index": 20,
        "startSec": 725.14,
        "endSec": 749.41
      },
      {
        "index": 21,
        "startSec": 749.96,
        "endSec": 796.37
      },
      {
        "index": 22,
        "startSec": 796.92,
        "endSec": 827.06
      },
      {
        "index": 23,
        "startSec": 827.61,
        "endSec": 856.93
      },
      {
        "index": 24,
        "startSec": 857.48,
        "endSec": 881.42
      },
      {
        "index": 25,
        "startSec": 881.97,
        "endSec": 923.19
      },
      {
        "index": 26,
        "startSec": 923.74,
        "endSec": 933.71
      },
      {
        "index": 27,
        "startSec": 934.26,
        "endSec": 953.98
      },
      {
        "index": 28,
        "startSec": 954.53,
        "endSec": 1005.8
      },
      {
        "index": 29,
        "startSec": 1006.35,
        "endSec": 1031.64
      },
      {
        "index": 30,
        "startSec": 1032.19,
        "endSec": 1065.49
      },
      {
        "index": 31,
        "startSec": 1066.04,
        "endSec": 1127.08
      },
      {
        "index": 32,
        "startSec": 1127.63,
        "endSec": 1142.28
      }
    ]
  },
  "frankenstein:12": {
    "audioUrl": "/reading/frankenstein/ch-12.m4a",
    "durationSec": 812,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 70.06
      },
      {
        "index": 1,
        "startSec": 70.61,
        "endSec": 88.98
      },
      {
        "index": 2,
        "startSec": 89.53,
        "endSec": 137.52
      },
      {
        "index": 3,
        "startSec": 138.07,
        "endSec": 158.69
      },
      {
        "index": 4,
        "startSec": 159.24,
        "endSec": 245.78
      },
      {
        "index": 5,
        "startSec": 246.33,
        "endSec": 322.44
      },
      {
        "index": 6,
        "startSec": 322.99,
        "endSec": 363.35
      },
      {
        "index": 7,
        "startSec": 363.9,
        "endSec": 466.82
      },
      {
        "index": 8,
        "startSec": 467.37,
        "endSec": 518.86
      },
      {
        "index": 9,
        "startSec": 519.41,
        "endSec": 536.54
      },
      {
        "index": 10,
        "startSec": 537.09,
        "endSec": 562.16
      },
      {
        "index": 11,
        "startSec": 562.71,
        "endSec": 608.19
      },
      {
        "index": 12,
        "startSec": 608.74,
        "endSec": 686.81
      },
      {
        "index": 13,
        "startSec": 687.36,
        "endSec": 734.79
      },
      {
        "index": 14,
        "startSec": 735.34,
        "endSec": 778.68
      },
      {
        "index": 15,
        "startSec": 779.23,
        "endSec": 812.22
      }
    ]
  },
  "frankenstein:13": {
    "audioUrl": "/reading/frankenstein/ch-13.m4a",
    "durationSec": 867,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 97.86
      },
      {
        "index": 1,
        "startSec": 98.41,
        "endSec": 164.95
      },
      {
        "index": 2,
        "startSec": 165.5,
        "endSec": 262.31
      },
      {
        "index": 3,
        "startSec": 262.86,
        "endSec": 291.06
      },
      {
        "index": 4,
        "startSec": 291.61,
        "endSec": 368.58
      },
      {
        "index": 5,
        "startSec": 369.13,
        "endSec": 433.41
      },
      {
        "index": 6,
        "startSec": 433.96,
        "endSec": 456.7
      },
      {
        "index": 7,
        "startSec": 457.25,
        "endSec": 497.97
      },
      {
        "index": 8,
        "startSec": 498.52,
        "endSec": 515.09
      },
      {
        "index": 9,
        "startSec": 515.64,
        "endSec": 523.69
      },
      {
        "index": 10,
        "startSec": 524.24,
        "endSec": 526.47
      },
      {
        "index": 11,
        "startSec": 527.02,
        "endSec": 594.6
      },
      {
        "index": 12,
        "startSec": 595.15,
        "endSec": 605.93
      },
      {
        "index": 13,
        "startSec": 606.48,
        "endSec": 724.15
      },
      {
        "index": 14,
        "startSec": 724.7,
        "endSec": 752.5
      },
      {
        "index": 15,
        "startSec": 753.05,
        "endSec": 804.32
      },
      {
        "index": 16,
        "startSec": 804.87,
        "endSec": 866.93
      }
    ]
  },
  "frankenstein:14": {
    "audioUrl": "/reading/frankenstein/ch-14.m4a",
    "durationSec": 1067,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 92.26
      },
      {
        "index": 1,
        "startSec": 92.81,
        "endSec": 126.57
      },
      {
        "index": 2,
        "startSec": 127.12,
        "endSec": 173.74
      },
      {
        "index": 3,
        "startSec": 174.29,
        "endSec": 229.07
      },
      {
        "index": 4,
        "startSec": 229.62,
        "endSec": 263.68
      },
      {
        "index": 5,
        "startSec": 264.23,
        "endSec": 338.09
      },
      {
        "index": 6,
        "startSec": 338.64,
        "endSec": 389.72
      },
      {
        "index": 7,
        "startSec": 390.27,
        "endSec": 450.37
      },
      {
        "index": 8,
        "startSec": 450.92,
        "endSec": 527.37
      },
      {
        "index": 9,
        "startSec": 527.92,
        "endSec": 623.81
      },
      {
        "index": 10,
        "startSec": 624.36,
        "endSec": 670.98
      },
      {
        "index": 11,
        "startSec": 671.53,
        "endSec": 709.37
      },
      {
        "index": 12,
        "startSec": 709.92,
        "endSec": 797.21
      },
      {
        "index": 13,
        "startSec": 797.76,
        "endSec": 901.21
      },
      {
        "index": 14,
        "startSec": 901.76,
        "endSec": 948.78
      },
      {
        "index": 15,
        "startSec": 949.33,
        "endSec": 1004.84
      },
      {
        "index": 16,
        "startSec": 1005.39,
        "endSec": 1057.5
      },
      {
        "index": 17,
        "startSec": 1058.05,
        "endSec": 1066.8
      }
    ]
  },
  "frankenstein:15": {
    "audioUrl": "/reading/frankenstein/ch-15.m4a",
    "durationSec": 762,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 32.64
      },
      {
        "index": 1,
        "startSec": 33.19,
        "endSec": 43.2
      },
      {
        "index": 2,
        "startSec": 43.75,
        "endSec": 80.29
      },
      {
        "index": 3,
        "startSec": 80.84,
        "endSec": 135.55
      },
      {
        "index": 4,
        "startSec": 136.1,
        "endSec": 170.48
      },
      {
        "index": 5,
        "startSec": 171.03,
        "endSec": 191.5
      },
      {
        "index": 6,
        "startSec": 192.05,
        "endSec": 214.81
      },
      {
        "index": 7,
        "startSec": 215.36,
        "endSec": 239.95
      },
      {
        "index": 8,
        "startSec": 240.5,
        "endSec": 332.87
      },
      {
        "index": 9,
        "startSec": 333.42,
        "endSec": 405.7
      },
      {
        "index": 10,
        "startSec": 406.25,
        "endSec": 456.6
      },
      {
        "index": 11,
        "startSec": 457.15,
        "endSec": 508.52
      },
      {
        "index": 12,
        "startSec": 509.07,
        "endSec": 542.51
      },
      {
        "index": 13,
        "startSec": 543.06,
        "endSec": 573.93
      },
      {
        "index": 14,
        "startSec": 574.48,
        "endSec": 592.55
      },
      {
        "index": 15,
        "startSec": 593.1,
        "endSec": 644.29
      },
      {
        "index": 16,
        "startSec": 644.84,
        "endSec": 692.82
      },
      {
        "index": 17,
        "startSec": 693.37,
        "endSec": 722.23
      },
      {
        "index": 18,
        "startSec": 722.78,
        "endSec": 762.35
      }
    ]
  },
  "frankenstein:16": {
    "audioUrl": "/reading/frankenstein/ch-16.m4a",
    "durationSec": 750,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 9.62
      },
      {
        "index": 1,
        "startSec": 10.17,
        "endSec": 28.8
      },
      {
        "index": 2,
        "startSec": 29.35,
        "endSec": 60.94
      },
      {
        "index": 3,
        "startSec": 61.49,
        "endSec": 107.35
      },
      {
        "index": 4,
        "startSec": 107.9,
        "endSec": 162.15
      },
      {
        "index": 5,
        "startSec": 162.7,
        "endSec": 232.42
      },
      {
        "index": 6,
        "startSec": 232.97,
        "endSec": 259.54
      },
      {
        "index": 7,
        "startSec": 260.09,
        "endSec": 284.34
      },
      {
        "index": 8,
        "startSec": 284.89,
        "endSec": 309.02
      },
      {
        "index": 9,
        "startSec": 309.57,
        "endSec": 329.25
      },
      {
        "index": 10,
        "startSec": 329.8,
        "endSec": 361.86
      },
      {
        "index": 11,
        "startSec": 362.41,
        "endSec": 381.25
      },
      {
        "index": 12,
        "startSec": 381.8,
        "endSec": 392.2
      },
      {
        "index": 13,
        "startSec": 392.75,
        "endSec": 451.8
      },
      {
        "index": 14,
        "startSec": 452.35,
        "endSec": 505.02
      },
      {
        "index": 15,
        "startSec": 505.57,
        "endSec": 526.41
      },
      {
        "index": 16,
        "startSec": 526.96,
        "endSec": 590.75
      },
      {
        "index": 17,
        "startSec": 591.3,
        "endSec": 607.93
      },
      {
        "index": 18,
        "startSec": 608.48,
        "endSec": 666.99
      },
      {
        "index": 19,
        "startSec": 667.54,
        "endSec": 696.28
      },
      {
        "index": 20,
        "startSec": 696.83,
        "endSec": 727.28
      },
      {
        "index": 21,
        "startSec": 727.83,
        "endSec": 749.63
      }
    ]
  },
  "frankenstein:17": {
    "audioUrl": "/reading/frankenstein/ch-17.m4a",
    "durationSec": 684,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 16.47
      },
      {
        "index": 1,
        "startSec": 17.02,
        "endSec": 55.26
      },
      {
        "index": 2,
        "startSec": 55.81,
        "endSec": 90.86
      },
      {
        "index": 3,
        "startSec": 91.41,
        "endSec": 157.79
      },
      {
        "index": 4,
        "startSec": 158.34,
        "endSec": 180.42
      },
      {
        "index": 5,
        "startSec": 180.97,
        "endSec": 210.42
      },
      {
        "index": 6,
        "startSec": 210.97,
        "endSec": 234.13
      },
      {
        "index": 7,
        "startSec": 234.68,
        "endSec": 301.59
      },
      {
        "index": 8,
        "startSec": 302.14,
        "endSec": 331.21
      },
      {
        "index": 9,
        "startSec": 331.76,
        "endSec": 345.64
      },
      {
        "index": 10,
        "startSec": 346.19,
        "endSec": 382.44
      },
      {
        "index": 11,
        "startSec": 382.99,
        "endSec": 425.7
      },
      {
        "index": 12,
        "startSec": 426.25,
        "endSec": 478.06
      },
      {
        "index": 13,
        "startSec": 478.61,
        "endSec": 492.64
      },
      {
        "index": 14,
        "startSec": 493.19,
        "endSec": 522.98
      },
      {
        "index": 15,
        "startSec": 523.53,
        "endSec": 549.28
      },
      {
        "index": 16,
        "startSec": 549.83,
        "endSec": 574.14
      },
      {
        "index": 17,
        "startSec": 574.69,
        "endSec": 606.56
      },
      {
        "index": 18,
        "startSec": 607.11,
        "endSec": 646.87
      },
      {
        "index": 19,
        "startSec": 647.42,
        "endSec": 683.83
      }
    ]
  },
  "frankenstein:18": {
    "audioUrl": "/reading/frankenstein/ch-18.m4a",
    "durationSec": 1116,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 13.49
      },
      {
        "index": 1,
        "startSec": 14.04,
        "endSec": 41.87
      },
      {
        "index": 2,
        "startSec": 42.42,
        "endSec": 83.76
      },
      {
        "index": 3,
        "startSec": 84.31,
        "endSec": 155.33
      },
      {
        "index": 4,
        "startSec": 155.88,
        "endSec": 199.16
      },
      {
        "index": 5,
        "startSec": 199.71,
        "endSec": 294.69
      },
      {
        "index": 6,
        "startSec": 295.24,
        "endSec": 354
      },
      {
        "index": 7,
        "startSec": 354.55,
        "endSec": 440.44
      },
      {
        "index": 8,
        "startSec": 440.99,
        "endSec": 494.16
      },
      {
        "index": 9,
        "startSec": 494.71,
        "endSec": 540.41
      },
      {
        "index": 10,
        "startSec": 540.96,
        "endSec": 577.88
      },
      {
        "index": 11,
        "startSec": 578.43,
        "endSec": 653.96
      },
      {
        "index": 12,
        "startSec": 654.51,
        "endSec": 701.26
      },
      {
        "index": 13,
        "startSec": 701.81,
        "endSec": 740.18
      },
      {
        "index": 14,
        "startSec": 740.73,
        "endSec": 778.63
      },
      {
        "index": 15,
        "startSec": 779.18,
        "endSec": 783.12
      },
      {
        "index": 16,
        "startSec": 783.67,
        "endSec": 794.35
      },
      {
        "index": 17,
        "startSec": 794.9,
        "endSec": 808.79
      },
      {
        "index": 18,
        "startSec": 809.34,
        "endSec": 816.07
      },
      {
        "index": 19,
        "startSec": 816.62,
        "endSec": 828.36
      },
      {
        "index": 20,
        "startSec": 828.91,
        "endSec": 834.06
      },
      {
        "index": 21,
        "startSec": 834.61,
        "endSec": 848.06
      },
      {
        "index": 22,
        "startSec": 848.61,
        "endSec": 849.88
      },
      {
        "index": 23,
        "startSec": 850.43,
        "endSec": 872.59
      },
      {
        "index": 24,
        "startSec": 873.14,
        "endSec": 892.12
      },
      {
        "index": 25,
        "startSec": 892.67,
        "endSec": 914.73
      },
      {
        "index": 26,
        "startSec": 915.28,
        "endSec": 920.8
      },
      {
        "index": 27,
        "startSec": 921.35,
        "endSec": 941.49
      },
      {
        "index": 28,
        "startSec": 942.04,
        "endSec": 943.84
      },
      {
        "index": 29,
        "startSec": 944.39,
        "endSec": 945.54
      },
      {
        "index": 30,
        "startSec": 946.09,
        "endSec": 970.5
      },
      {
        "index": 31,
        "startSec": 971.05,
        "endSec": 985.37
      },
      {
        "index": 32,
        "startSec": 985.92,
        "endSec": 1004.46
      },
      {
        "index": 33,
        "startSec": 1005.01,
        "endSec": 1021.79
      },
      {
        "index": 34,
        "startSec": 1022.34,
        "endSec": 1025.78
      },
      {
        "index": 35,
        "startSec": 1026.33,
        "endSec": 1064.45
      },
      {
        "index": 36,
        "startSec": 1065,
        "endSec": 1068.39
      },
      {
        "index": 37,
        "startSec": 1068.94,
        "endSec": 1115.91
      }
    ]
  },
  "frankenstein:19": {
    "audioUrl": "/reading/frankenstein/ch-19.m4a",
    "durationSec": 1182,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 28.02
      },
      {
        "index": 1,
        "startSec": 28.57,
        "endSec": 62.85
      },
      {
        "index": 2,
        "startSec": 63.4,
        "endSec": 96.84
      },
      {
        "index": 3,
        "startSec": 97.39,
        "endSec": 107.82
      },
      {
        "index": 4,
        "startSec": 108.37,
        "endSec": 155.16
      },
      {
        "index": 5,
        "startSec": 155.71,
        "endSec": 183.64
      },
      {
        "index": 6,
        "startSec": 184.19,
        "endSec": 217.74
      },
      {
        "index": 7,
        "startSec": 218.29,
        "endSec": 248.97
      },
      {
        "index": 8,
        "startSec": 249.52,
        "endSec": 267.36
      },
      {
        "index": 9,
        "startSec": 267.91,
        "endSec": 289.74
      },
      {
        "index": 10,
        "startSec": 290.29,
        "endSec": 304.09
      },
      {
        "index": 11,
        "startSec": 304.64,
        "endSec": 372.71
      },
      {
        "index": 12,
        "startSec": 373.26,
        "endSec": 425.86
      },
      {
        "index": 13,
        "startSec": 426.41,
        "endSec": 435
      },
      {
        "index": 14,
        "startSec": 435.55,
        "endSec": 479.36
      },
      {
        "index": 15,
        "startSec": 479.91,
        "endSec": 526.24
      },
      {
        "index": 16,
        "startSec": 526.79,
        "endSec": 607.04
      },
      {
        "index": 17,
        "startSec": 607.59,
        "endSec": 659.5
      },
      {
        "index": 18,
        "startSec": 660.05,
        "endSec": 748.76
      },
      {
        "index": 19,
        "startSec": 749.31,
        "endSec": 782.4
      },
      {
        "index": 20,
        "startSec": 782.95,
        "endSec": 813.34
      },
      {
        "index": 21,
        "startSec": 813.89,
        "endSec": 833.11
      },
      {
        "index": 22,
        "startSec": 833.66,
        "endSec": 839.79
      },
      {
        "index": 23,
        "startSec": 840.34,
        "endSec": 859.6
      },
      {
        "index": 24,
        "startSec": 860.15,
        "endSec": 895.7
      },
      {
        "index": 25,
        "startSec": 896.25,
        "endSec": 917.98
      },
      {
        "index": 26,
        "startSec": 918.53,
        "endSec": 931.09
      },
      {
        "index": 27,
        "startSec": 931.64,
        "endSec": 935.94
      },
      {
        "index": 28,
        "startSec": 936.49,
        "endSec": 946.91
      },
      {
        "index": 29,
        "startSec": 947.46,
        "endSec": 956
      },
      {
        "index": 30,
        "startSec": 956.55,
        "endSec": 968.31
      },
      {
        "index": 31,
        "startSec": 968.86,
        "endSec": 989.15
      },
      {
        "index": 32,
        "startSec": 989.7,
        "endSec": 1028.19
      },
      {
        "index": 33,
        "startSec": 1028.74,
        "endSec": 1044.32
      },
      {
        "index": 34,
        "startSec": 1044.87,
        "endSec": 1088.84
      },
      {
        "index": 35,
        "startSec": 1089.39,
        "endSec": 1138.47
      },
      {
        "index": 36,
        "startSec": 1139.02,
        "endSec": 1182.33
      }
    ]
  },
  "frankenstein:20": {
    "audioUrl": "/reading/frankenstein/ch-20.m4a",
    "durationSec": 733,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 15.98
      },
      {
        "index": 1,
        "startSec": 16.53,
        "endSec": 30.07
      },
      {
        "index": 2,
        "startSec": 30.62,
        "endSec": 44.95
      },
      {
        "index": 3,
        "startSec": 45.5,
        "endSec": 69.67
      },
      {
        "index": 4,
        "startSec": 70.22,
        "endSec": 149.71
      },
      {
        "index": 5,
        "startSec": 150.26,
        "endSec": 163
      },
      {
        "index": 6,
        "startSec": 163.55,
        "endSec": 226.6
      },
      {
        "index": 7,
        "startSec": 227.15,
        "endSec": 252.4
      },
      {
        "index": 8,
        "startSec": 252.95,
        "endSec": 307.12
      },
      {
        "index": 9,
        "startSec": 307.67,
        "endSec": 342.49
      },
      {
        "index": 10,
        "startSec": 343.04,
        "endSec": 379.43
      },
      {
        "index": 11,
        "startSec": 379.98,
        "endSec": 409.91
      },
      {
        "index": 12,
        "startSec": 410.46,
        "endSec": 426.59
      },
      {
        "index": 13,
        "startSec": 427.14,
        "endSec": 466.31
      },
      {
        "index": 14,
        "startSec": 466.86,
        "endSec": 515.8
      },
      {
        "index": 15,
        "startSec": 516.35,
        "endSec": 529.93
      },
      {
        "index": 16,
        "startSec": 530.48,
        "endSec": 556.45
      },
      {
        "index": 17,
        "startSec": 557,
        "endSec": 571.93
      },
      {
        "index": 18,
        "startSec": 572.48,
        "endSec": 651.61
      },
      {
        "index": 19,
        "startSec": 652.16,
        "endSec": 668.38
      },
      {
        "index": 20,
        "startSec": 668.93,
        "endSec": 732.94
      }
    ]
  },
  "frankenstein:21": {
    "audioUrl": "/reading/frankenstein/ch-21.m4a",
    "durationSec": 1048,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 104.68
      },
      {
        "index": 1,
        "startSec": 105.23,
        "endSec": 111.3
      },
      {
        "index": 2,
        "startSec": 111.85,
        "endSec": 139.12
      },
      {
        "index": 3,
        "startSec": 139.67,
        "endSec": 143.72
      },
      {
        "index": 4,
        "startSec": 144.27,
        "endSec": 187.69
      },
      {
        "index": 5,
        "startSec": 188.24,
        "endSec": 206.6
      },
      {
        "index": 6,
        "startSec": 207.15,
        "endSec": 264.8
      },
      {
        "index": 7,
        "startSec": 265.35,
        "endSec": 310.52
      },
      {
        "index": 8,
        "startSec": 311.07,
        "endSec": 387.11
      },
      {
        "index": 9,
        "startSec": 387.66,
        "endSec": 425.49
      },
      {
        "index": 10,
        "startSec": 426.04,
        "endSec": 464.65
      },
      {
        "index": 11,
        "startSec": 465.2,
        "endSec": 495.12
      },
      {
        "index": 12,
        "startSec": 495.67,
        "endSec": 548.51
      },
      {
        "index": 13,
        "startSec": 549.06,
        "endSec": 586.84
      },
      {
        "index": 14,
        "startSec": 587.39,
        "endSec": 620.21
      },
      {
        "index": 15,
        "startSec": 620.76,
        "endSec": 685.54
      },
      {
        "index": 16,
        "startSec": 686.09,
        "endSec": 748.03
      },
      {
        "index": 17,
        "startSec": 748.58,
        "endSec": 872.77
      },
      {
        "index": 18,
        "startSec": 873.32,
        "endSec": 919.9
      },
      {
        "index": 19,
        "startSec": 920.45,
        "endSec": 939.74
      },
      {
        "index": 20,
        "startSec": 940.29,
        "endSec": 942.68
      },
      {
        "index": 21,
        "startSec": 943.23,
        "endSec": 976.36
      },
      {
        "index": 22,
        "startSec": 976.91,
        "endSec": 992.49
      },
      {
        "index": 23,
        "startSec": 993.04,
        "endSec": 1004.54
      },
      {
        "index": 24,
        "startSec": 1005.09,
        "endSec": 1039.9
      },
      {
        "index": 25,
        "startSec": 1040.45,
        "endSec": 1048.04
      }
    ]
  },
  "frankenstein:22": {
    "audioUrl": "/reading/frankenstein/ch-22.m4a",
    "durationSec": 961,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 31.26
      },
      {
        "index": 1,
        "startSec": 31.81,
        "endSec": 79.63
      },
      {
        "index": 2,
        "startSec": 80.18,
        "endSec": 162.81
      },
      {
        "index": 3,
        "startSec": 163.36,
        "endSec": 197.96
      },
      {
        "index": 4,
        "startSec": 198.51,
        "endSec": 235.31
      },
      {
        "index": 5,
        "startSec": 235.86,
        "endSec": 253.07
      },
      {
        "index": 6,
        "startSec": 253.62,
        "endSec": 325.59
      },
      {
        "index": 7,
        "startSec": 326.14,
        "endSec": 352.8
      },
      {
        "index": 8,
        "startSec": 353.35,
        "endSec": 408.34
      },
      {
        "index": 9,
        "startSec": 408.89,
        "endSec": 453.03
      },
      {
        "index": 10,
        "startSec": 453.58,
        "endSec": 507.76
      },
      {
        "index": 11,
        "startSec": 508.31,
        "endSec": 529.32
      },
      {
        "index": 12,
        "startSec": 529.87,
        "endSec": 613.64
      },
      {
        "index": 13,
        "startSec": 614.19,
        "endSec": 642.1
      },
      {
        "index": 14,
        "startSec": 642.65,
        "endSec": 690.01
      },
      {
        "index": 15,
        "startSec": 690.56,
        "endSec": 715.84
      },
      {
        "index": 16,
        "startSec": 716.39,
        "endSec": 732.89
      },
      {
        "index": 17,
        "startSec": 733.44,
        "endSec": 773.78
      },
      {
        "index": 18,
        "startSec": 774.33,
        "endSec": 823.49
      },
      {
        "index": 19,
        "startSec": 824.04,
        "endSec": 862.94
      },
      {
        "index": 20,
        "startSec": 863.49,
        "endSec": 908.28
      },
      {
        "index": 21,
        "startSec": 908.83,
        "endSec": 941.57
      },
      {
        "index": 22,
        "startSec": 942.12,
        "endSec": 960.76
      }
    ]
  },
  "frankenstein:23": {
    "audioUrl": "/reading/frankenstein/ch-23.m4a",
    "durationSec": 1301,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 96.21
      },
      {
        "index": 1,
        "startSec": 96.76,
        "endSec": 149.65
      },
      {
        "index": 2,
        "startSec": 150.2,
        "endSec": 180.17
      },
      {
        "index": 3,
        "startSec": 180.72,
        "endSec": 207.61
      },
      {
        "index": 4,
        "startSec": 208.16,
        "endSec": 228.02
      },
      {
        "index": 5,
        "startSec": 228.57,
        "endSec": 263.34
      },
      {
        "index": 6,
        "startSec": 263.89,
        "endSec": 291.4
      },
      {
        "index": 7,
        "startSec": 291.95,
        "endSec": 302.92
      },
      {
        "index": 8,
        "startSec": 303.47,
        "endSec": 335.24
      },
      {
        "index": 9,
        "startSec": 335.79,
        "endSec": 343.33
      },
      {
        "index": 10,
        "startSec": 343.88,
        "endSec": 361.79
      },
      {
        "index": 11,
        "startSec": 362.34,
        "endSec": 390.84
      },
      {
        "index": 12,
        "startSec": 391.39,
        "endSec": 450.18
      },
      {
        "index": 13,
        "startSec": 450.73,
        "endSec": 463.21
      },
      {
        "index": 14,
        "startSec": 463.76,
        "endSec": 468.81
      },
      {
        "index": 15,
        "startSec": 469.36,
        "endSec": 477.12
      },
      {
        "index": 16,
        "startSec": 477.67,
        "endSec": 491.09
      },
      {
        "index": 17,
        "startSec": 491.64,
        "endSec": 565.9
      },
      {
        "index": 18,
        "startSec": 566.45,
        "endSec": 612.61
      },
      {
        "index": 19,
        "startSec": 613.16,
        "endSec": 659.04
      },
      {
        "index": 20,
        "startSec": 659.59,
        "endSec": 727.93
      },
      {
        "index": 21,
        "startSec": 728.48,
        "endSec": 793.19
      },
      {
        "index": 22,
        "startSec": 793.74,
        "endSec": 848.94
      },
      {
        "index": 23,
        "startSec": 849.49,
        "endSec": 924.79
      },
      {
        "index": 24,
        "startSec": 925.34,
        "endSec": 1024.61
      },
      {
        "index": 25,
        "startSec": 1025.16,
        "endSec": 1047.19
      },
      {
        "index": 26,
        "startSec": 1047.74,
        "endSec": 1062.11
      },
      {
        "index": 27,
        "startSec": 1062.66,
        "endSec": 1126.04
      },
      {
        "index": 28,
        "startSec": 1126.59,
        "endSec": 1160.59
      },
      {
        "index": 29,
        "startSec": 1161.14,
        "endSec": 1172.41
      },
      {
        "index": 30,
        "startSec": 1172.96,
        "endSec": 1191.44
      },
      {
        "index": 31,
        "startSec": 1191.99,
        "endSec": 1200.91
      },
      {
        "index": 32,
        "startSec": 1201.46,
        "endSec": 1233.92
      },
      {
        "index": 33,
        "startSec": 1234.47,
        "endSec": 1240.62
      },
      {
        "index": 34,
        "startSec": 1241.17,
        "endSec": 1251.99
      },
      {
        "index": 35,
        "startSec": 1252.54,
        "endSec": 1289.73
      },
      {
        "index": 36,
        "startSec": 1290.28,
        "endSec": 1300.59
      }
    ]
  },
  "frankenstein:24": {
    "audioUrl": "/reading/frankenstein/ch-24.m4a",
    "durationSec": 1409,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 17.98
      },
      {
        "index": 1,
        "startSec": 18.53,
        "endSec": 110.38
      },
      {
        "index": 2,
        "startSec": 110.93,
        "endSec": 135.39
      },
      {
        "index": 3,
        "startSec": 135.94,
        "endSec": 158.28
      },
      {
        "index": 4,
        "startSec": 158.83,
        "endSec": 178.68
      },
      {
        "index": 5,
        "startSec": 179.23,
        "endSec": 193.44
      },
      {
        "index": 6,
        "startSec": 193.99,
        "endSec": 226.53
      },
      {
        "index": 7,
        "startSec": 227.08,
        "endSec": 269.37
      },
      {
        "index": 8,
        "startSec": 269.92,
        "endSec": 315.5
      },
      {
        "index": 9,
        "startSec": 316.05,
        "endSec": 323.39
      },
      {
        "index": 10,
        "startSec": 323.94,
        "endSec": 363.11
      },
      {
        "index": 11,
        "startSec": 363.66,
        "endSec": 397
      },
      {
        "index": 12,
        "startSec": 397.55,
        "endSec": 437.97
      },
      {
        "index": 13,
        "startSec": 438.52,
        "endSec": 471.9
      },
      {
        "index": 14,
        "startSec": 472.45,
        "endSec": 474.9
      },
      {
        "index": 15,
        "startSec": 475.45,
        "endSec": 488.94
      },
      {
        "index": 16,
        "startSec": 489.49,
        "endSec": 511.71
      },
      {
        "index": 17,
        "startSec": 512.26,
        "endSec": 535.35
      },
      {
        "index": 18,
        "startSec": 535.9,
        "endSec": 569.89
      },
      {
        "index": 19,
        "startSec": 570.44,
        "endSec": 607.98
      },
      {
        "index": 20,
        "startSec": 608.53,
        "endSec": 653.79
      },
      {
        "index": 21,
        "startSec": 654.34,
        "endSec": 660.2
      },
      {
        "index": 22,
        "startSec": 660.75,
        "endSec": 669.85
      },
      {
        "index": 23,
        "startSec": 670.4,
        "endSec": 689.02
      },
      {
        "index": 24,
        "startSec": 689.57,
        "endSec": 701.86
      },
      {
        "index": 25,
        "startSec": 702.41,
        "endSec": 731.19
      },
      {
        "index": 26,
        "startSec": 731.74,
        "endSec": 750.99
      },
      {
        "index": 27,
        "startSec": 751.54,
        "endSec": 787.92
      },
      {
        "index": 28,
        "startSec": 788.47,
        "endSec": 799.92
      },
      {
        "index": 29,
        "startSec": 800.47,
        "endSec": 807.96
      },
      {
        "index": 30,
        "startSec": 808.51,
        "endSec": 828.77
      },
      {
        "index": 31,
        "startSec": 829.32,
        "endSec": 835.37
      },
      {
        "index": 32,
        "startSec": 835.92,
        "endSec": 845.9
      },
      {
        "index": 33,
        "startSec": 846.45,
        "endSec": 854.71
      },
      {
        "index": 34,
        "startSec": 855.26,
        "endSec": 870.43
      },
      {
        "index": 35,
        "startSec": 870.98,
        "endSec": 890.56
      },
      {
        "index": 36,
        "startSec": 891.11,
        "endSec": 899.56
      },
      {
        "index": 37,
        "startSec": 900.11,
        "endSec": 903.62
      },
      {
        "index": 38,
        "startSec": 904.17,
        "endSec": 933.07
      },
      {
        "index": 39,
        "startSec": 933.62,
        "endSec": 941.71
      },
      {
        "index": 40,
        "startSec": 942.26,
        "endSec": 955.84
      },
      {
        "index": 41,
        "startSec": 956.39,
        "endSec": 981.52
      },
      {
        "index": 42,
        "startSec": 982.07,
        "endSec": 1045.41
      },
      {
        "index": 43,
        "startSec": 1045.96,
        "endSec": 1087.17
      },
      {
        "index": 44,
        "startSec": 1087.72,
        "endSec": 1138.02
      },
      {
        "index": 45,
        "startSec": 1138.57,
        "endSec": 1194.18
      },
      {
        "index": 46,
        "startSec": 1194.73,
        "endSec": 1248.71
      },
      {
        "index": 47,
        "startSec": 1249.26,
        "endSec": 1336.12
      },
      {
        "index": 48,
        "startSec": 1336.67,
        "endSec": 1409.2
      }
    ]
  },
  "frankenstein:25": {
    "audioUrl": "/reading/frankenstein/ch-25.m4a",
    "durationSec": 1263,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 57.76
      },
      {
        "index": 1,
        "startSec": 58.31,
        "endSec": 77.83
      },
      {
        "index": 2,
        "startSec": 78.38,
        "endSec": 107.32
      },
      {
        "index": 3,
        "startSec": 107.87,
        "endSec": 174.3
      },
      {
        "index": 4,
        "startSec": 174.85,
        "endSec": 186.82
      },
      {
        "index": 5,
        "startSec": 187.37,
        "endSec": 214.3
      },
      {
        "index": 6,
        "startSec": 214.85,
        "endSec": 236.42
      },
      {
        "index": 7,
        "startSec": 236.97,
        "endSec": 264.07
      },
      {
        "index": 8,
        "startSec": 264.62,
        "endSec": 270.59
      },
      {
        "index": 9,
        "startSec": 271.14,
        "endSec": 272.31
      },
      {
        "index": 10,
        "startSec": 272.86,
        "endSec": 305.16
      },
      {
        "index": 11,
        "startSec": 305.71,
        "endSec": 326.6
      },
      {
        "index": 12,
        "startSec": 327.15,
        "endSec": 355.37
      },
      {
        "index": 13,
        "startSec": 355.92,
        "endSec": 396.65
      },
      {
        "index": 14,
        "startSec": 397.2,
        "endSec": 484.3
      },
      {
        "index": 15,
        "startSec": 484.85,
        "endSec": 506.13
      },
      {
        "index": 16,
        "startSec": 506.68,
        "endSec": 508.17
      },
      {
        "index": 17,
        "startSec": 508.72,
        "endSec": 511.4
      },
      {
        "index": 18,
        "startSec": 511.95,
        "endSec": 579.73
      },
      {
        "index": 19,
        "startSec": 580.28,
        "endSec": 650.92
      },
      {
        "index": 20,
        "startSec": 651.47,
        "endSec": 706.4
      },
      {
        "index": 21,
        "startSec": 706.95,
        "endSec": 737.13
      },
      {
        "index": 22,
        "startSec": 737.68,
        "endSec": 760.29
      },
      {
        "index": 23,
        "startSec": 760.84,
        "endSec": 794.94
      },
      {
        "index": 24,
        "startSec": 795.49,
        "endSec": 802.16
      },
      {
        "index": 25,
        "startSec": 802.71,
        "endSec": 804.98
      },
      {
        "index": 26,
        "startSec": 805.53,
        "endSec": 819.82
      },
      {
        "index": 27,
        "startSec": 820.37,
        "endSec": 849.78
      },
      {
        "index": 28,
        "startSec": 850.33,
        "endSec": 888.52
      },
      {
        "index": 29,
        "startSec": 889.07,
        "endSec": 918.19
      },
      {
        "index": 30,
        "startSec": 918.74,
        "endSec": 956.44
      },
      {
        "index": 31,
        "startSec": 956.99,
        "endSec": 999.15
      },
      {
        "index": 32,
        "startSec": 999.7,
        "endSec": 1038.01
      },
      {
        "index": 33,
        "startSec": 1038.56,
        "endSec": 1068.06
      },
      {
        "index": 34,
        "startSec": 1068.61,
        "endSec": 1088.28
      },
      {
        "index": 35,
        "startSec": 1088.83,
        "endSec": 1129.78
      },
      {
        "index": 36,
        "startSec": 1130.33,
        "endSec": 1145.37
      },
      {
        "index": 37,
        "startSec": 1145.92,
        "endSec": 1189.94
      },
      {
        "index": 38,
        "startSec": 1190.49,
        "endSec": 1206.67
      },
      {
        "index": 39,
        "startSec": 1207.22,
        "endSec": 1231.41
      },
      {
        "index": 40,
        "startSec": 1231.96,
        "endSec": 1262.69
      }
    ]
  },
  "frankenstein:26": {
    "audioUrl": "/reading/frankenstein/ch-26.m4a",
    "durationSec": 968,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 18.77
      },
      {
        "index": 1,
        "startSec": 19.32,
        "endSec": 47.62
      },
      {
        "index": 2,
        "startSec": 48.17,
        "endSec": 75.87
      },
      {
        "index": 3,
        "startSec": 76.42,
        "endSec": 93.44
      },
      {
        "index": 4,
        "startSec": 93.99,
        "endSec": 103.28
      },
      {
        "index": 5,
        "startSec": 103.83,
        "endSec": 122.53
      },
      {
        "index": 6,
        "startSec": 123.08,
        "endSec": 172.06
      },
      {
        "index": 7,
        "startSec": 172.61,
        "endSec": 214.54
      },
      {
        "index": 8,
        "startSec": 215.09,
        "endSec": 274.9
      },
      {
        "index": 9,
        "startSec": 275.45,
        "endSec": 320.67
      },
      {
        "index": 10,
        "startSec": 321.22,
        "endSec": 351.08
      },
      {
        "index": 11,
        "startSec": 351.63,
        "endSec": 380.45
      },
      {
        "index": 12,
        "startSec": 381,
        "endSec": 437.62
      },
      {
        "index": 13,
        "startSec": 438.17,
        "endSec": 526.03
      },
      {
        "index": 14,
        "startSec": 526.58,
        "endSec": 551.45
      },
      {
        "index": 15,
        "startSec": 552,
        "endSec": 581.81
      },
      {
        "index": 16,
        "startSec": 582.36,
        "endSec": 618.05
      },
      {
        "index": 17,
        "startSec": 618.6,
        "endSec": 655.78
      },
      {
        "index": 18,
        "startSec": 656.33,
        "endSec": 682.11
      },
      {
        "index": 19,
        "startSec": 682.66,
        "endSec": 693.08
      },
      {
        "index": 20,
        "startSec": 693.63,
        "endSec": 741.32
      },
      {
        "index": 21,
        "startSec": 741.87,
        "endSec": 759.25
      },
      {
        "index": 22,
        "startSec": 759.8,
        "endSec": 781.93
      },
      {
        "index": 23,
        "startSec": 782.48,
        "endSec": 835.69
      },
      {
        "index": 24,
        "startSec": 836.24,
        "endSec": 858.37
      },
      {
        "index": 25,
        "startSec": 858.92,
        "endSec": 888.22
      },
      {
        "index": 26,
        "startSec": 888.77,
        "endSec": 922.18
      },
      {
        "index": 27,
        "startSec": 922.73,
        "endSec": 953.5
      },
      {
        "index": 28,
        "startSec": 954.05,
        "endSec": 961.87
      },
      {
        "index": 29,
        "startSec": 962.42,
        "endSec": 968.23
      }
    ]
  },
  "frankenstein:27": {
    "audioUrl": "/reading/frankenstein/ch-27.m4a",
    "durationSec": 3043,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 19.11
      },
      {
        "index": 1,
        "startSec": 19.66,
        "endSec": 37.87
      },
      {
        "index": 2,
        "startSec": 38.42,
        "endSec": 64.66
      },
      {
        "index": 3,
        "startSec": 65.21,
        "endSec": 114.82
      },
      {
        "index": 4,
        "startSec": 115.37,
        "endSec": 183.03
      },
      {
        "index": 5,
        "startSec": 183.58,
        "endSec": 197.31
      },
      {
        "index": 6,
        "startSec": 197.86,
        "endSec": 236.14
      },
      {
        "index": 7,
        "startSec": 236.69,
        "endSec": 251.67
      },
      {
        "index": 8,
        "startSec": 252.22,
        "endSec": 274.11
      },
      {
        "index": 9,
        "startSec": 274.66,
        "endSec": 359.4
      },
      {
        "index": 10,
        "startSec": 359.95,
        "endSec": 392.8
      },
      {
        "index": 11,
        "startSec": 393.35,
        "endSec": 485.15
      },
      {
        "index": 12,
        "startSec": 485.7,
        "endSec": 530.86
      },
      {
        "index": 13,
        "startSec": 531.41,
        "endSec": 553.97
      },
      {
        "index": 14,
        "startSec": 554.52,
        "endSec": 582.19
      },
      {
        "index": 15,
        "startSec": 582.74,
        "endSec": 600.55
      },
      {
        "index": 16,
        "startSec": 601.1,
        "endSec": 654.06
      },
      {
        "index": 17,
        "startSec": 654.61,
        "endSec": 729.92
      },
      {
        "index": 18,
        "startSec": 730.47,
        "endSec": 772.06
      },
      {
        "index": 19,
        "startSec": 772.61,
        "endSec": 782.52
      },
      {
        "index": 20,
        "startSec": 783.07,
        "endSec": 807.17
      },
      {
        "index": 21,
        "startSec": 807.72,
        "endSec": 875.15
      },
      {
        "index": 22,
        "startSec": 875.7,
        "endSec": 910.83
      },
      {
        "index": 23,
        "startSec": 911.38,
        "endSec": 960.68
      },
      {
        "index": 24,
        "startSec": 961.23,
        "endSec": 1021.21
      },
      {
        "index": 25,
        "startSec": 1021.76,
        "endSec": 1084.59
      },
      {
        "index": 26,
        "startSec": 1085.14,
        "endSec": 1087.24
      },
      {
        "index": 27,
        "startSec": 1087.79,
        "endSec": 1089.89
      },
      {
        "index": 28,
        "startSec": 1090.44,
        "endSec": 1139.12
      },
      {
        "index": 29,
        "startSec": 1139.67,
        "endSec": 1173.46
      },
      {
        "index": 30,
        "startSec": 1174.01,
        "endSec": 1190.71
      },
      {
        "index": 31,
        "startSec": 1191.26,
        "endSec": 1213.15
      },
      {
        "index": 32,
        "startSec": 1213.7,
        "endSec": 1277.2
      },
      {
        "index": 33,
        "startSec": 1277.75,
        "endSec": 1310.22
      },
      {
        "index": 34,
        "startSec": 1310.77,
        "endSec": 1404.85
      },
      {
        "index": 35,
        "startSec": 1405.4,
        "endSec": 1427.18
      },
      {
        "index": 36,
        "startSec": 1427.73,
        "endSec": 1524.37
      },
      {
        "index": 37,
        "startSec": 1524.92,
        "endSec": 1526.28
      },
      {
        "index": 38,
        "startSec": 1526.83,
        "endSec": 1528.11
      },
      {
        "index": 39,
        "startSec": 1528.66,
        "endSec": 1569.14
      },
      {
        "index": 40,
        "startSec": 1569.69,
        "endSec": 1599.02
      },
      {
        "index": 41,
        "startSec": 1599.57,
        "endSec": 1645.31
      },
      {
        "index": 42,
        "startSec": 1645.86,
        "endSec": 1646.97
      },
      {
        "index": 43,
        "startSec": 1647.52,
        "endSec": 1657.6
      },
      {
        "index": 44,
        "startSec": 1658.15,
        "endSec": 1684.99
      },
      {
        "index": 45,
        "startSec": 1685.54,
        "endSec": 1745.92
      },
      {
        "index": 46,
        "startSec": 1746.47,
        "endSec": 1776.83
      },
      {
        "index": 47,
        "startSec": 1777.38,
        "endSec": 1881.22
      },
      {
        "index": 48,
        "startSec": 1881.77,
        "endSec": 1911.22
      },
      {
        "index": 49,
        "startSec": 1911.77,
        "endSec": 1918.05
      },
      {
        "index": 50,
        "startSec": 1918.6,
        "endSec": 1938.2
      },
      {
        "index": 51,
        "startSec": 1938.75,
        "endSec": 1940.25
      },
      {
        "index": 52,
        "startSec": 1940.8,
        "endSec": 1956.66
      },
      {
        "index": 53,
        "startSec": 1957.21,
        "endSec": 1958.31
      },
      {
        "index": 54,
        "startSec": 1958.86,
        "endSec": 1976.34
      },
      {
        "index": 55,
        "startSec": 1976.89,
        "endSec": 2031.1
      },
      {
        "index": 56,
        "startSec": 2031.65,
        "endSec": 2033.38
      },
      {
        "index": 57,
        "startSec": 2033.93,
        "endSec": 2041.6
      },
      {
        "index": 58,
        "startSec": 2042.15,
        "endSec": 2064.82
      },
      {
        "index": 59,
        "startSec": 2065.37,
        "endSec": 2088.75
      },
      {
        "index": 60,
        "startSec": 2089.3,
        "endSec": 2207.4
      },
      {
        "index": 61,
        "startSec": 2207.95,
        "endSec": 2235.95
      },
      {
        "index": 62,
        "startSec": 2236.5,
        "endSec": 2270.69
      },
      {
        "index": 63,
        "startSec": 2271.24,
        "endSec": 2290.44
      },
      {
        "index": 64,
        "startSec": 2290.99,
        "endSec": 2312.88
      },
      {
        "index": 65,
        "startSec": 2313.43,
        "endSec": 2335.63
      },
      {
        "index": 66,
        "startSec": 2336.18,
        "endSec": 2351.73
      },
      {
        "index": 67,
        "startSec": 2352.28,
        "endSec": 2401.52
      },
      {
        "index": 68,
        "startSec": 2402.07,
        "endSec": 2417.81
      },
      {
        "index": 69,
        "startSec": 2418.36,
        "endSec": 2442.79
      },
      {
        "index": 70,
        "startSec": 2443.34,
        "endSec": 2480.76
      },
      {
        "index": 71,
        "startSec": 2481.31,
        "endSec": 2495.22
      },
      {
        "index": 72,
        "startSec": 2495.77,
        "endSec": 2535.36
      },
      {
        "index": 73,
        "startSec": 2535.91,
        "endSec": 2616.63
      },
      {
        "index": 74,
        "startSec": 2617.18,
        "endSec": 2663.31
      },
      {
        "index": 75,
        "startSec": 2663.86,
        "endSec": 2761.26
      },
      {
        "index": 76,
        "startSec": 2761.81,
        "endSec": 2819.13
      },
      {
        "index": 77,
        "startSec": 2819.68,
        "endSec": 2864.42
      },
      {
        "index": 78,
        "startSec": 2864.97,
        "endSec": 2955.66
      },
      {
        "index": 79,
        "startSec": 2956.21,
        "endSec": 3001.36
      },
      {
        "index": 80,
        "startSec": 3001.91,
        "endSec": 3031.99
      },
      {
        "index": 81,
        "startSec": 3032.54,
        "endSec": 3043.11
      }
    ]
  },
  "fsrs_spaced_repetition:0": {
    "audioUrl": "/audio/reading/fsrs_spaced_repetition/ch-00.mp3",
    "durationSec": 257,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 27.1
      },
      {
        "index": 1,
        "startSec": 27.65,
        "endSec": 60.59
      },
      {
        "index": 2,
        "startSec": 61.14,
        "endSec": 90.49
      },
      {
        "index": 3,
        "startSec": 91.04,
        "endSec": 125.78
      },
      {
        "index": 4,
        "startSec": 126.33,
        "endSec": 156.21
      },
      {
        "index": 5,
        "startSec": 156.76,
        "endSec": 181.45
      },
      {
        "index": 6,
        "startSec": 182,
        "endSec": 209.88
      },
      {
        "index": 7,
        "startSec": 210.43,
        "endSec": 234.88
      },
      {
        "index": 8,
        "startSec": 235.43,
        "endSec": 257.01
      }
    ]
  },
  "great_gatsby:0": {
    "audioUrl": "/reading/great_gatsby/ch-00.m4a",
    "durationSec": 2222,
    "voice": "atlas",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 8.27
      },
      {
        "index": 1,
        "startSec": 8.82,
        "endSec": 17.56
      },
      {
        "index": 2,
        "startSec": 18.11,
        "endSec": 96.37
      },
      {
        "index": 3,
        "startSec": 96.92,
        "endSec": 184.48
      },
      {
        "index": 4,
        "startSec": 185.03,
        "endSec": 209.23
      },
      {
        "index": 5,
        "startSec": 209.78,
        "endSec": 268.46
      },
      {
        "index": 6,
        "startSec": 269.01,
        "endSec": 308.38
      },
      {
        "index": 7,
        "startSec": 308.93,
        "endSec": 315.93
      },
      {
        "index": 8,
        "startSec": 316.48,
        "endSec": 320.54
      },
      {
        "index": 9,
        "startSec": 321.09,
        "endSec": 334.4
      },
      {
        "index": 10,
        "startSec": 334.95,
        "endSec": 347.11
      },
      {
        "index": 11,
        "startSec": 347.66,
        "endSec": 397.64
      },
      {
        "index": 12,
        "startSec": 398.19,
        "endSec": 455.8
      },
      {
        "index": 13,
        "startSec": 456.35,
        "endSec": 520.39
      },
      {
        "index": 14,
        "startSec": 520.94,
        "endSec": 542.84
      },
      {
        "index": 15,
        "startSec": 543.39,
        "endSec": 585.27
      },
      {
        "index": 16,
        "startSec": 585.82,
        "endSec": 615.26
      },
      {
        "index": 17,
        "startSec": 615.81,
        "endSec": 660.88
      },
      {
        "index": 18,
        "startSec": 661.43,
        "endSec": 700.81
      },
      {
        "index": 19,
        "startSec": 701.36,
        "endSec": 717.81
      },
      {
        "index": 20,
        "startSec": 718.36,
        "endSec": 739.08
      },
      {
        "index": 21,
        "startSec": 739.63,
        "endSec": 742.66
      },
      {
        "index": 22,
        "startSec": 743.21,
        "endSec": 747.39
      },
      {
        "index": 23,
        "startSec": 747.94,
        "endSec": 762.81
      },
      {
        "index": 24,
        "startSec": 763.36,
        "endSec": 771.2
      },
      {
        "index": 25,
        "startSec": 771.75,
        "endSec": 804.38
      },
      {
        "index": 26,
        "startSec": 804.93,
        "endSec": 843.32
      },
      {
        "index": 27,
        "startSec": 843.87,
        "endSec": 868.04
      },
      {
        "index": 28,
        "startSec": 868.59,
        "endSec": 884.15
      },
      {
        "index": 29,
        "startSec": 884.7,
        "endSec": 887.22
      },
      {
        "index": 30,
        "startSec": 887.77,
        "endSec": 913.04
      },
      {
        "index": 31,
        "startSec": 913.59,
        "endSec": 936.69
      },
      {
        "index": 32,
        "startSec": 937.24,
        "endSec": 976.24
      },
      {
        "index": 33,
        "startSec": 976.79,
        "endSec": 983.96
      },
      {
        "index": 34,
        "startSec": 984.51,
        "endSec": 987.6
      },
      {
        "index": 35,
        "startSec": 988.15,
        "endSec": 998.46
      },
      {
        "index": 36,
        "startSec": 999.01,
        "endSec": 1006.59
      },
      {
        "index": 37,
        "startSec": 1007.14,
        "endSec": 1008.13
      },
      {
        "index": 38,
        "startSec": 1008.68,
        "endSec": 1012.48
      },
      {
        "index": 39,
        "startSec": 1013.03,
        "endSec": 1013.82
      },
      {
        "index": 40,
        "startSec": 1014.37,
        "endSec": 1017.27
      },
      {
        "index": 41,
        "startSec": 1017.82,
        "endSec": 1024.1
      },
      {
        "index": 42,
        "startSec": 1024.65,
        "endSec": 1025.84
      },
      {
        "index": 43,
        "startSec": 1026.39,
        "endSec": 1027.69
      },
      {
        "index": 44,
        "startSec": 1028.24,
        "endSec": 1028.85
      },
      {
        "index": 45,
        "startSec": 1029.4,
        "endSec": 1030.14
      },
      {
        "index": 46,
        "startSec": 1030.69,
        "endSec": 1033.77
      },
      {
        "index": 47,
        "startSec": 1034.32,
        "endSec": 1035.44
      },
      {
        "index": 48,
        "startSec": 1035.99,
        "endSec": 1040.63
      },
      {
        "index": 49,
        "startSec": 1041.18,
        "endSec": 1053.85
      },
      {
        "index": 50,
        "startSec": 1054.4,
        "endSec": 1072.85
      },
      {
        "index": 51,
        "startSec": 1073.4,
        "endSec": 1078.93
      },
      {
        "index": 52,
        "startSec": 1079.48,
        "endSec": 1084.56
      },
      {
        "index": 53,
        "startSec": 1085.11,
        "endSec": 1092.62
      },
      {
        "index": 54,
        "startSec": 1093.17,
        "endSec": 1095.51
      },
      {
        "index": 55,
        "startSec": 1096.06,
        "endSec": 1105.74
      },
      {
        "index": 56,
        "startSec": 1106.29,
        "endSec": 1136.37
      },
      {
        "index": 57,
        "startSec": 1136.92,
        "endSec": 1142.05
      },
      {
        "index": 58,
        "startSec": 1142.6,
        "endSec": 1144.18
      },
      {
        "index": 59,
        "startSec": 1144.73,
        "endSec": 1146.1
      },
      {
        "index": 60,
        "startSec": 1146.65,
        "endSec": 1150.63
      },
      {
        "index": 61,
        "startSec": 1151.18,
        "endSec": 1164.31
      },
      {
        "index": 62,
        "startSec": 1164.86,
        "endSec": 1179.73
      },
      {
        "index": 63,
        "startSec": 1180.28,
        "endSec": 1198.19
      },
      {
        "index": 64,
        "startSec": 1198.74,
        "endSec": 1204.13
      },
      {
        "index": 65,
        "startSec": 1204.68,
        "endSec": 1211.04
      },
      {
        "index": 66,
        "startSec": 1211.59,
        "endSec": 1216.1
      },
      {
        "index": 67,
        "startSec": 1216.65,
        "endSec": 1219.87
      },
      {
        "index": 68,
        "startSec": 1220.42,
        "endSec": 1223.38
      },
      {
        "index": 69,
        "startSec": 1223.93,
        "endSec": 1235.19
      },
      {
        "index": 70,
        "startSec": 1235.74,
        "endSec": 1240.44
      },
      {
        "index": 71,
        "startSec": 1240.99,
        "endSec": 1243.05
      },
      {
        "index": 72,
        "startSec": 1243.6,
        "endSec": 1288.8
      },
      {
        "index": 73,
        "startSec": 1289.35,
        "endSec": 1298.7
      },
      {
        "index": 74,
        "startSec": 1299.25,
        "endSec": 1304.07
      },
      {
        "index": 75,
        "startSec": 1304.62,
        "endSec": 1316.4
      },
      {
        "index": 76,
        "startSec": 1316.95,
        "endSec": 1320.29
      },
      {
        "index": 77,
        "startSec": 1320.84,
        "endSec": 1333.28
      },
      {
        "index": 78,
        "startSec": 1333.83,
        "endSec": 1344.71
      },
      {
        "index": 79,
        "startSec": 1345.26,
        "endSec": 1357.75
      },
      {
        "index": 80,
        "startSec": 1358.3,
        "endSec": 1363.97
      },
      {
        "index": 81,
        "startSec": 1364.52,
        "endSec": 1371.9
      },
      {
        "index": 82,
        "startSec": 1372.45,
        "endSec": 1394.45
      },
      {
        "index": 83,
        "startSec": 1395,
        "endSec": 1413.07
      },
      {
        "index": 84,
        "startSec": 1413.62,
        "endSec": 1422.22
      },
      {
        "index": 85,
        "startSec": 1422.77,
        "endSec": 1424.61
      },
      {
        "index": 86,
        "startSec": 1425.16,
        "endSec": 1438.04
      },
      {
        "index": 87,
        "startSec": 1438.59,
        "endSec": 1442.26
      },
      {
        "index": 88,
        "startSec": 1442.81,
        "endSec": 1448.54
      },
      {
        "index": 89,
        "startSec": 1449.09,
        "endSec": 1466.74
      },
      {
        "index": 90,
        "startSec": 1467.29,
        "endSec": 1484
      },
      {
        "index": 91,
        "startSec": 1484.55,
        "endSec": 1497.73
      },
      {
        "index": 92,
        "startSec": 1498.28,
        "endSec": 1519.4
      },
      {
        "index": 93,
        "startSec": 1519.95,
        "endSec": 1544.51
      },
      {
        "index": 94,
        "startSec": 1545.06,
        "endSec": 1549.97
      },
      {
        "index": 95,
        "startSec": 1550.52,
        "endSec": 1553.12
      },
      {
        "index": 96,
        "startSec": 1553.67,
        "endSec": 1556.52
      },
      {
        "index": 97,
        "startSec": 1557.07,
        "endSec": 1563.56
      },
      {
        "index": 98,
        "startSec": 1564.11,
        "endSec": 1565.17
      },
      {
        "index": 99,
        "startSec": 1565.72,
        "endSec": 1569.78
      },
      {
        "index": 100,
        "startSec": 1570.33,
        "endSec": 1573.24
      },
      {
        "index": 101,
        "startSec": 1573.79,
        "endSec": 1575.36
      },
      {
        "index": 102,
        "startSec": 1575.91,
        "endSec": 1580.18
      },
      {
        "index": 103,
        "startSec": 1580.73,
        "endSec": 1590.1
      },
      {
        "index": 104,
        "startSec": 1590.65,
        "endSec": 1594.25
      },
      {
        "index": 105,
        "startSec": 1594.8,
        "endSec": 1615.99
      },
      {
        "index": 106,
        "startSec": 1616.54,
        "endSec": 1626.21
      },
      {
        "index": 107,
        "startSec": 1626.76,
        "endSec": 1674.44
      },
      {
        "index": 108,
        "startSec": 1674.99,
        "endSec": 1699.3
      },
      {
        "index": 109,
        "startSec": 1699.85,
        "endSec": 1715.66
      },
      {
        "index": 110,
        "startSec": 1716.21,
        "endSec": 1723.67
      },
      {
        "index": 111,
        "startSec": 1724.22,
        "endSec": 1725.93
      },
      {
        "index": 112,
        "startSec": 1726.48,
        "endSec": 1733.4
      },
      {
        "index": 113,
        "startSec": 1733.95,
        "endSec": 1742.86
      },
      {
        "index": 114,
        "startSec": 1743.41,
        "endSec": 1746.83
      },
      {
        "index": 115,
        "startSec": 1747.38,
        "endSec": 1756.12
      },
      {
        "index": 116,
        "startSec": 1756.67,
        "endSec": 1757.45
      },
      {
        "index": 117,
        "startSec": 1758,
        "endSec": 1786.85
      },
      {
        "index": 118,
        "startSec": 1787.4,
        "endSec": 1811.06
      },
      {
        "index": 119,
        "startSec": 1811.61,
        "endSec": 1844.29
      },
      {
        "index": 120,
        "startSec": 1844.84,
        "endSec": 1872.48
      },
      {
        "index": 121,
        "startSec": 1873.03,
        "endSec": 1877.85
      },
      {
        "index": 122,
        "startSec": 1878.4,
        "endSec": 1884.46
      },
      {
        "index": 123,
        "startSec": 1885.01,
        "endSec": 1889.7
      },
      {
        "index": 124,
        "startSec": 1890.25,
        "endSec": 1897.32
      },
      {
        "index": 125,
        "startSec": 1897.87,
        "endSec": 1903.2
      },
      {
        "index": 126,
        "startSec": 1903.75,
        "endSec": 1906.2
      },
      {
        "index": 127,
        "startSec": 1906.75,
        "endSec": 1928.51
      },
      {
        "index": 128,
        "startSec": 1929.06,
        "endSec": 1933.25
      },
      {
        "index": 129,
        "startSec": 1933.8,
        "endSec": 1934.74
      },
      {
        "index": 130,
        "startSec": 1935.29,
        "endSec": 1939.14
      },
      {
        "index": 131,
        "startSec": 1939.69,
        "endSec": 1956.15
      },
      {
        "index": 132,
        "startSec": 1956.7,
        "endSec": 1960.94
      },
      {
        "index": 133,
        "startSec": 1961.49,
        "endSec": 1967.67
      },
      {
        "index": 134,
        "startSec": 1968.22,
        "endSec": 1971.46
      },
      {
        "index": 135,
        "startSec": 1972.01,
        "endSec": 1973.43
      },
      {
        "index": 136,
        "startSec": 1973.98,
        "endSec": 1986.81
      },
      {
        "index": 137,
        "startSec": 1987.36,
        "endSec": 1990.82
      },
      {
        "index": 138,
        "startSec": 1991.37,
        "endSec": 1993.94
      },
      {
        "index": 139,
        "startSec": 1994.49,
        "endSec": 2000.07
      },
      {
        "index": 140,
        "startSec": 2000.62,
        "endSec": 2006.67
      },
      {
        "index": 141,
        "startSec": 2007.22,
        "endSec": 2018.39
      },
      {
        "index": 142,
        "startSec": 2018.94,
        "endSec": 2022.36
      },
      {
        "index": 143,
        "startSec": 2022.91,
        "endSec": 2039.87
      },
      {
        "index": 144,
        "startSec": 2040.42,
        "endSec": 2047.11
      },
      {
        "index": 145,
        "startSec": 2047.66,
        "endSec": 2052.56
      },
      {
        "index": 146,
        "startSec": 2053.11,
        "endSec": 2055.13
      },
      {
        "index": 147,
        "startSec": 2055.68,
        "endSec": 2065.1
      },
      {
        "index": 148,
        "startSec": 2065.65,
        "endSec": 2084.06
      },
      {
        "index": 149,
        "startSec": 2084.61,
        "endSec": 2123.81
      },
      {
        "index": 150,
        "startSec": 2124.36,
        "endSec": 2183.06
      },
      {
        "index": 151,
        "startSec": 2183.61,
        "endSec": 2222.48
      }
    ]
  },
  "great_gatsby:1": {
    "audioUrl": "/reading/great_gatsby/ch-01.m4a",
    "durationSec": 1629,
    "voice": "atlas",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 50.84
      },
      {
        "index": 1,
        "startSec": 51.39,
        "endSec": 96.96
      },
      {
        "index": 2,
        "startSec": 97.51,
        "endSec": 119.33
      },
      {
        "index": 3,
        "startSec": 119.88,
        "endSec": 151.28
      },
      {
        "index": 4,
        "startSec": 151.83,
        "endSec": 155.71
      },
      {
        "index": 5,
        "startSec": 156.26,
        "endSec": 168.28
      },
      {
        "index": 6,
        "startSec": 168.83,
        "endSec": 210.61
      },
      {
        "index": 7,
        "startSec": 211.16,
        "endSec": 245.76
      },
      {
        "index": 8,
        "startSec": 246.31,
        "endSec": 252.54
      },
      {
        "index": 9,
        "startSec": 253.09,
        "endSec": 259.71
      },
      {
        "index": 10,
        "startSec": 260.26,
        "endSec": 262.91
      },
      {
        "index": 11,
        "startSec": 263.46,
        "endSec": 265.2
      },
      {
        "index": 12,
        "startSec": 265.75,
        "endSec": 273.67
      },
      {
        "index": 13,
        "startSec": 274.22,
        "endSec": 278.7
      },
      {
        "index": 14,
        "startSec": 279.25,
        "endSec": 327.48
      },
      {
        "index": 15,
        "startSec": 328.03,
        "endSec": 331.31
      },
      {
        "index": 16,
        "startSec": 331.86,
        "endSec": 350.87
      },
      {
        "index": 17,
        "startSec": 351.42,
        "endSec": 355.95
      },
      {
        "index": 18,
        "startSec": 356.5,
        "endSec": 357.46
      },
      {
        "index": 19,
        "startSec": 358.01,
        "endSec": 360.98
      },
      {
        "index": 20,
        "startSec": 361.53,
        "endSec": 367.88
      },
      {
        "index": 21,
        "startSec": 368.43,
        "endSec": 381.52
      },
      {
        "index": 22,
        "startSec": 382.07,
        "endSec": 386.94
      },
      {
        "index": 23,
        "startSec": 387.49,
        "endSec": 388.42
      },
      {
        "index": 24,
        "startSec": 388.97,
        "endSec": 390.84
      },
      {
        "index": 25,
        "startSec": 391.39,
        "endSec": 393.05
      },
      {
        "index": 26,
        "startSec": 393.6,
        "endSec": 400.53
      },
      {
        "index": 27,
        "startSec": 401.08,
        "endSec": 417.35
      },
      {
        "index": 28,
        "startSec": 417.9,
        "endSec": 459.39
      },
      {
        "index": 29,
        "startSec": 459.94,
        "endSec": 468.64
      },
      {
        "index": 30,
        "startSec": 469.19,
        "endSec": 481.89
      },
      {
        "index": 31,
        "startSec": 482.44,
        "endSec": 487.7
      },
      {
        "index": 32,
        "startSec": 488.25,
        "endSec": 491.53
      },
      {
        "index": 33,
        "startSec": 492.08,
        "endSec": 496.96
      },
      {
        "index": 34,
        "startSec": 497.51,
        "endSec": 505.12
      },
      {
        "index": 35,
        "startSec": 505.67,
        "endSec": 507.99
      },
      {
        "index": 36,
        "startSec": 508.54,
        "endSec": 525.93
      },
      {
        "index": 37,
        "startSec": 526.48,
        "endSec": 531.35
      },
      {
        "index": 38,
        "startSec": 531.9,
        "endSec": 537.53
      },
      {
        "index": 39,
        "startSec": 538.08,
        "endSec": 552.52
      },
      {
        "index": 40,
        "startSec": 553.07,
        "endSec": 556.25
      },
      {
        "index": 41,
        "startSec": 556.8,
        "endSec": 559.29
      },
      {
        "index": 42,
        "startSec": 559.84,
        "endSec": 565.86
      },
      {
        "index": 43,
        "startSec": 566.41,
        "endSec": 577.12
      },
      {
        "index": 44,
        "startSec": 577.67,
        "endSec": 580.69
      },
      {
        "index": 45,
        "startSec": 581.24,
        "endSec": 589.09
      },
      {
        "index": 46,
        "startSec": 589.64,
        "endSec": 598.14
      },
      {
        "index": 47,
        "startSec": 598.69,
        "endSec": 600.8
      },
      {
        "index": 48,
        "startSec": 601.35,
        "endSec": 622.27
      },
      {
        "index": 49,
        "startSec": 622.82,
        "endSec": 630.3
      },
      {
        "index": 50,
        "startSec": 630.85,
        "endSec": 703.94
      },
      {
        "index": 51,
        "startSec": 704.49,
        "endSec": 741.58
      },
      {
        "index": 52,
        "startSec": 742.13,
        "endSec": 751.44
      },
      {
        "index": 53,
        "startSec": 751.99,
        "endSec": 801.57
      },
      {
        "index": 54,
        "startSec": 802.12,
        "endSec": 838.79
      },
      {
        "index": 55,
        "startSec": 839.34,
        "endSec": 879.61
      },
      {
        "index": 56,
        "startSec": 880.16,
        "endSec": 897.14
      },
      {
        "index": 57,
        "startSec": 897.69,
        "endSec": 900.65
      },
      {
        "index": 58,
        "startSec": 901.2,
        "endSec": 906.12
      },
      {
        "index": 59,
        "startSec": 906.67,
        "endSec": 911.08
      },
      {
        "index": 60,
        "startSec": 911.63,
        "endSec": 916.03
      },
      {
        "index": 61,
        "startSec": 916.58,
        "endSec": 922.68
      },
      {
        "index": 62,
        "startSec": 923.23,
        "endSec": 933.11
      },
      {
        "index": 63,
        "startSec": 933.66,
        "endSec": 950.58
      },
      {
        "index": 64,
        "startSec": 951.13,
        "endSec": 959.52
      },
      {
        "index": 65,
        "startSec": 960.07,
        "endSec": 964.08
      },
      {
        "index": 66,
        "startSec": 964.63,
        "endSec": 973.91
      },
      {
        "index": 67,
        "startSec": 974.46,
        "endSec": 981.81
      },
      {
        "index": 68,
        "startSec": 982.36,
        "endSec": 994.12
      },
      {
        "index": 69,
        "startSec": 994.67,
        "endSec": 1007.21
      },
      {
        "index": 70,
        "startSec": 1007.76,
        "endSec": 1011.77
      },
      {
        "index": 71,
        "startSec": 1012.32,
        "endSec": 1014.17
      },
      {
        "index": 72,
        "startSec": 1014.72,
        "endSec": 1017.03
      },
      {
        "index": 73,
        "startSec": 1017.58,
        "endSec": 1019.29
      },
      {
        "index": 74,
        "startSec": 1019.84,
        "endSec": 1027.46
      },
      {
        "index": 75,
        "startSec": 1028.01,
        "endSec": 1031.57
      },
      {
        "index": 76,
        "startSec": 1032.12,
        "endSec": 1034.96
      },
      {
        "index": 77,
        "startSec": 1035.51,
        "endSec": 1036.84
      },
      {
        "index": 78,
        "startSec": 1037.39,
        "endSec": 1044.61
      },
      {
        "index": 79,
        "startSec": 1045.16,
        "endSec": 1047
      },
      {
        "index": 80,
        "startSec": 1047.55,
        "endSec": 1054.25
      },
      {
        "index": 81,
        "startSec": 1054.8,
        "endSec": 1055.63
      },
      {
        "index": 82,
        "startSec": 1056.18,
        "endSec": 1056.93
      },
      {
        "index": 83,
        "startSec": 1057.48,
        "endSec": 1061.36
      },
      {
        "index": 84,
        "startSec": 1061.91,
        "endSec": 1070.14
      },
      {
        "index": 85,
        "startSec": 1070.69,
        "endSec": 1079.92
      },
      {
        "index": 86,
        "startSec": 1080.47,
        "endSec": 1086.61
      },
      {
        "index": 87,
        "startSec": 1087.16,
        "endSec": 1097.17
      },
      {
        "index": 88,
        "startSec": 1097.72,
        "endSec": 1099.96
      },
      {
        "index": 89,
        "startSec": 1100.51,
        "endSec": 1113.96
      },
      {
        "index": 90,
        "startSec": 1114.51,
        "endSec": 1118.6
      },
      {
        "index": 91,
        "startSec": 1119.15,
        "endSec": 1122.06
      },
      {
        "index": 92,
        "startSec": 1122.61,
        "endSec": 1123.36
      },
      {
        "index": 93,
        "startSec": 1123.91,
        "endSec": 1136.01
      },
      {
        "index": 94,
        "startSec": 1136.56,
        "endSec": 1138.74
      },
      {
        "index": 95,
        "startSec": 1139.29,
        "endSec": 1146.9
      },
      {
        "index": 96,
        "startSec": 1147.45,
        "endSec": 1158.23
      },
      {
        "index": 97,
        "startSec": 1158.78,
        "endSec": 1164.15
      },
      {
        "index": 98,
        "startSec": 1164.7,
        "endSec": 1170.85
      },
      {
        "index": 99,
        "startSec": 1171.4,
        "endSec": 1173.32
      },
      {
        "index": 100,
        "startSec": 1173.87,
        "endSec": 1180.05
      },
      {
        "index": 101,
        "startSec": 1180.6,
        "endSec": 1181.3
      },
      {
        "index": 102,
        "startSec": 1181.85,
        "endSec": 1185.26
      },
      {
        "index": 103,
        "startSec": 1185.81,
        "endSec": 1187
      },
      {
        "index": 104,
        "startSec": 1187.55,
        "endSec": 1206.04
      },
      {
        "index": 105,
        "startSec": 1206.59,
        "endSec": 1216.16
      },
      {
        "index": 106,
        "startSec": 1216.71,
        "endSec": 1234.16
      },
      {
        "index": 107,
        "startSec": 1234.71,
        "endSec": 1240.34
      },
      {
        "index": 108,
        "startSec": 1240.89,
        "endSec": 1242.47
      },
      {
        "index": 109,
        "startSec": 1243.02,
        "endSec": 1249.51
      },
      {
        "index": 110,
        "startSec": 1250.06,
        "endSec": 1254.27
      },
      {
        "index": 111,
        "startSec": 1254.82,
        "endSec": 1256.04
      },
      {
        "index": 112,
        "startSec": 1256.59,
        "endSec": 1266.21
      },
      {
        "index": 113,
        "startSec": 1266.76,
        "endSec": 1269.94
      },
      {
        "index": 114,
        "startSec": 1270.49,
        "endSec": 1280.81
      },
      {
        "index": 115,
        "startSec": 1281.36,
        "endSec": 1290.32
      },
      {
        "index": 116,
        "startSec": 1290.87,
        "endSec": 1314.45
      },
      {
        "index": 117,
        "startSec": 1315,
        "endSec": 1324.88
      },
      {
        "index": 118,
        "startSec": 1325.43,
        "endSec": 1379.6
      },
      {
        "index": 119,
        "startSec": 1380.15,
        "endSec": 1387.74
      },
      {
        "index": 120,
        "startSec": 1388.29,
        "endSec": 1433.98
      },
      {
        "index": 121,
        "startSec": 1434.53,
        "endSec": 1439.64
      },
      {
        "index": 122,
        "startSec": 1440.19,
        "endSec": 1469.3
      },
      {
        "index": 123,
        "startSec": 1469.85,
        "endSec": 1491.28
      },
      {
        "index": 124,
        "startSec": 1491.83,
        "endSec": 1523.16
      },
      {
        "index": 125,
        "startSec": 1523.71,
        "endSec": 1531.84
      },
      {
        "index": 126,
        "startSec": 1532.39,
        "endSec": 1537.06
      },
      {
        "index": 127,
        "startSec": 1537.61,
        "endSec": 1580.57
      },
      {
        "index": 128,
        "startSec": 1581.12,
        "endSec": 1586.35
      },
      {
        "index": 129,
        "startSec": 1586.9,
        "endSec": 1587.57
      },
      {
        "index": 130,
        "startSec": 1588.12,
        "endSec": 1589.06
      },
      {
        "index": 131,
        "startSec": 1589.61,
        "endSec": 1593.04
      },
      {
        "index": 132,
        "startSec": 1593.59,
        "endSec": 1599.64
      },
      {
        "index": 133,
        "startSec": 1600.19,
        "endSec": 1603.49
      },
      {
        "index": 134,
        "startSec": 1604.04,
        "endSec": 1612.48
      },
      {
        "index": 135,
        "startSec": 1613.03,
        "endSec": 1618.99
      },
      {
        "index": 136,
        "startSec": 1619.54,
        "endSec": 1629.29
      }
    ]
  },
  "great_gatsby:2": {
    "audioUrl": "/reading/great_gatsby/ch-02.m4a",
    "durationSec": 2177,
    "voice": "atlas",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 52.26
      },
      {
        "index": 1,
        "startSec": 52.81,
        "endSec": 73.67
      },
      {
        "index": 2,
        "startSec": 74.22,
        "endSec": 111.98
      },
      {
        "index": 3,
        "startSec": 112.53,
        "endSec": 162.77
      },
      {
        "index": 4,
        "startSec": 163.32,
        "endSec": 206.8
      },
      {
        "index": 5,
        "startSec": 207.35,
        "endSec": 235.54
      },
      {
        "index": 6,
        "startSec": 236.09,
        "endSec": 273.68
      },
      {
        "index": 7,
        "startSec": 274.23,
        "endSec": 300.73
      },
      {
        "index": 8,
        "startSec": 301.28,
        "endSec": 340.44
      },
      {
        "index": 9,
        "startSec": 340.99,
        "endSec": 362.9
      },
      {
        "index": 10,
        "startSec": 363.45,
        "endSec": 376.04
      },
      {
        "index": 11,
        "startSec": 376.59,
        "endSec": 385.33
      },
      {
        "index": 12,
        "startSec": 385.88,
        "endSec": 392.42
      },
      {
        "index": 13,
        "startSec": 392.97,
        "endSec": 400.09
      },
      {
        "index": 14,
        "startSec": 400.64,
        "endSec": 411.01
      },
      {
        "index": 15,
        "startSec": 411.56,
        "endSec": 415.59
      },
      {
        "index": 16,
        "startSec": 416.14,
        "endSec": 420.38
      },
      {
        "index": 17,
        "startSec": 420.93,
        "endSec": 425.92
      },
      {
        "index": 18,
        "startSec": 426.47,
        "endSec": 458.87
      },
      {
        "index": 19,
        "startSec": 459.42,
        "endSec": 463.72
      },
      {
        "index": 20,
        "startSec": 464.27,
        "endSec": 472.82
      },
      {
        "index": 21,
        "startSec": 473.37,
        "endSec": 475.02
      },
      {
        "index": 22,
        "startSec": 475.57,
        "endSec": 491.26
      },
      {
        "index": 23,
        "startSec": 491.81,
        "endSec": 493.71
      },
      {
        "index": 24,
        "startSec": 494.26,
        "endSec": 506.14
      },
      {
        "index": 25,
        "startSec": 506.69,
        "endSec": 514.36
      },
      {
        "index": 26,
        "startSec": 514.91,
        "endSec": 516.88
      },
      {
        "index": 27,
        "startSec": 517.43,
        "endSec": 519.79
      },
      {
        "index": 28,
        "startSec": 520.34,
        "endSec": 523.61
      },
      {
        "index": 29,
        "startSec": 524.16,
        "endSec": 526.71
      },
      {
        "index": 30,
        "startSec": 527.26,
        "endSec": 533.67
      },
      {
        "index": 31,
        "startSec": 534.22,
        "endSec": 541.97
      },
      {
        "index": 32,
        "startSec": 542.52,
        "endSec": 544.99
      },
      {
        "index": 33,
        "startSec": 545.54,
        "endSec": 551.7
      },
      {
        "index": 34,
        "startSec": 552.25,
        "endSec": 568.65
      },
      {
        "index": 35,
        "startSec": 569.2,
        "endSec": 589.31
      },
      {
        "index": 36,
        "startSec": 589.86,
        "endSec": 633.09
      },
      {
        "index": 37,
        "startSec": 633.64,
        "endSec": 641.88
      },
      {
        "index": 38,
        "startSec": 642.43,
        "endSec": 654.11
      },
      {
        "index": 39,
        "startSec": 654.66,
        "endSec": 675.44
      },
      {
        "index": 40,
        "startSec": 675.99,
        "endSec": 695.52
      },
      {
        "index": 41,
        "startSec": 696.07,
        "endSec": 698.88
      },
      {
        "index": 42,
        "startSec": 699.43,
        "endSec": 700.47
      },
      {
        "index": 43,
        "startSec": 701.02,
        "endSec": 703.57
      },
      {
        "index": 44,
        "startSec": 704.12,
        "endSec": 709.98
      },
      {
        "index": 45,
        "startSec": 710.53,
        "endSec": 711.38
      },
      {
        "index": 46,
        "startSec": 711.93,
        "endSec": 712.73
      },
      {
        "index": 47,
        "startSec": 713.28,
        "endSec": 724.83
      },
      {
        "index": 48,
        "startSec": 725.38,
        "endSec": 732.75
      },
      {
        "index": 49,
        "startSec": 733.3,
        "endSec": 751.9
      },
      {
        "index": 50,
        "startSec": 752.45,
        "endSec": 761.99
      },
      {
        "index": 51,
        "startSec": 762.54,
        "endSec": 768.78
      },
      {
        "index": 52,
        "startSec": 769.33,
        "endSec": 773.01
      },
      {
        "index": 53,
        "startSec": 773.56,
        "endSec": 787.78
      },
      {
        "index": 54,
        "startSec": 788.33,
        "endSec": 789.05
      },
      {
        "index": 55,
        "startSec": 789.6,
        "endSec": 797.4
      },
      {
        "index": 56,
        "startSec": 797.95,
        "endSec": 798.99
      },
      {
        "index": 57,
        "startSec": 799.54,
        "endSec": 802.76
      },
      {
        "index": 58,
        "startSec": 803.31,
        "endSec": 862.97
      },
      {
        "index": 59,
        "startSec": 863.52,
        "endSec": 887.51
      },
      {
        "index": 60,
        "startSec": 888.06,
        "endSec": 891.67
      },
      {
        "index": 61,
        "startSec": 892.22,
        "endSec": 898.03
      },
      {
        "index": 62,
        "startSec": 898.58,
        "endSec": 901.81
      },
      {
        "index": 63,
        "startSec": 902.36,
        "endSec": 907.92
      },
      {
        "index": 64,
        "startSec": 908.47,
        "endSec": 920.18
      },
      {
        "index": 65,
        "startSec": 920.73,
        "endSec": 925.26
      },
      {
        "index": 66,
        "startSec": 925.81,
        "endSec": 926.71
      },
      {
        "index": 67,
        "startSec": 927.26,
        "endSec": 928.93
      },
      {
        "index": 68,
        "startSec": 929.48,
        "endSec": 934.46
      },
      {
        "index": 69,
        "startSec": 935.01,
        "endSec": 937.91
      },
      {
        "index": 70,
        "startSec": 938.46,
        "endSec": 956.94
      },
      {
        "index": 71,
        "startSec": 957.49,
        "endSec": 961.27
      },
      {
        "index": 72,
        "startSec": 961.82,
        "endSec": 963.92
      },
      {
        "index": 73,
        "startSec": 964.47,
        "endSec": 968.38
      },
      {
        "index": 74,
        "startSec": 968.93,
        "endSec": 973.03
      },
      {
        "index": 75,
        "startSec": 973.58,
        "endSec": 1028.48
      },
      {
        "index": 76,
        "startSec": 1029.03,
        "endSec": 1041.61
      },
      {
        "index": 77,
        "startSec": 1042.16,
        "endSec": 1049.08
      },
      {
        "index": 78,
        "startSec": 1049.63,
        "endSec": 1061.3
      },
      {
        "index": 79,
        "startSec": 1061.85,
        "endSec": 1064.78
      },
      {
        "index": 80,
        "startSec": 1065.33,
        "endSec": 1067.68
      },
      {
        "index": 81,
        "startSec": 1068.23,
        "endSec": 1071.21
      },
      {
        "index": 82,
        "startSec": 1071.76,
        "endSec": 1079.3
      },
      {
        "index": 83,
        "startSec": 1079.85,
        "endSec": 1085.29
      },
      {
        "index": 84,
        "startSec": 1085.84,
        "endSec": 1090.07
      },
      {
        "index": 85,
        "startSec": 1090.62,
        "endSec": 1091.29
      },
      {
        "index": 86,
        "startSec": 1091.84,
        "endSec": 1095.87
      },
      {
        "index": 87,
        "startSec": 1096.42,
        "endSec": 1126.11
      },
      {
        "index": 88,
        "startSec": 1126.66,
        "endSec": 1139.87
      },
      {
        "index": 89,
        "startSec": 1140.42,
        "endSec": 1147.66
      },
      {
        "index": 90,
        "startSec": 1148.21,
        "endSec": 1170.2
      },
      {
        "index": 91,
        "startSec": 1170.75,
        "endSec": 1176.91
      },
      {
        "index": 92,
        "startSec": 1177.46,
        "endSec": 1235.31
      },
      {
        "index": 93,
        "startSec": 1235.86,
        "endSec": 1237.08
      },
      {
        "index": 94,
        "startSec": 1237.63,
        "endSec": 1241.3
      },
      {
        "index": 95,
        "startSec": 1241.85,
        "endSec": 1248.34
      },
      {
        "index": 96,
        "startSec": 1248.89,
        "endSec": 1251.69
      },
      {
        "index": 97,
        "startSec": 1252.24,
        "endSec": 1253.13
      },
      {
        "index": 98,
        "startSec": 1253.68,
        "endSec": 1274.91
      },
      {
        "index": 99,
        "startSec": 1275.46,
        "endSec": 1295.92
      },
      {
        "index": 100,
        "startSec": 1296.47,
        "endSec": 1357
      },
      {
        "index": 101,
        "startSec": 1357.55,
        "endSec": 1363.41
      },
      {
        "index": 102,
        "startSec": 1363.96,
        "endSec": 1396.03
      },
      {
        "index": 103,
        "startSec": 1396.58,
        "endSec": 1411.67
      },
      {
        "index": 104,
        "startSec": 1412.22,
        "endSec": 1416.5
      },
      {
        "index": 105,
        "startSec": 1417.05,
        "endSec": 1420.65
      },
      {
        "index": 106,
        "startSec": 1421.2,
        "endSec": 1423.25
      },
      {
        "index": 107,
        "startSec": 1423.8,
        "endSec": 1424.77
      },
      {
        "index": 108,
        "startSec": 1425.32,
        "endSec": 1432.23
      },
      {
        "index": 109,
        "startSec": 1432.78,
        "endSec": 1443.58
      },
      {
        "index": 110,
        "startSec": 1444.13,
        "endSec": 1460.78
      },
      {
        "index": 111,
        "startSec": 1461.33,
        "endSec": 1467.61
      },
      {
        "index": 112,
        "startSec": 1468.16,
        "endSec": 1472.52
      },
      {
        "index": 113,
        "startSec": 1473.07,
        "endSec": 1474.79
      },
      {
        "index": 114,
        "startSec": 1475.34,
        "endSec": 1502.09
      },
      {
        "index": 115,
        "startSec": 1502.64,
        "endSec": 1518.86
      },
      {
        "index": 116,
        "startSec": 1519.41,
        "endSec": 1535.86
      },
      {
        "index": 117,
        "startSec": 1536.41,
        "endSec": 1538.81
      },
      {
        "index": 118,
        "startSec": 1539.36,
        "endSec": 1541.51
      },
      {
        "index": 119,
        "startSec": 1542.06,
        "endSec": 1546.34
      },
      {
        "index": 120,
        "startSec": 1546.89,
        "endSec": 1547.61
      },
      {
        "index": 121,
        "startSec": 1548.16,
        "endSec": 1561.87
      },
      {
        "index": 122,
        "startSec": 1562.42,
        "endSec": 1604.57
      },
      {
        "index": 123,
        "startSec": 1605.12,
        "endSec": 1617.33
      },
      {
        "index": 124,
        "startSec": 1617.88,
        "endSec": 1621.3
      },
      {
        "index": 125,
        "startSec": 1621.85,
        "endSec": 1633.16
      },
      {
        "index": 126,
        "startSec": 1633.71,
        "endSec": 1634.75
      },
      {
        "index": 127,
        "startSec": 1635.3,
        "endSec": 1636.82
      },
      {
        "index": 128,
        "startSec": 1637.37,
        "endSec": 1641.27
      },
      {
        "index": 129,
        "startSec": 1641.82,
        "endSec": 1644.5
      },
      {
        "index": 130,
        "startSec": 1645.05,
        "endSec": 1654.75
      },
      {
        "index": 131,
        "startSec": 1655.3,
        "endSec": 1659.28
      },
      {
        "index": 132,
        "startSec": 1659.83,
        "endSec": 1664.36
      },
      {
        "index": 133,
        "startSec": 1664.91,
        "endSec": 1667.83
      },
      {
        "index": 134,
        "startSec": 1668.38,
        "endSec": 1670.11
      },
      {
        "index": 135,
        "startSec": 1670.66,
        "endSec": 1675.34
      },
      {
        "index": 136,
        "startSec": 1675.89,
        "endSec": 1681.55
      },
      {
        "index": 137,
        "startSec": 1682.1,
        "endSec": 1711.71
      },
      {
        "index": 138,
        "startSec": 1712.26,
        "endSec": 1722.94
      },
      {
        "index": 139,
        "startSec": 1723.49,
        "endSec": 1728.09
      },
      {
        "index": 140,
        "startSec": 1728.64,
        "endSec": 1729.28
      },
      {
        "index": 141,
        "startSec": 1729.83,
        "endSec": 1739.58
      },
      {
        "index": 142,
        "startSec": 1740.13,
        "endSec": 1742.28
      },
      {
        "index": 143,
        "startSec": 1742.83,
        "endSec": 1743.63
      },
      {
        "index": 144,
        "startSec": 1744.18,
        "endSec": 1746.33
      },
      {
        "index": 145,
        "startSec": 1746.88,
        "endSec": 1753.45
      },
      {
        "index": 146,
        "startSec": 1754,
        "endSec": 1756.68
      },
      {
        "index": 147,
        "startSec": 1757.23,
        "endSec": 1766.47
      },
      {
        "index": 148,
        "startSec": 1767.02,
        "endSec": 1770.95
      },
      {
        "index": 149,
        "startSec": 1771.5,
        "endSec": 1772.55
      },
      {
        "index": 150,
        "startSec": 1773.1,
        "endSec": 1774.24
      },
      {
        "index": 151,
        "startSec": 1774.79,
        "endSec": 1776.6
      },
      {
        "index": 152,
        "startSec": 1777.15,
        "endSec": 1807.51
      },
      {
        "index": 153,
        "startSec": 1808.06,
        "endSec": 1827.21
      },
      {
        "index": 154,
        "startSec": 1827.76,
        "endSec": 1861.59
      },
      {
        "index": 155,
        "startSec": 1862.14,
        "endSec": 1889.57
      },
      {
        "index": 156,
        "startSec": 1890.12,
        "endSec": 1943.38
      },
      {
        "index": 157,
        "startSec": 1943.93,
        "endSec": 1973.37
      },
      {
        "index": 158,
        "startSec": 1973.92,
        "endSec": 2040.55
      },
      {
        "index": 159,
        "startSec": 2041.1,
        "endSec": 2075.88
      },
      {
        "index": 160,
        "startSec": 2076.43,
        "endSec": 2097.09
      },
      {
        "index": 161,
        "startSec": 2097.64,
        "endSec": 2104.13
      },
      {
        "index": 162,
        "startSec": 2104.68,
        "endSec": 2105.9
      },
      {
        "index": 163,
        "startSec": 2106.45,
        "endSec": 2108.05
      },
      {
        "index": 164,
        "startSec": 2108.6,
        "endSec": 2111.96
      },
      {
        "index": 165,
        "startSec": 2112.51,
        "endSec": 2114.06
      },
      {
        "index": 166,
        "startSec": 2114.61,
        "endSec": 2119.29
      },
      {
        "index": 167,
        "startSec": 2119.84,
        "endSec": 2123.26
      },
      {
        "index": 168,
        "startSec": 2123.81,
        "endSec": 2129.98
      },
      {
        "index": 169,
        "startSec": 2130.53,
        "endSec": 2167.06
      },
      {
        "index": 170,
        "startSec": 2167.61,
        "endSec": 2176.91
      }
    ]
  },
  "great_gatsby:3": {
    "audioUrl": "/reading/great_gatsby/ch-03.m4a",
    "durationSec": 2075,
    "voice": "atlas",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 10.86
      },
      {
        "index": 1,
        "startSec": 11.41,
        "endSec": 31.43
      },
      {
        "index": 2,
        "startSec": 31.98,
        "endSec": 61.96
      },
      {
        "index": 3,
        "startSec": 62.51,
        "endSec": 103.92
      },
      {
        "index": 4,
        "startSec": 104.47,
        "endSec": 147.92
      },
      {
        "index": 5,
        "startSec": 148.47,
        "endSec": 201.07
      },
      {
        "index": 6,
        "startSec": 201.62,
        "endSec": 239.19
      },
      {
        "index": 7,
        "startSec": 239.74,
        "endSec": 273.05
      },
      {
        "index": 8,
        "startSec": 273.6,
        "endSec": 305.63
      },
      {
        "index": 9,
        "startSec": 306.18,
        "endSec": 309.53
      },
      {
        "index": 10,
        "startSec": 310.08,
        "endSec": 320.89
      },
      {
        "index": 11,
        "startSec": 321.44,
        "endSec": 333.24
      },
      {
        "index": 12,
        "startSec": 333.79,
        "endSec": 339.01
      },
      {
        "index": 13,
        "startSec": 339.56,
        "endSec": 370.08
      },
      {
        "index": 14,
        "startSec": 370.63,
        "endSec": 373.36
      },
      {
        "index": 15,
        "startSec": 373.91,
        "endSec": 380.67
      },
      {
        "index": 16,
        "startSec": 381.22,
        "endSec": 409.75
      },
      {
        "index": 17,
        "startSec": 410.3,
        "endSec": 431.19
      },
      {
        "index": 18,
        "startSec": 431.74,
        "endSec": 444.52
      },
      {
        "index": 19,
        "startSec": 445.07,
        "endSec": 450.62
      },
      {
        "index": 20,
        "startSec": 451.17,
        "endSec": 456.86
      },
      {
        "index": 21,
        "startSec": 457.41,
        "endSec": 465.91
      },
      {
        "index": 22,
        "startSec": 466.46,
        "endSec": 471.93
      },
      {
        "index": 23,
        "startSec": 472.48,
        "endSec": 492.61
      },
      {
        "index": 24,
        "startSec": 493.16,
        "endSec": 513.16
      },
      {
        "index": 25,
        "startSec": 513.71,
        "endSec": 517.34
      },
      {
        "index": 26,
        "startSec": 517.89,
        "endSec": 519.27
      },
      {
        "index": 27,
        "startSec": 519.82,
        "endSec": 520.69
      },
      {
        "index": 28,
        "startSec": 521.24,
        "endSec": 524.79
      },
      {
        "index": 29,
        "startSec": 525.34,
        "endSec": 537.35
      },
      {
        "index": 30,
        "startSec": 537.9,
        "endSec": 556.31
      },
      {
        "index": 31,
        "startSec": 556.86,
        "endSec": 573.3
      },
      {
        "index": 32,
        "startSec": 573.85,
        "endSec": 619.49
      },
      {
        "index": 33,
        "startSec": 620.04,
        "endSec": 648.9
      },
      {
        "index": 34,
        "startSec": 649.45,
        "endSec": 655.26
      },
      {
        "index": 35,
        "startSec": 655.81,
        "endSec": 657.75
      },
      {
        "index": 36,
        "startSec": 658.3,
        "endSec": 668
      },
      {
        "index": 37,
        "startSec": 668.55,
        "endSec": 669.16
      },
      {
        "index": 38,
        "startSec": 669.71,
        "endSec": 673.9
      },
      {
        "index": 39,
        "startSec": 674.45,
        "endSec": 684.71
      },
      {
        "index": 40,
        "startSec": 685.26,
        "endSec": 699.01
      },
      {
        "index": 41,
        "startSec": 699.56,
        "endSec": 713.79
      },
      {
        "index": 42,
        "startSec": 714.34,
        "endSec": 736.54
      },
      {
        "index": 43,
        "startSec": 737.09,
        "endSec": 737.9
      },
      {
        "index": 44,
        "startSec": 738.45,
        "endSec": 743.92
      },
      {
        "index": 45,
        "startSec": 744.47,
        "endSec": 746.43
      },
      {
        "index": 46,
        "startSec": 746.98,
        "endSec": 753.35
      },
      {
        "index": 47,
        "startSec": 753.9,
        "endSec": 772.05
      },
      {
        "index": 48,
        "startSec": 772.6,
        "endSec": 800.74
      },
      {
        "index": 49,
        "startSec": 801.29,
        "endSec": 817.06
      },
      {
        "index": 50,
        "startSec": 817.61,
        "endSec": 826.66
      },
      {
        "index": 51,
        "startSec": 827.21,
        "endSec": 834.23
      },
      {
        "index": 52,
        "startSec": 834.78,
        "endSec": 838.38
      },
      {
        "index": 53,
        "startSec": 838.93,
        "endSec": 844.58
      },
      {
        "index": 54,
        "startSec": 845.13,
        "endSec": 872.31
      },
      {
        "index": 55,
        "startSec": 872.86,
        "endSec": 910.61
      },
      {
        "index": 56,
        "startSec": 911.16,
        "endSec": 916.81
      },
      {
        "index": 57,
        "startSec": 917.36,
        "endSec": 921.51
      },
      {
        "index": 58,
        "startSec": 922.06,
        "endSec": 936.06
      },
      {
        "index": 59,
        "startSec": 936.61,
        "endSec": 939.86
      },
      {
        "index": 60,
        "startSec": 940.41,
        "endSec": 954.04
      },
      {
        "index": 61,
        "startSec": 954.59,
        "endSec": 961.42
      },
      {
        "index": 62,
        "startSec": 961.97,
        "endSec": 964.37
      },
      {
        "index": 63,
        "startSec": 964.92,
        "endSec": 972.88
      },
      {
        "index": 64,
        "startSec": 973.43,
        "endSec": 982.28
      },
      {
        "index": 65,
        "startSec": 982.83,
        "endSec": 994.96
      },
      {
        "index": 66,
        "startSec": 995.51,
        "endSec": 998.12
      },
      {
        "index": 67,
        "startSec": 998.67,
        "endSec": 1007.35
      },
      {
        "index": 68,
        "startSec": 1007.9,
        "endSec": 1014.19
      },
      {
        "index": 69,
        "startSec": 1014.74,
        "endSec": 1020.64
      },
      {
        "index": 70,
        "startSec": 1021.19,
        "endSec": 1023.13
      },
      {
        "index": 71,
        "startSec": 1023.68,
        "endSec": 1024.98
      },
      {
        "index": 72,
        "startSec": 1025.53,
        "endSec": 1058.72
      },
      {
        "index": 73,
        "startSec": 1059.27,
        "endSec": 1066.48
      },
      {
        "index": 74,
        "startSec": 1067.03,
        "endSec": 1072.2
      },
      {
        "index": 75,
        "startSec": 1072.75,
        "endSec": 1075.92
      },
      {
        "index": 76,
        "startSec": 1076.47,
        "endSec": 1091.5
      },
      {
        "index": 77,
        "startSec": 1092.05,
        "endSec": 1095.4
      },
      {
        "index": 78,
        "startSec": 1095.95,
        "endSec": 1104.45
      },
      {
        "index": 79,
        "startSec": 1105,
        "endSec": 1110.29
      },
      {
        "index": 80,
        "startSec": 1110.84,
        "endSec": 1114.14
      },
      {
        "index": 81,
        "startSec": 1114.69,
        "endSec": 1118.3
      },
      {
        "index": 82,
        "startSec": 1118.85,
        "endSec": 1122.84
      },
      {
        "index": 83,
        "startSec": 1123.39,
        "endSec": 1127.45
      },
      {
        "index": 84,
        "startSec": 1128,
        "endSec": 1152.69
      },
      {
        "index": 85,
        "startSec": 1153.24,
        "endSec": 1160.2
      },
      {
        "index": 86,
        "startSec": 1160.75,
        "endSec": 1164.31
      },
      {
        "index": 87,
        "startSec": 1164.86,
        "endSec": 1174.38
      },
      {
        "index": 88,
        "startSec": 1174.93,
        "endSec": 1182.78
      },
      {
        "index": 89,
        "startSec": 1183.33,
        "endSec": 1190.47
      },
      {
        "index": 90,
        "startSec": 1191.02,
        "endSec": 1199.62
      },
      {
        "index": 91,
        "startSec": 1200.17,
        "endSec": 1200.85
      },
      {
        "index": 92,
        "startSec": 1201.4,
        "endSec": 1202.9
      },
      {
        "index": 93,
        "startSec": 1203.45,
        "endSec": 1203.94
      },
      {
        "index": 94,
        "startSec": 1204.49,
        "endSec": 1208.98
      },
      {
        "index": 95,
        "startSec": 1209.53,
        "endSec": 1210.58
      },
      {
        "index": 96,
        "startSec": 1211.13,
        "endSec": 1213.91
      },
      {
        "index": 97,
        "startSec": 1214.46,
        "endSec": 1218.14
      },
      {
        "index": 98,
        "startSec": 1218.69,
        "endSec": 1243.3
      },
      {
        "index": 99,
        "startSec": 1243.85,
        "endSec": 1250.74
      },
      {
        "index": 100,
        "startSec": 1251.29,
        "endSec": 1255.15
      },
      {
        "index": 101,
        "startSec": 1255.7,
        "endSec": 1259.76
      },
      {
        "index": 102,
        "startSec": 1260.31,
        "endSec": 1269.29
      },
      {
        "index": 103,
        "startSec": 1269.84,
        "endSec": 1279.42
      },
      {
        "index": 104,
        "startSec": 1279.97,
        "endSec": 1286.72
      },
      {
        "index": 105,
        "startSec": 1287.27,
        "endSec": 1295.05
      },
      {
        "index": 106,
        "startSec": 1295.6,
        "endSec": 1315.55
      },
      {
        "index": 107,
        "startSec": 1316.1,
        "endSec": 1324.09
      },
      {
        "index": 108,
        "startSec": 1324.64,
        "endSec": 1334.65
      },
      {
        "index": 109,
        "startSec": 1335.2,
        "endSec": 1337.29
      },
      {
        "index": 110,
        "startSec": 1337.84,
        "endSec": 1338.45
      },
      {
        "index": 111,
        "startSec": 1339,
        "endSec": 1340.07
      },
      {
        "index": 112,
        "startSec": 1340.62,
        "endSec": 1352.68
      },
      {
        "index": 113,
        "startSec": 1353.23,
        "endSec": 1356.91
      },
      {
        "index": 114,
        "startSec": 1357.46,
        "endSec": 1379.58
      },
      {
        "index": 115,
        "startSec": 1380.13,
        "endSec": 1383.35
      },
      {
        "index": 116,
        "startSec": 1383.9,
        "endSec": 1385.79
      },
      {
        "index": 117,
        "startSec": 1386.34,
        "endSec": 1387.9
      },
      {
        "index": 118,
        "startSec": 1388.45,
        "endSec": 1391.49
      },
      {
        "index": 119,
        "startSec": 1392.04,
        "endSec": 1400.53
      },
      {
        "index": 120,
        "startSec": 1401.08,
        "endSec": 1405.71
      },
      {
        "index": 121,
        "startSec": 1406.26,
        "endSec": 1410.65
      },
      {
        "index": 122,
        "startSec": 1411.2,
        "endSec": 1417.19
      },
      {
        "index": 123,
        "startSec": 1417.74,
        "endSec": 1420.01
      },
      {
        "index": 124,
        "startSec": 1420.56,
        "endSec": 1427.05
      },
      {
        "index": 125,
        "startSec": 1427.6,
        "endSec": 1434.94
      },
      {
        "index": 126,
        "startSec": 1435.49,
        "endSec": 1437.77
      },
      {
        "index": 127,
        "startSec": 1438.32,
        "endSec": 1442.38
      },
      {
        "index": 128,
        "startSec": 1442.93,
        "endSec": 1445.59
      },
      {
        "index": 129,
        "startSec": 1446.14,
        "endSec": 1453.49
      },
      {
        "index": 130,
        "startSec": 1454.04,
        "endSec": 1481.8
      },
      {
        "index": 131,
        "startSec": 1482.35,
        "endSec": 1508.14
      },
      {
        "index": 132,
        "startSec": 1508.69,
        "endSec": 1522.49
      },
      {
        "index": 133,
        "startSec": 1523.04,
        "endSec": 1526.9
      },
      {
        "index": 134,
        "startSec": 1527.45,
        "endSec": 1564.81
      },
      {
        "index": 135,
        "startSec": 1565.36,
        "endSec": 1606.87
      },
      {
        "index": 136,
        "startSec": 1607.42,
        "endSec": 1637.66
      },
      {
        "index": 137,
        "startSec": 1638.21,
        "endSec": 1654.06
      },
      {
        "index": 138,
        "startSec": 1654.61,
        "endSec": 1660.26
      },
      {
        "index": 139,
        "startSec": 1660.81,
        "endSec": 1662.4
      },
      {
        "index": 140,
        "startSec": 1662.95,
        "endSec": 1667.74
      },
      {
        "index": 141,
        "startSec": 1668.29,
        "endSec": 1685.11
      },
      {
        "index": 142,
        "startSec": 1685.66,
        "endSec": 1707.22
      },
      {
        "index": 143,
        "startSec": 1707.77,
        "endSec": 1731.48
      },
      {
        "index": 144,
        "startSec": 1732.03,
        "endSec": 1781.51
      },
      {
        "index": 145,
        "startSec": 1782.06,
        "endSec": 1826.85
      },
      {
        "index": 146,
        "startSec": 1827.4,
        "endSec": 1856.48
      },
      {
        "index": 147,
        "startSec": 1857.03,
        "endSec": 1877.7
      },
      {
        "index": 148,
        "startSec": 1878.25,
        "endSec": 1884.36
      },
      {
        "index": 149,
        "startSec": 1884.91,
        "endSec": 1887.44
      },
      {
        "index": 150,
        "startSec": 1887.99,
        "endSec": 1890.21
      },
      {
        "index": 151,
        "startSec": 1890.76,
        "endSec": 1891.5
      },
      {
        "index": 152,
        "startSec": 1892.05,
        "endSec": 1896.43
      },
      {
        "index": 153,
        "startSec": 1896.98,
        "endSec": 1907.39
      },
      {
        "index": 154,
        "startSec": 1907.94,
        "endSec": 1915.8
      },
      {
        "index": 155,
        "startSec": 1916.35,
        "endSec": 1928.36
      },
      {
        "index": 156,
        "startSec": 1928.91,
        "endSec": 1932.41
      },
      {
        "index": 157,
        "startSec": 1932.96,
        "endSec": 1940.75
      },
      {
        "index": 158,
        "startSec": 1941.3,
        "endSec": 1942.6
      },
      {
        "index": 159,
        "startSec": 1943.15,
        "endSec": 1945.17
      },
      {
        "index": 160,
        "startSec": 1945.72,
        "endSec": 1951.07
      },
      {
        "index": 161,
        "startSec": 1951.62,
        "endSec": 1952.23
      },
      {
        "index": 162,
        "startSec": 1952.78,
        "endSec": 1976.26
      },
      {
        "index": 163,
        "startSec": 1976.81,
        "endSec": 1982.23
      },
      {
        "index": 164,
        "startSec": 1982.78,
        "endSec": 1997.15
      },
      {
        "index": 165,
        "startSec": 1997.7,
        "endSec": 2029.61
      },
      {
        "index": 166,
        "startSec": 2030.16,
        "endSec": 2033.77
      },
      {
        "index": 167,
        "startSec": 2034.32,
        "endSec": 2036.13
      },
      {
        "index": 168,
        "startSec": 2036.68,
        "endSec": 2042.87
      },
      {
        "index": 169,
        "startSec": 2043.42,
        "endSec": 2074.84
      }
    ]
  },
  "great_gatsby:4": {
    "audioUrl": "/reading/great_gatsby/ch-04.m4a",
    "durationSec": 1621,
    "voice": "atlas",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 21.36
      },
      {
        "index": 1,
        "startSec": 21.91,
        "endSec": 46.35
      },
      {
        "index": 2,
        "startSec": 46.9,
        "endSec": 49.68
      },
      {
        "index": 3,
        "startSec": 50.23,
        "endSec": 59.88
      },
      {
        "index": 4,
        "startSec": 60.43,
        "endSec": 61.26
      },
      {
        "index": 5,
        "startSec": 61.81,
        "endSec": 66.72
      },
      {
        "index": 6,
        "startSec": 67.27,
        "endSec": 68.99
      },
      {
        "index": 7,
        "startSec": 69.54,
        "endSec": 70.54
      },
      {
        "index": 8,
        "startSec": 71.09,
        "endSec": 74.64
      },
      {
        "index": 9,
        "startSec": 75.19,
        "endSec": 83.54
      },
      {
        "index": 10,
        "startSec": 84.09,
        "endSec": 89.86
      },
      {
        "index": 11,
        "startSec": 90.41,
        "endSec": 91.81
      },
      {
        "index": 12,
        "startSec": 92.36,
        "endSec": 99.53
      },
      {
        "index": 13,
        "startSec": 100.08,
        "endSec": 102.39
      },
      {
        "index": 14,
        "startSec": 102.94,
        "endSec": 109.1
      },
      {
        "index": 15,
        "startSec": 109.65,
        "endSec": 121.85
      },
      {
        "index": 16,
        "startSec": 122.4,
        "endSec": 126.48
      },
      {
        "index": 17,
        "startSec": 127.03,
        "endSec": 130.38
      },
      {
        "index": 18,
        "startSec": 130.93,
        "endSec": 134.33
      },
      {
        "index": 19,
        "startSec": 134.88,
        "endSec": 136.07
      },
      {
        "index": 20,
        "startSec": 136.62,
        "endSec": 140.69
      },
      {
        "index": 21,
        "startSec": 141.24,
        "endSec": 155.97
      },
      {
        "index": 22,
        "startSec": 156.52,
        "endSec": 157.35
      },
      {
        "index": 23,
        "startSec": 157.9,
        "endSec": 167.29
      },
      {
        "index": 24,
        "startSec": 167.84,
        "endSec": 182.43
      },
      {
        "index": 25,
        "startSec": 182.98,
        "endSec": 188.59
      },
      {
        "index": 26,
        "startSec": 189.14,
        "endSec": 207.93
      },
      {
        "index": 27,
        "startSec": 208.48,
        "endSec": 230.1
      },
      {
        "index": 28,
        "startSec": 230.65,
        "endSec": 233.04
      },
      {
        "index": 29,
        "startSec": 233.59,
        "endSec": 234.15
      },
      {
        "index": 30,
        "startSec": 234.7,
        "endSec": 235.97
      },
      {
        "index": 31,
        "startSec": 236.52,
        "endSec": 238.75
      },
      {
        "index": 32,
        "startSec": 239.3,
        "endSec": 266.28
      },
      {
        "index": 33,
        "startSec": 266.83,
        "endSec": 289.91
      },
      {
        "index": 34,
        "startSec": 290.46,
        "endSec": 293.17
      },
      {
        "index": 35,
        "startSec": 293.72,
        "endSec": 296.11
      },
      {
        "index": 36,
        "startSec": 296.66,
        "endSec": 306.65
      },
      {
        "index": 37,
        "startSec": 307.2,
        "endSec": 319.66
      },
      {
        "index": 38,
        "startSec": 320.21,
        "endSec": 329.73
      },
      {
        "index": 39,
        "startSec": 330.28,
        "endSec": 332.2
      },
      {
        "index": 40,
        "startSec": 332.75,
        "endSec": 337.87
      },
      {
        "index": 41,
        "startSec": 338.42,
        "endSec": 367.93
      },
      {
        "index": 42,
        "startSec": 368.48,
        "endSec": 369.49
      },
      {
        "index": 43,
        "startSec": 370.04,
        "endSec": 379.33
      },
      {
        "index": 44,
        "startSec": 379.88,
        "endSec": 383.04
      },
      {
        "index": 45,
        "startSec": 383.59,
        "endSec": 397.44
      },
      {
        "index": 46,
        "startSec": 397.99,
        "endSec": 412.87
      },
      {
        "index": 47,
        "startSec": 413.42,
        "endSec": 416.3
      },
      {
        "index": 48,
        "startSec": 416.85,
        "endSec": 437.05
      },
      {
        "index": 49,
        "startSec": 437.6,
        "endSec": 442.38
      },
      {
        "index": 50,
        "startSec": 442.93,
        "endSec": 448.97
      },
      {
        "index": 51,
        "startSec": 449.52,
        "endSec": 454.43
      },
      {
        "index": 52,
        "startSec": 454.98,
        "endSec": 457.1
      },
      {
        "index": 53,
        "startSec": 457.65,
        "endSec": 460.95
      },
      {
        "index": 54,
        "startSec": 461.5,
        "endSec": 465.95
      },
      {
        "index": 55,
        "startSec": 466.5,
        "endSec": 468.76
      },
      {
        "index": 56,
        "startSec": 469.31,
        "endSec": 470.13
      },
      {
        "index": 57,
        "startSec": 470.69,
        "endSec": 488
      },
      {
        "index": 58,
        "startSec": 488.55,
        "endSec": 505.9
      },
      {
        "index": 59,
        "startSec": 506.45,
        "endSec": 516.96
      },
      {
        "index": 60,
        "startSec": 517.51,
        "endSec": 520.08
      },
      {
        "index": 61,
        "startSec": 520.63,
        "endSec": 527.42
      },
      {
        "index": 62,
        "startSec": 527.97,
        "endSec": 555.66
      },
      {
        "index": 63,
        "startSec": 556.21,
        "endSec": 583.43
      },
      {
        "index": 64,
        "startSec": 583.98,
        "endSec": 586.37
      },
      {
        "index": 65,
        "startSec": 586.92,
        "endSec": 594.82
      },
      {
        "index": 66,
        "startSec": 595.37,
        "endSec": 597.89
      },
      {
        "index": 67,
        "startSec": 598.44,
        "endSec": 603.17
      },
      {
        "index": 68,
        "startSec": 603.72,
        "endSec": 609.94
      },
      {
        "index": 69,
        "startSec": 610.49,
        "endSec": 612.15
      },
      {
        "index": 70,
        "startSec": 612.7,
        "endSec": 627.24
      },
      {
        "index": 71,
        "startSec": 627.79,
        "endSec": 654
      },
      {
        "index": 72,
        "startSec": 654.55,
        "endSec": 658.1
      },
      {
        "index": 73,
        "startSec": 658.65,
        "endSec": 659.66
      },
      {
        "index": 74,
        "startSec": 660.21,
        "endSec": 663.48
      },
      {
        "index": 75,
        "startSec": 664.03,
        "endSec": 671.08
      },
      {
        "index": 76,
        "startSec": 671.63,
        "endSec": 672.77
      },
      {
        "index": 77,
        "startSec": 673.32,
        "endSec": 679.58
      },
      {
        "index": 78,
        "startSec": 680.13,
        "endSec": 685.38
      },
      {
        "index": 79,
        "startSec": 685.93,
        "endSec": 689.23
      },
      {
        "index": 80,
        "startSec": 689.78,
        "endSec": 691.26
      },
      {
        "index": 81,
        "startSec": 691.81,
        "endSec": 693.52
      },
      {
        "index": 82,
        "startSec": 694.07,
        "endSec": 701.93
      },
      {
        "index": 83,
        "startSec": 702.48,
        "endSec": 712.02
      },
      {
        "index": 84,
        "startSec": 712.57,
        "endSec": 779.96
      },
      {
        "index": 85,
        "startSec": 780.51,
        "endSec": 819.21
      },
      {
        "index": 86,
        "startSec": 819.76,
        "endSec": 858.44
      },
      {
        "index": 87,
        "startSec": 858.99,
        "endSec": 868.01
      },
      {
        "index": 88,
        "startSec": 868.56,
        "endSec": 870.01
      },
      {
        "index": 89,
        "startSec": 870.56,
        "endSec": 889.14
      },
      {
        "index": 90,
        "startSec": 889.69,
        "endSec": 896.63
      },
      {
        "index": 91,
        "startSec": 897.18,
        "endSec": 902.27
      },
      {
        "index": 92,
        "startSec": 902.82,
        "endSec": 904.35
      },
      {
        "index": 93,
        "startSec": 904.9,
        "endSec": 906.48
      },
      {
        "index": 94,
        "startSec": 907.03,
        "endSec": 914.99
      },
      {
        "index": 95,
        "startSec": 915.54,
        "endSec": 921.44
      },
      {
        "index": 96,
        "startSec": 921.99,
        "endSec": 923.86
      },
      {
        "index": 97,
        "startSec": 924.41,
        "endSec": 932.91
      },
      {
        "index": 98,
        "startSec": 933.46,
        "endSec": 935.38
      },
      {
        "index": 99,
        "startSec": 935.93,
        "endSec": 943.97
      },
      {
        "index": 100,
        "startSec": 944.52,
        "endSec": 954.43
      },
      {
        "index": 101,
        "startSec": 954.98,
        "endSec": 969.31
      },
      {
        "index": 102,
        "startSec": 969.86,
        "endSec": 977.59
      },
      {
        "index": 103,
        "startSec": 978.14,
        "endSec": 980.84
      },
      {
        "index": 104,
        "startSec": 981.39,
        "endSec": 982.35
      },
      {
        "index": 105,
        "startSec": 982.9,
        "endSec": 986.38
      },
      {
        "index": 106,
        "startSec": 986.93,
        "endSec": 995.02
      },
      {
        "index": 107,
        "startSec": 995.57,
        "endSec": 1029.95
      },
      {
        "index": 108,
        "startSec": 1030.5,
        "endSec": 1052.25
      },
      {
        "index": 109,
        "startSec": 1052.8,
        "endSec": 1090.69
      },
      {
        "index": 110,
        "startSec": 1091.24,
        "endSec": 1116.01
      },
      {
        "index": 111,
        "startSec": 1116.56,
        "endSec": 1132.53
      },
      {
        "index": 112,
        "startSec": 1133.08,
        "endSec": 1138.85
      },
      {
        "index": 113,
        "startSec": 1139.4,
        "endSec": 1165.21
      },
      {
        "index": 114,
        "startSec": 1165.76,
        "endSec": 1177.96
      },
      {
        "index": 115,
        "startSec": 1178.51,
        "endSec": 1186.54
      },
      {
        "index": 116,
        "startSec": 1187.09,
        "endSec": 1224.23
      },
      {
        "index": 117,
        "startSec": 1224.78,
        "endSec": 1234.12
      },
      {
        "index": 118,
        "startSec": 1234.67,
        "endSec": 1251.03
      },
      {
        "index": 119,
        "startSec": 1251.58,
        "endSec": 1260.21
      },
      {
        "index": 120,
        "startSec": 1260.76,
        "endSec": 1291.57
      },
      {
        "index": 121,
        "startSec": 1292.12,
        "endSec": 1305.43
      },
      {
        "index": 122,
        "startSec": 1305.98,
        "endSec": 1306.93
      },
      {
        "index": 123,
        "startSec": 1307.48,
        "endSec": 1311.14
      },
      {
        "index": 124,
        "startSec": 1311.69,
        "endSec": 1313.95
      },
      {
        "index": 125,
        "startSec": 1314.5,
        "endSec": 1317.9
      },
      {
        "index": 126,
        "startSec": 1318.45,
        "endSec": 1329.74
      },
      {
        "index": 127,
        "startSec": 1330.29,
        "endSec": 1338.02
      },
      {
        "index": 128,
        "startSec": 1338.57,
        "endSec": 1342.65
      },
      {
        "index": 129,
        "startSec": 1343.2,
        "endSec": 1351.23
      },
      {
        "index": 130,
        "startSec": 1351.78,
        "endSec": 1370.41
      },
      {
        "index": 131,
        "startSec": 1370.96,
        "endSec": 1371.92
      },
      {
        "index": 132,
        "startSec": 1372.47,
        "endSec": 1375.56
      },
      {
        "index": 133,
        "startSec": 1376.11,
        "endSec": 1384.28
      },
      {
        "index": 134,
        "startSec": 1384.83,
        "endSec": 1393.57
      },
      {
        "index": 135,
        "startSec": 1394.12,
        "endSec": 1401.12
      },
      {
        "index": 136,
        "startSec": 1401.67,
        "endSec": 1406.84
      },
      {
        "index": 137,
        "startSec": 1407.39,
        "endSec": 1427.59
      },
      {
        "index": 138,
        "startSec": 1428.14,
        "endSec": 1432.59
      },
      {
        "index": 139,
        "startSec": 1433.14,
        "endSec": 1441.43
      },
      {
        "index": 140,
        "startSec": 1441.98,
        "endSec": 1447.8
      },
      {
        "index": 141,
        "startSec": 1448.35,
        "endSec": 1453.6
      },
      {
        "index": 142,
        "startSec": 1454.15,
        "endSec": 1462.7
      },
      {
        "index": 143,
        "startSec": 1463.25,
        "endSec": 1478.65
      },
      {
        "index": 144,
        "startSec": 1479.2,
        "endSec": 1487.18
      },
      {
        "index": 145,
        "startSec": 1487.73,
        "endSec": 1493.82
      },
      {
        "index": 146,
        "startSec": 1494.37,
        "endSec": 1498.76
      },
      {
        "index": 147,
        "startSec": 1499.31,
        "endSec": 1502.61
      },
      {
        "index": 148,
        "startSec": 1503.16,
        "endSec": 1524
      },
      {
        "index": 149,
        "startSec": 1524.55,
        "endSec": 1533.58
      },
      {
        "index": 150,
        "startSec": 1534.13,
        "endSec": 1579.83
      },
      {
        "index": 151,
        "startSec": 1580.38,
        "endSec": 1601.43
      },
      {
        "index": 152,
        "startSec": 1601.98,
        "endSec": 1620.64
      }
    ]
  },
  "great_gatsby:5": {
    "audioUrl": "/reading/great_gatsby/ch-05.m4a",
    "durationSec": 1540,
    "voice": "atlas",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 8.43
      },
      {
        "index": 1,
        "startSec": 8.98,
        "endSec": 13.14
      },
      {
        "index": 2,
        "startSec": 13.69,
        "endSec": 16.3
      },
      {
        "index": 3,
        "startSec": 16.85,
        "endSec": 32.69
      },
      {
        "index": 4,
        "startSec": 33.24,
        "endSec": 74.55
      },
      {
        "index": 5,
        "startSec": 75.1,
        "endSec": 112.92
      },
      {
        "index": 6,
        "startSec": 113.47,
        "endSec": 155.85
      },
      {
        "index": 7,
        "startSec": 156.4,
        "endSec": 192.3
      },
      {
        "index": 8,
        "startSec": 192.85,
        "endSec": 236.96
      },
      {
        "index": 9,
        "startSec": 237.51,
        "endSec": 272.17
      },
      {
        "index": 10,
        "startSec": 272.72,
        "endSec": 319.5
      },
      {
        "index": 11,
        "startSec": 320.05,
        "endSec": 355.67
      },
      {
        "index": 12,
        "startSec": 356.22,
        "endSec": 394.12
      },
      {
        "index": 13,
        "startSec": 394.67,
        "endSec": 424.41
      },
      {
        "index": 14,
        "startSec": 424.96,
        "endSec": 449.47
      },
      {
        "index": 15,
        "startSec": 450.02,
        "endSec": 476.26
      },
      {
        "index": 16,
        "startSec": 476.81,
        "endSec": 505.9
      },
      {
        "index": 17,
        "startSec": 506.45,
        "endSec": 515.47
      },
      {
        "index": 18,
        "startSec": 516.02,
        "endSec": 521.68
      },
      {
        "index": 19,
        "startSec": 522.23,
        "endSec": 523.81
      },
      {
        "index": 20,
        "startSec": 524.36,
        "endSec": 534.21
      },
      {
        "index": 21,
        "startSec": 534.76,
        "endSec": 552.54
      },
      {
        "index": 22,
        "startSec": 553.09,
        "endSec": 554.87
      },
      {
        "index": 23,
        "startSec": 555.42,
        "endSec": 557.07
      },
      {
        "index": 24,
        "startSec": 557.62,
        "endSec": 560
      },
      {
        "index": 25,
        "startSec": 560.55,
        "endSec": 561.16
      },
      {
        "index": 26,
        "startSec": 561.71,
        "endSec": 568.79
      },
      {
        "index": 27,
        "startSec": 569.34,
        "endSec": 572.23
      },
      {
        "index": 28,
        "startSec": 572.78,
        "endSec": 579.81
      },
      {
        "index": 29,
        "startSec": 580.36,
        "endSec": 581.75
      },
      {
        "index": 30,
        "startSec": 582.3,
        "endSec": 584.78
      },
      {
        "index": 31,
        "startSec": 585.33,
        "endSec": 589.23
      },
      {
        "index": 32,
        "startSec": 589.78,
        "endSec": 590.61
      },
      {
        "index": 33,
        "startSec": 591.16,
        "endSec": 592.55
      },
      {
        "index": 34,
        "startSec": 593.1,
        "endSec": 594.28
      },
      {
        "index": 35,
        "startSec": 594.83,
        "endSec": 595.7
      },
      {
        "index": 36,
        "startSec": 596.25,
        "endSec": 597
      },
      {
        "index": 37,
        "startSec": 597.55,
        "endSec": 609.74
      },
      {
        "index": 38,
        "startSec": 610.29,
        "endSec": 615.9
      },
      {
        "index": 39,
        "startSec": 616.45,
        "endSec": 619.45
      },
      {
        "index": 40,
        "startSec": 620,
        "endSec": 626.96
      },
      {
        "index": 41,
        "startSec": 627.51,
        "endSec": 641.33
      },
      {
        "index": 42,
        "startSec": 641.88,
        "endSec": 647.61
      },
      {
        "index": 43,
        "startSec": 648.16,
        "endSec": 651.55
      },
      {
        "index": 44,
        "startSec": 652.1,
        "endSec": 655.38
      },
      {
        "index": 45,
        "startSec": 655.93,
        "endSec": 659.65
      },
      {
        "index": 46,
        "startSec": 660.2,
        "endSec": 667.72
      },
      {
        "index": 47,
        "startSec": 668.27,
        "endSec": 670.75
      },
      {
        "index": 48,
        "startSec": 671.3,
        "endSec": 676.45
      },
      {
        "index": 49,
        "startSec": 677,
        "endSec": 679.99
      },
      {
        "index": 50,
        "startSec": 680.54,
        "endSec": 684.2
      },
      {
        "index": 51,
        "startSec": 684.75,
        "endSec": 695.34
      },
      {
        "index": 52,
        "startSec": 695.89,
        "endSec": 702.15
      },
      {
        "index": 53,
        "startSec": 702.7,
        "endSec": 708.88
      },
      {
        "index": 54,
        "startSec": 709.43,
        "endSec": 711.01
      },
      {
        "index": 55,
        "startSec": 711.56,
        "endSec": 729.21
      },
      {
        "index": 56,
        "startSec": 729.76,
        "endSec": 734.98
      },
      {
        "index": 57,
        "startSec": 735.53,
        "endSec": 743.57
      },
      {
        "index": 58,
        "startSec": 744.12,
        "endSec": 759.63
      },
      {
        "index": 59,
        "startSec": 760.18,
        "endSec": 794.53
      },
      {
        "index": 60,
        "startSec": 795.08,
        "endSec": 803.92
      },
      {
        "index": 61,
        "startSec": 804.47,
        "endSec": 818.21
      },
      {
        "index": 62,
        "startSec": 818.76,
        "endSec": 820.98
      },
      {
        "index": 63,
        "startSec": 821.53,
        "endSec": 824.9
      },
      {
        "index": 64,
        "startSec": 825.45,
        "endSec": 828.58
      },
      {
        "index": 65,
        "startSec": 829.13,
        "endSec": 832.33
      },
      {
        "index": 66,
        "startSec": 832.88,
        "endSec": 839.11
      },
      {
        "index": 67,
        "startSec": 839.66,
        "endSec": 858.39
      },
      {
        "index": 68,
        "startSec": 858.94,
        "endSec": 861.03
      },
      {
        "index": 69,
        "startSec": 861.58,
        "endSec": 864.27
      },
      {
        "index": 70,
        "startSec": 864.82,
        "endSec": 867.89
      },
      {
        "index": 71,
        "startSec": 868.44,
        "endSec": 875.99
      },
      {
        "index": 72,
        "startSec": 876.54,
        "endSec": 879.66
      },
      {
        "index": 73,
        "startSec": 880.21,
        "endSec": 886.05
      },
      {
        "index": 74,
        "startSec": 886.6,
        "endSec": 894.15
      },
      {
        "index": 75,
        "startSec": 894.7,
        "endSec": 898.87
      },
      {
        "index": 76,
        "startSec": 899.42,
        "endSec": 901.2
      },
      {
        "index": 77,
        "startSec": 901.75,
        "endSec": 909.54
      },
      {
        "index": 78,
        "startSec": 910.09,
        "endSec": 933.1
      },
      {
        "index": 79,
        "startSec": 933.65,
        "endSec": 943.66
      },
      {
        "index": 80,
        "startSec": 944.21,
        "endSec": 962.87
      },
      {
        "index": 81,
        "startSec": 963.42,
        "endSec": 976.98
      },
      {
        "index": 82,
        "startSec": 977.53,
        "endSec": 979.44
      },
      {
        "index": 83,
        "startSec": 979.99,
        "endSec": 987.9
      },
      {
        "index": 84,
        "startSec": 988.45,
        "endSec": 989.12
      },
      {
        "index": 85,
        "startSec": 989.67,
        "endSec": 998.36
      },
      {
        "index": 86,
        "startSec": 998.91,
        "endSec": 1007.81
      },
      {
        "index": 87,
        "startSec": 1008.36,
        "endSec": 1012
      },
      {
        "index": 88,
        "startSec": 1012.55,
        "endSec": 1018.22
      },
      {
        "index": 89,
        "startSec": 1018.77,
        "endSec": 1025.72
      },
      {
        "index": 90,
        "startSec": 1026.27,
        "endSec": 1033.83
      },
      {
        "index": 91,
        "startSec": 1034.38,
        "endSec": 1037.53
      },
      {
        "index": 92,
        "startSec": 1038.08,
        "endSec": 1045.22
      },
      {
        "index": 93,
        "startSec": 1045.77,
        "endSec": 1073.57
      },
      {
        "index": 94,
        "startSec": 1074.12,
        "endSec": 1078.54
      },
      {
        "index": 95,
        "startSec": 1079.09,
        "endSec": 1109.66
      },
      {
        "index": 96,
        "startSec": 1110.21,
        "endSec": 1134.17
      },
      {
        "index": 97,
        "startSec": 1134.72,
        "endSec": 1140
      },
      {
        "index": 98,
        "startSec": 1140.55,
        "endSec": 1143.11
      },
      {
        "index": 99,
        "startSec": 1143.66,
        "endSec": 1150.18
      },
      {
        "index": 100,
        "startSec": 1150.73,
        "endSec": 1153.49
      },
      {
        "index": 101,
        "startSec": 1154.04,
        "endSec": 1158.61
      },
      {
        "index": 102,
        "startSec": 1159.16,
        "endSec": 1163.74
      },
      {
        "index": 103,
        "startSec": 1164.29,
        "endSec": 1168.06
      },
      {
        "index": 104,
        "startSec": 1168.61,
        "endSec": 1173.57
      },
      {
        "index": 105,
        "startSec": 1174.12,
        "endSec": 1175.85
      },
      {
        "index": 106,
        "startSec": 1176.4,
        "endSec": 1177.97
      },
      {
        "index": 107,
        "startSec": 1178.52,
        "endSec": 1180.37
      },
      {
        "index": 108,
        "startSec": 1180.92,
        "endSec": 1185.55
      },
      {
        "index": 109,
        "startSec": 1186.1,
        "endSec": 1208.77
      },
      {
        "index": 110,
        "startSec": 1209.32,
        "endSec": 1219.43
      },
      {
        "index": 111,
        "startSec": 1219.98,
        "endSec": 1226.99
      },
      {
        "index": 112,
        "startSec": 1227.54,
        "endSec": 1235.86
      },
      {
        "index": 113,
        "startSec": 1236.41,
        "endSec": 1239.66
      },
      {
        "index": 114,
        "startSec": 1240.21,
        "endSec": 1242.46
      },
      {
        "index": 115,
        "startSec": 1243.01,
        "endSec": 1287.2
      },
      {
        "index": 116,
        "startSec": 1287.75,
        "endSec": 1311.09
      },
      {
        "index": 117,
        "startSec": 1311.64,
        "endSec": 1314.67
      },
      {
        "index": 118,
        "startSec": 1315.22,
        "endSec": 1316.54
      },
      {
        "index": 119,
        "startSec": 1317.09,
        "endSec": 1321.07
      },
      {
        "index": 120,
        "startSec": 1321.62,
        "endSec": 1326.12
      },
      {
        "index": 121,
        "startSec": 1326.67,
        "endSec": 1331.68
      },
      {
        "index": 122,
        "startSec": 1332.23,
        "endSec": 1334.34
      },
      {
        "index": 123,
        "startSec": 1334.89,
        "endSec": 1342.8
      },
      {
        "index": 124,
        "startSec": 1343.35,
        "endSec": 1366.88
      },
      {
        "index": 125,
        "startSec": 1367.43,
        "endSec": 1373.48
      },
      {
        "index": 126,
        "startSec": 1374.03,
        "endSec": 1381.94
      },
      {
        "index": 127,
        "startSec": 1382.49,
        "endSec": 1387.55
      },
      {
        "index": 128,
        "startSec": 1388.1,
        "endSec": 1393.5
      },
      {
        "index": 129,
        "startSec": 1394.05,
        "endSec": 1401.35
      },
      {
        "index": 130,
        "startSec": 1401.9,
        "endSec": 1408.34
      },
      {
        "index": 131,
        "startSec": 1408.89,
        "endSec": 1429.7
      },
      {
        "index": 132,
        "startSec": 1430.25,
        "endSec": 1479.1
      },
      {
        "index": 133,
        "startSec": 1479.65,
        "endSec": 1508.95
      },
      {
        "index": 134,
        "startSec": 1509.5,
        "endSec": 1539.5
      }
    ]
  },
  "great_gatsby:6": {
    "audioUrl": "/reading/great_gatsby/ch-06.m4a",
    "durationSec": 3410,
    "voice": "atlas",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 31.78
      },
      {
        "index": 1,
        "startSec": 32.33,
        "endSec": 33.97
      },
      {
        "index": 2,
        "startSec": 34.52,
        "endSec": 40.5
      },
      {
        "index": 3,
        "startSec": 41.05,
        "endSec": 46.23
      },
      {
        "index": 4,
        "startSec": 46.78,
        "endSec": 48.76
      },
      {
        "index": 5,
        "startSec": 49.31,
        "endSec": 50.25
      },
      {
        "index": 6,
        "startSec": 50.8,
        "endSec": 53.95
      },
      {
        "index": 7,
        "startSec": 54.5,
        "endSec": 56.58
      },
      {
        "index": 8,
        "startSec": 57.13,
        "endSec": 80.71
      },
      {
        "index": 9,
        "startSec": 81.26,
        "endSec": 83.89
      },
      {
        "index": 10,
        "startSec": 84.44,
        "endSec": 86.99
      },
      {
        "index": 11,
        "startSec": 87.54,
        "endSec": 89.62
      },
      {
        "index": 12,
        "startSec": 90.17,
        "endSec": 92.84
      },
      {
        "index": 13,
        "startSec": 93.39,
        "endSec": 99.62
      },
      {
        "index": 14,
        "startSec": 100.17,
        "endSec": 105.5
      },
      {
        "index": 15,
        "startSec": 106.05,
        "endSec": 113.17
      },
      {
        "index": 16,
        "startSec": 113.72,
        "endSec": 114.59
      },
      {
        "index": 17,
        "startSec": 115.14,
        "endSec": 137.87
      },
      {
        "index": 18,
        "startSec": 138.42,
        "endSec": 172.71
      },
      {
        "index": 19,
        "startSec": 173.26,
        "endSec": 175.03
      },
      {
        "index": 20,
        "startSec": 175.58,
        "endSec": 192.14
      },
      {
        "index": 21,
        "startSec": 192.69,
        "endSec": 204.53
      },
      {
        "index": 22,
        "startSec": 205.08,
        "endSec": 217.49
      },
      {
        "index": 23,
        "startSec": 218.04,
        "endSec": 227.63
      },
      {
        "index": 24,
        "startSec": 228.18,
        "endSec": 237.25
      },
      {
        "index": 25,
        "startSec": 237.8,
        "endSec": 241.46
      },
      {
        "index": 26,
        "startSec": 242.01,
        "endSec": 248.11
      },
      {
        "index": 27,
        "startSec": 248.66,
        "endSec": 259.51
      },
      {
        "index": 28,
        "startSec": 260.06,
        "endSec": 273.13
      },
      {
        "index": 29,
        "startSec": 273.68,
        "endSec": 275.71
      },
      {
        "index": 30,
        "startSec": 276.26,
        "endSec": 281.26
      },
      {
        "index": 31,
        "startSec": 281.81,
        "endSec": 285.44
      },
      {
        "index": 32,
        "startSec": 285.99,
        "endSec": 290.99
      },
      {
        "index": 33,
        "startSec": 291.54,
        "endSec": 306.94
      },
      {
        "index": 34,
        "startSec": 307.49,
        "endSec": 312.8
      },
      {
        "index": 35,
        "startSec": 313.35,
        "endSec": 329.89
      },
      {
        "index": 36,
        "startSec": 330.44,
        "endSec": 333.43
      },
      {
        "index": 37,
        "startSec": 333.98,
        "endSec": 340.84
      },
      {
        "index": 38,
        "startSec": 341.39,
        "endSec": 348.27
      },
      {
        "index": 39,
        "startSec": 348.82,
        "endSec": 357.38
      },
      {
        "index": 40,
        "startSec": 357.93,
        "endSec": 360.82
      },
      {
        "index": 41,
        "startSec": 361.37,
        "endSec": 367.48
      },
      {
        "index": 42,
        "startSec": 368.03,
        "endSec": 369.75
      },
      {
        "index": 43,
        "startSec": 370.3,
        "endSec": 372.98
      },
      {
        "index": 44,
        "startSec": 373.53,
        "endSec": 375.35
      },
      {
        "index": 45,
        "startSec": 375.9,
        "endSec": 377.41
      },
      {
        "index": 46,
        "startSec": 377.96,
        "endSec": 379.82
      },
      {
        "index": 47,
        "startSec": 380.37,
        "endSec": 395.57
      },
      {
        "index": 48,
        "startSec": 396.12,
        "endSec": 402.54
      },
      {
        "index": 49,
        "startSec": 403.09,
        "endSec": 410.41
      },
      {
        "index": 50,
        "startSec": 410.96,
        "endSec": 419.62
      },
      {
        "index": 51,
        "startSec": 420.17,
        "endSec": 432.08
      },
      {
        "index": 52,
        "startSec": 432.63,
        "endSec": 437.25
      },
      {
        "index": 53,
        "startSec": 437.8,
        "endSec": 447.83
      },
      {
        "index": 54,
        "startSec": 448.38,
        "endSec": 453.38
      },
      {
        "index": 55,
        "startSec": 453.93,
        "endSec": 460.48
      },
      {
        "index": 56,
        "startSec": 461.03,
        "endSec": 462.24
      },
      {
        "index": 57,
        "startSec": 462.79,
        "endSec": 469.92
      },
      {
        "index": 58,
        "startSec": 470.47,
        "endSec": 475.73
      },
      {
        "index": 59,
        "startSec": 476.28,
        "endSec": 477.36
      },
      {
        "index": 60,
        "startSec": 477.91,
        "endSec": 479.21
      },
      {
        "index": 61,
        "startSec": 479.76,
        "endSec": 492.24
      },
      {
        "index": 62,
        "startSec": 492.79,
        "endSec": 494.89
      },
      {
        "index": 63,
        "startSec": 495.44,
        "endSec": 499.41
      },
      {
        "index": 64,
        "startSec": 499.96,
        "endSec": 502.5
      },
      {
        "index": 65,
        "startSec": 503.05,
        "endSec": 517.98
      },
      {
        "index": 66,
        "startSec": 518.53,
        "endSec": 523.58
      },
      {
        "index": 67,
        "startSec": 524.13,
        "endSec": 540.22
      },
      {
        "index": 68,
        "startSec": 540.77,
        "endSec": 542.47
      },
      {
        "index": 69,
        "startSec": 543.02,
        "endSec": 544.15
      },
      {
        "index": 70,
        "startSec": 544.7,
        "endSec": 561.1
      },
      {
        "index": 71,
        "startSec": 561.65,
        "endSec": 567.5
      },
      {
        "index": 72,
        "startSec": 568.05,
        "endSec": 574.99
      },
      {
        "index": 73,
        "startSec": 575.54,
        "endSec": 582.21
      },
      {
        "index": 74,
        "startSec": 582.76,
        "endSec": 588.22
      },
      {
        "index": 75,
        "startSec": 588.77,
        "endSec": 596.56
      },
      {
        "index": 76,
        "startSec": 597.11,
        "endSec": 603.09
      },
      {
        "index": 77,
        "startSec": 603.64,
        "endSec": 611.67
      },
      {
        "index": 78,
        "startSec": 612.22,
        "endSec": 620.71
      },
      {
        "index": 79,
        "startSec": 621.26,
        "endSec": 629.41
      },
      {
        "index": 80,
        "startSec": 629.96,
        "endSec": 632.33
      },
      {
        "index": 81,
        "startSec": 632.88,
        "endSec": 647.89
      },
      {
        "index": 82,
        "startSec": 648.44,
        "endSec": 656.67
      },
      {
        "index": 83,
        "startSec": 657.22,
        "endSec": 664.46
      },
      {
        "index": 84,
        "startSec": 665.01,
        "endSec": 670.78
      },
      {
        "index": 85,
        "startSec": 671.33,
        "endSec": 678.09
      },
      {
        "index": 86,
        "startSec": 678.64,
        "endSec": 690.14
      },
      {
        "index": 87,
        "startSec": 690.69,
        "endSec": 697.8
      },
      {
        "index": 88,
        "startSec": 698.35,
        "endSec": 700.68
      },
      {
        "index": 89,
        "startSec": 701.23,
        "endSec": 705.53
      },
      {
        "index": 90,
        "startSec": 706.08,
        "endSec": 707.52
      },
      {
        "index": 91,
        "startSec": 708.07,
        "endSec": 711.34
      },
      {
        "index": 92,
        "startSec": 711.89,
        "endSec": 729.97
      },
      {
        "index": 93,
        "startSec": 730.52,
        "endSec": 734.44
      },
      {
        "index": 94,
        "startSec": 734.99,
        "endSec": 737.72
      },
      {
        "index": 95,
        "startSec": 738.27,
        "endSec": 738.83
      },
      {
        "index": 96,
        "startSec": 739.38,
        "endSec": 740.25
      },
      {
        "index": 97,
        "startSec": 740.8,
        "endSec": 747.78
      },
      {
        "index": 98,
        "startSec": 748.33,
        "endSec": 752.81
      },
      {
        "index": 99,
        "startSec": 753.36,
        "endSec": 756.95
      },
      {
        "index": 100,
        "startSec": 757.5,
        "endSec": 760.05
      },
      {
        "index": 101,
        "startSec": 760.6,
        "endSec": 763.46
      },
      {
        "index": 102,
        "startSec": 764.01,
        "endSec": 769.52
      },
      {
        "index": 103,
        "startSec": 770.07,
        "endSec": 772.67
      },
      {
        "index": 104,
        "startSec": 773.22,
        "endSec": 787.64
      },
      {
        "index": 105,
        "startSec": 788.19,
        "endSec": 799.37
      },
      {
        "index": 106,
        "startSec": 799.92,
        "endSec": 808.71
      },
      {
        "index": 107,
        "startSec": 809.26,
        "endSec": 812.12
      },
      {
        "index": 108,
        "startSec": 812.67,
        "endSec": 813.15
      },
      {
        "index": 109,
        "startSec": 813.7,
        "endSec": 817.88
      },
      {
        "index": 110,
        "startSec": 818.43,
        "endSec": 821.18
      },
      {
        "index": 111,
        "startSec": 821.73,
        "endSec": 824.41
      },
      {
        "index": 112,
        "startSec": 824.96,
        "endSec": 834.94
      },
      {
        "index": 113,
        "startSec": 835.49,
        "endSec": 852.23
      },
      {
        "index": 114,
        "startSec": 852.78,
        "endSec": 859.64
      },
      {
        "index": 115,
        "startSec": 860.19,
        "endSec": 863.95
      },
      {
        "index": 116,
        "startSec": 864.5,
        "endSec": 868.34
      },
      {
        "index": 117,
        "startSec": 868.89,
        "endSec": 884.59
      },
      {
        "index": 118,
        "startSec": 885.14,
        "endSec": 887.1
      },
      {
        "index": 119,
        "startSec": 887.65,
        "endSec": 888.21
      },
      {
        "index": 120,
        "startSec": 888.76,
        "endSec": 893.96
      },
      {
        "index": 121,
        "startSec": 894.51,
        "endSec": 906.35
      },
      {
        "index": 122,
        "startSec": 906.9,
        "endSec": 914.09
      },
      {
        "index": 123,
        "startSec": 914.64,
        "endSec": 921.11
      },
      {
        "index": 124,
        "startSec": 921.66,
        "endSec": 925.88
      },
      {
        "index": 125,
        "startSec": 926.43,
        "endSec": 931.23
      },
      {
        "index": 126,
        "startSec": 931.78,
        "endSec": 933.03
      },
      {
        "index": 127,
        "startSec": 933.58,
        "endSec": 940.91
      },
      {
        "index": 128,
        "startSec": 941.46,
        "endSec": 945.17
      },
      {
        "index": 129,
        "startSec": 945.72,
        "endSec": 951.7
      },
      {
        "index": 130,
        "startSec": 952.25,
        "endSec": 954.2
      },
      {
        "index": 131,
        "startSec": 954.75,
        "endSec": 960.22
      },
      {
        "index": 132,
        "startSec": 960.77,
        "endSec": 967.11
      },
      {
        "index": 133,
        "startSec": 967.66,
        "endSec": 972.74
      },
      {
        "index": 134,
        "startSec": 973.29,
        "endSec": 988.48
      },
      {
        "index": 135,
        "startSec": 989.03,
        "endSec": 991.63
      },
      {
        "index": 136,
        "startSec": 992.18,
        "endSec": 998
      },
      {
        "index": 137,
        "startSec": 998.55,
        "endSec": 1013.95
      },
      {
        "index": 138,
        "startSec": 1014.5,
        "endSec": 1020.87
      },
      {
        "index": 139,
        "startSec": 1021.42,
        "endSec": 1025.59
      },
      {
        "index": 140,
        "startSec": 1026.14,
        "endSec": 1027.18
      },
      {
        "index": 141,
        "startSec": 1027.73,
        "endSec": 1029.2
      },
      {
        "index": 142,
        "startSec": 1029.75,
        "endSec": 1035.32
      },
      {
        "index": 143,
        "startSec": 1035.87,
        "endSec": 1045.59
      },
      {
        "index": 144,
        "startSec": 1046.14,
        "endSec": 1054.31
      },
      {
        "index": 145,
        "startSec": 1054.86,
        "endSec": 1058.65
      },
      {
        "index": 146,
        "startSec": 1059.2,
        "endSec": 1063.68
      },
      {
        "index": 147,
        "startSec": 1064.23,
        "endSec": 1065.16
      },
      {
        "index": 148,
        "startSec": 1065.71,
        "endSec": 1070.79
      },
      {
        "index": 149,
        "startSec": 1071.34,
        "endSec": 1073.42
      },
      {
        "index": 150,
        "startSec": 1073.97,
        "endSec": 1079.22
      },
      {
        "index": 151,
        "startSec": 1079.77,
        "endSec": 1083.1
      },
      {
        "index": 152,
        "startSec": 1083.65,
        "endSec": 1094.63
      },
      {
        "index": 153,
        "startSec": 1095.18,
        "endSec": 1100.45
      },
      {
        "index": 154,
        "startSec": 1101,
        "endSec": 1103.94
      },
      {
        "index": 155,
        "startSec": 1104.49,
        "endSec": 1112.79
      },
      {
        "index": 156,
        "startSec": 1113.34,
        "endSec": 1114.42
      },
      {
        "index": 157,
        "startSec": 1114.97,
        "endSec": 1116.28
      },
      {
        "index": 158,
        "startSec": 1116.83,
        "endSec": 1157.57
      },
      {
        "index": 159,
        "startSec": 1158.12,
        "endSec": 1162.92
      },
      {
        "index": 160,
        "startSec": 1163.47,
        "endSec": 1187.48
      },
      {
        "index": 161,
        "startSec": 1188.03,
        "endSec": 1225.03
      },
      {
        "index": 162,
        "startSec": 1225.58,
        "endSec": 1259.61
      },
      {
        "index": 163,
        "startSec": 1260.16,
        "endSec": 1276.64
      },
      {
        "index": 164,
        "startSec": 1277.19,
        "endSec": 1288.18
      },
      {
        "index": 165,
        "startSec": 1288.73,
        "endSec": 1290.81
      },
      {
        "index": 166,
        "startSec": 1291.36,
        "endSec": 1292.75
      },
      {
        "index": 167,
        "startSec": 1293.3,
        "endSec": 1305.39
      },
      {
        "index": 168,
        "startSec": 1305.94,
        "endSec": 1316.05
      },
      {
        "index": 169,
        "startSec": 1316.6,
        "endSec": 1329.93
      },
      {
        "index": 170,
        "startSec": 1330.48,
        "endSec": 1338.58
      },
      {
        "index": 171,
        "startSec": 1339.13,
        "endSec": 1381.86
      },
      {
        "index": 172,
        "startSec": 1382.41,
        "endSec": 1397.17
      },
      {
        "index": 173,
        "startSec": 1397.72,
        "endSec": 1402.2
      },
      {
        "index": 174,
        "startSec": 1402.75,
        "endSec": 1406.54
      },
      {
        "index": 175,
        "startSec": 1407.09,
        "endSec": 1408.56
      },
      {
        "index": 176,
        "startSec": 1409.11,
        "endSec": 1411.91
      },
      {
        "index": 177,
        "startSec": 1412.46,
        "endSec": 1419.6
      },
      {
        "index": 178,
        "startSec": 1420.15,
        "endSec": 1424.63
      },
      {
        "index": 179,
        "startSec": 1425.18,
        "endSec": 1430.82
      },
      {
        "index": 180,
        "startSec": 1431.37,
        "endSec": 1442.61
      },
      {
        "index": 181,
        "startSec": 1443.16,
        "endSec": 1444.8
      },
      {
        "index": 182,
        "startSec": 1445.35,
        "endSec": 1453.76
      },
      {
        "index": 183,
        "startSec": 1454.31,
        "endSec": 1458.46
      },
      {
        "index": 184,
        "startSec": 1459.01,
        "endSec": 1459.82
      },
      {
        "index": 185,
        "startSec": 1460.37,
        "endSec": 1464.03
      },
      {
        "index": 186,
        "startSec": 1464.58,
        "endSec": 1476.11
      },
      {
        "index": 187,
        "startSec": 1476.66,
        "endSec": 1489.07
      },
      {
        "index": 188,
        "startSec": 1489.62,
        "endSec": 1493.72
      },
      {
        "index": 189,
        "startSec": 1494.27,
        "endSec": 1503.65
      },
      {
        "index": 190,
        "startSec": 1504.2,
        "endSec": 1506.06
      },
      {
        "index": 191,
        "startSec": 1506.61,
        "endSec": 1514.65
      },
      {
        "index": 192,
        "startSec": 1515.2,
        "endSec": 1533.05
      },
      {
        "index": 193,
        "startSec": 1533.6,
        "endSec": 1536.92
      },
      {
        "index": 194,
        "startSec": 1537.47,
        "endSec": 1545.39
      },
      {
        "index": 195,
        "startSec": 1545.94,
        "endSec": 1561.21
      },
      {
        "index": 196,
        "startSec": 1561.76,
        "endSec": 1566.67
      },
      {
        "index": 197,
        "startSec": 1567.22,
        "endSec": 1571.58
      },
      {
        "index": 198,
        "startSec": 1572.13,
        "endSec": 1579.49
      },
      {
        "index": 199,
        "startSec": 1580.04,
        "endSec": 1586.34
      },
      {
        "index": 200,
        "startSec": 1586.89,
        "endSec": 1595.19
      },
      {
        "index": 201,
        "startSec": 1595.74,
        "endSec": 1597.07
      },
      {
        "index": 202,
        "startSec": 1597.62,
        "endSec": 1603.4
      },
      {
        "index": 203,
        "startSec": 1603.95,
        "endSec": 1606.42
      },
      {
        "index": 204,
        "startSec": 1606.97,
        "endSec": 1608.1
      },
      {
        "index": 205,
        "startSec": 1608.65,
        "endSec": 1610.76
      },
      {
        "index": 206,
        "startSec": 1611.31,
        "endSec": 1616.7
      },
      {
        "index": 207,
        "startSec": 1617.25,
        "endSec": 1621.53
      },
      {
        "index": 208,
        "startSec": 1622.08,
        "endSec": 1623.21
      },
      {
        "index": 209,
        "startSec": 1623.76,
        "endSec": 1626.82
      },
      {
        "index": 210,
        "startSec": 1627.37,
        "endSec": 1629.14
      },
      {
        "index": 211,
        "startSec": 1629.69,
        "endSec": 1633.86
      },
      {
        "index": 212,
        "startSec": 1634.41,
        "endSec": 1638.2
      },
      {
        "index": 213,
        "startSec": 1638.75,
        "endSec": 1652.65
      },
      {
        "index": 214,
        "startSec": 1653.2,
        "endSec": 1655.8
      },
      {
        "index": 215,
        "startSec": 1656.35,
        "endSec": 1659.21
      },
      {
        "index": 216,
        "startSec": 1659.76,
        "endSec": 1666.49
      },
      {
        "index": 217,
        "startSec": 1667.04,
        "endSec": 1672.51
      },
      {
        "index": 218,
        "startSec": 1673.06,
        "endSec": 1683.08
      },
      {
        "index": 219,
        "startSec": 1683.63,
        "endSec": 1691.14
      },
      {
        "index": 220,
        "startSec": 1691.69,
        "endSec": 1695.66
      },
      {
        "index": 221,
        "startSec": 1696.21,
        "endSec": 1705.39
      },
      {
        "index": 222,
        "startSec": 1705.94,
        "endSec": 1710.94
      },
      {
        "index": 223,
        "startSec": 1711.49,
        "endSec": 1714.17
      },
      {
        "index": 224,
        "startSec": 1714.72,
        "endSec": 1718.17
      },
      {
        "index": 225,
        "startSec": 1718.72,
        "endSec": 1722.48
      },
      {
        "index": 226,
        "startSec": 1723.03,
        "endSec": 1732.47
      },
      {
        "index": 227,
        "startSec": 1733.02,
        "endSec": 1758.97
      },
      {
        "index": 228,
        "startSec": 1759.52,
        "endSec": 1766.8
      },
      {
        "index": 229,
        "startSec": 1767.35,
        "endSec": 1769.77
      },
      {
        "index": 230,
        "startSec": 1770.32,
        "endSec": 1780.94
      },
      {
        "index": 231,
        "startSec": 1781.49,
        "endSec": 1791.99
      },
      {
        "index": 232,
        "startSec": 1792.54,
        "endSec": 1798.39
      },
      {
        "index": 233,
        "startSec": 1798.94,
        "endSec": 1805.57
      },
      {
        "index": 234,
        "startSec": 1806.12,
        "endSec": 1810.86
      },
      {
        "index": 235,
        "startSec": 1811.41,
        "endSec": 1814.27
      },
      {
        "index": 236,
        "startSec": 1814.82,
        "endSec": 1819.69
      },
      {
        "index": 237,
        "startSec": 1820.24,
        "endSec": 1824.03
      },
      {
        "index": 238,
        "startSec": 1824.58,
        "endSec": 1828.21
      },
      {
        "index": 239,
        "startSec": 1828.76,
        "endSec": 1840.94
      },
      {
        "index": 240,
        "startSec": 1841.49,
        "endSec": 1856.11
      },
      {
        "index": 241,
        "startSec": 1856.66,
        "endSec": 1866.1
      },
      {
        "index": 242,
        "startSec": 1866.65,
        "endSec": 1872.04
      },
      {
        "index": 243,
        "startSec": 1872.59,
        "endSec": 1874.93
      },
      {
        "index": 244,
        "startSec": 1875.48,
        "endSec": 1877.94
      },
      {
        "index": 245,
        "startSec": 1878.49,
        "endSec": 1893.87
      },
      {
        "index": 246,
        "startSec": 1894.42,
        "endSec": 1900.19
      },
      {
        "index": 247,
        "startSec": 1900.74,
        "endSec": 1920.45
      },
      {
        "index": 248,
        "startSec": 1921,
        "endSec": 1923.85
      },
      {
        "index": 249,
        "startSec": 1924.4,
        "endSec": 1944.96
      },
      {
        "index": 250,
        "startSec": 1945.51,
        "endSec": 1961.3
      },
      {
        "index": 251,
        "startSec": 1961.85,
        "endSec": 1964.83
      },
      {
        "index": 252,
        "startSec": 1965.38,
        "endSec": 1976.11
      },
      {
        "index": 253,
        "startSec": 1976.66,
        "endSec": 1981.92
      },
      {
        "index": 254,
        "startSec": 1982.47,
        "endSec": 1983.65
      },
      {
        "index": 255,
        "startSec": 1984.2,
        "endSec": 2000.3
      },
      {
        "index": 256,
        "startSec": 2000.85,
        "endSec": 2005.41
      },
      {
        "index": 257,
        "startSec": 2005.96,
        "endSec": 2009.46
      },
      {
        "index": 258,
        "startSec": 2010.01,
        "endSec": 2010.62
      },
      {
        "index": 259,
        "startSec": 2011.17,
        "endSec": 2017.07
      },
      {
        "index": 260,
        "startSec": 2017.62,
        "endSec": 2026.54
      },
      {
        "index": 261,
        "startSec": 2027.09,
        "endSec": 2043.52
      },
      {
        "index": 262,
        "startSec": 2044.07,
        "endSec": 2056.6
      },
      {
        "index": 263,
        "startSec": 2057.15,
        "endSec": 2060.47
      },
      {
        "index": 264,
        "startSec": 2061.02,
        "endSec": 2063.36
      },
      {
        "index": 265,
        "startSec": 2063.91,
        "endSec": 2076.21
      },
      {
        "index": 266,
        "startSec": 2076.76,
        "endSec": 2079.77
      },
      {
        "index": 267,
        "startSec": 2080.32,
        "endSec": 2084.88
      },
      {
        "index": 268,
        "startSec": 2085.43,
        "endSec": 2091.38
      },
      {
        "index": 269,
        "startSec": 2091.93,
        "endSec": 2094.27
      },
      {
        "index": 270,
        "startSec": 2094.82,
        "endSec": 2096.67
      },
      {
        "index": 271,
        "startSec": 2097.22,
        "endSec": 2099.33
      },
      {
        "index": 272,
        "startSec": 2099.88,
        "endSec": 2104.05
      },
      {
        "index": 273,
        "startSec": 2104.6,
        "endSec": 2110.77
      },
      {
        "index": 274,
        "startSec": 2111.32,
        "endSec": 2117.95
      },
      {
        "index": 275,
        "startSec": 2118.5,
        "endSec": 2120.27
      },
      {
        "index": 276,
        "startSec": 2120.82,
        "endSec": 2122.02
      },
      {
        "index": 277,
        "startSec": 2122.57,
        "endSec": 2125.68
      },
      {
        "index": 278,
        "startSec": 2126.23,
        "endSec": 2135.8
      },
      {
        "index": 279,
        "startSec": 2136.35,
        "endSec": 2141.14
      },
      {
        "index": 280,
        "startSec": 2141.69,
        "endSec": 2154.51
      },
      {
        "index": 281,
        "startSec": 2155.06,
        "endSec": 2159.54
      },
      {
        "index": 282,
        "startSec": 2160.09,
        "endSec": 2181.01
      },
      {
        "index": 283,
        "startSec": 2181.56,
        "endSec": 2188.24
      },
      {
        "index": 284,
        "startSec": 2188.79,
        "endSec": 2197.4
      },
      {
        "index": 285,
        "startSec": 2197.95,
        "endSec": 2202.95
      },
      {
        "index": 286,
        "startSec": 2203.5,
        "endSec": 2215.39
      },
      {
        "index": 287,
        "startSec": 2215.94,
        "endSec": 2221.25
      },
      {
        "index": 288,
        "startSec": 2221.8,
        "endSec": 2230.41
      },
      {
        "index": 289,
        "startSec": 2230.96,
        "endSec": 2260.16
      },
      {
        "index": 290,
        "startSec": 2260.71,
        "endSec": 2288.55
      },
      {
        "index": 291,
        "startSec": 2289.1,
        "endSec": 2290.95
      },
      {
        "index": 292,
        "startSec": 2291.5,
        "endSec": 2294.31
      },
      {
        "index": 293,
        "startSec": 2294.86,
        "endSec": 2301.74
      },
      {
        "index": 294,
        "startSec": 2302.29,
        "endSec": 2307.09
      },
      {
        "index": 295,
        "startSec": 2307.64,
        "endSec": 2313.16
      },
      {
        "index": 296,
        "startSec": 2313.71,
        "endSec": 2320.39
      },
      {
        "index": 297,
        "startSec": 2320.94,
        "endSec": 2329.68
      },
      {
        "index": 298,
        "startSec": 2330.23,
        "endSec": 2335.87
      },
      {
        "index": 299,
        "startSec": 2336.42,
        "endSec": 2339.41
      },
      {
        "index": 300,
        "startSec": 2339.96,
        "endSec": 2341.29
      },
      {
        "index": 301,
        "startSec": 2341.84,
        "endSec": 2343.87
      },
      {
        "index": 302,
        "startSec": 2344.42,
        "endSec": 2344.9
      },
      {
        "index": 303,
        "startSec": 2345.45,
        "endSec": 2346.4
      },
      {
        "index": 304,
        "startSec": 2346.95,
        "endSec": 2351.05
      },
      {
        "index": 305,
        "startSec": 2351.6,
        "endSec": 2356.93
      },
      {
        "index": 306,
        "startSec": 2357.48,
        "endSec": 2410.02
      },
      {
        "index": 307,
        "startSec": 2410.57,
        "endSec": 2413.84
      },
      {
        "index": 308,
        "startSec": 2414.39,
        "endSec": 2445.45
      },
      {
        "index": 309,
        "startSec": 2446,
        "endSec": 2453.71
      },
      {
        "index": 310,
        "startSec": 2454.26,
        "endSec": 2480.67
      },
      {
        "index": 311,
        "startSec": 2481.22,
        "endSec": 2522.55
      },
      {
        "index": 312,
        "startSec": 2523.1,
        "endSec": 2529.06
      },
      {
        "index": 313,
        "startSec": 2529.61,
        "endSec": 2538.82
      },
      {
        "index": 314,
        "startSec": 2539.37,
        "endSec": 2570.43
      },
      {
        "index": 315,
        "startSec": 2570.98,
        "endSec": 2595.8
      },
      {
        "index": 316,
        "startSec": 2596.35,
        "endSec": 2602.07
      },
      {
        "index": 317,
        "startSec": 2602.62,
        "endSec": 2608.47
      },
      {
        "index": 318,
        "startSec": 2609.02,
        "endSec": 2621.76
      },
      {
        "index": 319,
        "startSec": 2622.31,
        "endSec": 2625.94
      },
      {
        "index": 320,
        "startSec": 2626.49,
        "endSec": 2644.71
      },
      {
        "index": 321,
        "startSec": 2645.26,
        "endSec": 2648.79
      },
      {
        "index": 322,
        "startSec": 2649.34,
        "endSec": 2667.68
      },
      {
        "index": 323,
        "startSec": 2668.23,
        "endSec": 2680.84
      },
      {
        "index": 324,
        "startSec": 2681.39,
        "endSec": 2741.1
      },
      {
        "index": 325,
        "startSec": 2741.65,
        "endSec": 2746.22
      },
      {
        "index": 326,
        "startSec": 2746.77,
        "endSec": 2756.16
      },
      {
        "index": 327,
        "startSec": 2756.71,
        "endSec": 2760.08
      },
      {
        "index": 328,
        "startSec": 2760.63,
        "endSec": 2765.63
      },
      {
        "index": 329,
        "startSec": 2766.18,
        "endSec": 2769.04
      },
      {
        "index": 330,
        "startSec": 2769.59,
        "endSec": 2771.57
      },
      {
        "index": 331,
        "startSec": 2772.12,
        "endSec": 2772.61
      },
      {
        "index": 332,
        "startSec": 2773.16,
        "endSec": 2778.68
      },
      {
        "index": 333,
        "startSec": 2779.23,
        "endSec": 2781.96
      },
      {
        "index": 334,
        "startSec": 2782.51,
        "endSec": 2785.27
      },
      {
        "index": 335,
        "startSec": 2785.82,
        "endSec": 2789.01
      },
      {
        "index": 336,
        "startSec": 2789.56,
        "endSec": 2794
      },
      {
        "index": 337,
        "startSec": 2794.55,
        "endSec": 2799.68
      },
      {
        "index": 338,
        "startSec": 2800.23,
        "endSec": 2802.96
      },
      {
        "index": 339,
        "startSec": 2803.51,
        "endSec": 2818.13
      },
      {
        "index": 340,
        "startSec": 2818.68,
        "endSec": 2821.92
      },
      {
        "index": 341,
        "startSec": 2822.47,
        "endSec": 2824.04
      },
      {
        "index": 342,
        "startSec": 2824.59,
        "endSec": 2827.21
      },
      {
        "index": 343,
        "startSec": 2827.76,
        "endSec": 2832.12
      },
      {
        "index": 344,
        "startSec": 2832.67,
        "endSec": 2835.3
      },
      {
        "index": 345,
        "startSec": 2835.85,
        "endSec": 2841.55
      },
      {
        "index": 346,
        "startSec": 2842.1,
        "endSec": 2848
      },
      {
        "index": 347,
        "startSec": 2848.55,
        "endSec": 2859.17
      },
      {
        "index": 348,
        "startSec": 2859.72,
        "endSec": 2864.15
      },
      {
        "index": 349,
        "startSec": 2864.7,
        "endSec": 2875.84
      },
      {
        "index": 350,
        "startSec": 2876.39,
        "endSec": 2880.14
      },
      {
        "index": 351,
        "startSec": 2880.69,
        "endSec": 2889.69
      },
      {
        "index": 352,
        "startSec": 2890.24,
        "endSec": 2905.13
      },
      {
        "index": 353,
        "startSec": 2905.68,
        "endSec": 2913.82
      },
      {
        "index": 354,
        "startSec": 2914.37,
        "endSec": 2916.15
      },
      {
        "index": 355,
        "startSec": 2916.7,
        "endSec": 2926.65
      },
      {
        "index": 356,
        "startSec": 2927.2,
        "endSec": 2931.74
      },
      {
        "index": 357,
        "startSec": 2932.29,
        "endSec": 2933.75
      },
      {
        "index": 358,
        "startSec": 2934.3,
        "endSec": 2936.46
      },
      {
        "index": 359,
        "startSec": 2937.01,
        "endSec": 2939.25
      },
      {
        "index": 360,
        "startSec": 2939.8,
        "endSec": 2945.31
      },
      {
        "index": 361,
        "startSec": 2945.86,
        "endSec": 2949.11
      },
      {
        "index": 362,
        "startSec": 2949.66,
        "endSec": 2956.64
      },
      {
        "index": 363,
        "startSec": 2957.19,
        "endSec": 2976.96
      },
      {
        "index": 364,
        "startSec": 2977.51,
        "endSec": 2991.54
      },
      {
        "index": 365,
        "startSec": 2992.09,
        "endSec": 3007.1
      },
      {
        "index": 366,
        "startSec": 3007.65,
        "endSec": 3012.46
      },
      {
        "index": 367,
        "startSec": 3013.01,
        "endSec": 3024.97
      },
      {
        "index": 368,
        "startSec": 3025.52,
        "endSec": 3031.04
      },
      {
        "index": 369,
        "startSec": 3031.59,
        "endSec": 3036.07
      },
      {
        "index": 370,
        "startSec": 3036.62,
        "endSec": 3048.11
      },
      {
        "index": 371,
        "startSec": 3048.66,
        "endSec": 3060.58
      },
      {
        "index": 372,
        "startSec": 3061.13,
        "endSec": 3066.31
      },
      {
        "index": 373,
        "startSec": 3066.86,
        "endSec": 3068.58
      },
      {
        "index": 374,
        "startSec": 3069.13,
        "endSec": 3070.51
      },
      {
        "index": 375,
        "startSec": 3071.06,
        "endSec": 3071.98
      },
      {
        "index": 376,
        "startSec": 3072.53,
        "endSec": 3078.69
      },
      {
        "index": 377,
        "startSec": 3079.24,
        "endSec": 3081.53
      },
      {
        "index": 378,
        "startSec": 3082.08,
        "endSec": 3110.77
      },
      {
        "index": 379,
        "startSec": 3111.32,
        "endSec": 3125.3
      },
      {
        "index": 380,
        "startSec": 3125.85,
        "endSec": 3128.01
      },
      {
        "index": 381,
        "startSec": 3128.56,
        "endSec": 3130.28
      },
      {
        "index": 382,
        "startSec": 3130.83,
        "endSec": 3146.23
      },
      {
        "index": 383,
        "startSec": 3146.78,
        "endSec": 3150.28
      },
      {
        "index": 384,
        "startSec": 3150.83,
        "endSec": 3151.52
      },
      {
        "index": 385,
        "startSec": 3152.07,
        "endSec": 3153.2
      },
      {
        "index": 386,
        "startSec": 3153.75,
        "endSec": 3154.93
      },
      {
        "index": 387,
        "startSec": 3155.48,
        "endSec": 3156.21
      },
      {
        "index": 388,
        "startSec": 3156.76,
        "endSec": 3164.09
      },
      {
        "index": 389,
        "startSec": 3164.64,
        "endSec": 3168.53
      },
      {
        "index": 390,
        "startSec": 3169.08,
        "endSec": 3178.21
      },
      {
        "index": 391,
        "startSec": 3178.76,
        "endSec": 3183.96
      },
      {
        "index": 392,
        "startSec": 3184.51,
        "endSec": 3186.8
      },
      {
        "index": 393,
        "startSec": 3187.35,
        "endSec": 3193.12
      },
      {
        "index": 394,
        "startSec": 3193.67,
        "endSec": 3199.66
      },
      {
        "index": 395,
        "startSec": 3200.21,
        "endSec": 3201.8
      },
      {
        "index": 396,
        "startSec": 3202.35,
        "endSec": 3233.86
      },
      {
        "index": 397,
        "startSec": 3234.41,
        "endSec": 3235.84
      },
      {
        "index": 398,
        "startSec": 3236.39,
        "endSec": 3249.53
      },
      {
        "index": 399,
        "startSec": 3250.08,
        "endSec": 3266.69
      },
      {
        "index": 400,
        "startSec": 3267.24,
        "endSec": 3271.54
      },
      {
        "index": 401,
        "startSec": 3272.09,
        "endSec": 3273.86
      },
      {
        "index": 402,
        "startSec": 3274.41,
        "endSec": 3276.05
      },
      {
        "index": 403,
        "startSec": 3276.6,
        "endSec": 3280.83
      },
      {
        "index": 404,
        "startSec": 3281.38,
        "endSec": 3299.87
      },
      {
        "index": 405,
        "startSec": 3300.42,
        "endSec": 3304.26
      },
      {
        "index": 406,
        "startSec": 3304.81,
        "endSec": 3330.58
      },
      {
        "index": 407,
        "startSec": 3331.13,
        "endSec": 3352.52
      },
      {
        "index": 408,
        "startSec": 3353.07,
        "endSec": 3368.7
      },
      {
        "index": 409,
        "startSec": 3369.25,
        "endSec": 3379.09
      },
      {
        "index": 410,
        "startSec": 3379.64,
        "endSec": 3382.75
      },
      {
        "index": 411,
        "startSec": 3383.3,
        "endSec": 3388.17
      },
      {
        "index": 412,
        "startSec": 3388.72,
        "endSec": 3389.9
      },
      {
        "index": 413,
        "startSec": 3390.45,
        "endSec": 3395.25
      },
      {
        "index": 414,
        "startSec": 3395.8,
        "endSec": 3410.35
      }
    ]
  },
  "great_gatsby:7": {
    "audioUrl": "/reading/great_gatsby/ch-07.m4a",
    "durationSec": 1705,
    "voice": "atlas",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 24.7
      },
      {
        "index": 1,
        "startSec": 25.25,
        "endSec": 35.56
      },
      {
        "index": 2,
        "startSec": 36.11,
        "endSec": 44.66
      },
      {
        "index": 3,
        "startSec": 45.21,
        "endSec": 89.58
      },
      {
        "index": 4,
        "startSec": 90.13,
        "endSec": 94.66
      },
      {
        "index": 5,
        "startSec": 95.21,
        "endSec": 97.11
      },
      {
        "index": 6,
        "startSec": 97.66,
        "endSec": 101.38
      },
      {
        "index": 7,
        "startSec": 101.93,
        "endSec": 113.04
      },
      {
        "index": 8,
        "startSec": 113.59,
        "endSec": 133.88
      },
      {
        "index": 9,
        "startSec": 134.43,
        "endSec": 211.88
      },
      {
        "index": 10,
        "startSec": 212.43,
        "endSec": 242.63
      },
      {
        "index": 11,
        "startSec": 243.18,
        "endSec": 275.67
      },
      {
        "index": 12,
        "startSec": 276.22,
        "endSec": 307.16
      },
      {
        "index": 13,
        "startSec": 307.71,
        "endSec": 344.69
      },
      {
        "index": 14,
        "startSec": 345.24,
        "endSec": 372.8
      },
      {
        "index": 15,
        "startSec": 373.35,
        "endSec": 416.88
      },
      {
        "index": 16,
        "startSec": 417.43,
        "endSec": 456.2
      },
      {
        "index": 17,
        "startSec": 456.75,
        "endSec": 495.22
      },
      {
        "index": 18,
        "startSec": 495.77,
        "endSec": 529.45
      },
      {
        "index": 19,
        "startSec": 530,
        "endSec": 548.37
      },
      {
        "index": 20,
        "startSec": 548.92,
        "endSec": 573.75
      },
      {
        "index": 21,
        "startSec": 574.3,
        "endSec": 594.47
      },
      {
        "index": 22,
        "startSec": 595.02,
        "endSec": 596.65
      },
      {
        "index": 23,
        "startSec": 597.2,
        "endSec": 603.55
      },
      {
        "index": 24,
        "startSec": 604.1,
        "endSec": 606.92
      },
      {
        "index": 25,
        "startSec": 607.47,
        "endSec": 610.82
      },
      {
        "index": 26,
        "startSec": 611.37,
        "endSec": 618.65
      },
      {
        "index": 27,
        "startSec": 619.2,
        "endSec": 653.94
      },
      {
        "index": 28,
        "startSec": 654.49,
        "endSec": 685.56
      },
      {
        "index": 29,
        "startSec": 686.11,
        "endSec": 719.08
      },
      {
        "index": 30,
        "startSec": 719.63,
        "endSec": 734.96
      },
      {
        "index": 31,
        "startSec": 735.51,
        "endSec": 743.66
      },
      {
        "index": 32,
        "startSec": 744.21,
        "endSec": 752.23
      },
      {
        "index": 33,
        "startSec": 752.78,
        "endSec": 754.8
      },
      {
        "index": 34,
        "startSec": 755.35,
        "endSec": 756.91
      },
      {
        "index": 35,
        "startSec": 757.46,
        "endSec": 769.78
      },
      {
        "index": 36,
        "startSec": 770.33,
        "endSec": 772.99
      },
      {
        "index": 37,
        "startSec": 773.54,
        "endSec": 774.61
      },
      {
        "index": 38,
        "startSec": 775.16,
        "endSec": 777.11
      },
      {
        "index": 39,
        "startSec": 777.66,
        "endSec": 779.91
      },
      {
        "index": 40,
        "startSec": 780.46,
        "endSec": 786.94
      },
      {
        "index": 41,
        "startSec": 787.49,
        "endSec": 789.04
      },
      {
        "index": 42,
        "startSec": 789.59,
        "endSec": 790.62
      },
      {
        "index": 43,
        "startSec": 791.17,
        "endSec": 797.68
      },
      {
        "index": 44,
        "startSec": 798.23,
        "endSec": 804.59
      },
      {
        "index": 45,
        "startSec": 805.14,
        "endSec": 846.56
      },
      {
        "index": 46,
        "startSec": 847.11,
        "endSec": 853.09
      },
      {
        "index": 47,
        "startSec": 853.64,
        "endSec": 858.01
      },
      {
        "index": 48,
        "startSec": 858.56,
        "endSec": 898.87
      },
      {
        "index": 49,
        "startSec": 899.42,
        "endSec": 906.6
      },
      {
        "index": 50,
        "startSec": 907.15,
        "endSec": 914.69
      },
      {
        "index": 51,
        "startSec": 915.24,
        "endSec": 917.32
      },
      {
        "index": 52,
        "startSec": 917.87,
        "endSec": 920.16
      },
      {
        "index": 53,
        "startSec": 920.71,
        "endSec": 923.64
      },
      {
        "index": 54,
        "startSec": 924.19,
        "endSec": 926.87
      },
      {
        "index": 55,
        "startSec": 927.42,
        "endSec": 929.32
      },
      {
        "index": 56,
        "startSec": 929.87,
        "endSec": 934.14
      },
      {
        "index": 57,
        "startSec": 934.69,
        "endSec": 937.56
      },
      {
        "index": 58,
        "startSec": 938.11,
        "endSec": 939
      },
      {
        "index": 59,
        "startSec": 939.55,
        "endSec": 942.69
      },
      {
        "index": 60,
        "startSec": 943.24,
        "endSec": 958.83
      },
      {
        "index": 61,
        "startSec": 959.38,
        "endSec": 981.21
      },
      {
        "index": 62,
        "startSec": 981.76,
        "endSec": 1015.79
      },
      {
        "index": 63,
        "startSec": 1016.34,
        "endSec": 1044.11
      },
      {
        "index": 64,
        "startSec": 1044.66,
        "endSec": 1086.34
      },
      {
        "index": 65,
        "startSec": 1086.89,
        "endSec": 1109.25
      },
      {
        "index": 66,
        "startSec": 1109.8,
        "endSec": 1119.75
      },
      {
        "index": 67,
        "startSec": 1120.3,
        "endSec": 1129.3
      },
      {
        "index": 68,
        "startSec": 1129.85,
        "endSec": 1130.87
      },
      {
        "index": 69,
        "startSec": 1131.42,
        "endSec": 1139.11
      },
      {
        "index": 70,
        "startSec": 1139.66,
        "endSec": 1168.09
      },
      {
        "index": 71,
        "startSec": 1168.64,
        "endSec": 1179.3
      },
      {
        "index": 72,
        "startSec": 1179.85,
        "endSec": 1181.4
      },
      {
        "index": 73,
        "startSec": 1181.95,
        "endSec": 1194.06
      },
      {
        "index": 74,
        "startSec": 1194.61,
        "endSec": 1196.25
      },
      {
        "index": 75,
        "startSec": 1196.8,
        "endSec": 1210.27
      },
      {
        "index": 76,
        "startSec": 1210.82,
        "endSec": 1213.77
      },
      {
        "index": 77,
        "startSec": 1214.32,
        "endSec": 1215.26
      },
      {
        "index": 78,
        "startSec": 1215.81,
        "endSec": 1217.7
      },
      {
        "index": 79,
        "startSec": 1218.25,
        "endSec": 1229.49
      },
      {
        "index": 80,
        "startSec": 1230.04,
        "endSec": 1233.1
      },
      {
        "index": 81,
        "startSec": 1233.65,
        "endSec": 1235.47
      },
      {
        "index": 82,
        "startSec": 1236.02,
        "endSec": 1241.59
      },
      {
        "index": 83,
        "startSec": 1242.14,
        "endSec": 1243.69
      },
      {
        "index": 84,
        "startSec": 1244.24,
        "endSec": 1247.24
      },
      {
        "index": 85,
        "startSec": 1247.79,
        "endSec": 1270.91
      },
      {
        "index": 86,
        "startSec": 1271.46,
        "endSec": 1276.37
      },
      {
        "index": 87,
        "startSec": 1276.92,
        "endSec": 1277.86
      },
      {
        "index": 88,
        "startSec": 1278.41,
        "endSec": 1279.9
      },
      {
        "index": 89,
        "startSec": 1280.45,
        "endSec": 1288.94
      },
      {
        "index": 90,
        "startSec": 1289.49,
        "endSec": 1290.86
      },
      {
        "index": 91,
        "startSec": 1291.41,
        "endSec": 1293.3
      },
      {
        "index": 92,
        "startSec": 1293.85,
        "endSec": 1301.87
      },
      {
        "index": 93,
        "startSec": 1302.42,
        "endSec": 1317.35
      },
      {
        "index": 94,
        "startSec": 1317.9,
        "endSec": 1332.12
      },
      {
        "index": 95,
        "startSec": 1332.67,
        "endSec": 1334.75
      },
      {
        "index": 96,
        "startSec": 1335.3,
        "endSec": 1340.07
      },
      {
        "index": 97,
        "startSec": 1340.62,
        "endSec": 1345.6
      },
      {
        "index": 98,
        "startSec": 1346.15,
        "endSec": 1349.23
      },
      {
        "index": 99,
        "startSec": 1349.78,
        "endSec": 1371.32
      },
      {
        "index": 100,
        "startSec": 1371.87,
        "endSec": 1382.26
      },
      {
        "index": 101,
        "startSec": 1382.81,
        "endSec": 1406.46
      },
      {
        "index": 102,
        "startSec": 1407.01,
        "endSec": 1419.73
      },
      {
        "index": 103,
        "startSec": 1420.28,
        "endSec": 1423.62
      },
      {
        "index": 104,
        "startSec": 1424.17,
        "endSec": 1437.42
      },
      {
        "index": 105,
        "startSec": 1437.97,
        "endSec": 1463.41
      },
      {
        "index": 106,
        "startSec": 1463.96,
        "endSec": 1529.75
      },
      {
        "index": 107,
        "startSec": 1530.3,
        "endSec": 1557.59
      },
      {
        "index": 108,
        "startSec": 1558.14,
        "endSec": 1572.7
      },
      {
        "index": 109,
        "startSec": 1573.25,
        "endSec": 1629.76
      },
      {
        "index": 110,
        "startSec": 1630.31,
        "endSec": 1661.35
      },
      {
        "index": 111,
        "startSec": 1661.9,
        "endSec": 1695.4
      },
      {
        "index": 112,
        "startSec": 1695.95,
        "endSec": 1704.63
      }
    ]
  },
  "great_gatsby:8": {
    "audioUrl": "/reading/great_gatsby/ch-08.m4a",
    "durationSec": 1986,
    "voice": "atlas",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 43.01
      },
      {
        "index": 1,
        "startSec": 43.56,
        "endSec": 96.32
      },
      {
        "index": 2,
        "startSec": 96.87,
        "endSec": 136.12
      },
      {
        "index": 3,
        "startSec": 136.67,
        "endSec": 148.82
      },
      {
        "index": 4,
        "startSec": 149.37,
        "endSec": 150.84
      },
      {
        "index": 5,
        "startSec": 151.39,
        "endSec": 152.02
      },
      {
        "index": 6,
        "startSec": 152.57,
        "endSec": 154.31
      },
      {
        "index": 7,
        "startSec": 154.86,
        "endSec": 155.43
      },
      {
        "index": 8,
        "startSec": 155.98,
        "endSec": 159.6
      },
      {
        "index": 9,
        "startSec": 160.15,
        "endSec": 162.58
      },
      {
        "index": 10,
        "startSec": 163.13,
        "endSec": 176.47
      },
      {
        "index": 11,
        "startSec": 177.02,
        "endSec": 189.89
      },
      {
        "index": 12,
        "startSec": 190.44,
        "endSec": 191.65
      },
      {
        "index": 13,
        "startSec": 192.2,
        "endSec": 193.82
      },
      {
        "index": 14,
        "startSec": 194.37,
        "endSec": 196.05
      },
      {
        "index": 15,
        "startSec": 196.6,
        "endSec": 199.56
      },
      {
        "index": 16,
        "startSec": 200.11,
        "endSec": 214.96
      },
      {
        "index": 17,
        "startSec": 215.51,
        "endSec": 222.55
      },
      {
        "index": 18,
        "startSec": 223.1,
        "endSec": 242.59
      },
      {
        "index": 19,
        "startSec": 243.14,
        "endSec": 283.31
      },
      {
        "index": 20,
        "startSec": 283.86,
        "endSec": 314.24
      },
      {
        "index": 21,
        "startSec": 314.79,
        "endSec": 316.13
      },
      {
        "index": 22,
        "startSec": 316.68,
        "endSec": 318.11
      },
      {
        "index": 23,
        "startSec": 318.66,
        "endSec": 321.22
      },
      {
        "index": 24,
        "startSec": 321.77,
        "endSec": 325.79
      },
      {
        "index": 25,
        "startSec": 326.34,
        "endSec": 338.83
      },
      {
        "index": 26,
        "startSec": 339.38,
        "endSec": 341.02
      },
      {
        "index": 27,
        "startSec": 341.57,
        "endSec": 344.32
      },
      {
        "index": 28,
        "startSec": 344.87,
        "endSec": 347.43
      },
      {
        "index": 29,
        "startSec": 347.98,
        "endSec": 349.66
      },
      {
        "index": 30,
        "startSec": 350.21,
        "endSec": 365.94
      },
      {
        "index": 31,
        "startSec": 366.49,
        "endSec": 374.45
      },
      {
        "index": 32,
        "startSec": 375,
        "endSec": 382.97
      },
      {
        "index": 33,
        "startSec": 383.52,
        "endSec": 396.28
      },
      {
        "index": 34,
        "startSec": 396.83,
        "endSec": 435.82
      },
      {
        "index": 35,
        "startSec": 436.37,
        "endSec": 443.35
      },
      {
        "index": 36,
        "startSec": 443.9,
        "endSec": 445.64
      },
      {
        "index": 37,
        "startSec": 446.19,
        "endSec": 450.58
      },
      {
        "index": 38,
        "startSec": 451.13,
        "endSec": 454.67
      },
      {
        "index": 39,
        "startSec": 455.22,
        "endSec": 458.31
      },
      {
        "index": 40,
        "startSec": 458.86,
        "endSec": 462.35
      },
      {
        "index": 41,
        "startSec": 462.9,
        "endSec": 463.85
      },
      {
        "index": 42,
        "startSec": 464.4,
        "endSec": 467.67
      },
      {
        "index": 43,
        "startSec": 468.22,
        "endSec": 481.38
      },
      {
        "index": 44,
        "startSec": 481.93,
        "endSec": 521.05
      },
      {
        "index": 45,
        "startSec": 521.6,
        "endSec": 524.22
      },
      {
        "index": 46,
        "startSec": 524.77,
        "endSec": 526.8
      },
      {
        "index": 47,
        "startSec": 527.35,
        "endSec": 531.89
      },
      {
        "index": 48,
        "startSec": 532.44,
        "endSec": 533.67
      },
      {
        "index": 49,
        "startSec": 534.22,
        "endSec": 542.22
      },
      {
        "index": 50,
        "startSec": 542.77,
        "endSec": 544.13
      },
      {
        "index": 51,
        "startSec": 544.68,
        "endSec": 551.4
      },
      {
        "index": 52,
        "startSec": 551.95,
        "endSec": 555.04
      },
      {
        "index": 53,
        "startSec": 555.59,
        "endSec": 562.1
      },
      {
        "index": 54,
        "startSec": 562.65,
        "endSec": 565.27
      },
      {
        "index": 55,
        "startSec": 565.82,
        "endSec": 573.07
      },
      {
        "index": 56,
        "startSec": 573.62,
        "endSec": 580.82
      },
      {
        "index": 57,
        "startSec": 581.37,
        "endSec": 583.81
      },
      {
        "index": 58,
        "startSec": 584.36,
        "endSec": 588.48
      },
      {
        "index": 59,
        "startSec": 589.03,
        "endSec": 602.98
      },
      {
        "index": 60,
        "startSec": 603.53,
        "endSec": 610.25
      },
      {
        "index": 61,
        "startSec": 610.8,
        "endSec": 617.18
      },
      {
        "index": 62,
        "startSec": 617.73,
        "endSec": 619.75
      },
      {
        "index": 63,
        "startSec": 620.3,
        "endSec": 622.12
      },
      {
        "index": 64,
        "startSec": 622.67,
        "endSec": 626.8
      },
      {
        "index": 65,
        "startSec": 627.35,
        "endSec": 630.89
      },
      {
        "index": 66,
        "startSec": 631.44,
        "endSec": 645.11
      },
      {
        "index": 67,
        "startSec": 645.66,
        "endSec": 652.3
      },
      {
        "index": 68,
        "startSec": 652.85,
        "endSec": 667.12
      },
      {
        "index": 69,
        "startSec": 667.67,
        "endSec": 671.4
      },
      {
        "index": 70,
        "startSec": 671.95,
        "endSec": 693.45
      },
      {
        "index": 71,
        "startSec": 694,
        "endSec": 724.21
      },
      {
        "index": 72,
        "startSec": 724.76,
        "endSec": 728.89
      },
      {
        "index": 73,
        "startSec": 729.44,
        "endSec": 737.7
      },
      {
        "index": 74,
        "startSec": 738.25,
        "endSec": 741.21
      },
      {
        "index": 75,
        "startSec": 741.76,
        "endSec": 744.85
      },
      {
        "index": 76,
        "startSec": 745.4,
        "endSec": 752.39
      },
      {
        "index": 77,
        "startSec": 752.94,
        "endSec": 758.07
      },
      {
        "index": 78,
        "startSec": 758.62,
        "endSec": 760.22
      },
      {
        "index": 79,
        "startSec": 760.77,
        "endSec": 766.87
      },
      {
        "index": 80,
        "startSec": 767.42,
        "endSec": 777.85
      },
      {
        "index": 81,
        "startSec": 778.4,
        "endSec": 779.69
      },
      {
        "index": 82,
        "startSec": 780.24,
        "endSec": 785.5
      },
      {
        "index": 83,
        "startSec": 786.05,
        "endSec": 802.39
      },
      {
        "index": 84,
        "startSec": 802.94,
        "endSec": 836.5
      },
      {
        "index": 85,
        "startSec": 837.05,
        "endSec": 839.53
      },
      {
        "index": 86,
        "startSec": 840.08,
        "endSec": 842.12
      },
      {
        "index": 87,
        "startSec": 842.67,
        "endSec": 843.25
      },
      {
        "index": 88,
        "startSec": 843.8,
        "endSec": 870.92
      },
      {
        "index": 89,
        "startSec": 871.47,
        "endSec": 877.13
      },
      {
        "index": 90,
        "startSec": 877.68,
        "endSec": 886.87
      },
      {
        "index": 91,
        "startSec": 887.42,
        "endSec": 888.58
      },
      {
        "index": 92,
        "startSec": 889.13,
        "endSec": 890.55
      },
      {
        "index": 93,
        "startSec": 891.1,
        "endSec": 897.5
      },
      {
        "index": 94,
        "startSec": 898.05,
        "endSec": 901.24
      },
      {
        "index": 95,
        "startSec": 901.79,
        "endSec": 905.15
      },
      {
        "index": 96,
        "startSec": 905.7,
        "endSec": 922.14
      },
      {
        "index": 97,
        "startSec": 922.69,
        "endSec": 928.4
      },
      {
        "index": 98,
        "startSec": 928.95,
        "endSec": 931.78
      },
      {
        "index": 99,
        "startSec": 932.33,
        "endSec": 938.47
      },
      {
        "index": 100,
        "startSec": 939.02,
        "endSec": 949.31
      },
      {
        "index": 101,
        "startSec": 949.86,
        "endSec": 970.94
      },
      {
        "index": 102,
        "startSec": 971.49,
        "endSec": 977.07
      },
      {
        "index": 103,
        "startSec": 977.62,
        "endSec": 995.99
      },
      {
        "index": 104,
        "startSec": 996.54,
        "endSec": 1002.07
      },
      {
        "index": 105,
        "startSec": 1002.62,
        "endSec": 1005.45
      },
      {
        "index": 106,
        "startSec": 1006,
        "endSec": 1024.19
      },
      {
        "index": 107,
        "startSec": 1024.74,
        "endSec": 1038.88
      },
      {
        "index": 108,
        "startSec": 1039.43,
        "endSec": 1044.16
      },
      {
        "index": 109,
        "startSec": 1044.71,
        "endSec": 1057.21
      },
      {
        "index": 110,
        "startSec": 1057.76,
        "endSec": 1083.69
      },
      {
        "index": 111,
        "startSec": 1084.24,
        "endSec": 1085.92
      },
      {
        "index": 112,
        "startSec": 1086.47,
        "endSec": 1092.45
      },
      {
        "index": 113,
        "startSec": 1093,
        "endSec": 1096.01
      },
      {
        "index": 114,
        "startSec": 1096.56,
        "endSec": 1099.04
      },
      {
        "index": 115,
        "startSec": 1099.59,
        "endSec": 1103.8
      },
      {
        "index": 116,
        "startSec": 1104.35,
        "endSec": 1107.94
      },
      {
        "index": 117,
        "startSec": 1108.49,
        "endSec": 1110.76
      },
      {
        "index": 118,
        "startSec": 1111.31,
        "endSec": 1117.11
      },
      {
        "index": 119,
        "startSec": 1117.66,
        "endSec": 1118.81
      },
      {
        "index": 120,
        "startSec": 1119.36,
        "endSec": 1132.89
      },
      {
        "index": 121,
        "startSec": 1133.44,
        "endSec": 1145.26
      },
      {
        "index": 122,
        "startSec": 1145.81,
        "endSec": 1177.84
      },
      {
        "index": 123,
        "startSec": 1178.39,
        "endSec": 1224.58
      },
      {
        "index": 124,
        "startSec": 1225.13,
        "endSec": 1240.41
      },
      {
        "index": 125,
        "startSec": 1240.96,
        "endSec": 1258.53
      },
      {
        "index": 126,
        "startSec": 1259.08,
        "endSec": 1264.69
      },
      {
        "index": 127,
        "startSec": 1265.24,
        "endSec": 1268.17
      },
      {
        "index": 128,
        "startSec": 1268.72,
        "endSec": 1270.67
      },
      {
        "index": 129,
        "startSec": 1271.22,
        "endSec": 1276.82
      },
      {
        "index": 130,
        "startSec": 1277.37,
        "endSec": 1281.62
      },
      {
        "index": 131,
        "startSec": 1282.17,
        "endSec": 1284.48
      },
      {
        "index": 132,
        "startSec": 1285.03,
        "endSec": 1342.14
      },
      {
        "index": 133,
        "startSec": 1342.69,
        "endSec": 1374.79
      },
      {
        "index": 134,
        "startSec": 1375.34,
        "endSec": 1422.14
      },
      {
        "index": 135,
        "startSec": 1422.69,
        "endSec": 1485.62
      },
      {
        "index": 136,
        "startSec": 1486.17,
        "endSec": 1501.98
      },
      {
        "index": 137,
        "startSec": 1502.53,
        "endSec": 1532.69
      },
      {
        "index": 138,
        "startSec": 1533.24,
        "endSec": 1571.83
      },
      {
        "index": 139,
        "startSec": 1572.38,
        "endSec": 1585.32
      },
      {
        "index": 140,
        "startSec": 1585.87,
        "endSec": 1587.1
      },
      {
        "index": 141,
        "startSec": 1587.65,
        "endSec": 1593.71
      },
      {
        "index": 142,
        "startSec": 1594.26,
        "endSec": 1596.56
      },
      {
        "index": 143,
        "startSec": 1597.11,
        "endSec": 1614.82
      },
      {
        "index": 144,
        "startSec": 1615.37,
        "endSec": 1620.43
      },
      {
        "index": 145,
        "startSec": 1620.98,
        "endSec": 1627.89
      },
      {
        "index": 146,
        "startSec": 1628.44,
        "endSec": 1660.46
      },
      {
        "index": 147,
        "startSec": 1661.01,
        "endSec": 1664.74
      },
      {
        "index": 148,
        "startSec": 1665.29,
        "endSec": 1667.51
      },
      {
        "index": 149,
        "startSec": 1668.06,
        "endSec": 1674.38
      },
      {
        "index": 150,
        "startSec": 1674.93,
        "endSec": 1679.32
      },
      {
        "index": 151,
        "startSec": 1679.87,
        "endSec": 1689.85
      },
      {
        "index": 152,
        "startSec": 1690.4,
        "endSec": 1727.24
      },
      {
        "index": 153,
        "startSec": 1727.79,
        "endSec": 1732.61
      },
      {
        "index": 154,
        "startSec": 1733.16,
        "endSec": 1748.49
      },
      {
        "index": 155,
        "startSec": 1749.04,
        "endSec": 1773.42
      },
      {
        "index": 156,
        "startSec": 1773.97,
        "endSec": 1791.9
      },
      {
        "index": 157,
        "startSec": 1792.45,
        "endSec": 1821.43
      },
      {
        "index": 158,
        "startSec": 1821.98,
        "endSec": 1851.93
      },
      {
        "index": 159,
        "startSec": 1852.48,
        "endSec": 1878.22
      },
      {
        "index": 160,
        "startSec": 1878.77,
        "endSec": 1935.87
      },
      {
        "index": 161,
        "startSec": 1936.42,
        "endSec": 1963.35
      },
      {
        "index": 162,
        "startSec": 1963.9,
        "endSec": 1979.18
      },
      {
        "index": 163,
        "startSec": 1979.73,
        "endSec": 1986.18
      }
    ]
  },
  "habit_loops_spaced_repetition:0": {
    "audioUrl": "/audio/reading/habit_loops_spaced_repetition/ch-00.mp3",
    "durationSec": 197,
    "voice": "helena",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 23.35
      },
      {
        "index": 1,
        "startSec": 23.9,
        "endSec": 44.84
      },
      {
        "index": 2,
        "startSec": 45.39,
        "endSec": 70.45
      },
      {
        "index": 3,
        "startSec": 71,
        "endSec": 98.7
      },
      {
        "index": 4,
        "startSec": 99.25,
        "endSec": 127.42
      },
      {
        "index": 5,
        "startSec": 127.97,
        "endSec": 151.56
      },
      {
        "index": 6,
        "startSec": 152.11,
        "endSec": 176.48
      },
      {
        "index": 7,
        "startSec": 177.03,
        "endSec": 197.22
      }
    ]
  },
  "jekyll_and_hyde:0": {
    "audioUrl": "/reading/jekyll_and_hyde/ch-00.m4a",
    "durationSec": 878,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 82.1
      },
      {
        "index": 1,
        "startSec": 82.65,
        "endSec": 160.68
      },
      {
        "index": 2,
        "startSec": 161.23,
        "endSec": 216.41
      },
      {
        "index": 3,
        "startSec": 216.96,
        "endSec": 270.89
      },
      {
        "index": 4,
        "startSec": 271.44,
        "endSec": 280.85
      },
      {
        "index": 5,
        "startSec": 281.4,
        "endSec": 292.18
      },
      {
        "index": 6,
        "startSec": 292.73,
        "endSec": 298.42
      },
      {
        "index": 7,
        "startSec": 298.97,
        "endSec": 585.94
      },
      {
        "index": 8,
        "startSec": 586.49,
        "endSec": 588.8
      },
      {
        "index": 9,
        "startSec": 589.35,
        "endSec": 629.72
      },
      {
        "index": 10,
        "startSec": 630.27,
        "endSec": 639.05
      },
      {
        "index": 11,
        "startSec": 639.6,
        "endSec": 648.77
      },
      {
        "index": 12,
        "startSec": 649.32,
        "endSec": 653.93
      },
      {
        "index": 13,
        "startSec": 654.48,
        "endSec": 691.54
      },
      {
        "index": 14,
        "startSec": 692.09,
        "endSec": 694.87
      },
      {
        "index": 15,
        "startSec": 695.42,
        "endSec": 733.08
      },
      {
        "index": 16,
        "startSec": 733.63,
        "endSec": 741.57
      },
      {
        "index": 17,
        "startSec": 742.12,
        "endSec": 745.05
      },
      {
        "index": 18,
        "startSec": 745.6,
        "endSec": 754.34
      },
      {
        "index": 19,
        "startSec": 754.89,
        "endSec": 761.51
      },
      {
        "index": 20,
        "startSec": 762.06,
        "endSec": 766.55
      },
      {
        "index": 21,
        "startSec": 767.1,
        "endSec": 804.4
      },
      {
        "index": 22,
        "startSec": 804.95,
        "endSec": 814.72
      },
      {
        "index": 23,
        "startSec": 815.27,
        "endSec": 820.77
      },
      {
        "index": 24,
        "startSec": 821.32,
        "endSec": 840.45
      },
      {
        "index": 25,
        "startSec": 841,
        "endSec": 856.89
      },
      {
        "index": 26,
        "startSec": 857.44,
        "endSec": 872.82
      },
      {
        "index": 27,
        "startSec": 873.37,
        "endSec": 877.72
      }
    ]
  },
  "jekyll_and_hyde:1": {
    "audioUrl": "/reading/jekyll_and_hyde/ch-01.m4a",
    "durationSec": 1142,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 137.72
      },
      {
        "index": 1,
        "startSec": 138.27,
        "endSec": 147.3
      },
      {
        "index": 2,
        "startSec": 147.85,
        "endSec": 166.14
      },
      {
        "index": 3,
        "startSec": 166.69,
        "endSec": 215.91
      },
      {
        "index": 4,
        "startSec": 216.46,
        "endSec": 224.07
      },
      {
        "index": 5,
        "startSec": 224.62,
        "endSec": 231.56
      },
      {
        "index": 6,
        "startSec": 232.11,
        "endSec": 240.92
      },
      {
        "index": 7,
        "startSec": 241.47,
        "endSec": 246.41
      },
      {
        "index": 8,
        "startSec": 246.96,
        "endSec": 276.34
      },
      {
        "index": 9,
        "startSec": 276.89,
        "endSec": 305.19
      },
      {
        "index": 10,
        "startSec": 305.74,
        "endSec": 310.59
      },
      {
        "index": 11,
        "startSec": 311.14,
        "endSec": 330.68
      },
      {
        "index": 12,
        "startSec": 331.23,
        "endSec": 493.29
      },
      {
        "index": 13,
        "startSec": 493.84,
        "endSec": 516.45
      },
      {
        "index": 14,
        "startSec": 517,
        "endSec": 521.54
      },
      {
        "index": 15,
        "startSec": 522.09,
        "endSec": 593.95
      },
      {
        "index": 16,
        "startSec": 594.5,
        "endSec": 626.71
      },
      {
        "index": 17,
        "startSec": 627.26,
        "endSec": 633.31
      },
      {
        "index": 18,
        "startSec": 633.86,
        "endSec": 647.11
      },
      {
        "index": 19,
        "startSec": 647.66,
        "endSec": 662.64
      },
      {
        "index": 20,
        "startSec": 663.19,
        "endSec": 676.41
      },
      {
        "index": 21,
        "startSec": 676.96,
        "endSec": 681.14
      },
      {
        "index": 22,
        "startSec": 681.69,
        "endSec": 684.91
      },
      {
        "index": 23,
        "startSec": 685.46,
        "endSec": 688.32
      },
      {
        "index": 24,
        "startSec": 688.87,
        "endSec": 705.96
      },
      {
        "index": 25,
        "startSec": 706.51,
        "endSec": 715.97
      },
      {
        "index": 26,
        "startSec": 716.52,
        "endSec": 727.46
      },
      {
        "index": 27,
        "startSec": 728.01,
        "endSec": 731.66
      },
      {
        "index": 28,
        "startSec": 732.21,
        "endSec": 734.47
      },
      {
        "index": 29,
        "startSec": 735.02,
        "endSec": 736.36
      },
      {
        "index": 30,
        "startSec": 736.91,
        "endSec": 739.89
      },
      {
        "index": 31,
        "startSec": 740.44,
        "endSec": 745.74
      },
      {
        "index": 32,
        "startSec": 746.29,
        "endSec": 749.15
      },
      {
        "index": 33,
        "startSec": 749.7,
        "endSec": 756.08
      },
      {
        "index": 34,
        "startSec": 756.63,
        "endSec": 760.98
      },
      {
        "index": 35,
        "startSec": 761.53,
        "endSec": 771.54
      },
      {
        "index": 36,
        "startSec": 772.09,
        "endSec": 862.62
      },
      {
        "index": 37,
        "startSec": 863.17,
        "endSec": 904.07
      },
      {
        "index": 38,
        "startSec": 904.62,
        "endSec": 907.72
      },
      {
        "index": 39,
        "startSec": 908.27,
        "endSec": 930.73
      },
      {
        "index": 40,
        "startSec": 931.28,
        "endSec": 976.43
      },
      {
        "index": 41,
        "startSec": 976.98,
        "endSec": 984.64
      },
      {
        "index": 42,
        "startSec": 985.19,
        "endSec": 990.01
      },
      {
        "index": 43,
        "startSec": 990.56,
        "endSec": 997.69
      },
      {
        "index": 44,
        "startSec": 998.24,
        "endSec": 1004.1
      },
      {
        "index": 45,
        "startSec": 1004.65,
        "endSec": 1008.18
      },
      {
        "index": 46,
        "startSec": 1008.73,
        "endSec": 1019.55
      },
      {
        "index": 47,
        "startSec": 1020.1,
        "endSec": 1021.95
      },
      {
        "index": 48,
        "startSec": 1022.5,
        "endSec": 1024.04
      },
      {
        "index": 49,
        "startSec": 1024.59,
        "endSec": 1142.32
      }
    ]
  },
  "jekyll_and_hyde:2": {
    "audioUrl": "/reading/jekyll_and_hyde/ch-02.m4a",
    "durationSec": 296,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 69.46
      },
      {
        "index": 1,
        "startSec": 70.01,
        "endSec": 75.67
      },
      {
        "index": 2,
        "startSec": 76.22,
        "endSec": 113.21
      },
      {
        "index": 3,
        "startSec": 113.76,
        "endSec": 119.66
      },
      {
        "index": 4,
        "startSec": 120.21,
        "endSec": 129.55
      },
      {
        "index": 5,
        "startSec": 130.1,
        "endSec": 135.88
      },
      {
        "index": 6,
        "startSec": 136.43,
        "endSec": 149.3
      },
      {
        "index": 7,
        "startSec": 149.85,
        "endSec": 152.87
      },
      {
        "index": 8,
        "startSec": 153.42,
        "endSec": 172.07
      },
      {
        "index": 9,
        "startSec": 172.62,
        "endSec": 183.09
      },
      {
        "index": 10,
        "startSec": 183.64,
        "endSec": 227.61
      },
      {
        "index": 11,
        "startSec": 228.16,
        "endSec": 231.38
      },
      {
        "index": 12,
        "startSec": 231.93,
        "endSec": 237.23
      },
      {
        "index": 13,
        "startSec": 237.78,
        "endSec": 273.21
      },
      {
        "index": 14,
        "startSec": 273.76,
        "endSec": 277.26
      },
      {
        "index": 15,
        "startSec": 277.81,
        "endSec": 289.24
      },
      {
        "index": 16,
        "startSec": 289.79,
        "endSec": 295.77
      }
    ]
  },
  "jekyll_and_hyde:3": {
    "audioUrl": "/reading/jekyll_and_hyde/ch-03.m4a",
    "durationSec": 611,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 166.31
      },
      {
        "index": 1,
        "startSec": 166.86,
        "endSec": 192.52
      },
      {
        "index": 2,
        "startSec": 193.07,
        "endSec": 224.56
      },
      {
        "index": 3,
        "startSec": 225.11,
        "endSec": 232.09
      },
      {
        "index": 4,
        "startSec": 232.64,
        "endSec": 251.65
      },
      {
        "index": 5,
        "startSec": 252.2,
        "endSec": 269.27
      },
      {
        "index": 6,
        "startSec": 269.82,
        "endSec": 273.88
      },
      {
        "index": 7,
        "startSec": 274.43,
        "endSec": 280.84
      },
      {
        "index": 8,
        "startSec": 281.39,
        "endSec": 290.37
      },
      {
        "index": 9,
        "startSec": 290.92,
        "endSec": 372.93
      },
      {
        "index": 10,
        "startSec": 373.48,
        "endSec": 414.26
      },
      {
        "index": 11,
        "startSec": 414.81,
        "endSec": 448.7
      },
      {
        "index": 12,
        "startSec": 449.25,
        "endSec": 464.03
      },
      {
        "index": 13,
        "startSec": 464.58,
        "endSec": 473.01
      },
      {
        "index": 14,
        "startSec": 473.56,
        "endSec": 486.06
      },
      {
        "index": 15,
        "startSec": 486.61,
        "endSec": 562.43
      },
      {
        "index": 16,
        "startSec": 562.98,
        "endSec": 581.72
      },
      {
        "index": 17,
        "startSec": 582.27,
        "endSec": 611.12
      }
    ]
  },
  "jekyll_and_hyde:4": {
    "audioUrl": "/reading/jekyll_and_hyde/ch-04.m4a",
    "durationSec": 625,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 106.23
      },
      {
        "index": 1,
        "startSec": 106.78,
        "endSec": 112.69
      },
      {
        "index": 2,
        "startSec": 113.24,
        "endSec": 119.02
      },
      {
        "index": 3,
        "startSec": 119.57,
        "endSec": 129.99
      },
      {
        "index": 4,
        "startSec": 130.54,
        "endSec": 154.68
      },
      {
        "index": 5,
        "startSec": 155.23,
        "endSec": 169.56
      },
      {
        "index": 6,
        "startSec": 170.11,
        "endSec": 195.36
      },
      {
        "index": 7,
        "startSec": 195.91,
        "endSec": 200.73
      },
      {
        "index": 8,
        "startSec": 201.28,
        "endSec": 213.43
      },
      {
        "index": 9,
        "startSec": 213.98,
        "endSec": 225.76
      },
      {
        "index": 10,
        "startSec": 226.31,
        "endSec": 258.28
      },
      {
        "index": 11,
        "startSec": 258.83,
        "endSec": 260.73
      },
      {
        "index": 12,
        "startSec": 261.28,
        "endSec": 269.25
      },
      {
        "index": 13,
        "startSec": 269.8,
        "endSec": 273.02
      },
      {
        "index": 14,
        "startSec": 273.57,
        "endSec": 280.34
      },
      {
        "index": 15,
        "startSec": 280.89,
        "endSec": 291.86
      },
      {
        "index": 16,
        "startSec": 292.41,
        "endSec": 297.91
      },
      {
        "index": 17,
        "startSec": 298.46,
        "endSec": 304.6
      },
      {
        "index": 18,
        "startSec": 305.15,
        "endSec": 318.81
      },
      {
        "index": 19,
        "startSec": 319.36,
        "endSec": 337.58
      },
      {
        "index": 20,
        "startSec": 338.13,
        "endSec": 392.51
      },
      {
        "index": 21,
        "startSec": 393.06,
        "endSec": 498.51
      },
      {
        "index": 22,
        "startSec": 499.06,
        "endSec": 502.4
      },
      {
        "index": 23,
        "startSec": 502.95,
        "endSec": 511.01
      },
      {
        "index": 24,
        "startSec": 511.56,
        "endSec": 529.66
      },
      {
        "index": 25,
        "startSec": 530.21,
        "endSec": 541.42
      },
      {
        "index": 26,
        "startSec": 541.97,
        "endSec": 545.55
      },
      {
        "index": 27,
        "startSec": 546.1,
        "endSec": 548.64
      },
      {
        "index": 28,
        "startSec": 549.19,
        "endSec": 556.13
      },
      {
        "index": 29,
        "startSec": 556.68,
        "endSec": 560.69
      },
      {
        "index": 30,
        "startSec": 561.24,
        "endSec": 575.86
      },
      {
        "index": 31,
        "startSec": 576.41,
        "endSec": 583.87
      },
      {
        "index": 32,
        "startSec": 584.42,
        "endSec": 593.76
      },
      {
        "index": 33,
        "startSec": 594.31,
        "endSec": 596.49
      },
      {
        "index": 34,
        "startSec": 597.04,
        "endSec": 601.15
      },
      {
        "index": 35,
        "startSec": 601.7,
        "endSec": 604.84
      },
      {
        "index": 36,
        "startSec": 605.39,
        "endSec": 608.68
      },
      {
        "index": 37,
        "startSec": 609.23,
        "endSec": 625
      }
    ]
  },
  "jekyll_and_hyde:5": {
    "audioUrl": "/reading/jekyll_and_hyde/ch-05.m4a",
    "durationSec": 569,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 93.7
      },
      {
        "index": 1,
        "startSec": 94.25,
        "endSec": 138.58
      },
      {
        "index": 2,
        "startSec": 139.13,
        "endSec": 200.14
      },
      {
        "index": 3,
        "startSec": 200.69,
        "endSec": 218.5
      },
      {
        "index": 4,
        "startSec": 219.05,
        "endSec": 223.3
      },
      {
        "index": 5,
        "startSec": 223.85,
        "endSec": 240.63
      },
      {
        "index": 6,
        "startSec": 241.18,
        "endSec": 257.91
      },
      {
        "index": 7,
        "startSec": 258.46,
        "endSec": 262.35
      },
      {
        "index": 8,
        "startSec": 262.9,
        "endSec": 265.08
      },
      {
        "index": 9,
        "startSec": 265.63,
        "endSec": 292.18
      },
      {
        "index": 10,
        "startSec": 292.73,
        "endSec": 386.71
      },
      {
        "index": 11,
        "startSec": 387.26,
        "endSec": 496.38
      },
      {
        "index": 12,
        "startSec": 496.93,
        "endSec": 569.07
      }
    ]
  },
  "jekyll_and_hyde:6": {
    "audioUrl": "/reading/jekyll_and_hyde/ch-06.m4a",
    "durationSec": 210,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 13.7
      },
      {
        "index": 1,
        "startSec": 14.25,
        "endSec": 22.82
      },
      {
        "index": 2,
        "startSec": 23.37,
        "endSec": 30.98
      },
      {
        "index": 3,
        "startSec": 31.53,
        "endSec": 47.3
      },
      {
        "index": 4,
        "startSec": 47.85,
        "endSec": 65.66
      },
      {
        "index": 5,
        "startSec": 66.21,
        "endSec": 89.78
      },
      {
        "index": 6,
        "startSec": 90.33,
        "endSec": 95.11
      },
      {
        "index": 7,
        "startSec": 95.66,
        "endSec": 102.88
      },
      {
        "index": 8,
        "startSec": 103.43,
        "endSec": 119.9
      },
      {
        "index": 9,
        "startSec": 120.45,
        "endSec": 141.74
      },
      {
        "index": 10,
        "startSec": 142.29,
        "endSec": 150.59
      },
      {
        "index": 11,
        "startSec": 151.14,
        "endSec": 199.36
      },
      {
        "index": 12,
        "startSec": 199.91,
        "endSec": 203.65
      },
      {
        "index": 13,
        "startSec": 204.2,
        "endSec": 210.42
      }
    ]
  },
  "jekyll_and_hyde:7": {
    "audioUrl": "/reading/jekyll_and_hyde/ch-07.m4a",
    "durationSec": 1661,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 7.73
      },
      {
        "index": 1,
        "startSec": 8.28,
        "endSec": 16.7
      },
      {
        "index": 2,
        "startSec": 17.25,
        "endSec": 21.12
      },
      {
        "index": 3,
        "startSec": 21.67,
        "endSec": 30.29
      },
      {
        "index": 4,
        "startSec": 30.84,
        "endSec": 46.78
      },
      {
        "index": 5,
        "startSec": 47.33,
        "endSec": 53.11
      },
      {
        "index": 6,
        "startSec": 53.66,
        "endSec": 61.85
      },
      {
        "index": 7,
        "startSec": 62.4,
        "endSec": 85.42
      },
      {
        "index": 8,
        "startSec": 85.97,
        "endSec": 95.47
      },
      {
        "index": 9,
        "startSec": 96.02,
        "endSec": 99.65
      },
      {
        "index": 10,
        "startSec": 100.2,
        "endSec": 111.1
      },
      {
        "index": 11,
        "startSec": 111.65,
        "endSec": 118.18
      },
      {
        "index": 12,
        "startSec": 118.73,
        "endSec": 135.75
      },
      {
        "index": 13,
        "startSec": 136.3,
        "endSec": 216.99
      },
      {
        "index": 14,
        "startSec": 217.54,
        "endSec": 222.92
      },
      {
        "index": 15,
        "startSec": 223.47,
        "endSec": 226.09
      },
      {
        "index": 16,
        "startSec": 226.64,
        "endSec": 235.42
      },
      {
        "index": 17,
        "startSec": 235.97,
        "endSec": 239.48
      },
      {
        "index": 18,
        "startSec": 240.03,
        "endSec": 266.57
      },
      {
        "index": 19,
        "startSec": 267.12,
        "endSec": 277.23
      },
      {
        "index": 20,
        "startSec": 277.78,
        "endSec": 279.96
      },
      {
        "index": 21,
        "startSec": 280.51,
        "endSec": 287.86
      },
      {
        "index": 22,
        "startSec": 288.41,
        "endSec": 323.67
      },
      {
        "index": 23,
        "startSec": 324.22,
        "endSec": 337.2
      },
      {
        "index": 24,
        "startSec": 337.75,
        "endSec": 375.48
      },
      {
        "index": 25,
        "startSec": 376.03,
        "endSec": 385.37
      },
      {
        "index": 26,
        "startSec": 385.92,
        "endSec": 391.7
      },
      {
        "index": 27,
        "startSec": 392.25,
        "endSec": 408.36
      },
      {
        "index": 28,
        "startSec": 408.91,
        "endSec": 414.48
      },
      {
        "index": 29,
        "startSec": 415.03,
        "endSec": 420.81
      },
      {
        "index": 30,
        "startSec": 421.36,
        "endSec": 445.99
      },
      {
        "index": 31,
        "startSec": 446.54,
        "endSec": 467.59
      },
      {
        "index": 32,
        "startSec": 468.14,
        "endSec": 532.63
      },
      {
        "index": 33,
        "startSec": 533.18,
        "endSec": 536.64
      },
      {
        "index": 34,
        "startSec": 537.19,
        "endSec": 587.85
      },
      {
        "index": 35,
        "startSec": 588.4,
        "endSec": 594.07
      },
      {
        "index": 36,
        "startSec": 594.62,
        "endSec": 601.39
      },
      {
        "index": 37,
        "startSec": 601.94,
        "endSec": 606.91
      },
      {
        "index": 38,
        "startSec": 607.46,
        "endSec": 618.24
      },
      {
        "index": 39,
        "startSec": 618.79,
        "endSec": 622.25
      },
      {
        "index": 40,
        "startSec": 622.8,
        "endSec": 669.89
      },
      {
        "index": 41,
        "startSec": 670.44,
        "endSec": 715.82
      },
      {
        "index": 42,
        "startSec": 716.37,
        "endSec": 764.11
      },
      {
        "index": 43,
        "startSec": 764.66,
        "endSec": 784.75
      },
      {
        "index": 44,
        "startSec": 785.3,
        "endSec": 788.52
      },
      {
        "index": 45,
        "startSec": 789.07,
        "endSec": 794.01
      },
      {
        "index": 46,
        "startSec": 794.56,
        "endSec": 798.55
      },
      {
        "index": 47,
        "startSec": 799.1,
        "endSec": 807.6
      },
      {
        "index": 48,
        "startSec": 808.15,
        "endSec": 814.32
      },
      {
        "index": 49,
        "startSec": 814.87,
        "endSec": 828
      },
      {
        "index": 50,
        "startSec": 828.55,
        "endSec": 832.08
      },
      {
        "index": 51,
        "startSec": 832.63,
        "endSec": 845.69
      },
      {
        "index": 52,
        "startSec": 846.24,
        "endSec": 879.82
      },
      {
        "index": 53,
        "startSec": 880.37,
        "endSec": 883.83
      },
      {
        "index": 54,
        "startSec": 884.38,
        "endSec": 899.64
      },
      {
        "index": 55,
        "startSec": 900.19,
        "endSec": 904.85
      },
      {
        "index": 56,
        "startSec": 905.4,
        "endSec": 928.25
      },
      {
        "index": 57,
        "startSec": 928.8,
        "endSec": 952.85
      },
      {
        "index": 58,
        "startSec": 953.4,
        "endSec": 957.29
      },
      {
        "index": 59,
        "startSec": 957.84,
        "endSec": 994.06
      },
      {
        "index": 60,
        "startSec": 994.61,
        "endSec": 1035.27
      },
      {
        "index": 61,
        "startSec": 1035.82,
        "endSec": 1040.07
      },
      {
        "index": 62,
        "startSec": 1040.62,
        "endSec": 1056.27
      },
      {
        "index": 63,
        "startSec": 1056.82,
        "endSec": 1061.28
      },
      {
        "index": 64,
        "startSec": 1061.83,
        "endSec": 1067.21
      },
      {
        "index": 65,
        "startSec": 1067.76,
        "endSec": 1076.3
      },
      {
        "index": 66,
        "startSec": 1076.85,
        "endSec": 1095.31
      },
      {
        "index": 67,
        "startSec": 1095.86,
        "endSec": 1117.2
      },
      {
        "index": 68,
        "startSec": 1117.75,
        "endSec": 1121.61
      },
      {
        "index": 69,
        "startSec": 1122.16,
        "endSec": 1128.38
      },
      {
        "index": 70,
        "startSec": 1128.93,
        "endSec": 1161.55
      },
      {
        "index": 71,
        "startSec": 1162.1,
        "endSec": 1201.99
      },
      {
        "index": 72,
        "startSec": 1202.54,
        "endSec": 1235.92
      },
      {
        "index": 73,
        "startSec": 1236.47,
        "endSec": 1247.25
      },
      {
        "index": 74,
        "startSec": 1247.8,
        "endSec": 1313.97
      },
      {
        "index": 75,
        "startSec": 1314.52,
        "endSec": 1321.98
      },
      {
        "index": 76,
        "startSec": 1322.53,
        "endSec": 1336.24
      },
      {
        "index": 77,
        "startSec": 1336.79,
        "endSec": 1340.17
      },
      {
        "index": 78,
        "startSec": 1340.72,
        "endSec": 1348.02
      },
      {
        "index": 79,
        "startSec": 1348.57,
        "endSec": 1360.91
      },
      {
        "index": 80,
        "startSec": 1361.46,
        "endSec": 1385.03
      },
      {
        "index": 81,
        "startSec": 1385.58,
        "endSec": 1394.99
      },
      {
        "index": 82,
        "startSec": 1395.54,
        "endSec": 1421.32
      },
      {
        "index": 83,
        "startSec": 1421.87,
        "endSec": 1447.17
      },
      {
        "index": 84,
        "startSec": 1447.72,
        "endSec": 1451.82
      },
      {
        "index": 85,
        "startSec": 1452.37,
        "endSec": 1467.04
      },
      {
        "index": 86,
        "startSec": 1467.59,
        "endSec": 1469.85
      },
      {
        "index": 87,
        "startSec": 1470.4,
        "endSec": 1519.38
      },
      {
        "index": 88,
        "startSec": 1519.93,
        "endSec": 1531.74
      },
      {
        "index": 89,
        "startSec": 1532.29,
        "endSec": 1566.59
      },
      {
        "index": 90,
        "startSec": 1567.14,
        "endSec": 1569.35
      },
      {
        "index": 91,
        "startSec": 1569.9,
        "endSec": 1579.91
      },
      {
        "index": 92,
        "startSec": 1580.46,
        "endSec": 1611.11
      },
      {
        "index": 93,
        "startSec": 1611.66,
        "endSec": 1614.64
      },
      {
        "index": 94,
        "startSec": 1615.19,
        "endSec": 1616.73
      },
      {
        "index": 95,
        "startSec": 1617.28,
        "endSec": 1619.85
      },
      {
        "index": 96,
        "startSec": 1620.4,
        "endSec": 1627.17
      },
      {
        "index": 97,
        "startSec": 1627.72,
        "endSec": 1645.7
      },
      {
        "index": 98,
        "startSec": 1646.25,
        "endSec": 1661.23
      }
    ]
  },
  "jekyll_and_hyde:8": {
    "audioUrl": "/reading/jekyll_and_hyde/ch-08.m4a",
    "durationSec": 1056,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 34.49
      },
      {
        "index": 1,
        "startSec": 35.04,
        "endSec": 37.3
      },
      {
        "index": 2,
        "startSec": 37.85,
        "endSec": 81.51
      },
      {
        "index": 3,
        "startSec": 82.06,
        "endSec": 146.84
      },
      {
        "index": 4,
        "startSec": 147.39,
        "endSec": 210.97
      },
      {
        "index": 5,
        "startSec": 211.52,
        "endSec": 241.18
      },
      {
        "index": 6,
        "startSec": 241.73,
        "endSec": 242.79
      },
      {
        "index": 7,
        "startSec": 243.34,
        "endSec": 244.04
      },
      {
        "index": 8,
        "startSec": 244.59,
        "endSec": 274.45
      },
      {
        "index": 9,
        "startSec": 275,
        "endSec": 352.86
      },
      {
        "index": 10,
        "startSec": 353.41,
        "endSec": 477.26
      },
      {
        "index": 11,
        "startSec": 477.81,
        "endSec": 488.95
      },
      {
        "index": 12,
        "startSec": 489.5,
        "endSec": 492.19
      },
      {
        "index": 13,
        "startSec": 492.74,
        "endSec": 513.31
      },
      {
        "index": 14,
        "startSec": 513.86,
        "endSec": 577.12
      },
      {
        "index": 15,
        "startSec": 577.67,
        "endSec": 644.61
      },
      {
        "index": 16,
        "startSec": 645.16,
        "endSec": 658.17
      },
      {
        "index": 17,
        "startSec": 658.72,
        "endSec": 667.94
      },
      {
        "index": 18,
        "startSec": 668.49,
        "endSec": 699.98
      },
      {
        "index": 19,
        "startSec": 700.53,
        "endSec": 733.43
      },
      {
        "index": 20,
        "startSec": 733.98,
        "endSec": 740.37
      },
      {
        "index": 21,
        "startSec": 740.92,
        "endSec": 749.18
      },
      {
        "index": 22,
        "startSec": 749.73,
        "endSec": 764.51
      },
      {
        "index": 23,
        "startSec": 765.06,
        "endSec": 767.2
      },
      {
        "index": 24,
        "startSec": 767.75,
        "endSec": 789.37
      },
      {
        "index": 25,
        "startSec": 789.92,
        "endSec": 794.27
      },
      {
        "index": 26,
        "startSec": 794.82,
        "endSec": 839.36
      },
      {
        "index": 27,
        "startSec": 839.91,
        "endSec": 893.58
      },
      {
        "index": 28,
        "startSec": 894.13,
        "endSec": 914.39
      },
      {
        "index": 29,
        "startSec": 914.94,
        "endSec": 936.56
      },
      {
        "index": 30,
        "startSec": 937.11,
        "endSec": 971.22
      },
      {
        "index": 31,
        "startSec": 971.77,
        "endSec": 990.87
      },
      {
        "index": 32,
        "startSec": 991.42,
        "endSec": 1054.11
      },
      {
        "index": 33,
        "startSec": 1054.66,
        "endSec": 1055.79
      }
    ]
  },
  "jekyll_and_hyde:9": {
    "audioUrl": "/reading/jekyll_and_hyde/ch-09.m4a",
    "durationSec": 2585,
    "voice": "draco",
    "provider": "deepgram",
    "storage": "cdn",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 256.87
      },
      {
        "index": 1,
        "startSec": 257.42,
        "endSec": 344.59
      },
      {
        "index": 2,
        "startSec": 345.14,
        "endSec": 402.96
      },
      {
        "index": 3,
        "startSec": 403.51,
        "endSec": 472.25
      },
      {
        "index": 4,
        "startSec": 472.8,
        "endSec": 529.97
      },
      {
        "index": 5,
        "startSec": 530.52,
        "endSec": 640.76
      },
      {
        "index": 6,
        "startSec": 641.31,
        "endSec": 674.05
      },
      {
        "index": 7,
        "startSec": 674.6,
        "endSec": 743.22
      },
      {
        "index": 8,
        "startSec": 743.77,
        "endSec": 841.26
      },
      {
        "index": 9,
        "startSec": 841.81,
        "endSec": 898.47
      },
      {
        "index": 10,
        "startSec": 899.02,
        "endSec": 967.95
      },
      {
        "index": 11,
        "startSec": 968.5,
        "endSec": 991.16
      },
      {
        "index": 12,
        "startSec": 991.71,
        "endSec": 1073.89
      },
      {
        "index": 13,
        "startSec": 1074.44,
        "endSec": 1177.33
      },
      {
        "index": 14,
        "startSec": 1177.88,
        "endSec": 1286.73
      },
      {
        "index": 15,
        "startSec": 1287.28,
        "endSec": 1379.06
      },
      {
        "index": 16,
        "startSec": 1379.61,
        "endSec": 1449.62
      },
      {
        "index": 17,
        "startSec": 1450.17,
        "endSec": 1528.58
      },
      {
        "index": 18,
        "startSec": 1529.13,
        "endSec": 1681.71
      },
      {
        "index": 19,
        "startSec": 1682.26,
        "endSec": 1714.4
      },
      {
        "index": 20,
        "startSec": 1714.95,
        "endSec": 1775.45
      },
      {
        "index": 21,
        "startSec": 1776,
        "endSec": 1894.57
      },
      {
        "index": 22,
        "startSec": 1895.12,
        "endSec": 1967.94
      },
      {
        "index": 23,
        "startSec": 1968.49,
        "endSec": 2119.12
      },
      {
        "index": 24,
        "startSec": 2119.67,
        "endSec": 2183.3
      },
      {
        "index": 25,
        "startSec": 2183.85,
        "endSec": 2410.69
      },
      {
        "index": 26,
        "startSec": 2411.24,
        "endSec": 2482.07
      },
      {
        "index": 27,
        "startSec": 2482.62,
        "endSec": 2584.82
      }
    ]
  },
  "juha_funny_tales_a1:0": {
    "audioUrl": "/audio/reading/juha_funny_tales_a1/ch-00.mp3",
    "durationSec": 55,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 11.17
      },
      {
        "index": 1,
        "startSec": 11.72,
        "endSec": 25.89
      },
      {
        "index": 2,
        "startSec": 26.44,
        "endSec": 37.07
      },
      {
        "index": 3,
        "startSec": 37.62,
        "endSec": 54.65
      }
    ]
  },
  "juha_funny_tales_a1:1": {
    "audioUrl": "/audio/reading/juha_funny_tales_a1/ch-01.mp3",
    "durationSec": 62,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 12.02
      },
      {
        "index": 1,
        "startSec": 12.57,
        "endSec": 26.49
      },
      {
        "index": 2,
        "startSec": 27.04,
        "endSec": 41.69
      },
      {
        "index": 3,
        "startSec": 42.24,
        "endSec": 62.44
      }
    ]
  },
  "juha_funny_tales_a1:2": {
    "audioUrl": "/audio/reading/juha_funny_tales_a1/ch-02.mp3",
    "durationSec": 67,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 14.19
      },
      {
        "index": 1,
        "startSec": 14.74,
        "endSec": 28.79
      },
      {
        "index": 2,
        "startSec": 29.34,
        "endSec": 44.14
      },
      {
        "index": 3,
        "startSec": 44.69,
        "endSec": 66.83
      }
    ]
  },
  "juha_funny_tales_a1:3": {
    "audioUrl": "/audio/reading/juha_funny_tales_a1/ch-03.mp3",
    "durationSec": 63,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 13.05
      },
      {
        "index": 1,
        "startSec": 13.6,
        "endSec": 27.79
      },
      {
        "index": 2,
        "startSec": 28.34,
        "endSec": 42.23
      },
      {
        "index": 3,
        "startSec": 42.78,
        "endSec": 63.33
      }
    ]
  },
  "juha_funny_tales_a1:4": {
    "audioUrl": "/audio/reading/juha_funny_tales_a1/ch-04.mp3",
    "durationSec": 59,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 14.36
      },
      {
        "index": 1,
        "startSec": 14.91,
        "endSec": 26.45
      },
      {
        "index": 2,
        "startSec": 27,
        "endSec": 41.1
      },
      {
        "index": 3,
        "startSec": 41.65,
        "endSec": 58.56
      }
    ]
  },
  "juha_funny_tales_a1:5": {
    "audioUrl": "/audio/reading/juha_funny_tales_a1/ch-05.mp3",
    "durationSec": 61,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 12.1
      },
      {
        "index": 1,
        "startSec": 12.65,
        "endSec": 24.12
      },
      {
        "index": 2,
        "startSec": 24.67,
        "endSec": 42.67
      },
      {
        "index": 3,
        "startSec": 43.22,
        "endSec": 61.16
      }
    ]
  },
  "lexical_approach_chunks:0": {
    "audioUrl": "/audio/reading/lexical_approach_chunks/ch-00.mp3",
    "durationSec": 199,
    "voice": "helena",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 24.02
      },
      {
        "index": 1,
        "startSec": 24.57,
        "endSec": 51.24
      },
      {
        "index": 2,
        "startSec": 51.79,
        "endSec": 76.09
      },
      {
        "index": 3,
        "startSec": 76.64,
        "endSec": 100.73
      },
      {
        "index": 4,
        "startSec": 101.28,
        "endSec": 130.77
      },
      {
        "index": 5,
        "startSec": 131.32,
        "endSec": 154.12
      },
      {
        "index": 6,
        "startSec": 154.67,
        "endSec": 176.03
      },
      {
        "index": 7,
        "startSec": 176.58,
        "endSec": 198.67
      }
    ]
  },
  "morning_coffee_cairo_a1:0": {
    "audioUrl": "/audio/reading/morning_coffee_cairo_a1/ch-00.mp3",
    "durationSec": 50,
    "voice": "thalia",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 12.65
      },
      {
        "index": 1,
        "startSec": 13.2,
        "endSec": 24.31
      },
      {
        "index": 2,
        "startSec": 24.86,
        "endSec": 37.06
      },
      {
        "index": 3,
        "startSec": 37.61,
        "endSec": 50.32
      }
    ]
  },
  "morning_coffee_cairo_a1:1": {
    "audioUrl": "/audio/reading/morning_coffee_cairo_a1/ch-01.mp3",
    "durationSec": 50,
    "voice": "thalia",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 12.28
      },
      {
        "index": 1,
        "startSec": 12.83,
        "endSec": 24.02
      },
      {
        "index": 2,
        "startSec": 24.57,
        "endSec": 36.74
      },
      {
        "index": 3,
        "startSec": 37.29,
        "endSec": 50.27
      }
    ]
  },
  "morning_coffee_cairo_a1:2": {
    "audioUrl": "/audio/reading/morning_coffee_cairo_a1/ch-02.mp3",
    "durationSec": 55,
    "voice": "thalia",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 13.17
      },
      {
        "index": 1,
        "startSec": 13.72,
        "endSec": 26.97
      },
      {
        "index": 2,
        "startSec": 27.52,
        "endSec": 40.55
      },
      {
        "index": 3,
        "startSec": 41.1,
        "endSec": 55.09
      }
    ]
  },
  "morning_coffee_cairo_a1:3": {
    "audioUrl": "/audio/reading/morning_coffee_cairo_a1/ch-03.mp3",
    "durationSec": 50,
    "voice": "thalia",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 13.32
      },
      {
        "index": 1,
        "startSec": 13.87,
        "endSec": 26.15
      },
      {
        "index": 2,
        "startSec": 26.7,
        "endSec": 37.7
      },
      {
        "index": 3,
        "startSec": 38.25,
        "endSec": 49.89
      }
    ]
  },
  "morning_coffee_cairo_a1:4": {
    "audioUrl": "/audio/reading/morning_coffee_cairo_a1/ch-04.mp3",
    "durationSec": 51,
    "voice": "thalia",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 12.03
      },
      {
        "index": 1,
        "startSec": 12.58,
        "endSec": 23.75
      },
      {
        "index": 2,
        "startSec": 24.3,
        "endSec": 37.35
      },
      {
        "index": 3,
        "startSec": 37.9,
        "endSec": 51.18
      }
    ]
  },
  "morning_coffee_cairo_a1:5": {
    "audioUrl": "/audio/reading/morning_coffee_cairo_a1/ch-05.mp3",
    "durationSec": 52,
    "voice": "thalia",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 13.56
      },
      {
        "index": 1,
        "startSec": 14.11,
        "endSec": 26.23
      },
      {
        "index": 2,
        "startSec": 26.78,
        "endSec": 39.66
      },
      {
        "index": 3,
        "startSec": 40.21,
        "endSec": 52.49
      }
    ]
  },
  "mystery_silver_clock_a2:0": {
    "audioUrl": "/audio/reading/mystery_silver_clock_a2/ch-00.mp3",
    "durationSec": 52,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 12.67
      },
      {
        "index": 1,
        "startSec": 13.22,
        "endSec": 27.43
      },
      {
        "index": 2,
        "startSec": 27.98,
        "endSec": 40.54
      },
      {
        "index": 3,
        "startSec": 41.09,
        "endSec": 52.25
      }
    ]
  },
  "mystery_silver_clock_a2:1": {
    "audioUrl": "/audio/reading/mystery_silver_clock_a2/ch-01.mp3",
    "durationSec": 48,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 13.56
      },
      {
        "index": 1,
        "startSec": 14.11,
        "endSec": 22.86
      },
      {
        "index": 2,
        "startSec": 23.41,
        "endSec": 34.43
      },
      {
        "index": 3,
        "startSec": 34.98,
        "endSec": 47.5
      }
    ]
  },
  "mystery_silver_clock_a2:2": {
    "audioUrl": "/audio/reading/mystery_silver_clock_a2/ch-02.mp3",
    "durationSec": 56,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 14.08
      },
      {
        "index": 1,
        "startSec": 14.63,
        "endSec": 26.35
      },
      {
        "index": 2,
        "startSec": 26.9,
        "endSec": 44.3
      },
      {
        "index": 3,
        "startSec": 44.85,
        "endSec": 56.19
      }
    ]
  },
  "mystery_silver_clock_a2:3": {
    "audioUrl": "/audio/reading/mystery_silver_clock_a2/ch-03.mp3",
    "durationSec": 47,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 11.87
      },
      {
        "index": 1,
        "startSec": 12.42,
        "endSec": 23.88
      },
      {
        "index": 2,
        "startSec": 24.43,
        "endSec": 34.38
      },
      {
        "index": 3,
        "startSec": 34.93,
        "endSec": 47.09
      }
    ]
  },
  "mystery_silver_clock_a2:4": {
    "audioUrl": "/audio/reading/mystery_silver_clock_a2/ch-04.mp3",
    "durationSec": 52,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 12.53
      },
      {
        "index": 1,
        "startSec": 13.08,
        "endSec": 24.98
      },
      {
        "index": 2,
        "startSec": 25.53,
        "endSec": 41.28
      },
      {
        "index": 3,
        "startSec": 41.83,
        "endSec": 51.57
      }
    ]
  },
  "mystery_silver_clock_a2:5": {
    "audioUrl": "/audio/reading/mystery_silver_clock_a2/ch-05.mp3",
    "durationSec": 52,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 13.87
      },
      {
        "index": 1,
        "startSec": 14.42,
        "endSec": 26.62
      },
      {
        "index": 2,
        "startSec": 27.17,
        "endSec": 40.84
      },
      {
        "index": 3,
        "startSec": 41.39,
        "endSec": 52.22
      }
    ]
  },
  "mystery_silver_clock_a2:6": {
    "audioUrl": "/audio/reading/mystery_silver_clock_a2/ch-06.mp3",
    "durationSec": 59,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 11.08
      },
      {
        "index": 1,
        "startSec": 11.63,
        "endSec": 26.13
      },
      {
        "index": 2,
        "startSec": 26.68,
        "endSec": 42.27
      },
      {
        "index": 3,
        "startSec": 42.82,
        "endSec": 59.25
      }
    ]
  },
  "mystery_silver_clock_a2:7": {
    "audioUrl": "/audio/reading/mystery_silver_clock_a2/ch-07.mp3",
    "durationSec": 56,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 14.73
      },
      {
        "index": 1,
        "startSec": 15.28,
        "endSec": 26.91
      },
      {
        "index": 2,
        "startSec": 27.46,
        "endSec": 42.56
      },
      {
        "index": 3,
        "startSec": 43.11,
        "endSec": 56.45
      }
    ]
  },
  "new_city_new_start_a1:0": {
    "audioUrl": "/audio/reading/new_city_new_start_a1/ch-00.mp3",
    "durationSec": 79,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 16.48
      },
      {
        "index": 1,
        "startSec": 17.03,
        "endSec": 32.47
      },
      {
        "index": 2,
        "startSec": 33.02,
        "endSec": 48.92
      },
      {
        "index": 3,
        "startSec": 49.47,
        "endSec": 63.48
      },
      {
        "index": 4,
        "startSec": 64.03,
        "endSec": 78.7
      }
    ]
  },
  "new_city_new_start_a1:1": {
    "audioUrl": "/audio/reading/new_city_new_start_a1/ch-01.mp3",
    "durationSec": 74,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 15.27
      },
      {
        "index": 1,
        "startSec": 15.82,
        "endSec": 28.91
      },
      {
        "index": 2,
        "startSec": 29.46,
        "endSec": 44.74
      },
      {
        "index": 3,
        "startSec": 45.29,
        "endSec": 58.78
      },
      {
        "index": 4,
        "startSec": 59.33,
        "endSec": 74.21
      }
    ]
  },
  "new_city_new_start_a1:2": {
    "audioUrl": "/audio/reading/new_city_new_start_a1/ch-02.mp3",
    "durationSec": 69,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 13.16
      },
      {
        "index": 1,
        "startSec": 13.71,
        "endSec": 26.19
      },
      {
        "index": 2,
        "startSec": 26.74,
        "endSec": 41.97
      },
      {
        "index": 3,
        "startSec": 42.52,
        "endSec": 55.14
      },
      {
        "index": 4,
        "startSec": 55.69,
        "endSec": 69.09
      }
    ]
  },
  "new_city_new_start_a1:3": {
    "audioUrl": "/audio/reading/new_city_new_start_a1/ch-03.mp3",
    "durationSec": 72,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 12.72
      },
      {
        "index": 1,
        "startSec": 13.27,
        "endSec": 28.77
      },
      {
        "index": 2,
        "startSec": 29.32,
        "endSec": 42.49
      },
      {
        "index": 3,
        "startSec": 43.04,
        "endSec": 57.59
      },
      {
        "index": 4,
        "startSec": 58.14,
        "endSec": 71.69
      }
    ]
  },
  "new_city_new_start_a1:4": {
    "audioUrl": "/audio/reading/new_city_new_start_a1/ch-04.mp3",
    "durationSec": 75,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 14.33
      },
      {
        "index": 1,
        "startSec": 14.88,
        "endSec": 31.27
      },
      {
        "index": 2,
        "startSec": 31.82,
        "endSec": 47.33
      },
      {
        "index": 3,
        "startSec": 47.88,
        "endSec": 62.13
      },
      {
        "index": 4,
        "startSec": 62.68,
        "endSec": 74.74
      }
    ]
  },
  "new_city_new_start_a1:5": {
    "audioUrl": "/audio/reading/new_city_new_start_a1/ch-05.mp3",
    "durationSec": 69,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 13.41
      },
      {
        "index": 1,
        "startSec": 13.96,
        "endSec": 28.14
      },
      {
        "index": 2,
        "startSec": 28.69,
        "endSec": 43.45
      },
      {
        "index": 3,
        "startSec": 44,
        "endSec": 57.26
      },
      {
        "index": 4,
        "startSec": 57.81,
        "endSec": 68.68
      }
    ]
  },
  "new_city_new_start_a1:6": {
    "audioUrl": "/audio/reading/new_city_new_start_a1/ch-06.mp3",
    "durationSec": 69,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 15.58
      },
      {
        "index": 1,
        "startSec": 16.13,
        "endSec": 30.03
      },
      {
        "index": 2,
        "startSec": 30.58,
        "endSec": 43.71
      },
      {
        "index": 3,
        "startSec": 44.26,
        "endSec": 55.39
      },
      {
        "index": 4,
        "startSec": 55.94,
        "endSec": 69.49
      }
    ]
  },
  "new_city_new_start_a1:7": {
    "audioUrl": "/audio/reading/new_city_new_start_a1/ch-07.mp3",
    "durationSec": 67,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 14.06
      },
      {
        "index": 1,
        "startSec": 14.61,
        "endSec": 29.14
      },
      {
        "index": 2,
        "startSec": 29.69,
        "endSec": 43.95
      },
      {
        "index": 3,
        "startSec": 44.5,
        "endSec": 56.08
      },
      {
        "index": 4,
        "startSec": 56.63,
        "endSec": 67.36
      }
    ]
  },
  "new_city_new_start_a1:8": {
    "audioUrl": "/audio/reading/new_city_new_start_a1/ch-08.mp3",
    "durationSec": 68,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 15.81
      },
      {
        "index": 1,
        "startSec": 16.36,
        "endSec": 29.6
      },
      {
        "index": 2,
        "startSec": 30.15,
        "endSec": 42.05
      },
      {
        "index": 3,
        "startSec": 42.6,
        "endSec": 54.01
      },
      {
        "index": 4,
        "startSec": 54.56,
        "endSec": 67.79
      }
    ]
  },
  "new_city_new_start_a1:9": {
    "audioUrl": "/audio/reading/new_city_new_start_a1/ch-09.mp3",
    "durationSec": 70,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 14.56
      },
      {
        "index": 1,
        "startSec": 15.11,
        "endSec": 28.01
      },
      {
        "index": 2,
        "startSec": 28.56,
        "endSec": 43.53
      },
      {
        "index": 3,
        "startSec": 44.08,
        "endSec": 57.79
      },
      {
        "index": 4,
        "startSec": 58.34,
        "endSec": 69.95
      }
    ]
  },
  "new_city_new_start_a1:10": {
    "audioUrl": "/audio/reading/new_city_new_start_a1/ch-10.mp3",
    "durationSec": 70,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 12.43
      },
      {
        "index": 1,
        "startSec": 12.98,
        "endSec": 26.9
      },
      {
        "index": 2,
        "startSec": 27.45,
        "endSec": 45.93
      },
      {
        "index": 3,
        "startSec": 46.48,
        "endSec": 57.17
      },
      {
        "index": 4,
        "startSec": 57.72,
        "endSec": 69.51
      }
    ]
  },
  "new_city_new_start_a1:11": {
    "audioUrl": "/audio/reading/new_city_new_start_a1/ch-11.mp3",
    "durationSec": 66,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 14.74
      },
      {
        "index": 1,
        "startSec": 15.29,
        "endSec": 29.12
      },
      {
        "index": 2,
        "startSec": 29.67,
        "endSec": 41.76
      },
      {
        "index": 3,
        "startSec": 42.31,
        "endSec": 52.38
      },
      {
        "index": 4,
        "startSec": 52.93,
        "endSec": 66.04
      }
    ]
  },
  "new_city_new_start_a1:12": {
    "audioUrl": "/audio/reading/new_city_new_start_a1/ch-12.mp3",
    "durationSec": 65,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 15.36
      },
      {
        "index": 1,
        "startSec": 15.91,
        "endSec": 27.76
      },
      {
        "index": 2,
        "startSec": 28.31,
        "endSec": 40.83
      },
      {
        "index": 3,
        "startSec": 41.38,
        "endSec": 51.37
      },
      {
        "index": 4,
        "startSec": 51.92,
        "endSec": 64.76
      }
    ]
  },
  "new_city_new_start_a1:13": {
    "audioUrl": "/audio/reading/new_city_new_start_a1/ch-13.mp3",
    "durationSec": 71,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 16.3
      },
      {
        "index": 1,
        "startSec": 16.85,
        "endSec": 31.51
      },
      {
        "index": 2,
        "startSec": 32.06,
        "endSec": 44.73
      },
      {
        "index": 3,
        "startSec": 45.28,
        "endSec": 58.16
      },
      {
        "index": 4,
        "startSec": 58.71,
        "endSec": 70.85
      }
    ]
  },
  "oliver_london_a1:0": {
    "audioUrl": "/audio/reading/oliver_london_a1/ch-00.mp3",
    "durationSec": 60,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 13.78
      },
      {
        "index": 1,
        "startSec": 14.33,
        "endSec": 26.12
      },
      {
        "index": 2,
        "startSec": 26.67,
        "endSec": 42.11
      },
      {
        "index": 3,
        "startSec": 42.66,
        "endSec": 59.89
      }
    ]
  },
  "oliver_london_a1:1": {
    "audioUrl": "/audio/reading/oliver_london_a1/ch-01.mp3",
    "durationSec": 54,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 10.81
      },
      {
        "index": 1,
        "startSec": 11.36,
        "endSec": 26.43
      },
      {
        "index": 2,
        "startSec": 26.98,
        "endSec": 40.86
      },
      {
        "index": 3,
        "startSec": 41.41,
        "endSec": 54.2
      }
    ]
  },
  "oliver_london_a1:2": {
    "audioUrl": "/audio/reading/oliver_london_a1/ch-02.mp3",
    "durationSec": 55,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 13.65
      },
      {
        "index": 1,
        "startSec": 14.2,
        "endSec": 29.11
      },
      {
        "index": 2,
        "startSec": 29.66,
        "endSec": 40.99
      },
      {
        "index": 3,
        "startSec": 41.54,
        "endSec": 55.11
      }
    ]
  },
  "oliver_london_a1:3": {
    "audioUrl": "/audio/reading/oliver_london_a1/ch-03.mp3",
    "durationSec": 56,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 12.2
      },
      {
        "index": 1,
        "startSec": 12.75,
        "endSec": 24.95
      },
      {
        "index": 2,
        "startSec": 25.5,
        "endSec": 38.1
      },
      {
        "index": 3,
        "startSec": 38.65,
        "endSec": 55.54
      }
    ]
  },
  "oliver_london_a1:4": {
    "audioUrl": "/audio/reading/oliver_london_a1/ch-04.mp3",
    "durationSec": 59,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 13.55
      },
      {
        "index": 1,
        "startSec": 14.1,
        "endSec": 26.17
      },
      {
        "index": 2,
        "startSec": 26.72,
        "endSec": 45.97
      },
      {
        "index": 3,
        "startSec": 46.52,
        "endSec": 59
      }
    ]
  },
  "oliver_london_a1:5": {
    "audioUrl": "/audio/reading/oliver_london_a1/ch-05.mp3",
    "durationSec": 51,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 14.26
      },
      {
        "index": 1,
        "startSec": 14.81,
        "endSec": 25.71
      },
      {
        "index": 2,
        "startSec": 26.26,
        "endSec": 38.6
      },
      {
        "index": 3,
        "startSec": 39.15,
        "endSec": 51.05
      }
    ]
  },
  "oliver_twist_a2:0": {
    "audioUrl": "/audio/reading/oliver_twist_a2/ch-00.mp3",
    "durationSec": 55,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 13.77
      },
      {
        "index": 1,
        "startSec": 14.32,
        "endSec": 26.82
      },
      {
        "index": 2,
        "startSec": 27.37,
        "endSec": 40.94
      },
      {
        "index": 3,
        "startSec": 41.49,
        "endSec": 54.55
      }
    ]
  },
  "oliver_twist_a2:1": {
    "audioUrl": "/audio/reading/oliver_twist_a2/ch-01.mp3",
    "durationSec": 63,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 14.86
      },
      {
        "index": 1,
        "startSec": 15.41,
        "endSec": 30.75
      },
      {
        "index": 2,
        "startSec": 31.3,
        "endSec": 46.83
      },
      {
        "index": 3,
        "startSec": 47.38,
        "endSec": 63
      }
    ]
  },
  "oliver_twist_a2:2": {
    "audioUrl": "/audio/reading/oliver_twist_a2/ch-02.mp3",
    "durationSec": 59,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 12.86
      },
      {
        "index": 1,
        "startSec": 13.41,
        "endSec": 29.04
      },
      {
        "index": 2,
        "startSec": 29.59,
        "endSec": 46.65
      },
      {
        "index": 3,
        "startSec": 47.2,
        "endSec": 58.77
      }
    ]
  },
  "oliver_twist_a2:3": {
    "audioUrl": "/audio/reading/oliver_twist_a2/ch-03.mp3",
    "durationSec": 52,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 13.08
      },
      {
        "index": 1,
        "startSec": 13.63,
        "endSec": 27.47
      },
      {
        "index": 2,
        "startSec": 28.02,
        "endSec": 39.96
      },
      {
        "index": 3,
        "startSec": 40.51,
        "endSec": 52.23
      }
    ]
  },
  "oliver_twist_a2:4": {
    "audioUrl": "/audio/reading/oliver_twist_a2/ch-04.mp3",
    "durationSec": 56,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 14.81
      },
      {
        "index": 1,
        "startSec": 15.36,
        "endSec": 29.18
      },
      {
        "index": 2,
        "startSec": 29.73,
        "endSec": 42.55
      },
      {
        "index": 3,
        "startSec": 43.1,
        "endSec": 55.8
      }
    ]
  },
  "oliver_twist_a2:5": {
    "audioUrl": "/audio/reading/oliver_twist_a2/ch-05.mp3",
    "durationSec": 54,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 12.75
      },
      {
        "index": 1,
        "startSec": 13.3,
        "endSec": 24.72
      },
      {
        "index": 2,
        "startSec": 25.27,
        "endSec": 40.17
      },
      {
        "index": 3,
        "startSec": 40.72,
        "endSec": 53.8
      }
    ]
  },
  "oliver_twist_a2:6": {
    "audioUrl": "/audio/reading/oliver_twist_a2/ch-06.mp3",
    "durationSec": 51,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 12.53
      },
      {
        "index": 1,
        "startSec": 13.08,
        "endSec": 26.88
      },
      {
        "index": 2,
        "startSec": 27.43,
        "endSec": 41.6
      },
      {
        "index": 3,
        "startSec": 42.15,
        "endSec": 51.14
      }
    ]
  },
  "oliver_twist_a2:7": {
    "audioUrl": "/audio/reading/oliver_twist_a2/ch-07.mp3",
    "durationSec": 50,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 12.05
      },
      {
        "index": 1,
        "startSec": 12.6,
        "endSec": 23.33
      },
      {
        "index": 2,
        "startSec": 23.88,
        "endSec": 38.02
      },
      {
        "index": 3,
        "startSec": 38.57,
        "endSec": 50.26
      }
    ]
  },
  "robinson_crusoe_a1:0": {
    "audioUrl": "/audio/reading/robinson_crusoe_a1/ch-00.mp3",
    "durationSec": 59,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 13.88
      },
      {
        "index": 1,
        "startSec": 14.43,
        "endSec": 26.79
      },
      {
        "index": 2,
        "startSec": 27.34,
        "endSec": 43.51
      },
      {
        "index": 3,
        "startSec": 44.06,
        "endSec": 58.84
      }
    ]
  },
  "robinson_crusoe_a1:1": {
    "audioUrl": "/audio/reading/robinson_crusoe_a1/ch-01.mp3",
    "durationSec": 54,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 13.13
      },
      {
        "index": 1,
        "startSec": 13.68,
        "endSec": 27.57
      },
      {
        "index": 2,
        "startSec": 28.12,
        "endSec": 41.86
      },
      {
        "index": 3,
        "startSec": 42.41,
        "endSec": 54.05
      }
    ]
  },
  "robinson_crusoe_a1:2": {
    "audioUrl": "/audio/reading/robinson_crusoe_a1/ch-02.mp3",
    "durationSec": 52,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 15.25
      },
      {
        "index": 1,
        "startSec": 15.8,
        "endSec": 27.91
      },
      {
        "index": 2,
        "startSec": 28.46,
        "endSec": 41.39
      },
      {
        "index": 3,
        "startSec": 41.94,
        "endSec": 52.42
      }
    ]
  },
  "robinson_crusoe_a1:3": {
    "audioUrl": "/audio/reading/robinson_crusoe_a1/ch-03.mp3",
    "durationSec": 60,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 14.94
      },
      {
        "index": 1,
        "startSec": 15.49,
        "endSec": 29.35
      },
      {
        "index": 2,
        "startSec": 29.9,
        "endSec": 45.15
      },
      {
        "index": 3,
        "startSec": 45.7,
        "endSec": 60.05
      }
    ]
  },
  "robinson_crusoe_a1:4": {
    "audioUrl": "/audio/reading/robinson_crusoe_a1/ch-04.mp3",
    "durationSec": 50,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 11.66
      },
      {
        "index": 1,
        "startSec": 12.21,
        "endSec": 24.32
      },
      {
        "index": 2,
        "startSec": 24.87,
        "endSec": 37.91
      },
      {
        "index": 3,
        "startSec": 38.46,
        "endSec": 50.32
      }
    ]
  },
  "robinson_crusoe_a1:5": {
    "audioUrl": "/audio/reading/robinson_crusoe_a1/ch-05.mp3",
    "durationSec": 59,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 13.8
      },
      {
        "index": 1,
        "startSec": 14.35,
        "endSec": 28.27
      },
      {
        "index": 2,
        "startSec": 28.82,
        "endSec": 44.02
      },
      {
        "index": 3,
        "startSec": 44.57,
        "endSec": 59
      }
    ]
  },
  "sherlock_holmes:0": {
    "audioUrl": "/audio/reading/sherlock_holmes/ch-00.mp3",
    "durationSec": 32,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 14.93
      },
      {
        "index": 1,
        "startSec": 15.48,
        "endSec": 32.42
      }
    ]
  },
  "sherlock_holmes:1": {
    "audioUrl": "/audio/reading/sherlock_holmes/ch-01.mp3",
    "durationSec": 27,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 14.42
      },
      {
        "index": 1,
        "startSec": 14.97,
        "endSec": 27.48
      }
    ]
  },
  "sherlock_holmes:2": {
    "audioUrl": "/audio/reading/sherlock_holmes/ch-02.mp3",
    "durationSec": 28,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 14.62
      },
      {
        "index": 1,
        "startSec": 15.17,
        "endSec": 27.87
      }
    ]
  },
  "sherlock_holmes:3": {
    "audioUrl": "/audio/reading/sherlock_holmes/ch-03.mp3",
    "durationSec": 33,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 15.63
      },
      {
        "index": 1,
        "startSec": 16.18,
        "endSec": 32.51
      }
    ]
  },
  "sinbad:0": {
    "audioUrl": "/audio/reading/sinbad/ch-00.mp3",
    "durationSec": 47,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 16.4
      },
      {
        "index": 1,
        "startSec": 16.95,
        "endSec": 30.83
      },
      {
        "index": 2,
        "startSec": 31.38,
        "endSec": 46.85
      }
    ]
  },
  "sinbad:1": {
    "audioUrl": "/audio/reading/sinbad/ch-01.mp3",
    "durationSec": 49,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 18.85
      },
      {
        "index": 1,
        "startSec": 19.4,
        "endSec": 31.77
      },
      {
        "index": 2,
        "startSec": 32.32,
        "endSec": 48.84
      }
    ]
  },
  "sinbad:2": {
    "audioUrl": "/audio/reading/sinbad/ch-02.mp3",
    "durationSec": 66,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 16.65
      },
      {
        "index": 1,
        "startSec": 17.2,
        "endSec": 40
      },
      {
        "index": 2,
        "startSec": 40.55,
        "endSec": 65.81
      }
    ]
  },
  "sinbad:3": {
    "audioUrl": "/audio/reading/sinbad/ch-03.mp3",
    "durationSec": 44,
    "voice": "atlas",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 13.94
      },
      {
        "index": 1,
        "startSec": 14.49,
        "endSec": 28.75
      },
      {
        "index": 2,
        "startSec": 29.3,
        "endSec": 44.11
      }
    ]
  },
  "treasure_island_a2:0": {
    "audioUrl": "/audio/reading/treasure_island_a2/ch-00.mp3",
    "durationSec": 58,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 15.14
      },
      {
        "index": 1,
        "startSec": 15.69,
        "endSec": 27.54
      },
      {
        "index": 2,
        "startSec": 28.09,
        "endSec": 40.25
      },
      {
        "index": 3,
        "startSec": 40.8,
        "endSec": 57.74
      }
    ]
  },
  "treasure_island_a2:1": {
    "audioUrl": "/audio/reading/treasure_island_a2/ch-01.mp3",
    "durationSec": 55,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 13.12
      },
      {
        "index": 1,
        "startSec": 13.67,
        "endSec": 24.57
      },
      {
        "index": 2,
        "startSec": 25.12,
        "endSec": 41.46
      },
      {
        "index": 3,
        "startSec": 42.01,
        "endSec": 55.36
      }
    ]
  },
  "treasure_island_a2:2": {
    "audioUrl": "/audio/reading/treasure_island_a2/ch-02.mp3",
    "durationSec": 58,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 16.06
      },
      {
        "index": 1,
        "startSec": 16.61,
        "endSec": 29.72
      },
      {
        "index": 2,
        "startSec": 30.27,
        "endSec": 43.39
      },
      {
        "index": 3,
        "startSec": 43.94,
        "endSec": 57.89
      }
    ]
  },
  "treasure_island_a2:3": {
    "audioUrl": "/audio/reading/treasure_island_a2/ch-03.mp3",
    "durationSec": 63,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 16.3
      },
      {
        "index": 1,
        "startSec": 16.85,
        "endSec": 32.02
      },
      {
        "index": 2,
        "startSec": 32.57,
        "endSec": 47.98
      },
      {
        "index": 3,
        "startSec": 48.53,
        "endSec": 63.07
      }
    ]
  },
  "treasure_island_a2:4": {
    "audioUrl": "/audio/reading/treasure_island_a2/ch-04.mp3",
    "durationSec": 54,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 14.74
      },
      {
        "index": 1,
        "startSec": 15.29,
        "endSec": 25.23
      },
      {
        "index": 2,
        "startSec": 25.78,
        "endSec": 40.56
      },
      {
        "index": 3,
        "startSec": 41.11,
        "endSec": 54.48
      }
    ]
  },
  "treasure_island_a2:5": {
    "audioUrl": "/audio/reading/treasure_island_a2/ch-05.mp3",
    "durationSec": 60,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 14.21
      },
      {
        "index": 1,
        "startSec": 14.76,
        "endSec": 30.58
      },
      {
        "index": 2,
        "startSec": 31.13,
        "endSec": 44.62
      },
      {
        "index": 3,
        "startSec": 45.17,
        "endSec": 59.95
      }
    ]
  },
  "treasure_island_a2:6": {
    "audioUrl": "/audio/reading/treasure_island_a2/ch-06.mp3",
    "durationSec": 57,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 14.26
      },
      {
        "index": 1,
        "startSec": 14.81,
        "endSec": 28.35
      },
      {
        "index": 2,
        "startSec": 28.9,
        "endSec": 42.84
      },
      {
        "index": 3,
        "startSec": 43.39,
        "endSec": 57
      }
    ]
  },
  "treasure_island_a2:7": {
    "audioUrl": "/audio/reading/treasure_island_a2/ch-07.mp3",
    "durationSec": 59,
    "voice": "draco",
    "provider": "deepgram",
    "paragraphs": [
      {
        "index": 0,
        "startSec": 0,
        "endSec": 10.69
      },
      {
        "index": 1,
        "startSec": 11.24,
        "endSec": 22.71
      },
      {
        "index": 2,
        "startSec": 23.26,
        "endSec": 39.12
      },
      {
        "index": 3,
        "startSec": 39.67,
        "endSec": 58.56
      }
    ]
  }
};

export function findReadingChapterAudio(
  itemId: string,
  chapterIndex: number
): ReadingChapterAudio | undefined {
  return READING_AUDIO_MANIFEST[`${itemId}:${chapterIndex}`];
}

export function resolveReadingAudioUrl(
  entry: Pick<ReadingChapterAudio, "audioUrl" | "storage">,
  cdnBaseOverride?: string
): string {
  if (/^https?:\/\//i.test(entry.audioUrl)) {
    return entry.audioUrl;
  }
  if (entry.storage === "cdn") {
    const rawBase = (
      cdnBaseOverride ??
      process.env.NEXT_PUBLIC_AUDIO_CDN_URL ??
      ""
    )
      .trim()
      .replace(/\/+$/, "");
    if (rawBase) {
      return `${rawBase}${entry.audioUrl.startsWith("/") ? "" : "/"}${entry.audioUrl}`;
    }
  }
  return resolveStaticMediaUrl(entry.audioUrl);
}
