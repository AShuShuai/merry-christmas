/**
 * Pre-computed 3D particle sculptures for the 4-Act Cinematic Christmas Intro.
 * Zero per-frame allocations: all ~1,150 particles and their tree-cone metamorphosis
 * targets (万象归树) are deterministically generated once at startup.
 */

export type IntroParticleColor = 'gold' | 'white' | 'emerald' | 'ruby' | 'ice';
export type IntroEntityGroup = 'reindeer' | 'snowflake' | 'bells' | 'ornaments';

export interface IntroEntityParticle {
  group: IntroEntityGroup;
  /** Local 3D coordinates in the entity's own space */
  x: number;
  y: number;
  z: number;
  /** Pre-assigned destination on the real Christmas tree cone for Act III metamorphosis */
  tx: number;
  ty: number;
  tz: number;
  /** Swirl parameters for helical convergence streams */
  swirlTurns: number;
  swirlRadius: number;
  color: IntroParticleColor;
  size: number;
  phase: number;
  accent: boolean;
  /** 0..1 progressive reveal order along the sculpture */
  revealOrder: number;
}

export interface ShockwaveMote {
  angle: number;
  tilt: number;
  speed: number;
  size: number;
  phase: number;
  color: IntroParticleColor;
}

export interface IntroEntityDataset {
  reindeer: IntroEntityParticle[];
  snowflake: IntroEntityParticle[];
  bells: IntroEntityParticle[];
  ornaments: IntroEntityParticle[];
  shockwave: ShockwaveMote[];
}

// Deterministic fast PRNG (Mulberry32) so sculptures are pixel-consistent across reloads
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

/**
 * Generates a realistic target point directly on the existing Christmas tree cone
 * (matching tree geometry: y in [-8.8, +6.95], base radius ~6.9 tapering to apex).
 */
