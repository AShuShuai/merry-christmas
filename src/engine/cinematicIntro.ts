import { CAM_D, CAM_Y } from './projection';

export type SubtitleAnimationStyle = 'mist-focus' | 'gold-sweep' | 'poetic-rise';
export type SubtitlePosition = 'center' | 'lower' | 'top';

export interface CinematicSubtitleState {
  id: number;
  zh: string;
  it: string;
  style: SubtitleAnimationStyle;
  position: SubtitlePosition;
  /** Overall opacity envelope (0..1) */
  opacity: number;
  /** Local progress inside the subtitle's visible window (0..1) for sweep/rise cues */
  progress: number;
}

export interface CinematicIntroFrame {
  /** Camera world offset X (0 at rest) */
  camX: number;
  /** Camera world offset Y (CAM_Y = -1 at rest) */
  camY: number;
  /** Camera distance from origin (CAM_D = 34 at rest) */
  camD: number;
  /** Smooth angular offset added onto liveYaw(t); C1-continuous -> 0 at end */
  yawOffset: number;
  /** Camera tilt angle in radians (0 at rest) */
  pitch: number;
  /** Cinema gimbal / Dutch-angle roll in radians (0 at rest) */
  roll: number;
  /** Focal zoom multiplier (1 at rest; inverse-coupled with camD during Dolly-Zoom) */
  zoom: number;

  /** Background blackout intensity: 1.0 = total pitch-black void (#000), 0.0 = full night sky */
  voidBlackout: number;
  /** Act I central primordial spark opacity (continuous from opening veil into t = 0!) */
  sparkAlpha: number;
  /** Optical rack-focus on the primordial spark: 0 = wide bokeh disc, 1 = razor-sharp diamond star */
  sparkFocus: number;
  /** Expanding golden stardust shockwave triggered at t = 1.9s (0..1) */
  shockwaveProgress: number;

  /** Act II 3D Particle Entities visibility & motion progress */
  reindeerAlpha: number;
  reindeerReveal: number;
  reindeerLeap: number;
  snowflakeAlpha: number;
  snowflakeReveal: number;
  bellsAlpha: number;
  bellsReveal: number;
  ornamentsAlpha: number;
  ornamentsReveal: number;
  /** Act III metamorphosis (万象归树): 0 = in sculpture space, 1 = landed on real Christmas tree cone */
  entityMorphProgress: number;

  /** Progressive bottom-to-top real tree particle reveal (0..1) */
  treeReveal: number;
  /** Progressive golden spiral garland drawing (0..1) */
  garlandProgress: number;
  /** 3D gifts & ground glow opacity (0..1) */
  giftsAlpha: number;
  /** 22 rising light motes converging to the treetop (0..1) */
  starGatherProgress: number;
  /** 3D volumetric Bethlehem star ignition (0..1) */
  starReveal: number;
  /** "Merry Christmas" calligraphy reveal progress (0..1) */
  greetingAlpha: number;
  /** Top controls & webcam fade-in opacity (0..1) */
  uiAlpha: number;
  /** Snowfall intensity multiplier */
  snowIntensity: number;
  /** Foreground pre-rendered snow bokeh intensity (0..1) */
  bokehIntensity: number;
  /** Cinematic dark perimeter vignette (0..1) */
  vignetteStrength: number;
  /** 2.39:1 black cinema letterbox bar ratio (0..1) */
  letterboxRatio: number;

  /** Current Act number (1..4, or 0 when waiting/resting) */
  actIndex: number;
  /** Soft golden optical bloom accent at Act transitions (0..1) */
  transitionGlow: number;
  /** Active bilingual animated subtitle block (or null) */
  subtitle: CinematicSubtitleState | null;
  /** True once elapsedSec >= CINEMATIC_INTRO_DURATION */
  isComplete: boolean;
}

export const CINEMATIC_INTRO_DURATION = 16.5;
export const SKIP_BLEND_DURATION = 0.65;

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutQuart(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 4);
}

/** Smooth C1/C2-flat-landing curve whose derivative at t = 1 is strictly 0 */
export function easeInOutQuart(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;
}

/**
 * Cinema speed-ramp curve: fast entry -> slow-motion apex at p = 0.5 -> fast graceful exit.
 * Monotonically increasing with f(0) = 0 and f(1) = 1.
 */
function speedRamp(t: number): number {
  const x = clamp01(t);
  return x + 0.135 * Math.sin(x * Math.PI * 2);
}

