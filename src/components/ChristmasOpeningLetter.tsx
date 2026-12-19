import React from 'react';
import { Sparkles } from 'lucide-react';

interface Props {
  isOpening: boolean;
  onOpen: () => void;
}

const SEAL_SPARKS = Array.from({ length: 16 }, (_, idx) => {
  const angle = (idx / 16) * Math.PI * 2;
  const dist = 62 + (idx % 3) * 28;
  return {
    sx: `${Math.round(Math.cos(angle) * dist)}px`,
    sy: `${Math.round(Math.sin(angle) * dist)}px`,
    size: idx % 3 === 0 ? 5.5 : 3.5,
    delay: `${(idx % 4) * 25}ms`,
  };
});

const LETTER_STARS = [
  { left: '12%', top: '18%', size: 3.5, delay: '0s', dur: '3.0s' },
  { left: '88%', top: '16%', size: 4, delay: '0.6s', dur: '2.8s' },
  { left: '18%', top: '79%', size: 3, delay: '1.1s', dur: '3.5s' },
  { left: '84%', top: '77%', size: 4, delay: '0.3s', dur: '3.2s' },
  { left: '34%', top: '12%', size: 2.5, delay: '1.5s', dur: '3.8s' },
  { left: '70%', top: '86%', size: 3, delay: '0.9s', dur: '3.3s' },
];

/**
 * Luxury Starry-Night & Burgundy Wax-Sealed Christmas Letter opening trigger.
 * Clicking breaks the wax seal in a burst of golden sparks, flips open the 3D envelope flap,
 * slides out the ivory gold-foil letter card, and melts smoothly into pure black for the cinema titles.
 */
