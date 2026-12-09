import { CAM_D, CAM_Y } from './projection';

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
  /** Subtle cinema gimbal roll in radians (0 at rest) */
  roll: number;
  /** Focal zoom multiplier (1 at rest) */
  zoom: number;

  /** Progressive bottom-to-top tree particle reveal (0..1) */
  treeReveal: number;
  /** Progressive golden spiral garland drawing (0..1) */
  garlandProgress: number;
  /** 3D gifts & ground glow opacity (0..1) */
  giftsAlpha: number;
  /** 22 rising light motes converging to the treetop (0..1 during Shot 4 lead-in) */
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

  /** Current shot number (1..5, or 0 when resting) */
  shotIndex: number;
  /** Warm golden anamorphic flare masking the single cut Shot 1 -> Shot 2 (0..1) */
  shotTransitionFlash: number;
  /** Center opening film title opacity (0..1) */
  titleCardOpacity: number;
  titleText: string;
  subtitleText: string;
  /** True once elapsedSec >= CINEMATIC_INTRO_DURATION */
  isComplete: boolean;
}

export const CINEMATIC_INTRO_DURATION = 11.6;
export const SKIP_BLEND_DURATION = 0.65;

const TITLE_TEXT = 'A Christmas Night';
const SUBTITLE_TEXT = 'For Chiara';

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

/** Smooth C1/C2-flat-landing curve whose derivative at t=1 is strictly 0 */
export function easeInOutQuart(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;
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
    shotIndex: 0,
    shotTransitionFlash: 0,
    titleCardOpacity: 0,
    titleText: TITLE_TEXT,
    subtitleText: SUBTITLE_TEXT,
    isComplete: true,
  };
}

/**
 * Ambient waiting state rendered behind the minimalist opening autoplay-unlock veil
 * (night sky + soft snow + foreground bokeh, before the user clicks "Apri").
 */
export function getWaitingIntroFrame(timeSec: number): CinematicIntroFrame {
  return {
    camX: 0,
    camY: 4.5 + Math.sin(timeSec * 0.35) * 0.25,
    camD: 26,
    yawOffset: -2.35,
    pitch: 0.28,
    roll: 0,
    zoom: 1,
    treeReveal: 0,
    garlandProgress: 0,
    giftsAlpha: 0,
    starGatherProgress: 0,
    starReveal: 0,
    greetingAlpha: 0,
    uiAlpha: 0,
    snowIntensity: 0.85,
    bokehIntensity: 0.85,
    vignetteStrength: 0.68,
    letterboxRatio: 0,
    shotIndex: 0,
    shotTransitionFlash: 0,
    titleCardOpacity: 0,
    titleText: TITLE_TEXT,
    subtitleText: SUBTITLE_TEXT,
    isComplete: false,
  };
}

/**
 * Deterministic 5-Shot Hollywood Christmas Intro Timeline (11.6s total):
 * - Shot 1 (0.0 -> 2.6s): Night snow macro atmosphere + opening cinema title card.
 * - Single golden-flare cut at t = 2.6s into an unbroken 4-shot continuous piano-sequenza:
 * - Shot 2 (2.6 -> 4.8s): Low-angle macro dolly gliding over the 3D gifts beneath the tree.
 * - Shot 3 (4.8 -> 7.4s): Continuous spiral crane climb tracing the golden ribbon upward.
 * - Shot 4 (7.4 -> 9.1s): Treetop macro close-up igniting the 3D volumetric stardust star.
 * - Shot 5 (9.1 -> 11.6s): Grand crane pull-back landing C1-seamlessly onto the live tree.
 */