function evalSubtitleWindow(
  t: number,
  start: number,
  end: number,
  fadeIn: number,
  fadeOut: number,
  id: number,
  zh: string,
  it: string,
  style: SubtitleAnimationStyle,
  position: SubtitlePosition
): CinematicSubtitleState | null {
  if (t < start || t > end) return null;
  const dur = Math.max(0.01, end - start);
  const local = t - start;
  const inA = easeOutQuart(clamp01(local / Math.max(0.05, fadeIn)));
  const outA = 1 - easeInOutCubic(clamp01((local - (dur - fadeOut)) / Math.max(0.05, fadeOut)));
  const opacity = clamp01(inA * outA);
  if (opacity <= 0.004) return null;
  return {
    id,
    zh,
    it,
    style,
    position,
    opacity,
    progress: clamp01(local / dur),
  };
}

export function getRestingIntroFrame(): CinematicIntroFrame {
  return {
    camX: 0,
    camY: CAM_Y,
    camD: CAM_D,
    yawOffset: 0,
    pitch: 0,
    roll: 0,
    zoom: 1,
    voidBlackout: 0,
    sparkAlpha: 0,
    sparkFocus: 1,
    shockwaveProgress: 0,
    reindeerAlpha: 0,
    reindeerReveal: 0,
    reindeerLeap: 1,
    snowflakeAlpha: 0,
    snowflakeReveal: 0,
    bellsAlpha: 0,
    bellsReveal: 0,
    ornamentsAlpha: 0,
    ornamentsReveal: 0,
    entityMorphProgress: 1,
    treeReveal: 1,
    garlandProgress: 1,
    giftsAlpha: 1,
    starGatherProgress: 1,
    starReveal: 1,
    greetingAlpha: 1,
    uiAlpha: 1,
    snowIntensity: 1,
    bokehIntensity: 0,
    vignetteStrength: 0,
    letterboxRatio: 0,
    actIndex: 0,
    transitionGlow: 0,
    subtitle: null,
    isComplete: true,
  };
}

/**
 * Ambient waiting state rendered behind the minimalist autoplay-unlock veil:
 * Total pitch-black void with a single breathing bokeh spark at dead center,
 * matching Act I t = 0.0s IDENTICALLY so clicking "Apri" has zero blink or jump!
 */
export function getWaitingIntroFrame(timeSec: number): CinematicIntroFrame {
  const breathe = 0.82 + 0.18 * Math.sin(timeSec * 1.9);
  return {
    camX: 0,
    camY: 0,
    camD: 22.0,
    yawOffset: -2.2,
    pitch: 0.02,
    roll: 0,
    zoom: 1,
    voidBlackout: 1.0,
    sparkAlpha: breathe,
    sparkFocus: 0.0,
    shockwaveProgress: 0,
    reindeerAlpha: 0,
    reindeerReveal: 0,
    reindeerLeap: 0,
    snowflakeAlpha: 0,
    snowflakeReveal: 0,
    bellsAlpha: 0,
    bellsReveal: 0,
    ornamentsAlpha: 0,
    ornamentsReveal: 0,
    entityMorphProgress: 0,
    treeReveal: 0,
    garlandProgress: 0,
    giftsAlpha: 0,
    starGatherProgress: 0,
    starReveal: 0,
    greetingAlpha: 0,
    uiAlpha: 0,
    snowIntensity: 0,
    bokehIntensity: 0,
    vignetteStrength: 0.85,
    letterboxRatio: 0,
    actIndex: 0,
    transitionGlow: 0,
    subtitle: null,
    isComplete: false,
  };
}

/**
 * Deterministic 4-Act Cinematic Christmas Short Film Timeline (16.5s total):
 * - Act I   (0.0 -> 3.4s): Total Void -> Primordial Spark Rack-Focus -> Golden Stardust Shockwave.
 * - Act II  (3.4 -> 8.2s): 3D Particle Christmas Entities — Speed-Ramp Reindeer + 3D Crystal Snowflake (Dutch Angle) -> Orbital Twin Bells & Holiday Ornaments.
 * - Act III (8.2 -> 12.6s): 万象归树 Metamorphosis into Real Tree with True Hitchcock Dolly-Zoom -> Treetop 3D Star Ignition.
 * - Act IV  (12.6 -> 16.5s): Grand Crane Pull-Back -> C1 Seamless Handoff onto the Live Interactive Tree.
 */
