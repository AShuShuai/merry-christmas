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
  /** 0 during Stages 1-7, smoothly eases 0 -> 1 via easeInOutQuart in Stage 8 for exact C1 handoff */
  liveYawBlend: number;
  /** Camera pitch tilt in radians (0 at rest) */
  pitch: number;
  /** Cinema gimbal / Dutch-angle / Barrel-Roll / FPV banking roll in radians (0 at rest) */
  roll: number;
  /** Focal zoom multiplier (<1 wide-angle, >1 telephoto / Dolly-Zoom; 1 at rest) */
  zoom: number;

  /** Background blackout intensity: 1.0 = total pitch-black void (#000), 0.0 = full starry night */
  voidBlackout: number;
  sparkAlpha: number;
  sparkFocus: number;
  shockwaveProgress: number;

  /** Dynamic cinema transition VFX cues */
  whipStreak: number;
  fpvWarp: number;
  /** Warm organic anamorphic film light-leak sweep during Stag -> Bells Barrel-Roll Match-Cut (0..1) */
  filmLightLeak: number;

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
  sleighAlpha: number;
  sleighReveal: number;
  sleighFlyProgress: number;
  /** Multicolor Magic Star thrown by Santa down to the snowy ground (0..1) */
  thrownStarProgress: number;
  /** Multicolor starburst puff explosion at (0, -9.5, 0) spawning 3D gifts (0..1) */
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

  actIndex: number;
  transitionGlow: number;
  subtitle: CinematicSubtitleState | null;
  isComplete: boolean;
}

export const CINEMATIC_INTRO_DURATION = 27.9;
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
 * Exact 3D world position of the Multicolor Magic Star thrown by Santa Claus at p in [0, 1].
 * Launches directly from Santa's raised hand on the sleigh and arcs cleanly down to (0, -9.5, 0).
 */
