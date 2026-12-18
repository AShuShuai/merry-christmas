import React, { useEffect, useRef, useCallback, useImperativeHandle, forwardRef } from 'react';
import {
  ColorRGB,
  PortraitLoadStatus,
  TreeSettings,
  TreePoint,
  OrbitPoint,
  Sparkle,
  Petal,
  Meteor,
  BurstParticle,
} from '../types';
import { THEMES } from '../config/themes';
import {
  generateSprites,
  makeSprite,
  makeStarlightSprite,
  makeDiamondStarSprite,
  makeGoldenDiamondSprite,
  makeBokehEmberSprite,
  makeSunburstRaysSprite,
  makeSnowflakeSprite,
  makeFluffySnowClumpSprite,
  makeCrystalSnowflakeSprite,
  makeSnowBokehSprite,
} from '../engine/sprites';
import { createProjector, ProjectionResult } from '../engine/projection';
import {
  blendIntroToRest,
  CinematicIntroFrame,
  CinematicSubtitleState,
  evaluateCinematicIntro,
  evaluateThrownStarPosition,
  getRestingIntroFrame,
  getWaitingIntroFrame,
  shortestAngleDiff,
  SKIP_BLEND_DURATION,
} from '../engine/cinematicIntro';
import {
  ENTITY_STATIONS,
  getIntroEntities,
  IntroEntityParticle,
  IntroParticleColor,
} from '../engine/introEntities';
import { processPortraitImage } from '../engine/portraitProcessor';
import type { PortraitTargets } from '../engine/portraitProcessor';
import { chimeAudio } from '../utils/audio';

const TAU = Math.PI * 2;

interface StarParticle3D {
  x: number;
  y: number;
  z: number;
  size: number;
  phase: number;
  kind: 'core' | 'rim' | 'ridge' | 'halo';
}

interface Snowflake {
  x: number;
  y: number;
  size: number;
  speedY: number;
  driftAmp: number;
  driftFreq: number;
  phase: number;
  alpha: number;
  rot: number;
  rotSpeed: number;
  layer: 'far' | 'mid' | 'near';
  kind: 'puff' | 'clump' | 'crystal';
}

// Pure 3D volumetric stardust star (~165 golden-white particles) crowning the tree apex
const STAR_PARTICLES_3D: StarParticle3D[] = (() => {
  const list: StarParticle3D[] = [];
  const outerR = 1.28;
  const innerR = 0.49;
  const peakZ = 0.42;

  const verts: Array<{ x: number; y: number }> = [];
  for (let k = 0; k < 10; k++) {
    const r = k % 2 === 0 ? outerR : innerR;
    const a = (k * Math.PI) / 5 + Math.PI / 2; // Point 0 straight UP in world +Y
    verts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
  }

  // Deterministic pseudo-random helper so star particle cloud stays clean & balanced
  let seed = 4219;
  const nextRand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // 1. Crisp sparkling 5-point star silhouette rim (~80 particles)
  for (let e = 0; e < 10; e++) {
    const a = verts[e];
    const b = verts[(e + 1) % 10];
    const steps = 8;
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const j = 0.045;
      list.push({
        x: a.x + (b.x - a.x) * t + (nextRand() - 0.5) * j,
        y: a.y + (b.y - a.y) * t + (nextRand() - 0.5) * j,
        z: (nextRand() - 0.5) * 0.14,
        size: s === 0 && e % 2 === 0 ? 0.48 : 0.24 + nextRand() * 0.18,
        phase: nextRand() * TAU,
        kind: 'rim',
      });
    }
  }

  // 2. Volumetric 3D pyramid ridges from front/back peaks to tips & valleys (~50 particles)
  for (let k = 0; k < 10; k++) {
    const v = verts[k];
    const isTip = k % 2 === 0;
    const count = isTip ? 6 : 3;
    for (let s = 1; s <= count; s++) {
      const t = s / (count + 1);
      const side = (k + s) % 2 === 0 ? 1 : -1;
      list.push({
        x: v.x * t + (nextRand() - 0.5) * 0.05,
        y: v.y * t + (nextRand() - 0.5) * 0.05,
        z: side * peakZ * (1 - t) + (nextRand() - 0.5) * 0.06,
        size: 0.22 + nextRand() * 0.18,
        phase: nextRand() * TAU,
        kind: 'ridge',
      });
    }
  }

  // 3. Radiant starlight core cluster (~18 particles)
  for (let i = 0; i < 18; i++) {
    const r = Math.pow(nextRand(), 0.7) * 0.34;
    const ang = nextRand() * TAU;
    list.push({
      x: Math.cos(ang) * r,
      y: Math.sin(ang) * r,
      z: (nextRand() - 0.5) * 0.36,
      size: 0.30 + nextRand() * 0.22,
      phase: nextRand() * TAU,
      kind: 'core',
    });
  }

  // 4. Delicate floating stardust halo motes hovering around the star tips (~20 particles)
  for (let i = 0; i < 20; i++) {
    const r = outerR * (0.85 + nextRand() * 0.65);
    const ang = nextRand() * TAU;
    list.push({
      x: Math.cos(ang) * r,
      y: Math.sin(ang) * r,
      z: (nextRand() - 0.5) * 0.55,
      size: 0.14 + nextRand() * 0.14,
      phase: nextRand() * TAU,
      kind: 'halo',
    });
  }

  return list;
})();

// Pre-rendered glossy ornament spheres (eliminates 34 createRadialGradient + shadowBlur calls per frame!)
const ORNAMENT_SPRITES: HTMLCanvasElement[] = ['#d33139', '#f3c64e', '#e9e1c0'].map((color) => {
  const size = 36;
  const half = size / 2;
  const r = size * 0.34;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const g = cv.getContext('2d');
  if (!g) return cv;

  // Soft outer glow halo
  const halo = g.createRadialGradient(half, half, r * 0.5, half, half, half);
  halo.addColorStop(0, color);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalAlpha = 0.38;
  g.fillStyle = halo;
  g.beginPath();
  g.arc(half, half, half, 0, TAU);
  g.fill();

  // Glossy 3D sphere
  g.globalAlpha = 1;
  const shine = g.createRadialGradient(half - r * 0.35, half - r * 0.4, 0, half, half, r);
  shine.addColorStop(0, '#fff8d8');
  shine.addColorStop(0.28, color);
  shine.addColorStop(1, '#54252a');
  g.fillStyle = shine;
  g.beginPath();
  g.arc(half, half, r, 0, TAU);
  g.fill();
  return cv;
});

function rand(max: number, min: number = 0): number {
  return min + Math.random() * (max - min);
}

function energyCloudPos(w: number, h: number): [number, number] {
  const angle = Math.random() * TAU;
  const phase = Math.random() * TAU;
  const radius = Math.min(w, h) * (0.12 + Math.pow(Math.random(), 0.62) * 0.42);
  const unevenEdge =
    0.72 +
    Math.sin(angle * 3 + phase) * 0.2 +
    Math.sin(angle * 6 - phase * 1.4) * 0.12 +
    Math.cos(angle * 11 + phase * 0.7) * 0.08;
  const centerX = w * (0.5 + (Math.random() - 0.5) * 0.14);
  const centerY = h * (0.52 + (Math.random() - 0.5) * 0.16);
  const swirlRadius = radius * Math.max(0.28, unevenEdge);

  return [
    centerX + Math.cos(angle) * swirlRadius,
    centerY + Math.sin(angle) * swirlRadius * (0.62 + Math.random() * 0.44),
  ];
}

interface GiftModel {
  x: number;
  z: number;
  baseY: number;
  width: number;
  height: number;
  depth: number;
  front: string;
  side: string;
  top: string;
  ribbon: string;
  ribbonShade: string;
  yaw: number;
  phase: number;
}

// Curated luxury grounded Christmas presents nestled naturally around the wooden trunk base
function createGiftModels(): GiftModel[] {
  const palettes = [
    { front: '#9b1c31', side: '#66101f', top: '#be2640', ribbon: '#fde48b', ribbonShade: '#c9972b' }, // Velvet Crimson + Gold
    { front: '#145c38', side: '#0a3a22', top: '#1d7a4c', ribbon: '#fef0a8', ribbonShade: '#c59630' }, // Royal Emerald + Champagne
    { front: '#c8973a', side: '#8d661d', top: '#e4b960', ribbon: '#a8182b', ribbonShade: '#6f0d1b' }, // Champagne Silk + Ruby
    { front: '#e4dac7', side: '#b8ac94', top: '#f5efe2', ribbon: '#b92034', ribbonShade: '#7d1322' }, // Ivory Pearl + Crimson
    { front: '#6c1836', side: '#440c21', top: '#8c2248', ribbon: '#fae084', ribbonShade: '#be8e27' }, // Deep Burgundy + Gold
  ];

  // Hand-arranged cozy circle hugging the tree skirt at exact floor plane y = -10.35 (never floating!)
  const layout: Array<{ angle: number; radius: number; w: number; h: number; d: number; yaw: number; p: number }> = [
    { angle: 0.35,  radius: 2.35, w: 1.42, h: 1.12, d: 1.28, yaw: 0.42, p: 0 }, // Large Crimson front-right
    { angle: 1.25,  radius: 3.10, w: 1.18, h: 0.88, d: 1.15, yaw: 1.05, p: 2 }, // Champagne Gold right
    { angle: 2.15,  radius: 2.55, w: 1.32, h: 1.26, d: 1.20, yaw: 0.25, p: 1 }, // Tall Royal Emerald back-right
    { angle: 2.95,  radius: 3.65, w: 1.08, h: 0.78, d: 1.05, yaw: 0.75, p: 3 }, // Ivory Pearl back
    { angle: 3.72,  radius: 2.45, w: 1.48, h: 1.02, d: 1.32, yaw: 0.58, p: 4 }, // Wide Burgundy back-left
    { angle: 4.55,  radius: 3.35, w: 1.12, h: 1.28, d: 1.08, yaw: 1.18, p: 0 }, // Tall Crimson left
    { angle: 5.28,  radius: 2.25, w: 1.26, h: 0.92, d: 1.22, yaw: 0.30, p: 3 }, // Ivory Pearl front-left
    { angle: 5.95,  radius: 3.95, w: 0.98, h: 0.76, d: 0.96, yaw: 0.88, p: 1 }, // Cozy Emerald front accent
  ];

  return layout.map((item, idx) => {
    const pal = palettes[item.p % palettes.length];
    return {
      x: Math.cos(item.angle) * item.radius,
      z: Math.sin(item.angle) * item.radius,
      baseY: -10.35,
      width: item.w,
      height: item.h,
      depth: item.d,
      front: pal.front,
      side: pal.side,
      top: pal.top,
      ribbon: pal.ribbon,
      ribbonShade: pal.ribbonShade,
      yaw: item.yaw,
      phase: idx * 1.17,
    };
  });
}

const GIFT_MODELS = createGiftModels();

type Projector = (x: number, y: number, z: number) => ProjectionResult;

function assignPortraitTargets(
  points: TreePoint[],
  targets: PortraitTargets,
  tempStarPointsRef?: React.MutableRefObject<TreePoint[]>
) {
  if (points.length === 0 || !targets.points || targets.points.length === 0) return;

  const targetPoints = targets.points;
  const primaryCount = Math.min(points.length, targetPoints.length);

  for (let i = 0; i < primaryCount; i++) {
    const pt = points[i];
    const tgt = targetPoints[i];
    pt.portraitX = tgt.x;
    pt.portraitY = tgt.y;
    pt.portraitZ = tgt.z;
    pt.portraitLight = tgt.light;
    pt.portraitSize = tgt.size;
    pt.portraitJitterX = tgt.jitterX;
    pt.portraitJitterY = tgt.jitterY;
    pt.portraitSpeed = tgt.speed;
    pt.portraitPriority = tgt.priority;
    pt.portraitCategory = tgt.category;
    pt.portraitIsSparkle = tgt.isSparkle;
  }

  // If portrait targets has more points (e.g. 9,800 points total),
  // dynamically allocate temporary star particles that fade in during expansion!
  if (tempStarPointsRef) {
    const extraPoints: TreePoint[] = [];
    for (let i = primaryCount; i < targetPoints.length; i++) {
      const tgt = targetPoints[i];
      extraPoints.push({
        x: 0,
        y: 0,
        z: 0,
        t: Math.random(),
        c: 0,
        originalColor: [255, 255, 255],
        base: tgt.size,
        phase: tgt.phase,
        fade: 1,
        sx: 0,
        sy: 0,
        portraitX: tgt.x,
        portraitY: tgt.y,
        portraitZ: tgt.z,
        portraitLight: tgt.light,
        portraitSize: tgt.size,
        portraitJitterX: tgt.jitterX,
        portraitJitterY: tgt.jitterY,
        portraitSpeed: tgt.speed,
        portraitPriority: tgt.priority,
        portraitCategory: tgt.category,
        portraitIsSparkle: tgt.isSparkle,
        isTemporary: true,
      });
    }
    tempStarPointsRef.current = extraPoints;
  }
}

function drawGiftModels(
  ctx: CanvasRenderingContext2D,
  projectFrame: Projector,
  goldSprite: HTMLCanvasElement | null,
  diamondSprite: HTMLCanvasElement | null,
  time: number,
  intro: number,
  scatter: number,
  layer: 'back' | 'front',
  trunkZ: number
) {
  if (intro <= 0.05 || scatter >= 0.14) return;

  const alphaMaster = Math.min(1, (intro - 0.05) * 1.4) * Math.max(0, 1 - scatter / 0.14);
  if (alphaMaster <= 0.01) return;

  const fillQuad = (pts: Array<{ x: number; y: number }>, fillStyle: string, strokeStyle?: string) => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    ctx.lineTo(pts[1].x, pts[1].y);
    ctx.lineTo(pts[2].x, pts[2].y);
    ctx.lineTo(pts[3].x, pts[3].y);
    ctx.closePath();
    ctx.fillStyle = fillStyle;
    ctx.fill();
    if (strokeStyle) {
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }
  };

  // True 3D depth occlusion against the wooden trunk:
  // 'back' draws only gifts behind trunkZ (smaller z = farther from camera),
  // 'front' draws only gifts in front of trunkZ (larger z = closer to camera)!
  const prepared = GIFT_MODELS.map((gift) => {
    const centerY = gift.baseY + gift.height / 2;
    const origin = projectFrame(gift.x, centerY, gift.z);
    const cosY = Math.cos(gift.yaw);
    const sinY = Math.sin(gift.yaw);

    const projectLocal = (lx: number, ly: number, lz: number) => {
      const wx = gift.x + lx * cosY + lz * sinY;
      const wz = gift.z - lx * sinY + lz * cosY;
      return projectFrame(wx, gift.baseY + ly, wz);
    };

    return { gift, origin, projectLocal };
  })
    .filter(({ origin }) => origin.visible && (layer === 'back' ? origin.z < trunkZ : origin.z >= trunkZ))
    .sort((a, b) => a.origin.z - b.origin.z);

  if (prepared.length === 0) return;

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';

  prepared.forEach(({ gift, origin, projectLocal }) => {
    const giftAlpha = alphaMaster * origin.depthAlpha;
    if (giftAlpha <= 0.01) return;
    ctx.globalAlpha = giftAlpha;
    const hw = gift.width * 0.5;
    const hd = gift.depth * 0.5;
    const h = gift.height;
    const lidY = h * 0.78;
    const rw = Math.min(gift.width, gift.depth) * 0.11;

    // 1. Grounded contact shadow directly beneath the box's floor footprint
    const floorCenter = projectLocal(0, 0, 0);
    const shadowRx = origin.scale * Math.max(gift.width, gift.depth) * 0.66;
    const shadowRy = shadowRx * 0.34;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
    ctx.beginPath();
    ctx.ellipse(floorCenter.x, floorCenter.y + shadowRy * 0.15, shadowRx, shadowRy, 0, 0, TAU);
    ctx.fill();

    // 2. Define the 4 vertical walls (each with its own matching centered vertical satin ribbon band)
    type SideWall = {
      id: string;
      color: string;
      ribbonColor: string;
      quad: Array<{ x: number; y: number; z: number }>;
      lidSeam: [ { x: number; y: number; z: number }, { x: number; y: number; z: number } ];
      ribbonQuad: Array<{ x: number; y: number; z: number }>;
      avgZ: number;
    };

    const makeWall = (
      id: string,
      color: string,
      ribbonColor: string,
      c0: [number, number, number],
      c1: [number, number, number],
      r0: [number, number, number],
      r1: [number, number, number]
    ): SideWall => {
      const p0 = projectLocal(c0[0], 0, c0[2]);
      const p1 = projectLocal(c1[0], 0, c1[2]);
      const p2 = projectLocal(c1[0], h, c1[2]);
      const p3 = projectLocal(c0[0], h, c0[2]);
      const s0 = projectLocal(c0[0], lidY, c0[2]);
      const s1 = projectLocal(c1[0], lidY, c1[2]);
      const rb0 = projectLocal(r0[0], 0, r0[2]);
      const rb1 = projectLocal(r1[0], 0, r1[2]);
      const rb2 = projectLocal(r1[0], h, r1[2]);
      const rb3 = projectLocal(r0[0], h, r0[2]);
      return {
        id,
        color,
        ribbonColor,
        quad: [p0, p1, p2, p3],
        lidSeam: [s0, s1],
        ribbonQuad: [rb0, rb1, rb2, rb3],
        avgZ: (p0.z + p1.z + p2.z + p3.z) * 0.25,
      };
    };

    const walls: SideWall[] = [
      makeWall('front', gift.front, gift.ribbon,      [-hw, 0,  hd], [ hw, 0,  hd], [-rw, 0,  hd + 0.008], [ rw, 0,  hd + 0.008]),
      makeWall('back',  gift.side,  gift.ribbonShade, [ hw, 0, -hd], [-hw, 0, -hd], [ rw, 0, -hd - 0.008], [-rw, 0, -hd - 0.008]),
      makeWall('right', gift.side,  gift.ribbonShade, [ hw, 0,  hd], [ hw, 0, -hd], [ hw + 0.008, 0,  rw], [ hw + 0.008, 0, -rw]),
      makeWall('left',  gift.front, gift.ribbon,      [-hw, 0, -hd], [-hw, 0,  hd], [-hw - 0.008, 0, -rw], [-hw - 0.008, 0,  rw]),
    ];

    // Painter's order: draw only the 2 nearest visible vertical faces (clean 3D with zero back-face clutter!)
    walls.sort((a, b) => a.avgZ - b.avgZ);
    const visibleWalls = walls.slice(2);

    visibleWalls.forEach((wall) => {
      fillQuad(wall.quad, wall.color, 'rgba(255, 224, 150, 0.16)');
      // Boutique gift-box lid shadow seam
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.lineWidth = Math.max(1, origin.scale * 0.045);
      ctx.beginPath();
      ctx.moveTo(wall.lidSeam[0].x, wall.lidSeam[0].y);
      ctx.lineTo(wall.lidSeam[1].x, wall.lidSeam[1].y);
      ctx.stroke();
      // Continuous vertical satin ribbon wrapping down this visible face
      fillQuad(wall.ribbonQuad, wall.ribbonColor);
    });

    // 3. Top Lid Face (slightly wider boutique overhang + warm tree-light sheen)
    const lidPad = 0.03;
    const topPts = [
      projectLocal(-hw - lidPad, h,  hd + lidPad),
      projectLocal( hw + lidPad, h,  hd + lidPad),
      projectLocal( hw + lidPad, h, -hd - lidPad),
      projectLocal(-hw - lidPad, h, -hd - lidPad),
    ];
    fillQuad(topPts, gift.top, 'rgba(255, 232, 175, 0.28)');

    // 4. Crossed Satin Ribbon (+) cleanly across the top lid
    const topRibbonX = [
      projectLocal(-hw - lidPad, h + 0.006,  rw),
      projectLocal( hw + lidPad, h + 0.006,  rw),
      projectLocal( hw + lidPad, h + 0.006, -rw),
      projectLocal(-hw - lidPad, h + 0.006, -rw),
    ];
    const topRibbonZ = [
      projectLocal(-rw, h + 0.008,  hd + lidPad),
      projectLocal( rw, h + 0.008,  hd + lidPad),
      projectLocal( rw, h + 0.008, -hd - lidPad),
      projectLocal(-rw, h + 0.008, -hd - lidPad),
    ];
    fillQuad(topRibbonX, gift.ribbon);
    fillQuad(topRibbonZ, gift.ribbon);

    // 5. Sculpted 3D Double-Loop Satin Ribbon Bow crowning the top of each gift!
    const bowCenter = projectLocal(0, h + 0.04, 0);
    const bowR = Math.max(4, origin.scale * Math.min(gift.width, gift.depth) * 0.24);
    const drawBowLoop = (dirX: number, dirZ: number, shade: string) => {
      const tip = projectLocal(dirX * 0.42, h + 0.28, dirZ * 0.42);
      const ctrl1 = projectLocal(dirX * 0.28 - dirZ * 0.22, h + 0.36, dirZ * 0.28 + dirX * 0.22);
      const ctrl2 = projectLocal(dirX * 0.28 + dirZ * 0.22, h + 0.06, dirZ * 0.28 - dirX * 0.22);
      ctx.beginPath();
      ctx.moveTo(bowCenter.x, bowCenter.y);
      ctx.quadraticCurveTo(ctrl1.x, ctrl1.y, tip.x, tip.y);
      ctx.quadraticCurveTo(ctrl2.x, ctrl2.y, bowCenter.x, bowCenter.y);
      ctx.closePath();
      ctx.fillStyle = shade;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 250, 225, 0.45)';
      ctx.lineWidth = 0.7;
      ctx.stroke();
    };
    drawBowLoop(-1, 0, gift.ribbonShade);
    drawBowLoop(1, 0, gift.ribbon);
    drawBowLoop(0, -1, gift.ribbonShade);
    drawBowLoop(0, 1, gift.ribbon);

    // Central satin bow knot
    ctx.fillStyle = gift.ribbon;
    ctx.beginPath();
    ctx.arc(bowCenter.x, bowCenter.y, Math.max(2.2, bowR * 0.24), 0, TAU);
    ctx.fill();

    // 6. Magical Tree-Light Stardust Glint sparkling on the bow (integrates gifts with particle tree!)
    const twinkle = 0.45 + 0.55 * Math.sin(time * 2.6 + gift.phase * 2.1);
    const sparkPeak = Math.pow(Math.max(0, Math.sin(time * 1.9 + gift.phase * 3.3)), 8);
    if (goldSprite) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glowSz = Math.max(8, bowR * (1.35 + 0.5 * twinkle));
      ctx.globalAlpha = alphaMaster * (0.32 + 0.32 * twinkle);
      ctx.drawImage(goldSprite, bowCenter.x - glowSz / 2, bowCenter.y - glowSz / 2, glowSz, glowSz);
      if (diamondSprite && sparkPeak > 0.2) {
        const dSz = glowSz * (0.95 + 0.65 * sparkPeak);
        ctx.globalAlpha = alphaMaster * 0.85 * sparkPeak;
        ctx.drawImage(diamondSprite, bowCenter.x - dSz / 2, bowCenter.y - dSz / 2, dSz, dSz);
      }
      ctx.restore();
    }
  });

  ctx.restore();
}

