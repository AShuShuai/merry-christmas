import React, { useEffect, useRef } from 'react';
import { Sparkles, Volume2, Camera } from 'lucide-react';

interface Props {
  isOpening: boolean;
  onOpen: () => void;
}

const SEAL_SPARKS = Array.from({ length: 18 }, (_, idx) => {
  const angle = (idx / 18) * Math.PI * 2;
  const dist = 68 + (idx % 3) * 32;
  return {
    sx: `${Math.round(Math.cos(angle) * dist)}px`,
    sy: `${Math.round(Math.sin(angle) * dist)}px`,
    size: idx % 3 === 0 ? 5.5 : 3.5,
    delay: `${(idx % 4) * 22}ms`,
  };
});

const LETTER_STARS = [
  { left: '11%', top: '16%', size: 3.5, delay: '0s', dur: '3.0s' },
  { left: '89%', top: '14%', size: 4, delay: '0.6s', dur: '2.8s' },
  { left: '16%', top: '81%', size: 3, delay: '1.1s', dur: '3.5s' },
  { left: '85%', top: '79%', size: 4, delay: '0.3s', dur: '3.2s' },
  { left: '30%', top: '10%', size: 2.5, delay: '1.5s', dur: '3.8s' },
  { left: '72%', top: '88%', size: 3, delay: '0.9s', dur: '3.3s' },
];

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeInOutQuint = (t: number) =>
  t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;
const easeInExpoSoft = (t: number) => (t <= 0 ? 0 : Math.pow(t, 2.75));

/**
 * Photorealistic Starry-Night & Burgundy Christmas Letter with cinema-grade C² continuous opening choreography.
 * Uses pure 60/120Hz GPU RAF interpolation (zero segmented CSS keyframe stops/hitches):
 * - Wax seal dissolves in golden sparks
 * - Top flap swings cleanly backward behind the letter
 * - Envelope body gracefully drops & tilts away downward while the pure-black inner sheet rises in ONE
 *   uninterrupted fluid arc and zooms continuously into the full-screen pure-black cinema canvas!
 */
