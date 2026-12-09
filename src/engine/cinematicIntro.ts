import { CAM_D, CAM_Y } from './projection';
import { ENTITY_STATIONS } from './introEntities';

export type SubtitleAnimationStyle = 'mist-focus' | 'gold-sweep' | 'poetic-rise';
export type SubtitlePosition = 'center' | 'lower' | 'top';

export type ParticleMorphChain =
  | 'none'
  | 'snowflake-to-stag'
  | 'stag-to-bells'
  | 'bells-to-sleigh';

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
  /** Direct world camera yaw during intro stages */
  cameraYaw: number;
  /** 0 during intro stages, eases 0 -> 1 via easeInOutQuart in final pull-back for exact C1 handoff */
  liveYawBlend: number;
  pitch: number;
  roll: number;
  zoom: number;

  /** Background blackout intensity: 1.0 = total pitch-black void (#000), 0.0 = full starry night */
  voidBlackout: number;
  sparkAlpha: number;
  sparkFocus: number;
  shockwaveProgress: number;

  /** Dynamic camera-motion VFX cues */
  whipStreak: number;
  fpvWarp: number;
  filmLightLeak: number;

  /** Active 1-to-1 particle disintegration & reassembly stream between consecutive sculptures */
  morphChain: ParticleMorphChain;
  morphChainProgress: number;

  /** Individual 3D Christmas entity station states (strictly one active hero at a time -> ZERO clutter!) */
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

export const CINEMATIC_INTRO_DURATION = 24.8;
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
  return x + 0.14 * Math.sin(x * Math.PI * 2);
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
    morphChain: 'none',
    morphChainProgress: 0,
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
    morphChain: 'none',
    morphChainProgress: 0,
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
 * Deterministic Continuous Particle-Metamorphosis Fairy-Tale Cinema Film (24.8s total):
 * - 0.0  -> 3.4s : Total Void -> Rack-Focus Spark -> Giant 3D Crystal Snowflake Portal
 * - 3.4  -> 4.8s : FPV Fly-Through Portal -> Snowflake DISINTEGRATES & flows with camera -> ASSEMBLES into 3D Stag!
 * - 4.8  -> 7.8s : Centered Low-Angle + Speed-Ramp + 3D Orbit on Realistic Celestial Stag (crisp 3.0s!)
 * - 7.8  -> 9.3s : Stag DISINTEGRATES into a swirling river of stardust flowing with camera -> ASSEMBLES into Twin Bells!
 * - 9.3  -> 11.9s: Wide-Angle Close-Up + Parallax Orbital Push-In on Twin 3D Bells, Ruby Bow & Mini-Gifts
 * - 11.9 -> 13.4s: Bells DISINTEGRATE into a rising ruby-gold river flowing up with camera -> ASSEMBLE into Santa & Sleigh!
 * - 13.4 -> 16.4s: High-Sky Hero Tracking on Realistic 3D Santa Claus & Vintage Starlight Sleigh
 * - 16.4 -> 18.0s: Santa throws Multicolor Magic Star -> Fast FPV Comet Chase Dive to Snowy Ground
 * - 18.0 -> 19.35s: Multicolor Starburst PUFF Explosion -> 3D Gifts POP! -> Glowing Trunk Base Reveal
 * - 19.35-> 21.0s: Fast Energetic Spiral Climb up Trunk & Boughs + Hitchcock Dolly-Zoom
 * - 21.0 -> 22.35s: Snappy Push-In to Treetop Apex -> 3D Volumetric Star Ignition
 * - 22.35-> 24.8s: Crisp Grand Crane Pull-Back -> Exact C1 Seamless Handoff onto Live Tree
 */
