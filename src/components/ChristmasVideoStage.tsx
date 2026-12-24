import React, { useRef, useState, useEffect, useCallback } from 'react';
import Hls from 'hls.js';
import { Snowflake, Play, RotateCcw, Volume2, VolumeX, ArrowRight, Loader2, SkipForward } from 'lucide-react';
import { chimeAudio } from '../utils/audio';
import {
  CacheFirstHlsLoader,
  HLS_PLAYLIST_URL,
  startContinuousVideoPreload,
} from '../utils/videoPreloader';

interface Props {
  /** When false, stays silently mounted to continuously cache all 30 HLS segments on SSD from page load */
  isVisible: boolean;
  /** Current quiz progress step (0..4) */
  quizStep: number;
  onProgressUpdate?: (pct: number, ready: boolean) => void;
  onStartAnimation: () => void;
}

/**
 * Persistent Cinema Video Stage using Lossless HLS Streaming + Persistent SSD Cache Storage.
 *
 * Begins downloading all 30 lossless segments sequentially right from when the website opens
 * (1.6s after load, after the opening letter & intro song grab initial bandwidth), so even on
 * slow public Wi-Fi (e.g. McDonald's / hotspot) the 5-minute video builds a huge head start
 * while Chiara reads the letter, watches the opening titles, and answers the Quiz!
 */