export function evaluateCinematicIntro(elapsedSec: number): CinematicIntroFrame {
  if (elapsedSec >= CINEMATIC_INTRO_DURATION) {
    return getRestingIntroFrame();
  }

  const t = Math.max(0, elapsedSec);

  // Golden flare peaking strictly at t = 2.6s to conceal the single intentional camera cut (Shot 1 -> Shot 2)
  let shotTransitionFlash = 0;
  if (t > 2.2 && t < 3.05) {
    if (t <= 2.6) {
      const u = (t - 2.2) / 0.4;
      shotTransitionFlash = u * u * (3 - 2 * u);
    } else {
      const u = (t - 2.6) / 0.45;
      shotTransitionFlash = Math.pow(1 - u, 2.1);
    }
  }

  // Smooth 2.39:1 letterbox cinema bars: glide in during first 0.65s, retract cleanly between 9.8s -> 11.3s
  const letterboxIn = easeOutQuart(clamp01(t / 0.65));
  const letterboxOut = 1 - easeInOutCubic(clamp01((t - 9.8) / 1.5));
  const letterboxRatio = letterboxIn * letterboxOut;

  // SHOT 1 (0.0s -> 2.6s): Night Sky Atmosphere, Foreground Snow Bokeh & Cinema Title Card
  if (t < 2.6) {
    const p = t / 2.6;
    const e = easeInOutCubic(p);

    const titleIn = easeOutQuart(clamp01((t - 0.22) / 0.72));
    const titleOut = 1 - easeInOutCubic(clamp01((t - 1.85) / 0.52));
    const titleCardOpacity = titleIn * titleOut;

    return {
      camX: 0,
      camY: lerp(4.5, 4.9, e),
      camD: lerp(26.0, 24.4, e),
      yawOffset: lerp(-2.4, -2.25, e),
      pitch: lerp(0.28, 0.24, e),
      roll: 0,
      zoom: 1,
      treeReveal: 0,
      garlandProgress: 0,
      giftsAlpha: 0,
      starGatherProgress: 0,
      starReveal: 0,
      greetingAlpha: 0,
      uiAlpha: 0,
      snowIntensity: 1.15,
      bokehIntensity: 1.0,
      vignetteStrength: 0.72,
      letterboxRatio,
      shotIndex: 1,
      shotTransitionFlash,
      titleCardOpacity,
      titleText: TITLE_TEXT,
      subtitleText: SUBTITLE_TEXT,
      isComplete: false,
    };
  }

  // SHOT 2 (2.6s -> 4.8s): Low-Angle Macro Dolly Grazing 3D Gifts Beneath the Tree
  if (t < 4.8) {
    const p = (t - 2.6) / 2.2;
    const e = easeInOutCubic(p);

    return {
      camX: lerp(-1.8, 0.8, e),
      camY: lerp(-8.9, -6.5, e),
      camD: lerp(15.5, 16.5, e),
      yawOffset: lerp(-2.25, -1.85, e),
      pitch: lerp(-0.14, -0.16, e),
      roll: lerp(0.0, -0.04, e),
      zoom: 1,
      treeReveal: lerp(0.0, 0.35, easeInOutCubic(clamp01((p - 0.12) / 0.88))),
      garlandProgress: lerp(0.0, 0.16, easeInOutCubic(clamp01((p - 0.3) / 0.7))),
      giftsAlpha: easeOutQuart(clamp01(p / 0.62)),
      starGatherProgress: 0,
      starReveal: 0,
      greetingAlpha: 0,
      uiAlpha: 0,
      snowIntensity: 1.05,
      bokehIntensity: lerp(1.0, 0.35, e),
      vignetteStrength: 0.62,
      letterboxRatio,
      shotIndex: 2,
      shotTransitionFlash,
      titleCardOpacity: 0,
      titleText: TITLE_TEXT,
      subtitleText: SUBTITLE_TEXT,
      isComplete: false,
    };
  }

  // SHOT 3 (4.8s -> 7.4s): Continuous Spiral Crane Climb Tracing the Golden Ribbon Upward
  if (t < 7.4) {
    const p = (t - 4.8) / 2.6;
    const e = easeInOutCubic(p);

    return {
      camX: lerp(0.8, 0.0, e),
      camY: lerp(-6.5, 6.2, e),
      camD: lerp(16.5, 13.5, e),
      yawOffset: lerp(-1.85, -0.5, e),
      pitch: lerp(-0.16, 0.2, e),
      roll: lerp(-0.04, 0.02, e),
      zoom: 1,
      treeReveal: lerp(0.35, 0.92, e),
      garlandProgress: lerp(0.16, 0.94, e),
      giftsAlpha: 1,
      starGatherProgress: 0,
      starReveal: 0,
      greetingAlpha: 0,
      uiAlpha: 0,
      snowIntensity: 1.0,
      bokehIntensity: lerp(0.35, 0.0, e),
      vignetteStrength: 0.56,
      letterboxRatio,
      shotIndex: 3,
      shotTransitionFlash: 0,
      titleCardOpacity: 0,
      titleText: TITLE_TEXT,
      subtitleText: SUBTITLE_TEXT,
      isComplete: false,
    };
  }

  // SHOT 4 (7.4s -> 9.1s): Treetop Macro Close-Up — 3D Volumetric Star Ignition
  if (t < 9.1) {
    const p = (t - 7.4) / 1.7;
    const e = easeInOutCubic(p);
    const starGatherProgress = clamp01((t - 7.4) / 0.55);
    const starReveal = easeOutQuart(clamp01((t - 7.85) / 1.05));

    return {
      camX: 0,
      camY: lerp(6.2, 6.95, e),
      camD: lerp(13.5, 11.8, e),
      yawOffset: lerp(-0.5, -0.28, e),
      pitch: lerp(0.2, 0.12, e),
      roll: lerp(0.02, 0.0, e),
      zoom: 1,
      treeReveal: lerp(0.92, 1.0, clamp01(p / 0.35)),
      garlandProgress: lerp(0.94, 1.0, clamp01(p / 0.35)),
      giftsAlpha: 1,
      starGatherProgress,
      starReveal,
      greetingAlpha: 0,
      uiAlpha: 0,
      snowIntensity: 1.0,
      bokehIntensity: 0,
      vignetteStrength: 0.54,
      letterboxRatio,
      shotIndex: 4,
      shotTransitionFlash: 0,
      titleCardOpacity: 0,
      titleText: TITLE_TEXT,
      subtitleText: SUBTITLE_TEXT,
      isComplete: false,
    };
  }

  // SHOT 5 (9.1s -> 11.6s): Grand Reveal Crane Pull-Back -> C1 Seamless Handoff onto Live Tree!
  const p = (t - 9.1) / 2.5;
  const e = easeInOutQuart(p); // derivative at p = 1 is strictly 0 (zero snap, zero brake!)

  return {
    camX: 0,
    camY: lerp(6.95, CAM_Y, e),
    camD: lerp(11.8, CAM_D, e),
    yawOffset: -0.28 * (1 - e),
    pitch: 0.12 * (1 - e),
    roll: 0,
    zoom: 1,
    treeReveal: 1,
    garlandProgress: 1,
    giftsAlpha: 1,
    starGatherProgress: 1,
    starReveal: 1,
    greetingAlpha: easeInOutCubic(clamp01((t - 10.1) / 1.4)),
    uiAlpha: easeOutQuart(clamp01((t - 10.7) / 0.9)),
    snowIntensity: 1.0,
    bokehIntensity: 0,
    vignetteStrength: 0.54 * (1 - e),
    letterboxRatio,
    shotIndex: 5,
    shotTransitionFlash: 0,
    titleCardOpacity: 0,
    titleText: TITLE_TEXT,
    subtitleText: SUBTITLE_TEXT,
    isComplete: false,
  };
}