function sampleTreeTarget(rng: () => number, yMin = -8.7, yMax = 6.8): {
  tx: number;
  ty: number;
  tz: number;
  swirlTurns: number;
  swirlRadius: number;
} {
  // Slight bias toward lower/mid boughs where the tree surface area is wider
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
    swirlTurns: (rng() < 0.5 ? 1 : -1) * (1.1 + rng() * 1.3),
    swirlRadius: 1.4 + rng() * 2.8,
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
    accent = false
  ) => {
    const target = sampleTreeTarget(rng, -6.2, 6.7);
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
    });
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
    accentAtTips = false
  ) => {
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const pt = evalCubicBezier(p0, p1, p2, p3, t);
      const jitterX = (rng() - 0.5) * 0.06;
      const jitterY = (rng() - 0.5) * 0.06;
      const z = zBase + (rng() - 0.5) * 2 * zSpread;
      const isTip = accentAtTips && (i === count - 1 || i === 0);
      pushPoint(
        pt.x + jitterX,
        pt.y + jitterY,
        z,
        colorFn(t, i),
        sizeBase * (0.85 + rng() * 0.45),
        revealStart + (revealEnd - revealStart) * t,
        isTip
      );
    }
  };

  // 1. Torso Spine (graceful arched back from rump -> withers) & Deep Chest/Belly (Z ±0.40)
  sampleCurve(
    { x: -2.55, y: 0.22 },
    { x: -1.45, y: 0.78 },
    { x: 0.15, y: 0.48 },
    { x: 1.35, y: 0.92 },
    44,
    0,
    0.38,
    (t) => (t > 0.65 ? 'gold' : 'white'),
    0.17,
    0.15,
    0.65
  );
  sampleCurve(
    { x: -2.42, y: -0.58 },
    { x: -1.05, y: -0.78 },
    { x: 0.45, y: -0.92 },
    { x: 1.65, y: -0.22 },
    42,
    0,
    0.4,
    (t, i) => (i % 4 === 0 ? 'emerald' : t > 0.5 ? 'gold' : 'white'),
    0.16,
    0.18,
    0.68
  );
  // Rump closure & lifted festive tail
  sampleCurve(
    { x: -2.55, y: 0.22 },
    { x: -2.92, y: 0.02 },
    { x: -2.85, y: -0.42 },
    { x: -2.42, y: -0.58 },
    16,
    0,
    0.34,
    () => 'gold',
    0.15,
    0.12,
    0.26
  );
  sampleCurve(
    { x: -2.65, y: 0.25 },
    { x: -3.05, y: 0.52 },
    { x: -3.22, y: 0.78 },
    { x: -3.05, y: 0.96 },
    10,
    0,
    0.12,
    () => 'white',
    0.14,
    0.12,
    0.22,
    true
  );

  // Volumetric interior stardust ribs inside the torso (makes it read cleanly in 3D!)
  for (let i = 0; i < 46; i++) {
    const u = rng();
    const x = -2.35 + u * 3.8;
    const topY = 0.42 + Math.sin(u * Math.PI) * 0.24 + u * 0.3;
    const botY = -0.68 - Math.sin(u * Math.PI) * 0.16 + u * 0.26;
    const v = rng();
    const y = botY + (topY - botY) * v;
    const ribRadius = 0.38 * Math.sin(Math.max(0.08, Math.min(0.92, v)) * Math.PI);
    const z = (rng() < 0.5 ? -1 : 1) * ribRadius * (0.45 + 0.55 * rng());
    pushPoint(
      x,
      y,
      z,
      i % 5 === 0 ? 'emerald' : i % 3 === 0 ? 'white' : 'gold',
      0.13 + rng() * 0.07,
      0.22 + u * 0.45
    );
  }

  // 2. Proud Arched Neck, Sculpted Head, Ear & Luminous Nose (Z ±0.16)
  sampleCurve(
    { x: 1.35, y: 0.92 },
    { x: 1.75, y: 1.48 },
    { x: 2.02, y: 2.02 },
    { x: 2.28, y: 2.42 },
    26,
    0,
    0.18,
    () => 'gold',
    0.17,
    0.58,
    0.78
  );
  sampleCurve(
    { x: 1.65, y: -0.22 },
    { x: 2.15, y: 0.42 },
    { x: 2.38, y: 1.18 },
    { x: 2.52, y: 1.88 },
    26,
    0,
    0.2,
    (t) => (t < 0.4 ? 'white' : 'gold'),
    0.16,
    0.55,
    0.76
  );
  // Head crown -> snout -> lower jaw
  sampleCurve(
    { x: 2.28, y: 2.42 },
    { x: 2.72, y: 2.58 },
    { x: 3.12, y: 2.32 },
    { x: 3.45, y: 2.08 },
    18,
    0,
    0.14,
    () => 'white',
    0.15,
    0.74,
    0.86
  );
  sampleCurve(
    { x: 2.52, y: 1.88 },
    { x: 2.92, y: 1.86 },
    { x: 3.24, y: 1.92 },
    { x: 3.45, y: 2.08 },
    14,
    0,
    0.13,
    () => 'gold',
    0.14,
    0.75,
    0.86
  );
  // Subtle ears + warm ruby-gold nose beacon
  sampleCurve(
    { x: 2.22, y: 2.44 },
    { x: 2.02, y: 2.75 },
    { x: 1.92, y: 2.86 },
    { x: 2.12, y: 2.76 },
    8,
    0.14,
    0.05,
    () => 'white',
    0.13,
    0.78,
    0.84
  );
  pushPoint(3.48, 2.09, 0, 'ruby', 0.24, 0.86, true);
  pushPoint(3.46, 2.1, 0, 'gold', 0.18, 0.86, true);

  // 3. Leaping Forelegs (extended & tucked, Z = ±0.16)
  // Front-right foreleg reaching gracefully forward
  sampleCurve(
    { x: 1.48, y: -0.35 },
    { x: 2.22, y: -0.62 },
    { x: 2.85, y: -0.32 },
    { x: 3.38, y: -0.82 },
    26,
    0.16,
    0.09,
    (t) => (t > 0.7 ? 'white' : 'gold'),
    0.15,
    0.6,
    0.84,
    true
  );
  // Front-left foreleg bent gracefully under chest
  sampleCurve(
    { x: 1.22, y: -0.48 },
    { x: 1.72, y: -1.18 },
    { x: 1.38, y: -1.78 },
    { x: 1.85, y: -2.28 },
    24,
    -0.16,
    0.09,
    (t) => (t > 0.7 ? 'white' : 'gold'),
    0.14,
    0.58,
    0.82,
    true
  );

  // 4. Dynamic Extended Hindlegs (pushing off into the sky, Z = ±0.18)
  sampleCurve(
    { x: -2.28, y: -0.45 },
    { x: -2.95, y: -1.12 },
    { x: -3.55, y: -1.55 },
    { x: -4.25, y: -2.02 },
    28,
    0.18,
    0.09,
    (t) => (t > 0.65 ? 'white' : 'gold'),
    0.15,
    0.1,
    0.4,
    true
  );
  sampleCurve(
    { x: -2.02, y: -0.58 },
    { x: -2.45, y: -1.35 },
    { x: -2.95, y: -1.95 },
    { x: -3.48, y: -2.52 },
    24,
    -0.18,
    0.09,
    (t) => (t > 0.65 ? 'white' : 'gold'),
    0.14,
    0.12,
    0.42,
    true
  );

  // 5. Branching Golden Antlers (Twin left/right beams at Z = ±0.22 with 3 elegant tines each!)
  for (const side of [-1, 1]) {
    const zBeam = side * 0.22;
    const xOff = side > 0 ? 0.04 : -0.06;
    // Main sweeping beam
    sampleCurve(
      { x: 2.38 + xOff, y: 2.48 },
      { x: 2.15 + xOff, y: 3.18 },
      { x: 1.72 + xOff, y: 3.68 },
      { x: 1.15 + xOff, y: 4.18 },
      22,
      zBeam,
      0.08,
      (t) => (t > 0.7 ? 'white' : 'gold'),
      0.14,
      0.78,
      0.96,
      true
    );
    // Brow tine (forward)
    sampleCurve(
      { x: 2.32 + xOff, y: 2.86 },
      { x: 2.68 + xOff, y: 3.16 },
      { x: 2.95 + xOff, y: 3.38 },
      { x: 3.12 + xOff, y: 3.62 },
      10,
      zBeam * 1.15,
      0.06,
      () => 'gold',
      0.13,
      0.84,
      0.95,
      true
    );
    // Mid tine (upward)
    sampleCurve(
      { x: 1.98 + xOff, y: 3.36 },
      { x: 2.18 + xOff, y: 3.74 },
      { x: 2.35 + xOff, y: 4.02 },
      { x: 2.42 + xOff, y: 4.28 },
      9,
      zBeam * 1.25,
      0.06,
      () => 'gold',
      0.13,
      0.86,
      0.98,
      true
    );
    // Crown fork tine
    sampleCurve(
      { x: 1.56 + xOff, y: 3.76 },
      { x: 1.65 + xOff, y: 4.15 },
      { x: 1.76 + xOff, y: 4.42 },
      { x: 1.84 + xOff, y: 4.62 },
      8,
      zBeam * 1.32,
      0.05,
      () => 'white',
      0.12,
      0.88,
      1.0,
      true
    );
  }

  // 6. Flowing Golden-Emerald Stardust Sleigh / Hoof Ribbon Trails streaming behind!
  sampleCurve(
    { x: -3.85, y: -1.85 },
    { x: -5.4, y: -2.25 },
    { x: -6.9, y: -1.35 },
    { x: -8.6, y: -2.1 },
    30,
    0.15,
    0.35,
    (t, i) => (i % 4 === 0 ? 'emerald' : t < 0.4 ? 'white' : 'gold'),
    0.15,
    0.0,
    0.35
  );
  sampleCurve(
    { x: -2.95, y: -0.2 },
    { x: -4.8, y: 0.35 },
    { x: -6.4, y: -0.65 },
    { x: -8.2, y: -0.15 },
    24,
    -0.15,
    0.35,
    (t) => (t < 0.5 ? 'gold' : 'emerald'),
    0.13,
    0.02,
    0.38
  );

  return out;
}

