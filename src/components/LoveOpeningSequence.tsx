import React, { useEffect, useState } from 'react';

interface Props {
  onComplete: () => void;
}

interface LoveCell {
  id: string;
  row: number;
  col: number;
  text: string;
  lang: string;
  isChinese?: boolean;
  delayMs: number;
  opacity: number;
  sizeClass: string;
  offsetX: number;
  offsetY: number;
  tiltDeg: number;
}

/**
 * 6x5 non-overlapping grid covering every quadrant of the dark screen while leaving
 * the exact center cells (rows 2-3, cols 1-3) strictly clear for the radiant central "Ti amo".
 * Every cell has bounded micro-offsets (±6px) so phrases NEVER collide with each other!
 */
const MULTILINGUAL_LOVE_CELLS: LoveCell[] = [
  // Row 0 (top edge across 5 columns)
  { id: 'zh-1', row: 0, col: 0, text: '我爱你', lang: 'ZH', isChinese: true, delayMs: 260, opacity: 0.62, sizeClass: 'text-sm sm:text-2xl', offsetX: 4, offsetY: 2, tiltDeg: -2 },
  { id: 'en', row: 0, col: 1, text: 'I love you', lang: 'EN', delayMs: 620, opacity: 0.42, sizeClass: 'text-[11px] sm:text-lg', offsetX: -3, offsetY: 4, tiltDeg: 1 },
  { id: 'fr', row: 0, col: 2, text: "Je t'aime", lang: 'FR', delayMs: 180, opacity: 0.56, sizeClass: 'text-xs sm:text-xl', offsetX: 2, offsetY: -2, tiltDeg: -1 },
  { id: 'jp', row: 0, col: 3, text: '愛してる', lang: 'JA', delayMs: 880, opacity: 0.48, sizeClass: 'text-xs sm:text-xl', offsetX: -4, offsetY: 3, tiltDeg: 2 },
  { id: 'es', row: 0, col: 4, text: 'Te amo', lang: 'ES', delayMs: 420, opacity: 0.52, sizeClass: 'text-xs sm:text-xl', offsetX: -2, offsetY: -3, tiltDeg: -2 },

  // Row 1 (upper mid band)
  { id: 'ko', row: 1, col: 0, text: '사랑해', lang: 'KO', delayMs: 740, opacity: 0.54, sizeClass: 'text-xs sm:text-xl', offsetX: 5, offsetY: -2, tiltDeg: 2 },
  { id: 'de', row: 1, col: 1, text: 'Ich liebe dich', lang: 'DE', delayMs: 1120, opacity: 0.38, sizeClass: 'text-[10px] sm:text-base', offsetX: -4, offsetY: 2, tiltDeg: -1 },
  { id: 'pt', row: 1, col: 2, text: 'Eu te amo', lang: 'PT', delayMs: 520, opacity: 0.46, sizeClass: 'text-[11px] sm:text-lg', offsetX: 3, offsetY: -4, tiltDeg: 1 },
  { id: 'el', row: 1, col: 3, text: "Σ' αγαπώ", lang: 'EL', delayMs: 1320, opacity: 0.44, sizeClass: 'text-[11px] sm:text-lg', offsetX: -2, offsetY: 2, tiltDeg: -2 },
  { id: 'ru', row: 1, col: 4, text: 'Я тебя люблю', lang: 'RU', delayMs: 960, opacity: 0.4, sizeClass: 'text-[10px] sm:text-base', offsetX: -4, offsetY: -2, tiltDeg: 1 },

  // Row 2 (left & right flanks framing the center "Ti amo" — cols 1,2,3 kept empty!)
  { id: 'ar', row: 2, col: 0, text: 'أحبك', lang: 'AR', delayMs: 1480, opacity: 0.5, sizeClass: 'text-sm sm:text-2xl', offsetX: 4, offsetY: 0, tiltDeg: -1 },
  { id: 'zh-2', row: 2, col: 4, text: '我爱你', lang: 'ZH', isChinese: true, delayMs: 360, opacity: 0.64, sizeClass: 'text-sm sm:text-2xl', offsetX: -4, offsetY: 2, tiltDeg: 2 },

  // Row 3 (left & right flanks framing the center "Ti amo" — cols 1,2,3 kept empty!)
  { id: 'tr', row: 3, col: 0, text: 'Seni seviyorum', lang: 'TR', delayMs: 1720, opacity: 0.36, sizeClass: 'text-[10px] sm:text-base', offsetX: 3, offsetY: 3, tiltDeg: 1 },
  { id: 'sv', row: 3, col: 4, text: 'Jag älskar dig', lang: 'SV', delayMs: 1240, opacity: 0.4, sizeClass: 'text-[10px] sm:text-base', offsetX: -3, offsetY: -3, tiltDeg: -1 },

  // Row 4 (lower mid band)
  { id: 'nl', row: 4, col: 0, text: 'Ik hou van jou', lang: 'NL', delayMs: 1620, opacity: 0.38, sizeClass: 'text-[10px] sm:text-base', offsetX: 4, offsetY: -2, tiltDeg: -2 },
  { id: 'pl', row: 4, col: 1, text: 'Kocham cię', lang: 'PL', delayMs: 1040, opacity: 0.44, sizeClass: 'text-[11px] sm:text-lg', offsetX: -2, offsetY: 3, tiltDeg: 1 },
  { id: 'ro', row: 4, col: 2, text: 'Te iubesc', lang: 'RO', delayMs: 680, opacity: 0.48, sizeClass: 'text-[11px] sm:text-lg', offsetX: 2, offsetY: 4, tiltDeg: -1 },
  { id: 'cs', row: 4, col: 3, text: 'Miluji tě', lang: 'CS', delayMs: 1420, opacity: 0.42, sizeClass: 'text-[11px] sm:text-lg', offsetX: -3, offsetY: -2, tiltDeg: 2 },
  { id: 'vi', row: 4, col: 4, text: 'Anh yêu em', lang: 'VI', delayMs: 1840, opacity: 0.46, sizeClass: 'text-[11px] sm:text-lg', offsetX: -4, offsetY: 2, tiltDeg: -1 },

  // Row 5 (bottom edge across 5 columns)
  { id: 'no', row: 5, col: 0, text: 'Jeg elsker deg', lang: 'NO', delayMs: 1960, opacity: 0.36, sizeClass: 'text-[10px] sm:text-base', offsetX: 3, offsetY: -3, tiltDeg: 1 },
  { id: 'th', row: 5, col: 1, text: 'ฉันรักคุณ', lang: 'TH', delayMs: 1560, opacity: 0.44, sizeClass: 'text-[11px] sm:text-lg', offsetX: -2, offsetY: -2, tiltDeg: -2 },
  { id: 'hu', row: 5, col: 2, text: 'Szeretlek', lang: 'HU', delayMs: 820, opacity: 0.5, sizeClass: 'text-xs sm:text-xl', offsetX: 2, offsetY: -3, tiltDeg: 1 },
  { id: 'tl', row: 5, col: 3, text: 'Mahal kita', lang: 'TL', delayMs: 1780, opacity: 0.42, sizeClass: 'text-[11px] sm:text-lg', offsetX: -3, offsetY: -2, tiltDeg: -1 },
  { id: 'ca', row: 5, col: 4, text: "T'estimo", lang: 'CA', delayMs: 1180, opacity: 0.52, sizeClass: 'text-xs sm:text-xl', offsetX: -4, offsetY: -3, tiltDeg: 2 },
];