export function evaluateCinematicIntro(elapsedSec: number): CinematicIntroFrame {
  if (elapsedSec >= CINEMATIC_INTRO_DURATION) {
    return getRestingIntroFrame();
  }

  const t = Math.max(0, elapsedSec);

  // Smooth 2.39:1 cinema letterbox bars: glide in smoothly (0.0 -> 0.8s), retract cleanly (14.2 -> 16.0s)
  const letterboxIn = easeOutQuart(clamp01(t / 0.8));
  const letterboxOut = 1 - easeInOutCubic(clamp01((t - 14.2) / 1.8));
  const letterboxRatio = letterboxIn * letterboxOut;

  // Bilingual animated subtitles across the 4 Acts
  const subtitle =
    evalSubtitleWindow(
      t,
      0.42,
      3.18,
      0.72,
      0.55,
      1,
      '在一切尚未被点亮之前',
      'Prima che la notte si accendesse',
      'mist-focus',
      'center'
    ) ??
    evalSubtitleWindow(
      t,
      3.85,
      7.95,
      0.75,
      0.65,
      2,
      '万千星尘，为你织就今夜的童话',
      'Mille stelle si intrecciano per tessere la tua favola',
      'gold-sweep',
      'lower'
    ) ??
    evalSubtitleWindow(
      t,
      8.55,
      12.35,
      0.7,
      0.6,
      3,
      '所有奇迹汇成这棵树，而你是唯一的星光',
      'Ogni meraviglia vive in questo albero — e tu ne sei la luce',
      'poetic-rise',
      'lower'
    ) ??
    evalSubtitleWindow(
      t,
      13.15,
      15.85,
      0.65,
      0.72,
      4,
      '圣诞快乐，我的女孩',
      'Buon Natale, amore mio',
      'poetic-rise',
      'top'
    );

  // Subtle warm golden optical blooms at Act I shockwave & Act II -> III convergence
  let transitionGlow = 0;
  if (t > 1.8 && t < 2.55) {
    transitionGlow = Math.sin(clamp01((t - 1.8) / 0.75) * Math.PI) * 0.42;
  } else if (t > 3.15 && t < 3.75) {
    transitionGlow = Math.sin(clamp01((t - 3.15) / 0.6) * Math.PI) * 0.34;
  } else if (t > 8.0 && t < 8.7) {
    transitionGlow = Math.sin(clamp01((t - 8.0) / 0.7) * Math.PI) * 0.28;
  }

  // =========================================================================
  // ACT I (0.0s -> 3.4s): Total Void -> Micro Push-In + Optical Rack Focus
  // =========================================================================
  if (t < 3.4) {
    const p = t / 3.4;
    const e = easeInOutCubic(p);

    const sparkFocus = easeInOutCubic(clamp01(t / 1.85));
    const shockwaveProgress = clamp01((t - 1.9) / 1.5);
    const sparkAlpha = 1 - easeInOutCubic(clamp01((t - 2.95) / 0.45));
    const voidBlackout = lerp(1.0, 0.55, easeInOutCubic(clamp01((t - 1.9) / 1.5)));
    const snowIntensity = lerp(0, 0.32, easeOutQuart(clamp01((t - 2.05) / 1.35)));
    const bokehIntensity = lerp(0, 0.28, easeOutQuart(clamp01((t - 2.15) / 1.25)));

    return {
      camX: 0,
      camY: lerp(0.0, 0.15, e),
      camD: lerp(22.0, 19.6, e),
      yawOffset: lerp(-2.2, -2.08, e),
      pitch: lerp(0.02, 0.01, e),
      roll: 0,
      zoom: 1,
      voidBlackout,
      sparkAlpha,
      sparkFocus,
      shockwaveProgress,
      reindeerAlpha: 0,
      reindeerReveal: 0,
      reindeerLeap: 0,
      snowflakeAlpha: 0,
      snowflakeReveal: 0,
      bellsAlpha: 0,
      bellsReveal: 0,
      ornamentsAlpha: 0,
      ornamentsReveal: 0,
      entityMorphProgress: 0,
      treeReveal: 0,
      garlandProgress: 0,
      giftsAlpha: 0,
      starGatherProgress: 0,
      starReveal: 0,
      greetingAlpha: 0,
      uiAlpha: 0,
      snowIntensity,
      bokehIntensity,
      vignetteStrength: lerp(0.85, 0.68, e),
      letterboxRatio,
      actIndex: 1,
      transitionGlow,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // ACT II-A (3.4s -> 5.8s): Speed-Ramp Reindeer Tracking + 3D Crystal Snowflake (Dutch Angle)
  // =========================================================================
  if (t < 5.8) {
    const p = (t - 3.4) / 2.4;
    const sr = speedRamp(p);
    const e = easeInOutCubic(p);

    // Dutch-angle gentle rock: 0 -> -0.072 -> +0.042
    const roll =
      p < 0.52
        ? lerp(0.0, -0.072, easeInOutCubic(p / 0.52))
        : lerp(-0.072, 0.042, easeInOutCubic((p - 0.52) / 0.48));

    const reindeerReveal = easeOutQuart(clamp01((t - 3.4) / 0.85));
    const reindeerAlpha = easeOutQuart(clamp01((t - 3.4) / 0.42));
    const snowflakeReveal = easeOutQuart(clamp01((t - 3.85) / 0.8));
    const snowflakeAlpha = easeOutQuart(clamp01((t - 3.85) / 0.45));

    return {
      camX: lerp(0.0, 1.85, sr),
      camY: lerp(0.15, 0.85, e),
      camD: lerp(19.6, 17.8, e),
      yawOffset: lerp(-2.08, -1.42, sr),
      pitch: lerp(0.01, -0.04, e),
      roll,
      zoom: 1,
      voidBlackout: lerp(0.55, 0.34, e),
      sparkAlpha: 0,
      sparkFocus: 1,
      shockwaveProgress: 0,
      reindeerAlpha,
      reindeerReveal,
      reindeerLeap: sr,
      snowflakeAlpha,
      snowflakeReveal,
      bellsAlpha: 0,
      bellsReveal: 0,
      ornamentsAlpha: 0,
      ornamentsReveal: 0,
      entityMorphProgress: 0,
      treeReveal: 0,
      garlandProgress: 0,
      giftsAlpha: 0,
      starGatherProgress: 0,
      starReveal: 0,
      greetingAlpha: 0,
      uiAlpha: 0,
      snowIntensity: lerp(0.32, 0.68, e),
      bokehIntensity: lerp(0.28, 0.58, e),
      vignetteStrength: 0.64,
      letterboxRatio,
      actIndex: 2,
      transitionGlow,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // ACT II-B (5.8s -> 8.2s): Orbital Sweep & Upward Tilt — Twin Bells, Ruby Bow & Ornaments
  // =========================================================================
  if (t < 8.2) {
    const p = (t - 5.8) / 2.4;
    const e = easeInOutCubic(p);

    const bellsReveal = easeOutQuart(clamp01((t - 5.8) / 0.82));
    const bellsAlpha = easeOutQuart(clamp01((t - 5.8) / 0.42));
    const ornamentsReveal = easeOutQuart(clamp01((t - 6.0) / 0.9));
    const ornamentsAlpha = easeOutQuart(clamp01((t - 6.0) / 0.5));

    return {
      camX: lerp(1.85, 0.0, e),
      camY: lerp(0.85, -0.2, e),
      camD: lerp(17.8, 18.0, e),
      yawOffset: lerp(-1.42, -0.78, e),
      pitch: lerp(-0.04, 0.08, e),
      roll: lerp(0.042, 0.0, e),
      zoom: 1,
      voidBlackout: lerp(0.34, 0.0, easeOutQuart(clamp01(p / 0.88))),
      sparkAlpha: 0,
      sparkFocus: 1,
      shockwaveProgress: 0,
      reindeerAlpha: lerp(1.0, 0.72, e),
      reindeerReveal: 1,
      reindeerLeap: 1 + p * 0.25,
      snowflakeAlpha: lerp(1.0, 0.78, e),
      snowflakeReveal: 1,
      bellsAlpha,
      bellsReveal,
      ornamentsAlpha,
      ornamentsReveal,
      entityMorphProgress: 0,
      treeReveal: 0,
      garlandProgress: 0,
      giftsAlpha: 0,
      starGatherProgress: 0,
      starReveal: 0,
      greetingAlpha: 0,
      uiAlpha: 0,
      snowIntensity: lerp(0.68, 1.0, e),
      bokehIntensity: lerp(0.58, 0.14, e),
      vignetteStrength: 0.6,
      letterboxRatio,
      actIndex: 2,
      transitionGlow,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // ACT III-A (8.2s -> 10.6s): 万象归树 Metamorphosis + True Inverse Hitchcock Dolly-Zoom
  // =========================================================================
  if (t < 10.6) {
    const p = (t - 8.2) / 2.4;
    const e = easeInOutCubic(p);

    // True inverse Hitchcock Dolly-Zoom: camD pulls back while zoom increases proportionally
    // so focal / camD stays nearly constant on the center while perspective dramatically compresses!
    const vertigoPulse = Math.sin(p * Math.PI);
    const vertigoSmooth = vertigoPulse * vertigoPulse * (3 - 2 * vertigoPulse);
    const baseCamD = lerp(18.0, 15.4, e);
    const camD = baseCamD + 7.4 * vertigoSmooth;
    const zoom = camD / baseCamD; // Peaks cleanly around ~1.43x and returns to strictly 1.0 at p = 1!

    const entityMorphProgress = easeInOutCubic(clamp01((t - 8.2) / 2.05));
    // Sculptures stay luminous during spiral flight, then melt seamlessly into the real tree particles
    const entityFadeOut = 1 - easeInOutCubic(clamp01((t - 9.85) / 0.72));

    const treeReveal = lerp(0.0, 0.92, easeInOutCubic(clamp01((t - 8.45) / 2.15)));
    const giftsAlpha = easeOutQuart(clamp01((t - 8.55) / 1.45));
    const garlandProgress = lerp(0.0, 0.92, easeInOutCubic(clamp01((t - 8.85) / 1.75)));

    return {
      camX: 0,
      camY: lerp(-0.2, 4.2, e),
      camD,
      yawOffset: lerp(-0.78, -0.44, e),
      pitch: lerp(0.08, 0.16, e),
      roll: lerp(0.0, 0.022, e),
      zoom,
      voidBlackout: 0,
      sparkAlpha: 0,
      sparkFocus: 1,
      shockwaveProgress: 0,
      reindeerAlpha: 0.72 * entityFadeOut,
      reindeerReveal: 1,
      reindeerLeap: 1.25,
      snowflakeAlpha: 0.78 * entityFadeOut,
      snowflakeReveal: 1,
      bellsAlpha: entityFadeOut,
      bellsReveal: 1,
      ornamentsAlpha: entityFadeOut,
      ornamentsReveal: 1,
      entityMorphProgress,
      treeReveal,
      garlandProgress,
      giftsAlpha,
      starGatherProgress: 0,
      starReveal: 0,
      greetingAlpha: 0,
      uiAlpha: 0,
      snowIntensity: 1.0,
      bokehIntensity: lerp(0.14, 0.0, e),
      vignetteStrength: 0.56,
      letterboxRatio,
      actIndex: 3,
      transitionGlow,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // ACT III-B (10.6s -> 12.6s): Rising Crane to Treetop Macro & 3D Star Ignition
  // =========================================================================
  if (t < 12.6) {
    const p = (t - 10.6) / 2.0;
    const e = easeInOutCubic(p);
    const starGatherProgress = clamp01((t - 10.62) / 0.62);
    const starReveal = easeOutQuart(clamp01((t - 11.12) / 1.2));

    return {
      camX: 0,
      camY: lerp(4.2, 6.95, e),
      camD: lerp(15.4, 12.2, e),
      yawOffset: lerp(-0.44, -0.28, e),
      pitch: lerp(0.16, 0.12, e),
      roll: lerp(0.022, 0.0, e),
      zoom: 1,
      voidBlackout: 0,
      sparkAlpha: 0,
      sparkFocus: 1,
      shockwaveProgress: 0,
      reindeerAlpha: 0,
      reindeerReveal: 0,
      reindeerLeap: 1.25,
      snowflakeAlpha: 0,
      snowflakeReveal: 0,
      bellsAlpha: 0,
      bellsReveal: 0,
      ornamentsAlpha: 0,
      ornamentsReveal: 0,
      entityMorphProgress: 1,
      treeReveal: lerp(0.92, 1.0, clamp01(p / 0.35)),
      garlandProgress: lerp(0.92, 1.0, clamp01(p / 0.35)),
      giftsAlpha: 1,
      starGatherProgress,
      starReveal,
      greetingAlpha: 0,
      uiAlpha: 0,
      snowIntensity: 1.0,
      bokehIntensity: 0,
      vignetteStrength: 0.52,
      letterboxRatio,
      actIndex: 3,
      transitionGlow: 0,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // ACT IV (12.6s -> 16.5s): Grand Reveal Crane Pull-Back -> C1 Seamless Handoff!
  // =========================================================================
  const p = (t - 12.6) / 3.9;
  const e = easeInOutQuart(p); // Derivative at p = 1 is strictly 0 (zero snap, zero brake!)

  return {
    camX: 0,
    camY: lerp(6.95, CAM_Y, e),
    camD: lerp(12.2, CAM_D, e),
    yawOffset: -0.28 * (1 - e),
    pitch: 0.12 * (1 - e),
    roll: 0,
    zoom: 1,
    voidBlackout: 0,
    sparkAlpha: 0,
    sparkFocus: 1,
    shockwaveProgress: 0,
    reindeerAlpha: 0,
    reindeerReveal: 0,
    reindeerLeap: 1.25,
    snowflakeAlpha: 0,
    snowflakeReveal: 0,
    bellsAlpha: 0,
    bellsReveal: 0,
    ornamentsAlpha: 0,
    ornamentsReveal: 0,
    entityMorphProgress: 1,
    treeReveal: 1,
    garlandProgress: 1,
    giftsAlpha: 1,
    starGatherProgress: 1,
    starReveal: 1,
    greetingAlpha: easeInOutCubic(clamp01((t - 14.35) / 1.85)),
    uiAlpha: easeOutQuart(clamp01((t - 15.6) / 0.9)),
    snowIntensity: 1.0,
    bokehIntensity: 0,
    vignetteStrength: 0.52 * (1 - e),
    letterboxRatio,
    actIndex: 4,
    transitionGlow: 0,
    subtitle,
    isComplete: false,
  };
}

/**
 * Smooth 0.65s interpolation used when the user clicks "Salta intro ->" (or presses Esc/Space)
 * or during prefers-reduced-motion fade-in (0.4s): softly lifts voidBlackout, dissolves any
 * active particle sculptures, and glides camera/UI seamlessly onto the resting tree!
 */
export function blendIntroToRest(from: CinematicIntroFrame, progress: number): CinematicIntroFrame {
  const rest = getRestingIntroFrame();
  const e = easeInOutCubic(progress);
  const entityFade = Math.max(0, 1 - e * 1.45);
  return {
    camX: lerp(from.camX, rest.camX, e),
    camY: lerp(from.camY, rest.camY, e),
    camD: lerp(from.camD, rest.camD, e),
    yawOffset: lerp(from.yawOffset, rest.yawOffset, e),
    pitch: lerp(from.pitch, rest.pitch, e),
    roll: lerp(from.roll, rest.roll, e),
    zoom: lerp(from.zoom, rest.zoom, e),
    voidBlackout: lerp(from.voidBlackout, 0, e),
    sparkAlpha: from.sparkAlpha * entityFade,
    sparkFocus: lerp(from.sparkFocus, 1, e),
    shockwaveProgress: 0,
    reindeerAlpha: from.reindeerAlpha * entityFade,
    reindeerReveal: from.reindeerReveal,
    reindeerLeap: from.reindeerLeap,
    snowflakeAlpha: from.snowflakeAlpha * entityFade,
    snowflakeReveal: from.snowflakeReveal,
    bellsAlpha: from.bellsAlpha * entityFade,
    bellsReveal: from.bellsReveal,
    ornamentsAlpha: from.ornamentsAlpha * entityFade,
    ornamentsReveal: from.ornamentsReveal,
    entityMorphProgress: lerp(from.entityMorphProgress, 1, e),
    treeReveal: lerp(from.treeReveal, 1, e),
    garlandProgress: lerp(from.garlandProgress, 1, e),
    giftsAlpha: lerp(from.giftsAlpha, 1, e),
    starGatherProgress: 1,
    starReveal: lerp(from.starReveal, 1, e),
    greetingAlpha: lerp(from.greetingAlpha, 1, e),
    uiAlpha: lerp(from.uiAlpha, 1, e),
    snowIntensity: lerp(from.snowIntensity, 1, e),
    bokehIntensity: lerp(from.bokehIntensity, 0, e),
    vignetteStrength: lerp(from.vignetteStrength, 0, e),
    letterboxRatio: lerp(from.letterboxRatio, 0, e),
    actIndex: progress >= 1 ? 0 : from.actIndex,
    transitionGlow: 0,
    subtitle: null,
    isComplete: progress >= 1,
  };
}
