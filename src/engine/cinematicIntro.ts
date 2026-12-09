import { CAM_D, CAM_Y } from './projection';
import { ENTITY_STATIONS } from './introEntities';

export type SubtitleAnimationStyle = 'mist-focus' | 'gold-sweep' | 'poetic-rise';
export type SubtitlePosition = 'center' | 'lower' | 'top';

export interface CinematicSubtitleState {
  id: number;
  zh: string;
  it: string;
  style: SubtitleAnimationStyle;
  position: SubtitlePosition;
  opacity: number;
  progress: number;
}

export interface CinematicIntroFrame {
  /** 3D world pivot/look-at target (0, 0, 0 at rest -> pixel-identical to live tree) */
  targetX: number;
  targetY: number;
  targetZ: number;
  /** Camera offset relative to rotated target */
  camX: number;
  camY: number;
  camD: number;
  /** Direct world camera yaw during Stages 1-5 */
  cameraYaw: number;
  /** 0 during Stages 1-5, smoothly eases 0 -> 1 via easeInOutQuart in Stage 6 for exact C1 handoff to liveYaw */
  liveYawBlend: number;
  /** Camera pitch tilt in radians (0 at rest) */
  pitch: number;
  /** Cinema gimbal / Dutch-angle / FPV banking roll in radians (0 at rest) */
  roll: number;
  /** Focal zoom multiplier (<1 wide-angle, >1 telephoto / Dolly-Zoom; 1 at rest) */
  zoom: number;

  /** Background blackout intensity: 1.0 = total pitch-black void (#000), 0.0 = full starry night */
  voidBlackout: number;
  /** Act I primordial spark opacity & optical rack-focus (0 = bokeh, 1 = crisp diamond star) */
  sparkAlpha: number;
  sparkFocus: number;
  /** Expanding golden shockwave (0..1) */
  shockwaveProgress: number;

  /** Dynamic camera-motion VFX cues */
  /** Whip-pan horizontal motion-streak blur intensity (-1..+1 sign = direction) */
  whipStreak: number;
  /** FPV velocity radial speed-lines intensity (0..1) */
  fpvWarp: number;

  /** Separated 3D Christmas entity station states */
  snowflakeAlpha: number;
  snowflakeReveal: number;
  reindeerAlpha: number;
  reindeerReveal: number;
  reindeerLeap: number;
  bellsAlpha: number;
  bellsReveal: number;
  ornamentsAlpha: number;
  ornamentsReveal: number;
  /** Stage 5 metamorphosis (万象归树): 0 = at station, 1 = landed on real Christmas tree cone */
  entityMorphProgress: number;

  /** Real Christmas tree progressive reveal controls */
  treeReveal: number;
  garlandProgress: number;
  giftsAlpha: number;
  starGatherProgress: number;
  starReveal: number;
  greetingAlpha: number;
  uiAlpha: number;
  snowIntensity: number;
  bokehIntensity: number;
  vignetteStrength: number;
  letterboxRatio: number;

  /** Current stage (1..6, or 0 at waiting/rest) */
  actIndex: number;
  transitionGlow: number;
  subtitle: CinematicSubtitleState | null;
  isComplete: boolean;
}

export const CINEMATIC_INTRO_DURATION = 19.5;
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
 * Cinema speed-ramp curve: fast entry -> silky slow-motion apex at p = 0.5 -> fast graceful exit.
 */
function speedRamp(t: number): number {
  const x = clamp01(t);
  return x + 0.145 * Math.sin(x * Math.PI * 2);
}

