import React, { useRef, useState, useEffect, useCallback } from 'react';
import { Snowflake, Play, RotateCcw, Volume2, VolumeX, ArrowRight } from 'lucide-react';
import { chimeAudio } from '../utils/audio';

interface Props {
  /** When false, stays silently mounted to progressively preload /VideoPerChiara.mp4 per quiz step */
  isVisible: boolean;
  /** Current quiz progress step (0..4): unlocks progressively larger preload chunks per question */
  quizStep: number;
  onProgressUpdate?: (pct: number, ready: boolean) => void;
  onStartAnimation: () => void;
}

const VIDEO_URL = '/VideoPerChiara.mp4';

/**
 * Progressive HTTP Range byte windows prefetched gently into the browser cache across Quiz Steps
 * (calibrated to the web-optimized ~45 MB /VideoPerChiara.mp4):
 * - Step 0 (Q1): 0 -> 6 MB   (~13%)
 * - Step 1 (Q2): 6 -> 14 MB  (~31%)
 * - Step 2 (Q3): 14 -> 24 MB (~53%)
 * - Step 3 (Q4): 24 -> 35 MB (~78%)
 * - Step 4 (Unlocked): 35 -> 45 MB + full browser auto-buffering (100% instant playback!)
 */
const STAGED_BYTE_CHUNKS: Array<{ start: number; end: number }> = [
  { start: 0, end: 6 * 1024 * 1024 - 1 },
  { start: 6 * 1024 * 1024, end: 14 * 1024 * 1024 - 1 },
  { start: 14 * 1024 * 1024, end: 24 * 1024 * 1024 - 1 },
  { start: 24 * 1024 * 1024, end: 35 * 1024 * 1024 - 1 },
  { start: 35 * 1024 * 1024, end: 45 * 1024 * 1024 - 1 },
];

/**
 * Persistent Cinema Video Stage with Staged Progressive Preloading across the Quiz.
 * Keeps ONE <video> DOM node so when Chiara finishes the quiz, playback starts at 0ms with zero re-buffering!
 */
