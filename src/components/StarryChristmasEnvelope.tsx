import React, { useId } from 'react';
import { SecretGiftStyle } from '../config/giftStyles';

interface EnvelopeProps {
  style: SecretGiftStyle;
  isOpened?: boolean;
  isSpecial?: boolean;
  isHovered?: boolean;
  photoUrl?: string;
  slideCount?: number;
  className?: string;
}

/** Shared starry-night + snowy pine forest + golden crescent moon + leaping reindeer artwork */
const StarryNightScene: React.FC<{
  uid: string;
  isSpecial: boolean;
}> = ({ uid, isSpecial }) => (
  <>
    {/* Deep starry midnight sky transitioning into warm Christmas crimson/pine glow */}
    <rect x="0" y="0" width="180" height="226" fill={`url(#sky-${uid})`} />
    <ellipse cx="32" cy="194" rx="88" ry="62" fill={`url(#glowL-${uid})`} />
    <ellipse cx="152" cy="204" rx="82" ry="56" fill={`url(#glowR-${uid})`} />

    {/* Soft moonlit clouds near the winter horizon */}
    <path
      d="M0 176 Q28 158 58 168 Q86 150 118 166 Q148 152 180 164 L180 226 L0 226 Z"
      fill={`url(#cloud-${uid})`}
      opacity="0.45"
    />
    <path
      d="M42 182 Q76 164 114 176 Q144 162 180 172 L180 226 L42 226 Z"
      fill={`url(#cloud-${uid})`}
      opacity="0.32"
    />

    {/* Delicate hanging gold foil filaments on the left margin (like couture foil stationery) */}
    <line x1="16" y1="34" x2="16" y2="170" stroke={`url(#gold-${uid})`} strokeWidth="0.55" opacity="0.52" />
    <line x1="25" y1="54" x2="25" y2="112" stroke={`url(#gold-${uid})`} strokeWidth="0.45" opacity="0.4" />
    <line x1="164" y1="48" x2="164" y2="96" stroke={`url(#gold-${uid})`} strokeWidth="0.45" opacity="0.38" />

    {/* Gold Foil Crescent Moon with warm luminescence */}
    <circle cx="136" cy="98" r="24" fill={`url(#moonHalo-${uid})`} />
    <path
      d="M141.5 85.5 C133 87 127.5 95 129.5 103.5 C131.3 111 138.8 115.5 146.5 113.5 C140.2 117.5 131.5 116 126.5 109.5 C121.5 103 122.5 93.2 129 88 C132.8 85 137.4 84.3 141.5 85.5 Z"
      fill={`url(#goldBright-${uid})`}
      filter={`url(#softGlow-${uid})`}
    />

    {/* Ornate 4-point gold foil stars & fine stardust */}
    {[
      { x: 16, y: 112, s: 5.5 },
      { x: 42, y: 84, s: 4.5 },
      { x: 64, y: 116, s: 3.6 },
      { x: 96, y: 86, s: 4.2 },
      { x: 112, y: 124, s: 3.2 },
      { x: 156, y: 74, s: 3.8 },
      { x: 162, y: 132, s: 3.4 },
      { x: 28, y: 146, s: 3.0 },
    ].map((st, i) => (
      <path
        key={i}
        d={`M${st.x} ${st.y - st.s} L${st.x + st.s * 0.24} ${st.y - st.s * 0.24} L${st.x + st.s} ${st.y} L${st.x + st.s * 0.24} ${st.y + st.s * 0.24} L${st.x} ${st.y + st.s} L${st.x - st.s * 0.24} ${st.y + st.s * 0.24} L${st.x - st.s} ${st.y} L${st.x - st.s * 0.24} ${st.y - st.s * 0.24} Z`}
        fill={`url(#goldBright-${uid})`}
        opacity={i % 2 === 0 ? 0.95 : 0.78}
      />
    ))}

    {/* Fine golden starlight dust */}
    {[
      [34, 72, 1.1], [54, 96, 0.9], [76, 78, 1.2], [86, 108, 0.85], [108, 92, 1.0],
      [122, 74, 0.95], [148, 66, 0.9], [166, 110, 1.15], [46, 128, 1.0], [74, 134, 0.85],
      [104, 144, 0.9], [128, 136, 1.05], [154, 148, 0.95], [22, 86, 0.8], [60, 68, 0.95],
      [142, 124, 0.85], [90, 126, 0.8], [16, 162, 1.2], [116, 108, 0.8], [38, 104, 0.75],
    ].map(([cx, cy, r], i) => (
      <circle key={i} cx={cx} cy={cy} r={r} fill="#FEF3C7" opacity={0.55 + (i % 4) * 0.12} />
    ))}

    {/* Layered Snowy Christmas Pine Trees along left & distant horizon */}
    <g fill="#080c1a">
      {/* Tall foreground left-center spruce */}
      <path d="M52 142 L43 158 L48 158 L38 174 L45 174 L33 194 L42 194 L30 212 L74 212 L62 194 L71 194 L59 174 L66 174 L56 158 L61 158 Z" />
      {/* Left flank spruce */}
      <path d="M22 154 L14 168 L18 168 L10 183 L16 183 L6 200 L38 200 L28 183 L34 183 L26 168 L30 168 Z" />
      {/* Mid-ground spruce */}
      <path d="M84 164 L77 177 L81 177 L73 191 L79 191 L70 206 L98 206 L89 191 L95 191 L87 177 L91 177 Z" />
      {/* Distant tiny pines */}
      <path d="M108 178 L103 188 L106 188 L100 198 L116 198 L110 188 L113 188 Z" opacity="0.82" />
      <path d="M4 170 L-2 184 L2 184 L-4 198 L14 198 L8 184 L12 184 Z" opacity="0.9" />
    </g>
    {/* Subtle frosty starlight snow-dusting on pine branches */}
    <g fill="#CBD5E1" opacity="0.24">
      <path d="M52 142 L45 155 L56 153 Z" />
      <path d="M52 158 L41 172 L55 169 Z" />
      <path d="M22 154 L15 166 L26 164 Z" />
      <path d="M84 164 L78 175 L88 173 Z" />
    </g>

    {/* Warm Wine-Crimson / Pine Christmas Rolling Hills along bottom */}
    <path
      d="M0 198 Q48 182 104 198 Q144 208 180 186 L180 226 L0 226 Z"
      fill={`url(#hillBack-${uid})`}
    />
    <path
      d="M0 212 Q64 190 128 206 Q158 213 180 198 L180 226 L0 226 Z"
      fill={`url(#hillFront-${uid})`}
    />

    {/* Sweeping Metallic Gold-Foil Hillside Arcs */}
    <path
      d="M0 212 Q64 190 128 206 Q158 213 180 198"
      fill="none"
      stroke={`url(#goldBright-${uid})`}
      strokeWidth="1.25"
      opacity="0.9"
    />
    <path
      d="M0 202 Q52 186 112 204 Q152 215 180 188"
      fill="none"
      stroke={`url(#gold-${uid})`}
      strokeWidth="0.7"
      opacity="0.65"
    />

    {/* Iconic Leaping Gold-Foil Christmas Reindeer silhouette bounding over the right hill */}
    <g transform="translate(116, 166) scale(0.84)" fill={`url(#goldBright-${uid})`} opacity="0.95">
      {/* Body & arched leaping posture */}
      <path d="M22 18 C27 14, 34 11, 39 10 C42 9.5, 44 8, 45 6 C46 5.5, 48 6, 48.5 7 C48.8 7.8, 47.2 8.6, 45.8 9.2 C43 10.5, 41 13.5, 38 16 C35 19, 30 21.5, 24 22.5 C19 23.2, 16 24.5, 13.5 27.5 L11.5 26.5 C13.5 23.5, 16.5 20.5, 22 18 Z" />
      {/* Front leaping legs */}
      <path d="M35 16 L43 21 L46 25.5 L44.3 26.2 L41 22 L33.5 17.8 Z" />
      <path d="M32 18.2 L38 24.5 L39.5 28.5 L37.8 29 L36.2 25.2 L30.2 19.5 Z" />
      {/* Hind leaping legs */}
      <path d="M18 22.2 L10 26.5 L6 29.8 L4.8 28.6 L9 24.8 L16.2 21 Z" />
      <path d="M21 22.4 L15 28.2 L12.5 31.5 L11 30.6 L13.8 27 L19.2 21.8 Z" />
      {/* Delicate branching antlers */}
      <path
        d="M44 6.5 L42.5 2 M43.2 4.2 L40.5 3.2 M45 6.2 L46.8 2.2 M46 4.2 L48.5 3.6"
        stroke={`url(#goldBright-${uid})`}
        strokeWidth="1.05"
        strokeLinecap="round"
        fill="none"
      />
    </g>

    {/* Subtle golden stardust sparkles tucked in the bottom crimson hills */}
    <circle cx="152" cy="212" r="0.9" fill="#FEF3C7" opacity="0.7" />
    <circle cx="164" cy="206" r="1.1" fill="#FDE68A" opacity="0.75" />
    <circle cx="142" cy="218" r="0.8" fill="#FEF3C7" opacity="0.6" />
    <circle cx="34" cy="214" r="0.9" fill="#FDE68A" opacity="0.65" />
    {isSpecial && (
      <circle cx="90" cy="216" r="1.3" fill="#FEF08A" opacity="0.85" />
    )}
  </>
);

