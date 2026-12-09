import React from 'react';
import type { CinematicSubtitleState } from '../engine/cinematicIntro';

interface Props {
  subtitle: CinematicSubtitleState | null;
}

/**
 * Bilingual (Chinese + Italian) Cinema Subtitle Overlay for the 4-Act Christmas Short Film.
 * Supports 3 distinct directorial typography styles:
 * - mist-focus  (Act I):   blur-to-sharp emergence with tightening tracking over the void
 * - gold-sweep  (Act II):  horizontal champagne-gold light-beam shimmer illuminating each line
 * - poetic-rise (Act III & IV): staggered vertical reveal separated by an expanding golden hairline
 */
export const CinematicSubtitleOverlay = React.memo<Props>(({ subtitle }) => {
  if (!subtitle || subtitle.opacity <= 0.005) return null;

  const positionClass =
    subtitle.position === 'center'
      ? 'inset-x-0 top-[60%] sm:top-[61%]'
      : subtitle.position === 'top'
        ? 'inset-x-0 top-[clamp(48px,11.5vh,108px)]'
        : 'inset-x-0 bottom-[clamp(66px,15.5vh,144px)]';

  const isTopCompact = subtitle.position === 'top';
  const zhFont = '"Noto Serif SC", "Songti SC", "STSong", Georgia, serif';
  const itFont = '"Playfair Display", Georgia, serif';

  return (
    <div
      aria-hidden="true"
      className={`fixed z-[60] flex flex-col items-center justify-center px-6 text-center pointer-events-none ${positionClass}`}
      style={{ opacity: subtitle.opacity }}
    >
      <div key={subtitle.id} className="flex max-w-3xl flex-col items-center">
        {subtitle.style === 'mist-focus' && (
          <>
            <p
              className="animate-subtitle-mist-zh opacity-0 text-xl sm:text-3xl md:text-[34px] font-semibold text-amber-50"
              style={{
                fontFamily: zhFont,
                textShadow: '0 0 26px rgba(251, 191, 36, 0.42), 0 2px 14px rgba(0, 0, 0, 0.78)',
              }}
            >
              「{subtitle.zh}」
            </p>
            <div
              className="mt-3.5 h-[1px] w-32 sm:w-44 opacity-0"
              style={{
                background: 'linear-gradient(90deg, transparent, rgba(253, 224, 138, 0.85), transparent)',
                animation: 'cinemaFlareExpand 1.2s cubic-bezier(0.16, 1, 0.3, 1) 0.35s forwards',
              }}
            />
            <p
              className="animate-subtitle-mist-it opacity-0 mt-3 text-sm sm:text-lg italic font-semibold text-amber-100/90"
              style={{
                fontFamily: itFont,
                textShadow: '0 0 18px rgba(251, 191, 36, 0.3), 0 2px 10px rgba(0, 0, 0, 0.85)',
              }}
            >
              {subtitle.it}
            </p>
          </>
        )}

        {subtitle.style === 'gold-sweep' && (
          <>
            <p
              className="animate-subtitle-gold-sweep opacity-0 text-lg sm:text-2xl md:text-[30px] font-semibold tracking-[0.16em]"
              style={{
                fontFamily: zhFont,
                filter: 'drop-shadow(0 2px 14px rgba(0, 0, 0, 0.85)) drop-shadow(0 0 18px rgba(251, 191, 36, 0.35))',
              }}
            >
              「{subtitle.zh}」
            </p>
            <p
              className="animate-subtitle-gold-sweep opacity-0 mt-2.5 text-sm sm:text-base md:text-lg italic font-semibold tracking-wide"
              style={{
                fontFamily: itFont,
                animationDelay: '0.28s',
                filter: 'drop-shadow(0 2px 12px rgba(0, 0, 0, 0.9)) drop-shadow(0 0 14px rgba(251, 191, 36, 0.25))',
              }}
            >
              {subtitle.it}
            </p>
          </>
        )}

        {subtitle.style === 'poetic-rise' && (
          <>
            <p
              className={`animate-subtitle-poetic-zh opacity-0 font-semibold tracking-[0.18em] text-amber-50 ${
                isTopCompact ? 'text-base sm:text-xl md:text-2xl' : 'text-lg sm:text-2xl md:text-[30px]'
              }`}
              style={{
                fontFamily: zhFont,
                textShadow: '0 0 24px rgba(251, 191, 36, 0.45), 0 2px 14px rgba(0, 0, 0, 0.85)',
              }}
            >
              「{subtitle.zh}」
            </p>
            <div
              className="my-2.5 h-[1px] w-28 sm:w-44 opacity-0"
              style={{
                background: 'linear-gradient(90deg, transparent, rgba(253, 224, 138, 0.88), transparent)',
                animation: 'cinemaFlareExpand 1.05s cubic-bezier(0.16, 1, 0.3, 1) 0.22s forwards',
              }}
            />
            <p
              className={`animate-subtitle-poetic-it opacity-0 italic font-semibold tracking-wide text-amber-100/95 ${
                isTopCompact ? 'text-xs sm:text-base' : 'text-sm sm:text-base md:text-lg'
              }`}
              style={{
                fontFamily: itFont,
                textShadow: '0 0 18px rgba(251, 191, 36, 0.34), 0 2px 12px rgba(0, 0, 0, 0.9)',
              }}
            >
              {subtitle.it}
            </p>
          </>
        )}
      </div>
    </div>
  );
});

CinematicSubtitleOverlay.displayName = 'CinematicSubtitleOverlay';
