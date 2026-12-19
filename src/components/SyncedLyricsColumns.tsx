import React, { useEffect, useState } from 'react';
import { Music2 } from 'lucide-react';
import { MY_SECRET_LYRICS } from '../config/mySecretLyrics';
import { chimeAudio } from '../utils/audio';

const ROW_HEIGHT_PX = 66;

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
 * Apple Music / Spotify-style synchronized bilingual lyrics backdrop framing the Quiz card:
 * - Desktop Left column: Original Chinese lyrics (《我的秘密》) scrolling smoothly line-by-line
 * - Desktop Right column: Curated poetic Italian translation synchronized to the exact same verse
 * - Compact / Mobile screens: Elegant bottom bilingual live strip below the Quiz card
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

  const translateY = -(activeIdx * ROW_HEIGHT_PX);
  const currentLine = MY_SECRET_LYRICS[activeIdx] ?? MY_SECRET_LYRICS[0];

  const renderDesktopTrack = (side: 'zh' | 'it') => {
    const isChinese = side === 'zh';
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed top-0 bottom-0 z-[5] hidden lg:flex flex-col justify-center ${
          isChinese
            ? 'left-4 xl:left-8 w-[calc((100vw-548px)/2-24px)] xl:w-[calc((100vw-560px)/2-48px)] max-w-[340px]'
            : 'right-4 xl:right-8 w-[calc((100vw-548px)/2-24px)] xl:w-[calc((100vw-560px)/2-48px)] max-w-[340px]'
        }`}
      >
        {/* Subtle top music label */}
        <div
          className={`mb-4 flex items-center gap-1.5 text-[10px] uppercase tracking-[0.26em] text-amber-200/45 ${
            isChinese ? 'justify-start pl-2' : 'justify-end pr-2'
          }`}
          style={{ fontFamily: '"Cinzel", Georgia, serif' }}
        >
          <Music2 size={11} className="text-amber-300/60" />
          <span>{isChinese ? '我的秘密 · 邓紫棋' : 'Il Mio Segreto · IT'}</span>
        </div>

        {/* Masked vertical lyric viewport (Apple Music / Spotify soft fade edges) */}
        <div
          className="relative h-[56vh] min-h-[340px] max-h-[520px] w-full overflow-hidden"
          style={{
            WebkitMaskImage:
              'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.45) 16%, #000 34%, #000 66%, rgba(0,0,0,0.45) 84%, transparent 100%)',
            maskImage:
              'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.45) 16%, #000 34%, #000 66%, rgba(0,0,0,0.45) 84%, transparent 100%)',
          }}
        >
          <div
            className="absolute left-0 right-0"
            style={{
              top: '50%',
              marginTop: `-${ROW_HEIGHT_PX / 2}px`,
              transform: `translate3d(0, ${translateY}px, 0)`,
              transition: 'transform 760ms cubic-bezier(0.22, 1, 0.36, 1)',
              willChange: 'transform',
            }}
          >
            {MY_SECRET_LYRICS.map((line, i) => {
              const dist = Math.abs(i - activeIdx);
              const isActive = dist === 0;
              const isNear = dist === 1;
              const isMid = dist === 2;
              const opacity = isActive ? 1 : isNear ? 0.42 : isMid ? 0.2 : 0.08;
              const scale = isActive ? 1.03 : isNear ? 0.96 : 0.92;

              return (
                <div
                  key={`${side}-${line.timeSec}`}
                  className={`flex items-center px-2 ${
                    isChinese ? 'justify-start text-left' : 'justify-end text-right'
                  }`}
                  style={{
                    height: `${ROW_HEIGHT_PX}px`,
                    opacity,
                    transform: `scale(${scale})`,
                    transformOrigin: isChinese ? 'left center' : 'right center',
                    transition: 'opacity 600ms ease, transform 600ms cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                >
                  <p
                    className={`leading-snug transition-colors duration-500 ${
                      isActive
                        ? isChinese
                          ? 'text-[16px] xl:text-[18px] font-semibold text-amber-50'
                          : 'text-[14px] xl:text-[16px] italic font-semibold text-amber-50'
                        : isChinese
                          ? 'text-[14px] xl:text-[15px] font-normal text-amber-100/80'
                          : 'text-[12.5px] xl:text-[14px] italic font-normal text-amber-100/75'
                    }`}
                    style={{
                      fontFamily: isChinese
                        ? '"Noto Serif SC", "Songti SC", Georgia, serif'
                        : '"Playfair Display", Georgia, serif',
                      textShadow: isActive
                        ? '0 0 22px rgba(251, 191, 36, 0.45)'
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
      {renderDesktopTrack('zh')}
      {renderDesktopTrack('it')}

      {/* Compact Mobile/Tablet Live Bilingual Lyric Strip (sits cleanly at bottom without overlapping card) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-3 left-4 right-4 z-[5] flex lg:hidden flex-col items-center text-center"
      >
        <div
          key={activeIdx}
          className="animate-quiz-option max-w-md rounded-2xl border border-amber-200/15 bg-black/55 px-4 py-2 backdrop-blur-sm"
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