/** Ornate 8-Point Gold Foil Bethlehem Star Emblem */
const BethlehemStar: React.FC<{
  uid: string;
  cx: number;
  cy: number;
  scale?: number;
  isSpecial?: boolean;
}> = ({ uid, cx, cy, scale = 1, isSpecial = false }) => (
  <g transform={`translate(${cx}, ${cy}) scale(${scale})`}>
    {/* Soft warm golden foil halo */}
    <circle cx="0" cy="0" r={isSpecial ? 18 : 14} fill={`url(#starHalo-${uid})`} />
    {/* Diagonal secondary rays */}
    <path
      d="M0 -9 L2.2 -2.2 L9 0 L2.2 2.2 L0 9 L-2.2 2.2 L-9 0 L-2.2 -2.2 Z"
      transform="rotate(45)"
      fill={`url(#gold-${uid})`}
      opacity="0.88"
    />
    {/* Tall primary 4-point Bethlehem star */}
    <path
      d="M0 -18 L3 -3.2 L16 0 L3 3.2 L0 18 L-3 3.2 L-16 0 L-3 -3.2 Z"
      fill={`url(#goldBright-${uid})`}
    />
    {/* Crisp bright center facet (or delicate warm heart sparkle on Special envelopes!) */}
    <circle cx="0" cy="0" r={isSpecial ? 2.5 : 2} fill="#FFFBEB" />
  </g>
);

