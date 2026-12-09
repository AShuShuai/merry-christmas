/**
 * Pre-computed 3D particle sculptures & 3D parallax corridor starfield for the
 * 6-Stage Pro-Camera Cinematic Christmas Short Film.
 * Zero per-frame allocations: all sculptures, filigree edge indices, 3D parallax
 * stars, and tree-cone metamorphosis targets (万象归树) are built once at startup.
 */

export type IntroParticleColor = 'gold' | 'white' | 'emerald' | 'ruby' | 'ice';
export type IntroEntityGroup = 'reindeer' | 'snowflake' | 'bells' | 'ornaments';

export interface IntroEntityParticle {
  group: IntroEntityGroup;
  /** Local 3D coordinates in the entity's own station space */
  x: number;
  y: number;
  z: number;
  /** Pre-assigned destination on the real Christmas tree cone (0, y, 0) for Act III metamorphosis */
  tx: number;
  ty: number;
  tz: number;
  /** Helical convergence stream parameters */
  swirlTurns: number;
  swirlRadius: number;
  color: IntroParticleColor;
  size: number;
  phase: number;
  accent: boolean;
  /** 0..1 progressive reveal order along the sculpture */
  revealOrder: number;
  /** Optional index of previous particle in the same array to draw fine holographic filigree line */
  linkPrev: number;
}

export interface ShockwaveMote {
  angle: number;
  tilt: number;
  speed: number;
  size: number;
  phase: number;
  color: IntroParticleColor;
}

export interface DepthParallaxStar {
  x: number;
  y: number;
  z: number;
  size: number;
  alpha: number;
  phase: number;
  color: IntroParticleColor;
  isBokeh: boolean;
}

export interface IntroEntityDataset {
  reindeer: IntroEntityParticle[];
  snowflake: IntroEntityParticle[];
  bells: IntroEntityParticle[];
  ornaments: IntroEntityParticle[];
  shockwave: ShockwaveMote[];
  depthStars: DepthParallaxStar[];
}

/** Fixed 3D world stations (far apart so entities NEVER overlap!) */
export const ENTITY_STATIONS = {
  spark: { x: 0, y: 0, z: 46 },
  snowflakePortal: { x: 0, y: 0.2, z: 34 },
  reindeerStart: { x: -24, y: 1.6, z: 22 },
  reindeerEnd: { x: -12, y: 3.4, z: 18 },
  bells: { x: 22, y: 2.2, z: 13 },
} as const;

function makeRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Vec2 {
  x: number;
  y: number;
}

function evalCubicBezier(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, t: number): Vec2 {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return {
    x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
    y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
  };
}

function sampleTreeTarget(
  rng: () => number,
  yMin = -8.7,
  yMax = 6.8
): {
  tx: number;
  ty: number;
  tz: number;
  swirlTurns: number;
  swirlRadius: number;
} {
  const u = Math.pow(rng(), 0.78);
  const ty = yMin + (yMax - yMin) * u;
  const heightNorm = Math.max(0, Math.min(1, (ty + 8.85) / 15.8));
  const maxR = 6.85 * Math.pow(1 - heightNorm, 0.86) + 0.16;
  const r = maxR * (0.72 + 0.3 * Math.sqrt(rng()));
  const angle = rng() * Math.PI * 2;
  return {
    tx: Math.cos(angle) * r,
    ty,
    tz: Math.sin(angle) * r,
    swirlTurns: (rng() < 0.5 ? 1 : -1) * (1.2 + rng() * 1.4),
    swirlRadius: 1.8 + rng() * 3.4,
  };
}

