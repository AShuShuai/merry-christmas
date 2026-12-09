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
    const target = sampleTreeTarget(rng, -6.4, 6.7);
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

  interface Vec3 {
    x: number;
    y: number;
    z: number;
  }

  const evalCubic3D = (p0: Vec3, p1: Vec3, p2: Vec3, p3: Vec3, t: number): Vec3 => {
    const u = 1 - t;
    const tt = t * t;
    const uu = u * u;
    const uuu = uu * u;
    const ttt = tt * t;
    return {
      x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
      y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
      z: uuu * p0.z + 3 * uu * t * p1.z + 3 * u * tt * p2.z + ttt * p3.z,
    };
  };

  const sampleCurve3D = (
    p0: Vec3,
    p1: Vec3,
    p2: Vec3,
    p3: Vec3,
    count: number,
    jitter: number,
    colorFn: (t: number, idx: number) => IntroParticleColor,
    sizeBase: number,
    revealStart: number,
    revealEnd: number,
    accentAtTip = false,
    connectFiligree = true
  ) => {
    let prev = -1;
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const pt = evalCubic3D(p0, p1, p2, p3, t);
      const isTip = accentAtTip && i === count - 1;
      prev = pushPoint(
        pt.x + (rng() - 0.5) * jitter,
        pt.y + (rng() - 0.5) * jitter,
        pt.z + (rng() - 0.5) * jitter,
        colorFn(t, i),
        sizeBase * (isTip ? 1.35 : 0.85 + rng() * 0.38),
        revealStart + (revealEnd - revealStart) * t,
        isTip,
        connectFiligree ? prev : -1
      );
    }
  };

  // Sculpted 3D tapered cylindrical bone/limb segment with realistic volume
  const sampleLimbSegment = (
    a: Vec3,
    b: Vec3,
    rStart: number,
    rEnd: number,
    rings: number,
    ptsPerRing: number,
    revealStart: number,
    revealEnd: number,
    accentEnd = false
  ) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const len = Math.max(0.001, Math.hypot(dx, dy, dz));
    const tx = dx / len;
    const ty = dy / len;
    const tz = dz / len;
    // Perpendicular orthonormal frame (u, v)
    let ux = -ty;
    let uy = tx;
    let uz = 0;
    const uLen = Math.hypot(ux, uy, uz);
    if (uLen > 0.001) {
      ux /= uLen;
      uy /= uLen;
    } else {
      ux = 1;
      uy = 0;
      uz = 0;
    }
    const vx = ty * uz - tz * uy;
    const vy = tz * ux - tx * uz;
    const vz = tx * uy - ty * ux;

    let spinePrev = -1;
    for (let r = 0; r < rings; r++) {
      const f = rings === 1 ? 0 : r / (rings - 1);
      const cx = a.x + dx * f;
      const cy = a.y + dy * f;
      const cz = a.z + dz * f;
      const rad = rStart + (rEnd - rStart) * f;
      const rev = revealStart + (revealEnd - revealStart) * f;

      // Central illuminated bone spine filigree
      spinePrev = pushPoint(
        cx,
        cy,
        cz,
        f > 0.72 ? 'white' : 'gold',
        0.13,
        rev,
        accentEnd && r === rings - 1,
        spinePrev
      );

      for (let k = 0; k < ptsPerRing; k++) {
        const theta = (k / ptsPerRing) * Math.PI * 2 + r * 0.6;
        const cT = Math.cos(theta);
        const sT = Math.sin(theta);
        const px = cx + (ux * cT + vx * sT) * rad;
        const py = cy + (uy * cT + vy * sT) * rad;
        const pz = cz + (uz * cT + vz * sT) * rad;
        const isFrontRim = cT > 0.35;
        pushPoint(
          px,
          py,
          pz,
          isFrontRim ? 'white' : k % 3 === 0 ? 'gold' : 'white',
          0.11 + rng() * 0.04,
          rev
        );
      }
    }
  };

  // =========================================================================
  // 1. REALISTIC 3D VOLUMETRIC STAG TORSO (15 anatomical cross-sections!)
  //    Rump -> Muscular Hindquarter -> Athletic Flank -> Deep Ribcage -> Withers/Chest
  // =========================================================================
  const torsoSlices: { x: number; cy: number; ry: number; rz: number }[] = [
    { x: -2.62, cy: 0.02, ry: 0.34, rz: 0.32 }, // Tail base / croup
    { x: -2.35, cy: 0.08, ry: 0.64, rz: 0.56 }, // Upper hindquarters
    { x: -1.98, cy: 0.12, ry: 0.74, rz: 0.62 }, // Broad muscular pelvis
    { x: -1.55, cy: 0.14, ry: 0.62, rz: 0.52 }, // Athletic hip taper
    { x: -1.12, cy: 0.15, ry: 0.53, rz: 0.46 }, // Sleek waist / loin
    { x: -0.68, cy: 0.13, ry: 0.58, rz: 0.50 }, // Mid barrel
    { x: -0.22, cy: 0.12, ry: 0.68, rz: 0.56 }, // Ribcage widening
    { x: 0.24, cy: 0.13, ry: 0.76, rz: 0.62 },  // Deep ribcage
    { x: 0.68, cy: 0.16, ry: 0.82, rz: 0.66 },  // Broad chest & shoulders
    { x: 1.08, cy: 0.22, ry: 0.80, rz: 0.64 },  // Muscular withers peak
    { x: 1.44, cy: 0.22, ry: 0.68, rz: 0.54 },  // Front shoulder / brisket
    { x: 1.72, cy: 0.24, ry: 0.46, rz: 0.38 },  // Chest front prow
  ];

  let prevBack = -1;
  let prevBelly = -1;
  let prevSideL = -1;
  let prevSideR = -1;

  for (let s = 0; s < torsoSlices.length; s++) {
    const sl = torsoSlices[s];
    const u = s / (torsoSlices.length - 1);
    const rev = 0.08 + u * 0.48;

    // Dorsal spine ridge (bright starlight rim along the back!)
    prevBack = pushPoint(sl.x, sl.cy + sl.ry, 0, 'white', 0.16, rev, s === 9, prevBack);
    // Lower brisket / belly contour
    prevBelly = pushPoint(sl.x, sl.cy - sl.ry, 0, s > 7 ? 'white' : 'gold', 0.14, rev, false, prevBelly);
    // Left & right lateral flank contours (gives crisp 3D volume from low-angle & orbital views!)
    prevSideL = pushPoint(sl.x, sl.cy + sl.ry * 0.18, sl.rz, 'gold', 0.13, rev, false, prevSideL);
    prevSideR = pushPoint(sl.x, sl.cy + sl.ry * 0.18, -sl.rz, 'gold', 0.13, rev, false, prevSideR);

    // Sculpted 3D elliptical ribcage stardust rings
    const ringPts = 12;
    for (let k = 0; k < ringPts; k++) {
      const theta = (k / ringPts) * Math.PI * 2 + s * 0.27;
      const py = sl.cy + Math.sin(theta) * sl.ry;
      const pz = Math.cos(theta) * sl.rz;
      const isTopRim = Math.sin(theta) > 0.42;
      const col: IntroParticleColor = isTopRim
        ? 'white'
        : k % 5 === 0
          ? 'ice'
          : 'gold';
      pushPoint(
        sl.x + (rng() - 0.5) * 0.1,
        py + (rng() - 0.5) * 0.04,
        pz + (rng() - 0.5) * 0.04,
        col,
        isTopRim ? 0.14 : 0.11 + rng() * 0.04,
        rev
      );
    }
  }

  // Graceful uplifted white-tipped deer tail
  sampleCurve3D(
    { x: -2.62, y: 0.28, z: 0 },
    { x: -3.02, y: 0.56, z: 0 },
    { x: -3.22, y: 0.88, z: 0.04 },
    { x: -3.04, y: 1.08, z: 0 },
    10,
    0.05,
    (t) => (t > 0.45 ? 'white' : 'gold'),
    0.14,
    0.06,
    0.18,
    true
  );

  // =========================================================================
  // 2. PROUD SCULPTED 3D NECK, MANE RUFF & REALISTIC HEAD (EYES, SNOUT, EARS!)
  // =========================================================================
  const neckSlices: { x: number; y: number; rx: number; rz: number }[] = [
    { x: 1.38, y: 0.62, rx: 0.54, rz: 0.46 },
    { x: 1.56, y: 0.96, rx: 0.48, rz: 0.41 },
    { x: 1.72, y: 1.30, rx: 0.42, rz: 0.36 },
    { x: 1.88, y: 1.64, rx: 0.37, rz: 0.32 },
    { x: 2.02, y: 1.96, rx: 0.32, rz: 0.28 },
    { x: 2.16, y: 2.24, rx: 0.28, rz: 0.25 },
  ];

  let prevNeckCrest = -1;
  let prevThroat = -1;
  for (let n = 0; n < neckSlices.length; n++) {
    const ns = neckSlices[n];
    const u = n / (neckSlices.length - 1);
    const rev = 0.52 + u * 0.2;
    // Proud rear neck crest & graceful front throatline
    prevNeckCrest = pushPoint(ns.x - ns.rx * 0.85, ns.y + 0.14, 0, 'white', 0.15, rev, false, prevNeckCrest);
    prevThroat = pushPoint(ns.x + ns.rx * 0.95, ns.y - 0.12, 0, 'gold', 0.15, rev, false, prevThroat);
    // Volumetric neck stardust ring (slightly denser on lower ruff!)
    const ringPts = 9;
    for (let k = 0; k < ringPts; k++) {
      const th = (k / ringPts) * Math.PI * 2 + n * 0.4;
      pushPoint(
        ns.x + Math.cos(th) * ns.rx * 0.85,
        ns.y + Math.sin(th) * 0.12,
        Math.sin(th) * ns.rz,
        Math.cos(th) > 0.3 ? 'white' : 'gold',
        0.12 + rng() * 0.04,
        rev
      );
    }
  }

  // Realistic 3D Deer Head: Cranium -> Forehead Slope -> Tapered Muzzle -> Jawline
  const headSlices: { x: number; cy: number; ry: number; rz: number }[] = [
    { x: 2.18, cy: 2.34, ry: 0.34, rz: 0.30 }, // Poll / back of cranium
    { x: 2.42, cy: 2.36, ry: 0.36, rz: 0.32 }, // Brow ridge / eyes
    { x: 2.68, cy: 2.28, ry: 0.31, rz: 0.27 }, // Cheekbone
    { x: 2.98, cy: 2.18, ry: 0.24, rz: 0.21 }, // Upper bridge of snout
    { x: 3.26, cy: 2.08, ry: 0.18, rz: 0.16 }, // Tapered muzzle
    { x: 3.50, cy: 2.02, ry: 0.12, rz: 0.12 }, // Delicate nose tip
  ];

  let prevHeadTop = -1;
  let prevJaw = -1;
  for (let h = 0; h < headSlices.length; h++) {
    const hs = headSlices[h];
    const u = h / (headSlices.length - 1);
    const rev = 0.7 + u * 0.14;
    prevHeadTop = pushPoint(hs.x, hs.cy + hs.ry, 0, 'white', 0.15, rev, false, prevHeadTop);
    prevJaw = pushPoint(hs.x, hs.cy - hs.ry, 0, 'gold', 0.14, rev, false, prevJaw);
    const ringPts = h === headSlices.length - 1 ? 6 : 8;
    for (let k = 0; k < ringPts; k++) {
      const th = (k / ringPts) * Math.PI * 2;
      pushPoint(
        hs.x,
        hs.cy + Math.sin(th) * hs.ry,
        Math.cos(th) * hs.rz,
        h >= 4 ? 'white' : 'gold',
        0.12,
        rev
      );
    }
  }

  // Luminous Twin Star-Eyes (left & right on cheekbones) + subtle golden nose glint
  pushPoint(2.58, 2.34, 0.27, 'white', 0.22, 0.78, true);
  pushPoint(2.58, 2.34, -0.27, 'white', 0.22, 0.78, true);
  pushPoint(3.56, 2.04, 0, 'gold', 0.22, 0.84, true);

  // Two Cupped, Leaf-Shaped Alert 3D Ears (tilted back and slightly outward!)
  for (const side of [-1, 1]) {
    sampleCurve3D(
      { x: 2.18, y: 2.52, z: side * 0.22 },
      { x: 1.88, y: 2.78, z: side * 0.44 },
      { x: 1.62, y: 3.04, z: side * 0.54 },
      { x: 1.48, y: 3.16, z: side * 0.56 },
      8,
      0.02,
      () => 'white',
      0.12,
      0.74,
      0.82,
      true
    );
    sampleCurve3D(
      { x: 2.18, y: 2.48, z: side * 0.26 },
      { x: 1.94, y: 2.66, z: side * 0.52 },
      { x: 1.72, y: 2.92, z: side * 0.6 },
      { x: 1.48, y: 3.16, z: side * 0.56 },
      7,
      0.02,
      () => 'gold',
      0.11,
      0.74,
      0.82
    );
  }

  // =========================================================================
  // 3. ANATOMICALLY ARTICULATED 3D LEGS (Shoulder/Hip -> Knee/Hock -> Cannon -> Hoof!)
  // =========================================================================
  // Front-Right Leg (gracefully extended forward in mid-bound)
  sampleLimbSegment({ x: 1.24, y: -0.08, z: 0.36 }, { x: 1.48, y: -0.78, z: 0.34 }, 0.24, 0.14, 5, 5, 0.52, 0.64);
  sampleLimbSegment({ x: 1.48, y: -0.78, z: 0.34 }, { x: 2.34, y: -0.58, z: 0.30 }, 0.14, 0.10, 5, 4, 0.64, 0.74);
  sampleLimbSegment({ x: 2.34, y: -0.58, z: 0.30 }, { x: 3.36, y: -1.16, z: 0.26 }, 0.09, 0.07, 6, 4, 0.74, 0.85, true);

  // Front-Left Leg (tucked dynamically beneath chest)
  sampleLimbSegment({ x: 1.08, y: -0.14, z: -0.36 }, { x: 1.22, y: -0.84, z: -0.34 }, 0.24, 0.14, 5, 5, 0.50, 0.62);
  sampleLimbSegment({ x: 1.22, y: -0.84, z: -0.34 }, { x: 1.92, y: -1.32, z: -0.30 }, 0.14, 0.10, 5, 4, 0.62, 0.72);
  sampleLimbSegment({ x: 1.92, y: -1.32, z: -0.30 }, { x: 1.38, y: -2.18, z: -0.26 }, 0.09, 0.07, 6, 4, 0.72, 0.83, true);

  // Hind-Right Leg (muscular upper thigh -> sharp hock -> powerful rear thrust!)
  sampleLimbSegment({ x: -2.14, y: 0.12, z: 0.38 }, { x: -1.92, y: -0.72, z: 0.36 }, 0.32, 0.18, 5, 5, 0.12, 0.24);
  sampleLimbSegment({ x: -1.92, y: -0.72, z: 0.36 }, { x: -2.96, y: -1.24, z: 0.32 }, 0.17, 0.11, 5, 4, 0.24, 0.34);
  sampleLimbSegment({ x: -2.96, y: -1.24, z: 0.32 }, { x: -4.28, y: -2.22, z: 0.28 }, 0.10, 0.07, 6, 4, 0.34, 0.45, true);

  // Hind-Left Leg (trailing dynamic leap extension)
  sampleLimbSegment({ x: -2.02, y: 0.08, z: -0.38 }, { x: -1.78, y: -0.78, z: -0.36 }, 0.32, 0.18, 5, 5, 0.14, 0.26);
  sampleLimbSegment({ x: -1.78, y: -0.78, z: -0.36 }, { x: -2.62, y: -1.48, z: -0.32 }, 0.17, 0.11, 5, 4, 0.26, 0.36);
  sampleLimbSegment({ x: -2.62, y: -1.48, z: -0.32 }, { x: -3.66, y: -2.62, z: -0.28 }, 0.10, 0.07, 6, 4, 0.36, 0.48, true);

  // =========================================================================
  // 4. ROYAL 10-POINT 3D BRANCHING ANTLER CROWN (Symmetrical sweeping 3D curves!)
  // =========================================================================
  for (const side of [-1, 1]) {
    // Sweeping main beam curving outward in Z (0.16 -> 1.18) and up to royal crown!
    sampleCurve3D(
      { x: 2.28, y: 2.62, z: side * 0.16 },
      { x: 2.02, y: 3.32, z: side * 0.62 },
      { x: 1.54, y: 3.92, z: side * 1.05 },
      { x: 0.96, y: 4.52, z: side * 1.16 },
      24,
      0.03,
      (t) => (t > 0.62 ? 'white' : 'gold'),
      0.15,
      0.74,
      0.98,
      true
    );
    // Tine 1: Brow tine curving sharply forward & up over the forehead
    sampleCurve3D(
      { x: 2.22, y: 2.86, z: side * 0.30 },
      { x: 2.68, y: 3.06, z: side * 0.46 },
      { x: 3.08, y: 3.36, z: side * 0.52 },
      { x: 3.24, y: 3.68, z: side * 0.50 },
      11,
      0.02,
      () => 'gold',
      0.13,
      0.8,
      0.92,
      true
    );
    // Tine 2: Bez tine rising gracefully forward-up
    sampleCurve3D(
      { x: 2.04, y: 3.22, z: side * 0.54 },
      { x: 2.38, y: 3.58, z: side * 0.72 },
      { x: 2.62, y: 3.92, z: side * 0.80 },
      { x: 2.74, y: 4.24, z: side * 0.78 },
      10,
      0.02,
      () => 'gold',
      0.13,
      0.83,
      0.95,
      true
    );
    // Tine 3: Trez tine tall upward spire
    sampleCurve3D(
      { x: 1.68, y: 3.74, z: side * 0.88 },
      { x: 1.88, y: 4.18, z: side * 1.04 },
      { x: 2.02, y: 4.54, z: side * 1.10 },
      { x: 2.08, y: 4.86, z: side * 1.06 },
      10,
      0.02,
      (t) => (t > 0.65 ? 'white' : 'gold'),
      0.13,
      0.86,
      0.98,
      true
    );
    // Tine 4: Royal Crown inner fork
    sampleCurve3D(
      { x: 1.32, y: 4.14, z: side * 1.08 },
      { x: 1.38, y: 4.56, z: side * 1.18 },
      { x: 1.48, y: 4.88, z: side * 1.16 },
      { x: 1.54, y: 5.12, z: side * 1.08 },
      9,
      0.02,
      () => 'white',
      0.12,
      0.88,
      1.0,
      true
    );
    // Tine 5: Royal Crown outer back point
    sampleCurve3D(
      { x: 1.12, y: 4.34, z: side * 1.14 },
      { x: 0.84, y: 4.62, z: side * 1.28 },
      { x: 0.58, y: 4.86, z: side * 1.32 },
      { x: 0.44, y: 5.04, z: side * 1.24 },
      8,
      0.02,
      () => 'white',
      0.12,
      0.9,
      1.0,
      true
    );
  }

  // =========================================================================
  // 5. CELESTIAL CONSTELLATION STAR-NODES & SWEEPING HOOF STARDUST TRAILS
  // =========================================================================
  const constellationNodes: Vec3[] = [
    { x: -2.25, y: 0.25, z: 0.52 },
    { x: -1.15, y: 0.42, z: 0.46 },
    { x: 0.15, y: 0.58, z: 0.58 },
    { x: 1.12, y: 0.76, z: 0.58 },
    { x: 1.98, y: 2.02, z: 0.28 },
    { x: 1.25, y: -0.22, z: 0.54 },
    { x: -0.15, y: -0.45, z: 0.52 },
    { x: -1.85, y: -0.35, z: 0.52 },
  ];
  let prevNode = -1;
  for (let c = 0; c < constellationNodes.length; c++) {
    const cn = constellationNodes[c];
    prevNode = pushPoint(cn.x, cn.y, cn.z, 'white', 0.22, 0.3 + c * 0.06, true, prevNode);
  }

  // Sweeping celestial aurora stardust ribbons trailing gracefully behind the bounding hooves
  sampleCurve3D(
    { x: -4.25, y: -2.22, z: 0.28 },
    { x: -6.1, y: -2.45, z: 0.55 },
    { x: -8.1, y: -1.45, z: 0.15 },
    { x: -10.4, y: -2.25, z: -0.25 },
    32,
    0.28,
    (t, i) => (i % 4 === 0 ? 'emerald' : t < 0.35 ? 'white' : 'gold'),
    0.15,
    0.0,
    0.34,
    false,
    false
  );
  sampleCurve3D(
    { x: -3.55, y: -2.55, z: -0.28 },
    { x: -5.4, y: -1.65, z: -0.55 },
    { x: -7.4, y: -2.55, z: -0.18 },
    { x: -9.8, y: -1.65, z: 0.22 },
    26,
    0.26,
    (t) => (t < 0.45 ? 'gold' : 'ice'),
    0.13,
    0.02,
    0.36,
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
