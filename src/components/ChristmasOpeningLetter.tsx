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
const easeInExpoSoft = (t: number) => (t <= 0 ? 0 : Math.pow(t, 2.65));

/**
 * Photorealistic Starry-Night & Burgundy Christmas Letter with true deterministic z-index layering:
 *   z=10 : Crimson-burgundy envelope back interior
 *   z=12 : Opened starry flap (swaps from z=40 -> z=12 at exact 90° edge-on!)
 *   z=20 : Pure-black luxury sheet visibly nestled INSIDE the V-neck pocket
 *   z=30 : Gold-trimmed V-shaped photorealistic front pocket (ALWAYS cleanly in front of the tucked sheet!)
 *   z=45 : Hand-poured "A.S" wax seal
 *
 * Because z-index ordering is 100% independent of preserve-3d/clip-path flattening, the black sheet is
 * IMMEDIATELY visible sitting inside the crimson V-opening the moment the flap lifts, then slides smoothly
 * upward out of the V while the envelope glides downward and expands unbroken into pure #000000!
 */
export const ChristmasOpeningLetter = React.memo<Props>(({ isOpening, onOpen }) => {
  const envBackRef = useRef<HTMLDivElement | null>(null);
  const envPocketRef = useRef<HTMLDivElement | null>(null);
  const envLipRef = useRef<SVGSVGElement | null>(null);
  const envBorderRef = useRef<HTMLDivElement | null>(null);
  const flapRef = useRef<HTMLDivElement | null>(null);
  const sealWrapRef = useRef<HTMLDivElement | null>(null);
  const sealRef = useRef<HTMLImageElement | null>(null);
  const blackSheetRef = useRef<HTMLDivElement | null>(null);
  const sheetDecorRef = useRef<HTMLDivElement | null>(null);
  const haloRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpening) return;

    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const TOTAL_MS = 2320;
    const startMs = performance.now();
    let rafId = 0;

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

      // 1. WAX SEAL (0ms -> 380ms): bright swell + dissolves cleanly as sparks burst
      if (sealRef.current) {
        const sT = clamp01(elapsed / 380);
        const sEase = easeOutCubic(sT);
        const sScale = 1 + 0.22 * Math.sin(sT * Math.PI * 0.65) - 0.55 * sT * sT;
        const sOp = 1 - clamp01((sT - 0.28) / 0.72);
        sealRef.current.style.transform = `translate3d(0, ${(-8 * sEase).toFixed(2)}px, 0) scale(${Math.max(0.4, sScale).toFixed(4)})`;
        sealRef.current.style.opacity = sOp.toFixed(3);
      }

      // 2. ENVELOPE DROP TRANSFORM (680ms -> 1660ms):
      //    After the flap opens and clearly reveals the black sheet sitting INSIDE the V-pocket,
      //    all envelope parts (back, opened flap, V-pocket, gold lip, outer frame) glide smoothly downward together!
      const eT = clamp01((elapsed - 680) / 980);
      const eEase = easeInOutCubic(eT);
      const envY = 255 * eEase;
      const envScale = 1 - 0.08 * eEase;
      const envOp = eT > 0.36 ? 1 - clamp01((eT - 0.36) / 0.64) : 1;
      const envTransform = `translate3d(0, ${envY.toFixed(2)}px, 0) scale(${envScale.toFixed(4)})`;
      const envOpStr = envOp.toFixed(3);

      if (envBackRef.current) {
        envBackRef.current.style.transform = envTransform;
        envBackRef.current.style.opacity = envOpStr;
      }
      if (envPocketRef.current) {
        envPocketRef.current.style.transform = envTransform;
        envPocketRef.current.style.opacity = envOpStr;
      }
      if (envLipRef.current) {
        envLipRef.current.style.transform = envTransform;
        envLipRef.current.style.opacity = envOpStr;
      }
      if (envBorderRef.current) {
        envBorderRef.current.style.transform = envTransform;
        envBorderRef.current.style.opacity = envOpStr;
      }
      if (sealWrapRef.current) {
        sealWrapRef.current.style.transform = `translate(-50%, -50%) translate3d(0, ${envY.toFixed(2)}px, 0)`;
      }

      // 3. TOP FLAP (70ms -> 720ms): rotates open upward with perspective; swaps z-index 40 -> 12
      //    at the exact 90° edge-on instant (~395ms) so it sits cleanly BEHIND the tucked black sheet!
      if (flapRef.current) {
        const fT = clamp01((elapsed - 70) / 650);
        const fEase = easeInOutCubic(fT);
        const rotX = -174 * fEase;
        flapRef.current.style.zIndex = rotX <= -88 ? '12' : '40';
        flapRef.current.style.transform = `translate3d(0, ${envY.toFixed(2)}px, 0) scale(${envScale.toFixed(4)}) perspective(1100px) rotateX(${rotX.toFixed(2)}deg)`;
        flapRef.current.style.opacity = envOpStr;
      }

      // 4. OUTER CANDLELIGHT HALO softens cleanly into pure black
      if (haloRef.current) {
        const hOp = 1 - easeInOutCubic(clamp01((elapsed - 820) / 880));
        haloRef.current.style.opacity = (0.8 * hOp).toFixed(3);
      }

      // 5. PURE-BLACK SHEET (always at z=20 — visibly INSIDE the V-pocket as soon as flap opens at ~400ms!):
      //    - Gently pulls upward out of the V-pocket starting at 520ms (while V-pocket z=30 stays crisply in front!)
      //    - As the envelope drops clear below it, expands in ONE continuous exponential zoom into 100% #000000!
      if (blackSheetRef.current) {
        const p = clamp01((elapsed - 520) / 1780);

        // Starts nestled inside the V-pocket at y=+16px (top gold border clearly visible inside the crimson V!)
        // Smoothly rises out of the V up to -62px, then glides back to dead-center 0px as it fills the screen
        const startOffset = 16 * (1 - easeOutCubic(clamp01(p / 0.34)));
        const emergeArc =
          -66 * Math.sin(Math.PI * Math.pow(p, 0.7)) * (1 - easeInOutCubic(clamp01((p - 0.45) / 0.55)));
        const sheetY = startOffset + emergeArc;

        // Continuous exponential zoom: dignified lift out of the envelope (0.93 -> 1.05), then seamless push into full black!
        const zoomProgress = easeInExpoSoft(clamp01((p - 0.24) / 0.76));
        const gentleLiftScale = 0.93 + 0.12 * easeOutCubic(clamp01(p / 0.46));
        const sheetScale = gentleLiftScale + (targetFullScale - gentleLiftScale) * zoomProgress;

        // Subtle tactile charcoal-velvet card sheen that melts cleanly into pure #000000 as it zooms in
        const cardSurfaceFade = 1 - easeInOutCubic(clamp01((p - 0.38) / 0.34));
        const borderFade = 1 - easeInOutCubic(clamp01((p - 0.48) / 0.32));
        const radiusPx = 10 * (1 - easeInOutQuint(clamp01((p - 0.42) / 0.42)));

        // Lift z-index above the fading envelope only once the sheet has cleared the V-pocket (p > 0.48)
        blackSheetRef.current.style.zIndex = p > 0.48 ? '35' : '20';
        blackSheetRef.current.style.transform = `translate3d(0, ${sheetY.toFixed(2)}px, 0) scale(${sheetScale.toFixed(4)})`;
        blackSheetRef.current.style.background =
          cardSurfaceFade > 0.01
            ? `linear-gradient(180deg, rgba(24, 22, 30, ${cardSurfaceFade.toFixed(3)}) 0%, rgba(9, 9, 13, ${cardSurfaceFade.toFixed(3)}) 55%, #000000 100%), #000000`
            : '#000000';
        blackSheetRef.current.style.borderColor = `rgba(253, 224, 138, ${(0.62 * borderFade).toFixed(3)})`;
        blackSheetRef.current.style.borderRadius = `${radiusPx.toFixed(2)}px`;
        blackSheetRef.current.style.boxShadow =
          borderFade > 0.02
            ? `0 18px 48px rgba(0, 0, 0, ${(0.88 * borderFade).toFixed(3)}), 0 0 22px rgba(251, 191, 36, ${(0.18 * borderFade).toFixed(3)})`
            : 'none';

        if (sheetDecorRef.current) {
          sheetDecorRef.current.style.opacity = borderFade.toFixed(3);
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
      {/* SVG defining the authentic curved V-neck envelope pocket cutout */}
      <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
        <defs>
          <clipPath id="christmasLetterVPocketClip" clipPathUnits="objectBoundingBox">
            <path d="M 0,0.02 C 0.14,0.16 0.34,0.34 0.5,0.42 C 0.66,0.34 0.86,0.16 1,0.02 L 1,1 L 0,1 Z" />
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
      >
        <div
          className={`relative w-[332px] sm:w-[468px] aspect-[1.52/1] ${
            isOpening ? '' : 'transition-transform duration-500 group-hover:scale-[1.025]'
          }`}
        >
          {/* Warm candlelit halo strictly behind envelope (z=1) */}
          <div
            ref={haloRef}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-6 rounded-[32px] bg-amber-500/15 blur-2xl"
            style={{ zIndex: 1, opacity: 0.8 }}
          />

          {/* LAYER 1 (z=10): Envelope Back Interior (rich crimson-burgundy velvet lining!) */}
          <div
            ref={envBackRef}
            className="pointer-events-none absolute inset-0 rounded-[14px] border border-amber-200/30 shadow-[0_28px_72px_rgba(0,0,0,0.9),0_0_42px_rgba(251,191,36,0.16)]"
            style={{
              zIndex: 10,
              background:
                'linear-gradient(160deg, #4c0d1c 0%, #6d1428 38%, #2a0711 100%)',
              willChange: 'transform, opacity',
            }}
          />

          {/* LAYER 2 (z=20): Pure-Black Luxury Sheet VISIBLY TUCKED INSIDE the crimson V-pocket! */}
          <div
            ref={blackSheetRef}
            className="pointer-events-none absolute left-[5.5%] right-[5.5%] top-[6%] bottom-[8%] rounded-[10px] border border-amber-200/60"
            style={{
              zIndex: 20,
              background:
                'linear-gradient(180deg, rgba(24, 22, 30, 1) 0%, rgba(9, 9, 13, 1) 55%, #000000 100%)',
              transform: 'translate3d(0, 16px, 0) scale(0.93)',
              boxShadow: '0 14px 36px rgba(0, 0, 0, 0.85), 0 0 18px rgba(251, 191, 36, 0.16)',
              willChange: 'transform',
            }}
          >
            {/* Delicate inner gold hairline frame + tiny top star emblem so Chiara clearly sees the black card tucked inside the V! */}
            <div ref={sheetDecorRef} className="pointer-events-none absolute inset-0">
              <div className="absolute inset-2.5 rounded-md border border-amber-200/28" />
              <div className="absolute inset-x-0 top-5 flex items-center justify-center gap-2 text-amber-200/75">
                <span className="h-[1px] w-10 bg-gradient-to-r from-transparent to-amber-200/55" />
                <span className="text-[11px] leading-none">✦</span>
                <span className="h-[1px] w-10 bg-gradient-to-l from-transparent to-amber-200/55" />
              </div>
            </div>
          </div>

          {/* LAYER 3 (z=30): Photorealistic Front Envelope Pocket cut in an authentic V-shape (ALWAYS in front of the tucked black sheet!) */}
          <div
            ref={envPocketRef}
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-[14px]"
            style={{
              zIndex: 30,
              clipPath: 'url(#christmasLetterVPocketClip)',
              WebkitClipPath: 'url(#christmasLetterVPocketClip)',
              willChange: 'transform, opacity',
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

          {/* LAYER 3b (z=31): Delicate Gold Foil Lip & Tactile Shadow tracing the V-opening */}
          <svg
            ref={envLipRef}
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full rounded-[14px]"
            style={{ zIndex: 31, willChange: 'transform, opacity' }}
          >
            <defs>
              <linearGradient id="vLipGold" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#d97706" stopOpacity="0.45" />
                <stop offset="50%" stopColor="#fef08a" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#d97706" stopOpacity="0.45" />
              </linearGradient>
            </defs>
            <path
              d="M 0,2 C 14,16 34,34 50,42 C 66,34 86,16 100,2"
              fill="none"
              stroke="rgba(0,0,0,0.58)"
              strokeWidth="1.5"
              transform="translate(0, 0.8)"
            />
            <path
              d="M 0,2 C 14,16 34,34 50,42 C 66,34 86,16 100,2"
              fill="none"
              stroke="url(#vLipGold)"
              strokeWidth="0.65"
            />
          </svg>

          {/* LAYER 3c (z=32): Subtle golden hairline framing the outer envelope */}
          <div
            ref={envBorderRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[14px] border border-amber-200/35"
            style={{ zIndex: 32, willChange: 'transform, opacity' }}
          />

          {/* LAYER 4 (z=40 closed -> swaps to z=12 behind sheet at exact 90° open!): Starry Top Flap */}
          <div
            ref={flapRef}
            className="pointer-events-none absolute inset-x-0 top-0 h-[56%]"
            style={{
              zIndex: 40,
              transformOrigin: 'top center',
              transform: 'perspective(1100px) rotateX(0deg)',
              willChange: 'transform, opacity',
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

          {/* LAYER 5 (z=45): Hand-Poured Melted Candle Wax Seal ("A.S" embossed in antique gold!) */}
          <div
            ref={sealWrapRef}
            className="pointer-events-none absolute left-1/2 top-[51%]"
            style={{ zIndex: 45, transform: 'translate(-50%, -50%)' }}
          >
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
