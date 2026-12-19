import React from 'react';
import { Sparkles, Volume2, Camera } from 'lucide-react';

interface Props {
  isOpening: boolean;
  onOpen: () => void;
}

const SEAL_SPARKS = Array.from({ length: 18 }, (_, idx) => {
  const angle = (idx / 18) * Math.PI * 2;
  const dist = 66 + (idx % 3) * 30;
  return {
    sx: `${Math.round(Math.cos(angle) * dist)}px`,
    sy: `${Math.round(Math.sin(angle) * dist)}px`,
    size: idx % 3 === 0 ? 5.5 : 3.5,
    delay: `${(idx % 4) * 24}ms`,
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

/**
 * Photorealistic Starry-Night & Burgundy Christmas Letter with real hand-poured "A.S" wax seal.
 * Uses rectified fine-art envelope textures (starry pine forest, golden moon, leaping reindeer,
 * curved gold-star flap) + 3D-lit burgundy melted candle wax seal with embossed antique-gold "A.S".
 */
export const ChristmasOpeningLetter = React.memo<Props>(({ isOpening, onOpen }) => {
  return (
    <div
      onClick={!isOpening ? onOpen : undefined}
      className={`fixed inset-0 z-30 flex flex-col items-center justify-center px-5 py-6 text-center select-none ${
        isOpening ? 'animate-letter-stage-exit pointer-events-none' : 'cursor-pointer animate-fade-in'
      }`}
    >
      {/* Warm candlelit ambient radial glow behind the letter */}
      <div
        aria-hidden="true"
        className="animate-quiz-aura pointer-events-none absolute inset-0"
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

      {/* Subtle Top Festive Kicker */}
      <div
        className={`relative z-10 mb-5 flex items-center gap-2.5 text-amber-200/80 transition-opacity duration-500 ${
          isOpening ? 'opacity-0' : 'opacity-100'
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
        style={{ perspective: '1200px' }}
      >
        <div
          className="relative w-[332px] sm:w-[468px] aspect-[1.52/1] transition-transform duration-500 group-hover:scale-[1.025]"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {/* Warm candlelit halo intensifying when opened */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -inset-6 rounded-[32px] blur-2xl transition-all duration-700 ${
              isOpening
                ? 'bg-amber-300/35 opacity-100 scale-110'
                : 'bg-amber-500/14 opacity-80 group-hover:opacity-100'
            }`}
          />

          {/* 1. Envelope Back Interior (rich crimson-burgundy velvet paper lining) */}
          <div
            className="absolute inset-0 rounded-[14px] border border-amber-200/30 shadow-[0_28px_72px_rgba(0,0,0,0.9),0_0_42px_rgba(251,191,36,0.16)]"
            style={{
              background:
                'linear-gradient(160deg, #3c0b16 0%, #581020 36%, #260710 100%)',
            }}
          />

          {/* 2. Inner Cream Fine-Art Letter Card (peeks & glides smoothly up when opened!) */}
          <div
            className={`absolute left-[5.5%] right-[5.5%] top-[9%] bottom-[12%] rounded-lg border border-amber-400/55 px-6 py-5 flex flex-col items-center justify-center shadow-[0_14px_34px_rgba(0,0,0,0.55)] ${
              isOpening ? 'animate-letter-card-rise' : ''
            }`}
            style={{
              background:
                'linear-gradient(180deg, #fffdf8 0%, #fbf1dc 58%, #f3dfba 100%)',
              zIndex: 10,
            }}
          >
            <div className="pointer-events-none absolute inset-2 rounded border border-amber-700/25" />
            <span
              className="text-[9px] sm:text-[10px] uppercase tracking-[0.34em] text-amber-900/70"
              style={{ fontFamily: '"Cinzel", Georgia, serif' }}
            >
              Buon Natale
            </span>
            <span
              className="mt-1.5 text-2xl sm:text-[30px] italic font-semibold text-amber-950"
              style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
            >
              Per Chiara
            </span>
            <span className="mt-2 h-[1px] w-20 bg-gradient-to-r from-transparent via-amber-700/50 to-transparent" />
          </div>

          {/* 3. Photorealistic Front Envelope Pocket (landscape letter proportion, starry pines, moon & reindeer!) */}
          <div
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-[14px]"
            style={{ zIndex: 20 }}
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

            {/* Subtle warm golden-foil inscription centered gracefully below the wax seal */}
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
                className="mt-1 text-[8.5px] sm:text-[10px] uppercase tracking-[0.32em] text-amber-100/92"
                style={{
                  fontFamily: '"Cinzel", Georgia, serif',
                  textShadow: '0 2px 8px rgba(0, 0, 0, 0.95)',
                }}
              >
                Con tutto il mio amore
              </span>
            </div>
          </div>

          {/* 4. Photorealistic Top Curved Starry Flap with Golden North Star (flips open in 3D!) */}
          <div
            className={`pointer-events-none absolute inset-x-0 top-0 h-[56%] ${
              isOpening ? 'animate-letter-flap-open' : ''
            }`}
            style={{
              transformOrigin: 'top center',
              transformStyle: 'preserve-3d',
              zIndex: isOpening ? 5 : 30,
              transition: 'z-index 0ms linear 260ms',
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
            style={{ zIndex: 40 }}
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
              src="/letter/wax-seal-as.png"
              alt="Sigillo in ceralacca A.S"
              draggable={false}
              className={`h-[70px] w-[70px] sm:h-[88px] sm:w-[88px] object-contain transition-transform duration-300 group-hover:scale-110 ${
                isOpening ? 'animate-letter-seal-break' : ''
              }`}
              style={{
                filter:
                  'drop-shadow(0 8px 14px rgba(0, 0, 0, 0.8)) drop-shadow(0 0 18px rgba(251, 191, 36, 0.24))',
              }}
            />
          </div>

          {/* Subtle golden hairline border framing the outer envelope edge */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[14px] border border-amber-200/35"
            style={{ zIndex: 35 }}
          />
        </div>
      </button>

      {/* Bottom Notice: Audio & Camera permission requirement */}
      <div
        className={`relative z-10 mt-6 flex max-w-md items-center justify-center gap-2 rounded-full border border-amber-200/20 bg-white/[0.03] px-4 py-2 text-amber-100/80 backdrop-blur-sm transition-opacity duration-500 ${
          isOpening ? 'opacity-0' : 'opacity-100'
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