/** Shortest signed angular difference from a to b in [-PI, PI] */
export function shortestAngleDiff(from: number, to: number): number {
  const twoPi = Math.PI * 2;
  let d = ((to - from) % twoPi + twoPi + Math.PI) % twoPi - Math.PI;
  if (d < -Math.PI) d += twoPi;
  return d;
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
    targetX: 0,
    targetY: 0,
    targetZ: 0,
    camX: 0,
    camY: CAM_Y,
    camD: CAM_D,
    cameraYaw: 0,
    liveYawBlend: 1,
    pitch: 0,
    roll: 0,
    zoom: 1,
    voidBlackout: 0,
    sparkAlpha: 0,
    sparkFocus: 1,
    shockwaveProgress: 0,
    whipStreak: 0,
    fpvWarp: 0,
    snowflakeAlpha: 0,
    snowflakeReveal: 0,
    reindeerAlpha: 0,
    reindeerReveal: 0,
    reindeerLeap: 1,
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
 * Ambient waiting state behind the minimalist opening veil:
 * Pitch-black void with a single breathing bokeh spark at Station 1 (0, 0, +46),
 * matching t = 0.0s IDENTICALLY so clicking "Apri" has zero blink or jump!
 */
export function getWaitingIntroFrame(timeSec: number): CinematicIntroFrame {
  const breathe = 0.82 + 0.18 * Math.sin(timeSec * 1.9);
  return {
    targetX: ENTITY_STATIONS.spark.x,
    targetY: ENTITY_STATIONS.spark.y,
    targetZ: ENTITY_STATIONS.spark.z,
    camX: 0,
    camY: 0,
    camD: 18.0,
    cameraYaw: 0,
    liveYawBlend: 0,
    pitch: 0,
    roll: 0,
    zoom: 1,
    voidBlackout: 1.0,
    sparkAlpha: breathe,
    sparkFocus: 0.0,
    shockwaveProgress: 0,
    whipStreak: 0,
    fpvWarp: 0,
    snowflakeAlpha: 0,
    snowflakeReveal: 0,
    reindeerAlpha: 0,
    reindeerReveal: 0,
    reindeerLeap: 0,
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
    vignetteStrength: 0.86,
    letterboxRatio: 0,
    actIndex: 0,
    transitionGlow: 0,
    subtitle: null,
    isComplete: false,
  };
}

/**
 * Deterministic 6-Stage Pro-Camera Cinematic Christmas Short Film (19.5s total):
 * - Stage 1 (0.0 -> 3.1s): Total Void -> Rack-Focus Spark -> Giant 3D Crystal Snowflake Portal (Foreground Framing)
 * - Stage 2 (3.1 -> 4.5s): FPV Fly-Through right through the Snowflake Portal + Whip-Pan Left
 * - Stage 3 (4.5 -> 7.8s): Low-Angle Tracking Shot + Speed-Ramp + Dutch Angle on Leaping Starlight Reindeer
 * - Stage 4 (7.8 -> 11.2s): Whip-Pan Right -> Wide-Angle Close-Up + Parallax Orbital Push-In on Twin Bells & Ornaments
 * - Stage 5 (11.2 -> 15.6s): FPV Banking Dive -> 万象归树 + Hitchcock Dolly-Zoom -> Spiral Orbital Push-In to 3D Star
 * - Stage 6 (15.6 -> 19.5s): Grand Crane Pull-Back -> Exact C1 Seamless Handoff onto the Live Interactive Tree
 */
export function evaluateCinematicIntro(elapsedSec: number): CinematicIntroFrame {
  if (elapsedSec >= CINEMATIC_INTRO_DURATION) {
    return getRestingIntroFrame();
  }

  const t = Math.max(0, elapsedSec);

  // 2.39:1 black cinema letterbox bars: glide in smoothly (0.0 -> 0.8s), retract cleanly (17.2 -> 19.0s)
  const letterboxIn = easeOutQuart(clamp01(t / 0.8));
  const letterboxOut = 1 - easeInOutCubic(clamp01((t - 17.2) / 1.8));
  const letterboxRatio = letterboxIn * letterboxOut;

  // Bilingual Chinese + Italian animated subtitles positioned cleanly away from focal subjects
  const subtitle =
    evalSubtitleWindow(
      t,
      0.35,
      2.95,
      0.65,
      0.5,
      1,
      '在一切尚未被点亮之前',
      'Prima che la notte si accendesse',
      'mist-focus',
      'center'
    ) ??
    evalSubtitleWindow(
      t,
      4.55,
      7.75,
      0.65,
      0.55,
      2,
      '万千星尘，为你织就今夜的童话',
      'Mille stelle si intrecciano per tessere la tua favola',
      'gold-sweep',
      'lower'
    ) ??
    evalSubtitleWindow(
      t,
      11.6,
      15.35,
      0.65,
      0.6,
      3,
      '所有奇迹汇成这棵树，而你是唯一的星光',
      'Ogni meraviglia vive in questo albero — e tu ne sei la luce',
      'poetic-rise',
      'lower'
    ) ??
    evalSubtitleWindow(
      t,
      16.1,
      18.85,
      0.65,
      0.7,
      4,
      '圣诞快乐，我的女孩',
      'Buon Natale, amore mio',
      'poetic-rise',
      'top'
    );

  // Soft golden optical bloom accents on shockwave & tree ignition
  let transitionGlow = 0;
  if (t > 1.7 && t < 2.45) {
    transitionGlow = Math.sin(clamp01((t - 1.7) / 0.75) * Math.PI) * 0.4;
  } else if (t > 11.75 && t < 12.55) {
    transitionGlow = Math.sin(clamp01((t - 11.75) / 0.8) * Math.PI) * 0.36;
  }

  // =========================================================================
  // STAGE 1 (0.0s -> 3.1s): Total Void -> Rack-Focus Spark -> Snowflake Portal Reveal
  // =========================================================================
  if (t < 3.1) {
    const p = t / 3.1;
    const e = easeInOutCubic(p);

    const sparkFocus = easeInOutCubic(clamp01(t / 1.65));
    const shockwaveProgress = clamp01((t - 1.75) / 1.35);
    const sparkAlpha = 1 - easeInOutCubic(clamp01((t - 2.6) / 0.48));
    const voidBlackout = lerp(1.0, 0.54, easeInOutCubic(clamp01((t - 1.75) / 1.35)));
    const snowflakeReveal = easeOutQuart(clamp01((t - 1.95) / 1.05));
    const snowflakeAlpha = easeOutQuart(clamp01((t - 1.95) / 0.55));

    return {
      targetX: ENTITY_STATIONS.spark.x,
      targetY: ENTITY_STATIONS.spark.y,
      targetZ: lerp(ENTITY_STATIONS.spark.z, 42.5, e),
      camX: 0,
      camY: 0,
      camD: lerp(18.0, 14.5, e),
      cameraYaw: 0,
      liveYawBlend: 0,
      pitch: 0,
      roll: 0,
      zoom: 1,
      voidBlackout,
      sparkAlpha,
      sparkFocus,
      shockwaveProgress,
      whipStreak: 0,
      fpvWarp: 0,
      snowflakeAlpha,
      snowflakeReveal,
      reindeerAlpha: 0,
      reindeerReveal: 0,
      reindeerLeap: 0,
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
      snowIntensity: lerp(0, 0.3, easeOutQuart(clamp01((t - 1.95) / 1.15))),
      bokehIntensity: lerp(0, 0.25, easeOutQuart(clamp01((t - 2.0) / 1.1))),
      vignetteStrength: lerp(0.86, 0.68, e),
      letterboxRatio,
      actIndex: 1,
      transitionGlow,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // STAGE 2 (3.1s -> 4.5s): FPV Fly-Through Giant Snowflake Portal + Whip-Pan Left
  // =========================================================================
  if (t < 4.5) {
    const p = (t - 3.1) / 1.4;
    const e = easeInOutCubic(p);
    // Late whip-pan burst onto the Reindeer station (3.92s -> 4.5s)
    const whipP = clamp01((t - 3.88) / 0.62);
    const whipE = easeInOutCubic(whipP);
    const whipStreak = -Math.sin(whipP * Math.PI) * 0.92;
    const fpvWarp = Math.sin(p * Math.PI) * 0.95;

    return {
      targetX: lerp(0, ENTITY_STATIONS.reindeerStart.x + 2.5, whipE),
      targetY: lerp(0, ENTITY_STATIONS.reindeerStart.y, whipE),
      targetZ: lerp(42.5, ENTITY_STATIONS.reindeerStart.z, e),
      camX: 0,
      camY: lerp(0, -2.1, whipE),
      camD: lerp(14.5, 11.8, e),
      cameraYaw: lerp(0, -0.46, whipE),
      liveYawBlend: 0,
      pitch: lerp(0, 0.21, whipE),
      roll: lerp(0, -0.2, Math.sin(p * Math.PI * 0.85)),
      zoom: lerp(1.0, 0.78, e), // Wide-angle FPV lens feel!
      voidBlackout: lerp(0.54, 0.38, e),
      sparkAlpha: 0,
      sparkFocus: 1,
      shockwaveProgress: 0,
      whipStreak,
      fpvWarp,
      // Snowflake portal rushes right past the edges of the camera lens (Foreground Framing!)
      snowflakeAlpha: lerp(1.0, 0.65, whipE),
      snowflakeReveal: 1,
      reindeerAlpha: easeOutQuart(clamp01((t - 3.65) / 0.55)),
      reindeerReveal: easeOutQuart(clamp01((t - 3.65) / 0.85)),
      reindeerLeap: lerp(0.0, 0.14, whipE),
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
      snowIntensity: lerp(0.3, 0.62, e),
      bokehIntensity: lerp(0.25, 0.55, e),
      vignetteStrength: 0.64,
      letterboxRatio,
      actIndex: 2,
      transitionGlow,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // STAGE 3 (4.5s -> 7.8s): Low-Angle Tracking Shot + Speed Ramp + Dutch Angle on Reindeer
  // =========================================================================
  if (t < 7.8) {
    const p = (t - 4.5) / 3.3;
    const sr = speedRamp(p);
    const e = easeInOutCubic(p);

    // Dramatic Dutch-Angle banking across the leap (-0.19 -> -0.10 -> +0.12 rad)
    const roll =
      p < 0.55
        ? lerp(-0.19, -0.08, easeInOutCubic(p / 0.55))
        : lerp(-0.08, 0.12, easeInOutCubic((p - 0.55) / 0.45));

    const leap = lerp(0.14, 1.0, sr);
    const deerWorldX = lerp(ENTITY_STATIONS.reindeerStart.x, ENTITY_STATIONS.reindeerEnd.x, leap);
    const deerWorldY =
      lerp(ENTITY_STATIONS.reindeerStart.y, ENTITY_STATIONS.reindeerEnd.y, leap) +
      Math.sin(leap * Math.PI) * 1.1;
    const deerWorldZ = lerp(ENTITY_STATIONS.reindeerStart.z, ENTITY_STATIONS.reindeerEnd.z, leap);

    return {
      targetX: deerWorldX + 0.8,
      targetY: deerWorldY - 0.35,
      targetZ: deerWorldZ,
      camX: lerp(0, 0.9, sr),
      // Low-angle tracking beneath the reindeer looking upward!
      camY: lerp(-2.1, -1.65, e),
      camD: lerp(11.8, 10.2, Math.sin(p * Math.PI)),
      cameraYaw: lerp(-0.46, 0.12, sr),
      liveYawBlend: 0,
      pitch: lerp(0.21, 0.14, e),
      roll,
      zoom: lerp(0.78, 0.94, Math.sin(p * Math.PI)),
      voidBlackout: lerp(0.38, 0.18, e),
      sparkAlpha: 0,
      sparkFocus: 1,
      shockwaveProgress: 0,
      whipStreak: 0,
      // Brief FPV velocity surge on fast entry & fast exit of the speed-ramp!
      fpvWarp: Math.max(0, 0.45 * Math.cos(p * Math.PI * 2)),
      snowflakeAlpha: 0.4,
      snowflakeReveal: 1,
      reindeerAlpha: 1,
      reindeerReveal: 1,
      reindeerLeap: leap,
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
      snowIntensity: lerp(0.62, 0.85, e),
      bokehIntensity: lerp(0.55, 0.3, e),
      vignetteStrength: 0.62,
      letterboxRatio,
      actIndex: 2,
      transitionGlow,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // STAGE 4 (7.8s -> 11.2s): Whip-Pan Right -> Wide-Angle Close-Up + Parallax Orbital Push-In on Bells
  // =========================================================================
  if (t < 11.2) {
    const whipDur = 0.65;
    const isWhip = t < 7.8 + whipDur;
    const whipP = clamp01((t - 7.8) / whipDur);
    const whipE = easeInOutCubic(whipP);
    const orbitP = clamp01((t - (7.8 + whipDur)) / (3.4 - whipDur));
    const orbitE = easeInOutCubic(orbitP);

    const whipStreak = isWhip ? Math.sin(whipP * Math.PI) * 1.0 : 0;

    const targetX = lerp(ENTITY_STATIONS.reindeerEnd.x + 0.8, ENTITY_STATIONS.bells.x, whipE);
    const targetY = lerp(ENTITY_STATIONS.reindeerEnd.y - 0.35, ENTITY_STATIONS.bells.y, whipE);
    const targetZ = lerp(ENTITY_STATIONS.reindeerEnd.z, ENTITY_STATIONS.bells.z, whipE);

    // Wide-angle close-up (zoom = 0.70!) + rapid parallax orbital push-in around the bells & mini-gifts!
    const camD = isWhip ? lerp(11.8, 12.6, whipE) : lerp(12.6, 8.8, orbitE);
    const zoom = isWhip ? lerp(0.78, 0.7, whipE) : lerp(0.7, 0.76, orbitE);
    const cameraYaw = isWhip ? lerp(0.12, 0.32, whipE) : lerp(0.32, 1.48, orbitE);
    const camY = isWhip ? lerp(-1.65, -0.5, whipE) : lerp(-0.5, 0.55, orbitE);
    const pitch = isWhip ? lerp(0.14, 0.08, whipE) : lerp(0.08, -0.07, orbitE);
    const roll = isWhip ? lerp(0.12, 0.06, whipE) : lerp(0.06, -0.09, orbitE);

    return {
      targetX,
      targetY,
      targetZ,
      camX: lerp(0.9, 0, whipE),
      camY,
      camD,
      cameraYaw,
      liveYawBlend: 0,
      pitch,
      roll,
      zoom,
      voidBlackout: lerp(0.18, 0.0, easeOutQuart(clamp01((t - 7.8) / 1.5))),
      sparkAlpha: 0,
      sparkFocus: 1,
      shockwaveProgress: 0,
      whipStreak,
      fpvWarp: isWhip ? Math.sin(whipP * Math.PI) * 0.65 : 0.12,
      snowflakeAlpha: 0.35,
      snowflakeReveal: 1,
      reindeerAlpha: 0.55,
      reindeerReveal: 1,
      reindeerLeap: 1.0,
      bellsAlpha: easeOutQuart(clamp01((t - 7.95) / 0.55)),
      bellsReveal: easeOutQuart(clamp01((t - 7.95) / 0.85)),
      ornamentsAlpha: easeOutQuart(clamp01((t - 8.15) / 0.65)),
      ornamentsReveal: easeOutQuart(clamp01((t - 8.15) / 0.9)),
      entityMorphProgress: 0,
      treeReveal: 0,
      garlandProgress: 0,
      giftsAlpha: 0,
      starGatherProgress: 0,
      starReveal: 0,
      greetingAlpha: 0,
      uiAlpha: 0,
      snowIntensity: lerp(0.85, 1.0, whipE),
      bokehIntensity: lerp(0.3, 0.14, orbitE),
      vignetteStrength: 0.58,
      letterboxRatio,
      actIndex: 2,
      transitionGlow,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // STAGE 5A (11.2s -> 13.5s): FPV Banking Dive -> 万象归树 + TRUE HITCHCOCK DOLLY-ZOOM!
  // =========================================================================
  if (t < 13.5) {
    const diveDur = 0.85;
    const diveP = clamp01((t - 11.2) / diveDur);
    const diveE = easeInOutCubic(diveP);
    const vertigoP = clamp01((t - (11.2 + diveDur)) / (2.3 - diveDur));
    const vertigoE = easeInOutCubic(vertigoP);

    const targetX = lerp(ENTITY_STATIONS.bells.x, 0, diveE);
    const targetY = lerp(ENTITY_STATIONS.bells.y, -0.5, diveE);
    const targetZ = lerp(ENTITY_STATIONS.bells.z, 0, diveE);

    // FPV banking roll into the dive, leveling cleanly for the Hitchcock Dolly-Zoom
    const roll =
      diveP < 1
        ? lerp(-0.09, 0.19, Math.sin(diveP * Math.PI))
        : lerp(0.0, 0.04, vertigoE);

    // Dramatic TRUE INVERSE HITCHCOCK DOLLY-ZOOM (Vertigo Effect!):
    // camD surges backward 13.8 -> 27.2 -> 17.5 while zoom surges inversely 0.76 -> 1.50 -> 0.96!
    const vertigoBell = Math.sin(vertigoP * Math.PI);
    const vertigoCurve = vertigoBell * vertigoBell * (3 - 2 * vertigoBell);
    const baseCamD = diveP < 1 ? lerp(8.8, 17.2, diveE) : lerp(17.2, 16.4, vertigoE);
    const camD = diveP < 1 ? baseCamD : baseCamD + 10.6 * vertigoCurve;
    const zoom = diveP < 1 ? lerp(0.76, 0.92, diveE) : (camD / baseCamD) * lerp(0.92, 1.0, vertigoE);

    const entityMorphProgress = easeInOutCubic(clamp01((t - 11.25) / 1.95));
    const entityFade = 1 - easeInOutCubic(clamp01((t - 12.85) / 0.65));

    const treeReveal = lerp(0.0, 0.88, easeInOutCubic(clamp01((t - 11.75) / 1.75)));
    const giftsAlpha = easeOutQuart(clamp01((t - 11.85) / 1.15));
    const garlandProgress = lerp(0.0, 0.78, easeInOutCubic(clamp01((t - 12.05) / 1.45)));

    return {
      targetX,
      targetY,
      targetZ,
      camX: 0,
      camY: diveP < 1 ? lerp(0.55, -1.2, diveE) : lerp(-1.2, 1.8, vertigoE),
      camD,
      cameraYaw: diveP < 1 ? lerp(1.48, 2.05, diveE) : lerp(2.05, 2.38, vertigoE),
      liveYawBlend: 0,
      pitch: diveP < 1 ? lerp(-0.07, 0.05, diveE) : lerp(0.05, 0.12, vertigoE),
      roll,
      zoom,
      voidBlackout: 0,
      sparkAlpha: 0,
      sparkFocus: 1,
      shockwaveProgress: 0,
      whipStreak: 0,
      fpvWarp: diveP < 1 ? Math.sin(diveP * Math.PI) * 1.0 : 0.25 * vertigoCurve,
      snowflakeAlpha: 0.55 * entityFade,
      snowflakeReveal: 1,
      reindeerAlpha: 0.75 * entityFade,
      reindeerReveal: 1,
      reindeerLeap: 1.0,
      bellsAlpha: entityFade,
      bellsReveal: 1,
      ornamentsAlpha: entityFade,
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
      bokehIntensity: lerp(0.14, 0.0, diveE),
      vignetteStrength: 0.56,
      letterboxRatio,
      actIndex: 3,
      transitionGlow,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // STAGE 5B (13.5s -> 15.6s): Spiral Orbital Push-In to Treetop Star Ignition!
  // =========================================================================
  if (t < 15.6) {
    const p = (t - 13.5) / 2.1;
    const e = easeInOutCubic(p);

    const starGatherProgress = clamp01((t - 13.55) / 0.68);
    const starReveal = easeOutQuart(clamp01((t - 14.08) / 1.25));

    return {
      targetX: 0,
      targetY: lerp(-0.5, 0.0, e),
      targetZ: 0,
      camX: 0,
      camY: lerp(1.8, 6.95, e),
      camD: lerp(16.4, 11.4, e), // Push-in tight to the glowing star!
      cameraYaw: lerp(2.38, 3.92, e), // Full +1.54 rad Spiral Orbital climb!
      liveYawBlend: 0,
      pitch: lerp(0.12, 0.14, e),
      roll: lerp(0.04, 0.0, e),
      zoom: 1,
      voidBlackout: 0,
      sparkAlpha: 0,
      sparkFocus: 1,
      shockwaveProgress: 0,
      whipStreak: 0,
      fpvWarp: 0,
      snowflakeAlpha: 0,
      snowflakeReveal: 0,
      reindeerAlpha: 0,
      reindeerReveal: 0,
      reindeerLeap: 1,
      bellsAlpha: 0,
      bellsReveal: 0,
      ornamentsAlpha: 0,
      ornamentsReveal: 0,
      entityMorphProgress: 1,
      treeReveal: lerp(0.88, 1.0, clamp01(p / 0.35)),
      garlandProgress: lerp(0.78, 1.0, clamp01(p / 0.45)),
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
  // STAGE 6 (15.6s -> 19.5s): Grand Crane Pull-Back -> Exact C1 Seamless Handoff!
  // =========================================================================
  const p = (t - 15.6) / 3.9;
  const e = easeInOutQuart(p); // Derivative at p = 1 is strictly 0 (zero snap, zero brake!)

  return {
    targetX: 0,
    targetY: 0,
    targetZ: 0,
    camX: 0,
    camY: lerp(6.95, CAM_Y, e),
    camD: lerp(11.4, CAM_D, e),
    cameraYaw: 3.92,
    liveYawBlend: e,
    pitch: 0.14 * (1 - e),
    roll: 0,
    zoom: 1,
    voidBlackout: 0,
    sparkAlpha: 0,
    sparkFocus: 1,
    shockwaveProgress: 0,
    whipStreak: 0,
    fpvWarp: 0,
    snowflakeAlpha: 0,
    snowflakeReveal: 0,
    reindeerAlpha: 0,
    reindeerReveal: 0,
    reindeerLeap: 1,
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
    greetingAlpha: easeInOutCubic(clamp01((t - 17.3) / 1.9)),
    uiAlpha: easeOutQuart(clamp01((t - 18.6) / 0.9)),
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
 * Smooth 0.65s interpolation for "Salta intro ->" (Esc/Space) or prefers-reduced-motion (0.4s)
 */
export function blendIntroToRest(from: CinematicIntroFrame, progress: number): CinematicIntroFrame {
  const rest = getRestingIntroFrame();
  const e = easeInOutCubic(progress);
  const entityFade = Math.max(0, 1 - e * 1.5);
  return {
    targetX: lerp(from.targetX, 0, e),
    targetY: lerp(from.targetY, 0, e),
    targetZ: lerp(from.targetZ, 0, e),
    camX: lerp(from.camX, rest.camX, e),
    camY: lerp(from.camY, rest.camY, e),
    camD: lerp(from.camD, rest.camD, e),
    cameraYaw: from.cameraYaw,
    liveYawBlend: lerp(from.liveYawBlend, 1, e),
    pitch: lerp(from.pitch, rest.pitch, e),
    roll: lerp(from.roll, rest.roll, e),
    zoom: lerp(from.zoom, rest.zoom, e),
    voidBlackout: lerp(from.voidBlackout, 0, e),
    sparkAlpha: from.sparkAlpha * entityFade,
    sparkFocus: lerp(from.sparkFocus, 1, e),
    shockwaveProgress: 0,
    whipStreak: 0,
    fpvWarp: 0,
    snowflakeAlpha: from.snowflakeAlpha * entityFade,
    snowflakeReveal: from.snowflakeReveal,
    reindeerAlpha: from.reindeerAlpha * entityFade,
    reindeerReveal: from.reindeerReveal,
    reindeerLeap: from.reindeerLeap,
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