function buildReindeer(rng: () => number): IntroEntityParticle[] {
  const out: IntroEntityParticle[] = [];

  const pushPoint = (
    x: number,
    y: number,
    z: number,
    color: IntroParticleColor,
    size: number,
    revealOrder: number,
    accent = false,
    linkPrev = -1
  ): number => {
    const target = sampleTreeTarget(rng, -6.2, 6.7);
    const idx = out.length;
    out.push({
      group: 'reindeer',
      x,
      y,
      z,
      ...target,
      color,
      size,
      phase: rng() * Math.PI * 2,
      accent,
      revealOrder: Math.max(0, Math.min(1, revealOrder)),
      linkPrev,
    });
    return idx;
  };

  const sampleCurve = (
    p0: Vec2,
    p1: Vec2,
    p2: Vec2,
    p3: Vec2,
    count: number,
    zBase: number,
    zSpread: number,
    colorFn: (t: number, idx: number) => IntroParticleColor,
    sizeBase: number,
    revealStart: number,
    revealEnd: number,
    accentAtTips = false,
    connectFiligree = true
  ) => {
    let prev = -1;
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const pt = evalCubicBezier(p0, p1, p2, p3, t);
      const jitterX = (rng() - 0.5) * 0.04;
      const jitterY = (rng() - 0.5) * 0.04;
      const z = zBase + (rng() - 0.5) * 2 * zSpread;
      const isTip = accentAtTips && (i === count - 1 || i === 0);
      prev = pushPoint(
        pt.x + jitterX,
        pt.y + jitterY,
        z,
        colorFn(t, i),
        sizeBase * (0.88 + rng() * 0.36),
        revealStart + (revealEnd - revealStart) * t,
        isTip,
        connectFiligree ? prev : -1
      );
    }
  };

  // 1. Torso Arched Back & Deep Chest/Belly (Z ±0.40, crisp filigree outline!)
  sampleCurve(
    { x: -2.55, y: 0.22 },
    { x: -1.45, y: 0.78 },
    { x: 0.15, y: 0.48 },
    { x: 1.35, y: 0.92 },
    40,
    0,
    0.34,
    (t) => (t > 0.65 ? 'gold' : 'white'),
    0.18,
    0.1,
    0.6
  );
  sampleCurve(
    { x: -2.42, y: -0.58 },
    { x: -1.05, y: -0.78 },
    { x: 0.45, y: -0.92 },
    { x: 1.65, y: -0.22 },
    38,
    0,
    0.36,
    (t, i) => (i % 4 === 0 ? 'emerald' : t > 0.5 ? 'gold' : 'white'),
    0.17,
    0.12,
    0.62
  );
  sampleCurve(
    { x: -2.55, y: 0.22 },
    { x: -2.92, y: 0.02 },
    { x: -2.85, y: -0.42 },
    { x: -2.42, y: -0.58 },
    14,
    0,
    0.3,
    () => 'gold',
    0.15,
    0.08,
    0.22
  );
  sampleCurve(
    { x: -2.65, y: 0.25 },
    { x: -3.05, y: 0.52 },
    { x: -3.22, y: 0.78 },
    { x: -3.05, y: 0.96 },
    9,
    0,
    0.1,
    () => 'white',
    0.15,
    0.08,
    0.18,
    true
  );

  // Volumetric stardust interior inside torso
  for (let i = 0; i < 42; i++) {
    const u = rng();
    const x = -2.35 + u * 3.8;
    const topY = 0.42 + Math.sin(u * Math.PI) * 0.24 + u * 0.3;
    const botY = -0.68 - Math.sin(u * Math.PI) * 0.16 + u * 0.26;
    const v = rng();
    const y = botY + (topY - botY) * v;
    const ribRadius = 0.4 * Math.sin(Math.max(0.08, Math.min(0.92, v)) * Math.PI);
    const z = (rng() < 0.5 ? -1 : 1) * ribRadius * (0.45 + 0.55 * rng());
    pushPoint(
      x,
      y,
      z,
      i % 5 === 0 ? 'emerald' : i % 3 === 0 ? 'white' : 'gold',
      0.13 + rng() * 0.07,
      0.18 + u * 0.44
    );
  }

  // 2. Proud Arched Neck, Sculpted Head, Ear & Ruby Nose Beacon (Z ±0.16)
  sampleCurve(
    { x: 1.35, y: 0.92 },
    { x: 1.75, y: 1.48 },
    { x: 2.02, y: 2.02 },
    { x: 2.28, y: 2.42 },
    24,
    0,
    0.16,
    () => 'gold',
    0.18,
    0.52,
    0.72
  );
  sampleCurve(
    { x: 1.65, y: -0.22 },
    { x: 2.15, y: 0.42 },
    { x: 2.38, y: 1.18 },
    { x: 2.52, y: 1.88 },
    24,
    0,
    0.16,
    (t) => (t < 0.4 ? 'white' : 'gold'),
    0.17,
    0.5,
    0.72
  );
  sampleCurve(
    { x: 2.28, y: 2.42 },
    { x: 2.72, y: 2.58 },
    { x: 3.12, y: 2.32 },
    { x: 3.45, y: 2.08 },
    16,
    0,
    0.12,
    () => 'white',
    0.16,
    0.68,
    0.82
  );
  sampleCurve(
    { x: 2.52, y: 1.88 },
    { x: 2.92, y: 1.86 },
    { x: 3.24, y: 1.92 },
    { x: 3.45, y: 2.08 },
    12,
    0,
    0.12,
    () => 'gold',
    0.15,
    0.7,
    0.82
  );
  sampleCurve(
    { x: 2.22, y: 2.44 },
    { x: 2.02, y: 2.75 },
    { x: 1.92, y: 2.86 },
    { x: 2.12, y: 2.76 },
    7,
    0.12,
    0.04,
    () => 'white',
    0.13,
    0.74,
    0.8
  );
  pushPoint(3.48, 2.09, 0, 'ruby', 0.28, 0.82, true);
  pushPoint(3.46, 2.1, 0, 'gold', 0.2, 0.82, true);

  // 3. Leaping Forelegs (Z = ±0.16)
  sampleCurve(
    { x: 1.48, y: -0.35 },
    { x: 2.22, y: -0.62 },
    { x: 2.85, y: -0.32 },
    { x: 3.38, y: -0.82 },
    24,
    0.16,
    0.07,
    (t) => (t > 0.7 ? 'white' : 'gold'),
    0.16,
    0.55,
    0.8,
    true
  );
  sampleCurve(
    { x: 1.22, y: -0.48 },
    { x: 1.72, y: -1.18 },
    { x: 1.38, y: -1.78 },
    { x: 1.85, y: -2.28 },
    22,
    -0.16,
    0.07,
    (t) => (t > 0.7 ? 'white' : 'gold'),
    0.15,
    0.54,
    0.78,
    true
  );

  // 4. Extended Hindlegs (Z = ±0.18)
  sampleCurve(
    { x: -2.28, y: -0.45 },
    { x: -2.95, y: -1.12 },
    { x: -3.55, y: -1.55 },
    { x: -4.25, y: -2.02 },
    26,
    0.18,
    0.07,
    (t) => (t > 0.65 ? 'white' : 'gold'),
    0.16,
    0.08,
    0.36,
    true
  );
  sampleCurve(
    { x: -2.02, y: -0.58 },
    { x: -2.45, y: -1.35 },
    { x: -2.95, y: -1.95 },
    { x: -3.48, y: -2.52 },
    22,
    -0.18,
    0.07,
    (t) => (t > 0.65 ? 'white' : 'gold'),
    0.15,
    0.1,
    0.38,
    true
  );

  // 5. Branching Golden Antlers (left & right at Z = ±0.22 with 3 radiant tines each)
  for (const side of [-1, 1]) {
    const zBeam = side * 0.22;
    const xOff = side > 0 ? 0.04 : -0.06;
    sampleCurve(
      { x: 2.38 + xOff, y: 2.48 },
      { x: 2.15 + xOff, y: 3.18 },
      { x: 1.72 + xOff, y: 3.68 },
      { x: 1.15 + xOff, y: 4.18 },
      20,
      zBeam,
      0.06,
      (t) => (t > 0.7 ? 'white' : 'gold'),
      0.15,
      0.74,
      0.95,
      true
    );
    sampleCurve(
      { x: 2.32 + xOff, y: 2.86 },
      { x: 2.68 + xOff, y: 3.16 },
      { x: 2.95 + xOff, y: 3.38 },
      { x: 3.12 + xOff, y: 3.62 },
      9,
      zBeam * 1.15,
      0.05,
      () => 'gold',
      0.14,
      0.8,
      0.94,
      true
    );
    sampleCurve(
      { x: 1.98 + xOff, y: 3.36 },
      { x: 2.18 + xOff, y: 3.74 },
      { x: 2.35 + xOff, y: 4.02 },
      { x: 2.42 + xOff, y: 4.28 },
      8,
      zBeam * 1.25,
      0.05,
      () => 'gold',
      0.14,
      0.84,
      0.97,
      true
    );
    sampleCurve(
      { x: 1.56 + xOff, y: 3.76 },
      { x: 1.65 + xOff, y: 4.15 },
      { x: 1.76 + xOff, y: 4.42 },
      { x: 1.84 + xOff, y: 4.62 },
      7,
      zBeam * 1.32,
      0.04,
      () => 'white',
      0.13,
      0.86,
      1.0,
      true
    );
  }

  // 6. Flowing Golden-Emerald Stardust Ribbon Trails behind the hooves
  sampleCurve(
    { x: -3.85, y: -1.85 },
    { x: -5.6, y: -2.35 },
    { x: -7.4, y: -1.25 },
    { x: -9.5, y: -2.15 },
    28,
    0.15,
    0.35,
    (t, i) => (i % 4 === 0 ? 'emerald' : t < 0.4 ? 'white' : 'gold'),
    0.15,
    0.0,
    0.32,
    false,
    false
  );
  sampleCurve(
    { x: -2.95, y: -0.2 },
    { x: -4.9, y: 0.4 },
    { x: -6.8, y: -0.7 },
    { x: -8.9, y: -0.1 },
    22,
    -0.15,
    0.35,
    (t) => (t < 0.5 ? 'gold' : 'emerald'),
    0.14,
    0.02,
    0.35,
    false,
    false
  );

  return out;
}