export const ChristmasOpeningLetter = React.memo<Props>(({ isOpening, onOpen }) => {
  const envelopeBodyRef = useRef<HTMLDivElement | null>(null);
  const flapRef = useRef<HTMLDivElement | null>(null);
  const sealRef = useRef<HTMLImageElement | null>(null);
  const innerGlowRef = useRef<HTMLDivElement | null>(null);
  const blackSheetRef = useRef<HTMLDivElement | null>(null);
  const sheetInnerFrameRef = useRef<HTMLDivElement | null>(null);
  const haloRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpening) return;

    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const TOTAL_MS = 2150;
    const startMs = performance.now();
    let rafId = 0;

    // Exact scale needed for the black sheet to cover 100% of any viewport (including 4K / ultrawide)
    const sheetEl = blackSheetRef.current;
    const sheetRect = sheetEl?.getBoundingClientRect();
    const baseW = Math.max(240, sheetRect?.width ?? 420);
    const baseH = Math.max(160, sheetRect?.height ?? 260);
    const targetFullScale = Math.max(
      (window.innerWidth / baseW) * 1.18,
      (window.innerHeight / baseH) * 1.18,
      4.2,
    );

    const tick = (now: number) => {
      const elapsed = now - startMs;
      const tTotal = clamp01(elapsed / TOTAL_MS);

      // 1. WAX SEAL (0ms -> 420ms): subtle bright swell then dissolves cleanly as sparks burst
      if (sealRef.current) {
        const sT = clamp01(elapsed / 420);
        const sEase = easeOutCubic(sT);
        const sScale = 1 + 0.22 * Math.sin(sT * Math.PI * 0.65) - 0.55 * sT * sT;
        const sOp = 1 - clamp01((sT - 0.28) / 0.72);
        sealRef.current.style.transform = `translate3d(0, ${(-8 * sEase).toFixed(2)}px, 0) scale(${Math.max(0.4, sScale).toFixed(4)})`;
        sealRef.current.style.opacity = sOp.toFixed(3);
      }

      // 2. TOP FLAP (90ms -> 780ms): silky 3D backward hinge swing strictly behind the inner sheet!
      if (flapRef.current) {
        const fT = clamp01((elapsed - 90) / 690);
        const fEase = easeInOutCubic(fT);
        const rotX = -172 * fEase;
        // Smoothly pull flap Z behind the black sheet as it passes 60° so it NEVER intersects!
        const zShift = 6 - 24 * clamp01(fT / 0.55);
        flapRef.current.style.transform = `translateZ(${zShift.toFixed(2)}px) rotateX(${rotX.toFixed(2)}deg)`;
      }

      // 3. WARM GOLDEN LIGHT SPILL FROM INSIDE THE OPENED ENVELOPE (240ms -> 1350ms)
      if (innerGlowRef.current) {
        const gT = clamp01((elapsed - 240) / 1110);
        const gAlpha = Math.sin(gT * Math.PI) * 0.92;
        const gScale = 0.75 + 0.55 * easeOutCubic(gT);
        innerGlowRef.current.style.opacity = gAlpha.toFixed(3);
        innerGlowRef.current.style.transform = `translate3d(0, ${(-24 * gT).toFixed(1)}px, -2px) scale(${gScale.toFixed(3)})`;
      }

      // 4. ENVELOPE SHELL (360ms -> 1480ms): glides gently downward & tilts away like a hand sliding
      //    the envelope off the black letter sheet — ZERO collisions, ZERO awkward jump-overs!
      if (envelopeBodyRef.current) {
        const eT = clamp01((elapsed - 360) / 1120);
        const eEase = easeInOutCubic(eT);
        const envY = 190 * eEase;
        const envZ = -65 * eEase;
        const envRotX = 14 * eEase;
        const envScale = 1 - 0.1 * eEase;
        const envOp = eT > 0.38 ? 1 - clamp01((eT - 0.38) / 0.62) : 1;
        envelopeBodyRef.current.style.transform = `translate3d(0, ${envY.toFixed(2)}px, ${envZ.toFixed(2)}px) rotateX(${envRotX.toFixed(2)}deg) scale(${envScale.toFixed(4)})`;
        envelopeBodyRef.current.style.opacity = envOp < 0.999 ? envOp.toFixed(3) : '';
      }

      // 5. OUTER CANDLELIGHT HALO softens cleanly into pure black before "Chiara Stabile"
      if (haloRef.current) {
        const hOp = 1 - easeInOutCubic(clamp01((elapsed - 750) / 950));
        haloRef.current.style.opacity = (0.8 * hOp).toFixed(3);
      }

      // 6. PURE-BLACK SHEET (320ms -> 2120ms): ONE unbroken, buttery C² movie trajectory!
      //    - Emerges gracefully upward from inside the pocket as the envelope glides down away from it
      //    - Settles effortlessly toward dead center with a subtle tactile paper tilt (-5.5deg -> 0deg)
      //    - Zooms continuously (exponential cinema push-in!) until #000000 fills 100% of the viewport!
      if (blackSheetRef.current) {
        const p = clamp01((elapsed - 320) / 1800);
        // Gentle bell-shaped emergence lift (-52px peak around p=0.35, then smoothly centers to 0px at p=1)
        const liftEnvelope = Math.sin(Math.PI * Math.pow(p, 0.72));
        const sheetY = -56 * liftEnvelope * (1 - easeInOutCubic(clamp01((p - 0.42) / 0.58)));

        // Smooth continuous forward Z motion (stays at Z=0 while inside pocket, then glides forward as envelope drops)
        const sheetZ = 140 * easeInOutCubic(clamp01((p - 0.16) / 0.84));

        // Subtle tactile 3D card tilt as it leaves the envelope, leveling to perfectly flat 0deg
        const tiltBell = Math.sin(Math.PI * clamp01(p / 0.72));
        const sheetRotX = -5.5 * tiltBell;

        // Continuous exponential zoom: slow dignified rise (0.98 -> 1.15), then seamless cinema push into full black!
        const zoomProgress = easeInExpoSoft(clamp01((p - 0.12) / 0.88));
        const gentleLiftScale = 0.98 + 0.08 * easeOutCubic(clamp01(p / 0.45));
        const sheetScale = gentleLiftScale + (targetFullScale - gentleLiftScale) * zoomProgress;

        // Golden hairline border catches the light as the card emerges, then fades cleanly before hitting viewport edges
        const borderFade = 1 - easeInOutCubic(clamp01((p - 0.46) / 0.34));
        const radiusPx = 10 * (1 - easeInOutQuint(clamp01((p - 0.38) / 0.45)));

        blackSheetRef.current.style.transform = `translate3d(0, ${sheetY.toFixed(2)}px, ${sheetZ.toFixed(2)}px) rotateX(${sheetRotX.toFixed(2)}deg) scale(${sheetScale.toFixed(4)})`;
        blackSheetRef.current.style.borderColor = `rgba(253, 224, 138, ${(0.58 * borderFade).toFixed(3)})`;
        blackSheetRef.current.style.borderRadius = `${radiusPx.toFixed(2)}px`;
        blackSheetRef.current.style.boxShadow =
          borderFade > 0.02
            ? `0 22px 60px rgba(0, 0, 0, ${(0.85 * borderFade).toFixed(3)}), 0 0 28px rgba(251, 191, 36, ${(0.18 * borderFade).toFixed(3)})`
            : 'none';

        if (sheetInnerFrameRef.current) {
          sheetInnerFrameRef.current.style.opacity = borderFade.toFixed(3);
        }
      }

      if (tTotal < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isOpening]);

  return (
    <div
      onClick={!isOpening ? onOpen : undefined}
      className={`fixed inset-0 z-30 flex flex-col items-center justify-center px-5 py-6 text-center select-none ${
        isOpening ? 'pointer-events-none' : 'cursor-pointer animate-fade-in'
      }`}
    >
      {/* Warm candlelit ambient radial glow behind the letter */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-1000 ${
          isOpening ? 'opacity-0' : 'animate-quiz-aura opacity-100'
        }`}
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(251, 191, 36, 0.13) 0%, rgba(127, 29, 29, 0.11) 28%, rgba(0, 0, 0, 0) 64%)',
        }}
      />

      {/* Twinkling delicate stars framing the pure-black backdrop */}
      {LETTER_STARS.map((st, i) => (
        <span
          key={i}
          aria-hidden="true"
          className={`animate-christmas-star pointer-events-none absolute rounded-full bg-amber-200 shadow-[0_0_10px_rgba(253,224,138,0.85)] transition-opacity duration-700 ${
            isOpening ? 'opacity-0' : 'opacity-100'
          }`}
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

      {/* Subtle Top Festive Kicker */}
      <div
        className={`relative z-10 mb-5 flex items-center gap-2.5 text-amber-200/80 transition-all duration-500 ${
          isOpening ? 'opacity-0 -translate-y-2' : 'opacity-100 translate-y-0'
        }`}
      >
        <span className="h-[1px] w-8 bg-gradient-to-r from-transparent to-amber-200/60" />
        <Sparkles size={13} className="text-amber-300" />
        <span
          className="text-[11px] sm:text-xs uppercase tracking-[0.34em]"
          style={{ fontFamily: '"Cinzel", Georgia, serif' }}
        >
          Lettera di Natale · 2026
        </span>
        <Sparkles size={13} className="text-amber-300" />
        <span className="h-[1px] w-8 bg-gradient-to-l from-transparent to-amber-200/60" />
      </div>

      {/* Interactive Photorealistic 3D Christmas Envelope */}
      <button
        type="button"
        disabled={isOpening}
        onClick={(e) => {
          e.stopPropagation();
          if (!isOpening) onOpen();
        }}
        aria-label="Apri la lettera di Natale per Chiara"
        className={`group relative z-10 outline-none focus-visible:ring-2 focus-visible:ring-amber-300/70 rounded-xl ${
          isOpening ? '' : 'animate-quiz-float'
        }`}
        style={{ perspective: '1300px' }}
      >
        <div
          className={`relative w-[332px] sm:w-[468px] aspect-[1.52/1] ${
            isOpening ? '' : 'transition-transform duration-500 group-hover:scale-[1.025]'
          }`}
          style={{ transformStyle: 'preserve-3d' }}
        >
          {/* Warm candlelit halo behind envelope */}
          <div
            ref={haloRef}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-6 rounded-[32px] bg-amber-500/15 blur-2xl"
            style={{ opacity: 0.8 }}
          />

          {/* Pure-Black Luxury Sheet (sits inside the envelope at Z=0, emerges in ONE unbroken fluid cinema push into 100% black!) */}
          <div
            ref={blackSheetRef}
            className="pointer-events-none absolute left-[4.5%] right-[4.5%] top-[6%] bottom-[8%] rounded-[10px] border border-amber-200/45 bg-[#000000]"
            style={{
              transform: 'translate3d(0, 0, 0px) scale(0.98)',
              willChange: 'transform',
            }}
          >
            <div
              ref={sheetInnerFrameRef}
              className="pointer-events-none absolute inset-2.5 rounded-md border border-amber-200/20"
            />
          </div>

          {/* Unified Envelope Shell (Back + Inner Glow + Front Pocket + Hinged Flap + Wax Seal) — glides smoothly down off the rising black sheet! */}
          <div
            ref={envelopeBodyRef}
            className="pointer-events-none absolute inset-0"
            style={{ transformStyle: 'preserve-3d', willChange: 'transform, opacity' }}
          >
            {/* 1. Envelope Back Interior (strictly behind the black sheet at Z = -20px) */}
            <div
              className="absolute inset-0 rounded-[14px] border border-amber-200/30 shadow-[0_28px_72px_rgba(0,0,0,0.9),0_0_42px_rgba(251,191,36,0.16)]"
              style={{
                background:
                  'linear-gradient(160deg, #3c0b16 0%, #581020 36%, #260710 100%)',
                transform: 'translateZ(-20px)',
              }}
            />

            {/* 2. Subtle Golden Warm Light Spill emerging inside the envelope mouth as the flap opens */}
            <div
              ref={innerGlowRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-[8%] top-[2%] h-[42%] rounded-full"
              style={{
                opacity: 0,
                background:
                  'radial-gradient(ellipse at 50% 60%, rgba(253, 224, 138, 0.55) 0%, rgba(251, 191, 36, 0.18) 45%, rgba(0, 0, 0, 0) 75%)',
                transform: 'translate3d(0, 0, -2px)',
              }}
            />

            {/* 3. Photorealistic Front Envelope Pocket (sits in front of resting sheet at Z = +4px) */}
            <div
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-[14px]"
              style={{ transform: 'translateZ(4px)' }}
            >
              <img
                src="/letter/envelope-pocket.png"
                alt=""
                draggable={false}
                className="h-full w-full object-cover object-[50%_78%]"
              />

              {/* Subtle dark vignette behind the golden inscription for crisp readability */}
              <div
                className="absolute inset-x-0 bottom-0 h-[44%]"
                style={{
                  background:
                    'linear-gradient(to top, rgba(4, 7, 18, 0.72) 0%, rgba(4, 7, 18, 0.25) 60%, transparent 100%)',
                }}
              />

              {/* Warm golden-foil inscription centered gracefully below the wax seal */}
              <div className="absolute inset-x-0 bottom-[10%] flex flex-col items-center px-5 text-center">
                <span
                  className="text-[24px] sm:text-[31px] italic font-semibold leading-tight"
                  style={{
                    fontFamily: '"Playfair Display", Georgia, serif',
                    backgroundImage: 'linear-gradient(180deg, #fffef6 0%, #fde68a 58%, #d97706 100%)',
                    WebkitBackgroundClip: 'text',
                    backgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    filter: 'drop-shadow(0 2px 10px rgba(0, 0, 0, 0.9))',
                  }}
                >
                  Per Chiara
                </span>
                <span
                  className="mt-1 text-[9.5px] sm:text-[11px] font-semibold uppercase tracking-[0.3em] text-amber-100"
                  style={{
                    fontFamily: '"Cinzel", Georgia, serif',
                    color: '#fef3c7',
                    textShadow: '0 2px 8px rgba(0, 0, 0, 0.98), 0 0 14px rgba(251, 191, 36, 0.5)',
                  }}
                >
                  Con tutto il mio amore
                </span>
              </div>
            </div>

            {/* 4. Photorealistic Top Curved Starry Flap with Golden North Star (flips cleanly backward behind sheet!) */}
            <div
              ref={flapRef}
              className="pointer-events-none absolute inset-x-0 top-0 h-[56%]"
              style={{
                transformOrigin: 'top center',
                transformStyle: 'preserve-3d',
                transform: 'translateZ(6px) rotateX(0deg)',
                willChange: 'transform',
              }}
            >
              <img
                src="/letter/envelope-flap.png"
                alt=""
                draggable={false}
                className="h-full w-full object-fill rounded-t-[14px]"
                style={{
                  filter: 'drop-shadow(0 10px 16px rgba(0, 0, 0, 0.72))',
                }}
              />
            </div>

            {/* 5. Photorealistic Hand-Poured Melted Candle Wax Seal ("A.S" embossed in antique gold!) */}
            <div
              className="pointer-events-none absolute left-1/2 top-[51%] -translate-x-1/2 -translate-y-1/2"
              style={{ transform: 'translate(-50%, -50%) translateZ(10px)' }}
            >
              {/* Golden Spark Burst when breaking the wax seal */}
              {isOpening && (
                <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2">
                  {SEAL_SPARKS.map((sp, idx) => (
                    <span
                      key={idx}
                      className="animate-quiz-spark-pop absolute rounded-full bg-amber-200 shadow-[0_0_12px_rgba(253,224,71,0.95)]"
                      style={
                        {
                          width: sp.size,
                          height: sp.size,
                          marginLeft: -sp.size / 2,
                          marginTop: -sp.size / 2,
                          animationDelay: sp.delay,
                          '--sx': sp.sx,
                          '--sy': sp.sy,
                        } as React.CSSProperties
                      }
                    />
                  ))}
                </div>
              )}

              <img
                ref={sealRef}
                src="/letter/wax-seal-as.png"
                alt="Sigillo in ceralacca A.S"
                draggable={false}
                className={`h-[70px] w-[70px] sm:h-[88px] sm:w-[88px] object-contain ${
                  isOpening ? '' : 'transition-transform duration-300 group-hover:scale-110'
                }`}
                style={{
                  filter:
                    'drop-shadow(0 8px 14px rgba(0, 0, 0, 0.8)) drop-shadow(0 0 18px rgba(251, 191, 36, 0.24))',
                  willChange: 'transform, opacity',
                }}
              />
            </div>

            {/* Subtle golden hairline border framing the outer front pocket edge */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-[14px] border border-amber-200/35"
              style={{ transform: 'translateZ(5px)' }}
            />
          </div>
        </div>
      </button>

      {/* Bottom Notice: Audio & Camera permission requirement */}
      <div
        className={`relative z-10 mt-6 flex max-w-md items-center justify-center gap-2 rounded-full border border-amber-200/20 bg-white/[0.03] px-4 py-2 text-amber-100/80 backdrop-blur-sm transition-all duration-500 ${
          isOpening ? 'opacity-0 translate-y-2' : 'opacity-100 translate-y-0'
        }`}
      >
        <Volume2 size={14} className="shrink-0 text-amber-300/85" />
        <Camera size={14} className="shrink-0 text-amber-300/85" />
        <span className="text-[11px] sm:text-xs leading-snug tracking-wide">
          Per far funzionare tutto bisogna dare il permesso all&apos;audio e alla fotocamera
        </span>
      </div>
    </div>
  );
});

ChristmasOpeningLetter.displayName = 'ChristmasOpeningLetter';
