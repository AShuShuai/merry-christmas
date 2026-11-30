import React, { useEffect, useRef } from 'react';
import { MemoryPhoto, HandGestureState, PhotoTransitionOrigin } from '../types';
import { getSecretGiftStyle } from '../config/giftStyles';
import { StarryChristmasEnvelope } from './StarryChristmasEnvelope';
import { chimeAudio } from '../utils/audio';

const TAU = Math.PI * 2;

interface ChristmasStarSpec {
  xPct: number;
  yPct: number;
  size: number;
  color: string;
  glow: string;
  isFourPoint: boolean;
  durationSec: number;
  delaySec: number;
}

// Deterministic Christmas Starry Sky (圣诞星空) stars framing the outer sky while keeping Chiara's portrait crystal clear!
const CHRISTMAS_STARS: ChristmasStarSpec[] = (() => {
  const palette = [
    { color: '#FDE68A', glow: 'rgba(253, 224, 71, 0.85)' }, // Champagne gold
    { color: '#FDE68A', glow: 'rgba(251, 191, 36, 0.82)' }, // Warm starlight gold
    { color: '#FFFBEB', glow: 'rgba(255, 251, 235, 0.9)' }, // Snow starlight white
    { color: '#FDA4AF', glow: 'rgba(244, 63, 94, 0.78)' },  // Christmas ruby rose
    { color: '#6EE7B7', glow: 'rgba(16, 185, 129, 0.76)' }, // Holly pine emerald
  ];
  const stars: ChristmasStarSpec[] = [];
  for (let i = 0; i < 88 && stars.length < 52; i++) {
    const h1 = (((Math.sin(i * 127.1 + 3.1) * 43758.5453) % 1) + 1) % 1;
    const h2 = (((Math.sin(i * 269.5 + 7.7) * 29481.2341) % 1) + 1) % 1;
    const h3 = (((Math.sin(i * 419.2 + 1.9) * 18394.8123) % 1) + 1) % 1;
    const xPct = 3 + h1 * 94;
    const yPct = 4 + h2 * 90;
    // Keep Chiara's central portrait ellipse uncluttered
    const dx = (xPct - 50) / 22;
    const dy = (yPct - 47) / 31;
    if (dx * dx + dy * dy < 1.0) continue;
    const swatch = palette[i % palette.length];
    const isFourPoint = i % 4 === 0;
    stars.push({
      xPct,
      yPct,
      size: isFourPoint ? 8 + Math.round(h3 * 5) : 2 + h3 * 2.4,
      color: swatch.color,
      glow: swatch.glow,
      isFourPoint,
      durationSec: 2.6 + h3 * 3.1,
      delaySec: h1 * 3.8,
    });
  }
  return stars;
})();