function buildSnowflake(rng: () => number): IntroEntityParticle[] {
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
    const target = sampleTreeTarget(rng, -2.5, 6.8);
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
    });
  };

  // Radiant champagne-diamond center jewel
  pushPt(0, 0, 0, 'gold', 0.28, 0.0, true);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    pushPt(Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0.14, 'gold', 0.16, 0.08);
    pushPt(Math.cos(a) * 0.36, Math.sin(a) * 0.36, -0.14, 'gold', 0.16, 0.08);
  }

  // Exact 6-fold hexagonal crystal symmetry with beveled 3D thickness
  for (let arm = 0; arm < 6; arm++) {
    const baseA = (arm * Math.PI) / 3;
    const cosA = Math.cos(baseA);
    const sinA = Math.sin(baseA);
    const nextA = ((arm + 1) * Math.PI) / 3;

    // Primary crystal spine (r = 0.35 -> 3.45)
    const spineCount = 16;
    for (let i = 0; i < spineCount; i++) {
      const f = i / (spineCount - 1);
      const r = 0.38 + f * 3.08;
      // 3D crystal bevel ridge thick near center, crisp razor tip at r = 3.45
      const zBevel = (i % 2 === 0 ? 1 : -1) * (1 - f) * 0.16;
      const isTip = i === spineCount - 1;
      pushPt(
        cosA * r,
        sinA * r,
        zBevel,
        isTip ? 'white' : f < 0.25 ? 'gold' : i % 3 === 0 ? 'ice' : 'white',
        isTip ? 0.24 : 0.15,
        0.1 + f * 0.78,
        isTip || i === 10
      );
    }

    // Inner filigree hexagon bridge connecting adjacent arms (r = 1.05)
    for (let s = 1; s <= 4; s++) {
      const frac = s / 5;
      const x1 = cosA * 1.05;
      const y1 = sinA * 1.05;
      const x2 = Math.cos(nextA) * 1.05;
      const y2 = Math.sin(nextA) * 1.05;
      pushPt(
        x1 + (x2 - x1) * frac,
        y1 + (y2 - y1) * frac,
        (s % 2 === 0 ? 0.1 : -0.1),
        s === 2 || s === 3 ? 'gold' : 'ice',
        0.13,
        0.24 + frac * 0.2
      );
    }

    // 3 dendritic fractal branch tiers angled at ±60° along each arm
    const branchTiers = [
      { rOrigin: 1.35, len: 0.92, count: 5 },
      { rOrigin: 2.15, len: 0.85, count: 5 },
      { rOrigin: 2.82, len: 0.52, count: 3 },
    ];
    for (const tier of branchTiers) {
      const ox = cosA * tier.rOrigin;
      const oy = sinA * tier.rOrigin;
      for (const side of [-1, 1]) {
        const ba = baseA + side * (Math.PI / 3);
        const bc = Math.cos(ba);
        const bs = Math.sin(ba);
        for (let b = 1; b <= tier.count; b++) {
          const bf = b / tier.count;
          const d = tier.len * bf;
          pushPt(
            ox + bc * d,
            oy + bs * d,
            side * (1 - bf) * 0.08,
            bf > 0.8 ? 'white' : 'ice',
            bf > 0.8 ? 0.15 : 0.12,
            0.35 + (tier.rOrigin / 3.5) * 0.5 + bf * 0.14,
            b === tier.count && tier.rOrigin > 2.0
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
    accent = false
  ) => {
    const target = sampleTreeTarget(rng, -8.6, 3.6);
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
    });
  };

  // Two symmetric 3D sculpted Christmas bells (Bézier profile surface of revolution!)
  const bellConfigs = [
    { cx: -1.18, cy: -0.25, tilt: 0.34, zOff: 0.12 },
    { cx: 1.18, cy: -0.25, tilt: -0.34, zOff: -0.12 },
  ];

  // Cubic Bézier bell outer silhouette: y from top crown (+1.35) to flared rim (-1.45)
  const bellP0: Vec2 = { x: 0.18, y: 1.35 };
  const bellP1: Vec2 = { x: 0.92, y: 1.18 };
  const bellP2: Vec2 = { x: 0.72, y: -0.42 };
  const bellP3: Vec2 = { x: 1.48, y: -1.42 };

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
      const ringCount = isRim ? 22 : Math.max(8, Math.round(radius * 12));

      for (let k = 0; k < ringCount; k++) {
        const theta = (k / ringCount) * Math.PI * 2 + rIdx * 0.22;
        const lx = Math.cos(theta) * radius;
        const lz = Math.sin(theta) * radius;
        // Tilt around Z
        const rx = lx * cosT - ly * sinT + cfg.cx;
        const ry = lx * sinT + ly * cosT + cfg.cy;
        const rz = lz + cfg.zOff;
        const isRimAccent = isRim && k % 4 === 0;
        pushPt(
          rx,
          ry,
          rz,
          isRim ? (k % 2 === 0 ? 'white' : 'gold') : rIdx % 3 === 0 ? 'white' : 'gold',
          isRim ? 0.18 : 0.14,
          0.12 + t * 0.65,
          isRimAccent
        );
      }
    }

    // Dangling golden bell clapper sphere
    const clapperLocalY = -1.62;
    const clapperX = -clapperLocalY * sinT + cfg.cx;
    const clapperY = clapperLocalY * cosT + cfg.cy;
    for (let c = 0; c < 10; c++) {
      const a = (c / 10) * Math.PI * 2;
      const el = (c % 2 === 0 ? 1 : -1) * 0.14;
      pushPt(
        clapperX + Math.cos(a) * 0.22,
        clapperY + el,
        cfg.zOff + Math.sin(a) * 0.22,
        c % 3 === 0 ? 'white' : 'gold',
        0.18,
        0.78,
        c === 0
      );
    }
  }

  // Ruby Satin Ribbon Bow uniting the twin bells at the top crown (y ≈ +1.25)
  const bowCenterY = 1.28;
  for (const side of [-1, 1]) {
    // Upper bow loop via cubic Bézier
    const loopPts = 18;
    for (let i = 0; i < loopPts; i++) {
      const t = i / (loopPts - 1);
      const pt = evalCubicBezier(
        { x: 0, y: bowCenterY },
        { x: side * 1.45, y: bowCenterY + 1.22 },
        { x: side * 1.72, y: bowCenterY - 0.18 },
        { x: 0, y: bowCenterY - 0.05 },
        t
      );
      const zRibbon = Math.sin(t * Math.PI) * 0.26 * side;
      pushPt(
        pt.x,
        pt.y,
        zRibbon,
        i % 4 === 0 ? 'gold' : 'ruby',
        0.17,
        0.04 + t * 0.35,
        i === Math.floor(loopPts / 2)
      );
    }
    // Flowing ribbon tail below knot
    for (let i = 0; i < 12; i++) {
      const t = i / 11;
      const pt = evalCubicBezier(
        { x: side * 0.12, y: bowCenterY - 0.05 },
        { x: side * 0.52, y: bowCenterY - 0.65 },
        { x: side * 0.38, y: bowCenterY - 1.35 },
        { x: side * 0.85, y: bowCenterY - 1.85 },
        t
      );
      pushPt(pt.x, pt.y, 0.28 + t * 0.12, i % 3 === 0 ? 'gold' : 'ruby', 0.15, 0.2 + t * 0.4);
    }
  }
  // Center velvet bow knot + diamond highlight
  pushPt(0, bowCenterY, 0.3, 'ruby', 0.24, 0.0, true);
  pushPt(0, bowCenterY + 0.05, 0.34, 'gold', 0.2, 0.02, true);

  return out;
}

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
    });
  };

  // 4 Holographic 3D Mini-Gift Wireframe Boxes floating around the bells constellation
  const miniGifts = [
    { x: -4.4, y: -1.6, z: 1.4, s: 0.72, col: 'emerald' as IntroParticleColor },
    { x: 4.3, y: -1.2, z: -1.2, s: 0.68, col: 'ruby' as IntroParticleColor },
    { x: -3.6, y: 2.3, z: -2.0, s: 0.58, col: 'gold' as IntroParticleColor },
    { x: 3.9, y: 2.1, z: 1.8, s: 0.62, col: 'emerald' as IntroParticleColor },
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
          0.14,
          0.15 + gIdx * 0.16 + f * 0.12
        );
      }
    }
    // Golden ribbon cross + top bow star on each holographic gift
    pushPt(g.x, g.y + g.s * 1.12, g.z, 'gold', 0.22, 0.22 + gIdx * 0.16, true);
  });

  // 6 Luminous Orbiting Christmas Bauble Spheres (emerald, ruby, gold stardust clusters)
  const baubles = [
    { x: -3.2, y: 0.4, z: 2.2, r: 0.52, col: 'ruby' as IntroParticleColor },
    { x: 3.1, y: 0.7, z: 1.9, r: 0.48, col: 'emerald' as IntroParticleColor },
    { x: -2.2, y: 3.0, z: 0.6, r: 0.44, col: 'gold' as IntroParticleColor },
    { x: 2.5, y: 2.8, z: -0.9, r: 0.46, col: 'ruby' as IntroParticleColor },
    { x: -1.8, y: -2.6, z: -1.6, r: 0.45, col: 'emerald' as IntroParticleColor },
    { x: 2.2, y: -2.5, z: 1.4, r: 0.45, col: 'gold' as IntroParticleColor },
  ];

  baubles.forEach((b, bIdx) => {
    const pts = 11;
    for (let i = 0; i < pts; i++) {
      // Fibonacci sphere distribution for crisp luminous orb look
      const phi = Math.acos(1 - (2 * (i + 0.5)) / pts);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      pushPt(
        b.x + Math.sin(phi) * Math.cos(theta) * b.r,
        b.y + Math.cos(phi) * b.r,
        b.z + Math.sin(phi) * Math.sin(theta) * b.r,
        i === 0 ? 'white' : b.col,
        0.15,
        0.18 + bIdx * 0.11,
        i === 0
      );
    }
  });

  return out;
}

function buildShockwave(rng: () => number): ShockwaveMote[] {
  const out: ShockwaveMote[] = [];
  const count = 88;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.14;
    out.push({
      angle,
      tilt: (rng() - 0.5) * 1.15,
      speed: 0.62 + rng() * 0.78,
      size: 0.11 + rng() * 0.14,
      phase: rng() * Math.PI * 2,
      color: i % 5 === 0 ? 'white' : i % 7 === 0 ? 'emerald' : 'gold',
    });
  }
  return out;
}

let cachedDataset: IntroEntityDataset | null = null;

/**
 * Returns the singleton pre-computed 3D Christmas entity dataset (~1,150 particles total).
 */
export function getIntroEntities(): IntroEntityDataset {
  if (cachedDataset) return cachedDataset;
  const rng = makeRng(20251225);
  cachedDataset = {
    reindeer: buildReindeer(rng),
    snowflake: buildSnowflake(rng),
    bells: buildTwinBellsAndBow(rng),
    ornaments: buildHolidayOrnaments(rng),
    shockwave: buildShockwave(rng),
  };
  return cachedDataset;
}