/**
 * Giant 3D Crystal Snowflake Portal (hollow luminous center so the FPV camera flies
 * straight THROUGH the crystal gate with dramatic foreground framing!).
 */
function buildSnowflakePortal(rng: () => number): IntroEntityParticle[] {
  const out: IntroEntityParticle[] = [];

  const pushPt = (
    x: number,
    y: number,
    z: number,
    color: IntroParticleColor,
    size: number,
    revealOrder: number,
    accent = false,
    linkPrev = -1
  ): number => {
    const target = sampleTreeTarget(rng, -2.5, 6.8);
    const idx = out.length;
    out.push({
      group: 'snowflake',
      x,
      y,
      z,
      ...target,
      color,
      size,
      phase: rng() * Math.PI * 2,
      accent,
      revealOrder: Math.max(0, Math.min(1, revealOrder)),
      linkPrev,
    });
    return idx;
  };

  for (let arm = 0; arm < 6; arm++) {
    const baseA = (arm * Math.PI) / 3;
    const cosA = Math.cos(baseA);
    const sinA = Math.sin(baseA);
    const nextA = ((arm + 1) * Math.PI) / 3;

    // Inner hollow hexagonal portal ring (r = 2.05) — wide open center for FPV Fly-Through!
    let prevRing = -1;
    for (let s = 0; s <= 6; s++) {
      const frac = s / 6;
      const x1 = cosA * 2.05;
      const y1 = sinA * 2.05;
      const x2 = Math.cos(nextA) * 2.05;
      const y2 = Math.sin(nextA) * 2.05;
      prevRing = pushPt(
        x1 + (x2 - x1) * frac,
        y1 + (y2 - y1) * frac,
        (s % 2 === 0 ? 0.22 : -0.22),
        s === 0 || s === 6 ? 'gold' : 'ice',
        s === 0 ? 0.22 : 0.15,
        0.06 + frac * 0.24,
        s === 0,
        prevRing
      );
    }

    // Primary radiating crystal arms from portal ring out to r = 6.2
    let prevArm = -1;
    const spineCount = 15;
    for (let i = 0; i < spineCount; i++) {
      const f = i / (spineCount - 1);
      const r = 2.05 + f * 4.15;
      const zBevel = (i % 2 === 0 ? 1 : -1) * (1 - f) * 0.26;
      const isTip = i === spineCount - 1;
      prevArm = pushPt(
        cosA * r,
        sinA * r,
        zBevel,
        isTip ? 'white' : f < 0.22 ? 'gold' : i % 3 === 0 ? 'ice' : 'white',
        isTip ? 0.28 : 0.17,
        0.22 + f * 0.65,
        isTip || i === 8,
        prevArm
      );
    }

    // 3 dendritic crystal branch tiers angled ±60° along each portal arm
    const branchTiers = [
      { rOrigin: 3.1, len: 1.45, count: 5 },
      { rOrigin: 4.35, len: 1.35, count: 5 },
      { rOrigin: 5.35, len: 0.82, count: 3 },
    ];
    for (const tier of branchTiers) {
      const ox = cosA * tier.rOrigin;
      const oy = sinA * tier.rOrigin;
      for (const side of [-1, 1]) {
        const ba = baseA + side * (Math.PI / 3);
        const bc = Math.cos(ba);
        const bs = Math.sin(ba);
        let prevB = -1;
        for (let b = 0; b <= tier.count; b++) {
          const bf = b / tier.count;
          const d = tier.len * bf;
          prevB = pushPt(
            ox + bc * d,
            oy + bs * d,
            side * (1 - bf) * 0.14,
            bf > 0.78 ? 'white' : 'ice',
            bf > 0.78 ? 0.17 : 0.13,
            0.38 + (tier.rOrigin / 6.2) * 0.45 + bf * 0.15,
            b === tier.count && tier.rOrigin > 4.0,
            prevB
          );
        }
      }
    }
  }

  return out;
}

