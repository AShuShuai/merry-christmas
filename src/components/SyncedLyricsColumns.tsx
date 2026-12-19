import React, { useEffect, useState } from 'react';
import { Music2 } from 'lucide-react';
import { MY_SECRET_LYRICS } from '../config/mySecretLyrics';
import { chimeAudio } from '../utils/audio';

/**
 * 3D Cylinder / Drum Wheel Geometry Constants ("a rotola"):
 * Each verse sits on an imaginary vertical rotating drum of radius 195px, spaced 23° apart.
 * As the song progresses, the entire drum smoothly rolls upward with true 3D perspective & rotateX!
 */
const DRUM_RADIUS_PX = 195;
const STEP_ANGLE_DEG = 23;
const VISIBLE_NEIGHBORS = 3;

function findActiveLyricIndex(currentTimeSec: number): number {
  let idx = 0;
  for (let i = 0; i < MY_SECRET_LYRICS.length; i++) {
    if (currentTimeSec >= MY_SECRET_LYRICS[i].timeSec - 0.12) {
      idx = i;
    } else {
      break;
    }
  }
  return idx;
}

/**
 * 3D Rolling Drum ("a rotola") Synchronized Bilingual Lyrics framing the Quiz card:
 * - Desktop Left drum: Original Chinese lyrics (《我的秘密》) rotating on a smooth 3D cylinder
 * - Desktop Right drum: Curated poetic Italian translation rotating in lockstep on the mirror 3D cylinder
 * - Compact / Mobile screens: Elegant bottom rolling bilingual lyric strip below the Quiz card
 */
