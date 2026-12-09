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
  /** Direct world camera yaw during Stages 1-7 */
  cameraYaw: number;
  /** 0 during Stages 1-7, smoothly eases 0 -> 1 via easeInOutQuart in Stage 8 for exact C1 handoff to liveYaw */
  liveYawBlend: number;
  /** Camera pitch tilt in radians (0 at rest) */
  pitch: number;
  /** Cinema gimbal / Dutch-angle / FPV banking roll in radians (0 at rest) */
  roll: number;
  /** Focal zoom multiplier (<1 wide-angle, >1 telephoto / Dolly-Zoom; 1 at rest) */
  zoom: number;

  /** Background blackout intensity: 1.0 = total pitch-black void (#000), 0.0 = full starry night */
  voidBlackout: number;
  /** Stage 1 primordial spark opacity & optical rack-focus (0 = bokeh, 1 = crisp diamond star) */
  sparkAlpha: number;
  sparkFocus: number;
  /** Expanding golden shockwave (0..1) */
  shockwaveProgress: number;

  /** Dynamic camera-motion VFX cues */
  whipStreak: number;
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
  /** Santa Claus + Vintage Starlight Sleigh soaring across the high sky */
  sleighAlpha: number;
  sleighReveal: number;
  sleighFlyProgress: number;
  /** Magic Falling Star thrown by Santa from his sleigh hand down to the ground (0..1) */
  thrownStarProgress: number;
  /** Golden ground-impact shockwave ring at y = -9.5 spawning the 3D Gift Boxes (0..1) */
  groundImpactProgress: number;
  /** Metamorphosis (万象归树): 0 = at stations, 1 = landed on real Christmas tree cone */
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

  /** Current act/stage (1..8, or 0 at waiting/rest) */
  actIndex: number;
  transitionGlow: number;
  subtitle: CinematicSubtitleState | null;
  isComplete: boolean;
}

export const CINEMATIC_INTRO_DURATION = 34.5;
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

/**
 * Exact 3D world position of the Magic Star thrown by Santa Claus at progress p in [0, 1].
 * Launches directly from Santa's raised hand on the sleigh and arcs down cleanly to (0, -9.5, 0).
 */