/** Reusable <defs> shared by sealed, opened, and 3D unboxing envelopes */
const EnvelopeDefs: React.FC<{ uid: string; style: SecretGiftStyle }> = ({ uid, style }) => (
  <defs>
    <linearGradient id={`sky-${uid}`} x1="0" y1="0" x2="0.18" y2="1">
      <stop offset="0%" stopColor={style.skyTop} />
      <stop offset="52%" stopColor={style.skyMid} />
      <stop offset="100%" stopColor={style.skyBottom} />
    </linearGradient>
    <linearGradient id={`flap-${uid}`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor={style.innerLiningBottom} />
      <stop offset="48%" stopColor={style.skyMid} />
      <stop offset="100%" stopColor={style.innerLiningTop} />
    </linearGradient>
    <linearGradient id={`lining-${uid}`} x1="0" y1="0" x2="0.2" y2="1">
      <stop offset="0%" stopColor={style.innerLiningTop} />
      <stop offset="100%" stopColor={style.innerLiningBottom} />
    </linearGradient>
    <radialGradient id={`glowL-${uid}`} cx="50%" cy="50%" r="50%">
      <stop offset="0%" stopColor={style.hillAccent} stopOpacity="0.62" />
      <stop offset="100%" stopColor={style.hillAccent} stopOpacity="0" />
    </radialGradient>
    <radialGradient id={`glowR-${uid}`} cx="50%" cy="50%" r="50%">
      <stop offset="0%" stopColor={style.hillAccent} stopOpacity="0.52" />
      <stop offset="100%" stopColor={style.hillAccent} stopOpacity="0" />
    </radialGradient>
    <linearGradient id={`cloud-${uid}`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#94a3b8" stopOpacity="0.55" />
      <stop offset="100%" stopColor="#1e293b" stopOpacity="0" />
    </linearGradient>
    <linearGradient id={`hillBack-${uid}`} x1="0" y1="0" x2="1" y2="0.8">
      <stop offset="0%" stopColor={style.hillDeep} />
      <stop offset="55%" stopColor={style.hillAccent} />
      <stop offset="100%" stopColor={style.hillDeep} />
    </linearGradient>
    <linearGradient id={`hillFront-${uid}`} x1="0" y1="0" x2="0.9" y2="1">
      <stop offset="0%" stopColor={style.hillAccent} />
      <stop offset="55%" stopColor={style.hillDeep} />
      <stop offset="100%" stopColor={style.hillAccent} />
    </linearGradient>
    <linearGradient id={`gold-${uid}`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#FEF08A" />
      <stop offset="50%" stopColor="#D49E35" />
      <stop offset="100%" stopColor="#FDE68A" />
    </linearGradient>
    <linearGradient id={`goldBright-${uid}`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#FFFBEB" />
      <stop offset="48%" stopColor="#FDE047" />
      <stop offset="100%" stopColor="#CA8A04" />
    </linearGradient>
    <radialGradient id={`moonHalo-${uid}`} cx="50%" cy="50%" r="50%">
      <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.45" />
      <stop offset="55%" stopColor="#F59E0B" stopOpacity="0.12" />
      <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
    </radialGradient>
    <radialGradient id={`starHalo-${uid}`} cx="50%" cy="50%" r="50%">
      <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.58" />
      <stop offset="55%" stopColor="#F59E0B" stopOpacity="0.16" />
      <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
    </radialGradient>
    <filter id={`softGlow-${uid}`} x="-35%" y="-35%" width="170%" height="170%">
      <feGaussianBlur stdDeviation="1.4" result="blur" />
      <feMerge>
        <feMergeNode in="blur" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
    <filter id={`flapShadow-${uid}`} x="-10%" y="-10%" width="120%" height="145%">
      <feDropShadow dx="0" dy="4" stdDeviation="3.5" floodColor="#000000" floodOpacity="0.65" />
    </filter>
    <clipPath id={`bodyClip-${uid}`}>
      <rect x="0" y="0" width="180" height="226" rx="10" />
    </clipPath>
    <clipPath id={`openPocketClip-${uid}`}>
      <path d="M0 78 C38 96, 62 108, 90 108 C118 108, 142 96, 180 78 L180 264 C180 270, 175 275, 169 275 L11 275 C5 275, 0 270, 0 264 Z" />
    </clipPath>
  </defs>
);

/**
 * Luxury Christmas Starry-Night Foil Envelope (圣诞星空烫金信封)
 * - Sealed mode: Midnight starry envelope with scalloped gold-trimmed flap, 8-point Bethlehem star, crescent moon, pine trees & leaping reindeer.
 * - Opened mode: Crimson-lined open scalloped flap with real Polaroid photo(s) peeking right out of the starry front pocket!
 */
export const StarryChristmasEnvelope: React.FC<EnvelopeProps> = React.memo(
  ({
    style,
    isOpened = false,
    isSpecial = false,
    isHovered = false,
    photoUrl,
    slideCount = 1,
    className = '',
  }) => {
    const rawId = useId();
    const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

    if (!isOpened) {
      return (
        <div className={`relative w-[78px] sm:w-[92px] ${className}`}>
          {/* Soft Christmas Starry Halo behind the envelope */}
          <div
            className="pointer-events-none absolute -inset-3 -z-10 rounded-full blur-xl transition-opacity duration-200"
            style={{
              background: `radial-gradient(circle, ${
                isSpecial ? 'rgba(253, 224, 71, 0.56)' : style.glowRgba
              } 0%, rgba(0, 0, 0, 0) 72%)`,
              opacity: isHovered ? 1 : isSpecial ? 0.85 : 0.62,
            }}
          />

          {/* Subtle fanned edge behind multi-photo envelopes */}
          {slideCount > 1 && (
            <div
              className="pointer-events-none absolute inset-0 rounded-[10px] border border-amber-200/40 bg-[#0b1224]/90 shadow-md"
              style={{ transform: 'rotate(4.5deg) translate(3px, 2px)' }}
            />
          )}

          {/* Jewel multi-photo count badge */}
          {slideCount > 1 && (
            <div className="pointer-events-none absolute -right-1.5 -top-1.5 z-30 rounded-full border border-amber-100/85 bg-gradient-to-br from-amber-200 via-amber-400 to-amber-600 px-1.5 py-0.5 text-[8px] font-bold leading-none text-amber-950 shadow-[0_2px_10px_rgba(251,191,36,0.72)]">
              ×{slideCount}
            </div>
          )}

          {/* Special envelope tiny golden heart seal badge */}
          {isSpecial && (
            <div className="pointer-events-none absolute -left-1.5 -top-1.5 z-30 flex h-4 w-4 items-center justify-center rounded-full border border-amber-100/90 bg-gradient-to-br from-rose-500 via-rose-600 to-amber-500 text-[8px] leading-none text-amber-50 shadow-[0_2px_10px_rgba(251,191,36,0.75)]">
              ♥
            </div>
          )}

          <div
            className={`relative overflow-hidden rounded-[10px] transition-shadow duration-200 ${
              isHovered
                ? 'shadow-[0_14px_34px_rgba(0,0,0,0.85),0_0_28px_rgba(253,224,71,0.82)]'
                : isSpecial
                  ? 'shadow-[0_12px_30px_rgba(0,0,0,0.78),0_0_22px_rgba(251,191,36,0.52)] group-hover:shadow-[0_16px_36px_rgba(0,0,0,0.85),0_0_30px_rgba(251,191,36,0.78)]'
                  : 'shadow-[0_12px_28px_rgba(0,0,0,0.78),0_0_16px_rgba(251,191,36,0.22)] group-hover:shadow-[0_16px_34px_rgba(0,0,0,0.84),0_0_24px_rgba(251,191,36,0.62)]'
            }`}
          >
            <svg
              viewBox="0 0 180 226"
              className="block h-auto w-full"
              xmlns="http://www.w3.org/2000/svg"
            >
              <EnvelopeDefs uid={uid} style={style} />

              <g clipPath={`url(#bodyClip-${uid})`}>
                <StarryNightScene uid={uid} isSpecial={isSpecial} />

                {/* Scalloped Pointed Top Envelope Flap */}
                <g filter={`url(#flapShadow-${uid})`}>
                  <path
                    d="M0 0 H180 V14 C173 36, 134 49, 90 65 C46 49, 7 36, 0 14 Z"
                    fill={`url(#flap-${uid})`}
                  />
                  {/* Subtle stars dusted on the flap */}
                  <circle cx="34" cy="24" r="1.1" fill="#FEF3C7" opacity="0.8" />
                  <circle cx="54" cy="36" r="0.9" fill="#FDE68A" opacity="0.7" />
                  <circle cx="136" cy="26" r="1.15" fill="#FEF3C7" opacity="0.85" />
                  <circle cx="152" cy="18" r="0.85" fill="#FDE68A" opacity="0.65" />
                  {/* Vertical golden thread anchoring the Bethlehem star */}
                  <line
                    x1="90"
                    y1="0"
                    x2="90"
                    y2="34"
                    stroke={`url(#goldBright-${uid})`}
                    strokeWidth="1.05"
                    opacity="0.9"
                  />
                  {/* Metallic gold foil edge along the scalloped flap */}
                  <path
                    d="M0 14 C7 36, 46 49, 90 65 C134 49, 173 36, 180 14"
                    fill="none"
                    stroke={`url(#goldBright-${uid})`}
                    strokeWidth="1.45"
                  />
                </g>

                {/* Ornate 8-Point Gold Foil Bethlehem Star on flap tip */}
                <BethlehemStar uid={uid} cx={90} cy={43} scale={isSpecial ? 1.06 : 0.96} isSpecial={isSpecial} />
              </g>

              {/* Outer crisp gold-foil border hairline */}
              <rect
                x="0.75"
                y="0.75"
                width="178.5"
                height="224.5"
                rx="9.5"
                fill="none"
                stroke={isHovered || isSpecial ? '#FEF08A' : `url(#gold-${uid})`}
                strokeWidth={isHovered ? '2' : isSpecial ? '1.6' : '1.15'}
                opacity={isHovered || isSpecial ? 0.95 : 0.72}
              />
            </svg>
          </div>
        </div>
      );
    }

    // OPENED ENVELOPE: Crimson-lined open scalloped flap + real Polaroid photo(s) peeking out of the starry pocket!
    return (
      <div className={`relative w-[78px] sm:w-[92px] ${className}`}>
        {/* Warm golden ambient starlight glow */}
        <div
          className="pointer-events-none absolute -inset-2.5 -z-10 rounded-full blur-xl transition-opacity duration-200"
          style={{
            background: `radial-gradient(circle, rgba(253, 224, 71, 0.42) 0%, rgba(0, 0, 0, 0) 72%)`,
            opacity: isHovered ? 1 : 0.52,
          }}
        />

        {/* Multi-photo jewel count badge */}
        {slideCount > 1 && (
          <div className="pointer-events-none absolute -right-1.5 top-3 z-30 rounded-full border border-amber-100/85 bg-gradient-to-br from-amber-200 via-amber-400 to-amber-600 px-1.5 py-0.5 text-[8px] font-bold leading-none text-amber-950 shadow-[0_2px_8px_rgba(251,191,36,0.68)]">
            ×{slideCount}
          </div>
        )}

        <div
          className={`relative transition-shadow duration-200 rounded-[10px] ${
            isHovered
              ? 'drop-shadow-[0_0_16px_rgba(253,224,71,0.78)]'
              : 'drop-shadow-[0_12px_22px_rgba(0,0,0,0.78)] group-hover:drop-shadow-[0_0_14px_rgba(253,224,71,0.58)]'
          }`}
        >
          {/* Layer 1 (Back): Open Deep-Crimson Scalloped Top Flap with Gold Bethlehem Star */}
          <svg
            viewBox="0 0 180 275"
            className="block h-auto w-full"
            xmlns="http://www.w3.org/2000/svg"
          >
            <EnvelopeDefs uid={uid} style={style} />

            {/* Open crimson-lined envelope back & scalloped crown */}
            <path
              d="M0 78 L0 44 C10 38, 28 36, 44 20 C60 4, 74 2, 90 2 C106 2, 120 4, 136 20 C152 36, 170 38, 180 44 L180 264 C180 270, 175 275, 169 275 L11 275 C5 275, 0 270, 0 264 Z"
              fill={`url(#lining-${uid})`}
              stroke={`url(#gold-${uid})`}
              strokeWidth="1.2"
            />
            {/* Gold foil Bethlehem star embossed inside the crimson inner flap */}
            <BethlehemStar uid={uid} cx={90} cy={26} scale={0.62} isSpecial={isSpecial} />
          </svg>

          {/* Layer 2 (Middle): Real Polaroid Photo(s) nestled snugly inside the open envelope pocket! */}
          <div className="pointer-events-none absolute inset-x-[9%] top-[16%] bottom-[30%] z-10 overflow-hidden">
            {/* Peeking second Polaroid corner for multi-photo envelopes */}
            {slideCount > 1 && (
              <div
                className="absolute inset-x-1 top-1 bottom-2 rounded-[3px] border border-amber-100/75 bg-[#f7f4ec] shadow-md"
                style={{ transform: 'rotate(6deg) translate(4px, 2px)' }}
              />
            )}
            <div
              className="relative h-full w-full rounded-[3px] border border-amber-100/90 bg-[#fcfaf5] p-[3.5px] pb-[10px] shadow-[0_6px_14px_rgba(0,0,0,0.62)]"
              style={{ transform: 'rotate(-2.2deg)' }}
            >
              {photoUrl && (
                <img
                  src={photoUrl}
                  alt=""
                  className="h-full w-full rounded-[1.5px] object-cover object-top"
                  draggable={false}
                />
              )}
            </div>
          </div>

          {/* Layer 3 (Front): Scalloped Starry-Night Christmas Envelope Front Pocket */}
          <svg
            viewBox="0 0 180 275"
            className="pointer-events-none absolute inset-0 z-20 block h-full w-full"
            xmlns="http://www.w3.org/2000/svg"
          >
            <EnvelopeDefs uid={`${uid}-f`} style={style} />
            <g clipPath={`url(#openPocketClip-${uid}-f)`}>
              <g transform="translate(0, 49)">
                <StarryNightScene uid={`${uid}-f`} isSpecial={isSpecial} />
              </g>
            </g>
            {/* Shimmering metallic gold-foil rim along the curved open pocket & outer edges */}
            <path
              d="M0.8 78 C38 96, 62 108, 90 108 C118 108, 142 96, 179.2 78"
              fill="none"
              stroke={`url(#goldBright-${uid}-f)`}
              strokeWidth="1.65"
            />
            <path
              d="M0.8 78 L0.8 264 C0.8 270, 5.5 274.2, 11 274.2 L169 274.2 C174.5 274.2, 179.2 270, 179.2 264 L179.2 78"
              fill="none"
              stroke={isHovered ? '#FEF08A' : `url(#gold-${uid}-f)`}
              strokeWidth={isHovered ? '2' : '1.25'}
              opacity={isHovered ? 0.96 : 0.78}
            />
          </svg>
        </div>
      </div>
    );
  }
);

/**
 * High-resolution 3D Unboxing Envelope Front Pocket & Hinged Scalloped Flap for PhotoLightbox.tsx
 * Lets the crimson-lined scalloped Bethlehem-star flap physically flip open upward in 3D as the Polaroid rises out!
 */
export const UnboxingEnvelopePocketSvg: React.FC<{ style: SecretGiftStyle; isSpecial?: boolean }> = ({
  style,
  isSpecial = false,
}) => {
  const rawId = useId();
  const uid = `ubp-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <svg viewBox="0 0 180 226" className="block h-full w-full" xmlns="http://www.w3.org/2000/svg">
      <EnvelopeDefs uid={uid} style={style} />
      <g clipPath={`url(#bodyClip-${uid})`}>
        <StarryNightScene uid={uid} isSpecial={isSpecial} />
        {/* Curved gold-foil scalloped pocket opening line near top */}
        <path
          d="M0 14 C36 32, 62 42, 90 42 C118 42, 144 32, 180 14"
          fill="none"
          stroke={`url(#goldBright-${uid})`}
          strokeWidth="1.5"
          opacity="0.9"
        />
      </g>
      <rect
        x="0.8"
        y="0.8"
        width="178.4"
        height="224.4"
        rx="9.5"
        fill="none"
        stroke={`url(#gold-${uid})`}
        strokeWidth="1.5"
      />
    </svg>
  );
};

export const UnboxingEnvelopeFlapSvg: React.FC<{ style: SecretGiftStyle; isSpecial?: boolean }> = ({
  style,
  isSpecial = false,
}) => {
  const rawId = useId();
  const uid = `ubf-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <svg viewBox="0 0 180 74" className="block h-full w-full overflow-visible" xmlns="http://www.w3.org/2000/svg">
      <EnvelopeDefs uid={uid} style={style} />
      <g filter={`url(#flapShadow-${uid})`}>
        <path
          d="M0 0 H180 V14 C173 36, 134 49, 90 65 C46 49, 7 36, 0 14 Z"
          fill={`url(#flap-${uid})`}
        />
        <circle cx="34" cy="24" r="1.1" fill="#FEF3C7" opacity="0.82" />
        <circle cx="54" cy="36" r="0.9" fill="#FDE68A" opacity="0.72" />
        <circle cx="136" cy="26" r="1.2" fill="#FEF3C7" opacity="0.86" />
        <circle cx="152" cy="18" r="0.9" fill="#FDE68A" opacity="0.7" />
        <line
          x1="90"
          y1="0"
          x2="90"
          y2="34"
          stroke={`url(#goldBright-${uid})`}
          strokeWidth="1.15"
          opacity="0.92"
        />
        <path
          d="M0 14 C7 36, 46 49, 90 65 C134 49, 173 36, 180 14"
          fill="none"
          stroke={`url(#goldBright-${uid})`}
          strokeWidth="1.6"
        />
      </g>
      <BethlehemStar uid={uid} cx={90} cy={43} scale={isSpecial ? 1.12 : 1.0} isSpecial={isSpecial} />
    </svg>
  );
};

/**
 * Opened Starry-Night Foil Envelope Back Flap + Front Pocket exports for PhotoLightbox's seamless close tuck-in!
 * Identical viewBox (180x275) & artwork to the orbiting opened envelope so docking has ZERO visual snap!
 */
export const OpenedEnvelopeBackSvg: React.FC<{ style: SecretGiftStyle; isSpecial?: boolean }> = ({
  style,
  isSpecial = false,
}) => {
  const rawId = useId();
  const uid = `oeb-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <svg viewBox="0 0 180 275" className="block h-full w-full" xmlns="http://www.w3.org/2000/svg">
      <EnvelopeDefs uid={uid} style={style} />
      <path
        d="M0 78 L0 44 C10 38, 28 36, 44 20 C60 4, 74 2, 90 2 C106 2, 120 4, 136 20 C152 36, 170 38, 180 44 L180 264 C180 270, 175 275, 169 275 L11 275 C5 275, 0 270, 0 264 Z"
        fill={`url(#lining-${uid})`}
        stroke={`url(#gold-${uid})`}
        strokeWidth="1.25"
      />
      <BethlehemStar uid={uid} cx={90} cy={26} scale={0.62} isSpecial={isSpecial} />
    </svg>
  );
};

export const OpenedEnvelopeFrontPocketSvg: React.FC<{ style: SecretGiftStyle; isSpecial?: boolean }> = ({
  style,
  isSpecial = false,
}) => {
  const rawId = useId();
  const uid = `oef-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <svg viewBox="0 0 180 275" className="block h-full w-full" xmlns="http://www.w3.org/2000/svg">
      <EnvelopeDefs uid={uid} style={style} />
      <g clipPath={`url(#openPocketClip-${uid})`}>
        <g transform="translate(0, 49)">
          <StarryNightScene uid={uid} isSpecial={isSpecial} />
        </g>
      </g>
      <path
        d="M0.8 78 C38 96, 62 108, 90 108 C118 108, 142 96, 179.2 78"
        fill="none"
        stroke={`url(#goldBright-${uid})`}
        strokeWidth="1.65"
      />
      <path
        d="M0.8 78 L0.8 264 C0.8 270, 5.5 274.2, 11 274.2 L169 274.2 C174.5 274.2, 179.2 270, 179.2 264 L179.2 78"
        fill="none"
        stroke={`url(#gold-${uid})`}
        strokeWidth="1.25"
        opacity="0.82"
      />
    </svg>
  );
};