function buildTwinBellsAndBow(rng: () => number): IntroEntityParticle[] {
  const out: IntroEntityParticle[] = [];

  const pushPt = (
    x: number,
    y: number,
    z: number,
    color: IntroParticleColor,
    size: number,
    revealOrder: number,
    accent = false,
    linkPrev = -1
  ): number => {
    const target = sampleTreeTarget(rng, -8.6, 3.6);
    const idx = out.length;
    out.push({
      group: 'bells',
      x,
      y,
      z,
      ...target,
      color,
      size,
      phase: rng() * Math.PI * 2,
      accent,
      revealOrder: Math.max(0, Math.min(1, revealOrder)),
      linkPrev,
    });
    return idx;
  };

  const bellConfigs = [
    { cx: -1.55, cy: -0.3, tilt: 0.34, zOff: 0.22 },
    { cx: 1.55, cy: -0.3, tilt: -0.34, zOff: -0.22 },
  ];

  // Larger sculptural cubic Bézier bell profile
  const bellP0: Vec2 = { x: 0.24, y: 1.75 };
  const bellP1: Vec2 = { x: 1.18, y: 1.52 };
  const bellP2: Vec2 = { x: 0.92, y: -0.52 };
  const bellP3: Vec2 = { x: 1.92, y: -1.85 };

  for (const cfg of bellConfigs) {
    const cosT = Math.cos(cfg.tilt);
    const sinT = Math.sin(cfg.tilt);
    const rings = 9;

    for (let rIdx = 0; rIdx < rings; rIdx++) {
      const t = rIdx / (rings - 1);
      const prof = evalCubicBezier(bellP0, bellP1, bellP2, bellP3, t);
      const radius = prof.x;
      const ly = prof.y;
      const isRim = rIdx === rings - 1;
      const ringCount = isRim ? 24 : Math.max(8, Math.round(radius * 10));
      let prevRing = -1;

      for (let k = 0; k < ringCount; k++) {
        const theta = (k / ringCount) * Math.PI * 2 + rIdx * 0.16;
        const lx = Math.cos(theta) * radius;
        const lz = Math.sin(theta) * radius;
        const rx = lx * cosT - ly * sinT + cfg.cx;
        const ry = lx * sinT + ly * cosT + cfg.cy;
        const rz = lz + cfg.zOff;
        const isRimAccent = isRim && k % 4 === 0;
        prevRing = pushPt(
          rx,
          ry,
          rz,
          isRim ? (k % 2 === 0 ? 'white' : 'gold') : rIdx % 3 === 0 ? 'white' : 'gold',
          isRim ? 0.21 : 0.15,
          0.12 + t * 0.65,
          isRimAccent,
          isRim || rIdx === 4 ? prevRing : -1
        );
      }
    }

    // Dangling golden bell clapper sphere
    const clapperLocalY = -2.1;
    const clapperX = -clapperLocalY * sinT + cfg.cx;
    const clapperY = clapperLocalY * cosT + cfg.cy;
    for (let c = 0; c < 10; c++) {
      const a = (c / 10) * Math.PI * 2;
      const el = (c % 2 === 0 ? 1 : -1) * 0.16;
      pushPt(
        clapperX + Math.cos(a) * 0.28,
        clapperY + el,
        cfg.zOff + Math.sin(a) * 0.28,
        c % 3 === 0 ? 'white' : 'gold',
        0.2,
        0.78,
        c === 0
      );
    }
  }

  // Sculpted Ruby Satin Ribbon Bow uniting the twin bells
  const bowCenterY = 1.65;
  for (const side of [-1, 1]) {
    const loopPts = 18;
    let prevL = -1;
    for (let i = 0; i < loopPts; i++) {
      const t = i / (loopPts - 1);
      const pt = evalCubicBezier(
        { x: 0, y: bowCenterY },
        { x: side * 1.9, y: bowCenterY + 1.55 },
        { x: side * 2.25, y: bowCenterY - 0.22 },
        { x: 0, y: bowCenterY - 0.06 },
        t
      );
      const zRibbon = Math.sin(t * Math.PI) * 0.34 * side;
      prevL = pushPt(
        pt.x,
        pt.y,
        zRibbon,
        i % 4 === 0 ? 'gold' : 'ruby',
        0.19,
        0.04 + t * 0.35,
        i === Math.floor(loopPts / 2),
        prevL
      );
    }
    let prevTail = -1;
    for (let i = 0; i < 12; i++) {
      const t = i / 11;
      const pt = evalCubicBezier(
        { x: side * 0.15, y: bowCenterY - 0.06 },
        { x: side * 0.68, y: bowCenterY - 0.85 },
        { x: side * 0.5, y: bowCenterY - 1.75 },
        { x: side * 1.12, y: bowCenterY - 2.4 },
        t
      );
      prevTail = pushPt(
        pt.x,
        pt.y,
        0.34 + t * 0.14,
        i % 3 === 0 ? 'gold' : 'ruby',
        0.16,
        0.2 + t * 0.4,
        false,
        prevTail
      );
    }
  }
  pushPt(0, bowCenterY, 0.38, 'ruby', 0.28, 0.0, true);
  pushPt(0, bowCenterY + 0.06, 0.42, 'gold', 0.22, 0.02, true);

  return out;
}