function drawTreeDecorations(
  ctx: CanvasRenderingContext2D,
  projectFrame: Projector,
  time: number,
  intro: number,
  scatter: number,
  goldSprite?: HTMLCanvasElement | null,
  diamondSprite?: HTMLCanvasElement | null
) {
  if (intro <= 0.01 || scatter >= 0.98) return;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = Math.min(1, intro * 1.15) * (1 - scatter);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const garlandPoints: ProjectionResult[] = [];
  const segmentCount = 220;
  const visibleSegments = Math.max(2, Math.floor(segmentCount * intro));
  for (let i = 0; i <= visibleSegments; i++) {
    const t = (i / segmentCount) * 0.94;
    const radius = 6.9 * Math.pow(1 - t, 0.85) + 0.45;
    const angle = t * TAU * 4.8 + time * 0.025;
    const point = projectFrame(Math.cos(angle) * radius, -8.85 + t * 14.8, Math.sin(angle) * radius);
    garlandPoints.push(point);
  }

  const baseWidth = Math.max(1.5, garlandPoints[0].scale * 0.075);
  ctx.beginPath();
  let drawingFront = false;
  garlandPoints.forEach((point) => {
    if (point.z > 0 && point.visible) {
      if (!drawingFront) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
      drawingFront = true;
    } else {
      drawingFront = false;
    }
  });
  // Fast double-stroke glow (20x faster than CPU shadowBlur!)
  ctx.strokeStyle = 'rgba(255, 213, 106, 0.28)';
  ctx.lineWidth = baseWidth * 3.0;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 200, 72, 0.9)';
  ctx.lineWidth = baseWidth;
  ctx.stroke();

  for (let i = 0; i < garlandPoints.length; i += 7) {
    const point = garlandPoints[i];
    if (point.z <= 0 || !point.visible) continue;
    const radius = Math.max(1.8, point.scale * 0.1);
    ctx.fillStyle = i % 2 === 0 ? '#fff1aa' : '#f6c94e';
    ctx.beginPath();
    ctx.arc(point.x, point.y, radius, 0, TAU);
    ctx.fill();
  }

  // Radiant leading golden spark comet climbing the spiral ribbon during Shot 3!
  const leadTip = garlandPoints[garlandPoints.length - 1];
  if (intro > 0.03 && intro < 0.985 && leadTip && leadTip.visible) {
    const tipFade = Math.min(1, intro * 6) * Math.min(1, (1 - intro) * 8) * leadTip.depthAlpha;
    if (tipFade > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (goldSprite) {
        const gSz = Math.max(26, leadTip.scale * 1.45);
        ctx.globalAlpha = 0.85 * tipFade;
        ctx.drawImage(goldSprite, leadTip.x - gSz / 2, leadTip.y - gSz / 2, gSz, gSz);
      }
      if (diamondSprite) {
        const dSz = Math.max(20, leadTip.scale * 1.15);
        ctx.globalAlpha = 0.95 * tipFade;
        ctx.drawImage(diamondSprite, leadTip.x - dSz / 2, leadTip.y - dSz / 2, dSz, dSz);
      }
      ctx.restore();
    }
  }

  for (let i = 0; i < 34; i++) {
    const t = 0.1 + (i / 34) * 0.76;
    if (t > intro * 0.96) continue;
    const ornReveal = Math.min(1, (intro * 0.96 - t) / 0.12);
    const radius = 6.9 * Math.pow(1 - t, 0.85) + 0.45;
    const angle = i * 2.399 + time * 0.025;
    const point = projectFrame(Math.cos(angle) * radius, -8.75 + t * 14.8, Math.sin(angle) * radius);
    if (point.z <= 0 || !point.visible) continue;

    const ornamentRadius = Math.max(2.5, point.scale * 0.25);
    const drawSize = ornamentRadius * 3.0;
    const sprite = ORNAMENT_SPRITES[i % ORNAMENT_SPRITES.length];
    ctx.globalAlpha = Math.min(1, intro * 1.15) * (1 - scatter) * ornReveal * point.depthAlpha;
    ctx.drawImage(sprite, point.x - drawSize / 2, point.y - drawSize / 2, drawSize, drawSize);
  }
  ctx.restore();
}

interface IntroEntitySprites {
  gold: HTMLCanvasElement;
  white: HTMLCanvasElement;
  emerald: HTMLCanvasElement;
  ruby: HTMLCanvasElement;
  ice: HTMLCanvasElement;
  diamond: HTMLCanvasElement | null;
  bokeh: HTMLCanvasElement | null;
  nova: HTMLCanvasElement | null;
}

function drawIntroEntities(
  ctx: CanvasRenderingContext2D,
  project: Projector,
  frame: CinematicIntroFrame,
  time: number,
  w: number,
  h: number,
  sprites: IntroEntitySprites
) {
  const entities = getIntroEntities();

  const pickSprite = (c: IntroParticleColor): HTMLCanvasElement => {
    switch (c) {
      case 'white':
        return sprites.white;
      case 'emerald':
        return sprites.emerald;
      case 'ruby':
        return sprites.ruby;
      case 'ice':
        return sprites.ice;
      default:
        return sprites.gold;
    }
  };

  // 0. True 3D Parallax Corridor Starfield & FPV Velocity Warp Streaks (fixed in 3D world space!)
  const corridorAlpha = Math.max(0, 1 - frame.voidBlackout * 1.05);
  if (corridorAlpha > 0.01) {
    const warp = frame.fpvWarp;
    const halfW = w * 0.5;
    const halfH = h * 0.5;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const warpSegs: number[] = [];

    for (let i = 0; i < entities.depthStars.length; i++) {
      const ds = entities.depthStars[i];
      const proj = project(ds.x, ds.y, ds.z);
      if (!proj.visible) continue;
      if (proj.x < -120 || proj.x > w + 120 || proj.y < -120 || proj.y > h + 120) continue;

      const tw = 0.65 + 0.35 * Math.sin(time * 2.6 + ds.phase);
      const depthFade = Math.min(1, proj.depthAlpha * Math.max(0.15, Math.min(1, 38 / Math.max(8, proj.dist))));
      const a = ds.alpha * tw * corridorAlpha * depthFade;
      if (a <= 0.01) continue;

      if (ds.isBokeh && sprites.bokeh) {
        const bSz = Math.max(8, Math.min(160, proj.scale * ds.size * 2.4));
        ctx.globalAlpha = a * 0.72;
        ctx.drawImage(sprites.bokeh, proj.x - bSz / 2, proj.y - bSz / 2, bSz, bSz);
      } else {
        const sz = Math.max(2, Math.min(28, proj.scale * ds.size));
        ctx.globalAlpha = a;
        ctx.drawImage(pickSprite(ds.color), proj.x - sz / 2, proj.y - sz / 2, sz, sz);

        // During FPV Fly-Through / Dive, stars elongate radially away from screen center!
        if (warp > 0.06 && proj.dist < 42) {
          const dx = proj.x - halfW;
          const dy = proj.y - halfH;
          const d = Math.hypot(dx, dy);
          if (d > 24) {
            const streakLen = Math.min(125, (d / Math.max(w, h)) * 165 * warp * (22 / Math.max(5, proj.dist)));
            const nx = dx / d;
            const ny = dy / d;
            warpSegs.push(proj.x - nx * streakLen, proj.y - ny * streakLen, proj.x, proj.y);
          }
        }
      }
    }

    if (warpSegs.length > 0) {
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let s = 0; s < warpSegs.length; s += 4) {
        ctx.moveTo(warpSegs[s], warpSegs[s + 1]);
        ctx.lineTo(warpSegs[s + 2], warpSegs[s + 3]);
      }
      ctx.globalAlpha = 0.24 * warp * corridorAlpha;
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.globalAlpha = 0.55 * warp * corridorAlpha;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
    ctx.restore();
  }

  // 1. Stage 1 / Waiting Veil: Primordial Breathing Spark at Station 1 (0, 0, +46) with Optical Rack-Focus
  if (frame.sparkAlpha > 0.005) {
    const pCenter = project(ENTITY_STATIONS.spark.x, ENTITY_STATIONS.spark.y, ENTITY_STATIONS.spark.z);
    if (pCenter.visible) {
      const f = frame.sparkFocus;
      const a = frame.sparkAlpha * pCenter.depthAlpha;
      const pulse = 1 + 0.08 * Math.sin(time * 2.4);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      const bokehAlpha = a * (1 - f * 0.86) * 0.54;
      if (sprites.bokeh && bokehAlpha > 0.008) {
        const bokehSz = pCenter.scale * (3.8 - 2.45 * f) * pulse;
        ctx.globalAlpha = bokehAlpha;
        ctx.drawImage(sprites.bokeh, pCenter.x - bokehSz / 2, pCenter.y - bokehSz / 2, bokehSz, bokehSz);
      }

      if (sprites.nova) {
        const auraSz = pCenter.scale * (2.2 - 0.85 * f) * pulse;
        ctx.globalAlpha = a * (0.4 + 0.34 * f);
        ctx.drawImage(sprites.nova, pCenter.x - auraSz / 2, pCenter.y - auraSz / 2, auraSz, auraSz);
      }

      const coreSz = pCenter.scale * (0.45 + 0.86 * f) * pulse;
      ctx.globalAlpha = a * (0.35 + 0.65 * f);
      ctx.drawImage(sprites.white, pCenter.x - coreSz / 2, pCenter.y - coreSz / 2, coreSz, coreSz);
      if (sprites.diamond && f > 0.12) {
        const dSz = pCenter.scale * (0.7 + 1.65 * f) * (0.94 + 0.12 * Math.sin(time * 6));
        ctx.globalAlpha = a * Math.min(1, f * 1.15);
        ctx.drawImage(sprites.diamond, pCenter.x - dSz / 2, pCenter.y - dSz / 2, dSz, dSz);
      }

      if (f > 0.25) {
        const moteA = a * Math.min(1, (f - 0.25) / 0.55);
        for (let m = 0; m < 8; m++) {
          const ang = m * (TAU / 8) + time * (0.9 + (m % 3) * 0.25);
          const rad = (0.35 + 1.05 * f) * (0.8 + 0.2 * Math.sin(time * 2 + m));
          const mp = project(
            ENTITY_STATIONS.spark.x + Math.cos(ang) * rad,
            ENTITY_STATIONS.spark.y + Math.sin(ang * 1.3) * rad * 0.45,
            ENTITY_STATIONS.spark.z + Math.sin(ang) * rad
          );
          if (!mp.visible) continue;
          const mSz = Math.max(2.5, mp.scale * 0.14);
          ctx.globalAlpha = moteA * 0.68 * mp.depthAlpha;
          ctx.drawImage(m % 2 === 0 ? sprites.gold : sprites.white, mp.x - mSz / 2, mp.y - mSz / 2, mSz, mSz);
        }
      }
      ctx.restore();
    }
  }

  // 2. Stage 1 (1.75s -> 3.1s): Golden Stardust Shockwave expanding from Station 1
  if (frame.shockwaveProgress > 0.002 && frame.shockwaveProgress < 0.998) {
    const sw = frame.shockwaveProgress;
    const swEase = 1 - Math.pow(1 - sw, 2.4);
    const swFade = Math.sin(Math.min(1, sw) * Math.PI);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < entities.shockwave.length; i++) {
      const m = entities.shockwave[i];
      const r = 0.3 + swEase * 14.0 * m.speed;
      const a = m.angle + swEase * 0.65;
      const wx = ENTITY_STATIONS.spark.x + Math.cos(a) * r;
      const wy = ENTITY_STATIONS.spark.y + Math.sin(m.tilt) * r * 0.36 + Math.sin(time * 3 + m.phase) * 0.18;
      const wz = ENTITY_STATIONS.spark.z + Math.sin(a) * r;
      const proj = project(wx, wy, wz);
      if (!proj.visible) continue;
      const sz = Math.max(2.5, proj.scale * m.size * (1.3 - 0.45 * sw));
      ctx.globalAlpha = swFade * 0.88 * proj.depthAlpha;
      ctx.drawImage(pickSprite(m.color), proj.x - sz / 2, proj.y - sz / 2, sz, sz);
    }
    ctx.restore();
  }

  // 3. Continuous Particle-Metamorphosis Chain + Separated 3D Christmas Sculptures
  const hasEntities =
    frame.morphChain !== 'none' ||
    frame.reindeerAlpha > 0.006 ||
    frame.snowflakeAlpha > 0.006 ||
    frame.bellsAlpha > 0.006 ||
    frame.ornamentsAlpha > 0.006 ||
    frame.sleighAlpha > 0.006 ||
    frame.thrownStarProgress > 0.002 ||
    frame.groundImpactProgress > 0.002;

  if (!hasEntities) return;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const goldRibbonSegs: number[] = [];
  const rubyRibbonSegs: number[] = [];
  let ribbonSwirlAlpha = 0;

  // Reusable exact station transforms so morph start (p=0) and end (p=1) match each sculpture TO THE PIXEL!
  const transformSnowflake = (p: IntroEntityParticle, out: { x: number; y: number; z: number }) => {
    const spinZ = time * 0.42;
    const cosZ = Math.cos(spinZ);
    const sinZ = Math.sin(spinZ);
    out.x = ENTITY_STATIONS.snowflakePortal.x + p.x * cosZ - p.y * sinZ;
    out.y = ENTITY_STATIONS.snowflakePortal.y + p.x * sinZ + p.y * cosZ;
    out.z = ENTITY_STATIONS.snowflakePortal.z + p.z;
  };

  const makeStagTransform = (leapVal: number) => {
    const originX =
      ENTITY_STATIONS.reindeerStart.x +
      (ENTITY_STATIONS.reindeerEnd.x - ENTITY_STATIONS.reindeerStart.x) * leapVal;
    const originY =
      ENTITY_STATIONS.reindeerStart.y +
      (ENTITY_STATIONS.reindeerEnd.y - ENTITY_STATIONS.reindeerStart.y) * leapVal +
      Math.sin(Math.min(1, leapVal) * Math.PI) * 1.1;
    const originZ =
      ENTITY_STATIONS.reindeerStart.z +
      (ENTITY_STATIONS.reindeerEnd.z - ENTITY_STATIONS.reindeerStart.z) * leapVal;
    const cosH = Math.cos(0.26);
    const sinH = Math.sin(0.26);
    const pitchTilt = Math.cos(Math.min(1, leapVal) * Math.PI) * 0.16;
    const cosP = Math.cos(pitchTilt);
    const sinP = Math.sin(pitchTilt);
    return (p: IntroEntityParticle, out: { x: number; y: number; z: number }) => {
      const gallopBob = Math.sin(time * 5.4 + p.x * 0.45) * 0.08;
      const px = p.x * 0.96;
      const py = p.y * 0.96 + gallopBob;
      const pz = p.z * 0.96;
      const tx = px * cosP - py * sinP;
      const ty = px * sinP + py * cosP;
      out.x = originX + tx * cosH - pz * sinH;
      out.y = originY + ty;
      out.z = originZ + tx * sinH + pz * cosH;
    };
  };

  const transformBells = (p: IntroEntityParticle, out: { x: number; y: number; z: number }) => {
    const sway = Math.sin(time * 3.1) * 0.07;
    const cosS = Math.cos(sway);
    const sinS = Math.sin(sway);
    out.x = ENTITY_STATIONS.bells.x + p.x * cosS - p.y * sinS;
    out.y = ENTITY_STATIONS.bells.y + p.x * sinS + p.y * cosS;
    out.z = ENTITY_STATIONS.bells.z + p.z;
  };

  const makeSleighTransform = (flyVal: number) => {
    const sX =
      ENTITY_STATIONS.sleighStart.x +
      (ENTITY_STATIONS.sleighEnd.x - ENTITY_STATIONS.sleighStart.x) * flyVal;
    const sY =
      ENTITY_STATIONS.sleighStart.y +
      (ENTITY_STATIONS.sleighEnd.y - ENTITY_STATIONS.sleighStart.y) * flyVal +
      Math.sin(Math.min(1, flyVal) * Math.PI) * 1.1;
    const sZ =
      ENTITY_STATIONS.sleighStart.z +
      (ENTITY_STATIONS.sleighEnd.z - ENTITY_STATIONS.sleighStart.z) * flyVal;
    const sleighPitch = Math.cos(Math.min(1, flyVal) * Math.PI) * 0.07;
    const cosSP = Math.cos(sleighPitch);
    const sinSP = Math.sin(sleighPitch);
    return (p: IntroEntityParticle, out: { x: number; y: number; z: number }) => {
      const bob = Math.sin(time * 3.4 + p.x * 0.35) * 0.07;
      const px = p.x * 1.02;
      const py = p.y * 1.02 + bob;
      const pz = p.z * 1.02;
      out.x = sX + px * cosSP - py * sinSP;
      out.y = sY + px * sinSP + py * cosSP;
      out.z = sZ + pz;
    };
  };

  // Helper 1: Crisp single sculpture renderer with holographic filigree lines
  const renderGroup = (
    list: IntroEntityParticle[],
    groupAlpha: number,
    groupReveal: number,
    filigreeColor: string,
    transformFn: (p: IntroEntityParticle, out: { x: number; y: number; z: number }) => void
  ) => {
    if (groupAlpha <= 0.006 || groupReveal <= 0.004) return;
    const pos = { x: 0, y: 0, z: 0 };
    const revealHead = groupReveal * 1.18;
    const projCacheX: number[] = new Array(list.length);
    const projCacheY: number[] = new Array(list.length);
    const projVis: boolean[] = new Array(list.length);
    const filigreeSegs: number[] = [];

    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (p.revealOrder > revealHead) {
        projVis[i] = false;
        continue;
      }
      const localReveal = Math.min(1, (revealHead - p.revealOrder) / 0.18);
      transformFn(p, pos);
      const proj = project(pos.x, pos.y, pos.z);
      if (!proj.visible) {
        projVis[i] = false;
        continue;
      }
      projCacheX[i] = proj.x;
      projCacheY[i] = proj.y;
      projVis[i] = true;

      if (p.linkPrev >= 0 && projVis[p.linkPrev]) {
        const dx = proj.x - projCacheX[p.linkPrev];
        const dy = proj.y - projCacheY[p.linkPrev];
        if (dx * dx + dy * dy < 18000) {
          filigreeSegs.push(projCacheX[p.linkPrev], projCacheY[p.linkPrev], proj.x, proj.y);
        }
      }

      const tw = 0.64 + 0.36 * Math.sin(time * 4.2 + p.phase);
      const drawSz = Math.max(2.2, Math.min(64, proj.scale * p.size * (0.92 + 0.34 * tw)));
      const alpha = Math.min(1, groupAlpha * localReveal * (0.7 + 0.3 * tw) * proj.depthAlpha);
      if (alpha <= 0.01) continue;

      ctx.globalAlpha = alpha;
      ctx.drawImage(pickSprite(p.color), proj.x - drawSz / 2, proj.y - drawSz / 2, drawSz, drawSz);

      if (p.accent && sprites.diamond) {
        const flareSz = Math.min(96, drawSz * (1.85 + 0.55 * tw));
        ctx.globalAlpha = alpha * (0.68 + 0.32 * tw);
        ctx.drawImage(sprites.diamond, proj.x - flareSz / 2, proj.y - flareSz / 2, flareSz, flareSz);
      }
    }

    if (filigreeSegs.length > 0) {
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let s = 0; s < filigreeSegs.length; s += 4) {
        ctx.moveTo(filigreeSegs[s], filigreeSegs[s + 1]);
        ctx.lineTo(filigreeSegs[s + 2], filigreeSegs[s + 3]);
      }
      ctx.globalAlpha = 0.28 * groupAlpha;
      ctx.strokeStyle = filigreeColor;
      ctx.lineWidth = 1.35;
      ctx.stroke();
    }
  };

  // Helper 2: 1-to-1 Disintegrating Particle River -> Follows Moving Camera -> Reassembles into Next Sculpture!
  const renderMorphChain = (
    fromList: IntroEntityParticle[],
    toList: IntroEntityParticle[],
    fromTf: (p: IntroEntityParticle, out: { x: number; y: number; z: number }) => void,
    toTf: (p: IntroEntityParticle, out: { x: number; y: number; z: number }) => void,
    morphP: number,
    arcY: number,
    arcZ: number
  ) => {
    const N = Math.max(fromList.length, toList.length);
    const posA = { x: 0, y: 0, z: 0 };
    const posB = { x: 0, y: 0, z: 0 };
    ribbonSwirlAlpha = Math.sin(Math.min(1, morphP) * Math.PI);

    for (let i = 0; i < N; i++) {
      const a = fromList[i % fromList.length];
      const b = toList[i % toList.length];

      // Staggered organic disintegration wave (particles peel off in a graceful stardust stream!)
      const delay = a.revealOrder * 0.26;
      const rawP = Math.max(0, Math.min(1, (morphP - delay) / (1 - 0.26)));
      const localP = rawP < 0.5 ? 4 * rawP * rawP * rawP : 1 - Math.pow(-2 * rawP + 2, 3) / 2;

      fromTf(a, posA);
      toTf(b, posB);

      const swirlEnv = Math.sin(localP * Math.PI);
      const swirlAng = a.phase + localP * 5.2;
      const swirlR = (1.6 + (i % 5) * 0.42) * swirlEnv;

      const wx = posA.x + (posB.x - posA.x) * localP + Math.cos(swirlAng) * swirlR;
      const wy =
        posA.y +
        (posB.y - posA.y) * localP +
        arcY * swirlEnv +
        Math.sin(a.phase + localP * Math.PI) * 1.1 * swirlEnv;
      const wz =
        posA.z +
        (posB.z - posA.z) * localP +
        arcZ * swirlEnv +
        Math.sin(swirlAng) * swirlR;

      const proj = project(wx, wy, wz);
      if (!proj.visible) continue;

      // Flowing luminous stardust flight ribbons trailing behind moving particles
      if (localP > 0.05 && localP < 0.95 && i % 3 === 0) {
        const lagP = Math.max(0, localP - 0.085);
        const lagEnv = Math.sin(lagP * Math.PI);
        const lagAng = a.phase + lagP * 5.2;
        const lagR = (1.6 + (i % 5) * 0.42) * lagEnv;
        const lx = posA.x + (posB.x - posA.x) * lagP + Math.cos(lagAng) * lagR;
        const ly =
          posA.y +
          (posB.y - posA.y) * lagP +
          arcY * lagEnv +
          Math.sin(a.phase + lagP * Math.PI) * 1.1 * lagEnv;
        const lz =
          posA.z +
          (posB.z - posA.z) * lagP +
          arcZ * lagEnv +
          Math.sin(lagAng) * lagR;
        const pLag = project(lx, ly, lz);
        if (pLag.visible) {
          const d2 = (proj.x - pLag.x) * (proj.x - pLag.x) + (proj.y - pLag.y) * (proj.y - pLag.y);
          if (d2 > 8 && d2 < 46000) {
            const activeCol = localP < 0.5 ? a.color : b.color;
            if (activeCol === 'ruby') {
              rubyRibbonSegs.push(pLag.x, pLag.y, proj.x, proj.y);
            } else {
              goldRibbonSegs.push(pLag.x, pLag.y, proj.x, proj.y);
            }
          }
        }
      }

      const activeCol = localP < 0.5 ? a.color : b.color;
      const sizeMix = a.size + (b.size - a.size) * localP;
      const tw = 0.68 + 0.32 * Math.sin(time * 5.2 + a.phase);
      const drawSz = Math.max(2.2, Math.min(64, proj.scale * sizeMix * (0.95 + 0.35 * swirlEnv) * tw));
      const alpha = Math.min(1, (0.76 + 0.24 * tw) * proj.depthAlpha);
      if (alpha <= 0.01) continue;

      ctx.globalAlpha = alpha;
      ctx.drawImage(pickSprite(activeCol), proj.x - drawSz / 2, proj.y - drawSz / 2, drawSz, drawSz);

      const isAcc = localP < 0.5 ? a.accent : b.accent;
      if (isAcc && sprites.diamond) {
        const fSz = Math.min(92, drawSz * 1.9);
        ctx.globalAlpha = alpha * 0.72;
        ctx.drawImage(sprites.diamond, proj.x - fSz / 2, proj.y - fSz / 2, fSz, fSz);
      }
    }
  };

  // Active 1-to-1 Particle Metamorphosis River Transitions!
  if (frame.morphChain === 'snowflake-to-stag') {
    renderMorphChain(
      entities.snowflake,
      entities.reindeer,
      transformSnowflake,
      makeStagTransform(0),
      frame.morphChainProgress,
      0.9,
      0.0
    );
  } else if (frame.morphChain === 'stag-to-bells') {
    renderMorphChain(
      entities.reindeer,
      entities.bells,
      makeStagTransform(1),
      transformBells,
      frame.morphChainProgress,
      1.8,
      2.4
    );
  } else if (frame.morphChain === 'bells-to-sleigh') {
    renderMorphChain(
      entities.bells,
      entities.sleigh,
      transformBells,
      makeSleighTransform(0),
      frame.morphChainProgress,
      1.5,
      2.6
    );
  }

  // Individual Sculptures (strictly one hero sculpture active at a time -> ZERO clutter!)
  if (frame.snowflakeAlpha > 0.006) {
    renderGroup(entities.snowflake, frame.snowflakeAlpha, frame.snowflakeReveal, '#bae6fd', transformSnowflake);
  }

  if (frame.reindeerAlpha > 0.006) {
    renderGroup(
      entities.reindeer,
      frame.reindeerAlpha,
      frame.reindeerReveal,
      '#fde68a',
      makeStagTransform(frame.reindeerLeap)
    );
  }

  if (frame.bellsAlpha > 0.006) {
    renderGroup(entities.bells, frame.bellsAlpha, frame.bellsReveal, '#fcd34d', transformBells);
  }

  if (frame.ornamentsAlpha > 0.006) {
    const orbYaw = time * 0.34;
    const cosO = Math.cos(orbYaw);
    const sinO = Math.sin(orbYaw);
    const bX = ENTITY_STATIONS.bells.x;
    const bY = ENTITY_STATIONS.bells.y;
    const bZ = ENTITY_STATIONS.bells.z;

    renderGroup(entities.ornaments, frame.ornamentsAlpha, frame.ornamentsReveal, '#6ee7b7', (p, out) => {
      const bob = Math.sin(time * 1.9 + p.phase) * 0.22;
      out.x = bX + p.x * cosO - p.z * sinO;
      out.y = bY + p.y + bob;
      out.z = bZ + p.x * sinO + p.z * cosO;
    });
  }

  if (frame.sleighAlpha > 0.006) {
    renderGroup(
      entities.sleigh,
      frame.sleighAlpha,
      frame.sleighReveal,
      '#fda4af',
      makeSleighTransform(frame.sleighFlyProgress)
    );
  }

  // F. Stage 5B: Prismatic MULTICOLOR Magic Star Thrown by Santa arcing down to (0, -9.5, 0)!
  if (frame.thrownStarProgress > 0.002 && frame.thrownStarProgress < 0.999) {
    const sp = frame.thrownStarProgress;
    const head = evaluateThrownStarPosition(sp);
    const pHead = project(head.x, head.y, head.z);

    // 1. Intertwined Prismatic Multicolor Comet Ribbons (Gold, Ruby, Emerald, Ice-Sapphire)
    const trailSteps = 20;
    const ribbonSpecs = [
      { color: '#fbbf24', width: 5.8, alpha: 0.45, phase: 0, amp: 0.16 },
      { color: '#fb7185', width: 3.4, alpha: 0.56, phase: 1.57, amp: 0.24 },
      { color: '#34d399', width: 3.2, alpha: 0.54, phase: 3.14, amp: 0.24 },
      { color: '#7dd3fc', width: 3.0, alpha: 0.54, phase: 4.71, amp: 0.24 },
      { color: '#ffffff', width: 1.5, alpha: 0.92, phase: 0, amp: 0 },
    ];
    const centerTrailPts: { x: number; y: number }[] = [];

    for (let r = 0; r < ribbonSpecs.length; r++) {
      const spec = ribbonSpecs[r];
      ctx.lineCap = 'round';
      ctx.beginPath();
      let started = false;
      for (let k = 0; k < trailSteps; k++) {
        const tp = Math.max(0, sp - k * 0.017);
        const pos3 = evaluateThrownStarPosition(tp);
        const swirl = k * 0.55 - time * 10 + spec.phase;
        const spread = spec.amp * Math.min(1, k / 5);
        const pr = project(
          pos3.x + Math.cos(swirl) * spread,
          pos3.y + Math.sin(swirl) * spread,
          pos3.z + Math.sin(swirl * 0.8) * spread
        );
        if (!pr.visible) continue;
        if (r === 0) centerTrailPts.push({ x: pr.x, y: pr.y });
        if (!started) {
          ctx.moveTo(pr.x, pr.y);
          started = true;
        } else {
          ctx.lineTo(pr.x, pr.y);
        }
      }
      if (started) {
        ctx.globalAlpha = spec.alpha;
        ctx.strokeStyle = spec.color;
        ctx.lineWidth = spec.width;
        ctx.stroke();
      }
    }

    // Sparkling multicolor stardust motes shedding along the star's wake
    const wakeSprites = [sprites.gold, sprites.ruby, sprites.emerald, sprites.ice, sprites.white];
    for (let k = 1; k < centerTrailPts.length; k++) {
      const frac = 1 - k / centerTrailPts.length;
      const jx = Math.sin(time * 16 + k * 2.3) * 14 * (1 - frac);
      const jy = Math.cos(time * 14 + k * 1.9) * 14 * (1 - frac);
      const mSz = Math.max(4, 22 * frac);
      ctx.globalAlpha = 0.86 * frac;
      ctx.drawImage(
        wakeSprites[k % wakeSprites.length],
        centerTrailPts[k].x + jx - mSz / 2,
        centerTrailPts[k].y + jy - mSz / 2,
        mSz,
        mSz
      );
    }

    // 2. Radiant Multicolor Falling Magic Star Head (prismatic halo satellites + white-gold diamond star!)
    if (pHead.visible) {
      const pulse = 1 + 0.18 * Math.sin(time * 20);
      if (sprites.nova) {
        const nSz = Math.min(280, pHead.scale * 4.2 * pulse);
        ctx.globalAlpha = 0.9 * pHead.depthAlpha;
        ctx.drawImage(sprites.nova, pHead.x - nSz / 2, pHead.y - nSz / 2, nSz, nSz);
      }
      // 4 orbiting prismatic star-petals (ruby, emerald, ice, gold) spinning around the core
      const petalSprites = [sprites.ruby, sprites.emerald, sprites.ice, sprites.gold];
      for (let s = 0; s < 4; s++) {
        const a = time * 9 + s * (TAU / 4);
        const rad = Math.min(34, pHead.scale * 0.42);
        const px = pHead.x + Math.cos(a) * rad;
        const py = pHead.y + Math.sin(a) * rad;
        const pSz = Math.min(82, pHead.scale * 1.15 * pulse);
        ctx.globalAlpha = 0.85 * pHead.depthAlpha;
        ctx.drawImage(petalSprites[s], px - pSz / 2, py - pSz / 2, pSz, pSz);
      }
      const cSz = Math.min(125, pHead.scale * 1.55 * pulse);
      ctx.globalAlpha = pHead.depthAlpha;
      ctx.drawImage(sprites.white, pHead.x - cSz / 2, pHead.y - cSz / 2, cSz, cSz);
      if (sprites.diamond) {
        const dSz = Math.min(195, pHead.scale * 2.85 * pulse);
        ctx.globalAlpha = pHead.depthAlpha;
        ctx.drawImage(sprites.diamond, pHead.x - dSz / 2, pHead.y - dSz / 2, dSz, dSz);
      }
    }
  }

  // G. Stage 6A: SPECTACULAR MULTICOLOR STARBURST PUFF EXPLOSION at (0, -9.5, 0) -> 3D Gifts POP!
  if (frame.groundImpactProgress > 0.002 && frame.groundImpactProgress < 0.998) {
    const gp = frame.groundImpactProgress;
    const burstEase = 1 - Math.pow(1 - gp, 2.7);
    const fade = Math.pow(1 - gp, 1.15);
    const baseY = ENTITY_STATIONS.groundImpact.y;

    // 1. 104 3D Multicolor Fireworks Starburst Motes exploding in a lush glowing dome (gravity arc!)
    for (let i = 0; i < entities.impactBurst.length; i++) {
      const m = entities.impactBurst[i];
      const travel = burstEase * 1.15;
      const wx = m.vx * travel;
      const wy = baseY + Math.max(0.05, m.vy * travel - 3.6 * gp * gp);
      const wz = m.vz * travel;
      const proj = project(wx, wy, wz);
      if (!proj.visible) continue;
      const tw = 0.72 + 0.28 * Math.sin(time * 16 + m.phase);
      const sz = Math.max(3, Math.min(62, proj.scale * m.size * (1.35 - 0.55 * gp) * tw));
      ctx.globalAlpha = Math.min(1, fade * 0.96 * proj.depthAlpha);
      ctx.drawImage(pickSprite(m.color), proj.x - sz / 2, proj.y - sz / 2, sz, sz);
      if (m.accent && sprites.diamond && gp < 0.75) {
        const dSz = Math.min(92, sz * 1.9);
        ctx.globalAlpha = fade * 0.85 * proj.depthAlpha;
        ctx.drawImage(sprites.diamond, proj.x - dSz / 2, proj.y - dSz / 2, dSz, dSz);
      }
    }

    // 2. Twin Expanding Multicolor Shockwave Rings along the snowy floor where gifts POP out!
    const rMain = 0.7 + burstEase * 12.2;
    const rInner = 0.35 + burstEase * 7.4;
    const ringColors: IntroParticleColor[] = ['gold', 'ruby', 'emerald', 'ice', 'white'];
    const ringPts = 46;
    for (let i = 0; i < ringPts; i++) {
      const ang = (i / ringPts) * TAU + gp * 1.1;
      const pOuter = project(Math.cos(ang) * rMain, baseY + 0.16, Math.sin(ang) * rMain);
      if (pOuter.visible) {
        const sz = Math.max(3.5, Math.min(54, pOuter.scale * 0.48 * (1.25 - 0.5 * gp)));
        ctx.globalAlpha = fade * 0.95 * pOuter.depthAlpha;
        ctx.drawImage(pickSprite(ringColors[i % ringColors.length]), pOuter.x - sz / 2, pOuter.y - sz / 2, sz, sz);
      }
      if (i % 2 === 0) {
        const lift = Math.sin(gp * Math.PI) * (0.9 + (i % 5) * 0.55);
        const pIn = project(Math.cos(ang) * rInner, baseY + lift, Math.sin(ang) * rInner);
        if (pIn.visible) {
          const sz2 = Math.max(3, Math.min(40, pIn.scale * 0.34));
          ctx.globalAlpha = fade * 0.85 * pIn.depthAlpha;
          ctx.drawImage(pickSprite(ringColors[(i + 2) % ringColors.length]), pIn.x - sz2 / 2, pIn.y - sz2 / 2, sz2, sz2);
        }
      }
    }

    // 3. Radiant Central "PUFF!" Prismatic Ground Flash right as the 3D gifts materialize
    const pImpact = project(0, baseY + 0.3, 0);
    if (pImpact.visible && sprites.nova) {
      const fSz = Math.min(460, pImpact.scale * (3.2 + 4.4 * burstEase));
      ctx.globalAlpha = Math.pow(1 - gp, 1.55) * 0.98 * pImpact.depthAlpha;
      ctx.drawImage(sprites.nova, pImpact.x - fSz / 2, pImpact.y - fSz / 2, fSz, fSz);
    }
  }

  // Batched luminous stardust river ribbons during 1-to-1 particle disintegration & reassembly!
  if (goldRibbonSegs.length > 0 && ribbonSwirlAlpha > 0.01) {
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let s = 0; s < goldRibbonSegs.length; s += 4) {
      ctx.moveTo(goldRibbonSegs[s], goldRibbonSegs[s + 1]);
      ctx.lineTo(goldRibbonSegs[s + 2], goldRibbonSegs[s + 3]);
    }
    ctx.globalAlpha = 0.32 * ribbonSwirlAlpha;
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    ctx.globalAlpha = 0.65 * ribbonSwirlAlpha;
    ctx.strokeStyle = '#fef9c3';
    ctx.lineWidth = 1.15;
    ctx.stroke();
  }

  if (rubyRibbonSegs.length > 0 && ribbonSwirlAlpha > 0.01) {
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let s = 0; s < rubyRibbonSegs.length; s += 4) {
      ctx.moveTo(rubyRibbonSegs[s], rubyRibbonSegs[s + 1]);
      ctx.lineTo(rubyRibbonSegs[s + 2], rubyRibbonSegs[s + 3]);
    }
    ctx.globalAlpha = 0.38 * ribbonSwirlAlpha;
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }

  ctx.restore();
}