export function evaluateCinematicIntro(elapsedSec: number): CinematicIntroFrame {
  if (elapsedSec >= CINEMATIC_INTRO_DURATION) {
    return getRestingIntroFrame();
  }

  const t = Math.max(0, elapsedSec);

  const letterboxIn = easeOutQuart(clamp01(t / 0.8));
  const letterboxOut = 1 - easeInOutCubic(clamp01((t - 23.1) / 1.35));
  const letterboxRatio = letterboxIn * letterboxOut;

  const subtitle =
    evalSubtitleWindow(
      t,
      0.4,
      3.25,
      0.6,
      0.48,
      1,
      '在一切尚未被点亮之前',
      'Prima che la notte si accendesse',
      'mist-focus',
      'center'
    ) ??
    evalSubtitleWindow(
      t,
      4.95,
      11.65,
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
      13.45,
      17.65,
      0.65,
      0.5,
      3,
      '圣诞老人划过夜空，为你抛下愿望之星',
      'Babbo Natale solca il cielo e lascia cadere la tua stella',
      'gold-sweep',
      'lower'
    ) ??
    evalSubtitleWindow(
      t,
      18.55,
      22.15,
      0.5,
      0.48,
      4,
      '所有奇迹汇成这棵树，而你是唯一的星光',
      'Ogni meraviglia vive in questo albero — e tu ne sei la luce',
      'poetic-rise',
      'lower'
    ) ??
    evalSubtitleWindow(
      t,
      22.65,
      24.45,
      0.4,
      0.5,
      5,
      '圣诞快乐，我的女孩',
      'Buon Natale, amore mio',
      'poetic-rise',
      'top'
    );

  // Optical bloom accents on void shockwave & multicolor ground puff explosion
  let transitionGlow = 0;
  if (t > 1.85 && t < 2.7) {
    transitionGlow = Math.sin(clamp01((t - 1.85) / 0.85) * Math.PI) * 0.4;
  } else if (t > 17.85 && t < 18.75) {
    const u = clamp01((t - 17.85) / 0.9);
    transitionGlow = u < 0.25 ? (u / 0.25) * 0.85 : Math.pow(1 - (u - 0.25) / 0.75, 1.8) * 0.85;
  }

  // =========================================================================
  // 1. TOTAL VOID -> RACK-FOCUS SPARK -> GIANT CRYSTAL SNOWFLAKE PORTAL (0.0 -> 3.4s)
  // =========================================================================
  if (t < 3.4) {
    const p = t / 3.4;
    const e = easeInOutCubic(p);

    const sparkFocus = easeInOutCubic(clamp01(t / 1.8));
    const shockwaveProgress = clamp01((t - 1.9) / 1.5);
    const sparkAlpha = 1 - easeInOutCubic(clamp01((t - 2.85) / 0.52));
    const voidBlackout = lerp(1.0, 0.5, easeInOutCubic(clamp01((t - 1.9) / 1.5)));
    const snowflakeReveal = easeOutQuart(clamp01((t - 2.1) / 1.2));
    const snowflakeAlpha = easeOutQuart(clamp01((t - 2.1) / 0.6));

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
      morphChain: 'none',
      morphChainProgress: 0,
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
      treeReveal: 0,
      garlandProgress: 0,
      giftsAlpha: 0,
      starGatherProgress: 0,
      starReveal: 0,
      greetingAlpha: 0,
      uiAlpha: 0,
      snowIntensity: lerp(0, 0.34, easeOutQuart(clamp01((t - 2.1) / 1.3))),
      bokehIntensity: lerp(0, 0.28, easeOutQuart(clamp01((t - 2.2) / 1.2))),
      vignetteStrength: lerp(0.86, 0.68, e),
      letterboxRatio,
      actIndex: 1,
      transitionGlow,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // 2. MORPH TRANSITION 1 (3.4s -> 4.8s):
  //    FPV Fly-Through Snowflake -> Snowflake DISINTEGRATES & flows with camera -> ASSEMBLES into Stag!
  // =========================================================================
  if (t < 4.8) {
    const p = (t - 3.4) / 1.4;
    const e = easeInOutCubic(p);

    const stagX = ENTITY_STATIONS.reindeerStart.x - 0.15;
    const stagY = ENTITY_STATIONS.reindeerStart.y + 0.95;
    const stagZ = ENTITY_STATIONS.reindeerStart.z;

    // Camera glides along the exact river path from the Snowflake Portal straight onto the assembling Stag!
    const targetX = lerp(ENTITY_STATIONS.snowflakePortal.x, stagX, e);
    const targetY = lerp(ENTITY_STATIONS.snowflakePortal.y, stagY, e) + Math.sin(p * Math.PI) * 0.9;
    const targetZ = lerp(42.5, stagZ, e);

    return {
      targetX,
      targetY,
      targetZ,
      camX: 0,
      camY: 0,
      camD: lerp(14.5, 12.6, e),
      cameraYaw: lerp(0, -0.42, e),
      liveYawBlend: 0,
      pitch: lerp(0, 0.18, e),
      roll: lerp(0, -0.1, Math.sin(p * Math.PI)),
      zoom: lerp(1.0, 0.86, e),
      voidBlackout: lerp(0.5, 0.32, e),
      sparkAlpha: 0,
      sparkFocus: 1,
      shockwaveProgress: 0,
      whipStreak: 0,
      fpvWarp: Math.sin(p * Math.PI) * 0.72,
      filmLightLeak: 0,
      morphChain: 'snowflake-to-stag',
      morphChainProgress: p,
      snowflakeAlpha: 0,
      snowflakeReveal: 1,
      reindeerAlpha: 0,
      reindeerReveal: 1,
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
      treeReveal: 0,
      garlandProgress: 0,
      giftsAlpha: 0,
      starGatherProgress: 0,
      starReveal: 0,
      greetingAlpha: 0,
      uiAlpha: 0,
      snowIntensity: lerp(0.34, 0.65, e),
      bokehIntensity: lerp(0.28, 0.45, e),
      vignetteStrength: 0.62,
      letterboxRatio,
      actIndex: 2,
      transitionGlow,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // 3. REALISTIC 3D CELESTIAL STAG HERO SHOT (4.8s -> 7.8s, CRISP 3.0s!)
  //    Centered Low-Angle + Speed-Ramp + Graceful 3D Orbit
  // =========================================================================
  if (t < 7.8) {
    const p = (t - 4.8) / 3.0;
    const sr = speedRamp(p);
    const e = easeInOutCubic(p);

    const leap = sr;
    const deerX = lerp(ENTITY_STATIONS.reindeerStart.x, ENTITY_STATIONS.reindeerEnd.x, leap);
    const deerY =
      lerp(ENTITY_STATIONS.reindeerStart.y, ENTITY_STATIONS.reindeerEnd.y, leap) +
      Math.sin(leap * Math.PI) * 1.1;
    const deerZ = lerp(ENTITY_STATIONS.reindeerStart.z, ENTITY_STATIONS.reindeerEnd.z, leap);

    return {
      targetX: deerX - 0.15,
      targetY: deerY + 0.95,
      targetZ: deerZ,
      camX: 0,
      camY: 0,
      camD: lerp(12.6, 10.6, Math.sin(p * Math.PI)),
      cameraYaw: lerp(-0.42, 0.36, sr),
      liveYawBlend: 0,
      pitch: lerp(0.18, 0.08, e),
      roll: lerp(-0.08, 0.06, e),
      zoom: lerp(0.86, 0.96, Math.sin(p * Math.PI)),
      voidBlackout: lerp(0.32, 0.12, e),
      sparkAlpha: 0,
      sparkFocus: 1,
      shockwaveProgress: 0,
      whipStreak: 0,
      fpvWarp: Math.max(0, 0.28 * Math.cos(p * Math.PI * 2)),
      filmLightLeak: 0,
      morphChain: 'none',
      morphChainProgress: 0,
      snowflakeAlpha: 0,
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
      treeReveal: 0,
      garlandProgress: 0,
      giftsAlpha: 0,
      starGatherProgress: 0,
      starReveal: 0,
      greetingAlpha: 0,
      uiAlpha: 0,
      snowIntensity: lerp(0.65, 0.9, e),
      bokehIntensity: lerp(0.45, 0.22, e),
      vignetteStrength: 0.6,
      letterboxRatio,
      actIndex: 2,
      transitionGlow,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // 4. MORPH TRANSITION 2 (7.8s -> 9.3s):
  //    Stag DISINTEGRATES into a swirling golden-ruby stardust river flowing WITH the camera
  //    and REASSEMBLES seamlessly into the gleaming 3D Twin Christmas Bells & Ruby Bow!
  // =========================================================================
  if (t < 9.3) {
    const p = (t - 7.8) / 1.5;
    const e = easeInOutCubic(p);

    const startX = ENTITY_STATIONS.reindeerEnd.x - 0.15;
    const startY = ENTITY_STATIONS.reindeerEnd.y + 0.95;
    const startZ = ENTITY_STATIONS.reindeerEnd.z;

    const endX = ENTITY_STATIONS.bells.x;
    const endY = ENTITY_STATIONS.bells.y;
    const endZ = ENTITY_STATIONS.bells.z;

    // Camera glides smoothly right along the flowing particle river!
    const targetX = lerp(startX, endX, e);
    const targetY = lerp(startY, endY, e) + Math.sin(p * Math.PI) * 1.6;
    const targetZ = lerp(startZ, endZ, e) + Math.sin(p * Math.PI) * 2.2;

    return {
      targetX,
      targetY,
      targetZ,
      camX: 0,
      camY: lerp(0, -0.25, e),
      camD: lerp(12.6, 12.2, e) + Math.sin(p * Math.PI) * 2.4,
      cameraYaw: lerp(0.36, 0.32, e),
      liveYawBlend: 0,
      pitch: lerp(0.08, 0.06, e),
      roll: lerp(0.06, 0.04, e) + Math.sin(p * Math.PI) * 0.09,
      zoom: lerp(0.86, 0.72, e),
      voidBlackout: lerp(0.12, 0.0, easeOutQuart(p)),
      sparkAlpha: 0,
      sparkFocus: 1,
      shockwaveProgress: 0,
      whipStreak: 0,
      fpvWarp: Math.sin(p * Math.PI) * 0.45,
      filmLightLeak: 0,
      morphChain: 'stag-to-bells',
      morphChainProgress: p,
      snowflakeAlpha: 0,
      snowflakeReveal: 1,
      reindeerAlpha: 0,
      reindeerReveal: 1,
      reindeerLeap: 1,
      bellsAlpha: 0,
      bellsReveal: 1,
      ornamentsAlpha: easeOutQuart(clamp01((p - 0.55) / 0.45)),
      ornamentsReveal: easeOutQuart(clamp01((p - 0.55) / 0.45)),
      sleighAlpha: 0,
      sleighReveal: 0,
      sleighFlyProgress: 0,
      thrownStarProgress: 0,
      groundImpactProgress: 0,
      treeReveal: 0,
      garlandProgress: 0,
      giftsAlpha: 0,
      starGatherProgress: 0,
      starReveal: 0,
      greetingAlpha: 0,
      uiAlpha: 0,
      snowIntensity: lerp(0.9, 1.0, e),
      bokehIntensity: lerp(0.22, 0.16, e),
      vignetteStrength: 0.58,
      letterboxRatio,
      actIndex: 2,
      transitionGlow,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // 5. TWIN 3D CHRISTMAS BELLS & MINI-GIFTS HERO SHOT (9.3s -> 11.9s, 2.6s)
  //    Wide-Angle Close-Up + Parallax Orbital Push-In
  // =========================================================================
  if (t < 11.9) {
    const p = (t - 9.3) / 2.6;
    const e = easeInOutCubic(p);

    return {
      targetX: ENTITY_STATIONS.bells.x,
      targetY: ENTITY_STATIONS.bells.y,
      targetZ: ENTITY_STATIONS.bells.z,
      camX: 0,
      camY: lerp(-0.25, 0.35, e),
      camD: lerp(12.2, 9.0, e),
      cameraYaw: lerp(0.32, 1.38, e),
      liveYawBlend: 0,
      pitch: lerp(0.06, -0.05, e),
      roll: lerp(0.04, -0.06, e),
      zoom: lerp(0.72, 0.8, e),
      voidBlackout: 0,
      sparkAlpha: 0,
      sparkFocus: 1,
      shockwaveProgress: 0,
      whipStreak: 0,
      fpvWarp: 0.08,
      filmLightLeak: 0,
      morphChain: 'none',
      morphChainProgress: 0,
      snowflakeAlpha: 0,
      snowflakeReveal: 1,
      reindeerAlpha: 0,
      reindeerReveal: 1,
      reindeerLeap: 1,
      bellsAlpha: 1,
      bellsReveal: 1,
      ornamentsAlpha: 1,
      ornamentsReveal: 1,
      sleighAlpha: 0,
      sleighReveal: 0,
      sleighFlyProgress: 0,
      thrownStarProgress: 0,
      groundImpactProgress: 0,
      treeReveal: 0,
      garlandProgress: 0,
      giftsAlpha: 0,
      starGatherProgress: 0,
      starReveal: 0,
      greetingAlpha: 0,
      uiAlpha: 0,
      snowIntensity: 1.0,
      bokehIntensity: lerp(0.16, 0.12, e),
      vignetteStrength: 0.58,
      letterboxRatio,
      actIndex: 2,
      transitionGlow,
      subtitle,
      isComplete: false,
    };
  }

  // =========================================================================
  // 6. MORPH TRANSITION 3 (11.9s -> 13.4s):
  //    Twin Bells & Ornaments DISINTEGRATE into a rising ruby-gold river flowing UP WITH camera
  //    and REASSEMBLE directly into Realistic 3D Santa Claus & his Starlight Sleigh!
  // =========================================================================
  if (t < 13.4) {
    const p = (t - 11.9) / 1.5;
    const e = easeInOutCubic(p);

    const endX = ENTITY_STATIONS.sleighStart.x;
    const endY = ENTITY_STATIONS.sleighStart.y + 0.85;
    const endZ = ENTITY_STATIONS.sleighStart.z;

    const targetX = lerp(ENTITY_STATIONS.bells.x, endX, e);
    const targetY = lerp(ENTITY_STATIONS.bells.y, endY, e) + Math.sin(p * Math.PI) * 1.4;
    const targetZ = lerp(ENTITY_STATIONS.bells.z, endZ, e) + Math.sin(p * Math.PI) * 2.5;

    return {
      targetX,
      targetY,
      targetZ,
      camX: 0,
      camY: lerp(0.35, 0, e),
      camD: lerp(9.0, 12.8, e) + Math.sin(p * Math.PI) * 2.2,
      cameraYaw: lerp(1.38, -0.32, e),
      liveYawBlend: 0,
      pitch: lerp(-0.05, 0.14, e),
      roll: lerp(-0.06, -0.08, e) - Math.sin(p * Math.PI) * 0.08,
      zoom: lerp(0.8, 0.9, e),
      voidBlackout: 0,
      sparkAlpha: 0,
      sparkFocus: 1,
      shockwaveProgress: 0,
      whipStreak: 0,
      fpvWarp: Math.sin(p * Math.PI) * 0.5,
      filmLightLeak: 0,
      morphChain: 'bells-to-sleigh',
      morphChainProgress: p,
      snowflakeAlpha: 0,
      snowflakeReveal: 1,
      reindeerAlpha: 0,
      reindeerReveal: 1,
      reindeerLeap: 1,
      bellsAlpha: 0,
      bellsReveal: 1,
      ornamentsAlpha: Math.max(0, 1 - p * 1.8),
      ornamentsReveal: 1,
      sleighAlpha: 0,
      sleighReveal: 1,
      sleighFlyProgress: 0,
      thrownStarProgress: 0,
      groundImpactProgress: 0,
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
  // 7A. REALISTIC 3D SANTA CLAUS & STARLIGHT SLEIGH FLYOVER (13.4s -> 16.4s, 3.0s)
  // =========================================================================
  if (t < 16.4) {
    const p = (t - 13.4) / 3.0;
    const e = easeInOutCubic(p);

    const sleighFly = lerp(0.0, 0.72, e);
    const sx = lerp(ENTITY_STATIONS.sleighStart.x, ENTITY_STATIONS.sleighEnd.x, sleighFly);
    const sy =
      lerp(ENTITY_STATIONS.sleighStart.y, ENTITY_STATIONS.sleighEnd.y, sleighFly) +
      Math.sin(sleighFly * Math.PI) * 1.1;
    const sz = lerp(ENTITY_STATIONS.sleighStart.z, ENTITY_STATIONS.sleighEnd.z, sleighFly);

    return {
      targetX: sx,
      targetY: sy + 0.85,
      targetZ: sz,
      camX: 0,
      camY: 0,
      camD: lerp(12.8, 10.4, Math.sin(p * Math.PI)),
      cameraYaw: lerp(-0.32, 0.3, e),
      liveYawBlend: 0,
      pitch: lerp(0.14, 0.08, e),
      roll: lerp(-0.08, 0.07, e),
      zoom: lerp(0.9, 0.98, e),
      voidBlackout: 0,
      sparkAlpha: 0,
      sparkFocus: 1,
      shockwaveProgress: 0,
      whipStreak: 0,
      fpvWarp: 0.1,
      filmLightLeak: 0,
      morphChain: 'none',
      morphChainProgress: 0,
      snowflakeAlpha: 0,
      snowflakeReveal: 1,
      reindeerAlpha: 0,
      reindeerReveal: 1,
      reindeerLeap: 1,
      bellsAlpha: 0,
      bellsReveal: 1,
      ornamentsAlpha: 0,
      ornamentsReveal: 1,
      sleighAlpha: 1,
      sleighReveal: 1,
      sleighFlyProgress: sleighFly,
      thrownStarProgress: 0,
      groundImpactProgress: 0,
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
  // 7B. SANTA THROWS MULTICOLOR MAGIC STAR -> FAST FPV COMET CHASE DIVE (16.4s -> 18.0s, 1.6s)
  // =========================================================================
  if (t < 18.0) {
    const p = (t - 16.4) / 1.6;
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
      camD: lerp(12.8, 14.8, e),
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
      morphChain: 'none',
      morphChainProgress: 0,
      snowflakeAlpha: 0,
      snowflakeReveal: 1,
      reindeerAlpha: 0,
      reindeerReveal: 1,
      reindeerLeap: 1,
      bellsAlpha: 0,
      bellsReveal: 1,
      ornamentsAlpha: 0,
      ornamentsReveal: 1,
      sleighAlpha: sleighFade,
      sleighReveal: 1,
      sleighFlyProgress: sleighFly,
      thrownStarProgress: p,
      groundImpactProgress: 0,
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
  // 8A. MULTICOLOR STARBURST "PUFF!" -> 3D GIFTS POP! -> TRUNK IGNITES (18.0s -> 19.35s, 1.35s)
  // =========================================================================
  if (t < 19.35) {
    const p = (t - 18.0) / 1.35;
    const e = easeInOutCubic(p);

    const groundImpactProgress = clamp01((t - 18.0) / 1.2);
    const targetY = lerp(ENTITY_STATIONS.groundImpact.y, 0, e);
    const camY = lerp(0.85, -6.0, e);

    const giftsAlpha = easeOutQuart(clamp01((t - 18.12) / 0.36));
    const treeReveal = lerp(0.0, 0.44, easeInOutCubic(clamp01((t - 18.42) / 0.93)));
    const garlandProgress = lerp(0.0, 0.22, easeInOutCubic(clamp01((t - 18.62) / 0.73)));

    return {
      targetX: 0,
      targetY,
      targetZ: 0,
      camX: lerp(0, 0.55, Math.sin(p * Math.PI)),
      camY,
      camD: lerp(14.8, 15.8, e),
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
      morphChain: 'none',
      morphChainProgress: 0,
      snowflakeAlpha: 0,
      snowflakeReveal: 1,
      reindeerAlpha: 0,
      reindeerReveal: 1,
      reindeerLeap: 1,
      bellsAlpha: 0,
      bellsReveal: 1,
      ornamentsAlpha: 0,
      ornamentsReveal: 1,
      sleighAlpha: 0,
      sleighReveal: 0,
      sleighFlyProgress: 1.08,
      thrownStarProgress: 0,
      groundImpactProgress,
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
  // 8B. FAST SPIRAL CLIMB UP TRUNK & BOUGHS + HITCHCOCK DOLLY-ZOOM (19.35s -> 21.0s, 1.65s)
  // =========================================================================
  if (t < 21.0) {
    const p = (t - 19.35) / 1.65;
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
      morphChain: 'none',
      morphChainProgress: 0,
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
  // 8C. SNAPPY PUSH-IN TO TREETOP APEX & 3D STAR IGNITION (21.0s -> 22.35s, 1.35s)
  // =========================================================================
  if (t < 22.35) {
    const p = (t - 21.0) / 1.35;
    const e = easeInOutCubic(p);

    const starGatherProgress = clamp01((t - 21.02) / 0.44);
    const starReveal = easeOutQuart(clamp01((t - 21.38) / 0.88));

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
      morphChain: 'none',
      morphChainProgress: 0,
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
  // 9. CRISP GRAND CRANE PULL-BACK -> EXACT C1 SEAMLESS HANDOFF (22.35s -> 24.8s, 2.45s)
  // =========================================================================
  const p = (t - 22.35) / 2.45;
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
    morphChain: 'none',
    morphChainProgress: 0,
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
    giftsAlpha: 1,
    treeReveal: 1,
    garlandProgress: 1,
    starGatherProgress: 1,
    starReveal: 1,
    greetingAlpha: easeInOutCubic(clamp01((t - 23.15) / 1.4)),
    uiAlpha: easeOutQuart(clamp01((t - 23.9) / 0.9)),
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
    morphChain: 'none',
    morphChainProgress: 0,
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
