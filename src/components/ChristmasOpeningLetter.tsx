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
        isOpening ? 'pointer-events-none' : 'cursor-pointer animate-fade-in'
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

          {/* 1. Envelope Back Interior (sits behind the inner black sheet at Z = -20px!) */}
          <div
            className="absolute inset-0 rounded-[14px] border border-amber-200/30 shadow-[0_28px_72px_rgba(0,0,0,0.9),0_0_42px_rgba(251,191,36,0.16)]"
            style={{
              background:
                'linear-gradient(160deg, #3c0b16 0%, #581020 36%, #260710 100%)',
              transform: 'translateZ(-20px)',
            }}
          />

          {/* 2. Inner Pure-Black Sheet (sandwiched INSIDE between back Z=-20px and front pocket Z=+4px -> slides up OUT of the envelope slot, then smoothly expands to full black background!) */}
          <div
            className={`pointer-events-none absolute left-[4.5%] right-[4.5%] top-[6%] bottom-[8%] rounded-[10px] border border-amber-200/45 bg-[#000000] shadow-[0_18px_50px_rgba(0,0,0,0.85)] ${
              isOpening ? 'animate-letter-black-expand' : ''
            }`}
            style={{
              transform: isOpening ? undefined : 'translateZ(0px)',
              willChange: 'transform',
            }}
          >
            {/* Ultra-subtle inner gold frame that dissolves cleanly as the black sheet fills the viewport */}
            <div
              className={`pointer-events-none absolute inset-2.5 rounded-md border border-amber-200/20 transition-opacity duration-500 ${
                isOpening ? 'opacity-0 delay-700' : 'opacity-100'
              }`}
            />
          </div>

          {/* 3. Photorealistic Front Envelope Pocket (sits in FRONT of the resting inner sheet at Z = +4px so the sheet physically slides out from INSIDE the pocket!) */}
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

          {/* 4. Photorealistic Top Curved Starry Flap with Golden North Star (closes in front at Z=+6px, flips back to Z<0 on open!) */}
          <div
            className={`pointer-events-none absolute inset-x-0 top-0 h-[56%] ${
              isOpening ? 'animate-letter-flap-open' : ''
            }`}
            style={{
              transformOrigin: 'top center',
              transformStyle: 'preserve-3d',
              transform: isOpening ? undefined : 'translateZ(6px)',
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

          {/* 5. Photorealistic Hand-Poured Melted Candle Wax Seal ("A.S" embossed in antique gold, sitting on top of the flap at Z = +10px!) */}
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

          {/* Subtle golden hairline border framing the outer front pocket edge */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[14px] border border-amber-200/35"
            style={{ transform: 'translateZ(5px)' }}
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