type TitlePhase = 'chiara-in' | 'chiara-out' | 'tiamo' | 'exit';

/**
 * Pure-black cinema opening title sequence played right before the Quiz:
 * 1. "Chiara Stabile" appears like a movie title at dead center, then softly dissolves.
 * 2. "Ti amo" blooms at dead center.
 * 3. "Ti amo" in 24 languages animates into a strictly non-overlapping grid filling the whole background.
 * 4. Smooth fade directly into the romantic Christmas Quiz.
 */
export const LoveOpeningSequence = React.memo<Props>(({ onComplete }) => {
  const [phase, setPhase] = useState<TitlePhase>('chiara-in');

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      const quickTimer = window.setTimeout(onComplete, 900);
      return () => window.clearTimeout(quickTimer);
    }

    const t1 = window.setTimeout(() => setPhase('chiara-out'), 2650);
    const t2 = window.setTimeout(() => setPhase('tiamo'), 3550);
    const t3 = window.setTimeout(() => setPhase('exit'), 8550);
    const t4 = window.setTimeout(() => onComplete(), 9450);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [onComplete]);

  const showChiara = phase === 'chiara-in' || phase === 'chiara-out';
  const showTiAmo = phase === 'tiamo' || phase === 'exit';

  return (
    <div
      className={`fixed inset-0 z-[72] overflow-hidden bg-[#000000] select-none transition-opacity duration-[900ms] ${
        phase === 'exit' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Subtle warm golden ambient glow appearing gently behind "Ti amo" */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-1000 ${
          showTiAmo ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(251, 191, 36, 0.12) 0%, rgba(251, 191, 36, 0.03) 34%, rgba(0, 0, 0, 0) 68%)',
        }}
      />

      {/* PHASE 1: "Chiara Stabile" Cinema Title at Dead Center */}
      {showChiara && (
        <div className="fixed inset-0 z-20 flex flex-col items-center justify-center px-6 text-center">
          <div className={phase === 'chiara-out' ? 'animate-love-title-out' : 'animate-love-title-in'}>
            <h1
              className="text-4xl sm:text-6xl md:text-7xl italic font-semibold tracking-wider text-amber-50"
              style={{
                fontFamily: '"Playfair Display", Georgia, serif',
                backgroundImage: 'linear-gradient(180deg, #fffef8 0%, #fde68a 52%, #f59e0b 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                filter: 'drop-shadow(0 0 28px rgba(251, 191, 36, 0.38))',
              }}
            >
              Chiara Stabile
            </h1>
            <div
              className="mx-auto mt-5 h-[1px] w-40 sm:w-60 opacity-0"
              style={{
                background: 'linear-gradient(90deg, transparent, rgba(253, 224, 138, 0.85), transparent)',
                animation: 'cinemaFlareExpand 1.3s cubic-bezier(0.16, 1, 0.3, 1) 0.35s forwards',
              }}
            />
          </div>
        </div>
      )}

      {/* PHASE 2 & 3: Central "Ti amo" + Strictly Non-Overlapping Multilingual Background Grid */}
      {showTiAmo && (
        <>
          {/* Full-Viewport 6x5 Non-Overlapping Background Grid */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-10 grid grid-cols-5 grid-rows-6 gap-2 px-3 py-5 sm:gap-4 sm:px-8 sm:py-8"
          >
            {MULTILINGUAL_LOVE_CELLS.map((cell) => (
              <div
                key={cell.id}
                className="flex items-center justify-center overflow-hidden text-center"
                style={{
                  gridRow: cell.row + 1,
                  gridColumn: cell.col + 1,
                }}
              >
                <span
                  className={`animate-love-word inline-block whitespace-nowrap italic font-medium tracking-wide text-amber-100 ${cell.sizeClass}`}
                  style={
                    {
                      fontFamily: cell.isChinese
                        ? '"Noto Serif SC", "Songti SC", Georgia, serif'
                        : '"Playfair Display", Georgia, serif',
                      fontStyle: cell.isChinese ? 'normal' : 'italic',
                      animationDelay: `${cell.delayMs}ms, ${cell.delayMs + 950}ms`,
                      textShadow: '0 0 18px rgba(251, 191, 36, 0.28)',
                      '--lo': String(cell.opacity),
                      '--lx': `${cell.offsetX}px`,
                      '--ly': `${cell.offsetY}px`,
                      rotate: `${cell.tiltDeg}deg`,
                    } as React.CSSProperties
                  }
                >
                  {cell.text}
                </span>
              </div>
            ))}
          </div>

          {/* Radiant Central "Ti amo" Hero Title */}
          <div className="fixed inset-0 z-20 flex flex-col items-center justify-center px-6 text-center pointer-events-none">
            <div className="animate-love-center-in flex flex-col items-center">
              <div
                className="mb-4 h-[1px] w-24 sm:w-32 opacity-0"
                style={{
                  background: 'linear-gradient(90deg, transparent, rgba(253, 224, 138, 0.8), transparent)',
                  animation: 'cinemaFlareExpand 1.0s cubic-bezier(0.16, 1, 0.3, 1) 0.15s forwards',
                }}
              />
              <h2
                className="text-5xl sm:text-7xl md:text-8xl italic font-semibold tracking-wide"
                style={{
                  fontFamily: '"Playfair Display", Georgia, serif',
                  backgroundImage: 'linear-gradient(180deg, #ffffff 0%, #fef08a 48%, #f59e0b 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  filter: 'drop-shadow(0 0 36px rgba(251, 191, 36, 0.55))',
                }}
              >
                Ti amo
              </h2>
              <div
                className="mt-4 h-[1px] w-24 sm:w-32 opacity-0"
                style={{
                  background: 'linear-gradient(90deg, transparent, rgba(253, 224, 138, 0.8), transparent)',
                  animation: 'cinemaFlareExpand 1.0s cubic-bezier(0.16, 1, 0.3, 1) 0.25s forwards',
                }}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
});

LoveOpeningSequence.displayName = 'LoveOpeningSequence';