export const ChristmasOpeningLetter = React.memo<Props>(({ isOpening, onOpen }) => {
  return (
    <div
      onClick={!isOpening ? onOpen : undefined}
      className={`fixed inset-0 z-30 flex flex-col items-center justify-center px-5 text-center select-none ${
        isOpening ? 'animate-letter-stage-exit pointer-events-none' : 'cursor-pointer animate-fade-in'
      }`}
    >
      {/* Subtle warm golden ambient glow behind the envelope */}
      <div
        aria-hidden="true"
        className="animate-quiz-aura pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(251, 191, 36, 0.14) 0%, rgba(127, 29, 29, 0.08) 28%, rgba(0, 0, 0, 0) 64%)',
        }}
      />

      {/* Twinkling delicate stars framing the pure-black backdrop */}
      {LETTER_STARS.map((st, i) => (
        <span
          key={i}
          aria-hidden="true"
          className="animate-christmas-star pointer-events-none absolute rounded-full bg-amber-200 shadow-[0_0_10px_rgba(253,224,138,0.85)]"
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

      {/* Top Festive Kicker */}
      <div
        className={`relative z-10 mb-7 flex items-center gap-2.5 text-amber-200/80 transition-opacity duration-500 ${
          isOpening ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <span className="h-[1px] w-9 bg-gradient-to-r from-transparent to-amber-200/60" />
        <Sparkles size={13} className="text-amber-300" />
        <span
          className="text-[11px] sm:text-xs uppercase tracking-[0.34em]"
          style={{ fontFamily: '"Cinzel", Georgia, serif' }}
        >
          Lettera di Natale · 2026
        </span>
        <Sparkles size={13} className="text-amber-300" />
        <span className="h-[1px] w-9 bg-gradient-to-l from-transparent to-amber-200/60" />
      </div>

      {/* Interactive 3D Christmas Envelope */}
      <button
        type="button"
        disabled={isOpening}
        onClick={(e) => {
          e.stopPropagation();
          if (!isOpening) onOpen();
        }}
        aria-label="Apri la lettera di Natale per Chiara"
        className={`group relative z-10 outline-none focus-visible:ring-2 focus-visible:ring-amber-300/70 rounded-2xl ${
          isOpening ? '' : 'animate-quiz-float'
        }`}
        style={{ perspective: '1100px' }}
      >
        <div
          className="relative w-[306px] sm:w-[396px] aspect-[1.52/1] transition-transform duration-500 group-hover:scale-[1.03]"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {/* Soft golden halo intensifying on opening */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -inset-6 rounded-[36px] blur-2xl transition-all duration-700 ${
              isOpening
                ? 'bg-amber-300/35 opacity-100 scale-110'
                : 'bg-amber-400/15 opacity-75 group-hover:opacity-100'
            }`}
          />

          {/* 1. Envelope Back Interior (dark burgundy-velvet lining) */}
          <div
            className="absolute inset-0 rounded-2xl border border-amber-200/40 shadow-[0_24px_65px_rgba(0,0,0,0.85),0_0_40px_rgba(251,191,36,0.18)]"
            style={{
              background:
                'linear-gradient(155deg, #1b0b14 0%, #3a1020 50%, #160912 100%)',
            }}
          />

          {/* 2. Inner Cream & Gold-Foil Christmas Letter Card (slides up out of the envelope!) */}
          <div
            className={`absolute left-[6%] right-[6%] top-[10%] bottom-[12%] rounded-xl border border-amber-300/65 px-5 py-4 flex flex-col items-center justify-center shadow-[0_12px_32px_rgba(0,0,0,0.45)] ${
              isOpening ? 'animate-letter-card-rise' : ''
            }`}
            style={{
              background:
                'linear-gradient(180deg, #fffdf7 0%, #fdf4e1 55%, #f7e6c4 100%)',
              zIndex: 10,
            }}
          >
            <div className="pointer-events-none absolute inset-2 rounded-lg border border-amber-600/25" />
            <span
              className="text-[9px] sm:text-[10px] uppercase tracking-[0.34em] text-amber-800/75"
              style={{ fontFamily: '"Cinzel", Georgia, serif' }}
            >
              Buon Natale
            </span>
            <span
              className="mt-1 text-2xl sm:text-3xl italic font-semibold text-amber-950"
              style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
            >
              Per Chiara
            </span>
            <span className="mt-1.5 h-[1px] w-16 bg-gradient-to-r from-transparent via-amber-700/50 to-transparent" />
          </div>

          {/* 3. Envelope Front Pocket SVG (Starry Night Navy + Festive Crimson + Gold Foil Pines & Moon) */}
          <svg
            viewBox="0 0 400 263"
            className="pointer-events-none absolute inset-0 h-full w-full rounded-2xl"
            style={{ zIndex: 20 }}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="envPocketBg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#09142c" />
                <stop offset="52%" stopColor="#121a3a" />
                <stop offset="100%" stopColor="#3c1120" />
              </linearGradient>
              <linearGradient id="envLeftWing" x1="0" y1="0" x2="1" y2="0.8">
                <stop offset="0%" stopColor="#0e1c3a" />
                <stop offset="100%" stopColor="#1b1530" />
              </linearGradient>
              <linearGradient id="envRightWing" x1="1" y1="0" x2="0" y2="0.8">
                <stop offset="0%" stopColor="#281227" />
                <stop offset="100%" stopColor="#151530" />
              </linearGradient>
              <linearGradient id="envGoldFoil" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#d97706" stopOpacity="0.45" />
                <stop offset="50%" stopColor="#fef08a" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#d97706" stopOpacity="0.45" />
              </linearGradient>
              <clipPath id="envBodyClip">
                <rect x="0" y="0" width="400" height="263" rx="16" ry="16" />
              </clipPath>
            </defs>

            <g clipPath="url(#envBodyClip)">
              {/* Left & Right envelope side folds */}
              <polygon points="0,0 206,138 0,263" fill="url(#envLeftWing)" />
              <polygon points="400,0 194,138 400,263" fill="url(#envRightWing)" />

              {/* Bottom front triangular pocket */}
              <polygon points="0,263 200,118 400,263" fill="url(#envPocketBg)" />

              {/* Delicate gold foil fold seams */}
              <line x1="0" y1="263" x2="200" y2="118" stroke="url(#envGoldFoil)" strokeWidth="1.2" opacity="0.7" />
              <line x1="400" y1="263" x2="200" y2="118" stroke="url(#envGoldFoil)" strokeWidth="1.2" opacity="0.7" />

              {/* Subtle starry-night gold micro-stars on lower pocket */}
              <circle cx="52" cy="186" r="1.2" fill="#fef08a" opacity="0.75" />
              <circle cx="88" cy="212" r="0.9" fill="#fde68a" opacity="0.6" />
              <circle cx="348" cy="184" r="1.2" fill="#fef08a" opacity="0.75" />
              <circle cx="316" cy="216" r="1.0" fill="#fde68a" opacity="0.65" />
              <circle cx="140" cy="236" r="0.8" fill="#ffffff" opacity="0.5" />
              <circle cx="268" cy="238" r="0.9" fill="#ffffff" opacity="0.55" />

              {/* Tiny crescent moon in gold foil on right wing */}
              <path
                d="M352 104 A11 11 0 1 0 364 120 A8.5 8.5 0 1 1 352 104 Z"
                fill="#fde68a"
                opacity="0.72"
              />

              {/* Delicate snowy Christmas pine silhouettes along bottom corners */}
              <path
                d="M18 263 L28 232 L38 263 Z M34 263 L46 222 L58 263 Z M52 263 L61 239 L70 263 Z"
                fill="#070d1e"
                opacity="0.85"
              />
              <path
                d="M332 263 L341 238 L350 263 Z M346 263 L358 220 L370 263 Z M366 263 L376 234 L386 263 Z"
                fill="#070d1e"
                opacity="0.85"
              />

              {/* Handwritten gold inscription on lower front of the envelope */}
              <text
                x="200"
                y="214"
                textAnchor="middle"
                fill="#fef3c7"
                fontSize="21"
                fontStyle="italic"
                fontWeight="600"
                style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
                opacity="0.95"
              >
                Per Chiara
              </text>
              <text
                x="200"
                y="236"
                textAnchor="middle"
                fill="#fde68a"
                fontSize="9"
                letterSpacing="3.4"
                style={{ fontFamily: '"Cinzel", Georgia, serif' }}
                opacity="0.72"
              >
                CON TUTTO IL MIO AMORE
              </text>

              {/* Outer fine gold foil frame */}
              <rect
                x="1"
                y="1"
                width="398"
                height="261"
                rx="15"
                ry="15"
                fill="none"
                stroke="url(#envGoldFoil)"
                strokeWidth="1.5"
                opacity="0.8"
              />
            </g>
          </svg>

          {/* 4. Top 3D Animated Envelope Flap (flips open backward on click!) */}
          <div
            className={`pointer-events-none absolute inset-x-0 top-0 h-[58%] ${
              isOpening ? 'animate-letter-flap-open' : ''
            }`}
            style={{
              transformOrigin: 'top center',
              transformStyle: 'preserve-3d',
              zIndex: isOpening ? 5 : 30,
              transition: 'z-index 0ms linear 260ms',
            }}
          >
            <svg viewBox="0 0 400 153" className="h-full w-full overflow-visible" aria-hidden="true">
              <defs>
                <linearGradient id="envTopFlap" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#0f1c3d" />
                  <stop offset="50%" stopColor="#1b1838" />
                  <stop offset="100%" stopColor="#461324" />
                </linearGradient>
                <linearGradient id="envFlapEdge" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#d97706" stopOpacity="0.4" />
                  <stop offset="50%" stopColor="#fef08a" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#d97706" stopOpacity="0.4" />
                </linearGradient>
                <filter id="flapShadow" x="-10%" y="-10%" width="120%" height="130%">
                  <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#000000" floodOpacity="0.55" />
                </filter>
              </defs>
              <path
                d="M14,0 L386,0 Q400,0 400,14 L216,142 Q200,153 184,142 L0,14 Q0,0 14,0 Z"
                fill="url(#envTopFlap)"
                stroke="url(#envFlapEdge)"
                strokeWidth="1.5"
                filter="url(#flapShadow)"
              />
              {/* Tiny gold 4-point star dust accents on the flap */}
              <circle cx="84" cy="36" r="1.2" fill="#fef08a" opacity="0.7" />
              <circle cx="316" cy="34" r="1.3" fill="#fef08a" opacity="0.75" />
              <circle cx="144" cy="64" r="0.9" fill="#ffffff" opacity="0.5" />
              <circle cx="260" cy="62" r="0.9" fill="#ffffff" opacity="0.5" />
            </svg>
          </div>

          {/* 5. Crimson & Gold Wax Seal Emblem at the Flap Tip (bursts into sparks on click!) */}
          <div
            className="pointer-events-none absolute left-1/2 top-[53%] -translate-x-1/2 -translate-y-1/2"
            style={{ zIndex: 40 }}
          >
            {/* Golden Spark Burst when breaking the seal */}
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

            <div
              className={`relative flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full border-2 border-amber-200/80 shadow-[0_6px_22px_rgba(0,0,0,0.65),0_0_26px_rgba(244,63,94,0.45)] transition-transform duration-300 group-hover:scale-110 ${
                isOpening ? 'animate-letter-seal-break' : 'animate-heart-glow'
              }`}
              style={{
                background:
                  'radial-gradient(circle at 32% 28%, #e11d48 0%, #9f1239 48%, #580a20 100%)',
              }}
            >
              {/* Inner embossed wax ring */}
              <div className="pointer-events-none absolute inset-1.5 rounded-full border border-amber-200/55" />
              {/* Embossed golden heart + star emblem */}
              <svg viewBox="0 0 24 24" className="relative z-10 h-6 w-6 sm:h-7 sm:w-7" aria-hidden="true">
                <path
                  d="M12 20.2C12 20.2 4.5 15.2 4.5 9.6C4.5 6.9 6.6 5 9 5C10.5 5 11.5 5.8 12 6.8C12.5 5.8 13.5 5 15 5C17.4 5 19.5 6.9 19.5 9.6C19.5 15.2 12 20.2 12 20.2Z"
                  fill="url(#sealGold)"
                />
                <defs>
                  <linearGradient id="sealGold" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#fffbeb" />
                    <stop offset="55%" stopColor="#fde68a" />
                    <stop offset="100%" stopColor="#d97706" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
          </div>
        </div>
      </button>

      {/* Bottom Invitation Prompt */}
      <div
        className={`relative z-10 mt-8 flex flex-col items-center gap-2 transition-opacity duration-500 ${
          isOpening ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <span
          className="text-xs sm:text-sm uppercase tracking-[0.3em] text-amber-100/90"
          style={{
            fontFamily: '"Cinzel", Georgia, serif',
            textShadow: '0 0 18px rgba(251, 191, 36, 0.35)',
          }}
        >
          Tocca il sigillo per aprire
        </span>
        <span className="text-[11px] tracking-[0.18em] text-white/40">
          Attiva l&apos;audio per l&apos;esperienza completa
        </span>
      </div>
    </div>
  );
});

ChristmasOpeningLetter.displayName = 'ChristmasOpeningLetter';