export interface IntroUIState {
  mode: 'waiting' | 'playing' | 'complete';
  uiAlpha: number;
  letterboxRatio: number;
  actIndex: number;
  subtitle: CinematicSubtitleState | null;
}

export interface CanvasHandle {
  startIntro: () => void;
  skipIntro: () => void;
  restartIntro: () => void;
  resetCamera: () => void;
  takeSnapshot: () => void;
}

interface Props {
  settings: TreeSettings;
  gestureDeltaX?: number;
  gestureDeltaY?: number;
  autoStartIntro?: boolean;
  onPortraitStatusUpdate?: (status: PortraitLoadStatus, message?: string) => void;
  onIntroFrameUpdate?: (state: IntroUIState) => void;
  onCameraUpdate?: (
    yaw: number,
    pitch: number,
    width: number,
    height: number,
    focal: number,
    scatter: number,
    intro: number
  ) => void;
}

export const ChristmasTreeCanvas = React.memo(forwardRef<CanvasHandle, Props>(
  ({
    settings,
    gestureDeltaX = 0,
    gestureDeltaY = 0,
    autoStartIntro = false,
    onPortraitStatusUpdate,
    onIntroFrameUpdate,
    onCameraUpdate,
  }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    // Chaos vs Formed scatter factor (0 = formed tree, 1 = dispersed galaxy)
    const scatterRef = useRef<number>(0);
    // Lock active morph choreography until scatter cleanly reaches 0 or 1 so mid-animation reversals NEVER teleport particles!
    const activeChoreographyRef = useRef<'idle' | 'opening' | 'closing'>('idle');
    const starSequenceRef = useRef<number>(0);
    const zoomRef = useRef<number>(1.0);
    const lastCameraUpdateRef = useRef<number>(0);
    const lastRenderMsRef = useRef<number>(0);
    const lastCameraSentRef = useRef<{ w: number; h: number; scatter: number; intro: number }>({
      w: 0,
      h: 0,
      scatter: -1,
      intro: -1,
    });
    const backgroundGradientRef = useRef<{ key: string; gradient: CanvasGradient | null }>({
      key: '',
      gradient: null,
    });
    const groundGlowCacheRef = useRef<{ key: string; canvas: HTMLCanvasElement | null }>({
      key: '',
      canvas: null,
    });
    const starCacheRef = useRef<{
      key: string;
      haloCanvas: HTMLCanvasElement | null;
      bodyCanvas: HTMLCanvasElement | null;
      radius: number;
    }>({
      key: '',
      haloCanvas: null,
      bodyCanvas: null,
      radius: 0,
    });
    const greetingCacheRef = useRef<{
      key: string;
      canvas: HTMLCanvasElement | null;
      width: number;
      height: number;
      textWidth: number;
    }>({
      key: '',
      canvas: null,
      width: 0,
      height: 0,
      textWidth: 0,
    });

  // Scene points refs
  const treePointsRef = useRef<TreePoint[]>([]);
  const tempStarPointsRef = useRef<TreePoint[]>([]);
  const portraitTargetsRef = useRef<PortraitTargets | null>(null);
  const portraitAspectRef = useRef(1);
  const portraitRequestRef = useRef(0);
  const orbitPointsRef = useRef<OrbitPoint[]>([]);
  const sparklesRef = useRef<Sparkle[]>([]);
  const petalsRef = useRef<Petal[]>([]);
  const snowflakesRef = useRef<Snowflake[]>([]);
  const meteorsRef = useRef<Meteor[]>([]);
  const burstsRef = useRef<BurstParticle[]>([]);
  const spritesRef = useRef<HTMLCanvasElement[]>([]);
  const starlightSpriteRef = useRef<HTMLCanvasElement | null>(null);
  const goldSparkSpriteRef = useRef<HTMLCanvasElement | null>(null);
  const rubySparkSpriteRef = useRef<HTMLCanvasElement | null>(null);
  const emeraldSparkSpriteRef = useRef<HTMLCanvasElement | null>(null);
  const iceSparkSpriteRef = useRef<HTMLCanvasElement | null>(null);
  const diamondStarSpriteRef = useRef<HTMLCanvasElement | null>(null);
  const goldenDiamondSpriteRef = useRef<HTMLCanvasElement | null>(null);
  const goldBokehSpriteRef = useRef<HTMLCanvasElement | null>(null);
  const emeraldBokehSpriteRef = useRef<HTMLCanvasElement | null>(null);
  const starburstRaysSpriteRef = useRef<HTMLCanvasElement | null>(null);
  const snowSpriteRef = useRef<HTMLCanvasElement | null>(null);
  const fluffySnowSpriteRef = useRef<HTMLCanvasElement | null>(null);
  const crystalSnowSpriteRef = useRef<HTMLCanvasElement | null>(null);
  const snowBokehSpriteRef = useRef<HTMLCanvasElement | null>(null);
  const supernovaSpriteRef = useRef<HTMLCanvasElement | null>(null);
  const vignetteCacheRef = useRef<{ key: string; canvas: HTMLCanvasElement | null }>({
    key: '',
    canvas: null,
  });

  // Cinematic 4-Act Short Film Intro State Machine (waiting -> playing -> skipping -> complete)
  const introPhaseRef = useRef<'waiting' | 'playing' | 'skipping' | 'complete'>('waiting');
  const introElapsedRef = useRef<number>(0);
  const skipStateRef = useRef<{ from: CinematicIntroFrame; elapsed: number; duration: number } | null>(null);
  const introAudioCuesRef = useRef({
    sparkBloom: false,
    reindeer: false,
    bells: false,
    sleigh: false,
    starThrow: false,
    groundImpact: false,
    morph: false,
    star: false,
  });
  const lastIntroUISentRef = useRef<string>('');
  const onIntroFrameUpdateRef = useRef(onIntroFrameUpdate);
  onIntroFrameUpdateRef.current = onIntroFrameUpdate;

  // Time & Intro tracking
  const startTimeRef = useRef<number>(0);
  const introStartRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const animFrameRef = useRef<number>(0);

  // Dimensions
  const dimRef = useRef({ w: 0, h: 0, dpr: 1, focal: 800 });

  // Interactive user drag rotation
  const manualRotRef = useRef({ yaw: 0, pitch: 0 });
  const isDraggingRef = useRef<boolean>(false);
  const lastPointerRef = useRef({ x: 0, y: 0 });

  const currentTheme = THEMES[settings.themeId] || THEMES.frozen;
  const settingsRef = useRef(settings);
  const currentThemeRef = useRef(currentTheme);
  settingsRef.current = settings;
  currentThemeRef.current = currentTheme;

  const gestureRef = useRef({ dx: gestureDeltaX, dy: gestureDeltaY });
  useEffect(() => {
    gestureRef.current = { dx: gestureDeltaX, dy: gestureDeltaY };
  }, [gestureDeltaX, gestureDeltaY]);

  const onCameraUpdateRef = useRef(onCameraUpdate);
  useEffect(() => {
    onCameraUpdateRef.current = onCameraUpdate;
  }, [onCameraUpdate]);

  // Rebuild scene particles
  const rebuildScene = useCallback(() => {
    const { w, h } = dimRef.current;
    if (w === 0 || h === 0) return;

    const sceneSettings = settingsRef.current;
    const palette = currentThemeRef.current.palette;
    const treePalette = currentThemeRef.current.treePalette;

    // 1. Lush Tiered 3D Pine Foliage & Embedded Fairy Lights
    const pts: TreePoint[] = [];
    const total = sceneSettings.totalPoints;
    const strings = sceneSettings.strings;
    const turns = sceneSettings.turns;

    for (let i = 0; i < total; i++) {
      const st = i % strings;
      const t = Math.floor(i / strings) / (total / strings);
      // Organic 7-tier scalloped pine bough profile + volumetric inner foliage depth!
      const tierWave = 1 + 0.13 * Math.sin(t * 7.5 * TAU) * (1 - t * 0.65);
      const isInnerCore = i % 4 === 0;
      const depthScale = isInnerCore ? rand(0.84, 0.52) : rand(1.04, 0.90);
      const radius = (6.9 * Math.pow(1 - t, 0.86) + 0.42) * tierWave * depthScale;
      const ang = t * turns * TAU + (st * TAU) / strings + (isInnerCore ? rand(0.45, -0.45) : 0);
      const j = 0.16;
      const ep = energyCloudPos(w, h);

      // Rich festive balance: ~81% layered emerald pine needles, ~15% warm golden fairy lights, ~4% glowing ornaments
      const isFairyLight = !isInnerCore && Math.random() < 0.16;
      const ornament = !isInnerCore && !isFairyLight && Math.random() < 0.045;
      const colorIndex = treePalette
        ? isFairyLight || ornament
          ? Math.floor(Math.random() * palette.length)
          : palette.length + Math.min(treePalette.length - 1, Math.floor(t * treePalette.length))
        : Math.floor(Math.random() * palette.length);
      const originalColor: ColorRGB =
        treePalette && colorIndex >= palette.length
          ? treePalette[colorIndex - palette.length]
          : palette[colorIndex];

      pts.push({
        x: Math.cos(ang) * radius + rand(j, -j),
        y: -8.6 + t * 14.9 + rand(j, -j),
        z: Math.sin(ang) * radius + rand(j, -j),
        t: t,
        c: colorIndex,
        originalColor,
        base: ornament ? rand(1.1, 1.5) : isFairyLight ? rand(0.44, 0.72) : rand(0.24, 0.42),
        phase: rand(TAU),
        fade: t > 0.92 ? 1 - ((t - 0.92) / 0.08) * 0.45 : 1,
        sx: ep[0],
        sy: ep[1],
        portraitX: 0.5,
        portraitY: 0.5,
        portraitLight: 0,
      });
    }
    if (portraitTargetsRef.current) {
      assignPortraitTargets(pts, portraitTargetsRef.current, tempStarPointsRef);
    }
    treePointsRef.current = pts;

    // 2. Orbiting Points (Fairy dust)
    const orbits: OrbitPoint[] = [];
    for (let o = 0; o < sceneSettings.orbitCount; o++) {
      orbits.push({
        a0: rand(TAU),
        r: rand(7.6, 2.2),
        y: rand(5.5, -8.5),
        spd: rand(0.9, 0.25) * (Math.random() < 0.5 ? -1 : 1),
        ws: rand(1.2, 0.3),
        ph: rand(TAU),
        c: Math.floor(Math.random() * palette.length),
        size: rand(0.34, 0.14),
      });
    }
    orbitPointsRef.current = orbits;

    // 3. Sparkles
    const spk: Sparkle[] = [];
    for (let s = 0; s < sceneSettings.sparkleCount; s++) {
      spk.push({
        x: rand(w, -w * 0.1),
        y: rand(h, -h * 0.2),
        r: rand(30, 6),
        speed: rand(0.6, 0.12),
        drift: rand(TAU),
        alpha: rand(0.3, 0.06),
      });
    }
    sparklesRef.current = spk;

    // 4. Petals
    const pet: Petal[] = [];
    for (let p = 0; p < sceneSettings.petalCount; p++) {
      pet.push({
        x: rand(w),
        y: rand(h),
        r: rand(4.5, 1.8),
        sp: rand(1.5, 0.4),
        sw: rand(TAU),
        rot: rand(TAU),
        rs: rand(0.05, -0.05),
      });
    }
    petalsRef.current = pet;

    // 5. Meteors
    const met: Meteor[] = [];
    for (let m = 0; m < sceneSettings.meteorCount; m++) {
      met.push({
        t0: rand(9),
        dur: 1.1,
        x0: rand(w * 0.85, w * 0.2),
        y0: rand(h * 0.25, -h * 0.1),
        dx: rand(-0.42, -0.24) * w,
        dy: rand(0.45, 0.28) * h,
      });
    }
    meteorsRef.current = met;

    // 6. Plush, Realistic Multi-Depth Winter Snowfall (220 layered puffs, cottony snow clumps, crystals & bokeh!)
    const flakes: Snowflake[] = [];
    const totalFlakes = 220;
    for (let f = 0; f < totalFlakes; f++) {
      const layer: Snowflake['layer'] = f < 95 ? 'far' : f < 180 ? 'mid' : 'near';
      const kind: Snowflake['kind'] =
        layer === 'far'
          ? f % 3 === 0
            ? 'clump'
            : 'puff'
          : layer === 'mid'
            ? f % 5 === 0
              ? 'crystal'
              : f % 2 === 0
                ? 'clump'
                : 'puff'
            : f % 4 === 0
              ? 'crystal'
              : 'clump';
      flakes.push({
        x: rand(w),
        y: rand(h),
        size:
          layer === 'far'
            ? rand(7.2, 3.6)
            : layer === 'mid'
              ? kind === 'crystal'
                ? rand(16.5, 10.5)
                : kind === 'clump'
                  ? rand(15.5, 9.2)
                  : rand(11.5, 6.8)
              : kind === 'crystal'
                ? rand(24, 16)
                : rand(29, 17.5),
        speedY:
          layer === 'far'
            ? rand(34, 18)
            : layer === 'mid'
              ? rand(62, 36)
              : rand(96, 62),
        driftAmp:
          layer === 'far'
            ? rand(16, 7)
            : layer === 'mid'
              ? rand(30, 14)
              : rand(44, 22),
        driftFreq: rand(1.25, 0.48),
        phase: rand(TAU),
        alpha:
          layer === 'far'
            ? rand(0.68, 0.34)
            : layer === 'mid'
              ? rand(0.95, 0.62)
              : rand(0.58, 0.30),
        rot: rand(TAU),
        rotSpeed: (Math.random() < 0.5 ? -1 : 1) * rand(0.95, 0.25),
        layer,
        kind,
      });
    }
    snowflakesRef.current = flakes;
  }, []);

  // Handle Resize
  const handleResize = useCallback(() => {
    const cv = canvasRef.current;
    if (!cv) return;

    const w = window.innerWidth;
    const h = window.innerHeight;
    // Cap DPR at 1 for particle Canvas2D: cuts pixel fill cost by 36%-75% on 125%/150%/Retina displays!
    const dpr = 1;

    cv.width = Math.floor(w * dpr);
    cv.height = Math.floor(h * dpr);
    cv.style.width = `${w}px`;
    cv.style.height = `${h}px`;

    const ctx = cv.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    dimRef.current = {
      w,
      h,
      dpr,
      focal: Math.max(760, h * 1.3) * 0.82,
    };

    rebuildScene();
  }, [rebuildScene]);

  // Update scene assets without restarting the animation loop.
  useEffect(() => {
    spritesRef.current = generateSprites([
      ...currentTheme.palette,
      ...(currentTheme.treePalette || []),
    ]);
    starlightSpriteRef.current = makeStarlightSprite(64);
    goldSparkSpriteRef.current = makeSprite([255, 224, 132], 64);
    rubySparkSpriteRef.current = makeSprite([239, 72, 72], 64);
    emeraldSparkSpriteRef.current = makeSprite([34, 197, 94], 64);
    iceSparkSpriteRef.current = makeSprite([186, 232, 255], 64);
    diamondStarSpriteRef.current = makeDiamondStarSprite(64);
    goldenDiamondSpriteRef.current = makeGoldenDiamondSprite(64);
    goldBokehSpriteRef.current = makeBokehEmberSprite([255, 214, 118], 64);
    emeraldBokehSpriteRef.current = makeBokehEmberSprite([62, 224, 146], 64);
    if (!starburstRaysSpriteRef.current) {
      starburstRaysSpriteRef.current = makeSunburstRaysSprite(256);
    }
    if (!snowSpriteRef.current) {
      snowSpriteRef.current = makeSnowflakeSprite(48);
    }
    if (!fluffySnowSpriteRef.current) {
      fluffySnowSpriteRef.current = makeFluffySnowClumpSprite(56);
    }
    if (!crystalSnowSpriteRef.current) {
      crystalSnowSpriteRef.current = makeCrystalSnowflakeSprite(56);
    }
    if (!snowBokehSpriteRef.current) {
      snowBokehSpriteRef.current = makeSnowBokehSprite(96);
    }
    if (!supernovaSpriteRef.current) {
      const sCv = document.createElement('canvas');
      sCv.width = 256;
      sCv.height = 256;
      const sCtx = sCv.getContext('2d');
      if (sCtx) {
        const g = sCtx.createRadialGradient(128, 128, 0, 128, 128, 128);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(0.18, 'rgba(255,246,210,0.92)');
        g.addColorStop(0.45, 'rgba(255,205,110,0.38)');
        g.addColorStop(0.78, 'rgba(255,180,90,0.08)');
        g.addColorStop(1, 'rgba(255,180,90,0)');
        sCtx.fillStyle = g;
        sCtx.fillRect(0, 0, 256, 256);
      }
      supernovaSpriteRef.current = sCv;
    }
  }, [currentTheme]);

  useEffect(() => {
    rebuildScene();
  }, [
    rebuildScene,
    settings.totalPoints,
    settings.strings,
    settings.turns,
    settings.themeId,
    settings.orbitCount,
    settings.sparkleCount,
    settings.petalCount,
    settings.meteorCount,
  ]);

  useEffect(() => {
    const requestId = ++portraitRequestRef.current;
    portraitTargetsRef.current = null;
    portraitAspectRef.current = 1;
    onPortraitStatusUpdate?.('loading');
    const image = new window.Image();
    image.crossOrigin = 'anonymous';
    const fail = (error: Error) => {
      if (portraitRequestRef.current !== requestId) return;
      portraitTargetsRef.current = null;
      onPortraitStatusUpdate?.('error', error.message);
      console.error('Unable to process the tree portrait image.', error);
    };
    let startDelayId: number | null = null;
    image.onload = () => {
      // Stagger portrait CPU/WASM processing well into the 24.8s intro so opening frames stay silky smooth!
      const delayMs = requestId === 1 ? 6500 : 60;
      startDelayId = window.setTimeout(() => {
        if (portraitRequestRef.current !== requestId) return;
        void processPortraitImage(image)
          .then((targets) => {
            if (portraitRequestRef.current !== requestId) return;
            portraitTargetsRef.current = targets;
            portraitAspectRef.current = targets.aspect;
            assignPortraitTargets(treePointsRef.current, targets, tempStarPointsRef);
            onPortraitStatusUpdate?.('ready');
          })
          .catch((error: unknown) => {
            fail(error instanceof Error ? error : new Error(String(error)));
          });
      }, delayMs);
    };
    image.onerror = () => {
      fail(new Error(`Unable to load tree portrait image: ${settings.portraitUrl}`));
    };
    if (settings.portraitUrl) image.src = settings.portraitUrl;
    else fail(new Error('Choose a portrait image before expanding the tree'));

    return () => {
      portraitRequestRef.current += 1;
      if (startDelayId !== null) window.clearTimeout(startDelayId);
      image.onload = null;
      image.onerror = null;
    };
  }, [settings.portraitUrl, onPortraitStatusUpdate]);

  // Auto-start the 3D cinematic intro immediately when lazy-mounted after the Quiz + Video stage!
  useEffect(() => {
    if (!autoStartIntro || introPhaseRef.current !== 'waiting') return;
    chimeAudio.unlock();
    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    manualRotRef.current = { yaw: 0, pitch: 0 };
    zoomRef.current = 1.0;
    starSequenceRef.current = 0;
    introAudioCuesRef.current = {
      sparkBloom: false,
      reindeer: false,
      bells: false,
      sleigh: false,
      starThrow: false,
      groundImpact: false,
      morph: false,
      star: false,
    };
    if (prefersReducedMotion) {
      skipStateRef.current = {
        from: getWaitingIntroFrame(0),
        elapsed: 0,
        duration: 0.4,
      };
      introPhaseRef.current = 'skipping';
      return;
    }
    chimeAudio.playVoidSparkTone();
    introElapsedRef.current = 0;
    skipStateRef.current = null;
    introPhaseRef.current = 'playing';
  }, [autoStartIntro]);

  // Expose controls to parent via ref
  useImperativeHandle(ref, () => ({
    startIntro: () => {
      chimeAudio.unlock();
      const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      manualRotRef.current = { yaw: 0, pitch: 0 };
      zoomRef.current = 1.0;
      introAudioCuesRef.current = {
        sparkBloom: false,
        reindeer: false,
        bells: false,
        sleigh: false,
        starThrow: false,
        groundImpact: false,
        morph: false,
        star: false,
      };
      starSequenceRef.current = 0;

      if (prefersReducedMotion) {
        // Accessible smooth 0.4s fade straight to full resting Christmas tree
        skipStateRef.current = {
          from: getWaitingIntroFrame(lastTimeRef.current || 0),
          elapsed: 0,
          duration: 0.4,
        };
        introPhaseRef.current = 'skipping';
        return;
      }

      chimeAudio.playVoidSparkTone();
      introElapsedRef.current = 0;
      skipStateRef.current = null;
      introPhaseRef.current = 'playing';
    },
    skipIntro: () => {
      if (introPhaseRef.current === 'complete' || introPhaseRef.current === 'skipping') return;
      const fromFrame =
        introPhaseRef.current === 'waiting'
          ? getWaitingIntroFrame(lastTimeRef.current || 0)
          : evaluateCinematicIntro(introElapsedRef.current);
      skipStateRef.current = {
        from: fromFrame,
        elapsed: 0,
        duration: SKIP_BLEND_DURATION,
      };
      introPhaseRef.current = 'skipping';
    },
    restartIntro: () => {
      chimeAudio.unlock();
      const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      manualRotRef.current = { yaw: 0, pitch: 0 };
      zoomRef.current = 1.0;
      scatterRef.current = 0;
      activeChoreographyRef.current = 'idle';
      introAudioCuesRef.current = {
        sparkBloom: false,
        reindeer: false,
        bells: false,
        sleigh: false,
        starThrow: false,
        groundImpact: false,
        morph: false,
        star: false,
      };
      starSequenceRef.current = 0;
      introStartRef.current = (performance.now() - startTimeRef.current) / 1000;
      rebuildScene();

      if (prefersReducedMotion) {
        skipStateRef.current = {
          from: getWaitingIntroFrame(lastTimeRef.current || 0),
          elapsed: 0,
          duration: 0.4,
        };
        introPhaseRef.current = 'skipping';
        return;
      }

      chimeAudio.playVoidSparkTone();
      introElapsedRef.current = 0;
      skipStateRef.current = null;
      introPhaseRef.current = 'playing';
    },
    resetCamera: () => {
      manualRotRef.current = { yaw: 0, pitch: 0 };
    },
    takeSnapshot: () => {
      const cv = canvasRef.current;
      if (!cv) return;
      const dataUrl = cv.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `merry-christmas-${settings.themeId}-${Date.now()}.png`;
      a.click();
    },
  }));

  // Handle Burst Click/Tap
  const triggerBurst = (clientX: number, clientY: number) => {
    chimeAudio.playChime(rand(1200, 700), 0.1);

    const burstList: BurstParticle[] = [];
    const count = 18;
    const palLen = currentTheme.palette.length;

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * TAU;
      const speed = rand(6.5, 2.0);
      burstList.push({
        x: clientX,
        y: clientY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: rand(5, 2),
        alpha: 1,
        colorIdx: Math.floor(Math.random() * palLen),
        life: 0,
        maxLife: rand(45, 25),
      });
    }

    burstsRef.current.push(...burstList);
  };

  // Pointer interactions (drag rotation & tap burst — locked cleanly during the cinematic intro!)
  const handlePointerDown = (e: React.PointerEvent) => {
    if (introPhaseRef.current !== 'complete' || !settings.interactiveRotation) return;
    isDraggingRef.current = true;
    lastPointerRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (introPhaseRef.current !== 'complete' || !isDraggingRef.current || !settings.interactiveRotation) return;
    const dx = e.clientX - lastPointerRef.current.x;
    const dy = e.clientY - lastPointerRef.current.y;
    lastPointerRef.current = { x: e.clientX, y: e.clientY };

    // Update yaw & pitch
    manualRotRef.current.yaw += dx * 0.006;
    manualRotRef.current.pitch = Math.max(-0.4, Math.min(0.4, manualRotRef.current.pitch - dy * 0.004));
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (introPhaseRef.current !== 'complete') {
      isDraggingRef.current = false;
      return;
    }
    if (isDraggingRef.current) {
      // If it was just a click (minimal drag distance), spawn a sparkle burst!
      const cv = canvasRef.current;
      if (cv) {
        triggerBurst(e.clientX, e.clientY);
      }
    }
    isDraggingRef.current = false;
  };

  // Main Render Loop
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    handleResize();
    window.addEventListener('resize', handleResize);

    // Anchor intro cleanly to the very first rendered frame (avoids first-frame dt jump on page load!)
    startTimeRef.current = 0;
    introStartRef.current = 0;
    lastTimeRef.current = 0;

    const render = () => {
      // Pause animation completely when tab is hidden
      if (document.hidden) {
        animFrameRef.current = requestAnimationFrame(render);
        return;
      }

      const currentTimeMs = performance.now();
      // Smooth 40 FPS cap: prevents 120Hz/144Hz monitors from burning 3x CPU!
      if (lastRenderMsRef.current && currentTimeMs - lastRenderMsRef.current < 24) {
        animFrameRef.current = requestAnimationFrame(render);
        return;
      }
      lastRenderMsRef.current = currentTimeMs;

      if (startTimeRef.current === 0) {
        startTimeRef.current = currentTimeMs;
        introStartRef.current = 0;
      }
      const time = (currentTimeMs - startTimeRef.current) / 1000;
      const dt = lastTimeRef.current ? Math.min(0.04, time - lastTimeRef.current) : 0.024;
      lastTimeRef.current = time;

      const { w, h, focal } = dimRef.current;
      const sprites = spritesRef.current;
      const frameSettings = settingsRef.current;
      const frameTheme = currentThemeRef.current;

      if (w === 0 || h === 0 || sprites.length === 0) {
        animFrameRef.current = requestAnimationFrame(render);
        return;
      }

      // Evaluate 4-Act Cinematic Short Film State Machine (waiting -> playing -> skipping -> complete)
      let introFrame: CinematicIntroFrame;
      if (introPhaseRef.current === 'waiting') {
        introFrame = getWaitingIntroFrame(time);
      } else if (introPhaseRef.current === 'playing') {
        introElapsedRef.current += dt;
        const tIntro = introElapsedRef.current;
        introFrame = evaluateCinematicIntro(tIntro);

        // Synchronized Continuous Particle-Metamorphosis Web Audio Cues (24.8s film)
        const cues = introAudioCuesRef.current;
        if (tIntro >= 1.9 && !cues.sparkBloom) {
          cues.sparkBloom = true;
          chimeAudio.playSparkBloomPad();
        }
        if (tIntro >= 4.4 && !cues.reindeer) {
          cues.reindeer = true;
          chimeAudio.playChristmasEntitiesCelesta('reindeer');
        }
        if (tIntro >= 8.9 && !cues.bells) {
          cues.bells = true;
          chimeAudio.playChristmasEntitiesCelesta('bells');
        }
        if (tIntro >= 13.0 && !cues.sleigh) {
          cues.sleigh = true;
          chimeAudio.playSantaSleighJingle();
        }
        if (tIntro >= 16.4 && !cues.starThrow) {
          cues.starThrow = true;
          chimeAudio.playMagicStarThrow();
        }
        if (tIntro >= 18.0 && !cues.groundImpact) {
          cues.groundImpact = true;
          chimeAudio.playGroundImpactBloom();
        }
        if (tIntro >= 19.35 && !cues.morph) {
          cues.morph = true;
          chimeAudio.playMetamorphosisCrescendo();
        }
        if (introFrame.starReveal >= 0.04 && !cues.star) {
          cues.star = true;
          chimeAudio.playStarIgnitionChord();
        }

        if (introFrame.isComplete) {
          introPhaseRef.current = 'complete';
          starSequenceRef.current = 10; // Lock 3D star at full 1.0 brightness with ZERO re-animation!
        }
      } else if (introPhaseRef.current === 'skipping' && skipStateRef.current) {
        skipStateRef.current.elapsed += dt;
        const p = Math.min(1, skipStateRef.current.elapsed / Math.max(0.05, skipStateRef.current.duration));
        introFrame = blendIntroToRest(skipStateRef.current.from, p);
        if (p >= 1) {
          skipStateRef.current = null;
          introPhaseRef.current = 'complete';
          starSequenceRef.current = 10;
          introFrame = getRestingIntroFrame();
        }
      } else {
        introFrame = getRestingIntroFrame();
      }

      const isIntroActive = !introFrame.isComplete;
      const intro = introFrame.treeReveal;

      // Sync overlay UI state cleanly (0 React re-renders per second once intro is complete!)
      if (onIntroFrameUpdateRef.current) {
        const uiMode: IntroUIState['mode'] =
          introPhaseRef.current === 'waiting'
            ? 'waiting'
            : introPhaseRef.current === 'complete'
              ? 'complete'
              : 'playing';
        const sub = introFrame.subtitle;
        const subKey = sub
          ? `${sub.id}:${sub.opacity.toFixed(2)}:${sub.progress.toFixed(2)}`
          : 'none';
        const uiKey = `${uiMode}:${introFrame.uiAlpha.toFixed(2)}:${introFrame.letterboxRatio.toFixed(
          3
        )}:${introFrame.actIndex}:${subKey}`;
        if (lastIntroUISentRef.current !== uiKey) {
          lastIntroUISentRef.current = uiKey;
          onIntroFrameUpdateRef.current({
            mode: uiMode,
            uiAlpha: introFrame.uiAlpha,
            letterboxRatio: introFrame.letterboxRatio,
            actIndex: introFrame.actIndex,
            subtitle: sub,
          });
        }
      }

      // Apply AI hand gesture rotation ONLY after cinematic intro completes!
      const gDx = gestureRef.current.dx;
      const gDy = gestureRef.current.dy;
      gestureRef.current = { dx: 0, dy: 0 };
      if (!isIntroActive) {
        if (gDx !== 0) {
          manualRotRef.current.yaw += gDx * 1.85;
        }
        if (gDy !== 0) {
          manualRotRef.current.pitch = Math.max(
            -0.42,
            Math.min(0.42, manualRotRef.current.pitch - gDy * 1.2)
          );
        }
      }

      // Camera Angle, 6-DOF World Rig & Zoom (exact C1 continuity on yaw at t = 19.5s -> ZERO snap, ZERO brake!)
      const effFocal = focal * (isIntroActive ? introFrame.zoom : zoomRef.current);
      const autoAngle = frameSettings.autoRotate ? time * frameSettings.rotationSpeed + Math.sin(time * 0.4) * 0.1 : 0;
      const liveYaw = autoAngle + manualRotRef.current.yaw;
      const yaw = isIntroActive
        ? introFrame.liveYawBlend <= 0.0001
          ? introFrame.cameraYaw
          : liveYaw + shortestAngleDiff(liveYaw, introFrame.cameraYaw) * (1 - introFrame.liveYawBlend)
        : liveYaw;
      const pitch = isIntroActive ? introFrame.pitch : manualRotRef.current.pitch;
      const cameraRig = isIntroActive
        ? {
            camX: introFrame.camX,
            camY: introFrame.camY,
            camD: introFrame.camD,
            roll: introFrame.roll,
            targetX: introFrame.targetX,
            targetY: introFrame.targetY,
            targetZ: introFrame.targetZ,
          }
        : undefined;
      const projectFrame = createProjector(yaw, pitch, w, h, effFocal, cameraRig);

      const hasPortrait = portraitTargetsRef.current !== null;
      const targetScatter = !isIntroActive && frameSettings.treeState === 'dispersed' && hasPortrait ? 1 : 0;

      // Lock active morph choreography until scatter settles cleanly at 0 or 1 so reversing mid-animation
      // smoothly glides particles back from their EXACT live positions with ZERO teleportation!
      if (scatterRef.current <= 0.005 && targetScatter === 1) {
        activeChoreographyRef.current = 'opening';
      } else if (scatterRef.current >= 0.995 && targetScatter === 0) {
        activeChoreographyRef.current = 'closing';
      } else if (activeChoreographyRef.current === 'idle' && Math.abs(targetScatter - scatterRef.current) > 0.005) {
        activeChoreographyRef.current = targetScatter > scatterRef.current ? 'opening' : 'closing';
      }

      const isReversing =
        (activeChoreographyRef.current === 'closing' && targetScatter === 1) ||
        (activeChoreographyRef.current === 'opening' && targetScatter === 0);

      // Cinematic pacing: ~2.15s opening, ~1.95s closing, ~1.10s silky recovery if user changes mind mid-flight!
      const morphDuration = isReversing
        ? 1.10
        : targetScatter > scatterRef.current
          ? 2.15
          : 1.95;
      const maxDelta = dt / morphDuration;
      const diffScatter = targetScatter - scatterRef.current;
      if (Math.abs(diffScatter) <= maxDelta) {
        scatterRef.current = targetScatter;
      } else {
        scatterRef.current += Math.sign(diffScatter) * maxDelta;
      }
      const scatter = scatterRef.current;
      if (
        (scatter <= 0.001 && targetScatter === 0) ||
        (scatter >= 0.999 && targetScatter === 1)
      ) {
        activeChoreographyRef.current = 'idle';
      }
      const portraitProgress = hasPortrait ? scatter : 0;
      const portraitClarity = 1 - portraitProgress;
      const particleProjectFrame =
        hasPortrait && !isIntroActive
          ? createProjector(yaw * (1 - portraitProgress), pitch * (1 - portraitProgress), w, h, effFocal)
          : projectFrame;
      const portraitAspect = portraitTargetsRef.current?.aspect ?? portraitAspectRef.current;
      const targetMaxH = h * 0.78;
      const targetMaxW = w * 0.84;
      const portraitHeight = Math.min(targetMaxH, targetMaxW / portraitAspect);
      const portraitWidth = portraitHeight * portraitAspect;
      const portraitLeft = (w - portraitWidth) / 2;
      // Shift portrait slightly higher so shoulders fade out gently right above the "Merry Christmas" text
      const portraitTop = Math.max(h * 0.015, (h * 0.84 - portraitHeight) / 2);
      if (isIntroActive) {
        starSequenceRef.current = 0;
      } else if (frameSettings.treeState !== 'formed' || !frameSettings.showStar) {
        starSequenceRef.current = 0;
      } else if (scatter < 0.06 && intro >= 0.9) {
        starSequenceRef.current += dt;
      }

      // Keep the DOM photo overlay silky (~30fps while portrait/photos are visible, 0fps during intro or closed tree!)
      const overlayIntro = isIntroActive ? 0 : 1;
      const lastSent = lastCameraSentRef.current;
      const photosActiveOrTransitioning =
        scatter > 0.08 ||
        lastSent.scatter > 0.08 ||
        overlayIntro !== lastSent.intro ||
        lastSent.w !== w ||
        lastSent.h !== h;
      const cameraIntervalMs = scatter > 0.25 ? 32 : 66;
      if (photosActiveOrTransitioning && currentTimeMs - lastCameraUpdateRef.current >= cameraIntervalMs) {
        onCameraUpdateRef.current?.(yaw, pitch, w, h, effFocal, scatter, overlayIntro);
        lastCameraUpdateRef.current = currentTimeMs;
        lastCameraSentRef.current = { w, h, scatter, intro: overlayIntro };
      }

      // 1. Background (supports total pitch-black Void Blackout in Act I -> smooth starry night reveal!)
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      if (introFrame.voidBlackout >= 0.998) {
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, w, h);
      } else {
        const gradientKey = `${w}:${h}:${frameTheme.bgGradient.join(':')}`;
        if (backgroundGradientRef.current.key !== gradientKey) {
          const gradient = ctx.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h * 0.45, Math.max(w, h) * 0.75);
          gradient.addColorStop(0, frameTheme.bgGradient[0]);
          gradient.addColorStop(0.5, frameTheme.bgGradient[1]);
          gradient.addColorStop(1, frameTheme.bgGradient[2]);
          backgroundGradientRef.current = { key: gradientKey, gradient };
        }
        const bgGrad = backgroundGradientRef.current.gradient;
        if (!bgGrad) {
          animFrameRef.current = requestAnimationFrame(render);
          return;
        }
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);
        if (introFrame.voidBlackout > 0.004) {
          ctx.fillStyle = '#000000';
          ctx.globalAlpha = introFrame.voidBlackout;
          ctx.fillRect(0, 0, w, h);
          ctx.globalAlpha = 1;
        }
      }

      const skyVisibility = Math.max(0, 1 - introFrame.voidBlackout * 1.12);

      // 2. Ambient Sparkles (muted in total void, blooming softly as the night sky wakes up)
      if (skyVisibility > 0.01) {
        ctx.globalCompositeOperation = 'lighter';
        const sparkles = sparklesRef.current;
        for (let i = 0; i < sparkles.length; i++) {
          const f = sparkles[i];
          f.y -= f.speed * dt * 60;
          f.x += Math.sin(f.drift + f.y * 0.008) * 0.4;
          if (f.y < -f.r) {
            f.y = h + f.r;
            f.x = rand(w, -w * 0.1);
          }
          const size = f.r * 2;
          const flick = 0.7 + 0.3 * Math.sin(time * 1.2 + f.drift);
          const flare = Math.pow(Math.max(0, Math.sin(time * 0.7 + f.drift * 3)), 12);
          ctx.globalAlpha = Math.min(1, f.alpha * (flick + flare)) * (0.35 + 0.65 * portraitClarity) * skyVisibility;
          ctx.drawImage(sprites[0], f.x - size / 2, f.y - size / 2, size, size);
        }
      }

      // 3. Meteors
      if (frameSettings.showMeteors && skyVisibility > 0.2) {
        ctx.globalCompositeOperation = 'lighter';
        const meteors = meteorsRef.current;
        for (let i = 0; i < meteors.length; i++) {
          const m = meteors[i];
          const ph = (time + m.t0) % 9;
          if (ph > m.dur) continue;
          const k = ph / m.dur;
          const x = m.x0 + m.dx * k;
          const y = m.y0 + m.dy * k;
          const tailX = x - m.dx * 0.12;
          const tailY = y - m.dy * 0.12;
          const a = Math.sin(k * Math.PI);

          const lg = ctx.createLinearGradient(tailX, tailY, x, y);
          const c0 = frameTheme.palette[0];
          lg.addColorStop(0, `rgba(${c0[0]},${c0[1]},${c0[2]},0)`);
          lg.addColorStop(1, `rgba(255,255,255,${0.9 * a})`);

          ctx.globalAlpha = portraitClarity * skyVisibility;
          ctx.strokeStyle = lg;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(tailX, tailY);
          ctx.lineTo(x, y);
          ctx.stroke();

          const sz = 16 * a;
          ctx.globalAlpha = a * portraitClarity * skyVisibility;
          ctx.drawImage(sprites[0], x - sz / 2, y - sz / 2, sz, sz);
        }
      }

      // 3b. 6-Stage Pro-Camera 3D Particle Stations & True 3D Parallax Corridor
      if (isIntroActive) {
        drawIntroEntities(ctx, projectFrame, introFrame, time, w, h, {
          gold: goldSparkSpriteRef.current || sprites[0],
          white: starlightSpriteRef.current || sprites[0],
          emerald: emeraldSparkSpriteRef.current || sprites[0],
          ruby: rubySparkSpriteRef.current || sprites[0],
          ice: iceSparkSpriteRef.current || starlightSpriteRef.current || sprites[0],
          diamond: diamondStarSpriteRef.current,
          bokeh: snowBokehSpriteRef.current,
          nova: supernovaSpriteRef.current,
        });
      }

      // 4. Ground Glow (pre-rendered offscreen sprite — zero per-frame radial gradients!)
      if (frameSettings.showGroundGlow && scatter < 0.65 && introFrame.giftsAlpha > 0.01) {
        const ggKey = `${frameTheme.id}:${frameTheme.groundGlow.inner}`;
        if (groundGlowCacheRef.current.key !== ggKey) {
          const gCv = document.createElement('canvas');
          gCv.width = 256;
          gCv.height = 256;
          const gCtx = gCv.getContext('2d');
          if (gCtx) {
            const gg = gCtx.createRadialGradient(128, 128, 0, 128, 128, 128);
            gg.addColorStop(0, frameTheme.groundGlow.inner);
            gg.addColorStop(0.45, frameTheme.groundGlow.mid);
            gg.addColorStop(1, frameTheme.groundGlow.outer);
            gCtx.fillStyle = gg;
            gCtx.fillRect(0, 0, 256, 256);
          }
          groundGlowCacheRef.current = { key: ggKey, canvas: gCv };
        }
        const gCanvas = groundGlowCacheRef.current.canvas;
        if (gCanvas) {
          const pGlow = projectFrame(0, -10.2, 0);
          if (pGlow.visible) {
            const pulse = 1 + 0.14 * Math.sin(time * 1.6);
            const R = pGlow.scale * 15.0 * pulse;
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = Math.max(0, 1 - scatter * 1.5) * introFrame.giftsAlpha * pGlow.depthAlpha;
            ctx.translate(pGlow.x, pGlow.y);
            ctx.scale(1, 0.17);
            ctx.drawImage(gCanvas, -R, -R, R * 2, R * 2);
            ctx.restore();
          }
        }
      }

      // Pre-calculate frame constants outside particle loop for silky performance
      const sinYawParallax = Math.sin(yaw * 0.55) * portraitWidth * 0.04;
      const sinPitchParallax = -Math.sin(pitch * 0.55) * portraitHeight * 0.04;
      const minDim = Math.min(w, h);
      const maxDim = Math.max(w, h);
      const centerX = w / 2;
      const centerY = h * 0.45;
      // Follow the locked choreography until settled so mid-animation reversals never jump between paths!
      const isClosing =
        activeChoreographyRef.current === 'closing' ||
        (activeChoreographyRef.current === 'idle' &&
          (frameSettings.treeState === 'formed' || targetScatter === 0));
      const isMorphing = hasPortrait && portraitProgress > 0.005 && portraitProgress < 0.995;

      // 4a. CINEMATIC SUPERNOVA (OPENING) & FESTIVE TREE AWAKENING (REUNION) — skipped smoothly on mid-air abort!
      if (isMorphing && !isReversing) {
        const supernovaSprite = supernovaSpriteRef.current;
        const raysSprite = starburstRaysSpriteRef.current;

        if (!isClosing) {
          // OPENING EXPLOSION: Singularity charge -> Rotating golden sunburst corona -> Triple harmonic shockwave!
          if (supernovaSprite && portraitProgress > 0.02 && portraitProgress < 0.54) {
            let flashIntensity = 0;
            let flashRadius = minDim * 0.16;
            if (portraitProgress < 0.16) {
              const u = (portraitProgress - 0.02) / 0.14;
              flashIntensity = u * u * 0.80;
              flashRadius = minDim * (0.28 - 0.17 * u);
            } else {
              const u = (portraitProgress - 0.16) / 0.38;
              flashIntensity = Math.pow(1 - u, 2.2) * 0.96;
              flashRadius = minDim * (0.11 + 0.68 * (1 - Math.pow(1 - u, 2.7)));
            }
            if (flashIntensity > 0.01) {
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              ctx.globalAlpha = Math.min(0.95, flashIntensity);
              ctx.drawImage(
                supernovaSprite,
                centerX - flashRadius,
                centerY - flashRadius,
                flashRadius * 2,
                flashRadius * 2
              );
              ctx.restore();
            }
          }

          // Rotating 12-ray golden celestial sunburst right at detonation (1 single GPU drawImage!)
          if (raysSprite && portraitProgress > 0.08 && portraitProgress < 0.58) {
            const rayT = (portraitProgress - 0.08) / 0.50;
            const rayAlpha = Math.sin(Math.min(1, rayT * 1.45) * Math.PI) * Math.pow(1 - rayT, 1.35) * 0.72;
            const rayR = minDim * (0.14 + 0.58 * (1 - Math.pow(1 - rayT, 2.4)));
            if (rayAlpha > 0.01) {
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              ctx.globalAlpha = Math.min(0.78, rayAlpha);
              ctx.translate(centerX, centerY);
              ctx.rotate(rayT * 0.42 + 0.12);
              ctx.drawImage(raysSprite, -rayR, -rayR, rayR * 2, rayR * 2);
              ctx.restore();
            }
          }

          // Triple Harmonic Big Bang Shockwave Rings ripping outward cleanly (0.14 -> 0.74)
          if (portraitProgress > 0.14 && portraitProgress < 0.74) {
            const waveT = (portraitProgress - 0.14) / 0.60;
            const ringAlpha = Math.pow(1 - waveT, 1.55) * Math.min(1, waveT * 8) * 0.46;
            const baseR = maxDim * (0.04 + 0.66 * (1 - Math.pow(1 - waveT, 2.9)));

            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            // Soft warm golden shockwave halo
            ctx.strokeStyle = `rgba(255, 206, 112, ${(ringAlpha * 0.36).toFixed(3)})`;
            ctx.lineWidth = Math.max(2.5, 13 * (1 - waveT * 0.78));
            ctx.beginPath();
            ctx.arc(centerX, centerY, baseR, 0, TAU);
            ctx.stroke();

            // Crisp champagne-gold shockwave crest
            ctx.strokeStyle = `rgba(255, 232, 165, ${(ringAlpha * 0.90).toFixed(3)})`;
            ctx.lineWidth = Math.max(1.0, 4.2 * (1 - waveT * 0.8));
            ctx.beginPath();
            ctx.arc(centerX, centerY, baseR, 0, TAU);
            ctx.stroke();

            // Trailing pearlescent-white inner harmonic ring
            if (waveT > 0.04) {
              const innerR = baseR * 0.72;
              ctx.strokeStyle = `rgba(255, 255, 255, ${(ringAlpha * 0.68).toFixed(3)})`;
              ctx.lineWidth = Math.max(0.8, 2.0 * (1 - waveT * 0.75));
              ctx.beginPath();
              ctx.arc(centerX, centerY, innerR, 0, TAU);
              ctx.stroke();
            }
            ctx.restore();
          }
        } else {
          // CLOSING REUNION (Portrait -> 360° Festive Expansion -> Tree Compaction):
          // Phase 1 (0.02 -> 0.48): Radiant expansion flash + crisp expanding shockwave ring as portrait bursts outward!
          // Phase 2 (0.68 -> 0.995): Warm golden Tree Awakening bloom & ripple as the particles compact into the tree!
          const closeGlobal = 1 - portraitProgress;

          if (closeGlobal > 0.02 && closeGlobal < 0.48) {
            const expT = (closeGlobal - 0.02) / 0.46;
            const flashAlpha = Math.sin(Math.min(1, expT * 1.5) * Math.PI) * Math.pow(1 - expT, 1.35) * 0.62;
            const flashR = minDim * (0.14 + 0.48 * (1 - Math.pow(1 - expT, 2.4)));
            if (supernovaSprite && flashAlpha > 0.01) {
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              ctx.globalAlpha = flashAlpha;
              ctx.drawImage(supernovaSprite, centerX - flashR, centerY - flashR, flashR * 2, flashR * 2);
              ctx.restore();
            }

            // Crisp expanding pearlescent-gold expansion wave radiating outward from Chiara's portrait
            const waveAlpha = Math.pow(1 - expT, 1.4) * Math.min(1, expT * 7) * 0.36;
            const waveR = maxDim * (0.08 + 0.54 * (1 - Math.pow(1 - expT, 2.5)));
            if (waveAlpha > 0.008) {
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              ctx.strokeStyle = `rgba(255, 224, 148, ${(waveAlpha * 0.85).toFixed(3)})`;
              ctx.lineWidth = Math.max(1.0, 4.4 * (1 - expT * 0.75));
              ctx.beginPath();
              ctx.arc(centerX, centerY, waveR, 0, TAU);
              ctx.stroke();

              if (expT > 0.05) {
                ctx.strokeStyle = `rgba(255, 255, 255, ${(waveAlpha * 0.55).toFixed(3)})`;
                ctx.lineWidth = Math.max(0.8, 1.8 * (1 - expT * 0.7));
                ctx.beginPath();
                ctx.arc(centerX, centerY, waveR * 0.74, 0, TAU);
                ctx.stroke();
              }
              ctx.restore();
            }
          }

          // Festive Tree Awakening Sunburst & Ripple Ring as the spiral reaches the golden star crown (0.64 -> 0.995)
          if (closeGlobal > 0.64 && closeGlobal < 0.995) {
            const wakeT = (closeGlobal - 0.64) / 0.355;
            const wakeEnv = Math.sin(wakeT * Math.PI);
            const wakeY = h * 0.48 - wakeT * h * 0.06; // rises gently up the tree spine toward the star!

            if (supernovaSprite) {
              const wakeR = minDim * (0.16 + 0.36 * Math.sin(wakeT * Math.PI * 0.75));
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              ctx.globalAlpha = wakeEnv * 0.56;
              ctx.drawImage(supernovaSprite, centerX - wakeR, wakeY - wakeR, wakeR * 2, wakeR * 2);
              ctx.restore();
            }

            if (raysSprite) {
              const rayR = minDim * (0.14 + 0.34 * wakeT);
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              ctx.globalAlpha = wakeEnv * 0.46;
              ctx.translate(centerX, wakeY);
              ctx.rotate(-wakeT * 0.36);
              ctx.drawImage(raysSprite, -rayR, -rayR, rayR * 2, rayR * 2);
              ctx.restore();
            }

            // Delicate golden awakening harmonic ring expanding around the newly woven tree
            const ringR = minDim * (0.08 + 0.48 * (1 - Math.pow(1 - wakeT, 2.2)));
            const ringAlpha = Math.pow(1 - wakeT, 1.3) * Math.min(1, wakeT * 6) * 0.38;
            if (ringAlpha > 0.008) {
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              ctx.strokeStyle = `rgba(255, 226, 146, ${(ringAlpha * 0.9).toFixed(3)})`;
              ctx.lineWidth = Math.max(1.0, 4.2 * (1 - wakeT * 0.7));
              ctx.beginPath();
              ctx.arc(centerX, wakeY, ringR, 0, TAU);
              ctx.stroke();
              ctx.restore();
            }
          }
        }
      }

      // 4b. Ultra-HD Pre-Rendered Stippled Stardust Portrait:
      // - Opening: ONLY crystallizes AFTER the exploding particles have actually arrived & drawn Chiara's face (0.85 -> 0.995)!
      // - Closing: immediately dissolves (1.00 -> 0.84) right as the portrait shatters into departing particles!
      const renderedPortrait = portraitTargetsRef.current?.renderedCanvas;
      const portraitFadeStart = isClosing ? 0.84 : 0.85;
      if (hasPortrait && renderedPortrait && portraitProgress > portraitFadeStart) {
        const rawReveal = Math.max(
          0,
          Math.min(1, (portraitProgress - portraitFadeStart) / (0.995 - portraitFadeStart))
        );
        const portraitCanvasAlpha = rawReveal * rawReveal * (3 - 2 * rawReveal);
        const pxOffset = sinYawParallax * 0.28;
        const pyOffset = sinPitchParallax * 0.28 + Math.sin(time * 0.9) * 1.4;
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = portraitCanvasAlpha;
        ctx.drawImage(
          renderedPortrait,
          portraitLeft + pxOffset,
          portraitTop + pyOffset,
          portraitWidth,
          portraitHeight
        );
      }

      // 4c. True 3D Painter's Order at Tree Base: Back Gifts -> Sculpted Wooden Trunk -> Front Gifts!
      const baseRevealAlpha = isIntroActive ? introFrame.giftsAlpha : intro;
      if (scatter < 0.14 && baseRevealAlpha > 0.05) {
        const trunkCenterRef = projectFrame(0, -9.8, 0);
        const trunkZ = trunkCenterRef.z;

        // Pass 1: Gifts positioned BEHIND the wooden trunk (occluded by trunk!)
        drawGiftModels(
          ctx,
          projectFrame,
          goldSparkSpriteRef.current || sprites[0],
          diamondStarSpriteRef.current,
          time,
          baseRevealAlpha,
          scatter,
          'back',
          trunkZ
        );

        // Pass 2: Sculpted 3D Tapered Wooden Trunk
        const trunkAlpha = Math.max(0, 1 - scatter / 0.14) * Math.min(1, baseRevealAlpha * 1.4) * trunkCenterRef.depthAlpha;
        const revealTopY = -10.3 + Math.min(1, baseRevealAlpha * 1.35) * 3.1;
        const baseCenter = projectFrame(0, -10.35, 0);
        const topCenter = projectFrame(0, revealTopY, 0);
        const baseHalfW = Math.max(10, baseCenter.scale * 0.88);
        const topHalfW = Math.max(6, topCenter.scale * 0.50);

        if (trunkCenterRef.visible && baseCenter.visible && topCenter.visible && trunkAlpha > 0.01) {
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = trunkAlpha;

        // Soft grounding shadow ellipse directly under the roots
        ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
        ctx.beginPath();
        ctx.ellipse(baseCenter.x, baseCenter.y + baseHalfW * 0.18, baseHalfW * 1.55, baseHalfW * 0.38, 0, 0, TAU);
        ctx.fill();

        // Tapered organic trunk silhouette with gentle root flare
        ctx.beginPath();
        ctx.moveTo(baseCenter.x - baseHalfW * 1.18, baseCenter.y);
        ctx.quadraticCurveTo(
          baseCenter.x - baseHalfW * 0.82,
          (baseCenter.y + topCenter.y) * 0.55,
          topCenter.x - topHalfW,
          topCenter.y
        );
        ctx.lineTo(topCenter.x + topHalfW, topCenter.y);
        ctx.quadraticCurveTo(
          baseCenter.x + baseHalfW * 0.82,
          (baseCenter.y + topCenter.y) * 0.55,
          baseCenter.x + baseHalfW * 1.18,
          baseCenter.y
        );
        ctx.ellipse(baseCenter.x, baseCenter.y, baseHalfW * 1.18, baseHalfW * 0.24, 0, 0, Math.PI);
        ctx.closePath();

        // Rich 3D cylindrical mahogany/cedar wood shading
        const woodGrad = ctx.createLinearGradient(
          baseCenter.x - baseHalfW * 1.15,
          0,
          baseCenter.x + baseHalfW * 1.15,
          0
        );
        woodGrad.addColorStop(0, '#180a04');
        woodGrad.addColorStop(0.24, '#472512');
        woodGrad.addColorStop(0.46, '#754122');
        woodGrad.addColorStop(0.66, '#4f2a14');
        woodGrad.addColorStop(0.88, '#281207');
        woodGrad.addColorStop(1, '#120703');
        ctx.fillStyle = woodGrad;
        ctx.fill();

        // Subtle curved vertical bark grain ridges rotating naturally with tree yaw
        ctx.clip();
        ctx.strokeStyle = 'rgba(255, 208, 145, 0.14)';
        ctx.lineWidth = Math.max(1, baseHalfW * 0.08);
        for (let b = 0; b < 5; b++) {
          const barkAngle = (b / 5) * TAU + yaw * 0.8;
          const sinB = Math.sin(barkAngle);
          if (Math.cos(barkAngle) < -0.1) continue;
          const bxBottom = baseCenter.x + sinB * baseHalfW * 0.9;
          const bxTop = topCenter.x + sinB * topHalfW * 0.85;
          ctx.beginPath();
          ctx.moveTo(bxBottom, baseCenter.y + 4);
          ctx.quadraticCurveTo((bxBottom + bxTop) * 0.5 + sinB * 3, (baseCenter.y + topCenter.y) * 0.5, bxTop, topCenter.y);
          ctx.stroke();
        }

        // Warm golden reflected rim glow from the Christmas tree lights at top & base
        const rimGrad = ctx.createLinearGradient(0, topCenter.y, 0, baseCenter.y);
        rimGrad.addColorStop(0, 'rgba(10, 35, 18, 0.55)'); // soft canopy shadow where boughs meet trunk
        rimGrad.addColorStop(0.45, 'rgba(0, 0, 0, 0)');
        rimGrad.addColorStop(1, 'rgba(255, 198, 92, 0.22)'); // warm ground light reflection
        ctx.fillStyle = rimGrad;
          ctx.fillRect(
            baseCenter.x - baseHalfW * 1.4,
            topCenter.y - 4,
            baseHalfW * 2.8,
            baseCenter.y - topCenter.y + baseHalfW * 0.5
          );
          ctx.restore();
        }

        // Delicate warm golden stardust motes spiraling gently around the wooden trunk base
        const trunkDustSprite = goldSparkSpriteRef.current || sprites[0];
        if (trunkDustSprite && trunkAlpha > 0.01) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (let d = 0; d < 22; d++) {
            const dtFrac = d / 22;
            const dY = -10.2 + dtFrac * 2.8;
            const dAng = d * 1.95 + time * 0.65;
            const dRad = 0.95 - dtFrac * 0.34;
            const dp = projectFrame(Math.cos(dAng) * dRad, dY, Math.sin(dAng) * dRad);
            if (!dp.visible || dp.z < -0.5) continue;
            const tw = 0.45 + 0.55 * Math.sin(time * 3.8 + d * 2.1);
            const sz = Math.max(2.2, dp.scale * (0.14 + 0.1 * tw));
            ctx.globalAlpha = trunkAlpha * dp.depthAlpha * (0.28 + 0.45 * tw);
            ctx.drawImage(trunkDustSprite, dp.x - sz / 2, dp.y - sz / 2, sz, sz);
          }
          ctx.restore();
        }

        // Pass 3: Gifts positioned IN FRONT of the wooden trunk (naturally occluding trunk base!)
        drawGiftModels(
          ctx,
          projectFrame,
          goldSparkSpriteRef.current || sprites[0],
          diamondStarSpriteRef.current,
          time,
          baseRevealAlpha,
          scatter,
          'front',
          trunkZ
        );
      }

      // 5. Unified Color-Morphing Particles — SPIRAL GALAXY EXPLOSION <-> HELICAL TREE REUNION
      ctx.globalCompositeOperation = 'lighter';
      const pts = treePointsRef.current;
      const tempPts = tempStarPointsRef.current;
      const breathe = frameSettings.breatheEffect ? 1 + 0.07 * Math.sin(time * 0.9) : 1;
      const heartbeat = frameSettings.breatheEffect ? 0.9 + 0.1 * Math.pow(Math.max(0, Math.sin(time * 1.8)), 6) : 1;
      const starlightSprite = starlightSpriteRef.current || sprites[0];
      const goldSparkSprite = goldSparkSpriteRef.current || sprites[0];
      const rubySparkSprite = rubySparkSpriteRef.current || sprites[0];
      const emeraldSparkSprite = emeraldSparkSpriteRef.current || sprites[0];
      const diamondStarSprite = diamondStarSpriteRef.current;
      const goldenDiamondSprite = goldenDiamondSpriteRef.current || diamondStarSprite;
      const goldBokehSprite = goldBokehSpriteRef.current || goldSparkSprite;
      const emeraldBokehSprite = emeraldBokehSpriteRef.current || emeraldSparkSprite;

      const tempReturnFactor = isClosing ? Math.max(0, (portraitProgress - 0.28) / 0.72) : 1.0;

      const isPurePortrait = portraitProgress >= 0.995;
      const isPureTree = portraitProgress <= 0.005;
      const gathering = (1 - intro) * minDim * 0.045;
      const hasHDPortraitBase = Boolean(renderedPortrait);
      const closeGlobal = 1 - portraitProgress;

      // Batched GPU luminous comet ribbons (0 per-particle stroke calls!):
      // - goldComets: blazing champagne-gold trails (explosion blast + helical reunion ribbons)
      // - emeraldComets: festive emerald/gold swirling streams during tree reunion
      // - whiteComets: delicate pearlescent starlight ribbons sculpting Chiara's portrait
      const goldComets: number[] = [];
      const emeraldComets: number[] = [];
      const whiteComets: number[] = [];

      const renderParticle = (pt: TreePoint, idx: number, isTemp: boolean) => {
        if (isTemp && isClosing && tempReturnFactor <= 0.005) {
          return;
        }

        const priority = pt.portraitPriority || 2;

        // Per-particle organic stagger:
        // - Opening: layered radial wave peeling outward from the tree heart
        // - Closing: majestic bottom-to-top helical wave weaving the tree from base up to the golden star!
        let localP = portraitProgress;
        let localClose = closeGlobal;
        if (isMorphing) {
          if (isClosing) {
            const closeStagger = pt.t * 0.16 + ((pt.phase * 0.3183) % 1) * 0.06; // 0..0.22
            const closeSpan = 1 - closeStagger * 0.62;
            localClose = Math.max(0, Math.min(1, (closeGlobal - closeStagger * 0.38) / closeSpan));
            localP = 1 - localClose;
          } else {
            const openStagger = ((pt.phase * 0.3183) % 1) * 0.09 + pt.t * 0.05; // 0..0.14
            const openSpan = 1 - openStagger;
            localP = Math.max(0, Math.min(1, (portraitProgress - openStagger * 0.5) / openSpan));
            localClose = 1 - localP;
          }
        }

        let treeX = centerX;
        let treeY = centerY;
        let depth = 0.5;
        let treeSize = 1.0;
        let nearDepthAlpha = 1.0;
        let boughReveal = 1.0;

        // 3D Tree Projection (always available during closing reunion & early opening, skipped when pure portrait!)
        if (!isTemp && !isPurePortrait && (isClosing || localP < 0.62)) {
          if (isIntroActive) {
            boughReveal = Math.max(0, Math.min(1, (intro * 1.18 - pt.t) / 0.22));
            if (boughReveal <= 0.005) return;
          }
          const p = particleProjectFrame(pt.x * breathe, pt.y, pt.z * breathe);
          if (!p.visible) return;
          nearDepthAlpha = p.depthAlpha;

          if (isIntroActive) {
            // Keep true 3D spatial anchor during cinematic multi-shot camera flights!
            treeX = p.x;
            treeY = p.y;
          } else {
            const px = centerX + (p.x - centerX) * intro;
            const py = h / 2 + (p.y - h / 2) * intro;
            treeX = pt.sx + (px - pt.sx) * intro;
            treeY = pt.sy + (py - pt.sy) * intro;

            if (gathering > 0.001) {
              const swirl = pt.phase + time * (1.5 + pt.t);
              treeX += Math.sin(swirl) * gathering;
              treeY += Math.cos(swirl * 1.35) * gathering * 0.72;
            }
          }

          depth = Math.max(0, Math.min(1, (p.z + 8) / 15));
          const twinkle = 0.5 + 0.5 * Math.sin(time * 4 + pt.phase);
          const waveTwinkle = 0.5 + 0.5 * Math.sin(time * 3.5 - pt.t * 26);
          const spark = Math.pow(Math.max(0, Math.sin(time * 2.2 + pt.phase * 2)), 16);
          const boughPulse = isIntroActive && boughReveal < 0.99 ? 1 + Math.sin(boughReveal * Math.PI) * 0.45 : 1;
          treeSize = pt.base * p.scale * (0.8 + 0.4 * twinkle + 0.3 * waveTwinkle + 0.5 * spark) * boughPulse;
        }

        let cx = treeX;
        let cy = treeY;
        let burstEnergy = 0; // peaks during explosion bloom & reunion spiral for jewel flare & bokeh!
        let lockInSparkle = 0; // crisp bottom-to-top jewel flash right as each tree bough locks in!

        // Visual depth hierarchy during flight (zero extra particles, maximum cinematic depth!):
        const isHeroDiamond = pt.portraitIsSparkle || idx % 13 === 0;
        const isBokehEmber = !isTemp && idx % 17 === 3;

        // ~17% of tree particles (~300 stars) remain suspended in the cosmic background around Chiara's portrait
        // for atmospheric beauty (upper starlight cosmos + lower festive emerald/gold/ruby horizon mist)!
        const isBgCosmic = !isTemp && idx % 6 === 0;
        const bgSlot = Math.floor(idx / 6);
        const bgZone = bgSlot % 10; // 0..4 = upper cosmic white stars, 5..7 = festive lower horizon mist, 8..9 = deep outer bokeh

        // Festive tree sprite for this particle (mixes its original tree color + ruby red + warm gold accents)
        const festiveSprite =
          idx % 7 === 0
            ? rubySparkSprite
            : idx % 5 === 0
              ? goldSparkSprite
              : sprites[pt.c] || emeraldSparkSprite;

        // DUAL CINEMATIC CHOREOGRAPHY:
        // 1) Opening (!isClosing): 5-Arm Spiral Galaxy Explosion -> Zero-G Shimmer -> Flowing Starlight Sculpt
        // 2) Closing (isClosing):  Ethereal Dissolve -> Festive Gold/Emerald/Ruby Helical Vortex -> Bottom-to-Top Tree Weave!
        if (hasPortrait && !isPureTree && localP > 0.001) {
          let targetX = 0;
          let targetY = 0;

          if (isBgCosmic) {
            // Planned artistic cosmic background placement (strictly OUTSIDE central face/hair silhouette!)
            const h1 = (pt.phase * 1.6180339 + idx * 0.371) % 1;
            const h2 = (pt.t * 2.7182818 + pt.phase * 0.73) % 1;
            const bgDepth = -0.75 + h1 * 1.5;
            const driftX = Math.sin(time * (0.38 + h2 * 0.35) + pt.phase) * (6 + h1 * 8) + sinYawParallax * bgDepth * 0.9;
            const driftY = Math.cos(time * (0.32 + h1 * 0.3) + pt.phase * 1.3) * (5 + h2 * 6) + sinPitchParallax * bgDepth * 0.9;

            if (bgZone < 5) {
              const onLeft = bgSlot % 2 === 0;
              const sideX = onLeft
                ? w * (0.04 + Math.pow(h1, 0.78) * 0.34)
                : w * (0.96 - Math.pow(h1, 0.78) * 0.34);
              const skyY = h * (0.04 + h2 * 0.56);
              targetX = sideX + driftX;
              targetY = skyY + driftY;
            } else if (bgZone < 8) {
              const onLeft = bgSlot % 2 === 0;
              const mistX = onLeft
                ? w * (0.04 + h1 * 0.30)
                : w * (0.96 - h1 * 0.30);
              const mistY = h * (0.60 + h2 * 0.24);
              targetX = mistX + driftX * 1.15;
              targetY = mistY + driftY * 0.7;
            } else {
              const angle = pt.phase * 2.3 + h1 * TAU;
              const rx = w * (0.36 + h2 * 0.13);
              const ry = h * (0.34 + h1 * 0.12);
              targetX = centerX + Math.cos(angle) * rx + driftX;
              targetY = h * 0.44 + Math.sin(angle) * ry + driftY;
            }
          } else {
            const pZ = pt.portraitZ || 0;
            const volOffsetX = sinYawParallax * pZ;
            const volOffsetY = sinPitchParallax * pZ;
            const floatOffset = Math.sin(time * 1.25 + pt.phase) * 0.7;
            const jitX = (pt.portraitJitterX || 0) * portraitWidth;
            const jitY = (pt.portraitJitterY || 0) * portraitHeight;
            targetX = portraitLeft + pt.portraitX * portraitWidth + (volOffsetX + floatOffset + jitX);
            targetY = portraitTop + pt.portraitY * portraitHeight + (volOffsetY + floatOffset * 0.7 + jitY);
          }

          if (isPurePortrait || localP >= 0.999) {
            cx = targetX;
            cy = targetY;
          } else if (isClosing) {
            // === CHOREOGRAPHY 2: 360° RADIAL COSMIC EXPANSION -> MAGNETIC TREE COMPACTION (NO OVAL!) ===
            // Phase 1 (0.00 -> 0.42): Chiara's face expands dramatically outward in 360° into a glowing festive galaxy!
            // Phase 2 (0.42 -> 1.00): All expanded gold/emerald/ruby particles surge inward and compact directly into the 3D tree!
            const baseFaceAng = Math.atan2(targetY - centerY, targetX - centerX);
            const organicAngJitter = ((pt.phase * 1.93 + idx * 0.271) % 1 - 0.5) * 0.72;
            const expandAng = baseFaceAng + organicAngJitter;
            const expandFrac = (pt.phase * 1.61803 + pt.t * 2.71828) % 1;
            const expandDist = minDim * (
              isHeroDiamond
                ? 0.28 + 0.46 * Math.pow(expandFrac, 0.62)
                : 0.18 + 0.48 * Math.pow(expandFrac, 0.68)
            );
            const spreadX = Math.min(1.38, w / Math.max(1, minDim));
            const expandX = isBgCosmic ? targetX : targetX + Math.cos(expandAng) * expandDist * spreadX * 0.76;
            const expandY = isBgCosmic ? targetY : targetY + Math.sin(expandAng) * expandDist * 0.76;

            if (isTemp) {
              // Extra portrait-only stars join the exact same radial expansion and dissolve into sparkling golden fairy dust!
              const u = Math.min(1, localClose / 0.68);
              const expEase = 1 - Math.pow(1 - u, 2.8);
              cx = targetX + (expandX - targetX) * expEase;
              cy = targetY + (expandY - targetY) * expEase;
              burstEnergy = Math.sin(u * Math.PI) * 0.92;
            } else if (localClose < 0.42) {
              // Phase 1: Lush 360° Radial Expansion outward from Chiara's portrait -> brief starry suspension!
              const u = localClose / 0.42;
              const expEase = 1 - Math.pow(1 - u, 3.3);
              cx = targetX + (expandX - targetX) * expEase;
              cy = targetY + (expandY - targetY) * expEase;

              const outSpeed = Math.pow(1 - u, 2.0);
              burstEnergy = 0.25 + 0.75 * Math.sin(Math.PI * Math.min(1, u * 1.12));

              // Luminous outward expansion trails (flips direction smoothly if user reverses mid-flight!)
              if (outSpeed > 0.12 && idx % 3 === 0) {
                const prevU = Math.max(0, Math.min(1, u + (isReversing ? 1 : -1) * 0.075 * outSpeed));
                const prevEase = 1 - Math.pow(1 - prevU, 3.3);
                const px = targetX + (expandX - targetX) * prevEase;
                const py = targetY + (expandY - targetY) * prevEase;
                if (idx % 6 === 0) {
                  emeraldComets.push(cx, cy, px, py);
                } else {
                  goldComets.push(cx, cy, px, py);
                }
              }
            } else {
              // Phase 2: Dynamic Magnetic Compaction straight into the 3D conical Christmas tree (bottom-to-top!)
              const u = (localClose - 0.42) / 0.58;
              const env = Math.sin(Math.PI * u);
              const vx = treeX - expandX;
              const vy = treeY - expandY;
              // Gentle organic per-particle arc (localized to travel vector -> crisp triangular cone, zero oval!)
              const arcSide = idx % 2 === 0 ? 1 : -1;
              const arcScale = (0.11 + 0.08 * ((pt.phase * 1.31) % 1)) * arcSide;

              const evalCompactPos = (tU: number) => {
                const tEase = tU * tU * tU * (tU * (tU * 6 - 15) + 10);
                const tArc = Math.sin(Math.PI * tU) * arcScale;
                return [
                  expandX + vx * tEase - vy * tArc,
                  expandY + vy * tEase + vx * tArc,
                ] as const;
              };

              const [rx, ry] = evalCompactPos(u);
              cx = rx;
              cy = ry;
              burstEnergy = 0.20 + 0.80 * env;

              // Crisp bottom-to-top lock-in sparkle right as each particle snaps onto its pine branch!
              if (!isReversing && localClose > 0.82 && localClose < 0.99) {
                lockInSparkle = Math.sin(((localClose - 0.82) / 0.17) * Math.PI);
              }

              // Luminous inward compaction trails (flips direction smoothly if user reverses mid-flight!)
              if (env > 0.14 && idx % 3 === 0) {
                const prevU = Math.max(0, Math.min(1, u + (isReversing ? 1 : -1) * 0.058 * (0.45 + 0.55 * env)));
                const [px, py] = evalCompactPos(prevU);
                if (idx % 6 === 0) {
                  emeraldComets.push(cx, cy, px, py);
                } else {
                  goldComets.push(cx, cy, px, py);
                }
              }
            }
          } else {
            // === CHOREOGRAPHY 1: ORGANIC 360° SPIRAL EXPLOSION -> PARTICLES LAND & DRAW CHIARA'S FACE ===
            const hFrac = (pt.phase * 1.61803 + pt.t * 2.71828) % 1;
            const inSpiralArm = idx % 10 < 7; // 70% sweep in 5 organic galaxy arms, 30% rich outer starfield
            const armIdx = idx % 5;
            const burstDist = minDim * (
              isHeroDiamond
                ? 0.28 + 0.52 * Math.pow(hFrac, 0.62)
                : 0.16 + 0.58 * Math.pow(hFrac, 0.68)
            );
            const spiralTwist = (burstDist / minDim) * 1.9;
            const burstAngle = inSpiralArm
              ? armIdx * (TAU / 5) + spiralTwist + ((pt.phase * 0.73) % 1 - 0.5) * 0.78
              : pt.phase * 3.17 + pt.t * 19.7 + (idx % 13) * 0.48;
            // Aspect-natural spread (no rigid oval!)
            const spreadX = Math.min(1.38, w / Math.max(1, minDim));
            const burstX = isBgCosmic ? targetX : centerX + Math.cos(burstAngle) * burstDist * spreadX * 0.86;
            const burstY = isBgCosmic ? targetY : centerY + Math.sin(burstAngle) * burstDist * 0.88;

            // Compressed singularity point with subtle inward tension right before detonation
            const rawChargeX = treeX + (centerX - treeX) * 0.48;
            const rawChargeY = treeY + (centerY - treeY) * 0.48;
            const cDx = rawChargeX - centerX;
            const cDy = rawChargeY - centerY;
            const cCos = Math.cos(0.20);
            const cSin = Math.sin(0.20);
            const chargeX = centerX + cDx * cCos - cDy * cSin;
            const chargeY = centerY + cDx * cSin + cDy * cCos;

            if (localP < 0.14) {
              // ACT 1: BREATHING INWARD CHARGE (tree draws briefly inward to ignite the supernova!)
              const u = localP / 0.14;
              const pull = u * u * (3 - 2 * u);
              const twist = pull * 0.20;
              const cosT = Math.cos(twist);
              const sinT = Math.sin(twist);
              const ix = treeX + (rawChargeX - treeX) * pull - centerX;
              const iy = treeY + (rawChargeY - treeY) * pull - centerY;
              cx = centerX + ix * cosT - iy * sinT;
              cy = centerY + ix * sinT + iy * cosT;
              burstEnergy = u * 0.55;
            } else if (localP < 0.48) {
              // ACT 2: ORGANIC 360° SUPERNOVA BLOOM -> BRIEF ZERO-G STARLIGHT HANG!
              const u = (localP - 0.14) / 0.34;
              const evalBlastPos = (tU: number) => {
                const blast = 1 - Math.pow(1 - tU, 3.6);
                const drift = Math.sin(tU * Math.PI) * 0.22;
                const bx = burstX - centerX;
                const by = burstY - centerY;
                const rotX = centerX + bx * Math.cos(drift) - by * Math.sin(drift);
                const rotY = centerY + bx * Math.sin(drift) + by * Math.cos(drift);
                return [
                  chargeX + (rotX - chargeX) * blast,
                  chargeY + (rotY - chargeY) * blast,
                ] as const;
              };

              const [bxPos, byPos] = evalBlastPos(u);
              cx = bxPos;
              cy = byPos;

              const radialSpeed = Math.pow(1 - u, 2.2);
              burstEnergy = 0.28 + 0.72 * Math.sin(Math.PI * Math.min(1, u * 1.12));

              // Flowing curved outward supernova comet ribbons (flips smoothly on mid-air abort!)
              if (radialSpeed > 0.10 && idx % 3 === 0) {
                const prevU = Math.max(0, Math.min(1, u + (isReversing ? 1 : -1) * 0.065 * radialSpeed));
                const [px, py] = evalBlastPos(prevU);
                goldComets.push(cx, cy, px, py);
              }
            } else if (localP < 0.90) {
              // ACT 3: EXPLODING PARTICLES CONVERGE & DIRECTLY ASSEMBLE CHIARA'S FACE (0.48 -> 0.90)!
              // All particles physically land on her eyes, lips, face & hair BEFORE the HD portrait detail crystallizes!
              const u = (localP - 0.48) / 0.42;
              const ease = u * u * u * (u * (u * 6 - 15) + 10);
              const midCurve = Math.sin(Math.PI * u);

              if (isBgCosmic) {
                cx = targetX + Math.sin(u * Math.PI + pt.phase) * 7;
                cy = targetY + Math.cos(u * Math.PI + pt.phase) * 5;
                burstEnergy = (1 - u) * 0.35;
              } else {
                const vx = targetX - burstX;
                const vy = targetY - burstY;
                const curveAmp = midCurve * (0.14 + 0.05 * ((idx % 3) - 1));
                cx = burstX + vx * ease - vy * curveAmp;
                cy = burstY + vy * ease + vx * curveAmp;
                burstEnergy = midCurve * 0.46;

                const inwardSpeed = midCurve * midCurve;
                if (inwardSpeed > 0.16 && idx % 3 === 0) {
                  const prevU = Math.max(0, Math.min(1, u + (isReversing ? 1 : -1) * 0.055 * inwardSpeed));
                  const prevEase = prevU * prevU * prevU * (prevU * (prevU * 6 - 15) + 10);
                  const prevCurve = Math.sin(Math.PI * prevU) * (0.14 + 0.05 * ((idx % 3) - 1));
                  const px = burstX + vx * prevEase - vy * prevCurve;
                  const py = burstY + vy * prevEase + vx * prevCurve;
                  whiteComets.push(cx, cy, px, py);
                }
              }
            } else {
              // ACT 4: LOCKED CRYSTALLIZATION (0.90 -> 1.00) — particles are already on Chiara's face!
              cx = targetX;
              cy = targetY;
              const lockU = (localP - 0.90) / 0.10;
              burstEnergy = (1 - lockU) * 0.12;
            }
          }
        }

        // UNIFIED PARTICLE RENDERING
        const portraitRadius = isBgCosmic
          ? bgZone >= 5 && bgZone < 8
            ? 0.9 + (pt.phase % 0.85)
            : 0.7 + (pt.phase % 0.95)
          : priority === 1
            ? Math.max(0.6, Math.min(1.1, pt.portraitSize || 0.85))
            : Math.max(0.65, Math.min(1.25, pt.portraitSize || 0.95));
        const treeRadius = Math.max(0.5, treeSize * 0.5);
        const radiusBlend = Math.max(0, Math.min(1, (localP - 0.16) / 0.72));
        const flightFlareBoost = 1 + 0.95 * burstEnergy + 0.65 * lockInSparkle;
        const radius = (treeRadius * (1 - radiusBlend) + portraitRadius * radiusBlend) * flightFlareBoost;

        if (localP <= 0.01) {
          // Pure Tree state (1 draw call)
          if (!isTemp) {
            const twinkle = 0.5 + 0.5 * Math.sin(time * 4 + pt.phase);
            const spark = Math.pow(Math.max(0, Math.sin(time * 2.2 + pt.phase * 2)), 16);
            const glow = (0.4 + 0.35 * twinkle + 0.6 * spark) * heartbeat;
            const revealMult = isIntroActive ? boughReveal : 0.4 + 0.6 * intro;
            const treeAlpha = Math.min(1, glow * (0.4 + 0.6 * depth) * pt.fade * revealMult * nearDepthAlpha);
            if (treeAlpha > 0.005) {
              ctx.globalAlpha = treeAlpha;
              const originalSprite = sprites[pt.c] || sprites[0];
              const drawSize = radius * 2;
              ctx.drawImage(originalSprite, cx - drawSize / 2, cy - drawSize / 2, drawSize, drawSize);
            }
          }
        } else if (localP >= 0.99) {
          // Pure Portrait state: Chiara's shimmering portrait + lingering cosmic background & festive mist!
          if (isBgCosmic) {
            const bgTwinkle = 0.55 + 0.45 * Math.sin(time * (1.4 + (bgSlot % 5) * 0.45) + pt.phase * 2.3);
            if (bgZone >= 5 && bgZone < 8) {
              const onLeft = bgSlot % 2 === 0;
              const mistSprite = onLeft
                ? bgSlot % 4 === 0
                  ? emeraldSparkSprite
                  : goldSparkSprite
                : bgSlot % 4 === 1
                  ? rubySparkSprite
                  : goldSparkSprite;
              const mistAlpha = (0.24 + 0.32 * bgTwinkle) * (0.75 + 0.25 * Math.sin(time + pt.phase));
              const drawSize = Math.max(2.6, portraitRadius * 3.1);
              ctx.globalAlpha = mistAlpha;
              ctx.drawImage(mistSprite, cx - drawSize / 2, cy - drawSize / 2, drawSize, drawSize);
            } else {
              const starAlpha = 0.28 + 0.52 * bgTwinkle;
              const drawSize = Math.max(2.2, portraitRadius * 2.5);
              ctx.globalAlpha = starAlpha;
              ctx.drawImage(starlightSprite, cx - drawSize / 2, cy - drawSize / 2, drawSize, drawSize);

              if (diamondStarSprite && bgSlot % 5 === 0) {
                const bgFlare = Math.pow(Math.max(0, Math.sin(time * 1.3 + pt.phase * 3.1)), 10);
                if (bgFlare > 0.3) {
                  const flareSize = drawSize * (1.8 + 1.2 * bgFlare);
                  ctx.globalAlpha = starAlpha * 0.85 * bgFlare;
                  ctx.drawImage(diamondStarSprite, cx - flareSize / 2, cy - flareSize / 2, flareSize, flareSize);
                }
              }
            }
          } else {
            const pSpeed = pt.portraitSpeed || 2.4;
            const pTwinkle = 0.85 + 0.15 * Math.sin(time * pSpeed + pt.phase * 3.7);
            const pLight = pt.portraitLight ?? (priority === 1 ? 0.95 : 0.45);
            const baseAlpha =
              priority === 1
                ? Math.min(1.0, Math.max(0.85, pLight * pTwinkle))
                : Math.min(0.70, Math.max(0.25, pLight * pTwinkle));
            const overlayBalance = hasHDPortraitBase ? (priority === 1 ? 0.65 : 0.48) : 1.0;
            const finalAlpha = baseAlpha * overlayBalance * (isTemp ? tempReturnFactor : 1.0);

            if (finalAlpha > 0.008) {
              ctx.globalAlpha = finalAlpha;
              const drawSize = Math.max(2.0, portraitRadius * 2.2);
              ctx.drawImage(starlightSprite, cx - drawSize / 2, cy - drawSize / 2, drawSize, drawSize);

              if (diamondStarSprite && (pt.portraitIsSparkle || (priority === 1 && pTwinkle > 0.96))) {
                const pFlare = Math.pow(Math.max(0, Math.sin(time * 1.8 + pt.phase * 4.9)), 12);
                if (pFlare > 0.35) {
                  const flareSize = drawSize * (1.5 + 0.9 * pFlare);
                  ctx.globalAlpha = finalAlpha * 0.9 * pFlare;
                  ctx.drawImage(diamondStarSprite, cx - flareSize / 2, cy - flareSize / 2, flareSize, flareSize);
                }
              }
            }
          }
        } else if (isClosing) {
          // REUNION RENDERING (Portrait -> Helical Festive Tree):
          // White starlight ignites into radiant champagne gold, emerald & ruby + bokeh embers + lock-in jewel glints!
          const drawSize = Math.max(2.4, radius * 2.55);
          const tempFadeMult = isTemp ? tempReturnFactor : 1.0;

          // Dreamy foreground gold/emerald bokeh orbs gliding through the spiral!
          if (isBokehEmber && localClose > 0.08 && localClose < 0.88) {
            const bokehEnv = Math.sin(((localClose - 0.08) / 0.80) * Math.PI);
            const bokehSz = drawSize * (3.2 + 2.2 * burstEnergy);
            ctx.globalAlpha = Math.min(0.55, bokehEnv * 0.48);
            ctx.drawImage(
              idx % 2 === 0 ? goldBokehSprite : emeraldBokehSprite,
              cx - bokehSz / 2,
              cy - bokehSz / 2,
              bokehSz,
              bokehSz
            );
          }

          // White starlight fades cleanly during initial lift (close 0.0 -> 0.36)
          const whiteWeight = Math.max(0, 1 - localClose / 0.36);
          if (whiteWeight > 0.02) {
            ctx.globalAlpha = Math.min(0.95, (0.72 + 0.28 * burstEnergy) * whiteWeight * tempFadeMult);
            ctx.drawImage(starlightSprite, cx - drawSize / 2, cy - drawSize / 2, drawSize, drawSize);
          }

          // Superheated champagne-gold transition shimmer peaks during mid-spiral (close 0.08 -> 0.82)
          const goldArc = Math.sin(Math.max(0, Math.min(1, (localClose - 0.06) / 0.78)) * Math.PI);
          if (goldArc > 0.03) {
            const goldSz = drawSize * (1.15 + 0.45 * burstEnergy);
            ctx.globalAlpha = Math.min(0.88, goldArc * (0.55 + 0.35 * burstEnergy) * tempFadeMult);
            ctx.drawImage(goldSparkSprite, cx - goldSz / 2, cy - goldSz / 2, goldSz, goldSz);
          }

          // Vibrant festive Christmas tree colors (emerald, ruby, warm gold) rise right from the spiral lift!
          const festiveColorWeight = Math.max(0, Math.min(1, (localClose - 0.06) / 0.34));
          if (!isTemp && festiveColorWeight > 0.02) {
            const festiveSize = drawSize * (1.0 + 0.28 * burstEnergy);
            ctx.globalAlpha = Math.min(1, (0.76 + 0.24 * burstEnergy) * pt.fade * festiveColorWeight);
            ctx.drawImage(festiveSprite, cx - festiveSize / 2, cy - festiveSize / 2, festiveSize, festiveSize);
          }

          // Warm 4-point golden diamond sparkles along the spiral AND crisp lock-in glints as boughs form!
          if (goldenDiamondSprite && (isHeroDiamond || lockInSparkle > 0.25)) {
            const shimmer = Math.max(
              isHeroDiamond && localClose > 0.12 && localClose < 0.86 ? burstEnergy * 0.82 : 0,
              lockInSparkle * (idx % 4 === 0 ? 0.92 : 0.45)
            );
            if (shimmer > 0.08) {
              const flareSize = drawSize * (1.85 + 1.35 * shimmer);
              ctx.globalAlpha = Math.min(0.95, shimmer * tempFadeMult);
              ctx.drawImage(goldenDiamondSprite, cx - flareSize / 2, cy - flareSize / 2, flareSize, flareSize);
            }
          }
        } else {
          // OPENING EXPLOSION RENDERING (Tree -> Spiral Galaxy -> Chiara's Portrait):
          // Festive colors -> champagne supernova + foreground bokeh + golden/diamond stars -> pearlescent starlight!
          const drawSize = Math.max(2.2, radius * 2.45);
          const tempFadeMult = isTemp ? tempReturnFactor : 1.0;

          // Dreamy foreground golden bokeh orbs blooming during the explosion for true cinematic depth!
          if (isBokehEmber && localP > 0.14 && localP < 0.82) {
            const bokehEnv = Math.sin(((localP - 0.14) / 0.68) * Math.PI);
            const bokehSz = drawSize * (3.4 + 2.4 * burstEnergy);
            ctx.globalAlpha = Math.min(0.54, bokehEnv * 0.48);
            ctx.drawImage(goldBokehSprite, cx - bokehSz / 2, cy - bokehSz / 2, bokehSz, bokehSz);
          }

          // 1. Original Tree Color Sprite fades smoothly out during supernova detonation (0% -> 40%)
          const treeColorWeight = Math.max(0, 1 - localP * 2.45);
          if (!isTemp && treeColorWeight > 0.02) {
            ctx.globalAlpha = Math.min(1, (0.72 + 0.28 * depth) * pt.fade * treeColorWeight);
            ctx.drawImage(festiveSprite, cx - drawSize / 2, cy - drawSize / 2, drawSize, drawSize);
          }

          // 2. Superheated Champagne-Gold Supernova Glow peaks across explosion & zero-G bloom (0.05 -> 0.68)
          const goldWeight = Math.max(0, burstEnergy * (1 - Math.max(0, (localP - 0.50) / 0.34))) * tempFadeMult;
          if (goldWeight > 0.03) {
            const goldSize = drawSize * (1.15 + 0.50 * burstEnergy);
            ctx.globalAlpha = Math.min(0.95, goldWeight);
            ctx.drawImage(goldSparkSprite, cx - goldSize / 2, cy - goldSize / 2, goldSize, goldSize);
          }

          // 3. Target starlight rises smoothly from detonation (0.14 -> 1.0)
          const targetRise = Math.max(0, Math.min(1, (localP - 0.14) / 0.42));
          if (targetRise > 0.02) {
            const isMistBg = isBgCosmic && bgZone >= 5 && bgZone < 8;
            const onLeft = bgSlot % 2 === 0;
            const destSprite = isMistBg
              ? onLeft
                ? bgSlot % 4 === 0
                  ? emeraldSparkSprite
                  : goldSparkSprite
                : bgSlot % 4 === 1
                  ? rubySparkSprite
                  : goldSparkSprite
              : starlightSprite;
            const pLight = pt.portraitLight ?? (priority === 1 ? 0.95 : 0.55);
            // Particles stay at full starlight brightness while assembling Chiara's face (0.50 -> 0.86),
            // then blend smoothly into the HD overlay balance (0.86 -> 1.00) in exact sync with renderedPortrait!
            const hdBlend = localP > 0.86 ? (localP - 0.86) / 0.14 : 0;
            const rawPortraitAlpha = isBgCosmic
              ? isMistBg
                ? 0.42
                : 0.55
              : priority === 1
                ? Math.max(0.85, pLight)
                : Math.max(0.34, pLight);
            const overlayMult = isBgCosmic || !hasHDPortraitBase
              ? 1.0
              : 1.0 - hdBlend * (priority === 1 ? 0.34 : 0.50);
            const arriveBlend = localP > 0.52 ? Math.min(1, (localP - 0.52) / 0.34) : 0;
            const flightAlpha = (0.88 * (1 - arriveBlend) + rawPortraitAlpha * arriveBlend) * overlayMult;
            ctx.globalAlpha = Math.min(1, flightAlpha * targetRise * tempFadeMult);
            ctx.drawImage(destSprite, cx - drawSize / 2, cy - drawSize / 2, drawSize, drawSize);
          }

          // 4. Sparkling warm golden & pearlescent 4-point diamond stars during explosion & zero-G shimmer!
          if (isHeroDiamond && localP > 0.13 && localP < 0.90) {
            const sparkSprite = localP < 0.58 ? goldenDiamondSprite : diamondStarSprite;
            if (sparkSprite) {
              const twinklePulse = 0.65 + 0.35 * Math.sin(time * 10 + pt.phase * 3.1);
              const flareSize = drawSize * (1.9 + 1.4 * burstEnergy) * twinklePulse;
              ctx.globalAlpha = Math.min(0.96, (0.38 + 0.62 * burstEnergy) * twinklePulse * tempFadeMult);
              ctx.drawImage(sparkSprite, cx - flareSize / 2, cy - flareSize / 2, flareSize, flareSize);
            }
          }
        }
      };

      if (!isIntroActive || intro > 0.002) {
        for (let i = 0; i < pts.length; i++) {
          renderParticle(pts[i], i, false);
        }
      }

      if (portraitProgress > 0 && tempPts.length > 0 && (!isClosing || tempReturnFactor > 0.005)) {
        for (let i = 0; i < tempPts.length; i++) {
          renderParticle(tempPts[i], i, true);
        }
      }

      // Batched GPU Stroke 1: Luminous Champagne-Gold Ribbons (Explosion Blast & Golden Reunion Spirals!)
      if (goldComets.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let s = 0; s < goldComets.length; s += 4) {
          ctx.moveTo(goldComets[s], goldComets[s + 1]);
          ctx.lineTo(goldComets[s + 2], goldComets[s + 3]);
        }
        // Soft warm amber outer glow ribbon
        ctx.globalAlpha = 0.22;
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 4.6;
        ctx.stroke();

        // Mid champagne-gold trail
        ctx.globalAlpha = 0.42;
        ctx.strokeStyle = '#fde08a';
        ctx.lineWidth = 2.0;
        ctx.stroke();

        // Crisp white-hot starlight core
        ctx.globalAlpha = 0.62;
        ctx.strokeStyle = '#fffef5';
        ctx.lineWidth = 0.9;
        ctx.stroke();
        ctx.restore();
      }

      // Batched GPU Stroke 2: Festive Emerald-Gold Helical Ribbons (during Christmas Tree Reunion!)
      if (emeraldComets.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let s = 0; s < emeraldComets.length; s += 4) {
          ctx.moveTo(emeraldComets[s], emeraldComets[s + 1]);
          ctx.lineTo(emeraldComets[s + 2], emeraldComets[s + 3]);
        }
        ctx.globalAlpha = 0.26;
        ctx.strokeStyle = '#22c55e';
        ctx.lineWidth = 3.8;
        ctx.stroke();

        ctx.globalAlpha = 0.46;
        ctx.strokeStyle = '#bbf7d0';
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.restore();
      }

      // Batched GPU Stroke 3: Pearlescent Starlight Sculpting Ribbons (forming Chiara's portrait!)
      if (whiteComets.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let s = 0; s < whiteComets.length; s += 4) {
          ctx.moveTo(whiteComets[s], whiteComets[s + 1]);
          ctx.lineTo(whiteComets[s + 2], whiteComets[s + 3]);
        }
        ctx.globalAlpha = 0.22;
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 2.8;
        ctx.stroke();

        ctx.globalAlpha = 0.48;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.restore();
      }

      if (frameTheme.id === 'snowglobe' && scatter < 0.1) {
        drawTreeDecorations(
          ctx,
          projectFrame,
          time,
          isIntroActive ? introFrame.garlandProgress : intro,
          scatter,
          goldSparkSprite,
          diamondStarSprite
        );
      }

      // 6. Orbiting Points (fairy dust)
      const orbitReveal = isIntroActive ? introFrame.treeReveal : 1;
      if (frameSettings.showOrbits && scatter < 0.2 && orbitReveal > 0.01) {
        ctx.globalCompositeOperation = 'lighter';
        const orbits = orbitPointsRef.current;
        for (let i = 0; i < orbits.length; i++) {
          const o = orbits[i];
          const a = o.a0 + time * o.spd;
          const yy = o.y + Math.sin(time * o.ws + o.ph) * 0.6;
          const p = projectFrame(Math.cos(a) * o.r, yy, Math.sin(a) * o.r);
          if (!p.visible) continue;
          const tw = 0.5 + 0.5 * Math.sin(time * 3 + o.ph);
          const size = o.size * p.scale * (0.8 + 0.5 * tw);
          ctx.globalAlpha = (0.35 + 0.5 * tw) * 0.85 * portraitClarity * p.depthAlpha * orbitReveal;
          const spr = sprites[o.c] || sprites[0];
          ctx.drawImage(spr, p.x - size / 2, p.y - size / 2, size, size);
        }
      }

      // 7. Realistic Full-Bodied Multi-Depth Winter Snowfall (puffs, cottony clumps, crystals & foreground bokeh!)
      if (frameSettings.showPetals) {
        const snowSprite = snowSpriteRef.current;
        const fluffySprite = fluffySnowSpriteRef.current;
        const crystalSprite = crystalSnowSpriteRef.current;
        const bokehSprite = snowBokehSpriteRef.current;
        const flakes = snowflakesRef.current;
        if (snowSprite && flakes.length > 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          // Organic layered winter wind gusts swaying naturally over time
          const breezeX =
            Math.sin(time * 0.34) * 18 +
            Math.sin(time * 0.16) * 11 +
            Math.cos(time * 0.62) * 5;
          const faceMaskRx = Math.max(120, portraitWidth * 0.44);
          const faceMaskRy = Math.max(140, portraitHeight * 0.46);
          const faceCenterX = portraitLeft + portraitWidth * 0.5;
          const faceCenterY = portraitTop + portraitHeight * 0.44;
          const bokehAmt = introFrame.bokehIntensity;
          const snowMult = introFrame.snowIntensity;

          for (let i = 0; i < flakes.length; i++) {
            const f = flakes[i];
            const isNearBokeh = bokehAmt > 0.01 && f.layer === 'near' && bokehSprite !== null;
            const parallaxMult = isNearBokeh ? 1 + 0.65 * bokehAmt : 1;
            const flutterY = 0.88 + 0.16 * Math.sin(time * (f.driftFreq * 1.4) + f.phase);
            f.y += f.speedY * flutterY * parallaxMult * dt;
            const localFlutterX =
              Math.sin(time * f.driftFreq + f.phase) * f.driftAmp +
              Math.cos(time * f.driftFreq * 1.85 + f.phase * 1.3) * (f.driftAmp * 0.35);
            f.x +=
              (breezeX * (f.layer === 'far' ? 0.48 : f.layer === 'mid' ? 0.9 : 1.25 * parallaxMult) +
                localFlutterX) *
              dt;
            if (f.kind !== 'puff') {
              f.rot += f.rotSpeed * dt;
            }

            // Seamless wrap around viewport edges
            const wrapPad = isNearBokeh ? f.size * 3.2 : f.size * 1.25;
            if (f.y > h + wrapPad) {
              f.y = -wrapPad;
              f.x = rand(w);
            }
            if (f.x < -wrapPad * 2) f.x = w + wrapPad;
            else if (f.x > w + wrapPad * 2) f.x = -wrapPad;

            // When Chiara's portrait is open, keep snow softly falling along the night sky edges
            // while gently parting away from her central face so her portrait stays 100% unobstructed!
            let portraitFade = 1;
            if (portraitProgress > 0.08) {
              const nx = (f.x - faceCenterX) / faceMaskRx;
              const ny = (f.y - faceCenterY) / faceMaskRy;
              const d = Math.hypot(nx, ny);
              const edgeMask = Math.max(0, Math.min(1, (d - 0.72) / 0.52));
              const softPortraitScale = 0.62 * edgeMask;
              portraitFade = 1 * (1 - portraitProgress) + softPortraitScale * portraitProgress;
            }

            const shimmer = 0.86 + 0.14 * Math.sin(time * 2.1 + f.phase * 1.7);
            const alpha = Math.min(1, f.alpha * shimmer * portraitFade * snowMult);
            if (alpha <= 0.01) continue;

            const activeSprite =
              f.kind === 'crystal' && crystalSprite
                ? crystalSprite
                : f.kind === 'clump' && fluffySprite
                  ? fluffySprite
                  : snowSprite;

            if (isNearBokeh && bokehSprite) {
              const bokehScale = 2.15 + (i % 4) * 0.24;
              const bSize = f.size * (1 + (bokehScale - 1) * bokehAmt);
              const bAlpha = Math.min(0.45, (0.2 + 0.14 * ((i % 3) / 2)) * shimmer * bokehAmt * snowMult);
              ctx.globalAlpha = bAlpha;
              ctx.drawImage(bokehSprite, f.x - bSize / 2, f.y - bSize / 2, bSize, bSize);
              if (bokehAmt < 0.88) {
                ctx.globalAlpha = alpha * (1 - bokehAmt * 0.85);
                ctx.drawImage(activeSprite, f.x - f.size / 2, f.y - f.size / 2, f.size, f.size);
              }
            } else {
              ctx.globalAlpha = alpha;
              if (f.kind !== 'puff') {
                ctx.save();
                ctx.translate(f.x, f.y);
                ctx.rotate(f.rot);
                ctx.drawImage(activeSprite, -f.size / 2, -f.size / 2, f.size, f.size);
                ctx.restore();
              } else {
                ctx.drawImage(activeSprite, f.x - f.size / 2, f.y - f.size / 2, f.size, f.size);
              }
            }
          }
          ctx.restore();
        }
      }

      // 8. Gather light from the roots/summit toward the treetop, then reveal the 3D volumetric top star.
      const starSequenceTime = starSequenceRef.current;
      const gatherDuration = 0.4;
      const showIntroGather =
        isIntroActive &&
        introFrame.starGatherProgress > 0.002 &&
        introFrame.starGatherProgress < 0.998;
      const showLiveGather =
        !isIntroActive &&
        starSequenceTime > 0 &&
        starSequenceTime < gatherDuration;

      if (frameSettings.showStar && frameSettings.treeState === 'formed' && (showIntroGather || showLiveGather)) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const moteCount = 22;
        if (showIntroGather) {
          const gp = introFrame.starGatherProgress;
          const goldSpr = goldSparkSpriteRef.current || sprites[0];
          const whiteSpr = starlightSpriteRef.current || sprites[0];
          for (let i = 0; i < moteCount; i++) {
            const launch = (i / (moteCount - 1)) * 0.42;
            const localP = (gp - launch) / 0.58;
            if (localP <= 0 || localP >= 1) continue;
            const eased = 1 - Math.pow(1 - localP, 2.4);
            // Spiraling golden light motes converging tightly onto the treetop star (y = 6.95)
            const startR = 3.2 + (i % 5) * 0.55;
            const orbitRadius = startR * Math.pow(1 - eased, 1.35);
            const angle = i * 2.399 + eased * 4.2 + time * 1.4;
            const startY = 1.8 + (i % 6) * 0.65;
            const moteY = startY + (6.95 - startY) * eased;
            const mote = projectFrame(
              Math.cos(angle) * orbitRadius,
              moteY,
              Math.sin(angle) * orbitRadius
            );
            if (!mote.visible) continue;
            const fade = Math.sin(localP * Math.PI);
            const size = Math.max(3, mote.scale * (0.19 - 0.06 * eased));
            ctx.globalAlpha =
              fade * (0.78 + 0.22 * Math.sin(time * 12 + i)) * mote.depthAlpha;
            ctx.drawImage(i % 3 === 0 ? whiteSpr : goldSpr, mote.x - size / 2, mote.y - size / 2, size, size);
          }
        } else {
          const launchSpan = 0.2;
          const travelDuration = 0.24;
          for (let i = 0; i < moteCount; i++) {
            const launchTime = (i / (moteCount - 1)) * launchSpan;
            const age = starSequenceTime - launchTime;
            if (age < 0 || age > travelDuration) continue;

            const travel = age / travelDuration;
            const easedTravel = 1 - Math.pow(1 - travel, 2);
            const treeProgress = easedTravel;
            const treeRadius = 6.9 * Math.pow(1 - treeProgress, 0.85) + 0.45;
            const angle = i * 2.399 + time * 0.7;
            const orbitRadius = treeRadius * (0.72 + 0.12 * Math.sin(age * 13 + i));
            const moteY = -9 + treeProgress * 16.7;
            const mote = projectFrame(
              Math.cos(angle) * orbitRadius,
              moteY,
              Math.sin(angle) * orbitRadius
            );
            if (!mote.visible) continue;
            const fadeIn = Math.min(1, age / 0.12);
            const fadeOut = Math.min(1, (travelDuration - age) / 0.12);
            const size = Math.max(2, mote.scale * 0.13);

            ctx.globalAlpha =
              Math.max(0, Math.min(fadeIn, fadeOut)) *
              (0.75 + 0.25 * Math.sin(time * 10 + i)) *
              mote.depthAlpha;
            ctx.drawImage(sprites[0], mote.x - size / 2, mote.y - size / 2, size, size);
          }
        }
        ctx.restore();
      }

      const starAppearDuration = 0.42;
      const starReveal = isIntroActive
        ? introFrame.starReveal
        : Math.max(0, Math.min(1, (starSequenceTime - gatherDuration) / starAppearDuration));
      if (frameSettings.showStar && frameSettings.treeState === 'formed' && starReveal > 0 && scatter < 0.12) {
        const starKey = `v3-particles:${frameTheme.id}:${Math.round(focal / 40)}`;
        if (starCacheRef.current.key !== starKey) {
          const haloR = focal * 0.125;
          const haloPad = Math.ceil(haloR + 12);
          const haloCv = document.createElement('canvas');
          haloCv.width = haloPad * 2;
          haloCv.height = haloPad * 2;
          const hCtx = haloCv.getContext('2d');
          if (hCtx) {
            hCtx.translate(haloPad, haloPad);
            const gStar = hCtx.createRadialGradient(0, 0, 0, 0, 0, haloR);
            gStar.addColorStop(0, frameTheme.star.inner);
            gStar.addColorStop(0.22, frameTheme.star.mid);
            gStar.addColorStop(0.55, frameTheme.star.outer);
            gStar.addColorStop(1, 'rgba(0,0,0,0)');
            hCtx.fillStyle = gStar;
            hCtx.beginPath();
            hCtx.arc(0, 0, haloR, 0, TAU);
            hCtx.fill();
          }
          starCacheRef.current = {
            key: starKey,
            haloCanvas: haloCv,
            bodyCanvas: null,
            radius: haloR,
          };
        }

        const appearScale = 0.18 + 0.82 * (1 - Math.pow(1 - starReveal, 3));
        const starAlphaMaster = starReveal * Math.max(0, 1 - scatter / 0.12);
        const starCenterY = 6.95;
        const pStarCenter = projectFrame(0, starCenterY, 0);

        // 1. Soft warm radial stardust glow behind the 3D particle star (no hard spikes or vector lines!)
        const { haloCanvas } = starCacheRef.current;
        if (haloCanvas && pStarCenter.visible) {
          const haloPulse = (1 + 0.12 * Math.sin(time * 2.4)) * (isIntroActive ? introFrame.zoom : zoomRef.current) * appearScale;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = starAlphaMaster * 0.72 * pStarCenter.depthAlpha;
          ctx.translate(pStarCenter.x, pStarCenter.y);
          ctx.scale(haloPulse, haloPulse);
          ctx.drawImage(haloCanvas, -haloCanvas.width / 2, -haloCanvas.height / 2);
          ctx.restore();
        }

        // 1b. Shot 4 Cinematic Warm Golden Anamorphic Ignition Flare across the treetop star
        if (isIntroActive && pStarCenter.visible && starReveal > 0.02 && starReveal < 0.995) {
          const flarePeak = Math.sin(Math.min(1, starReveal) * Math.PI);
          if (flarePeak > 0.01) {
            const streakHalfW = Math.min(w * 0.56, pStarCenter.scale * 4.8 * (0.65 + 0.55 * flarePeak));
            const streakH = Math.max(4, pStarCenter.scale * 0.24);
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const streakGrad = ctx.createLinearGradient(
              pStarCenter.x - streakHalfW,
              pStarCenter.y,
              pStarCenter.x + streakHalfW,
              pStarCenter.y
            );
            streakGrad.addColorStop(0, 'rgba(255, 210, 120, 0)');
            streakGrad.addColorStop(0.28, `rgba(255, 224, 150, ${(0.28 * flarePeak).toFixed(3)})`);
            streakGrad.addColorStop(0.5, `rgba(255, 252, 232, ${(0.88 * flarePeak).toFixed(3)})`);
            streakGrad.addColorStop(0.72, `rgba(255, 224, 150, ${(0.28 * flarePeak).toFixed(3)})`);
            streakGrad.addColorStop(1, 'rgba(255, 210, 120, 0)');
            ctx.fillStyle = streakGrad;
            ctx.globalAlpha = pStarCenter.depthAlpha;
            ctx.fillRect(
              pStarCenter.x - streakHalfW,
              pStarCenter.y - streakH * 0.5,
              streakHalfW * 2,
              streakH
            );

            const novaSpr = supernovaSpriteRef.current;
            if (novaSpr) {
              const novaSz = pStarCenter.scale * (2.2 + 1.4 * flarePeak);
              ctx.globalAlpha = 0.55 * flarePeak * pStarCenter.depthAlpha;
              ctx.drawImage(novaSpr, pStarCenter.x - novaSz / 2, pStarCenter.y - novaSz / 2, novaSz, novaSz);
            }
            ctx.restore();
          }
        }

        // 2. Pure 3D Volumetric Stardust Particle Star (rotates naturally in 3D with the tree!)
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const goldSpr = goldSparkSpriteRef.current || sprites[0];
        const whiteSpr = starlightSpriteRef.current || sprites[0];
        const diamondSpr = diamondStarSpriteRef.current;
        const starSpin = Math.sin(time * 0.55) * 0.25; // subtle graceful 3D shimmer yaw
        const cosS = Math.cos(starSpin);
        const sinS = Math.sin(starSpin);

        for (let i = 0; i < STAR_PARTICLES_3D.length; i++) {
          const sp = STAR_PARTICLES_3D[i];
          const floatD = sp.kind === 'halo' ? Math.sin(time * 1.8 + sp.phase) * 0.12 : Math.sin(time * 2.6 + sp.phase) * 0.025;
          const lx = (sp.x * cosS - sp.z * sinS) * appearScale;
          const ly = (sp.y + floatD) * appearScale;
          const lz = (sp.x * sinS + sp.z * cosS) * appearScale;

          const proj = projectFrame(lx, starCenterY + ly, lz);
          if (!proj.visible) continue;
          const tw = 0.52 + 0.48 * Math.sin(time * (sp.kind === 'core' ? 5.2 : 3.8) + sp.phase);
          const sparkFlash = Math.pow(Math.max(0, Math.sin(time * 2.5 + sp.phase * 2.3)), 10);
          const drawSz = Math.max(2.2, proj.scale * sp.size * (0.88 + 0.36 * tw + 0.45 * sparkFlash));

          // Blend warm champagne gold on outer rim/halo and brilliant white-gold at the core & ridges
          const useWhite = sp.kind === 'core' || (sp.kind === 'rim' && i % 3 === 0);
          const spr = useWhite ? whiteSpr : goldSpr;
          const baseA = sp.kind === 'halo' ? 0.42 : sp.kind === 'core' ? 0.95 : 0.82;
          ctx.globalAlpha = Math.min(1, starAlphaMaster * baseA * (0.55 + 0.45 * tw) * proj.depthAlpha);
          ctx.drawImage(spr, proj.x - drawSz / 2, proj.y - drawSz / 2, drawSz, drawSz);

          // Tiny crisp 4-point diamond star glints on star tips & peak flashes
          if (diamondSpr && ((sp.kind === 'rim' && i % 8 === 0) || sparkFlash > 0.55)) {
            const flareSz = drawSz * (1.55 + 0.9 * sparkFlash);
            ctx.globalAlpha = Math.min(0.95, starAlphaMaster * (0.35 + 0.6 * sparkFlash) * proj.depthAlpha);
            ctx.drawImage(diamondSpr, proj.x - flareSz / 2, proj.y - flareSz / 2, flareSz, flareSz);
          }
        }
        ctx.restore();
      }

      // 9. Burst Click Particles
      if (burstsRef.current.length > 0) {
        ctx.globalCompositeOperation = 'lighter';
        const activeBursts: BurstParticle[] = [];
        for (let b = 0; b < burstsRef.current.length; b++) {
          const bp = burstsRef.current[b];
          bp.x += bp.vx;
          bp.y += bp.vy;
          bp.vx *= 0.94;
          bp.vy *= 0.94;
          bp.life++;
          const progress = bp.life / bp.maxLife;
          bp.alpha = 1 - progress;

          if (bp.life < bp.maxLife) {
            ctx.globalAlpha = bp.alpha * portraitClarity;
            const spr = sprites[bp.colorIdx] || sprites[0];
            const sz = bp.size * (1 + (1 - progress) * 2);
            ctx.drawImage(spr, bp.x - sz / 2, bp.y - sz / 2, sz, sz);
            activeBursts.push(bp);
          }
        }
        burstsRef.current = activeBursts;
      }

      // 10. Greeting Text (Cached offscreen canvas + Movie-Style Left-to-Right Golden Stardust Reveal!)
      if (frameSettings.showGreeting && frameSettings.greetingText.trim().length > 0) {
        const size = Math.round(Math.max(34, Math.min(76, w * 0.065)));
        const greetKey = `${w}:${size}:${frameSettings.greetingFont}:${frameSettings.greetingText}`;
        if (greetingCacheRef.current.key !== greetKey) {
          const gCv = document.createElement('canvas');
          const cw = Math.max(320, w);
          const ch = Math.ceil(size * 2.4);
          gCv.width = cw;
          gCv.height = ch;
          const gCtx = gCv.getContext('2d');
          let measuredWidth = Math.min(cw * 0.72, frameSettings.greetingText.length * size * 0.58);
          if (gCtx) {
            let fontStr = `italic bold ${size}px "Brush Script MT", "Great Vibes", "Segoe Script", cursive`;
            if (frameSettings.greetingFont === 'serif') {
              fontStr = `italic 800 ${size}px "Playfair Display", Georgia, serif`;
            } else if (frameSettings.greetingFont === 'cinzel') {
              fontStr = `800 ${size * 0.85}px "Cinzel", "Times New Roman", serif`;
            }
            gCtx.font = fontStr;
            gCtx.textAlign = 'center';
            gCtx.textBaseline = 'middle';
            measuredWidth = Math.min(cw - 40, gCtx.measureText(frameSettings.greetingText).width + 48);
            const midY = ch / 2;
            const textGrad = gCtx.createLinearGradient(0, midY - size / 2, 0, midY + size / 2);
            textGrad.addColorStop(0, '#ffffff');
            textGrad.addColorStop(0.3, '#fef08a');
            textGrad.addColorStop(0.65, '#f59e0b');
            textGrad.addColorStop(1, '#d97706');
            gCtx.fillStyle = textGrad;
            gCtx.shadowColor = 'rgba(251, 191, 36, 0.92)';
            gCtx.shadowBlur = 28;
            gCtx.fillText(frameSettings.greetingText, cw / 2, midY);
          }
          greetingCacheRef.current = {
            key: greetKey,
            canvas: gCv,
            width: cw,
            height: ch,
            textWidth: measuredWidth,
          };
        }

        const gCache = greetingCacheRef.current;
        if (gCache.canvas) {
          const textY = Math.round(h * 0.905);
          const shimmer = 0.92 + 0.08 * Math.sin(time * 2);
          const drawLeft = (w - gCache.width) / 2;
          const drawTop = textY - gCache.height / 2;

          // Movie-style left-to-right calligraphy reveal during Shot 5 Grand Reveal (10.1s -> 11.5s)
          const easedSweep = isIntroActive ? introFrame.greetingAlpha : 1;

          if (easedSweep >= 0.999) {
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = shimmer;
            ctx.drawImage(gCache.canvas, drawLeft, drawTop);
          } else if (easedSweep > 0.002) {
            const textStartX = Math.max(0, (gCache.width - gCache.textWidth) / 2);
            const revealWidthInCanvas = textStartX + gCache.textWidth * easedSweep;
            const screenEdgeX = drawLeft + revealWidthInCanvas;

            // Smoothly draw the revealed portion from left to right (1 fast sliced drawImage!)
            const sliceW = Math.min(gCache.width, Math.max(1, revealWidthInCanvas));
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = Math.min(1, easedSweep * 3.5) * shimmer;
            ctx.drawImage(
              gCache.canvas,
              0,
              0,
              sliceW,
              gCache.height,
              drawLeft,
              drawTop,
              sliceW,
              gCache.height
            );

            // Radiant Golden Stardust Quill & Magic Sparks writing the letters left -> right!
            const quillFade = Math.sin(Math.PI * easedSweep);
            if (quillFade > 0.02) {
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              const wandY = textY + Math.sin(easedSweep * 16) * (size * 0.14);

              // Glowing warm golden aura at the writing tip
              if (goldSparkSprite) {
                const auraSz = size * (0.95 + 0.35 * quillFade);
                ctx.globalAlpha = 0.72 * quillFade;
                ctx.drawImage(goldSparkSprite, screenEdgeX - auraSz / 2, wandY - auraSz / 2, auraSz, auraSz);
              }
              // Crisp 4-point diamond star flare gliding across the letters
              if (diamondStarSprite) {
                const starSz = size * (0.85 + 0.3 * Math.sin(time * 12));
                ctx.globalAlpha = 0.95 * quillFade;
                ctx.drawImage(diamondStarSprite, screenEdgeX - starSz / 2, wandY - starSz / 2, starSz, starSz);
              }
              // Trailing golden stardust motes floating off the freshly written letters
              const sparkSpr = goldSparkSprite || starlightSprite;
              for (let k = 0; k < 10; k++) {
                const lag = ((k * 0.13 + time * 1.4) % 1);
                const sx = screenEdgeX - lag * (size * 1.45) - k * 2.5;
                const sy =
                  textY +
                  Math.sin(k * 2.7 + time * 5) * (size * 0.36) -
                  lag * (size * 0.35);
                const spSize = Math.max(3, (1 - lag) * size * 0.24);
                ctx.globalAlpha = (1 - lag) * 0.78 * quillFade;
                ctx.drawImage(sparkSpr, sx - spSize / 2, sy - spSize / 2, spSize, spSize);
              }
              ctx.restore();
            }
          }
        }
      }

      // 11. Cinema Post-FX: Cached Offscreen Vignette & Shot 1 -> Shot 2 Golden Optical Transition Flare
      if (introFrame.vignetteStrength > 0.008) {
        const vigKey = `${w}:${h}`;
        if (vignetteCacheRef.current.key !== vigKey) {
          const vCv = document.createElement('canvas');
          vCv.width = w;
          vCv.height = h;
          const vCtx = vCv.getContext('2d');
          if (vCtx) {
            const outerR = Math.hypot(w * 0.5, h * 0.52);
            const gVig = vCtx.createRadialGradient(w * 0.5, h * 0.48, outerR * 0.34, w * 0.5, h * 0.48, outerR);
            gVig.addColorStop(0, 'rgba(1, 3, 10, 0)');
            gVig.addColorStop(0.62, 'rgba(1, 3, 10, 0.24)');
            gVig.addColorStop(1, 'rgba(1, 3, 10, 0.88)');
            vCtx.fillStyle = gVig;
            vCtx.fillRect(0, 0, w, h);
          }
          vignetteCacheRef.current = { key: vigKey, canvas: vCv };
        }
        if (vignetteCacheRef.current.canvas) {
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = introFrame.vignetteStrength;
          ctx.drawImage(vignetteCacheRef.current.canvas, 0, 0, w, h);
          ctx.restore();
        }
      }

      // Whip-Pan (甩镜头) horizontal optical speed-streak motion blur!
      if (Math.abs(introFrame.whipStreak) > 0.02) {
        const ws = Math.abs(introFrame.whipStreak);
        const dir = Math.sign(introFrame.whipStreak);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        for (let k = 0; k < 22; k++) {
          const yFrac = ((k * 0.6180339887) % 1) * 0.78 + 0.11;
          const sy = h * yFrac;
          const len = w * (0.28 + ((k * 37) % 10) * 0.05) * ws;
          const phase = ((time * 4.5 + k * 0.29) % 1) * (w + len) - len;
          const x0 = dir > 0 ? phase : w - phase;
          const x1 = x0 + dir * len;
          const g = ctx.createLinearGradient(x0, sy, x1, sy);
          g.addColorStop(0, 'rgba(255, 226, 150, 0)');
          g.addColorStop(0.5, `rgba(255, 245, 210, ${(0.28 * ws).toFixed(3)})`);
          g.addColorStop(1, 'rgba(255, 226, 150, 0)');
          ctx.strokeStyle = g;
          ctx.lineWidth = k % 3 === 0 ? 2.6 : 1.3;
          ctx.beginPath();
          ctx.moveTo(x0, sy);
          ctx.lineTo(x1, sy);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Organic Cinema Anamorphic Film Light-Leak Sweep (Stag -> Bells Barrel-Roll Match-Cut!)
      if (introFrame.filmLightLeak > 0.01) {
        const lk = introFrame.filmLightLeak;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const diagGrad = ctx.createLinearGradient(0, h * 0.15, w, h * 0.85);
        diagGrad.addColorStop(0, `rgba(251, 146, 60, ${(lk * 0.28).toFixed(3)})`);
        diagGrad.addColorStop(0.32, `rgba(254, 240, 138, ${(lk * 0.52).toFixed(3)})`);
        diagGrad.addColorStop(0.55, `rgba(244, 63, 94, ${(lk * 0.22).toFixed(3)})`);
        diagGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = diagGrad;
        ctx.fillRect(0, 0, w, h);

        // Diagonal golden optical bokeh flare sweeping across the lens corner
        const novaSpr = supernovaSpriteRef.current;
        if (novaSpr) {
          const fx = w * (0.22 + 0.58 * lk);
          const fy = h * (0.35 + 0.18 * Math.sin(lk * Math.PI));
          const sz = Math.max(w, h) * (0.52 + 0.35 * lk);
          ctx.globalAlpha = lk * 0.72;
          ctx.drawImage(novaSpr, fx - sz / 2, fy - sz / 2, sz, sz);
        }
        ctx.restore();
      }

      if (introFrame.transitionGlow > 0.005) {
        const fl = introFrame.transitionGlow;
        const cx = w * 0.5;
        const cy = h * 0.48;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(255, 224, 158, ${(fl * 0.26).toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);

        const novaSpr = supernovaSpriteRef.current;
        if (novaSpr) {
          const bloomSz = Math.max(w, h) * (0.55 + 0.55 * fl);
          ctx.globalAlpha = Math.min(1, fl * 0.85);
          ctx.drawImage(novaSpr, cx - bloomSz / 2, cy - bloomSz / 2, bloomSz, bloomSz);
        }

        // Sleek horizontal anamorphic lens flare accent across Act transitions
        const streakW = w * (0.65 + 0.45 * fl);
        const streakH = Math.max(4, h * 0.032 * fl);
        const lgFlare = ctx.createLinearGradient(cx - streakW / 2, cy, cx + streakW / 2, cy);
        lgFlare.addColorStop(0, 'rgba(255, 215, 130, 0)');
        lgFlare.addColorStop(0.28, `rgba(255, 232, 175, ${(fl * 0.45).toFixed(3)})`);
        lgFlare.addColorStop(0.5, `rgba(255, 253, 240, ${(fl * 0.92).toFixed(3)})`);
        lgFlare.addColorStop(0.72, `rgba(255, 232, 175, ${(fl * 0.45).toFixed(3)})`);
        lgFlare.addColorStop(1, 'rgba(255, 215, 130, 0)');
        ctx.fillStyle = lgFlare;
        ctx.globalAlpha = 1;
        ctx.fillRect(cx - streakW / 2, cy - streakH / 2, streakW, streakH);
        ctx.restore();
      }

      animFrameRef.current = requestAnimationFrame(render);
    };

    animFrameRef.current = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animFrameRef.current);
      window.removeEventListener('resize', handleResize);
    };
  }, [handleResize]);

  const handleWheel = (e: React.WheelEvent) => {
    if (introPhaseRef.current !== 'complete') return;
    zoomRef.current = Math.max(0.6, Math.min(2.0, zoomRef.current - e.deltaY * 0.001));
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={() => {
        isDraggingRef.current = false;
      }}
      onWheel={handleWheel}
      className="fixed inset-0 w-full h-full block cursor-grab active:cursor-grabbing select-none touch-none"
    />
  );
}));

ChristmasTreeCanvas.displayName = 'ChristmasTreeCanvas';