export const ChristmasVideoStage = React.memo<Props>(({
  isVisible,
  quizStep,
  onProgressUpdate,
  onStartAnimation,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fetchedChunksRef = useRef<Set<number>>(new Set());
  const chunkPctRef = useRef<number>(0);
  const mediaPctRef = useRef<number>(0);
  const canPlayRef = useRef<boolean>(false);

  const [isEnded, setIsEnded] = useState(false);
  const [needsTapToPlay, setNeedsTapToPlay] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isLaunching, setIsLaunching] = useState(false);

  const emitProgress = useCallback(() => {
    // Combine staged HTTP cache warming + actual HTMLMediaElement buffered readiness
    const combined = Math.min(
      100,
      Math.max(chunkPctRef.current, mediaPctRef.current)
    );
    const isReady = canPlayRef.current && combined >= 75;
    onProgressUpdate?.(isReady ? 100 : combined, isReady);
  }, [onProgressUpdate]);

  // 1. Progressive staged Range prefetch tied to quizStep (0 -> 4): warms browser disk cache gently!
  useEffect(() => {
    const maxChunkIdx = Math.min(STAGED_BYTE_CHUNKS.length - 1, Math.max(0, quizStep));
    const controllers: AbortController[] = [];

    const prefetchChunk = async (idx: number) => {
      if (fetchedChunksRef.current.has(idx)) return;
      fetchedChunksRef.current.add(idx);
      const { start, end } = STAGED_BYTE_CHUNKS[idx];
      const ctrl = new AbortController();
      controllers.push(ctrl);
      try {
        const res = await fetch(VIDEO_URL, {
          headers: { Range: `bytes=${start}-${end}` },
          cache: 'force-cache',
          signal: ctrl.signal,
        });
        if (!res.ok) return;
        // Consume stream quietly without retaining large buffers in JS RAM
        const reader = res.body?.getReader();
        if (reader) {
          while (true) {
            const { done } = await reader.read();
            if (done) break;
          }
        }
        const completedCount = fetchedChunksRef.current.size;
        chunkPctRef.current = Math.min(96, Math.round((completedCount / STAGED_BYTE_CHUNKS.length) * 96));
        emitProgress();
      } catch {
        // Ignore aborts or non-Range hosts cleanly; native <video> handles streaming regardless
      }
    };

    for (let i = 0; i <= maxChunkIdx; i++) {
      void prefetchChunk(i);
    }

    return () => {
      controllers.forEach((c) => c.abort());
    };
  }, [quizStep, emitProgress]);

  // 2. Track real HTML5 <video> buffer & readiness events
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;

    const updateMediaBuffer = () => {
      if (v.readyState >= 3) {
        canPlayRef.current = true;
      }
      if (v.buffered.length > 0 && Number.isFinite(v.duration) && v.duration > 0) {
        const bufferedEnd = v.buffered.end(v.buffered.length - 1);
        // Treat first 35 seconds (or 40% of video) buffered as 100% instant-start readiness!
        const targetWarmSec = Math.min(v.duration * 0.45, 35);
        mediaPctRef.current = Math.min(100, Math.round((bufferedEnd / Math.max(1, targetWarmSec)) * 100));
      } else if (v.readyState >= 1) {
        mediaPctRef.current = Math.max(mediaPctRef.current, 15);
      }
      emitProgress();
    };

    const handleCanPlayThrough = () => {
      canPlayRef.current = true;
      mediaPctRef.current = 100;
      emitProgress();
    };

    v.addEventListener('loadedmetadata', updateMediaBuffer);
    v.addEventListener('progress', updateMediaBuffer);
    v.addEventListener('canplay', updateMediaBuffer);
    v.addEventListener('canplaythrough', handleCanPlayThrough);
    updateMediaBuffer();

    return () => {
      v.removeEventListener('loadedmetadata', updateMediaBuffer);
      v.removeEventListener('progress', updateMediaBuffer);
      v.removeEventListener('canplay', updateMediaBuffer);
      v.removeEventListener('canplaythrough', handleCanPlayThrough);
    };
  }, [emitProgress]);

  // 3. The instant isVisible flips true, start playing the ALREADY-BUFFERED <video> immediately!
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (!isVisible) {
      if (!v.paused) v.pause();
      return;
    }
    setIsEnded(false);
    v.currentTime = 0;
    const playPromise = v.play();
    if (playPromise !== undefined) {
      playPromise.catch(() => {
        setNeedsTapToPlay(true);
      });
    }
  }, [isVisible]);

  const handleManualPlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    setNeedsTapToPlay(false);
    v.muted = false;
    setIsMuted(false);
    void v.play();
  }, []);

  const handleToggleMute = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setIsMuted(v.muted);
  }, []);

  const handleRewatch = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    setIsEnded(false);
    setNeedsTapToPlay(false);
    v.currentTime = 0;
    void v.play();
  }, []);

  const handleLaunchAnimation = useCallback(() => {
    if (isLaunching) return;
    setIsLaunching(true);
    const v = videoRef.current;
    if (v && !v.paused) {
      v.pause();
    }
    chimeAudio.unlock();
    window.setTimeout(() => {
      onStartAnimation();
    }, 280);
  }, [isLaunching, onStartAnimation]);

  return (
    <div
      aria-hidden={!isVisible}
      className={
        isVisible
          ? `fixed inset-0 z-[68] flex flex-col items-center justify-center bg-[#02050d] px-4 py-5 transition-opacity duration-400 ${
              isLaunching ? 'opacity-0 pointer-events-none' : 'opacity-100 animate-fade-in'
            }`
          : 'fixed -left-[9999px] -top-[9999px] h-px w-px overflow-hidden opacity-0 pointer-events-none'
      }
    >
      {isVisible && (
        <>
          {/* Subtle warm golden pulsing celestial backdrop aura */}
          <div
            aria-hidden="true"
            className="animate-quiz-aura pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 48%, rgba(251, 191, 36, 0.16) 0%, rgba(12, 20, 42, 0.35) 45%, rgba(2, 5, 13, 0.98) 100%)',
            }}
          />

          {/* Twinkling ambient gold stars around the cinema frame */}
          {[
            { left: '6%', top: '16%', size: 4, delay: '0s', dur: '3.1s' },
            { left: '93%', top: '18%', size: 4.5, delay: '0.8s', dur: '2.9s' },
            { left: '8%', top: '82%', size: 3.5, delay: '1.2s', dur: '3.5s' },
            { left: '91%', top: '80%', size: 4, delay: '0.4s', dur: '3.2s' },
          ].map((st, i) => (
            <span
              key={i}
              aria-hidden="true"
              className="animate-christmas-star pointer-events-none absolute rounded-full bg-amber-200 shadow-[0_0_12px_rgba(253,224,138,0.85)]"
              style={{
                left: st.left,
                top: st.top,
                width: st.size,
                height: st.size,
                animationDelay: st.delay,
                animationDuration: st.dur,
              }}
            />
          ))}

          {/* Minimalist Top Cinema Header */}
          <div className="animate-quiz-option relative z-10 mb-4 flex w-full max-w-5xl items-center justify-between px-1">
            <div className="flex items-center gap-2 text-amber-200/85">
              <Snowflake size={15} className="animate-spin-slow text-sky-200" />
              <span
                className="text-[11px] sm:text-xs uppercase tracking-[0.28em]"
                style={{ fontFamily: '"Cinzel", Georgia, serif' }}
              >
                Un Pensiero Per Te · Chiara
              </span>
            </div>

            <div className="flex items-center gap-2">
              {!isEnded && (
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={isMuted ? 'Attiva audio video' : 'Disattiva audio video'}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/55 text-white/75 transition-all hover:border-amber-200/50 hover:text-amber-100"
                >
                  {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                </button>
              )}
            </div>
          </div>
        </>
      )}

      {/* Persistent Single <video> Element (preloads during Quiz -> plays instantly on Video stage!) */}
      <div className={isVisible ? 'animate-video-enter relative z-10 flex w-full max-w-6xl flex-col items-center' : ''}>
        <div className={isVisible ? 'relative inline-flex items-center justify-center' : ''}>
          <div
            className={
              isVisible
                ? 'animate-golden-breath relative z-10 overflow-hidden rounded-2xl sm:rounded-3xl border border-amber-200/35 bg-black'
                : ''
            }
          >
            <video
              ref={videoRef}
              src={VIDEO_URL}
              playsInline
              preload={quizStep >= 1 || isVisible ? 'auto' : 'metadata'}
              controls={isVisible && !isEnded && !needsTapToPlay}
              onEnded={() => setIsEnded(true)}
              className={
                isVisible
                  ? 'block max-h-[72vh] max-w-[92vw] lg:max-w-[74vw] w-auto object-contain bg-black'
                  : 'h-px w-px'
              }
            />

            {/* Tap-to-play fallback overlay */}
            {isVisible && needsTapToPlay && !isEnded && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60">
                <button
                  type="button"
                  onClick={handleManualPlay}
                  className="group flex h-20 w-20 items-center justify-center rounded-full border border-amber-200/70 bg-amber-300/20 text-amber-50 shadow-[0_0_40px_rgba(251,191,36,0.4)] transition-all duration-300 hover:scale-105 hover:bg-amber-300/35"
                  aria-label="Riproduci il video"
                >
                  <Play size={30} className="ml-1 fill-amber-100 text-amber-100" />
                </button>
                <span className="mt-4 text-xs uppercase tracking-[0.26em] text-amber-100/85">
                  Tocca per riprodurre
                </span>
              </div>
            )}
          </div>

          {/* Desktop: Right-Side Emerging Arrow + "Inizia" OUTSIDE the video frame (never covers final text!) */}
          {isVisible && isEnded && (
            <div className="hidden lg:flex absolute left-full top-1/2 -translate-y-1/2 pl-5 z-20">
              <button
                type="button"
                onClick={handleLaunchAnimation}
                style={{ fontFamily: '"Cinzel", Georgia, serif' }}
                className="animate-video-right-emerge group relative inline-flex items-center overflow-hidden rounded-full border border-amber-200/75 bg-gradient-to-r from-amber-400/20 via-amber-300/35 to-amber-400/25 px-5 py-3.5 text-sm font-semibold uppercase tracking-[0.22em] text-amber-50 shadow-[0_0_36px_rgba(251,191,36,0.34)] transition-all duration-300 hover:scale-105 hover:border-amber-100 hover:shadow-[0_0_52px_rgba(251,191,36,0.58)] active:scale-95 whitespace-nowrap"
              >
                <span
                  aria-hidden="true"
                  className="animate-quiz-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent"
                />
                <span className="animate-video-inizia-reveal relative z-10 inline-block overflow-hidden whitespace-nowrap">
                  Inizia
                </span>
                <ArrowRight
                  size={18}
                  className="animate-video-arrow-nudge relative z-10 shrink-0 text-amber-200 transition-transform duration-300 group-hover:translate-x-1"
                />
              </button>
            </div>
          )}
        </div>

        {/* Post-Video Bottom Action Bar (strictly BELOW the video, zero overlap with final frame!) */}
        {isVisible && isEnded && (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={handleRewatch}
              style={{ animationDelay: '0.28s' }}
              className="animate-quiz-option inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-5 py-2 text-xs tracking-[0.14em] uppercase text-amber-100/75 transition-all duration-300 hover:border-amber-200/45 hover:bg-amber-200/10 hover:text-amber-50"
            >
              <RotateCcw size={13} />
              <span>Ripeti il video</span>
            </button>

            {/* Compact/Mobile fallback for the Emerging Arrow + "Inizia" button */}
            <button
              type="button"
              onClick={handleLaunchAnimation}
              style={{ fontFamily: '"Cinzel", Georgia, serif' }}
              className="lg:hidden animate-video-right-emerge group relative inline-flex items-center overflow-hidden rounded-full border border-amber-200/75 bg-gradient-to-r from-amber-400/20 via-amber-300/35 to-amber-400/25 px-6 py-2.5 text-xs sm:text-sm font-semibold uppercase tracking-[0.22em] text-amber-50 shadow-[0_0_32px_rgba(251,191,36,0.34)] transition-all duration-300 hover:scale-105 hover:border-amber-100 active:scale-95"
            >
              <span className="animate-video-inizia-reveal relative z-10 inline-block overflow-hidden whitespace-nowrap">
                Inizia
              </span>
              <ArrowRight
                size={16}
                className="animate-video-arrow-nudge relative z-10 shrink-0 text-amber-200"
              />
            </button>
          </div>
        )}
      </div>
    </div>
  );
});

ChristmasVideoStage.displayName = 'ChristmasVideoStage';
