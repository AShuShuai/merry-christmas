import React, { useRef, useState, useEffect, useCallback } from 'react';
import { Sparkles, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { chimeAudio } from '../utils/audio';

interface Props {
  onStartAnimation: () => void;
}

/**
 * Luxury Starry-Night Cinema Stage playing /VideoPerChiara.mp4 right after Chiara completes the quiz.
 * Once the video ends (or whenever she is ready), reveals the glowing golden "Inizia" button
 * that launches the 3D Cinematic Christmas Intro & Interactive Tree.
 */
export const ChristmasVideoStage = React.memo<Props>(({ onStartAnimation }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isEnded, setIsEnded] = useState(false);
  const [needsTapToPlay, setNeedsTapToPlay] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isLaunching, setIsLaunching] = useState(false);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = 0;
    const playPromise = v.play();
    if (playPromise !== undefined) {
      playPromise.catch(() => {
        // Fallback if browser policy still blocks unmuted autoplay
        setNeedsTapToPlay(true);
      });
    }
  }, []);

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
    }, 320);
  }, [isLaunching, onStartAnimation]);

  return (
    <div
      className={`fixed inset-0 z-[68] flex flex-col items-center justify-center bg-[#02050d]/95 px-4 py-5 backdrop-blur-xl transition-opacity duration-500 ${
        isLaunching ? 'opacity-0 pointer-events-none' : 'opacity-100 animate-fade-in'
      }`}
    >
      {/* Subtle warm golden pulsing celestial backdrop aura */}
      <div
        aria-hidden="true"
        className="animate-quiz-aura pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(251, 191, 36, 0.16) 0%, rgba(12, 20, 42, 0.35) 45%, rgba(2, 5, 13, 0.96) 100%)',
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
          <Sparkles size={14} className="animate-spin-slow text-amber-300" />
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
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/45 text-white/75 backdrop-blur-md transition-all hover:border-amber-200/50 hover:text-amber-100"
            >
              {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            </button>
          )}
          <button
            type="button"
            onClick={handleLaunchAnimation}
            className="rounded-full border border-white/20 bg-black/45 px-3.5 py-1.5 text-[11px] font-medium tracking-wide text-white/75 backdrop-blur-md transition-all duration-300 hover:border-amber-200/60 hover:bg-black/70 hover:text-amber-100"
          >
            Inizia animazione →
          </button>
        </div>
      </div>

      {/* Luxury Framed Cinema Video Container */}
      <div className="animate-video-enter relative z-10 flex w-full max-w-5xl flex-col items-center">
        <div className="animate-golden-breath relative overflow-hidden rounded-2xl sm:rounded-3xl border border-amber-200/35 bg-black">
          <video
            ref={videoRef}
            src="/VideoPerChiara.mp4"
            playsInline
            preload="auto"
            controls={!isEnded && !needsTapToPlay}
            onEnded={() => setIsEnded(true)}
            className="block max-h-[75vh] max-w-[92vw] w-auto object-contain bg-black"
          />

          {/* Tap-to-play fallback overlay (only shown if browser blocks autoplay) */}
          {needsTapToPlay && !isEnded && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/55 backdrop-blur-[2px]">
              <button
                type="button"
                onClick={handleManualPlay}
                className="group flex h-20 w-20 items-center justify-center rounded-full border border-amber-200/70 bg-amber-300/20 text-amber-50 shadow-[0_0_40px_rgba(251,191,36,0.4)] backdrop-blur-md transition-all duration-300 hover:scale-105 hover:bg-amber-300/35"
                aria-label="Riproduci il video"
              >
                <Play size={30} className="ml-1 fill-amber-100 text-amber-100" />
              </button>
              <span className="mt-4 text-xs uppercase tracking-[0.26em] text-amber-100/85">
                Tocca per riprodurre
              </span>
            </div>
          )}

          {/* Golden Post-Video Curtain Overlay with "Inizia" Button to Launch the 3D Animation! */}
          {isEnded && (
            <div className="animate-fade-in absolute inset-0 flex flex-col items-center justify-center bg-[#040814]/84 px-6 text-center backdrop-blur-md">
              <div
                className="mb-4 h-[1px] w-32 opacity-0"
                style={{
                  background: 'linear-gradient(90deg, transparent, rgba(253, 224, 138, 0.9), transparent)',
                  animation: 'cinemaFlareExpand 0.9s cubic-bezier(0.16, 1, 0.3, 1) 0.1s forwards',
                }}
              />
              <p
                className="animate-quiz-option mb-2 text-[11px] sm:text-xs uppercase tracking-[0.34em] text-amber-200/80"
                style={{ fontFamily: '"Cinzel", Georgia, serif', animationDelay: '0.12s' }}
              >
                Buon Natale Chiara
              </p>
              <h2
                className="animate-quiz-step-in mb-8 text-2xl sm:text-4xl italic font-semibold text-amber-50"
                style={{
                  fontFamily: '"Playfair Display", Georgia, serif',
                  textShadow: '0 0 28px rgba(251, 191, 36, 0.42)',
                  animationDelay: '0.2s',
                }}
              >
                E adesso… inizia la magia ✨
              </h2>

              <button
                type="button"
                onClick={handleLaunchAnimation}
                style={{ fontFamily: '"Cinzel", Georgia, serif', animationDelay: '0.32s' }}
                className="animate-quiz-option group relative inline-flex items-center gap-3 overflow-hidden rounded-full border border-amber-200/75 bg-gradient-to-r from-amber-400/25 via-amber-300/40 to-amber-400/25 px-9 py-3.5 text-sm font-semibold uppercase tracking-[0.24em] text-white shadow-[0_0_40px_rgba(251,191,36,0.35)] backdrop-blur-md transition-all duration-400 hover:-translate-y-0.5 hover:scale-105 hover:border-amber-100 hover:shadow-[0_0_56px_rgba(251,191,36,0.58)] active:scale-95"
              >
                <span
                  aria-hidden="true"
                  className="animate-quiz-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/40 to-transparent"
                />
                <span className="relative z-10 h-2 w-2 animate-pulse rounded-full bg-amber-300 shadow-[0_0_12px_#fde047]" />
                <span className="relative z-10">Inizia</span>
              </button>

              <button
                type="button"
                onClick={handleRewatch}
                style={{ animationDelay: '0.45s' }}
                className="animate-quiz-option mt-5 inline-flex items-center gap-1.5 text-xs tracking-wider text-white/55 transition-colors hover:text-amber-100"
              >
                <RotateCcw size={13} />
                <span>Rivedi il video</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

ChristmasVideoStage.displayName = 'ChristmasVideoStage';