export function evaluateThrownStarPosition(p: number): { x: number; y: number; z: number } {
  const u = clamp01(p);
  // Sleigh position at launch moment (sleighFlyProgress ≈ 0.72)
  const launchFly = 0.72;
  const sx = lerp(ENTITY_STATIONS.sleighStart.x, ENTITY_STATIONS.sleighEnd.x, launchFly) + 2.26;
  const sy =
    lerp(ENTITY_STATIONS.sleighStart.y, ENTITY_STATIONS.sleighEnd.y, launchFly) +
    Math.sin(launchFly * Math.PI) * 1.1 +
    2.54;
  const sz = lerp(ENTITY_STATIONS.sleighStart.z, ENTITY_STATIONS.sleighEnd.z, launchFly) + 0.34;

  const ex = ENTITY_STATIONS.groundImpact.x;
  const ey = ENTITY_STATIONS.groundImpact.y;
  const ez = ENTITY_STATIONS.groundImpact.z;

  // Graceful parabolic magic toss: rises slightly right out of Santa's hand, then dives gracefully!
  const arcEase = u * u * (1.85 - 0.85 * u);
  const tossLift = Math.sin(u * Math.PI) * 3.8 * (1 - u * 0.45);
  const lateralArc = Math.sin(u * Math.PI) * 2.4;

  return {
    x: lerp(sx, ex, u) + lateralArc,
    y: lerp(sy, ey, arcEase) + tossLift,
    z: lerp(sz, ez, u) + Math.sin(u * Math.PI) * 2.2,
  };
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
    sleighAlpha: 0,
    sleighReveal: 0,
    sleighFlyProgress: 1,
    thrownStarProgress: 0,
    groundImpactProgress: 0,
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
    sleighAlpha: 0,
    sleighReveal: 0,
    sleighFlyProgress: 0,
    thrownStarProgress: 0,
    groundImpactProgress: 0,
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
 * Deterministic 8-Stage Fairy-Tale Pro-Camera Cinematic Christmas Film (34.5s total):
 * - Stage 1 (0.0  -> 4.0s): Total Void -> Optical Rack-Focus Spark -> Giant 3D Crystal Snowflake Portal
 * - Stage 2 (4.0  -> 5.8s): FPV Fly-Through right through the Snowflake Portal + Whip-Pan Left
 * - Stage 3 (5.8  -> 11.2s): Centered Low-Angle Hero Tracking + Speed-Ramp + 3D Orbit on Realistic Celestial Stag
 * - Stage 4 (11.2 -> 15.2s): Whip-Pan Right -> Wide-Angle Close-Up + Parallax Orbital Push-In on Twin Bells & Ornaments
 * - Stage 5A (15.2 -> 19.2s): High-Sky Tracking Shot on Santa Claus & his Vintage Starlight Sleigh
 * - Stage 5B (19.2 -> 21.8s): Santa throws the Magic Star -> FPV Comet Chase Dive down to the Snowy Ground
 * - Stage 6A (21.8 -> 24.2s): Ground Star Impact Shockwave -> 3D Gift Boxes Bloom -> Low-Angle Base Reveal
 * - Stage 6B (24.2 -> 27.0s): Rising Spiral Climb up the Trunk & Boughs + Hitchcock Dolly-Zoom
 * - Stage 7 (27.0 -> 29.8s): Spiral Orbital Push-In to Treetop Apex -> 3D Volumetric Star Ignition
 * - Stage 8 (29.8 -> 34.5s): Grand Crane Pull-Back -> Exact C1 Seamless Handoff onto the Live Interactive Tree
 */
export function evaluateCinematicIntro(elapsedSec: number): CinematicIntroFrame {
  if (elapsedSec >= CINEMATIC_INTRO_DURATION) {
    return getRestingIntroFrame();
  }

  const t = Math.max(0, elapsedSec);

  // Smooth 2.39:1 black cinema letterbox bars
  const letterboxIn = easeOutQuart(clamp01(t / 0.9));
  const letterboxOut = 1 - easeInOutCubic(clamp01((t - 31.8) / 2.0));
  const letterboxRatio = letterboxIn * letterboxOut;

  // Bilingual Chinese + Italian fairy-tale subtitles across all 5 narrative beats
  const subtitle =
    evalSubtitleWindow(
      t,
      0.45,
      3.75,
      0.7,
      0.55,
      1,
      '在一切尚未被点亮之前',
      'Prima che la notte si accendesse',
      'mist-focus',
      'center'
    ) ??
    evalSubtitleWindow(
      t,
      6.2,
      10.85,
      0.75,
      0.6,
      2,
      '万千星尘，为你织就今夜的童话',
      'Mille stelle si intrecciano per tessere la tua favola',
      'gold-sweep',
      'lower'
    ) ??
    evalSubtitleWindow(
      t,
      15.65,
      20.95,
      0.75,
      0.65,
      3,
      '圣诞老人划过夜空，为你抛下愿望之星',
      'Babbo Natale solca il cielo e lascia cadere la tua stella',
      'gold-sweep',
      'lower'
    ) ??
    evalSubtitleWindow(
      t,
      22.65,
      29.2,
      0.75,
      0.65,
      4,
      '所有奇迹汇成这棵树，而你是唯一的星光',
      'Ogni meraviglia vive in questo albero — e tu ne sei la luce',
      'poetic-rise',
      'lower'
    ) ??
    evalSubtitleWindow(
      t,
      30.4,
      33.65,
      0.7,
      0.75,
      5,
      '圣诞快乐，我的女孩',
      'Buon Natale, amore mio',
      'poetic-rise',
      'top'
    );

  // Soft warm optical blooms on shockwave & ground star impact
  let transitionGlow = 0;
  if (t > 2.15 && t < 3.05) {
    transitionGlow = Math.sin(clamp01((t - 2.15) / 0.9) * Math.PI) * 0.42;
  } else if (t > 21.55 && t < 22.65) {
    transitionGlow = Math.sin(clamp01((t - 21.55) / 1.1) * Math.PI) * 0.58;
  }

  // =========================================================================
  // STAGE 1 (0.0s -> 4.0s): Total Void -> Rack-Focus Spark -> Snowflake Portal Reveal
  // =========================================================================
  if (t < 4.0) {
    const p = t / 4.0;
    const e = easeInOutCubic(p);

    const sparkFocus = easeInOutCubic(clamp01(t / 2.1));
    const shockwaveProgress = clamp01((t - 2.2) / 1.8);
    const sparkAlpha = 1 - easeInOutCubic(clamp01((t - 3.35) / 0.62));
    const voidBlackout = lerp(1.0, 0.52, easeInOutCubic(clamp01((t - 2.2) / 1.8)));
    const snowflakeReveal = easeOutQuart(clamp01((t - 2.5) / 1.4));
    const snowflakeAlpha = easeOutQuart(clamp01((t - 2.5) / 0.7));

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
      sleighAlpha: 0,
      sleighReveal: 0,
      sleighFlyProgress: 0,
      thrownStarProgress: 0,
      groundImpactProgress: 0,
      entityMorphProgress: 0,
      treeReveal: 0,
      garlandProgress: 0,
      giftsAlpha: 0,
      starGatherProgress: 0,
      starReveal: 0,
      greetingAlpha: 0,
      uiAlpha: 0,
      snowIntensity: lerp(0, 0.32, easeOutQuart(clamp01((t - 2.45) / 1.55))),
      bokehIntensity: lerp(0, 0.28, easeOutQuart(clamp01((t - 2.55) / 1.45))),
      vignetteStrength: lerp(0.86, 0.68, e),
      letterboxRatio,
      actIndex: 1,
      transitionGlow,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // STAGE 2 (4.0s -> 5.8s): FPV Fly-Through Giant Snowflake Portal + Whip-Pan Left to Stag
  // =========================================================================
  if (t < 5.8) {
    const p = (t - 4.0) / 1.8;
    const e = easeInOutCubic(p);
    const whipP = clamp01((t - 5.05) / 0.75);
    const whipE = easeInOutCubic(whipP);
    const whipStreak = -Math.sin(whipP * Math.PI) * 0.92;
    const fpvWarp = Math.sin(p * Math.PI) * 0.95;

    const initLeap = lerp(0.0, 0.1, whipE);
    const initDeerX = lerp(ENTITY_STATIONS.reindeerStart.x, ENTITY_STATIONS.reindeerEnd.x, initLeap);
    const initDeerY =
      lerp(ENTITY_STATIONS.reindeerStart.y, ENTITY_STATIONS.reindeerEnd.y, initLeap) +
      Math.sin(initLeap * Math.PI) * 1.1;
    const initDeerZ = lerp(ENTITY_STATIONS.reindeerStart.z, ENTITY_STATIONS.reindeerEnd.z, initLeap);

    return {
      targetX: lerp(0, initDeerX - 0.15, whipE),
      targetY: lerp(0, initDeerY + 0.95, whipE),
      targetZ: lerp(42.5, initDeerZ, e),
      camX: 0,
      camY: 0,
      camD: lerp(14.5, 13.0, e),
      cameraYaw: lerp(0, -0.48, whipE),
      liveYawBlend: 0,
      pitch: lerp(0, 0.2, whipE),
      roll: lerp(0, -0.18, Math.sin(p * Math.PI * 0.85)),
      zoom: lerp(1.0, 0.82, e),
      voidBlackout: lerp(0.52, 0.36, e),
      sparkAlpha: 0,
      sparkFocus: 1,
      shockwaveProgress: 0,
      whipStreak,
      fpvWarp,
      snowflakeAlpha: lerp(1.0, 0.55, whipE),
      snowflakeReveal: 1,
      reindeerAlpha: easeOutQuart(clamp01((t - 4.85) / 0.6)),
      reindeerReveal: easeOutQuart(clamp01((t - 4.85) / 0.95)),
      reindeerLeap: initLeap,
      bellsAlpha: 0,
      bellsReveal: 0,
      ornamentsAlpha: 0,
      ornamentsReveal: 0,
      sleighAlpha: 0,
      sleighReveal: 0,
      sleighFlyProgress: 0,
      thrownStarProgress: 0,
      groundImpactProgress: 0,
      entityMorphProgress: 0,
      treeReveal: 0,
      garlandProgress: 0,
      giftsAlpha: 0,
      starGatherProgress: 0,
      starReveal: 0,
      greetingAlpha: 0,
      uiAlpha: 0,
      snowIntensity: lerp(0.32, 0.62, e),
      bokehIntensity: lerp(0.28, 0.52, e),
      vignetteStrength: 0.64,
      letterboxRatio,
      actIndex: 2,
      transitionGlow,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // STAGE 3 (5.8s -> 11.2s): CENTERED Low-Angle Hero Tracking + Speed-Ramp + 3D Orbit on Realistic Stag!
  // =========================================================================
  if (t < 11.2) {
    const p = (t - 5.8) / 5.4;
    const sr = speedRamp(p);
    const e = easeInOutCubic(p);

    const roll =
      p < 0.55
        ? lerp(-0.13, -0.04, easeInOutCubic(p / 0.55))
        : lerp(-0.04, 0.09, easeInOutCubic((p - 0.55) / 0.45));

    const leap = lerp(0.1, 1.0, sr);
    const deerWorldX = lerp(ENTITY_STATIONS.reindeerStart.x, ENTITY_STATIONS.reindeerEnd.x, leap);
    const deerWorldY =
      lerp(ENTITY_STATIONS.reindeerStart.y, ENTITY_STATIONS.reindeerEnd.y, leap) +
      Math.sin(leap * Math.PI) * 1.1;
    const deerWorldZ = lerp(ENTITY_STATIONS.reindeerStart.z, ENTITY_STATIONS.reindeerEnd.z, leap);

    return {
      targetX: deerWorldX - 0.15,
      targetY: deerWorldY + 0.95,
      targetZ: deerWorldZ,
      camX: 0,
      camY: 0,
      camD: lerp(13.0, 10.6, Math.sin(p * Math.PI)),
      cameraYaw: lerp(-0.48, 0.44, sr),
      liveYawBlend: 0,
      pitch: lerp(0.2, 0.09, e),
      roll,
      zoom: lerp(0.82, 0.96, Math.sin(p * Math.PI)),
      voidBlackout: lerp(0.36, 0.14, e),
      sparkAlpha: 0,
      sparkFocus: 1,
      shockwaveProgress: 0,
      whipStreak: 0,
      fpvWarp: Math.max(0, 0.34 * Math.cos(p * Math.PI * 2)),
      snowflakeAlpha: 0.3,
      snowflakeReveal: 1,
      reindeerAlpha: 1,
      reindeerReveal: 1,
      reindeerLeap: leap,
      bellsAlpha: 0,
      bellsReveal: 0,
      ornamentsAlpha: 0,
      ornamentsReveal: 0,
      sleighAlpha: 0,
      sleighReveal: 0,
      sleighFlyProgress: 0,
      thrownStarProgress: 0,
      groundImpactProgress: 0,
      entityMorphProgress: 0,
      treeReveal: 0,
      garlandProgress: 0,
      giftsAlpha: 0,
      starGatherProgress: 0,
      starReveal: 0,
      greetingAlpha: 0,
      uiAlpha: 0,
      snowIntensity: lerp(0.62, 0.88, e),
      bokehIntensity: lerp(0.52, 0.25, e),
      vignetteStrength: 0.6,
      letterboxRatio,
      actIndex: 2,
      transitionGlow,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // STAGE 4 (11.2s -> 15.2s): Whip-Pan Right -> Wide-Angle Close-Up + Parallax Orbital Push-In on Bells
  // =========================================================================
  if (t < 15.2) {
    const whipDur = 0.72;
    const isWhip = t < 11.2 + whipDur;
    const whipP = clamp01((t - 11.2) / whipDur);
    const whipE = easeInOutCubic(whipP);
    const orbitP = clamp01((t - (11.2 + whipDur)) / (4.0 - whipDur));
    const orbitE = easeInOutCubic(orbitP);

    const whipStreak = isWhip ? Math.sin(whipP * Math.PI) * 1.0 : 0;

    const targetX = lerp(ENTITY_STATIONS.reindeerEnd.x - 0.15, ENTITY_STATIONS.bells.x, whipE);
    const targetY = lerp(ENTITY_STATIONS.reindeerEnd.y + 0.95, ENTITY_STATIONS.bells.y, whipE);
    const targetZ = lerp(ENTITY_STATIONS.reindeerEnd.z, ENTITY_STATIONS.bells.z, whipE);

    const camD = isWhip ? lerp(13.0, 13.4, whipE) : lerp(13.4, 9.2, orbitE);
    const zoom = isWhip ? lerp(0.82, 0.7, whipE) : lerp(0.7, 0.78, orbitE);
    const cameraYaw = isWhip ? lerp(0.44, 0.35, whipE) : lerp(0.35, 1.48, orbitE);
    const camY = isWhip ? lerp(0, -0.3, whipE) : lerp(-0.3, 0.4, orbitE);
    const pitch = isWhip ? lerp(0.09, 0.08, whipE) : lerp(0.08, -0.06, orbitE);
    const roll = isWhip ? lerp(0.09, 0.06, whipE) : lerp(0.06, -0.08, orbitE);

    return {
      targetX,
      targetY,
      targetZ,
      camX: 0,
      camY,
      camD,
      cameraYaw,
      liveYawBlend: 0,
      pitch,
      roll,
      zoom,
      voidBlackout: lerp(0.14, 0.0, easeOutQuart(clamp01((t - 11.2) / 1.6))),
      sparkAlpha: 0,
      sparkFocus: 1,
      shockwaveProgress: 0,
      whipStreak,
      fpvWarp: isWhip ? Math.sin(whipP * Math.PI) * 0.62 : 0.08,
      snowflakeAlpha: 0.25,
      snowflakeReveal: 1,
      reindeerAlpha: 0.4,
      reindeerReveal: 1,
      reindeerLeap: 1.0,
      bellsAlpha: easeOutQuart(clamp01((t - 11.35) / 0.6)),
      bellsReveal: easeOutQuart(clamp01((t - 11.35) / 0.95)),
      ornamentsAlpha: easeOutQuart(clamp01((t - 11.55) / 0.7)),
      ornamentsReveal: easeOutQuart(clamp01((t - 11.55) / 1.0)),
      sleighAlpha: 0,
      sleighReveal: 0,
      sleighFlyProgress: 0,
      thrownStarProgress: 0,
      groundImpactProgress: 0,
      entityMorphProgress: 0,
      treeReveal: 0,
      garlandProgress: 0,
      giftsAlpha: 0,
      starGatherProgress: 0,
      starReveal: 0,
      greetingAlpha: 0,
      uiAlpha: 0,
      snowIntensity: lerp(0.88, 1.0, whipE),
      bokehIntensity: lerp(0.25, 0.12, orbitE),
      vignetteStrength: 0.58,
      letterboxRatio,
      actIndex: 2,
      transitionGlow,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // STAGE 5A (15.2s -> 19.2s): High-Sky Hero Tracking on Santa Claus & Starlight Sleigh!
  // =========================================================================
  if (t < 19.2) {
    const whipDur = 0.78;
    const isWhip = t < 15.2 + whipDur;
    const whipP = clamp01((t - 15.2) / whipDur);
    const whipE = easeInOutCubic(whipP);
    const trackP = clamp01((t - (15.2 + whipDur)) / (4.0 - whipDur));
    const trackE = easeInOutCubic(trackP);

    const whipStreak = isWhip ? -Math.sin(whipP * Math.PI) * 0.88 : 0;

    // Santa's sleigh glides smoothly across the high starry sky (flyProgress: 0.0 -> 0.72 right up to star throw!)
    const sleighFly = lerp(0.0, 0.72, easeInOutCubic(clamp01((t - 15.45) / 3.75)));
    const sx = lerp(ENTITY_STATIONS.sleighStart.x, ENTITY_STATIONS.sleighEnd.x, sleighFly);
    const sy =
      lerp(ENTITY_STATIONS.sleighStart.y, ENTITY_STATIONS.sleighEnd.y, sleighFly) +
      Math.sin(sleighFly * Math.PI) * 1.1;
    const sz = lerp(ENTITY_STATIONS.sleighStart.z, ENTITY_STATIONS.sleighEnd.z, sleighFly);

    // Aim strictly at Santa & Sleigh's visual centroid (y + 0.75) with camX=0, camY=0 -> DEAD CENTER!
    const targetX = lerp(ENTITY_STATIONS.bells.x, sx, whipE);
    const targetY = lerp(ENTITY_STATIONS.bells.y, sy + 0.75, whipE);
    const targetZ = lerp(ENTITY_STATIONS.bells.z, sz, whipE);

    const camD = isWhip ? lerp(9.2, 13.8, whipE) : lerp(13.8, 11.4, Math.sin(trackP * Math.PI));
    const cameraYaw = isWhip ? lerp(1.48, -0.32, whipE) : lerp(-0.32, 0.28, trackE);
    const pitch = isWhip ? lerp(-0.06, 0.18, whipE) : lerp(0.18, 0.08, trackE);
    const roll = isWhip ? lerp(-0.08, -0.1, whipE) : lerp(-0.1, 0.07, trackE);

    return {
      targetX,
      targetY,
      targetZ,
      camX: 0,
      camY: lerp(0.4, 0, whipE),
      camD,
      cameraYaw,
      liveYawBlend: 0,
      pitch,
      roll,
      zoom: isWhip ? lerp(0.78, 0.88, whipE) : lerp(0.88, 0.96, trackE),
      voidBlackout: 0,
      sparkAlpha: 0,
      sparkFocus: 1,
      shockwaveProgress: 0,
      whipStreak,
      fpvWarp: isWhip ? Math.sin(whipP * Math.PI) * 0.65 : 0.14,
      snowflakeAlpha: 0.2,
      snowflakeReveal: 1,
      reindeerAlpha: 0.35,
      reindeerReveal: 1,
      reindeerLeap: 1.0,
      bellsAlpha: lerp(1.0, 0.4, whipE),
      bellsReveal: 1,
      ornamentsAlpha: lerp(1.0, 0.4, whipE),
      ornamentsReveal: 1,
      sleighAlpha: easeOutQuart(clamp01((t - 15.35) / 0.65)),
      sleighReveal: easeOutQuart(clamp01((t - 15.35) / 1.05)),
      sleighFlyProgress: sleighFly,
      thrownStarProgress: 0,
      groundImpactProgress: 0,
      entityMorphProgress: 0,
      treeReveal: 0,
      garlandProgress: 0,
      giftsAlpha: 0,
      starGatherProgress: 0,
      starReveal: 0,
      greetingAlpha: 0,
      uiAlpha: 0,
      snowIntensity: 1.0,
      bokehIntensity: 0.2,
      vignetteStrength: 0.58,
      letterboxRatio,
      actIndex: 3,
      transitionGlow,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // STAGE 5B (19.2s -> 21.8s): SANTA THROWS THE MAGIC STAR -> FPV CHASE DIVE TO THE GROUND!
  // =========================================================================
  if (t < 21.8) {
    const p = (t - 19.2) / 2.6;
    const e = easeInOutCubic(p);

    // Santa's sleigh continues gliding away smoothly across the upper right sky
    const sleighFly = lerp(0.72, 1.05, e);
    const sleighFade = 1 - easeInOutCubic(clamp01((p - 0.35) / 0.65));

    // Exact 3D parabolic star position — camera locks onto the falling Magic Star and dives with it!
    const starPos = evaluateThrownStarPosition(p);
    // Smooth handoff from sleigh centroid (p = 0) straight onto the blazing falling star!
    const lockStar = easeOutQuart(clamp01(p / 0.22));
    const startSx = lerp(ENTITY_STATIONS.sleighStart.x, ENTITY_STATIONS.sleighEnd.x, 0.72);
    const startSy =
      lerp(ENTITY_STATIONS.sleighStart.y, ENTITY_STATIONS.sleighEnd.y, 0.72) +
      Math.sin(0.72 * Math.PI) * 1.1 +
      0.75;
    const startSz = lerp(ENTITY_STATIONS.sleighStart.z, ENTITY_STATIONS.sleighEnd.z, 0.72);

    const targetX = lerp(startSx, starPos.x, lockStar);
    const targetY = lerp(startSy, starPos.y, lockStar);
    const targetZ = lerp(startSz, starPos.z, lockStar);

    return {
      targetX,
      targetY,
      targetZ,
      camX: 0,
      camY: lerp(0, 0.8, e), // Slightly above the falling star diving down toward the ground!
      camD: lerp(13.8, 15.2, e),
      cameraYaw: lerp(0.28, 0.92, e),
      liveYawBlend: 0,
      pitch: lerp(0.08, -0.16, e), // Tilts smoothly downward following the star's plunge!
      roll: lerp(0.07, 0.16, Math.sin(p * Math.PI)), // Dynamic FPV banking dive!
      zoom: lerp(0.96, 0.82, Math.sin(p * Math.PI * 0.8)),
      voidBlackout: 0,
      sparkAlpha: 0,
      sparkFocus: 1,
      shockwaveProgress: 0,
      whipStreak: 0,
      fpvWarp: Math.sin(p * Math.PI) * 0.95,
      snowflakeAlpha: 0.25 * (1 - p * 0.5),
      snowflakeReveal: 1,
      reindeerAlpha: 0.35 * (1 - p * 0.5),
      reindeerReveal: 1,
      reindeerLeap: 1.0,
      bellsAlpha: 0.4 * (1 - p * 0.5),
      bellsReveal: 1,
      ornamentsAlpha: 0.4 * (1 - p * 0.5),
      ornamentsReveal: 1,
      sleighAlpha: sleighFade,
      sleighReveal: 1,
      sleighFlyProgress: sleighFly,
      thrownStarProgress: p,
      groundImpactProgress: 0,
      entityMorphProgress: 0,
      treeReveal: 0,
      garlandProgress: 0,
      giftsAlpha: 0,
      starGatherProgress: 0,
      starReveal: 0,
      greetingAlpha: 0,
      uiAlpha: 0,
      snowIntensity: 1.0,
      bokehIntensity: lerp(0.2, 0.48, e),
      vignetteStrength: 0.6,
      letterboxRatio,
      actIndex: 3,
      transitionGlow,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // STAGE 6A (21.8s -> 24.2s): STAR GROUND IMPACT -> 3D GIFTS APPEAR -> LOW-ANGLE BASE & TRUNK REVEAL!
  // =========================================================================
  if (t < 24.2) {
    const p = (t - 21.8) / 2.4;
    const e = easeInOutCubic(p);

    const groundImpactProgress = clamp01((t - 21.8) / 1.65);
    // All distant sculptures converge smoothly down into the blooming base & lower boughs (万象归树)
    const entityMorphProgress = easeInOutCubic(clamp01((t - 21.8) / 2.2));
    const entityFade = 1 - easeInOutCubic(clamp01((t - 23.25) / 0.9));

    // Smoothly transition pivot from (0, -9.5, 0) to (0, 0, 0) while keeping camY low at the base!
    const targetY = lerp(ENTITY_STATIONS.groundImpact.y, 0, e);
    const camY = lerp(0.8, -6.2, e); // Visual camera glides from base-level (-8.7) up to lower trunk (-6.2)!

    return {
      targetX: 0,
      targetY,
      targetZ: 0,
      camX: lerp(0, 0.6, Math.sin(p * Math.PI)),
      camY,
      camD: lerp(15.2, 16.0, e),
      cameraYaw: lerp(0.92, 1.55, e),
      liveYawBlend: 0,
      pitch: lerp(-0.16, -0.14, e),
      roll: lerp(0, -0.04, e),
      zoom: lerp(0.88, 1.0, e),
      voidBlackout: 0,
      sparkAlpha: 0,
      sparkFocus: 1,
      shockwaveProgress: 0,
      whipStreak: 0,
      fpvWarp: 0,
      snowflakeAlpha: 0.25 * entityFade,
      snowflakeReveal: 1,
      reindeerAlpha: 0.35 * entityFade,
      reindeerReveal: 1,
      reindeerLeap: 1.0,
      bellsAlpha: 0.4 * entityFade,
      bellsReveal: 1,
      ornamentsAlpha: 0.4 * entityFade,
      ornamentsReveal: 1,
      sleighAlpha: 0,
      sleighReveal: 0,
      sleighFlyProgress: 1.05,
      thrownStarProgress: 0,
      groundImpactProgress,
      entityMorphProgress,
      // Gifts bloom FIRST right at impact, then the tree trunk & lower emerald boughs ignite upward!
      giftsAlpha: easeOutQuart(clamp01(p / 0.55)),
      treeReveal: lerp(0.0, 0.38, easeInOutCubic(clamp01((p - 0.14) / 0.86))),
      garlandProgress: lerp(0.0, 0.18, easeInOutCubic(clamp01((p - 0.32) / 0.68))),
      starGatherProgress: 0,
      starReveal: 0,
      greetingAlpha: 0,
      uiAlpha: 0,
      snowIntensity: 1.0,
      bokehIntensity: lerp(0.48, 0.18, e),
      vignetteStrength: 0.58,
      letterboxRatio,
      actIndex: 4,
      transitionGlow,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // STAGE 6B (24.2s -> 27.0s): SPIRAL CLIMB UP FROM TRUNK TO UPPER BOUGHS + HITCHCOCK DOLLY-ZOOM!
  // =========================================================================
  if (t < 27.0) {
    const p = (t - 24.2) / 2.8;
    const e = easeInOutCubic(p);

    // True Inverse Hitchcock Dolly-Zoom mid-climb as the tree rises majestically!
    const vertigoBell = Math.sin(p * Math.PI);
    const vertigoCurve = vertigoBell * vertigoBell * (3 - 2 * vertigoBell);
    const baseCamD = lerp(16.0, 14.4, e);
    const camD = baseCamD + 9.2 * vertigoCurve;
    const zoom = camD / baseCamD;

    return {
      targetX: 0,
      targetY: 0,
      targetZ: 0,
      camX: 0,
      // Smooth continuous climb from lower trunk (-6.2) up along the emerald boughs (+3.8)!
      camY: lerp(-6.2, 3.8, e),
      camD,
      cameraYaw: lerp(1.55, 3.15, e), // Sweeping +1.60 rad spiral ascent!
      liveYawBlend: 0,
      pitch: lerp(-0.14, 0.16, e),
      roll: lerp(-0.04, 0.03, e),
      zoom,
      voidBlackout: 0,
      sparkAlpha: 0,
      sparkFocus: 1,
      shockwaveProgress: 0,
      whipStreak: 0,
      fpvWarp: 0.18 * vertigoCurve,
      snowflakeAlpha: 0,
      snowflakeReveal: 0,
      reindeerAlpha: 0,
      reindeerReveal: 0,
      reindeerLeap: 1,
      bellsAlpha: 0,
      bellsReveal: 0,
      ornamentsAlpha: 0,
      ornamentsReveal: 0,
      sleighAlpha: 0,
      sleighReveal: 0,
      sleighFlyProgress: 1.05,
      thrownStarProgress: 0,
      groundImpactProgress: 0,
      entityMorphProgress: 1,
      giftsAlpha: 1,
      treeReveal: lerp(0.38, 0.94, e),
      garlandProgress: lerp(0.18, 0.92, e),
      starGatherProgress: 0,
      starReveal: 0,
      greetingAlpha: 0,
      uiAlpha: 0,
      snowIntensity: 1.0,
      bokehIntensity: lerp(0.18, 0.0, e),
      vignetteStrength: 0.55,
      letterboxRatio,
      actIndex: 4,
      transitionGlow: 0,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // STAGE 7 (27.0s -> 29.8s): SPIRAL ORBITAL PUSH-IN TO TREETOP APEX & 3D STAR IGNITION!
  // =========================================================================
  if (t < 29.8) {
    const p = (t - 27.0) / 2.8;
    const e = easeInOutCubic(p);

    const starGatherProgress = clamp01((t - 27.05) / 0.8);
    const starReveal = easeOutQuart(clamp01((t - 27.72) / 1.7));

    return {
      targetX: 0,
      targetY: 0,
      targetZ: 0,
      camX: 0,
      camY: lerp(3.8, 6.95, e),
      camD: lerp(14.4, 11.4, e),
      cameraYaw: lerp(3.15, 4.35, e),
      liveYawBlend: 0,
      pitch: lerp(0.16, 0.14, e),
      roll: lerp(0.03, 0.0, e),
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
      sleighAlpha: 0,
      sleighReveal: 0,
      sleighFlyProgress: 1.05,
      thrownStarProgress: 0,
      groundImpactProgress: 0,
      entityMorphProgress: 1,
      giftsAlpha: 1,
      treeReveal: lerp(0.94, 1.0, clamp01(p / 0.32)),
      garlandProgress: lerp(0.92, 1.0, clamp01(p / 0.4)),
      starGatherProgress,
      starReveal,
      greetingAlpha: 0,
      uiAlpha: 0,
      snowIntensity: 1.0,
      bokehIntensity: 0,
      vignetteStrength: 0.52,
      letterboxRatio,
      actIndex: 4,
      transitionGlow: 0,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // STAGE 8 (29.8s -> 34.5s): GRAND CRANE PULL-BACK -> EXACT C1 SEAMLESS HANDOFF!
  // =========================================================================
  const p = (t - 29.8) / 4.7;
  const e = easeInOutQuart(p); // Derivative at p = 1 is strictly 0 (zero snap, zero brake!)

  return {
    targetX: 0,
    targetY: 0,
    targetZ: 0,
    camX: 0,
    camY: lerp(6.95, CAM_Y, e),
    camD: lerp(11.4, CAM_D, e),
    cameraYaw: 4.35,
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
    sleighAlpha: 0,
    sleighReveal: 0,
    sleighFlyProgress: 1.05,
    thrownStarProgress: 0,
    groundImpactProgress: 0,
    entityMorphProgress: 1,
    giftsAlpha: 1,
    treeReveal: 1,
    garlandProgress: 1,
    starGatherProgress: 1,
    starReveal: 1,
    greetingAlpha: easeInOutCubic(clamp01((t - 31.9) / 2.2)),
    uiAlpha: easeOutQuart(clamp01((t - 33.5) / 1.0)),
    snowIntensity: 1.0,
    bokehIntensity: 0,
    vignetteStrength: 0.52 * (1 - e),
    letterboxRatio,
    actIndex: 5,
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
    sleighAlpha: from.sleighAlpha * entityFade,
    sleighReveal: from.sleighReveal,
    sleighFlyProgress: from.sleighFlyProgress,
    thrownStarProgress: 0,
    groundImpactProgress: 0,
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
