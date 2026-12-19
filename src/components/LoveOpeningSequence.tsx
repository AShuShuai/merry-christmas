import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { Heart } from 'lucide-react';
import { chimeAudio } from '../utils/audio';

interface Props {
  onComplete: () => void;
}

interface LovePhraseSource {
  id: string;
  text: string;
  isChinese?: boolean;
  /** Relative typographic prominence (0.75 = delicate whisper, 1.35 = warm highlight) */
  weight: number;
}

interface PlacedLoveWord {
  id: string;
  text: string;
  isChinese?: boolean;
  xPct: number;
  yPct: number;
  fontSizePx: number;
  opacity: number;
  tiltDeg: number;
  delayMs: number;
  driftDurationSec: number;
}

const CHIARA_TITLE = 'Chiara Stabile';

const MULTILINGUAL_POOL: LovePhraseSource[] = [
  { id: 'zh', text: '我爱你', isChinese: true, weight: 1.32 },
  { id: 'is', text: 'Ég elska þig', weight: 1.0 },
  { id: 'uk', text: 'Я тебе кохаю', weight: 0.98 },
  { id: 'en', text: 'I love you', weight: 1.14 },
  { id: 'fr', text: "Je t'aime", weight: 1.2 },
  { id: 'es', text: 'Te amo', weight: 1.16 },
  { id: 'jp', text: '愛してる', weight: 1.15 },
  { id: 'ko', text: '사랑해', weight: 1.15 },
  { id: 'de', text: 'Ich liebe dich', weight: 0.96 },
  { id: 'pt', text: 'Eu te amo', weight: 1.04 },
  { id: 'el', text: "Σ' αγαπώ", weight: 1.02 },
  { id: 'ru', text: 'Я тебя люблю', weight: 0.96 },
  { id: 'ar', text: 'أحبك', weight: 1.22 },
  { id: 'tr', text: 'Seni seviyorum', weight: 0.92 },
  { id: 'sv', text: 'Jag älskar dig', weight: 0.94 },
  { id: 'nl', text: 'Ik hou van jou', weight: 0.94 },
  { id: 'pl', text: 'Kocham cię', weight: 1.04 },
  { id: 'ro', text: 'Te iubesc', weight: 1.08 },
  { id: 'cs', text: 'Miluji tě', weight: 1.02 },
  { id: 'vi', text: 'Anh yêu em', weight: 1.02 },
  { id: 'no', text: 'Jeg elsker deg', weight: 0.92 },
  { id: 'th', text: 'ฉันรักคุณ', weight: 1.06 },
  { id: 'hu', text: 'Szeretlek', weight: 1.08 },
  { id: 'tl', text: 'Mahal kita', weight: 1.0 },
  { id: 'ca', text: "T'estimo", weight: 1.12 },
  { id: 'fi', text: 'Rakastan sinua', weight: 0.9 },
  { id: 'hr', text: 'Volim te', weight: 1.06 },
  { id: 'sq', text: 'Të dua', weight: 1.1 },
  { id: 'eu', text: 'Maite zaitut', weight: 0.96 },
  { id: 'sl', text: 'Ljubim te', weight: 1.0 },
  { id: 'da', text: 'Jeg elsker dig', weight: 0.92 },
  { id: 'id', text: 'Aku cinta kamu', weight: 0.9 },
];

interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
  cx: number;
  cy: number;
}

function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

/**
 * Places multilingual "Ti amo" phrases organically & randomly across the entire viewport
 * using Mitchell's Best-Candidate algorithm + exact canvas text measurement and rotated
 * bounding-box collision rejection. Guarantees zero overlap with each other AND with the
 * central "Ti amo" hero area, with no rigid grid uniformity.
 */