export const ChristmasVideoStage = React.memo<Props>(({
  isVisible,
  quizStep,
  onProgressUpdate,
  onStartAnimation,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const hlsLoadStartedRef = useRef<boolean>(false);
  const chunkPctRef = useRef<number>(0);
  const mediaPctRef = useRef<number>(0);
  const canPlayRef = useRef<boolean>(false);
  const networkRetryTimerRef = useRef<number | null>(null);

  const [isEnded, setIsEnded] = useState(false);
  const [needsTapToPlay, setNeedsTapToPlay] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isLaunching, setIsLaunching] = useState(false);

  const emitProgress = useCallback(() => {
    const combined = Math.min(100, Math.max(chunkPctRef.current, mediaPctRef.current));
    const isReady = canPlayRef.current && combined >= 20;
    onProgressUpdate?.(isReady ? 100 : combined, isReady);
  }, [onProgressUpdate]);

  const startHlsLoadIfNeeded = useCallback(() => {
    if (hlsRef.current && !hlsLoadStartedRef.current) {
      hlsLoadStartedRef.current = true;
      hlsRef.current.startLoad(0);
    }
  }, []);

  // 1. Initialize lossless HLS player once with Cache-First SSD Loader
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        autoStartLoad: false,
        lowLatencyMode: false,
        loader: CacheFirstHlsLoader,
        maxBufferLength: 60,
        maxMaxBufferLength: 180,
        maxBufferSize: 220 * 1000 * 1000,
        fragLoadingTimeOut: 30000,
        fragLoadingMaxRetry: 6,
        fragLoadingRetryDelay: 1200,
        startPosition: 0,
      });
      hlsRef.current = hls;
      hlsLoadStartedRef.current = false;

      hls.loadSource(HLS_PLAYLIST_URL);
      hls.attachMedia(v);

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (!data.fatal) return;
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
          if (networkRetryTimerRef.current !== null) {
            window.clearTimeout(networkRetryTimerRef.current);
          }
          networkRetryTimerRef.current = window.setTimeout(() => {
            networkRetryTimerRef.current = null;
            hls.startLoad();
          }, 1200);
        } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
          hls.recoverMediaError();
        }
      });

      return () => {
        if (networkRetryTimerRef.current !== null) {
          window.clearTimeout(networkRetryTimerRef.current);
          networkRetryTimerRef.current = null;
        }
        hls.destroy();
        hlsRef.current = null;
        hlsLoadStartedRef.current = false;
      };
    }

    if (v.canPlayType('application/vnd.apple.mpegurl')) {
      v.src = HLS_PLAYLIST_URL;
    }
  }, []);

  // 2. Continuously download ALL 30 lossless segments sequentially into persistent SSD Cache Storage
  //    right from when the website opens (1.6s after mount so opening letter & intro song load first)!
  useEffect(() => {
    return startContinuousVideoPreload({
      initialDelayMs: 1600,
      onSegmentReady: (cachedCount, totalSegments, firstReady) => {
        chunkPctRef.current = Math.min(100, Math.round((cachedCount / totalSegments) * 100));
        // As soon as seg_000 is safely cached on SSD, silently pre-fill the MediaSource buffer!
        if (firstReady) {
          startHlsLoadIfNeeded();
        }
        emitProgress();
      },
    });
  }, [emitProgress, startHlsLoadIfNeeded]);

  // Also ensure MediaSource load starts if user advances quickly or opens the Video stage directly
  useEffect(() => {
    if (quizStep >= 1 || isVisible) {
      startHlsLoadIfNeeded();
    }
  }, [quizStep, isVisible, startHlsLoadIfNeeded]);

  // 3. Track HTML5 <video> buffer, readiness & slow-network buffering state
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;

    const updateMediaBuffer = () => {
      if (v.readyState >= 3) {
        canPlayRef.current = true;
      }
      if (v.buffered.length > 0 && Number.isFinite(v.duration) && v.duration > 0) {
        const bufferedEnd = v.buffered.end(v.buffered.length - 1);
        const targetWarmSec = Math.min(v.duration * 0.35, 30);
        mediaPctRef.current = Math.min(100, Math.round((bufferedEnd / Math.max(1, targetWarmSec)) * 100));
      } else if (v.readyState >= 1) {
        mediaPctRef.current = Math.max(mediaPctRef.current, 18);
      }
      emitProgress();
    };

    const handleCanPlay = () => {
      canPlayRef.current = true;
      setIsBuffering(false);
      updateMediaBuffer();
    };

    const handleCanPlayThrough = () => {
      canPlayRef.current = true;
      mediaPctRef.current = 100;
      setIsBuffering(false);
      emitProgress();
    };

    const handleWaiting = () => {
      if (!v.paused && !v.ended) {
        setIsBuffering(true);
      }
    };

    const handlePlaying = () => {
      setIsBuffering(false);
    };

    v.addEventListener('loadedmetadata', updateMediaBuffer);
    v.addEventListener('progress', updateMediaBuffer);
    v.addEventListener('canplay', handleCanPlay);
    v.addEventListener('canplaythrough', handleCanPlayThrough);
    v.addEventListener('waiting', handleWaiting);
    v.addEventListener('playing', handlePlaying);
    updateMediaBuffer();

    return () => {
      v.removeEventListener('loadedmetadata', updateMediaBuffer);
      v.removeEventListener('progress', updateMediaBuffer);
      v.removeEventListener('canplay', handleCanPlay);
      v.removeEventListener('canplaythrough', handleCanPlayThrough);
      v.removeEventListener('waiting', handleWaiting);
      v.removeEventListener('playing', handlePlaying);
    };
  }, [emitProgress]);

  // 4. Start seamless playback immediately once Video stage becomes visible
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (!isVisible) {
      if (!v.paused) v.pause();
      return;
    }
    if (hlsRef.current && !hlsLoadStartedRef.current) {
      hlsLoadStartedRef.current = true;
      hlsRef.current.startLoad(0);
    }
    setIsEnded(false);
    v.currentTime = 0;
    // Ensure intro BGM ("My Secret") is faded out cleanly while the personal video plays
    chimeAudio.stopIntroBgm(450);
    // Gently warm the Christmas soundtrack MP3 while the video plays so "Inizia" starts music at 0ms
    chimeAudio.preloadBgm();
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
    chimeAudio.startBgm(2400);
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

      {/* Persistent Single <video> Element (Lossless HLS stream — 100% original quality, zero gaps!) */}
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
              playsInline
              preload="auto"
              controls={isVisible && !isEnded && !needsTapToPlay}
              onEnded={() => {
                setIsBuffering(false);
                setIsEnded(true);
              }}
              className={
                isVisible
                  ? 'block max-h-[72vh] max-w-[92vw] lg:max-w-[74vw] w-auto object-contain bg-black'
                  : 'h-px w-px'
              }
            />

            {/* Subtle golden buffering indicator ONLY if slow Wi-Fi temporarily catches up to buffer */}
            {isVisible && isBuffering && !needsTapToPlay && !isEnded && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35">
                <div className="flex items-center gap-2.5 rounded-full border border-amber-200/40 bg-black/75 px-4 py-2 text-xs tracking-[0.18em] uppercase text-amber-100 shadow-[0_0_24px_rgba(251,191,36,0.22)]">
                  <Loader2 size={14} className="animate-spin text-amber-300" />
                  <span>Caricamento video…</span>
                </div>
              </div>
            )}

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

      {/* Discreet Bottom-Right Skip Button (outside animate-video-enter transform -> true viewport bottom-right!) */}
      {isVisible && !isEnded && (
        <div className="fixed bottom-5 right-6 z-30">
          <button
            type="button"
            onClick={handleLaunchAnimation}
            className="group inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/65 px-4 py-2 text-[11px] uppercase tracking-[0.18em] text-amber-100/70 shadow-lg transition-all duration-200 hover:border-amber-200/55 hover:bg-amber-200/15 hover:text-amber-50 active:scale-95"
          >
            <span>Salta video</span>
            <SkipForward size={12} className="text-amber-200/80 transition-transform duration-200 group-hover:translate-x-0.5" />
          </button>
        </div>
      )}
    </div>
  );
});

ChristmasVideoStage.displayName = 'ChristmasVideoStage';
