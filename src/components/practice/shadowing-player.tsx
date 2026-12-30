"use client";

import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import Image from "next/image";
import type { ShadowingVideoSource } from "@/data/shadowing-clips";
import { clampFirstWatchSeekTarget } from "@/lib/shadowing-utils";
import { AlertCircle, Loader2, Play } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ShadowingPlayerHandle {
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  seekTo: (absoluteSeconds: number) => void;
  seekBy: (deltaSeconds: number) => void;
  replayClip: () => void;
  setPlaybackRate: (rate: number) => void;
}

interface ShadowingPlayerProps {
  source: ShadowingVideoSource;
  posterUrl?: string;
  maxSeekableSeconds?: number;
  onTimeUpdate: (absoluteSeconds: number) => void;
  onPlayStateChange: (isPlaying: boolean) => void;
  onClipEnded?: () => void;
  onReady?: (durationSeconds: number) => void;
}

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState?: () => number;
  setPlaybackRate: (rate: number) => void;
  unloadModule?: (moduleName: string) => void;
  destroy: () => void;
}

interface YTApi {
  Player: new (
    element: HTMLElement | string,
    options: {
      host?: string;
      videoId: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YTPlayerInstance }) => void;
        onStateChange?: (event: { data: number; target: YTPlayerInstance }) => void;
        onError?: (event: { data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
  };
}

declare global {
  interface Window {
    YT?: YTApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTApi> | null = null;

function loadYouTubeIframeApi(): Promise<YTApi> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("YouTube IFrame API requires a browser"));
  }
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) {
    return ytApiPromise;
  }

  ytApiPromise = new Promise<YTApi>((resolve, reject) => {
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      if (window.YT?.Player) {
        resolve(window.YT);
      } else {
        ytApiPromise = null;
        reject(new Error("YouTube API initialized without Player"));
      }
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    if (!existingScript) {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      script.onerror = () => {
        ytApiPromise = null;
        reject(new Error("Failed to load YouTube IFrame API"));
      };
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

function suppressYouTubeCaptions(player: YTPlayerInstance | null | undefined) {
  if (!player) return;
  try {
    player.unloadModule?.("captions");
    player.unloadModule?.("cc");
  } catch {}
}

export const ShadowingPlayer = forwardRef<ShadowingPlayerHandle, ShadowingPlayerProps>(
  function ShadowingPlayer(
    {
      source,
      posterUrl,
      maxSeekableSeconds,
      onTimeUpdate,
      onPlayStateChange,
      onClipEnded,
      onReady,
    },
    ref
  ) {
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [hasStarted, setHasStarted] = useState(false);

    const ytMountRef = useRef<HTMLDivElement | null>(null);
    const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const isPlayingRef = useRef(false);
    const hasStartedRef = useRef(false);
    const currentTimeRef = useRef(source.startSeconds ?? 0);
    const maxSeekableRef = useRef<number | undefined>(maxSeekableSeconds);
    maxSeekableRef.current = maxSeekableSeconds;

    // Keep latest callbacks in refs so polling intervals stay fresh without remounting player
    const callbacksRef = useRef({ onTimeUpdate, onPlayStateChange, onClipEnded, onReady });
    callbacksRef.current = { onTimeUpdate, onPlayStateChange, onClipEnded, onReady };

    const clipStart = source.startSeconds ?? 0;
    const clipEnd =
      source.type === "youtube"
        ? source.endSeconds
        : source.endSeconds ?? Number.POSITIVE_INFINITY;

    const getBounds = () => {
      const endBound = Number.isFinite(clipEnd)
        ? clipEnd
        : videoRef.current?.duration || clipStart + 30;
      return { start: clipStart, end: endBound };
    };

    const startPlayback = () => {
      const alreadyStarted = hasStartedRef.current;
      hasStartedRef.current = true;
      setHasStarted(true);
      if (source.type === "youtube") {
        const player = ytPlayerRef.current;
        if (!player) return;
        const { start, end } = getBounds();
        if (alreadyStarted && currentTimeRef.current >= end - 0.15) {
          player.seekTo(start, true);
          currentTimeRef.current = start;
          callbacksRef.current.onTimeUpdate(start);
        }
        player.playVideo();
      } else if (videoRef.current) {
        const { start, end } = getBounds();
        if (videoRef.current.currentTime >= end - 0.15) {
          videoRef.current.currentTime = start;
        }
        void videoRef.current.play();
      }
    };

    const pausePlayback = () => {
      if (source.type === "youtube") {
        ytPlayerRef.current?.pauseVideo();
      } else {
        videoRef.current?.pause();
      }
    };

    const togglePlayback = () => {
      if (loading || errorMsg) return;
      if (isPlayingRef.current) {
        pausePlayback();
      } else {
        startPlayback();
      }
    };

    useImperativeHandle(ref, () => ({
      play: startPlayback,
      pause: pausePlayback,
      togglePlay: togglePlayback,
      seekTo: (absoluteSeconds: number) => {
        hasStartedRef.current = true;
        setHasStarted(true);
        const { start, end } = getBounds();
        const maxAllowed = maxSeekableRef.current;
        const target = clampFirstWatchSeekTarget(
          absoluteSeconds,
          start,
          end,
          maxAllowed ?? end,
          maxAllowed === undefined
        );
        currentTimeRef.current = target;
        callbacksRef.current.onTimeUpdate(target);
        if (source.type === "youtube") {
          ytPlayerRef.current?.seekTo(target, true);
        } else if (videoRef.current) {
          videoRef.current.currentTime = target;
        }
      },
      seekBy: (deltaSeconds: number) => {
        hasStartedRef.current = true;
        setHasStarted(true);
        const { start, end } = getBounds();
        const maxAllowed = maxSeekableRef.current;
        const baseTime =
          source.type === "youtube"
            ? ytPlayerRef.current?.getCurrentTime() ?? currentTimeRef.current
            : videoRef.current?.currentTime ?? currentTimeRef.current;
        const target = clampFirstWatchSeekTarget(
          baseTime + deltaSeconds,
          start,
          end,
          maxAllowed ?? end,
          maxAllowed === undefined
        );
        currentTimeRef.current = target;
        callbacksRef.current.onTimeUpdate(target);
        if (source.type === "youtube") {
          ytPlayerRef.current?.seekTo(target, true);
        } else if (videoRef.current) {
          videoRef.current.currentTime = target;
        }
      },
      replayClip: () => {
        hasStartedRef.current = true;
        setHasStarted(true);
        const { start } = getBounds();
        currentTimeRef.current = start;
        callbacksRef.current.onTimeUpdate(start);
        if (source.type === "youtube") {
          const player = ytPlayerRef.current;
          if (!player) return;
          player.seekTo(start, true);
          if (!isPlayingRef.current) {
            player.playVideo();
          }
        } else if (videoRef.current) {
          videoRef.current.currentTime = start;
          void videoRef.current.play();
        }
      },
      setPlaybackRate: (rate: number) => {
        if (source.type === "youtube") {
          ytPlayerRef.current?.setPlaybackRate(rate);
        } else if (videoRef.current) {
          videoRef.current.playbackRate = rate;
        }
      },
    }));

    // ── YouTube Engine ───────────────────────────────────────────
    useEffect(() => {
      if (source.type !== "youtube") return;

      let active = true;
      let pollId: ReturnType<typeof setInterval> | null = null;
      let localPlayer: YTPlayerInstance | null = null;

      setLoading(true);
      setErrorMsg(null);
      setIsPlaying(false);
      hasStartedRef.current = false;
      setHasStarted(false);
      isPlayingRef.current = false;
      currentTimeRef.current = source.startSeconds;

      loadYouTubeIframeApi()
        .then((YT) => {
          if (!active || !ytMountRef.current) return;

          ytMountRef.current.innerHTML = "";
          const playerNode = document.createElement("div");
          ytMountRef.current.appendChild(playerNode);

          localPlayer = new YT.Player(playerNode, {
            host: "https://www.youtube-nocookie.com",
            videoId: source.videoId,
            playerVars: {
              start: Math.floor(source.startSeconds),
              end: Math.ceil(source.endSeconds) + 2,
              controls: 0,
              fs: 0,
              disablekb: 1,
              cc_load_policy: 0,
              rel: 0,
              modestbranding: 1,
              playsinline: 1,
              iv_load_policy: 3,
            },
            events: {
              onReady: (event) => {
                if (!active) return;
                ytPlayerRef.current = event.target;
                ytMountRef.current
                  ?.querySelector("iframe")
                  ?.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
                suppressYouTubeCaptions(event.target);
                setLoading(false);
                callbacksRef.current.onReady?.(
                  source.endSeconds - source.startSeconds
                );
                callbacksRef.current.onTimeUpdate(source.startSeconds);
              },
              onStateChange: (event) => {
                if (!active) return;
                const playing = event.data === YT.PlayerState.PLAYING;
                if (playing) {
                  hasStartedRef.current = true;
                  setHasStarted(true);
                  suppressYouTubeCaptions(event.target);
                } else if (event.data === YT.PlayerState.BUFFERING) {
                  hasStartedRef.current = true;
                  setHasStarted(true);
                }
                isPlayingRef.current = playing;
                setIsPlaying(playing);
                callbacksRef.current.onPlayStateChange(playing);

                if (event.data === YT.PlayerState.ENDED) {
                  isPlayingRef.current = false;
                  setIsPlaying(false);
                  callbacksRef.current.onPlayStateChange(false);
                  callbacksRef.current.onClipEnded?.();
                }
              },
              onError: (event) => {
                if (!active) return;
                if (process.env.NODE_ENV !== "production") {
                  console.warn("[ShadowingPlayer] YouTube onError", {
                    code: event.data,
                    videoId: source.videoId,
                  });
                }
                setLoading(false);
                setErrorMsg(
                  "This video clip could not be loaded. Please check your network or try again."
                );
              },
            },
          });

          pollId = setInterval(() => {
            if (!active || !ytPlayerRef.current) return;
            if (!isPlayingRef.current) {
              if (
                hasStartedRef.current &&
                ytPlayerRef.current.getPlayerState?.() === YT.PlayerState.PLAYING
              ) {
                isPlayingRef.current = true;
                setIsPlaying(true);
                callbacksRef.current.onPlayStateChange(true);
              } else {
                return;
              }
            }
            const time = ytPlayerRef.current.getCurrentTime();
            if (!Number.isFinite(time)) return;

            if (time >= source.endSeconds) {
              ytPlayerRef.current.pauseVideo();
              isPlayingRef.current = false;
              setIsPlaying(false);
              currentTimeRef.current = source.endSeconds;
              callbacksRef.current.onTimeUpdate(source.endSeconds);
              callbacksRef.current.onPlayStateChange(false);
              callbacksRef.current.onClipEnded?.();
              return;
            }

            currentTimeRef.current = time;
            callbacksRef.current.onTimeUpdate(time);
          }, 60);
        })
        .catch(() => {
          if (!active) return;
          setLoading(false);
          setErrorMsg("Unable to initialize the YouTube player.");
        });

      return () => {
        active = false;
        if (pollId) clearInterval(pollId);
        try {
          localPlayer?.destroy();
        } catch {}
        ytPlayerRef.current = null;
        isPlayingRef.current = false;
      };
    }, [source]);

    // ── HTML5 MP4 Engine ─────────────────────────────────────────
    useEffect(() => {
      if (source.type !== "mp4") return;
      const video = videoRef.current;
      if (!video) return;

      let rafId = 0;
      const start = source.startSeconds ?? 0;

      setLoading(true);
      setErrorMsg(null);
      setIsPlaying(false);
      hasStartedRef.current = false;
      setHasStarted(false);
      isPlayingRef.current = false;
      currentTimeRef.current = start;

      const tick = () => {
        if (!video) return;
        const time = video.currentTime;
        const end =
          source.endSeconds ??
          (Number.isFinite(video.duration) ? video.duration : Infinity);
        if (time >= end) {
          video.pause();
          video.currentTime = end;
          currentTimeRef.current = end;
          setIsPlaying(false);
          isPlayingRef.current = false;
          callbacksRef.current.onTimeUpdate(end);
          callbacksRef.current.onPlayStateChange(false);
          callbacksRef.current.onClipEnded?.();
          return;
        }
        currentTimeRef.current = time;
        callbacksRef.current.onTimeUpdate(time);
        if (!video.paused && !video.ended) {
          rafId = requestAnimationFrame(tick);
        }
      };

      const handleLoaded = () => {
        setLoading(false);
        video.currentTime = start;
        const effectiveDuration =
          (source.endSeconds ?? video.duration ?? 30) - start;
        callbacksRef.current.onReady?.(Math.max(effectiveDuration, 1));
        callbacksRef.current.onTimeUpdate(start);
      };
      const handlePlay = () => {
        hasStartedRef.current = true;
        setHasStarted(true);
        isPlayingRef.current = true;
        setIsPlaying(true);
        callbacksRef.current.onPlayStateChange(true);
        rafId = requestAnimationFrame(tick);
      };
      const handlePause = () => {
        isPlayingRef.current = false;
        setIsPlaying(false);
        callbacksRef.current.onPlayStateChange(false);
        cancelAnimationFrame(rafId);
      };
      const handleEnded = () => {
        isPlayingRef.current = false;
        setIsPlaying(false);
        callbacksRef.current.onPlayStateChange(false);
        callbacksRef.current.onClipEnded?.();
        cancelAnimationFrame(rafId);
      };
      const handleError = () => {
        setLoading(false);
        setErrorMsg("Unable to play MP4 video clip.");
      };

      video.addEventListener("loadedmetadata", handleLoaded);
      video.addEventListener("play", handlePlay);
      video.addEventListener("pause", handlePause);
      video.addEventListener("ended", handleEnded);
      video.addEventListener("error", handleError);

      return () => {
        cancelAnimationFrame(rafId);
        video.removeEventListener("loadedmetadata", handleLoaded);
        video.removeEventListener("play", handlePlay);
        video.removeEventListener("pause", handlePause);
        video.removeEventListener("ended", handleEnded);
        video.removeEventListener("error", handleError);
      };
    }, [source]);

    return (
      <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/15 bg-black select-none">
        {source.type === "youtube" ? (
          <div
            ref={ytMountRef}
            className="absolute inset-0 w-full h-full pointer-events-none [&>iframe]:w-full [&>iframe]:h-full"
          />
        ) : (
          <video
            ref={videoRef}
            src={source.url}
            playsInline
            controls={false}
            preload="metadata"
            className="w-full h-full object-contain bg-black pointer-events-none"
          />
        )}

        {/* Pre-play clean poster so YouTube's default title/red play button never show */}
        {!hasStarted && posterUrl && !errorMsg && (
          <div className="absolute inset-0 z-[5] pointer-events-none">
            <Image
              src={posterUrl}
              alt=""
              fill
              sizes="(max-width: 640px) 100vw, 576px"
              className="object-cover"
              priority
              unoptimized
            />
            <div className="absolute inset-0 bg-black/30" />
          </div>
        )}

        {/* Clean Click-to-Toggle Surface */}
        {!errorMsg && (
          <button
            type="button"
            onClick={togglePlayback}
            aria-label={isPlaying ? "Pause video" : "Play video"}
            className={cn(
              "absolute inset-0 z-10 w-full h-full flex items-center justify-center cursor-pointer focus:outline-none transition-colors",
              isPlaying
                ? "bg-transparent"
                : hasStarted && !loading
                ? "bg-black/55 backdrop-blur-[6px]"
                : "bg-black/15"
            )}
          >
            {!loading && !isPlaying && (
              <span className="size-14 rounded-full bg-black/55 backdrop-blur-md border border-white/25 text-white shadow-xl hover:scale-105 hover:bg-blue-600/90 transition-all flex items-center justify-center">
                <Play className="size-6 fill-white ml-0.5" />
              </span>
            )}
          </button>
        )}

        {loading && !errorMsg && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/65 pointer-events-none">
            <Loader2 className="size-7 text-blue-400 animate-spin" />
          </div>
        )}

        {errorMsg && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-zinc-950/95 px-6 text-center">
            <AlertCircle className="size-7 text-amber-400" />
            <p className="text-xs sm:text-sm text-zinc-200 max-w-md">{errorMsg}</p>
          </div>
        )}
      </div>
    );
  }
);