/**
 * Smooth 0.65s interpolation used when the user clicks "Salta intro ->" (or presses Esc/Space)
 * so skipping NEVER produces a harsh jump cut!
 */
export function blendIntroToRest(from: CinematicIntroFrame, rawProgress: number): CinematicIntroFrame {
  const rest = getRestingIntroFrame();
  if (rawProgress >= 1) return rest;
  const e = easeInOutCubic(rawProgress);

  return {
    camX: lerp(from.camX, rest.camX, e),
    camY: lerp(from.camY, rest.camY, e),
    camD: lerp(from.camD, rest.camD, e),
    yawOffset: lerp(from.yawOffset, 0, e),
    pitch: lerp(from.pitch, 0, e),
    roll: lerp(from.roll, 0, e),
    zoom: lerp(from.zoom, 1, e),
    treeReveal: lerp(from.treeReveal, 1, easeOutQuart(rawProgress)),
    garlandProgress: lerp(from.garlandProgress, 1, easeOutQuart(rawProgress)),
    giftsAlpha: lerp(from.giftsAlpha, 1, easeOutQuart(rawProgress)),
    starGatherProgress: 1,
    starReveal: lerp(from.starReveal, 1, easeOutQuart(rawProgress)),
    greetingAlpha: lerp(from.greetingAlpha, 1, e),
    uiAlpha: lerp(from.uiAlpha, 1, e),
    snowIntensity: 1,
    bokehIntensity: lerp(from.bokehIntensity, 0, e),
    vignetteStrength: lerp(from.vignetteStrength, 0, e),
    letterboxRatio: lerp(from.letterboxRatio, 0, e),
    shotIndex: from.shotIndex,
    shotTransitionFlash: lerp(from.shotTransitionFlash, 0, easeOutQuart(rawProgress)),
    titleCardOpacity: lerp(from.titleCardOpacity, 0, easeOutQuart(Math.min(1, rawProgress * 2.2))),
    titleText: from.titleText,
    subtitleText: from.subtitleText,
    isComplete: false,
  };
}