export function evaluateThrownStarPosition(p: number): { x: number; y: number; z: number } {
  const u = clamp01(p);
  const launchFly = 0.72;
  const sx = lerp(ENTITY_STATIONS.sleighStart.x, ENTITY_STATIONS.sleighEnd.x, launchFly) + 2.28;
  const sy =
    lerp(ENTITY_STATIONS.sleighStart.y, ENTITY_STATIONS.sleighEnd.y, launchFly) +
    Math.sin(launchFly * Math.PI) * 1.1 +
    2.58;
  const sz = lerp(ENTITY_STATIONS.sleighStart.z, ENTITY_STATIONS.sleighEnd.z, launchFly) + 0.44;

  const ex = ENTITY_STATIONS.groundImpact.x;
  const ey = ENTITY_STATIONS.groundImpact.y;
  const ez = ENTITY_STATIONS.groundImpact.z;

  const arcEase = u * u * (1.88 - 0.88 * u);
  const tossLift = Math.sin(u * Math.PI) * 3.5 * (1 - u * 0.45);
  const lateralArc = Math.sin(u * Math.PI) * 2.2;

  return {
    x: lerp(sx, ex, u) + lateralArc,
    y: lerp(sy, ey, arcEase) + tossLift,
    z: lerp(sz, ez, u) + Math.sin(u * Math.PI) * 2.0,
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
    filmLightLeak: 0,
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
    filmLightLeak: 0,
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
 * Deterministic 8-Stage High-Energy Fairy-Tale Cinema Film (27.9s total):
 * - Stage 1  (0.0  -> 3.8s): Total Void -> Rack-Focus Spark -> Giant 3D Crystal Snowflake Portal
 * - Stage 2  (3.8  -> 5.5s): FPV Fly-Through right through Snowflake Portal + Whip-Pan Left
 * - Stage 3  (5.5  -> 10.6s): Centered Low-Angle Hero Tracking + Speed-Ramp + 3D Orbit on Realistic Celestial Stag
 * - Stage 3T (10.6 -> 11.75s): FILM TRANSITION — Antler Push-Through Match-Cut + Barrel-Roll Corkscrew + Anamorphic Light-Leak!
 * - Stage 4  (11.75-> 15.1s): Wide-Angle Close-Up + Parallax Orbital Push-In on Twin Bells & Mini-Gifts
 * - Stage 5A (15.1 -> 18.9s): High-Sky Hero Tracking on Realistic 3D Santa Claus & Starlight Sleigh
 * - Stage 5B (18.9 -> 20.6s): Santa throws Multicolor Magic Star -> Fast FPV Chase Dive to Snowy Ground
 * - Stage 6A (20.6 -> 22.05s): Multicolor Starburst PUFF Explosion -> 3D Gifts POP! -> Glowing Trunk Base Reveal
 * - Stage 6B (22.05-> 23.75s): Fast Energetic Spiral Climb up Trunk & Boughs + Hitchcock Dolly-Zoom
 * - Stage 7  (23.75-> 25.25s): Snappy Push-In to Treetop Apex -> 3D Volumetric Star Ignition
 * - Stage 8  (25.25-> 27.9s): Crisp Grand Crane Pull-Back -> Exact C1 Seamless Handoff onto Live Tree
 */
export function evaluateCinematicIntro(elapsedSec: number): CinematicIntroFrame {
  if (elapsedSec >= CINEMATIC_INTRO_DURATION) {
    return getRestingIntroFrame();
  }

  const t = Math.max(0, elapsedSec);

  // Smooth 2.39:1 black cinema letterbox bars
  const letterboxIn = easeOutQuart(clamp01(t / 0.85));
  const letterboxOut = 1 - easeInOutCubic(clamp01((t - 26.1) / 1.4));
  const letterboxRatio = letterboxIn * letterboxOut;

  // Bilingual Chinese + Italian fairy-tale subtitles
  const subtitle =
    evalSubtitleWindow(
      t,
      0.42,
      3.55,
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
      5.85,
      10.35,
      0.7,
      0.55,
      2,
      '万千星尘，为你织就今夜的童话',
      'Mille stelle si intrecciano per tessere la tua favola',
      'gold-sweep',
      'lower'
    ) ??
    evalSubtitleWindow(
      t,
      15.45,
      20.15,
      0.7,
      0.55,
      3,
      '圣诞老人划过夜空，为你抛下愿望之星',
      'Babbo Natale solca il cielo e lascia cadere la tua stella',
      'gold-sweep',
      'lower'
    ) ??
    evalSubtitleWindow(
      t,
      21.15,
      24.95,
      0.55,
      0.5,
      4,
      '所有奇迹汇成这棵树，而你是唯一的星光',
      'Ogni meraviglia vive in questo albero — e tu ne sei la luce',
      'poetic-rise',
      'lower'
    ) ??
    evalSubtitleWindow(
      t,
      25.55,
      27.45,
      0.45,
      0.55,
      5,
      '圣诞快乐，我的女孩',
      'Buon Natale, amore mio',
      'poetic-rise',
      'top'
    );

  // Optical bloom accents on void shockwave & multicolor ground puff explosion
  let transitionGlow = 0;
  if (t > 2.05 && t < 2.95) {
    transitionGlow = Math.sin(clamp01((t - 2.05) / 0.9) * Math.PI) * 0.42;
  } else if (t > 20.42 && t < 21.35) {
    // Bright magical PUFF flash at the exact instant the multicolor star detonates!
    const u = clamp01((t - 20.42) / 0.93);
    transitionGlow = u < 0.25 ? (u / 0.25) * 0.85 : Math.pow(1 - (u - 0.25) / 0.75, 1.8) * 0.85;
  }

  // =========================================================================
  // STAGE 1 (0.0s -> 3.8s): Total Void -> Rack-Focus Spark -> Snowflake Portal Reveal
  // =========================================================================
  if (t < 3.8) {
    const p = t / 3.8;
    const e = easeInOutCubic(p);

    const sparkFocus = easeInOutCubic(clamp01(t / 2.0));
    const shockwaveProgress = clamp01((t - 2.1) / 1.7);
    const sparkAlpha = 1 - easeInOutCubic(clamp01((t - 3.2) / 0.58));
    const voidBlackout = lerp(1.0, 0.52, easeInOutCubic(clamp01((t - 2.1) / 1.7)));
    const snowflakeReveal = easeOutQuart(clamp01((t - 2.35) / 1.35));
    const snowflakeAlpha = easeOutQuart(clamp01((t - 2.35) / 0.65));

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
      filmLightLeak: 0,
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
      snowIntensity: lerp(0, 0.32, easeOutQuart(clamp01((t - 2.35) / 1.45))),
      bokehIntensity: lerp(0, 0.28, easeOutQuart(clamp01((t - 2.45) / 1.35))),
      vignetteStrength: lerp(0.86, 0.68, e),
      letterboxRatio,
      actIndex: 1,
      transitionGlow,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // STAGE 2 (3.8s -> 5.5s): FPV Fly-Through Giant Snowflake Portal + Whip-Pan Left to Stag
  // =========================================================================
  if (t < 5.5) {
    const p = (t - 3.8) / 1.7;
    const e = easeInOutCubic(p);
    const whipP = clamp01((t - 4.78) / 0.72);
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
      filmLightLeak: 0,
      snowflakeAlpha: lerp(1.0, 0.55, whipE),
      snowflakeReveal: 1,
      reindeerAlpha: easeOutQuart(clamp01((t - 4.6) / 0.55)),
      reindeerReveal: easeOutQuart(clamp01((t - 4.6) / 0.9)),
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
  // STAGE 3 (5.5s -> 10.6s): CENTERED Low-Angle Hero Tracking + Speed-Ramp + 3D Orbit on Realistic Stag
  // =========================================================================
  if (t < 10.6) {
    const p = (t - 5.5) / 5.1;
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
      filmLightLeak: 0,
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
  // STAGE 3T (10.6s -> 11.75s): HOLLYWOOD FILM TRANSITION (Stag -> Bells)!
  //   Phase A (10.6 -> 11.05): Push-Through Antler Crown Match-Cut (camD punches 13 -> 5.6, zoom -> 1.24)
  //   Phase B (11.05-> 11.75): Barrel-Roll Corkscrew (roll -> +1.55 -> +0.06) + Film Light-Leak + Crash-Zoom Reveal!
  // =========================================================================
  if (t < 11.75) {
    const pushEnd = 11.05;
    const isPush = t < pushEnd;
    const pA = clamp01((t - 10.6) / 0.45);
    const eA = easeInOutCubic(pA);
    const pB = clamp01((t - pushEnd) / 0.7);
    const eB = easeInOutCubic(pB);

    const deerX = ENTITY_STATIONS.reindeerEnd.x - 0.15;
    const deerY = ENTITY_STATIONS.reindeerEnd.y + 0.95;
    const deerZ = ENTITY_STATIONS.reindeerEnd.z;

    // Phase A dives right into the Stag's radiant golden antler crown (+1.8, +2.6); Phase B corkscrews straight to Bells!
    const targetX = isPush ? lerp(deerX, deerX + 1.6, eA) : lerp(deerX + 1.6, ENTITY_STATIONS.bells.x, eB);
    const targetY = isPush ? lerp(deerY, deerY + 2.1, eA) : lerp(deerY + 2.1, ENTITY_STATIONS.bells.y, eB);
    const targetZ = isPush ? lerp(deerZ, deerZ - 0.8, eA) : lerp(deerZ - 0.8, ENTITY_STATIONS.bells.z, eB);

    const camD = isPush ? lerp(13.0, 5.6, eA) : lerp(5.6, 13.4, easeOutQuart(pB));
    const zoom = isPush ? lerp(0.82, 1.28, eA) : lerp(1.28, 0.68, easeOutQuart(pB));
    const cameraYaw = isPush ? lerp(0.44, 0.68, eA) : lerp(0.68, 0.35, eB);
    const pitch = isPush ? lerp(0.09, -0.06, eA) : lerp(-0.06, 0.08, eB);
    // Cinema Barrel-Roll Corkscrew swooping into the Bells reveal!
    const roll = isPush
      ? lerp(0.09, 0.42, eA)
      : lerp(0.42, 0.06, eB) + Math.sin(pB * Math.PI) * 1.18;

    const filmLightLeak = Math.sin(clamp01((t - 10.75) / 0.88) * Math.PI);
    const whipStreak = isPush ? 0 : Math.sin(pB * Math.PI) * 1.0;
    const fpvWarp = isPush ? pA * 0.88 : Math.sin(pB * Math.PI) * 1.0;

    return {
      targetX,
      targetY,
      targetZ,
      camX: 0,
      camY: isPush ? 0 : lerp(0, -0.3, eB),
      camD,
      cameraYaw,
      liveYawBlend: 0,
      pitch,
      roll,
      zoom,
      voidBlackout: lerp(0.14, 0.0, clamp01((t - 10.6) / 0.9)),
      sparkAlpha: 0,
      sparkFocus: 1,
      shockwaveProgress: 0,
      whipStreak,
      fpvWarp,
      filmLightLeak,
      snowflakeAlpha: 0.25,
      snowflakeReveal: 1,
      reindeerAlpha: isPush ? 1 : lerp(1, 0.35, eB),
      reindeerReveal: 1,
      reindeerLeap: 1.0,
      bellsAlpha: isPush ? 0 : easeOutQuart(clamp01(pB / 0.65)),
      bellsReveal: isPush ? 0 : easeOutQuart(clamp01(pB / 0.85)),
      ornamentsAlpha: isPush ? 0 : easeOutQuart(clamp01((pB - 0.15) / 0.7)),
      ornamentsReveal: isPush ? 0 : easeOutQuart(clamp01((pB - 0.15) / 0.85)),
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
      snowIntensity: lerp(0.88, 1.0, clamp01((t - 10.6) / 0.9)),
      bokehIntensity: isPush ? lerp(0.25, 0.85, eA) : lerp(0.85, 0.2, eB),
      vignetteStrength: 0.6,
      letterboxRatio,
      actIndex: 2,
      transitionGlow,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // STAGE 4 (11.75s -> 15.1s): Wide-Angle Close-Up + Parallax Orbital Push-In on Twin Bells & Ornaments
  // =========================================================================
  if (t < 15.1) {
    const orbitP = (t - 11.75) / 3.35;
    const orbitE = easeInOutCubic(orbitP);

    return {
      targetX: ENTITY_STATIONS.bells.x,
      targetY: ENTITY_STATIONS.bells.y,
      targetZ: ENTITY_STATIONS.bells.z,
      camX: 0,
      camY: lerp(-0.3, 0.4, orbitE),
      camD: lerp(13.4, 9.0, orbitE),
      cameraYaw: lerp(0.35, 1.52, orbitE),
      liveYawBlend: 0,
      pitch: lerp(0.08, -0.06, orbitE),
      roll: lerp(0.06, -0.08, orbitE),
      zoom: lerp(0.68, 0.78, orbitE),
      voidBlackout: 0,
      sparkAlpha: 0,
      sparkFocus: 1,
      shockwaveProgress: 0,
      whipStreak: 0,
      fpvWarp: 0.08,
      filmLightLeak: 0,
      snowflakeAlpha: 0.25,
      snowflakeReveal: 1,
      reindeerAlpha: 0.35,
      reindeerReveal: 1,
      reindeerLeap: 1.0,
      bellsAlpha: 1,
      bellsReveal: 1,
      ornamentsAlpha: 1,
      ornamentsReveal: 1,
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
      snowIntensity: 1.0,
      bokehIntensity: lerp(0.2, 0.12, orbitE),
      vignetteStrength: 0.58,
      letterboxRatio,
      actIndex: 2,
      transitionGlow,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // STAGE 5A (15.1s -> 18.9s): High-Sky Hero Tracking on Realistic 3D Santa Claus & Starlight Sleigh!
  // =========================================================================
  if (t < 18.9) {
    const whipDur = 0.72;
    const isWhip = t < 15.1 + whipDur;
    const whipP = clamp01((t - 15.1) / whipDur);
    const whipE = easeInOutCubic(whipP);
    const trackP = clamp01((t - (15.1 + whipDur)) / (3.8 - whipDur));
    const trackE = easeInOutCubic(trackP);

    const whipStreak = isWhip ? -Math.sin(whipP * Math.PI) * 0.9 : 0;

    const sleighFly = lerp(0.0, 0.72, easeInOutCubic(clamp01((t - 15.3) / 3.6)));
    const sx = lerp(ENTITY_STATIONS.sleighStart.x, ENTITY_STATIONS.sleighEnd.x, sleighFly);
    const sy =
      lerp(ENTITY_STATIONS.sleighStart.y, ENTITY_STATIONS.sleighEnd.y, sleighFly) +
      Math.sin(sleighFly * Math.PI) * 1.1;
    const sz = lerp(ENTITY_STATIONS.sleighStart.z, ENTITY_STATIONS.sleighEnd.z, sleighFly);

    const targetX = lerp(ENTITY_STATIONS.bells.x, sx, whipE);
    const targetY = lerp(ENTITY_STATIONS.bells.y, sy + 0.85, whipE);
    const targetZ = lerp(ENTITY_STATIONS.bells.z, sz, whipE);

    const camD = isWhip ? lerp(9.0, 13.4, whipE) : lerp(13.4, 10.6, Math.sin(trackP * Math.PI));
    const cameraYaw = isWhip ? lerp(1.52, -0.34, whipE) : lerp(-0.34, 0.3, trackE);
    const pitch = isWhip ? lerp(-0.06, 0.16, whipE) : lerp(0.16, 0.08, trackE);
    const roll = isWhip ? lerp(-0.08, -0.09, whipE) : lerp(-0.09, 0.07, trackE);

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
      zoom: isWhip ? lerp(0.78, 0.88, whipE) : lerp(0.88, 0.98, trackE),
      voidBlackout: 0,
      sparkAlpha: 0,
      sparkFocus: 1,
      shockwaveProgress: 0,
      whipStreak,
      fpvWarp: isWhip ? Math.sin(whipP * Math.PI) * 0.65 : 0.12,
      filmLightLeak: isWhip ? Math.sin(whipP * Math.PI) * 0.45 : 0,
      snowflakeAlpha: 0.2,
      snowflakeReveal: 1,
      reindeerAlpha: 0.35,
      reindeerReveal: 1,
      reindeerLeap: 1.0,
      bellsAlpha: lerp(1.0, 0.35, whipE),
      bellsReveal: 1,
      ornamentsAlpha: lerp(1.0, 0.35, whipE),
      ornamentsReveal: 1,
      sleighAlpha: easeOutQuart(clamp01((t - 15.22) / 0.6)),
      sleighReveal: easeOutQuart(clamp01((t - 15.22) / 0.95)),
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
      bokehIntensity: 0.18,
      vignetteStrength: 0.58,
      letterboxRatio,
      actIndex: 3,
      transitionGlow,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // STAGE 5B (18.9s -> 20.6s): SANTA THROWS MULTICOLOR MAGIC STAR -> FAST FPV CHASE DIVE!
  // =========================================================================
  if (t < 20.6) {
    const p = (t - 18.9) / 1.7;
    const e = easeInOutCubic(p);

    const sleighFly = lerp(0.72, 1.08, e);
    const sleighFade = 1 - easeInOutCubic(clamp01((p - 0.3) / 0.7));

    const starPos = evaluateThrownStarPosition(p);
    const lockStar = easeOutQuart(clamp01(p / 0.2));
    const startSx = lerp(ENTITY_STATIONS.sleighStart.x, ENTITY_STATIONS.sleighEnd.x, 0.72);
    const startSy =
      lerp(ENTITY_STATIONS.sleighStart.y, ENTITY_STATIONS.sleighEnd.y, 0.72) +
      Math.sin(0.72 * Math.PI) * 1.1 +
      0.85;
    const startSz = lerp(ENTITY_STATIONS.sleighStart.z, ENTITY_STATIONS.sleighEnd.z, 0.72);

    return {
      targetX: lerp(startSx, starPos.x, lockStar),
      targetY: lerp(startSy, starPos.y, lockStar),
      targetZ: lerp(startSz, starPos.z, lockStar),
      camX: 0,
      camY: lerp(0, 0.85, e),
      camD: lerp(13.4, 15.0, e),
      cameraYaw: lerp(0.3, 0.96, e),
      liveYawBlend: 0,
      pitch: lerp(0.08, -0.16, e),
      roll: lerp(0.07, 0.18, Math.sin(p * Math.PI)),
      zoom: lerp(0.98, 0.82, Math.sin(p * Math.PI * 0.8)),
      voidBlackout: 0,
      sparkAlpha: 0,
      sparkFocus: 1,
      shockwaveProgress: 0,
      whipStreak: 0,
      fpvWarp: Math.sin(p * Math.PI) * 1.0,
      filmLightLeak: 0,
      snowflakeAlpha: 0.25 * (1 - p * 0.5),
      snowflakeReveal: 1,
      reindeerAlpha: 0.35 * (1 - p * 0.5),
      reindeerReveal: 1,
      reindeerLeap: 1.0,
      bellsAlpha: 0.35 * (1 - p * 0.5),
      bellsReveal: 1,
      ornamentsAlpha: 0.35 * (1 - p * 0.5),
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
      bokehIntensity: lerp(0.18, 0.45, e),
      vignetteStrength: 0.6,
      letterboxRatio,
      actIndex: 3,
      transitionGlow,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // STAGE 6A (20.6s -> 22.05s): MULTICOLOR STARBURST PUFF -> GIFTS POP! -> TRUNK IGNITES! (FAST!)
  // =========================================================================
  if (t < 22.05) {
    const p = (t - 20.6) / 1.45;
    const e = easeInOutCubic(p);

    const groundImpactProgress = clamp01((t - 20.6) / 1.25);
    const entityMorphProgress = easeInOutCubic(clamp01((t - 20.6) / 1.35));
    const entityFade = 1 - easeInOutCubic(clamp01((t - 21.45) / 0.55));

    const targetY = lerp(ENTITY_STATIONS.groundImpact.y, 0, e);
    const camY = lerp(0.85, -6.0, e);

    // PUFF! Right after the multicolor explosion peaks (~0.12s), gifts snap-pop into existence (0 -> 1 in 0.38s!),
    // then the glowing trunk & lower boughs immediately rise out of them!
    const giftsAlpha = easeOutQuart(clamp01((t - 20.72) / 0.38));
    const treeReveal = lerp(0.0, 0.44, easeInOutCubic(clamp01((t - 21.02) / 1.03)));
    const garlandProgress = lerp(0.0, 0.22, easeInOutCubic(clamp01((t - 21.25) / 0.8)));

    return {
      targetX: 0,
      targetY,
      targetZ: 0,
      camX: lerp(0, 0.55, Math.sin(p * Math.PI)),
      camY,
      camD: lerp(15.0, 15.8, e),
      cameraYaw: lerp(0.96, 1.62, e),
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
      filmLightLeak: 0,
      snowflakeAlpha: 0.25 * entityFade,
      snowflakeReveal: 1,
      reindeerAlpha: 0.35 * entityFade,
      reindeerReveal: 1,
      reindeerLeap: 1.0,
      bellsAlpha: 0.35 * entityFade,
      bellsReveal: 1,
      ornamentsAlpha: 0.35 * entityFade,
      ornamentsReveal: 1,
      sleighAlpha: 0,
      sleighReveal: 0,
      sleighFlyProgress: 1.08,
      thrownStarProgress: 0,
      groundImpactProgress,
      entityMorphProgress,
      giftsAlpha,
      treeReveal,
      garlandProgress,
      starGatherProgress: 0,
      starReveal: 0,
      greetingAlpha: 0,
      uiAlpha: 0,
      snowIntensity: 1.0,
      bokehIntensity: lerp(0.45, 0.16, e),
      vignetteStrength: 0.58,
      letterboxRatio,
      actIndex: 4,
      transitionGlow,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // STAGE 6B (22.05s -> 23.75s): FAST SPIRAL CLIMB UP TRUNK & BOUGHS + HITCHCOCK DOLLY-ZOOM!
  // =========================================================================
  if (t < 23.75) {
    const p = (t - 22.05) / 1.7;
    const e = easeInOutCubic(p);

    const vertigoBell = Math.sin(p * Math.PI);
    const vertigoCurve = vertigoBell * vertigoBell * (3 - 2 * vertigoBell);
    const baseCamD = lerp(15.8, 14.2, e);
    const camD = baseCamD + 9.2 * vertigoCurve;
    const zoom = camD / baseCamD;

    return {
      targetX: 0,
      targetY: 0,
      targetZ: 0,
      camX: 0,
      camY: lerp(-6.0, 4.0, e),
      camD,
      cameraYaw: lerp(1.62, 3.25, e),
      liveYawBlend: 0,
      pitch: lerp(-0.14, 0.16, e),
      roll: lerp(-0.04, 0.03, e),
      zoom,
      voidBlackout: 0,
      sparkAlpha: 0,
      sparkFocus: 1,
      shockwaveProgress: 0,
      whipStreak: 0,
      fpvWarp: 0.22 * vertigoCurve,
      filmLightLeak: 0,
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
      sleighFlyProgress: 1.08,
      thrownStarProgress: 0,
      groundImpactProgress: 0,
      entityMorphProgress: 1,
      giftsAlpha: 1,
      treeReveal: lerp(0.44, 0.95, e),
      garlandProgress: lerp(0.22, 0.93, e),
      starGatherProgress: 0,
      starReveal: 0,
      greetingAlpha: 0,
      uiAlpha: 0,
      snowIntensity: 1.0,
      bokehIntensity: lerp(0.16, 0.0, e),
      vignetteStrength: 0.55,
      letterboxRatio,
      actIndex: 4,
      transitionGlow: 0,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // STAGE 7 (23.75s -> 25.25s): SNAPPY SPIRAL PUSH-IN TO TREETOP APEX & 3D STAR IGNITION!
  // =========================================================================
  if (t < 25.25) {
    const p = (t - 23.75) / 1.5;
    const e = easeInOutCubic(p);

    const starGatherProgress = clamp01((t - 23.78) / 0.48);
    const starReveal = easeOutQuart(clamp01((t - 24.18) / 0.95));

    return {
      targetX: 0,
      targetY: 0,
      targetZ: 0,
      camX: 0,
      camY: lerp(4.0, 6.95, e),
      camD: lerp(14.2, 11.4, e),
      cameraYaw: lerp(3.25, 4.35, e),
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
      filmLightLeak: 0,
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
      sleighFlyProgress: 1.08,
      thrownStarProgress: 0,
      groundImpactProgress: 0,
      entityMorphProgress: 1,
      giftsAlpha: 1,
      treeReveal: lerp(0.95, 1.0, clamp01(p / 0.3)),
      garlandProgress: lerp(0.93, 1.0, clamp01(p / 0.38)),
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
  // STAGE 8 (25.25s -> 27.9s): CRISP GRAND CRANE PULL-BACK -> EXACT C1 SEAMLESS HANDOFF!
  // =========================================================================
  const p = (t - 25.25) / 2.65;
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
    filmLightLeak: 0,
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
    sleighFlyProgress: 1.08,
    thrownStarProgress: 0,
    groundImpactProgress: 0,
    entityMorphProgress: 1,
    giftsAlpha: 1,
    treeReveal: 1,
    garlandProgress: 1,
    starGatherProgress: 1,
    starReveal: 1,
    greetingAlpha: easeInOutCubic(clamp01((t - 26.1) / 1.5)),
    uiAlpha: easeOutQuart(clamp01((t - 27.0) / 0.9)),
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
    filmLightLeak: 0,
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