interface OrbitMeta {
  baseAngle: number;
  radiusMult: number;
  heightTier: number; // -1..1 organic altitude scatter
  speedFactor: number; // subtle non-homogeneous drift variation
  baseTilt: number;
  phase: number;
  entranceDelay: number; // staggered post-portrait bloom delay (0..0.38s)
  variantIndex: number; // luxury velvet packet color index
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function getPhotoOrigin(
  element: HTMLElement | null | undefined,
  x: number,
  y: number,
  z: number,
  scale: number,
  tilt: number = 0,
  yaw: number = 0,
  exactWidth?: number
): PhotoTransitionOrigin | undefined {
  if (!element) return undefined;
  const { left, top, width: boxW, height: boxH } = element.getBoundingClientRect();
  // Use unrotated visual width when available so 3D-tilted cards dock pixel-perfectly with zero scale snap!
  const width = exactWidth ?? boxW;
  return { left, top, width, height: boxH, x, y, z, scale, tilt, yaw };
}

interface Props {
  photos: MemoryPhoto[];
  selectedPhotoId?: string;
  openedPhotoIds: Set<string>;
  yaw: number;
  pitch: number;
  width: number;
  height: number;
  focal: number;
  scatter?: number;
  introProgress: number;
  treeIsDispersed: boolean;
  portraitReady: boolean;
  gestureState: HandGestureState;
  onSelectPhoto: (photo: MemoryPhoto, origin?: PhotoTransitionOrigin, variantIndex?: number) => void;
  onPhotoOriginUpdate: (photoId: string, origin: PhotoTransitionOrigin) => void;
  isPhotoOpen: boolean;
  isPhotoClosing: boolean;
  onRequestClosePhoto: () => void;
  onPinchWhilePhotoOpen?: (cursorX: number) => void;
}

export const FloatingPhotosOverlay: React.FC<Props> = React.memo(({
  photos,
  selectedPhotoId,
  openedPhotoIds,
  yaw,
  pitch: _pitch,
  width,
  height,
  focal: _focal,
  scatter = 0,
  introProgress,
  treeIsDispersed: _treeIsDispersed,
  portraitReady: _portraitReady,
  gestureState,
  onSelectPhoto,
  onPhotoOriginUpdate,
  isPhotoOpen,
  isPhotoClosing,
  onRequestClosePhoto,
  onPinchWhilePhotoOpen,
}) => {
  const pinchOpenDistanceRef = useRef<number | null>(null);
  const wasPinchingRef = useRef<boolean>(false);
  const lastPinchTriggerAtRef = useRef<number>(0);
  const prevOpenPhotoIdRef = useRef<string | undefined>(undefined);
  const landedPhotoRef = useRef<{ id: string; landedAt: number } | null>(null);
  const nearCardForSlowdownRef = useRef<boolean>(false);
  const lastHoveredCardRef = useRef<{
    photo: MemoryPhoto;
    screenX: number;
    screenY: number;
    z: number;
    scale: number;
    tilt: number;
    yaw3d: number;
    variantIndex: number;
    seenAt: number;
  } | null>(null);
  const photoCardElementsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const photoOrbitMetaRef = useRef<Map<string, OrbitMeta>>(new Map());
  const photoIdsRef = useRef('');

  // Pure 60/120Hz GPU cursor follower refs (eliminates CSS transition stutter for silky linear pointer feel!)
  const cursorDomRef = useRef<HTMLDivElement | null>(null);
  const cursorTargetRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const cursorRenderPosRef = useRef<{ x: number; y: number; initialized: boolean }>({
    x: 0,
    y: 0,
    initialized: false,
  });

  // Grace timestamp so 1-frame motion blur doesn't drop open-palm spin
  const lastOpenPalmAtRef = useRef<number>(0);

  // Per-card temporally smoothed anti-overlap offsets (prevents ANY sudden vertical/horizontal snap!)
  const separationOffsetRef = useRef<Map<string, { ox: number; oy: number }>>(new Map());

  // Smooth 3D orbital flywheel state + delayed post-portrait entrance clock!
  const frameStateRef = useRef({
    lastTime: performance.now(),
    orbitTime: 0,
    orbitAngle: 0,
    spinVelocity: 0,
    lastYaw: yaw,
    lastDeltaX: 0,
    lastFlickDir: 0,
    lastFlickAt: 0,
    activeEdgeSpinDir: 0, // -1 left, 0 none, +1 right
    portraitSettledElapsed: 0, // waits after Chiara's face fully appears before gracefully revealing secret packets!
    hideFade: 0, // smooth 0..1 master visibility of orbiting packets
  });

  const frameState = frameStateRef.current;
  // HMR-safe initialization for newly added ref fields
  if (typeof frameState.portraitSettledElapsed !== 'number') frameState.portraitSettledElapsed = 0;
  if (typeof frameState.hideFade !== 'number') frameState.hideFade = 0;
  if (typeof frameState.activeEdgeSpinDir !== 'number') frameState.activeEdgeSpinDir = 0;
  if (typeof frameState.lastDeltaX !== 'number') frameState.lastDeltaX = 0;
  if (typeof frameState.lastFlickDir !== 'number') frameState.lastFlickDir = 0;
  if (typeof frameState.lastFlickAt !== 'number') frameState.lastFlickAt = 0;

  const now = performance.now();
  const deltaTime = Math.min(0.05, Math.max(0, (now - frameState.lastTime) / 1000));
  frameState.lastTime = now;
  frameState.orbitTime += deltaTime;

  // CRISP ENTRANCE RIGHT AFTER CHIARA'S FACE APPEARS:
  // 1. Wait until Chiara's face has crystallized (scatter >= 0.92)
  // 2. Brief 0.12s breath so the portrait hits first, then bloom secret gift packets swiftly (~0.45s)!
  // 3. When returning to tree (scatter < 0.88), clear swiftly!
  if (introProgress >= 0.92 && scatter >= 0.92) {
    frameState.portraitSettledElapsed += deltaTime;
    const rawMaster = clamp01((frameState.portraitSettledElapsed - 0.12) / 0.42);
    frameState.hideFade = rawMaster;
  } else {
    frameState.portraitSettledElapsed = 0;
    frameState.hideFade = Math.max(0, frameState.hideFade - deltaTime * 6.0);
  }

  const photoVisibility =
    frameState.hideFade * frameState.hideFade * (3 - 2 * frameState.hideFade);
  const photosReady =
    introProgress >= 0.92 && scatter >= 0.92 && frameState.portraitSettledElapsed >= 0.28;

  frameState.activeEdgeSpinDir = 0;

  const isPinchReady = gestureState.hasHand && gestureState.isPinchReady;
  const isPinchOrReady = gestureState.hasHand && (gestureState.isPinchReady || gestureState.isPinching);
  const isOpenPalm = gestureState.hasHand && gestureState.gesture === 'open_palm';

  if (photosReady && !isPhotoOpen) {
    // ONLY slow down the orbit when near a packet/photo AND in pinch-ready / pinch pose!
    // Calm, webcam-friendly open-palm control (no fast motion-blurring flicks required!):
    // gentle horizontal movement + smooth continuous edge-zone glide!
    const shouldSlowForPinch = nearCardForSlowdownRef.current && isPinchOrReady;

    if (isOpenPalm) {
      lastOpenPalmAtRef.current = now;
    }
    const openPalmActive =
      gestureState.hasHand &&
      !isPinchOrReady &&
      gestureState.gesture !== 'fist' &&
      (isOpenPalm || now - lastOpenPalmAtRef.current <= 140);

    if (openPalmActive) {
      const gx = gestureState.deltaX;

      // 1. Gentle Open-Palm Horizontal Glide (works at normal calm hand speed — zero webcam blur!)
      if (Math.abs(gx) > 0.0055 && gx !== frameState.lastDeltaX) {
        const swipeDir = Math.sign(gx);
        const sinceLastFlick = now - frameState.lastFlickAt;
        const isGentleReturnStroke =
          sinceLastFlick < 460 &&
          frameState.lastFlickDir !== 0 &&
          swipeDir === -frameState.lastFlickDir &&
          Math.abs(gx) < 0.011;

        if (!isGentleReturnStroke) {
          const impulse = gx * 22;
          frameState.spinVelocity = Math.max(
            -1.55,
            Math.min(1.55, frameState.spinVelocity + impulse)
          );
          if (Math.abs(gx) >= 0.008) {
            frameState.lastFlickDir = swipeDir;
            frameState.lastFlickAt = now;
          }
        }
      }
      frameState.lastDeltaX = gx;

      // 2. Smooth Continuous Edge-Zone Glide (hold open palm calmly near left/right edge!)
      const cxNorm = gestureState.cursorX;
      if (cxNorm > 0.72) {
        const strength = clamp01((cxNorm - 0.72) / 0.24);
        const targetEdgeSpeed = 0.28 + strength * strength * 0.92;
        frameState.spinVelocity += (targetEdgeSpeed - frameState.spinVelocity) * Math.min(1, deltaTime * 3.4);
        frameState.activeEdgeSpinDir = 1;
      } else if (cxNorm < 0.28) {
        const strength = clamp01((0.28 - cxNorm) / 0.24);
        const targetEdgeSpeed = -(0.28 + strength * strength * 0.92);
        frameState.spinVelocity += (targetEdgeSpeed - frameState.spinVelocity) * Math.min(1, deltaTime * 3.4);
        frameState.activeEdgeSpinDir = -1;
      }
    } else {
      frameState.lastDeltaX = 0;
    }

    // Allow manual mouse/touch drag rotation when no hand is active
    const yawDelta = Math.atan2(
      Math.sin(yaw - frameState.lastYaw),
      Math.cos(yaw - frameState.lastYaw)
    );
    if (!gestureState.hasHand && Math.abs(yawDelta) > 0.004 && Math.abs(yawDelta) < 0.35) {
      frameState.orbitAngle += yawDelta * 0.45;
    }
    frameState.lastYaw = yaw;

    // Smoothly brake orbit ONLY when poised in pinch-ready near a packet/photo; otherwise calm natural orbit!
    const baseOrbitSpeed = shouldSlowForPinch ? 0.015 : 0.16;
    frameState.orbitAngle += (baseOrbitSpeed + frameState.spinVelocity) * deltaTime;

    const dampingRate = shouldSlowForPinch ? 9.5 : frameState.activeEdgeSpinDir !== 0 ? 0.45 : 1.85;
    frameState.spinVelocity *= Math.exp(-deltaTime * dampingRate);
    if (Math.abs(frameState.spinVelocity) < 0.006) frameState.spinVelocity = 0;
  } else {
    frameState.lastDeltaX = 0;
    frameState.lastYaw = yaw;
    frameState.spinVelocity *= Math.exp(-deltaTime * 4);
  }

  const orbitTime = frameState.orbitTime;
  const orbitAngle = frameState.orbitAngle;

  const cursorScreenX = gestureState.cursorX * width;
  const cursorScreenY = gestureState.cursorY * height;

  // Keep live target updated for the 60/120Hz GPU cursor follower
  cursorTargetRef.current = {
    x: cursorScreenX,
    y: cursorScreenY,
    active: gestureState.hasHand,
  };

  useEffect(() => {
    if (!gestureState.hasHand) {
      cursorRenderPosRef.current.initialized = false;
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();

    const tickCursor = (ts: number) => {
      const target = cursorTargetRef.current;
      const el = cursorDomRef.current;
      if (!target.active) return;

      const dt = Math.min(0.05, Math.max(0.004, (ts - lastTs) / 1000));
      lastTs = ts;

      const pos = cursorRenderPosRef.current;
      if (!pos.initialized) {
        pos.x = target.x;
        pos.y = target.y;
        pos.initialized = true;
      } else {
        // Silky, linear 60/120Hz exponential follow (zero CSS transition stutter, zero rubbery jump!)
        const factor = 1 - Math.exp(-dt * 28);
        pos.x += (target.x - pos.x) * factor;
        pos.y += (target.y - pos.y) * factor;
      }

      if (el) {
        el.style.transform = `translate3d(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      }

      rafId = window.requestAnimationFrame(tickCursor);
    };

    rafId = window.requestAnimationFrame(tickCursor);
    return () => window.cancelAnimationFrame(rafId);
  }, [gestureState.hasHand]);

  // Build deterministic, collision-free 3-tier helical 3D orbits (seam-safe wrap-around, zero catch-up!)
  const photoIds = `v4:${photos.map((photo) => photo.id).join('|')}`;
  if (photoIdsRef.current !== photoIds) {
    const metas = new Map<string, OrbitMeta>();
    const count = Math.max(1, photos.length);
    const tierPattern = [-1.0, 1.0, 0.0];
    photos.forEach((photo, index) => {
      const h1 = (((Math.sin(index * 12.9898 + 1.3) * 43758.5453) % 1) + 1) % 1;
      const h2 = (((Math.sin(index * 78.233 + 2.7) * 24634.6345) % 1) + 1) % 1;

      const slotStep = TAU / count;
      // Uniform lock-step angular spacing so packets never overtake or bunch up on each other!
      const baseAngle = index * slotStep + 0.35;

      // Seam-safe alternating 3-tier altitude (top / bottom / middle): ensures even the last card
      // wrapping back to card #0 NEVER shares the same altitude tier!
      let baseTier = tierPattern[index % 3];
      if (index === count - 1 && count % 3 === 1) {
        baseTier = 0.0;
      }
      const tier = baseTier + (h1 - 0.5) * 0.08;
      const radiusMult = 0.95 + h2 * 0.08; // subtle natural depth without hugging edges
      const baseTilt = (h2 - 0.5) * 7; // gentle -3.5°..+3.5° organic tilt

      metas.set(photo.id, {
        baseAngle,
        radiusMult,
        heightTier: tier,
        speedFactor: 1,
        baseTilt,
        phase: index * 1.73 + h1 * TAU,
        entranceDelay: Math.min(0.18, (index / Math.max(1, count)) * 0.18),
        variantIndex: index,
      });
    });
    photoOrbitMetaRef.current = metas;
    separationOffsetRef.current.clear();
    photoIdsRef.current = photoIds;
  }

  // Refined envelope proportions framed closer around Chiara with comfortable breathing room from all 4 screen edges!
  const cardVisualBaseW = width < 640 ? 74 : 88;
  const edgeMarginX = Math.max(cardVisualBaseW * 0.92 + 26, width * 0.068);
  const edgeMarginTop = Math.max(96, height * 0.135);
  const edgeMarginBottom = Math.max(106, height * 0.145);
  const maxSafeRadiusX = Math.max(140, width * 0.5 - edgeMarginX);
  const baseRadiusX = Math.min(maxSafeRadiusX * 0.94, Math.min(width * 0.355, Math.max(162, width * 0.34)));

  const projectedCards = photos.map((photo, index) => {
    const meta = photoOrbitMetaRef.current.get(photo.id)!;
    const theta = meta.baseAngle + orbitAngle;

    // 3D cylindrical coordinates around Chiara's portrait center:
    // nx: -1 (far left) .. 0 (center) .. +1 (far right)
    // nz: +1 (closest in front) .. 0 (flanks) .. -1 (directly behind Chiara!)
    const nx = Math.sin(theta);
    const nz = Math.cos(theta);

    const effRadiusX = Math.min(maxSafeRadiusX, baseRadiusX * meta.radiusMult);
    const rawX = width / 2 + nx * effRadiusX;
    const baseScreenX = Math.max(edgeMarginX, Math.min(width - edgeMarginX, rawX));

    // Wide, balanced 3-tier vertical separation (front/back tilt kept gentle so tiers never cross!)
    const bobY = Math.sin(orbitTime * 0.85 + meta.phase) * 5;
    const rawY =
      height * 0.48 +
      meta.heightTier * height * 0.255 +
      nz * height * 0.045 +
      bobY;
    const baseScreenY = Math.max(edgeMarginTop, Math.min(height - edgeMarginBottom, rawY));

    // Per-card staggered entrance bloom swiftly right after Chiara's portrait appears!
    const cardRawEntrance =
      frameState.portraitSettledElapsed > 0
        ? clamp01((frameState.portraitSettledElapsed - 0.12 - meta.entranceDelay) / 0.36)
        : frameState.hideFade;
    const cardEntrance = cardRawEntrance * cardRawEntrance * (3 - 2 * cardRawEntrance);

    // True 3D perspective scale: delicate behind Chiara (0.62), sleek in front (0.94)
    const depthNorm = (nz + 1) * 0.5; // 0 (back) .. 1 (front)
    const scale = (0.62 + depthNorm * 0.32) * (0.68 + 0.32 * cardEntrance);

    // TRUE 3D OCCLUSION FADE BEHIND CHIARA:
    // Smoothly fades to 0 as a card curves behind Chiara's 3D silhouette (nz < 0.18 & |nx| inside body width)
    // and smoothly reappears as it emerges around the opposite shoulder!
    const behindDepth = clamp01((0.20 - nz) / 0.86);
    const silhouetteMask = clamp01((0.88 - Math.abs(nx)) / 0.50);
    const occlusionOpacity = clamp01(1 - behindDepth * (0.22 + 0.96 * silhouetteMask));

    // Natural 3D orientation tangent to the orbit + subtle entrance spin-in!
    const tilt = meta.baseTilt + Math.sin(orbitTime * 0.55 + meta.phase) * 1.2;
    const yaw3d = -nx * 26 * (nz >= 0 ? 1 : -0.65) + (1 - cardEntrance) * 55;

    const isInteractive = occlusionOpacity >= 0.42 && nz >= -0.22 && cardEntrance >= 0.55;

    return {
      photo,
      index,
      variantIndex: meta.variantIndex,
      proj: { x: baseScreenX, y: baseScreenY, z: nz * 6, scale },
      baseScreenX,
      baseScreenY,
      screenX: baseScreenX,
      screenY: baseScreenY,
      scale,
      tilt,
      yaw3d,
      nz,
      cardEntrance,
      occlusionOpacity,
      isInteractive,
      isNearForSlowdown: false,
      isUnderCursor: false,
      cursorDist: 9999,
    };
  });

  // 100% C1-Continuous Elliptical Anti-Overlap Force + Temporal Exponential Smoothing!
  // Unlike hard-branching axis switches, elliptical radial repulsion + temporal damping NEVER jumps or flashes!
  const targetOffsets = projectedCards.map(() => ({ ox: 0, oy: 0 }));
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < projectedCards.length; i++) {
      const a = projectedCards[i];
      const visA = clamp01((a.occlusionOpacity - 0.18) / 0.48) * a.cardEntrance;
      if (visA <= 0.001) continue;
      const wA = cardVisualBaseW * a.scale;
      const hA = wA * (openedPhotoIds.has(a.photo.id) ? 1.52 : 1.28);

      for (let j = i + 1; j < projectedCards.length; j++) {
        const b = projectedCards[j];
        const visB = clamp01((b.occlusionOpacity - 0.18) / 0.48) * b.cardEntrance;
        if (visB <= 0.001) continue;
        const wB = cardVisualBaseW * b.scale;
        const hB = wB * (openedPhotoIds.has(b.photo.id) ? 1.52 : 1.28);

        const minDx = (wA + wB) * 0.5 + 12;
        const minDy = (hA + hB) * 0.5 + 12;
        const ax = a.baseScreenX + targetOffsets[i].ox;
        const ay = a.baseScreenY + targetOffsets[i].oy;
        const bx = b.baseScreenX + targetOffsets[j].ox;
        const by = b.baseScreenY + targetOffsets[j].oy;

        const dx = bx - ax;
        const dy = by - ay;
        const nxEll = dx / minDx;
        const nyEll = dy / minDy;
        const dist = Math.hypot(nxEll, nyEll);

        if (dist < 1.0) {
          // Smooth continuous unit vector (tie-break gently by deterministic tier order when dist ≈ 0)
          const safeDist = Math.max(0.08, dist);
          const dirX = dist > 0.001 ? nxEll / safeDist : 0;
          const dirY = dist > 0.001 ? nyEll / safeDist : a.index < b.index ? 1 : -1;
          const pairWeight = visA * visB;
          const strength = (1.0 - dist) * pairWeight * 0.54;
          const pushX = dirX * strength * minDx;
          const pushY = dirY * strength * minDy;

          targetOffsets[i].ox -= pushX;
          targetOffsets[i].oy -= pushY;
          targetOffsets[j].ox += pushX;
          targetOffsets[j].oy += pushY;
        }
      }
    }
  }

  // Smoothly damp each card's separation offset over time so every envelope glides like silk with ZERO snaps!
  const offsetSmoothAlpha = 1 - Math.exp(-deltaTime * 8.5);
  for (let i = 0; i < projectedCards.length; i++) {
    const c = projectedCards[i];
    const target = targetOffsets[i];
    const prev = separationOffsetRef.current.get(c.photo.id) ?? { ox: target.ox, oy: target.oy };
    prev.ox += (target.ox - prev.ox) * offsetSmoothAlpha;
    prev.oy += (target.oy - prev.oy) * offsetSmoothAlpha;
    separationOffsetRef.current.set(c.photo.id, prev);

    c.screenX = Math.max(edgeMarginX, Math.min(width - edgeMarginX, c.baseScreenX + prev.ox));
    c.screenY = Math.max(edgeMarginTop, Math.min(height - edgeMarginBottom, c.baseScreenY + prev.oy));
    c.proj.x = c.screenX;
    c.proj.y = c.screenY;

    const cardWidth = cardVisualBaseW * c.scale;
    const cardHeight = cardWidth * (openedPhotoIds.has(c.photo.id) ? 1.52 : 1.28);
    const dxCursor = Math.abs(c.screenX - cursorScreenX);
    const dyCursor = Math.abs(c.screenY - cursorScreenY);
    c.cursorDist = Math.hypot(dxCursor, dyCursor);
    c.isNearForSlowdown =
      c.isInteractive &&
      dxCursor <= Math.max(cardWidth * 1.25, 86) &&
      dyCursor <= Math.max(cardHeight * 0.95, 92);
    c.isUnderCursor =
      c.isInteractive &&
      dxCursor <= Math.max(cardWidth * 0.92, 62) &&
      dyCursor <= Math.max(cardHeight * 0.78, 72);
  }
  projectedCards.sort((a, b) => a.nz - b.nz);

  const photoUnderCursorCard =
    projectedCards
      .filter((card) => card.isUnderCursor)
      // Prefer the closest front-most card when two overlap slightly
      .sort((a, b) => b.nz - a.nz || a.cursorDist - b.cursorDist)[0] ?? null;
  const photoUnderCursor = photoUnderCursorCard?.photo ?? null;
  nearCardForSlowdownRef.current = projectedCards.some((card) => card.isNearForSlowdown);

  // Magnetic sticky lock: remember the last hovered card for 260ms so a slight downward hand jerk
  // at the exact instant of snapping your fingers NEVER drops the target!
  if (photoUnderCursorCard && photosReady && !isPhotoOpen) {
    lastHoveredCardRef.current = {
      photo: photoUnderCursorCard.photo,
      screenX: photoUnderCursorCard.screenX,
      screenY: photoUnderCursorCard.screenY,
      z: photoUnderCursorCard.proj.z,
      scale: photoUnderCursorCard.scale,
      tilt: photoUnderCursorCard.tilt,
      yaw3d: photoUnderCursorCard.yaw3d,
      variantIndex: photoUnderCursorCard.variantIndex,
      seenAt: now,
    };
  }

  const selectedCard = projectedCards.find((card) => card.photo.id === selectedPhotoId);

  // Track exact moment a photo finishes flying back so handoff has ZERO opacity flash + gentle dynamic settle!
  if (prevOpenPhotoIdRef.current && !isPhotoOpen) {
    landedPhotoRef.current = { id: prevOpenPhotoIdRef.current, landedAt: now };
  }
  prevOpenPhotoIdRef.current = isPhotoOpen ? selectedPhotoId : undefined;

  useEffect(() => {
    if (!isPhotoOpen || !selectedPhotoId) return;
    const origin = getPhotoOrigin(
      photoCardElementsRef.current.get(selectedPhotoId),
      selectedCard?.screenX ?? width / 2,
      selectedCard?.screenY ?? height / 2,
      selectedCard?.proj.z ?? 0,
      selectedCard?.scale ?? 1,
      selectedCard?.tilt ?? 0,
      selectedCard?.yaw3d ?? 0,
      cardVisualBaseW * (selectedCard?.scale ?? 1)
    );
    if (origin) onPhotoOriginUpdate(selectedPhotoId, origin);
  }, [
    isPhotoOpen,
    selectedPhotoId,
    orbitTime,
    width,
    height,
    cardVisualBaseW,
    selectedCard?.screenX,
    selectedCard?.screenY,
    selectedCard?.proj.z,
    selectedCard?.scale,
    selectedCard?.tilt,
    selectedCard?.yaw3d,
    onPhotoOriginUpdate,
  ]);

  // A pinch selects the visible Polaroid under the cursor or flies the open one back.
  useEffect(() => {
    const isPinching =
      gestureState.hasHand &&
      gestureState.gesture === 'pinch' &&
      gestureState.isPinching;

    if (!gestureState.hasHand) {
      pinchOpenDistanceRef.current = null;
      wasPinchingRef.current = false;
      return;
    }

    if (
      !isPinching &&
      gestureState.gesture !== 'fist' &&
      gestureState.pinchDistance > 0.22
    ) {
      pinchOpenDistanceRef.current = Math.max(
        pinchOpenDistanceRef.current ?? 0,
        gestureState.pinchDistance
      );
    }

    const risingEdgePinch = isPinching && !wasPinchingRef.current;
    wasPinchingRef.current = isPinching;

    const closedWithMotion =
      risingEdgePinch ||
      (isPinching &&
        pinchOpenDistanceRef.current !== null &&
        pinchOpenDistanceRef.current - gestureState.pinchDistance >=
        Math.max(0.035, pinchOpenDistanceRef.current * 0.07));

    const nowMs = performance.now();
    const cooldownElapsed = nowMs - lastPinchTriggerAtRef.current >= 340;

    if (closedWithMotion && cooldownElapsed) {
      if (isPhotoOpen) {
        pinchOpenDistanceRef.current = null;
        lastPinchTriggerAtRef.current = nowMs;
        if (onPinchWhilePhotoOpen) {
          onPinchWhilePhotoOpen(gestureState.cursorX);
        } else {
          chimeAudio.playChime(784, 0.12);
          onRequestClosePhoto();
        }
        return;
      }
      if (!photosReady || width <= 0 || height <= 0 || photos.length === 0) return;

      // Use currently hovered card, or fall back to the card hovered within the last 260ms
      // so a slight downward hand jerk on the exact pinch frame NEVER drops the selection!
      const sticky =
        lastHoveredCardRef.current && nowMs - lastHoveredCardRef.current.seenAt <= 260
          ? lastHoveredCardRef.current
          : null;
      const targetPhoto = photoUnderCursor ?? sticky?.photo ?? null;
      if (!targetPhoto) return;

      const targetX = photoUnderCursorCard?.screenX ?? sticky!.screenX;
      const targetY = photoUnderCursorCard?.screenY ?? sticky!.screenY;
      const targetZ = photoUnderCursorCard?.proj.z ?? sticky!.z;
      const targetScale = photoUnderCursorCard?.scale ?? sticky!.scale;
      const targetTilt = photoUnderCursorCard?.tilt ?? sticky!.tilt;
      const targetYaw = photoUnderCursorCard?.yaw3d ?? sticky!.yaw3d;
      const targetVariant = photoUnderCursorCard?.variantIndex ?? sticky!.variantIndex;

      pinchOpenDistanceRef.current = null;
      lastHoveredCardRef.current = null;
      lastPinchTriggerAtRef.current = nowMs;
      chimeAudio.playChime(1046.5, 0.15);
      onSelectPhoto(
        targetPhoto,
        getPhotoOrigin(
          photoCardElementsRef.current.get(targetPhoto.id),
          targetX,
          targetY,
          targetZ,
          targetScale,
          targetTilt,
          targetYaw,
          cardVisualBaseW * targetScale
        ),
        targetVariant
      );
    }
  }, [
    width,
    height,
    photosReady,
    scatter,
    gestureState.hasHand,
    gestureState.gesture,
    gestureState.isPinching,
    gestureState.pinchDistance,
    gestureState.cursorX,
    gestureState.cursorY,
    photoUnderCursor?.id,
    photoUnderCursorCard,
    cardVisualBaseW,
    onSelectPhoto,
    photos,
    isPhotoOpen,
    onRequestClosePhoto,
    onPinchWhilePhotoOpen,
  ]);

  if (width === 0 || height === 0) return null;

  const isHoveringAnyPhoto = Boolean(photosReady && !isPhotoOpen && photoUnderCursor);
  const starrySkyOpacity = introProgress < 1 ? 0 : clamp01(photoVisibility);

  return (
    <div
      className="absolute inset-0 pointer-events-none overflow-hidden select-none"
      style={{ perspective: '1200px' }}
    >
      {/* CHRISTMAS STARRY SKY (圣诞星空): Soft festive nebulae + twinkling Christmas stars + live 3D constellation lines! */}
      {starrySkyOpacity > 0.01 && (
        <div
          className="pointer-events-none absolute inset-0 z-[8]"
          style={{ opacity: Number(starrySkyOpacity.toFixed(3)), willChange: 'opacity' }}
        >
          {/* Soft Christmas-colored starry nebulae framing the portrait (crimson, pine emerald & champagne gold) */}
          <div
            className="absolute -left-[8%] top-[2%] h-[58%] w-[46%] rounded-full blur-3xl"
            style={{
              background:
                'radial-gradient(circle, rgba(190, 18, 60, 0.22) 0%, rgba(159, 18, 57, 0.08) 46%, rgba(0, 0, 0, 0) 74%)',
            }}
          />
          <div
            className="absolute -right-[8%] bottom-[4%] h-[58%] w-[46%] rounded-full blur-3xl"
            style={{
              background:
                'radial-gradient(circle, rgba(5, 150, 105, 0.20) 0%, rgba(4, 120, 87, 0.07) 46%, rgba(0, 0, 0, 0) 74%)',
            }}
          />
          <div
            className="absolute left-[22%] -top-[10%] h-[42%] w-[56%] rounded-full blur-3xl"
            style={{
              background:
                'radial-gradient(circle, rgba(251, 191, 36, 0.14) 0%, rgba(245, 158, 11, 0.04) 52%, rgba(0, 0, 0, 0) 78%)',
            }}
          />

          {/* Twinkling Christmas Starfield (gold, snow-white, ruby & pine emerald stars) */}
          {CHRISTMAS_STARS.map((star, idx) =>
            star.isFourPoint ? (
              <span
                key={`xstar-${idx}`}
                className="absolute leading-none animate-christmas-star"
                style={{
                  left: `${star.xPct.toFixed(2)}%`,
                  top: `${star.yPct.toFixed(2)}%`,
                  fontSize: `${star.size}px`,
                  color: star.color,
                  textShadow: `0 0 10px ${star.glow}, 0 0 18px ${star.glow}`,
                  animationDuration: `${star.durationSec.toFixed(2)}s`,
                  animationDelay: `${star.delaySec.toFixed(2)}s`,
                }}
              >
                ✦
              </span>
            ) : (
              <span
                key={`xstar-${idx}`}
                className="absolute rounded-full animate-christmas-star"
                style={{
                  left: `${star.xPct.toFixed(2)}%`,
                  top: `${star.yPct.toFixed(2)}%`,
                  width: `${star.size.toFixed(1)}px`,
                  height: `${star.size.toFixed(1)}px`,
                  backgroundColor: star.color,
                  boxShadow: `0 0 8px ${star.glow}, 0 0 14px ${star.glow}`,
                  animationDuration: `${star.durationSec.toFixed(2)}s`,
                  animationDelay: `${star.delaySec.toFixed(2)}s`,
                }}
              />
            )
          )}
        </div>
      )}

      {/* Subtle Golden Edge Indicator when holding open palm at far left/right edge */}
      {photosReady && !isPhotoOpen && frameState.activeEdgeSpinDir !== 0 && (
        <div
          className={`pointer-events-none absolute top-1/2 -translate-y-1/2 z-30 flex items-center gap-1 rounded-full border border-amber-200/30 bg-black/40 px-2.5 py-1 text-amber-200/85 backdrop-blur-sm shadow-[0_0_18px_rgba(251,191,36,0.28)] transition-opacity duration-200 ${
            frameState.activeEdgeSpinDir < 0 ? 'left-4' : 'right-4'
          }`}
        >
          <span className="text-sm font-light tracking-widest">
            {frameState.activeEdgeSpinDir < 0 ? '‹‹' : '››'}
          </span>
        </div>
      )}

      {/* Borderless Luxury Glowing SVG Hand Cursor (Pure 60/120Hz GPU RAF follower — zero stutter!) */}
      {gestureState.hasHand && (
        <div
          ref={cursorDomRef}
          className="absolute left-0 top-0 pointer-events-none z-40"
          style={{
            transform: `translate3d(${(cursorRenderPosRef.current.initialized ? cursorRenderPosRef.current.x : cursorScreenX).toFixed(1)}px, ${(cursorRenderPosRef.current.initialized ? cursorRenderPosRef.current.y : cursorScreenY).toFixed(1)}px, 0) translate(-50%, -50%)`,
            willChange: 'transform',
          }}
        >
          <div
            className={`relative flex items-center justify-center transition-transform duration-150 ${
              gestureState.isPinching
                ? 'scale-[1.15]'
                : isPinchReady || isHoveringAnyPhoto
                  ? 'scale-[1.08]'
                  : 'scale-100'
            }`}
            style={{
              filter: gestureState.isPinching
                ? 'drop-shadow(0 0 13px rgba(254, 240, 138, 0.98)) drop-shadow(0 2px 6px rgba(0, 0, 0, 0.72))'
                : isPinchReady
                  ? 'drop-shadow(0 0 11px rgba(251, 191, 36, 0.92)) drop-shadow(0 2px 6px rgba(0, 0, 0, 0.68))'
                  : isHoveringAnyPhoto
                    ? 'drop-shadow(0 0 9px rgba(251, 191, 36, 0.78)) drop-shadow(0 2px 6px rgba(0, 0, 0, 0.65))'
                    : 'drop-shadow(0 0 8px rgba(255, 255, 255, 0.55)) drop-shadow(0 2px 5px rgba(0, 0, 0, 0.65))',
            }}
            role="img"
            aria-label={
              gestureState.isPinching
                ? 'Pizzico attivo'
                : isPinchReady
                  ? 'Pronto a pizzicare'
                  : gestureState.gesture === 'fist'
                    ? 'Pugno chiuso'
                    : 'Mano aperta'
            }
          >
            {gestureState.isPinching ? (
              <svg width="38" height="38" viewBox="0 0 38 38" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="15" cy="12" r="5.5" fill="url(#pinchGlow)" />
                <path
                  d="M15 5.5L16 10.5L21 12L16 13.5L15 18.5L14 13.5L9 12L14 10.5L15 5.5Z"
                  fill="#FFFBEB"
                />
                <path
                  d="M16.5 13.5C18 11.2 21.2 10.8 22.8 12.6C24.1 14 23.8 16.5 22.5 18.2L25.2 16.8C26.7 16.1 28.4 16.9 28.8 18.5C29.2 20 28.2 21.5 26.8 22.1L28.5 21.7C29.8 21.5 31 22.5 31 23.9C31 25.1 30.1 26.2 28.9 26.5L25.4 27.6C22.4 28.6 19.1 28.4 16.5 26.9L12.4 24.4C10.8 23.4 10.5 21.2 11.7 19.7C12.7 18.4 14.5 18.2 15.8 19.1L17.4 20.1L14.5 16.3C13.7 15.2 14.2 13.6 15.5 13.3C15.9 13.2 16.2 13.3 16.5 13.5Z"
                  fill="url(#handGoldFill)"
                  stroke="#FEF3C7"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <defs>
                  <radialGradient id="pinchGlow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(15 12) rotate(90) scale(6)">
                    <stop stopColor="#FFFFFF" />
                    <stop offset="0.5" stopColor="#FDE047" stopOpacity="0.8" />
                    <stop offset="1" stopColor="#F59E0B" stopOpacity="0" />
                  </radialGradient>
                  <linearGradient id="handGoldFill" x1="11" y1="11" x2="30" y2="29" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#FFFBEB" />
                    <stop offset="0.55" stopColor="#FDE68A" />
                    <stop offset="1" stopColor="#D97706" />
                  </linearGradient>
                </defs>
              </svg>
            ) : isPinchReady ? (
              <svg width="38" height="38" viewBox="0 0 38 38" fill="none" xmlns="http://www.w3.org/2000/svg">
                {/* Poised golden target spark between open thumb & index fingertips (ready to snap!) */}
                <circle cx="11.5" cy="14" r="2.2" fill="#FEF08A" opacity="0.95" />
                <path
                  d="M11.5 9.8V11.2M11.5 16.8V18.2M7.3 14H8.7M14.3 14H15.7"
                  stroke="#FDE047"
                  strokeWidth="1.35"
                  strokeLinecap="round"
                  opacity="0.85"
                />
                {/* Open pinch C-shape hand: arched index above, poised thumb below */}
                <path
                  d="M13 10.2C14.8 8.3 18.2 8.2 20.4 10.1L23.2 12.6C24.2 11.7 25.8 11.8 26.8 12.8C27.6 13.7 27.6 15 27 16C28.2 15.6 29.6 16.3 30 17.6C30.4 18.8 29.8 20.1 28.7 20.7C29.7 21 30.4 22 30.3 23.1C30.2 24.3 29.3 25.3 28.1 25.6L24.4 26.8C21.5 27.7 18.3 27.3 15.8 25.6L11.4 22.5C10.1 21.6 9.9 19.7 10.9 18.5C11.9 17.4 13.6 17.3 14.8 18.2L17.4 20.1C18.2 20.7 19.3 20.5 19.8 19.7C20.3 18.9 20.1 17.8 19.3 17.2L15.1 14C13.6 12.9 11.8 11.4 13 10.2Z"
                  fill="rgba(253, 224, 71, 0.28)"
                  stroke="#FDE68A"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            ) : gestureState.gesture === 'fist' ? (
              <svg width="34" height="34" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path
                  d="M11 16.5V13.5C11 12.1 12.1 11 13.5 11C14.9 11 16 12.1 16 13.5V15M16 14V12C16 10.6 17.1 9.5 18.5 9.5C19.9 9.5 21 10.6 21 12V15M21 14V12.8C21 11.4 22.1 10.3 23.5 10.3C24.9 10.3 26 11.4 26 12.8V16.5M26 15.5C26 14.3 27 13.3 28.2 13.3C29.4 13.3 30.4 14.3 30.4 15.5V21C30.4 25.5 26.8 29 22.2 29H16.8C12.8 29 9.6 26.2 9.2 22.3L8.8 18.5C8.6 16.9 9.8 15.5 11.4 15.5H15.5C17.2 15.5 18.5 16.8 18.5 18.5C18.5 19.6 17.6 20.5 16.5 20.5H13.5"
                  fill="rgba(255, 251, 235, 0.22)"
                  stroke="#FDE68A"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            ) : (
              <svg width="36" height="36" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path
                  d="M14.2 18.5V8.8C14.2 7.5 15.2 6.5 16.4 6.5C17.6 6.5 18.6 7.5 18.6 8.8V16.2M18.6 15.2V7.2C18.6 6 19.6 5 20.8 5C22 5 23 6 23 7.2V16.2M23 15.6V9.2C23 8 24 7 25.2 7C26.4 7 27.4 8 27.4 9.2V17.6M27.4 16.8V12.6C27.4 11.5 28.3 10.6 29.4 10.6C30.5 10.6 31.4 11.5 31.4 12.6V21.2C31.4 26.6 27.2 30.8 21.8 30.8H17.4C14.2 30.8 11.2 29.1 9.5 26.4L6.2 21.1C5.4 19.9 5.8 18.2 7 17.4C8.2 16.7 9.8 17 10.6 18.1L14.2 22.4V18.5Z"
                  fill={isHoveringAnyPhoto ? 'rgba(253, 230, 138, 0.28)' : 'rgba(255, 255, 255, 0.16)'}
                  stroke={isHoveringAnyPhoto ? '#FDE68A' : '#F8FAFC'}
                  strokeWidth="1.65"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </div>
        </div>
      )}

      {/* 3D Orbiting Secret Gift Packets (unopened) & Revealed Miniature Polaroids (opened) around Chiara */}
      {(photoVisibility > 0.001 || isPhotoOpen || isPhotoClosing) &&
        projectedCards.map(
          ({
            photo,
            variantIndex,
            proj,
            screenX,
            screenY,
            scale: baseScale,
            tilt,
            yaw3d,
            nz,
            cardEntrance,
            occlusionOpacity,
            isInteractive,
            isUnderCursor,
          }) => {
            const isSelectedPhotoOpen = isPhotoOpen && photo.id === selectedPhotoId;
            const opacity =
              introProgress < 1
                ? 0
                : isSelectedPhotoOpen
                  ? 0
                  : cardEntrance * occlusionOpacity;

            // Skip painting fully occluded or not-yet-entered cards (zero wasted GPU blur/paint!)
            if (opacity <= 0.015 && !isSelectedPhotoOpen) {
              return null;
            }

            const isOpened = openedPhotoIds.has(photo.id);
            const slideCount = photo.slides && photo.slides.length > 1 ? photo.slides.length : 1;
            const isSpecialPacket = Boolean(photo.cinemaTitle?.trim());
            const giftStyle = getSecretGiftStyle(variantIndex);
            const isHoveredByHand =
              gestureState.hasHand &&
              isUnderCursor &&
              photoUnderCursor?.id === photo.id &&
              photosReady &&
              !isPhotoOpen;
            const activeScale = isHoveredByHand ? baseScale * 1.16 : baseScale;
            const activeTilt = isHoveredByHand ? 0 : tilt;
            const activeYaw = isHoveredByHand ? 0 : yaw3d;

            // Zero-flash seamless handoff + dynamic landing momentum ripple when a Polaroid flies back home!
            const landedInfo = landedPhotoRef.current;
            const landedAgeMs =
              landedInfo && landedInfo.id === photo.id ? now - landedInfo.landedAt : 9999;
            const justLanded = landedAgeMs < 650;
            const landingRipple = justLanded
              ? Math.exp(-landedAgeMs / 240) * Math.sin((landedAgeMs / 1000) * 14)
              : 0;
            const finalTilt = activeTilt + landingRipple * 4.5;
            const finalScale = activeScale * (1 + Math.max(0, landingRipple) * 0.045);

            // Real 3D z-index layered by depth around Chiara
            const zIndex = isHoveredByHand ? 35 : Math.round(20 + nz * 10);

            return (
              <div
                key={photo.id}
                onClick={(event) => {
                  if (!isInteractive) return;
                  chimeAudio.playChime(1046.5, 0.15);
                  onSelectPhoto(
                    photo,
                    getPhotoOrigin(
                      event.currentTarget,
                      screenX,
                      screenY,
                      proj.z,
                      activeScale,
                      activeTilt,
                      activeYaw,
                      cardVisualBaseW * activeScale
                    ),
                    variantIndex
                  );
                }}
                ref={(element) => {
                  if (element) photoCardElementsRef.current.set(photo.id, element);
                  else photoCardElementsRef.current.delete(photo.id);
                }}
                className="absolute cursor-pointer group"
                style={{
                  left: `${screenX.toFixed(1)}px`,
                  top: `${screenY.toFixed(1)}px`,
                  zIndex,
                  transform: `translate3d(-50%, -50%, 0) rotateY(${activeYaw.toFixed(
                    1
                  )}deg) rotateZ(${finalTilt.toFixed(2)}deg) scale(${finalScale.toFixed(3)})`,
                  opacity: Number(opacity.toFixed(3)),
                  // Keep orbital movement crisp & immediate (no laggy CSS transition fighting live 3D orbit!)
                  transition: 'none',
                  pointerEvents: photosReady && isInteractive && !isSelectedPhotoOpen ? 'auto' : 'none',
                  transformStyle: 'preserve-3d',
                  willChange: 'transform, opacity',
                }}
              >
                <StarryChristmasEnvelope
                  style={giftStyle}
                  isOpened={isOpened}
                  isSpecial={isSpecialPacket}
                  isHovered={isHoveredByHand}
                  photoUrl={photo.url}
                  slideCount={slideCount}
                />
              </div>
            );
          }
        )}
    </div>
  );
});