/**
 * Wide-radius orbiting holographic mini-gifts & baubles around the Bells station
 * (radius 5.5..9.5 so they sweep dramatically across foreground & background in Parallax!).
 */
function buildHolidayOrnaments(rng: () => number): IntroEntityParticle[] {
  const out: IntroEntityParticle[] = [];

  const pushPt = (
    x: number,
    y: number,
    z: number,
    color: IntroParticleColor,
    size: number,
    revealOrder: number,
    accent = false
  ) => {
    const target = sampleTreeTarget(rng, -8.7, 5.2);
    out.push({
      group: 'ornaments',
      x,
      y,
      z,
      ...target,
      color,
      size,
      phase: rng() * Math.PI * 2,
      accent,
      revealOrder: Math.max(0, Math.min(1, revealOrder)),
      linkPrev: -1,
    });
  };

  const miniGifts = [
    { x: -6.8, y: -1.8, z: 3.4, s: 0.88, col: 'emerald' as IntroParticleColor },
    { x: 6.9, y: -1.2, z: -3.2, s: 0.82, col: 'ruby' as IntroParticleColor },
    { x: -5.4, y: 3.4, z: -4.8, s: 0.74, col: 'gold' as IntroParticleColor },
    { x: 5.8, y: 3.0, z: 4.5, s: 0.78, col: 'emerald' as IntroParticleColor },
  ];

  const edges: [number[], number[]][] = [
    [[-1, -1, -1], [1, -1, -1]],
    [[1, -1, -1], [1, -1, 1]],
    [[1, -1, 1], [-1, -1, 1]],
    [[-1, -1, 1], [-1, -1, -1]],
    [[-1, 1, -1], [1, 1, -1]],
    [[1, 1, -1], [1, 1, 1]],
    [[1, 1, 1], [-1, 1, 1]],
    [[-1, 1, 1], [-1, 1, -1]],
    [[-1, -1, -1], [-1, 1, -1]],
    [[1, -1, -1], [1, 1, -1]],
    [[1, -1, 1], [1, 1, 1]],
    [[-1, -1, 1], [-1, 1, 1]],
  ];

  miniGifts.forEach((g, gIdx) => {
    for (let e = 0; e < edges.length; e++) {
      const [a, b] = edges[e];
      for (let step = 0; step < 2; step++) {
        const f = step === 0 ? 0.15 : 0.72;
        pushPt(
          g.x + (a[0] + (b[0] - a[0]) * f) * g.s,
          g.y + (a[1] + (b[1] - a[1]) * f) * g.s,
          g.z + (a[2] + (b[2] - a[2]) * f) * g.s,
          e % 3 === 0 ? 'gold' : g.col,
          0.16,
          0.15 + gIdx * 0.16 + f * 0.12
        );
      }
    }
    pushPt(g.x, g.y + g.s * 1.15, g.z, 'gold', 0.26, 0.22 + gIdx * 0.16, true);
  });

  const baubles = [
    { x: -5.2, y: 0.6, z: 5.2, r: 0.62, col: 'ruby' as IntroParticleColor },
    { x: 5.4, y: 1.0, z: 4.8, r: 0.58, col: 'emerald' as IntroParticleColor },
    { x: -4.2, y: 4.2, z: 1.4, r: 0.54, col: 'gold' as IntroParticleColor },
    { x: 4.4, y: 3.9, z: -2.2, r: 0.56, col: 'ruby' as IntroParticleColor },
    { x: -3.8, y: -3.6, z: -3.8, r: 0.55, col: 'emerald' as IntroParticleColor },
    { x: 4.1, y: -3.4, z: 3.2, r: 0.55, col: 'gold' as IntroParticleColor },
  ];

  baubles.forEach((b, bIdx) => {
    const pts = 11;
    for (let i = 0; i < pts; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / pts);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      pushPt(
        b.x + Math.sin(phi) * Math.cos(theta) * b.r,
        b.y + Math.cos(phi) * b.r,
        b.z + Math.sin(phi) * Math.sin(theta) * b.r,
        i === 0 ? 'white' : b.col,
        0.16,
        0.18 + bIdx * 0.11,
        i === 0
      );
    }
  });

  return out;
}