export const SyncedLyricsColumns = React.memo(() => {
  const [activeIdx, setActiveIdx] = useState<number>(() =>
    findActiveLyricIndex(chimeAudio.getIntroBgmTime()),
  );

  useEffect(() => {
    const syncNow = () => {
      const t = chimeAudio.getIntroBgmTime();
      const next = findActiveLyricIndex(t);
      setActiveIdx((prev) => (prev !== next ? next : prev));
    };

    syncNow();
    const audio = chimeAudio.getIntroBgmElement();
    const intervalId = window.setInterval(syncNow, 120);
    audio?.addEventListener('timeupdate', syncNow);

    return () => {
      window.clearInterval(intervalId);
      audio?.removeEventListener('timeupdate', syncNow);
    };
  }, []);

  const currentLine = MY_SECRET_LYRICS[activeIdx] ?? MY_SECRET_LYRICS[0];

  const renderRollingDrum = (side: 'zh' | 'it') => {
    const isChinese = side === 'zh';
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed top-0 bottom-0 z-[5] hidden lg:flex flex-col justify-center ${
          isChinese
            ? 'left-4 xl:left-8 w-[calc((100vw-548px)/2-24px)] xl:w-[calc((100vw-560px)/2-48px)] max-w-[350px]'
            : 'right-4 xl:right-8 w-[calc((100vw-548px)/2-24px)] xl:w-[calc((100vw-560px)/2-48px)] max-w-[350px]'
        }`}
      >
        {/* Subtle top music label */}
        <div
          className={`mb-3 flex items-center gap-1.5 text-[10px] uppercase tracking-[0.26em] text-amber-200/45 ${
            isChinese ? 'justify-start pl-2' : 'justify-end pr-2'
          }`}
          style={{ fontFamily: '"Cinzel", Georgia, serif' }}
        >
          <Music2 size={11} className="text-amber-300/60" />
          <span>{isChinese ? '我的秘密 · 邓紫棋' : 'Il Mio Segreto · IT'}</span>
        </div>

        {/* 3D Perspective Cylinder Viewport ("a rotola") */}
        <div
          className="relative h-[420px] w-full overflow-hidden"
          style={{
            perspective: '880px',
            perspectiveOrigin: isChinese ? '25% 50%' : '75% 50%',
            WebkitMaskImage:
              'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.4) 14%, #000 32%, #000 68%, rgba(0,0,0,0.4) 86%, transparent 100%)',
            maskImage:
              'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.4) 14%, #000 32%, #000 68%, rgba(0,0,0,0.4) 86%, transparent 100%)',
          }}
        >
          {/* Subtle golden focus guide rails framing the front face of the rolling cylinder */}
          <div
            className="pointer-events-none absolute left-1 right-1 top-1/2 -translate-y-1/2 h-[68px]"
            style={{
              borderTop: '1px solid rgba(253, 224, 138, 0.12)',
              borderBottom: '1px solid rgba(253, 224, 138, 0.12)',
              background: isChinese
                ? 'linear-gradient(90deg, rgba(251, 191, 36, 0.06) 0%, rgba(251, 191, 36, 0.015) 75%, transparent 100%)'
                : 'linear-gradient(270deg, rgba(251, 191, 36, 0.06) 0%, rgba(251, 191, 36, 0.015) 75%, transparent 100%)',
            }}
          />

          <div
            className="relative h-full w-full"
            style={{ transformStyle: 'preserve-3d' }}
          >
            {MY_SECRET_LYRICS.map((line, i) => {
              const offset = i - activeIdx;
              const absOffset = Math.abs(offset);
              // Keep one extra neighbor rendered off-edge so verses smoothly roll in/out of the drum
              if (absOffset > VISIBLE_NEIGHBORS + 1) return null;

              const angleDeg = offset * STEP_ANGLE_DEG;
              const angleRad = (angleDeg * Math.PI) / 180;
              const translateY = Math.sin(angleRad) * DRUM_RADIUS_PX;
              const translateZ = (Math.cos(angleRad) - 1) * DRUM_RADIUS_PX;
              const rotateXDeg = -angleDeg;

              const isActive = absOffset === 0;
              const opacity =
                absOffset === 0
                  ? 1
                  : absOffset === 1
                    ? 0.48
                    : absOffset === 2
                      ? 0.22
                      : absOffset === 3
                        ? 0.09
                        : 0;
              const scale = isActive ? 1.03 : Math.max(0.84, 1 - absOffset * 0.055);
              const blurPx = absOffset === 0 ? 0 : absOffset === 1 ? 0.5 : absOffset === 2 ? 1.3 : 2.4;

              return (
                <div
                  key={`${side}-${line.timeSec}`}
                  className={`absolute left-0 right-0 top-1/2 flex items-center px-2.5 ${
                    isChinese ? 'justify-start text-left' : 'justify-end text-right'
                  }`}
                  style={{
                    height: '66px',
                    marginTop: '-33px',
                    opacity,
                    filter: blurPx > 0 ? `blur(${blurPx}px)` : 'none',
                    transform: `translate3d(0, ${translateY.toFixed(1)}px, ${translateZ.toFixed(1)}px) rotateX(${rotateXDeg.toFixed(1)}deg) scale(${scale.toFixed(3)})`,
                    transformOrigin: isChinese ? 'left center' : 'right center',
                    backfaceVisibility: 'hidden',
                    transition:
                      'transform 820ms cubic-bezier(0.22, 1, 0.36, 1), opacity 620ms ease, filter 620ms ease',
                    willChange: 'transform, opacity',
                  }}
                >
                  <p
                    className={`leading-snug transition-colors duration-500 ${
                      isActive
                        ? isChinese
                          ? 'text-[16px] xl:text-[18px] font-semibold text-amber-50'
                          : 'text-[14px] xl:text-[15.5px] italic font-semibold text-amber-50'
                        : isChinese
                          ? 'text-[14px] xl:text-[15px] font-normal text-amber-100/80'
                          : 'text-[12.5px] xl:text-[13.5px] italic font-normal text-amber-100/75'
                    }`}
                    style={{
                      fontFamily: isChinese
                        ? '"Noto Serif SC", "Songti SC", Georgia, serif'
                        : '"Playfair Display", Georgia, serif',
                      textShadow: isActive
                        ? '0 0 22px rgba(251, 191, 36, 0.48)'
                        : 'none',
                    }}
                  >
                    {isChinese ? line.zh : line.it}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      {renderRollingDrum('zh')}
      {renderRollingDrum('it')}

      {/* Compact Mobile/Tablet Live Rolling Bilingual Strip (below card, zero overlap) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-3 left-4 right-4 z-[5] flex lg:hidden flex-col items-center text-center"
        style={{ perspective: '600px' }}
      >
        <div
          key={activeIdx}
          className="animate-lyric-drum-roll max-w-md rounded-2xl border border-amber-200/15 bg-black/55 px-4 py-2 backdrop-blur-sm"
        >
          <p
            className="text-xs font-medium text-amber-50"
            style={{
              fontFamily: '"Noto Serif SC", "Songti SC", Georgia, serif',
              textShadow: '0 0 14px rgba(251, 191, 36, 0.35)',
            }}
          >
            {currentLine.zh}
          </p>
          <p
            className="mt-0.5 text-[11px] italic text-amber-200/80"
            style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
          >
            {currentLine.it}
          </p>
        </div>
      </div>
    </>
  );
});

SyncedLyricsColumns.displayName = 'SyncedLyricsColumns';
