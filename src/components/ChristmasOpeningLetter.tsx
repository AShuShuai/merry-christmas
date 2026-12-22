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
const easeInExpoSoft = (t: number) => (t <= 0 ? 0 : Math.pow(t, 2.7));

/**
 * Photorealistic Starry-Night & Burgundy Christmas Letter with true V-neck envelope opening:
 * 1. Click breaks the "A.S" wax seal in golden sparks.
 * 2. The curved starry top flap swings cleanly backward, revealing the authentic V-shaped
 *    gold-trimmed envelope pocket with the pure-black letter sheet clearly tucked INSIDE it.
 * 3. In one unbroken C² 60/120Hz RAF motion (zero stops, zero plane clipping!), the black sheet
 *    slides smoothly upward out of the V-opening while the envelope glides downward away, then
 *    zooms seamlessly into the 100% pure-black cinema canvas for "Chiara Stabile".
 */
export const ChristmasOpeningLetter = React.memo<Props>(({ isOpening, onOpen }) => {
  const envelopeBodyRef = useRef<HTMLDivElement | null>(null);
  const flapRef = useRef<HTMLDivElement | null>(null);
  const sealRef = useRef<HTMLImageElement | null>(null);
  const blackSheetRef = useRef<HTMLDivElement | null>(null);
  const sheetInnerFrameRef = useRef<HTMLDivElement | null>(null);
  const haloRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpening) return;

    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const TOTAL_MS = 2320;
    const startMs = performance.now();
    let rafId = 0;

    // Exact scale needed for the black sheet to fill 100% of any viewport (including 4K / ultrawide)
    const sheetEl = blackSheetRef.current;
    const sheetRect = sheetEl?.getBoundingClientRect();
    const baseW = Math.max(240, sheetRect?.width ?? 420);
    const baseH = Math.max(160, sheetRect?.height ?? 260);
    const targetFullScale = Math.max(
      (window.innerWidth / baseW) * 1.18,
      (window.innerHeight / baseH) * 1.18,
      4.4,
    );

    const tick = (now: number) => {
      const elapsed = now - startMs;
      const tTotal = clamp01(elapsed / TOTAL_MS);

      // 1. WAX SEAL (0ms -> 400ms): subtle bright swell then dissolves cleanly as sparks burst
      if (sealRef.current) {
        const sT = clamp01(elapsed / 400);
        const sEase = easeOutCubic(sT);
        const sScale = 1 + 0.22 * Math.sin(sT * Math.PI * 0.65) - 0.55 * sT * sT;
        const sOp = 1 - clamp01((sT - 0.28) / 0.72);
        sealRef.current.style.transform = `translate3d(0, ${(-8 * sEase).toFixed(2)}px, 0) scale(${Math.max(0.4, sScale).toFixed(4)})`;
        sealRef.current.style.opacity = sOp.toFixed(3);
      }

      // 2. TOP FLAP (80ms -> 760ms): swings cleanly backward behind the letter, revealing the V-shaped opening
      //    with the black sheet visibly resting INSIDE the pocket!
      if (flapRef.current) {
        const fT = clamp01((elapsed - 80) / 680);
        const fEase = easeInOutCubic(fT);
        const rotX = -172 * fEase;
        const zShift = 6 - 26 * clamp01(fT / 0.5);
        flapRef.current.style.transform = `translateZ(${zShift.toFixed(2)}px) rotateX(${rotX.toFixed(2)}deg)`;
      }

      // 3. ENVELOPE SHELL (640ms -> 1680ms): after a brief beat showing the black sheet tucked INSIDE the V-pocket,
      //    the envelope glides smoothly downward away like a hand sliding the envelope off the letter!
      if (envelopeBodyRef.current) {
        const eT = clamp01((elapsed - 640) / 1040);
        const eEase = easeInOutCubic(eT);
        const envY = 235 * eEase;
        const envZ = -70 * eEase;
        const envRotX = 10 * eEase;
        const envScale = 1 - 0.1 * eEase;
        const envOp = eT > 0.42 ? 1 - clamp01((eT - 0.42) / 0.58) : 1;
        envelopeBodyRef.current.style.transform = `translate3d(0, ${envY.toFixed(2)}px, ${envZ.toFixed(2)}px) rotateX(${envRotX.toFixed(2)}deg) scale(${envScale.toFixed(4)})`;
        envelopeBodyRef.current.style.opacity = envOp < 0.999 ? envOp.toFixed(3) : '';
      }

      // 4. OUTER CANDLELIGHT HALO softens cleanly into pure black before "Chiara Stabile"
      if (haloRef.current) {
        const hOp = 1 - easeInOutCubic(clamp01((elapsed - 900) / 900));
        haloRef.current.style.opacity = (0.8 * hOp).toFixed(3);
      }

      // 5. PURE-BLACK SHEET (540ms -> 2300ms):
      //    - Starts tucked inside the V-pocket (y = +14px, Z = 0px, strictly FLAT rotateX = 0 so ZERO horizontal clipping!)
      //    - Slides straight upward out of the V-opening while the envelope drops away below it
      //    - Once clear of the envelope, expands in ONE continuous exponential cinema push into 100% pure black!
      if (blackSheetRef.current) {
        const p = clamp01((elapsed - 540) / 1760);

        // Smooth pull-out from inside the V-pocket (+14px -> -58px peak as it leaves the V -> gently centers to 0px)
        const startOffset = 14 * (1 - easeOutCubic(clamp01(p / 0.35)));
        const emergeArc = -64 * Math.sin(Math.PI * Math.pow(p, 0.72)) * (1 - easeInOutCubic(clamp01((p - 0.48) / 0.52)));
        const sheetY = startOffset + emergeArc;

        // Stay strictly at Z = 0 inside the pocket until p > 0.28 (while envelope has already dropped away),
        // then glide smoothly forward toward camera!
        const sheetZ = 140 * easeInOutCubic(clamp01((p - 0.28) / 0.72));

        // Continuous exponential zoom into full-screen pure black #000000
        const zoomProgress = easeInExpoSoft(clamp01((p - 0.22) / 0.78));
        const gentleLiftScale = 0.94 + 0.1 * easeOutCubic(clamp01(p / 0.48));
        const sheetScale = gentleLiftScale + (targetFullScale - gentleLiftScale) * zoomProgress;

        const borderFade = 1 - easeInOutCubic(clamp01((p - 0.52) / 0.3));
        const radiusPx = 10 * (1 - easeInOutQuint(clamp01((p - 0.44) / 0.42)));

        blackSheetRef.current.style.transform = `translate3d(0, ${sheetY.toFixed(2)}px, ${sheetZ.toFixed(2)}px) scale(${sheetScale.toFixed(4)})`;
        blackSheetRef.current.style.borderColor = `rgba(253, 224, 138, ${(0.58 * borderFade).toFixed(3)})`;
        blackSheetRef.current.style.borderRadius = `${radiusPx.toFixed(2)}px`;
        blackSheetRef.current.style.boxShadow =
          borderFade > 0.02
            ? `0 22px 60px rgba(0, 0, 0, ${(0.85 * borderFade).toFixed(3)}), 0 0 26px rgba(251, 191, 36, ${(0.16 * borderFade).toFixed(3)})`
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
      {/* Hidden SVG defining the authentic curved V-neck envelope pocket cutout (scales cleanly to any size!) */}
      <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
        <defs>
          <clipPath id="christmasLetterVPocketClip" clipPathUnits="objectBoundingBox">
            <path d="M 0,0.02 C 0.14,0.16 0.34,0.34 0.5,0.41 C 0.66,0.34 0.86,0.16 1,0.02 L 1,1 L 0,1 Z" />
          </clipPath>
        </defs>
      </svg>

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
          {/* Warm candlelit halo strictly BEHIND the entire 3D envelope (Z = -48px) */}
          <div
            ref={haloRef}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-6 rounded-[32px] bg-amber-500/15 blur-2xl"
            style={{ opacity: 0.8, transform: 'translateZ(-48px)' }}
          />

          {/* Pure-Black Luxury Sheet (tucked visibly INSIDE the V-neck pocket at Z=0, slides cleanly out then expands to 100% black!) */}
          <div
            ref={blackSheetRef}
            className="pointer-events-none absolute left-[6%] right-[6%] top-[9%] bottom-[8%] rounded-[10px] border border-amber-200/50 bg-[#000000]"
            style={{
              transform: 'translate3d(0, 14px, 0px) scale(0.94)',
              willChange: 'transform',
            }}
          >
            <div
              ref={sheetInnerFrameRef}
              className="pointer-events-none absolute inset-2.5 rounded-md border border-amber-200/25"
            />
          </div>

          {/* Unified Envelope Shell (Back + V-Cut Front Pocket + Hinged Flap + Wax Seal) */}
          <div
            ref={envelopeBodyRef}
            className="pointer-events-none absolute inset-0"
            style={{ transformStyle: 'preserve-3d', willChange: 'transform, opacity' }}
          >
            {/* 1. Envelope Back Interior (rich crimson-burgundy velvet lining strictly behind sheet at Z = -20px) */}
            <div
              className="absolute inset-0 rounded-[14px] border border-amber-200/30 shadow-[0_28px_72px_rgba(0,0,0,0.9),0_0_42px_rgba(251,191,36,0.16)]"
              style={{
                background:
                  'linear-gradient(160deg, #3c0b16 0%, #581020 36%, #260710 100%)',
                transform: 'translateZ(-20px)',
              }}
            />

            {/* 2. Photorealistic Front Envelope Pocket with authentic V-shaped cutout (sits in front of tucked sheet at Z = +4px!) */}
            <div
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-[14px]"
              style={{
                transform: 'translateZ(4px)',
                clipPath: 'url(#christmasLetterVPocketClip)',
                WebkitClipPath: 'url(#christmasLetterVPocketClip)',
              }}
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

              {/* Warm golden-foil inscription centered gracefully below the V-opening */}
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

            {/* 2b. Delicate Gold Foil Seam & Shadow tracing the exact V-opening lip of the front pocket */}
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full rounded-[14px]"
              style={{ transform: 'translateZ(4.5px)' }}
            >
              <defs>
                <linearGradient id="vLipGold" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#d97706" stopOpacity="0.45" />
                  <stop offset="50%" stopColor="#fef08a" stopOpacity="0.92" />
                  <stop offset="100%" stopColor="#d97706" stopOpacity="0.45" />
                </linearGradient>
              </defs>
              {/* Soft shadow tucked just above the V-edge for tactile paper depth */}
              <path
                d="M 0,2 C 14,16 34,34 50,41 C 66,34 86,16 100,2"
                fill="none"
                stroke="rgba(0,0,0,0.55)"
                strokeWidth="1.4"
                transform="translate(0, 0.8)"
              />
              {/* Crisp metallic gold-foil edge along the V-pocket opening */}
              <path
                d="M 0,2 C 14,16 34,34 50,41 C 66,34 86,16 100,2"
                fill="none"
                stroke="url(#vLipGold)"
                strokeWidth="0.6"
              />
            </svg>

            {/* 3. Photorealistic Top Curved Starry Flap with Golden North Star (covers the V when closed, flips backward behind sheet on open!) */}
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

            {/* 4. Photorealistic Hand-Poured Melted Candle Wax Seal ("A.S" embossed in antique gold!) */}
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

            {/* Subtle golden hairline border framing the outer envelope edge */}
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