function buildOrganicScatteredLayout(vw: number, vh: number): PlacedLoveWord[] {
  const isCompact = vw < 640;
  const baseFontPx = isCompact ? 13 : Math.min(24, Math.max(17, vw * 0.0155));

  // Measure actual rendered text width via offscreen canvas for pixel-accurate bounding boxes
  let measureCtx: CanvasRenderingContext2D | null = null;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    measureCtx = c.getContext('2d');
  }

  // Strictly reserved center box for the radiant "Ti amo" hero title
  const centerHalfW = Math.min(vw * 0.25, isCompact ? 135 : 225);
  const centerHalfH = Math.min(vh * 0.19, isCompact ? 86 : 122);
  const centerExclusion: Rect = {
    left: vw * 0.5 - centerHalfW,
    right: vw * 0.5 + centerHalfW,
    top: vh * 0.5 - centerHalfH,
    bottom: vh * 0.5 + centerHalfH,
    cx: vw * 0.5,
    cy: vh * 0.5,
  };

  // Shuffle phrases for a genuinely organic, non-uniform composition each run
  const shuffled = [...MULTILINGUAL_POOL];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  // Place slightly larger/prominent phrases first so they claim roomy spots naturally
  shuffled.sort((a, b) => b.weight - a.weight + (Math.random() - 0.5) * 0.25);

  const edgePadX = isCompact ? 12 : 28;
  const edgePadY = isCompact ? 16 : 26;
  const gapX = isCompact ? 10 : 18;
  const gapY = isCompact ? 8 : 14;

  const placedRects: Rect[] = [centerExclusion];
  const placedWords: PlacedLoveWord[] = [];

  for (const phrase of shuffled) {
    const randomScale = 0.88 + Math.random() * 0.26;
    const fontSizePx = Math.round(
      Math.max(11, Math.min(isCompact ? 19 : 31, baseFontPx * phrase.weight * randomScale)),
    );
    const tiltDeg = Number(((Math.random() * 2 - 1) * 7.5).toFixed(1));
    const tiltRad = (Math.abs(tiltDeg) * Math.PI) / 180;

    let textW = phrase.text.length * fontSizePx * (phrase.isChinese ? 1.05 : 0.62);
    if (measureCtx) {
      const fontFamily = phrase.isChinese
        ? '"Noto Serif SC", "Songti SC", Georgia, serif'
        : 'italic "Playfair Display", Georgia, serif';
      measureCtx.font = `500 ${fontSizePx}px ${fontFamily}`;
      textW = Math.max(measureCtx.measureText(phrase.text).width * 1.08, fontSizePx * 1.4);
    }
    const textH = fontSizePx * 1.34;

    // Conservative rotated bounding box + clearance padding
    const rotW = textW * Math.cos(tiltRad) + textH * Math.sin(tiltRad);
    const rotH = textW * Math.sin(tiltRad) + textH * Math.cos(tiltRad);
    const halfW = rotW * 0.5 + gapX;
    const halfH = rotH * 0.5 + gapY;

    const minX = edgePadX + halfW;
    const maxX = vw - edgePadX - halfW;
    const minY = edgePadY + halfH;
    const maxY = vh - edgePadY - halfH;
    if (minX >= maxX || minY >= maxY) continue;

    // Mitchell's Best-Candidate: sample up to 48 random spots, keep valid non-overlapping ones,
    // and pick the candidate with the most natural breathing room from existing words.
    let bestRect: Rect | null = null;
    let bestMinDistSq = -1;

    const attempts = 56;
    for (let attempt = 0; attempt < attempts; attempt++) {
      const cx = minX + Math.random() * (maxX - minX);
      const cy = minY + Math.random() * (maxY - minY);
      const candidate: Rect = {
        left: cx - halfW,
        right: cx + halfW,
        top: cy - halfH,
        bottom: cy + halfH,
        cx,
        cy,
      };

      let collides = false;
      let nearestDistSq = Infinity;
      for (let k = 0; k < placedRects.length; k++) {
        const other = placedRects[k];
        if (rectsOverlap(candidate, other)) {
          collides = true;
          break;
        }
        // Only compare center-to-center distance against other words (k > 0) for even organic spread
        if (k > 0) {
          const dx = cx - other.cx;
          const dy = cy - other.cy;
          const dSq = dx * dx + dy * dy;
          if (dSq < nearestDistSq) nearestDistSq = dSq;
        }
      }

      if (!collides) {
        // Add tiny jitter to score so it feels spontaneous rather than hexagonal
        const score = (nearestDistSq === Infinity ? vw * vw : nearestDistSq) * (0.78 + Math.random() * 0.44);
        if (score > bestMinDistSq) {
          bestMinDistSq = score;
          bestRect = candidate;
        }
      }
    }

    if (bestRect) {
      placedRects.push(bestRect);
      const baseOpacity = phrase.isChinese
        ? 0.5 + Math.random() * 0.22
        : 0.3 + Math.random() * 0.32;
      placedWords.push({
        id: phrase.id,
        text: phrase.text,
        isChinese: phrase.isChinese,
        xPct: (bestRect.cx / vw) * 100,
        yPct: (bestRect.cy / vh) * 100,
        fontSizePx,
        opacity: Number(baseOpacity.toFixed(2)),
        tiltDeg,
        delayMs: 0,
        driftDurationSec: Number((4.8 + Math.random() * 2.8).toFixed(2)),
      });
    }
  }

  // Assign smooth staggered organic appearance delays in random order (220ms -> 2950ms)
  const delayOrder = placedWords.map((_, i) => i);
  for (let i = delayOrder.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [delayOrder[i], delayOrder[j]] = [delayOrder[j], delayOrder[i]];
  }
  const count = Math.max(1, placedWords.length - 1);
  delayOrder.forEach((wordIdx, step) => {
    const normalized = step / count;
    // Slight ease-out curve so the first wave blooms quickly and the rest fill in gently
    const delay = 220 + Math.pow(normalized, 0.92) * 2650 + Math.random() * 140;
    placedWords[wordIdx].delayMs = Math.round(delay);
  });

  return placedWords;
}