function buildShockwave(rng: () => number): ShockwaveMote[] {
  const out: ShockwaveMote[] = [];
  const count = 96;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.14;
    out.push({
      angle,
      tilt: (rng() - 0.5) * 1.15,
      speed: 0.65 + rng() * 0.85,
      size: 0.12 + rng() * 0.16,
      phase: rng() * Math.PI * 2,
      color: i % 5 === 0 ? 'white' : i % 7 === 0 ? 'emerald' : 'gold',
    });
  }
  return out;
}

/**
 * True 3D Parallax Corridor Starfield & Foreground Framing Bokeh Crystals spanning the
 * entire 3D flight volume (x in [-48..48], y in [-22..26], z in [-30..62]).
 * Because these are fixed in 3D world space, every camera move creates unmistakable depth!
 */
function buildDepthStars(rng: () => number): DepthParallaxStar[] {
  const out: DepthParallaxStar[] = [];
  const palette: IntroParticleColor[] = ['gold', 'white', 'ice', 'emerald', 'ruby'];
  for (let i = 0; i < 230; i++) {
    // Keep a gentle clear tunnel right on the exact spark center so Act I void stays pristine
    const x = (rng() - 0.5) * 96;
    const y = (rng() - 0.46) * 48;
    const z = -28 + rng() * 90;
    const isBokeh = i % 7 === 0;
    const colIdx = i % 11 === 0 ? 3 : i % 13 === 0 ? 4 : i % 3 === 0 ? 2 : i % 2 === 0 ? 0 : 1;
    out.push({
      x,
      y,
      z,
      size: isBokeh ? 0.55 + rng() * 0.65 : 0.12 + rng() * 0.22,
      alpha: isBokeh ? 0.22 + rng() * 0.22 : 0.45 + rng() * 0.5,
      phase: rng() * Math.PI * 2,
      color: palette[colIdx],
      isBokeh,
    });
  }
  return out;
}

let cachedDataset: IntroEntityDataset | null = null;

export function getIntroEntities(): IntroEntityDataset {
  if (cachedDataset) return cachedDataset;
  const rng = makeRng(20251225);
  cachedDataset = {
    reindeer: buildReindeer(rng),
    snowflake: buildSnowflakePortal(rng),
    bells: buildTwinBellsAndBow(rng),
    ornaments: buildHolidayOrnaments(rng),
    shockwave: buildShockwave(rng),
    depthStars: buildDepthStars(rng),
  };
  return cachedDataset;
}