type TitlePhase = 'ready' | 'chiara-in' | 'chiara-out' | 'tiamo' | 'exit';

/**
 * Pure-black cinema opening title sequence played right before the Quiz:
 * 0. Minimalist pure-black "Apri" tap veil so browsers unlock "My Secret" (《我的秘密》) immediately.
 * 1. "Chiara Stabile" reveals cinematically letter-by-letter from left to right with a golden light sweep.
 * 2. Smoothly dissolves into a radiant central "Ti amo".
 * 3. Multilingual "Ti amo" phrases bloom gradually in an organic, casually scattered non-overlapping
 *    constellation covering every area of the dark background.
 * 4. Smoothly fades straight into the romantic Christmas Quiz right as the first verse begins (~10s).
 */
export const LoveOpeningSequence = React.memo<Props>(({ onComplete }) => {
  const [phase, setPhase] = useState<TitlePhase>('ready');
  const [viewport, setViewport] = useState(() => ({
    vw: typeof window !== 'undefined' ? window.innerWidth : 1280,
    vh: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));

  useEffect(() => {
    chimeAudio.preloadIntroBgm();
  }, []);

  useEffect(() => {
    const handleResize = () => {
      setViewport({ vw: window.innerWidth, vh: window.innerHeight });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const scatteredWords = useMemo(
    () => buildOrganicScatteredLayout(viewport.vw, viewport.vh),
    [viewport.vw, viewport.vh],
  );

  const handleBeginExperience = useCallback(() => {
    if (phase !== 'ready') return;
    chimeAudio.unlock();
    chimeAudio.startIntroBgm(1200);
    setPhase('chiara-in');
  }, [phase]);

  const hasStarted = phase !== 'ready';

  useEffect(() => {
    if (!hasStarted) return;

    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      const quickTimer = window.setTimeout(onComplete, 900);
      return () => window.clearTimeout(quickTimer);
    }

    // Calibrated so the Quiz opens right at ~9.8s as G.E.M. begins singing the first verse of 《我的秘密》!
    const t1 = window.setTimeout(() => setPhase('chiara-out'), 2850);
    const t2 = window.setTimeout(() => setPhase('tiamo'), 3700);
    const t3 = window.setTimeout(() => setPhase('exit'), 9000);
    const t4 = window.setTimeout(() => onComplete(), 9900);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [hasStarted, onComplete]);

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
            'radial-gradient(circle at 50% 50%, rgba(251, 191, 36, 0.13) 0%, rgba(251, 191, 36, 0.03) 34%, rgba(0, 0, 0, 0) 68%)',
        }}
      />

      {/* PHASE 0: Minimalist Pure-Black Entry Button to unlock "My Secret" soundtrack + cinema reveal */}
      {phase === 'ready' && (
        <div
          onClick={handleBeginExperience}
          className="fixed inset-0 z-30 flex cursor-pointer flex-col items-center justify-center px-6 text-center animate-fade-in"
        >
          <p
            className="mb-5 text-[11px] sm:text-xs uppercase tracking-[0.38em] text-amber-200/65"
            style={{ fontFamily: '"Cinzel", Georgia, serif' }}
          >
            Un Pensiero Per Te
          </p>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleBeginExperience();
            }}
            style={{ fontFamily: '"Cinzel", Georgia, serif' }}
            className="group relative inline-flex items-center gap-3 overflow-hidden rounded-full border border-amber-200/55 bg-gradient-to-r from-amber-400/15 via-amber-300/25 to-amber-400/15 px-10 py-4 text-sm font-semibold uppercase tracking-[0.3em] text-amber-50 shadow-[0_0_40px_rgba(251,191,36,0.22)] transition-all duration-300 hover:scale-105 hover:border-amber-200/90 hover:shadow-[0_0_56px_rgba(251,191,36,0.45)] active:scale-95"
          >
            <span
              aria-hidden="true"
              className="animate-quiz-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-amber-100/35 to-transparent"
            />
            <Heart size={15} className="relative z-10 fill-amber-200/80 text-amber-200 transition-transform duration-300 group-hover:scale-110" />
            <span className="relative z-10">Apri</span>
          </button>

          <p className="mt-5 text-[11px] tracking-[0.2em] text-white/35">
            Attiva l&apos;audio per l&apos;esperienza completa
          </p>
        </div>
      )}

      {/* PHASE 1: "Chiara Stabile" Cinema Title — Left-to-Right Letter-by-Letter Reveal */}
      {showChiara && (
        <div className="fixed inset-0 z-20 flex flex-col items-center justify-center px-6 text-center">
          <div className={`relative ${phase === 'chiara-out' ? 'animate-love-title-out' : ''}`}>
            <div className="relative inline-block py-2 px-2">
              <h1
                aria-label={CHIARA_TITLE}
                className="text-4xl sm:text-6xl md:text-7xl italic font-semibold tracking-[0.06em]"
                style={{
                  fontFamily: '"Playfair Display", Georgia, serif',
                  filter: 'drop-shadow(0 0 24px rgba(251, 191, 36, 0.34))',
                }}
              >
                {Array.from(CHIARA_TITLE).map((char, idx) => (
                  <span
                    key={idx}
                    className="animate-love-char-in inline-block"
                    style={{
                      animationDelay: `${160 + idx * 88}ms`,
                      backgroundImage:
                        'linear-gradient(110deg, #fde68a 0%, #f59e0b 28%, #ffffff 50%, #fef08a 68%, #f59e0b 100%)',
                      backgroundSize: '260% 100%',
                      WebkitBackgroundClip: 'text',
                      backgroundClip: 'text',
                      WebkitTextFillColor: 'transparent',
                      minWidth: char === ' ' ? '0.32em' : undefined,
                    }}
                  >
                    {char === ' ' ? '\u00A0' : char}
                  </span>
                ))}
              </h1>
            </div>

            {/* Golden underline drawing smoothly from left to right */}
            <div
              className="animate-love-line-draw mx-auto mt-3 h-[1px] w-44 sm:w-64"
              style={{
                background: 'linear-gradient(90deg, rgba(253, 224, 138, 0.12), rgba(253, 224, 138, 0.9), rgba(253, 224, 138, 0.12))',
              }}
            />
          </div>
        </div>
      )}

      {/* PHASE 2 & 3: Central "Ti amo" + Organic Casually Scattered Non-Overlapping Background */}
      {showTiAmo && (
        <>
          <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
            {scatteredWords.map((word) => (
              <span
                key={word.id}
                className="animate-love-word absolute whitespace-nowrap font-medium tracking-wide text-amber-100"
                style={
                  {
                    left: `${word.xPct}%`,
                    top: `${word.yPct}%`,
                    fontSize: `${word.fontSizePx}px`,
                    fontFamily: word.isChinese
                      ? '"Noto Serif SC", "Songti SC", Georgia, serif'
                      : '"Playfair Display", Georgia, serif',
                    fontStyle: word.isChinese ? 'normal' : 'italic',
                    animationDelay: `${word.delayMs}ms, ${word.delayMs + 950}ms`,
                    animationDuration: `0.95s, ${word.driftDurationSec}s`,
                    textShadow: '0 0 18px rgba(251, 191, 36, 0.3)',
                    '--lo': String(word.opacity),
                    '--ltilt': `${word.tiltDeg}deg`,
                  } as React.CSSProperties
                }
              >
                {word.text}
              </span>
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
