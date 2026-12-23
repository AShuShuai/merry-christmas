import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MemoryPhoto, MemoryPhotoSlide, PhotoTransitionOrigin } from '../types';
import { getSecretGiftStyle } from '../config/giftStyles';
import {
  getPreloadedPhotoSrc,
  isPhotoPreloaded,
  preloadPhotosImmediately,
} from '../utils/photoPreloader';
import {
  OpenedEnvelopeBackSvg,
  OpenedEnvelopeFrontPocketSvg,
  UnboxingEnvelopeFlapSvg,
  UnboxingEnvelopePocketSvg,
} from './StarryChristmasEnvelope';

interface Props {
  photo: MemoryPhoto | null;
  origin?: PhotoTransitionOrigin;
  getCurrentOrigin: () => PhotoTransitionOrigin | undefined;
  closeRequest: number;
  navRequest?: { dir: -1 | 1; seq: number };
  hasHand?: boolean;
  handCursorX?: number;
  isFirstOpen?: boolean;
  packetVariant?: number;
  onCloseStart: () => void;
  onClose: () => void;
}

const OPEN_DURATION_MS = 920;
const UNBOX_DURATION_MS = 1680;
const CLOSE_DURATION_MS = 960;

// Precomputed 16 radial firework star sparks bursting out of the unwrapped secret gift box!
const UNBOX_SPARKS = Array.from({ length: 16 }, (_, i) => {
  const angle = -Math.PI + (i / 15) * Math.PI * 1.15 - Math.PI * 0.075 + ((i % 3) - 1) * 0.14;
  const dist = 135 + (i % 4) * 48;
  const size = 9 + (i % 3) * 5;
  const spin = (i % 2 === 0 ? 1 : -1) * (140 + (i % 4) * 55);
  return {
    dx: Math.cos(angle) * dist,
    dy: Math.sin(angle) * dist - 42,
    size,
    spin,
    delay: (i % 5) * 0.025,
    gold: i % 3 !== 0,
  };
});

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

// Silky elastic spring ease-out for arrival (smooth gentle cushion settle)
function easeOutElasticSoft(t: number): number {
  const c1 = 1.05;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

// Smooth quartic deceleration for natural 720° (2x360°) 3D spin-flip on open
function easeOutQuart(t: number): number {
  return 1 - Math.pow(1 - t, 4);
}

// Smooth continuous ease-in-out for reverse 720° flight & pixel-perfect docking on close
function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function getPolaroidShowcaseDimensions(
  hasCaption: boolean,
  hasCinemaTitle: boolean = false,
  hasCinemaSubtitle: boolean = false
): { width: number; height: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const maxW = Math.min(hasCinemaTitle ? 510 : 540, vw - 40);
  const topReserve = hasCinemaSubtitle ? 156 : hasCinemaTitle ? 128 : 56;
  const maxH = Math.min(hasCinemaSubtitle ? 555 : hasCinemaTitle ? 585 : 680, vh - topReserve);
  const chinHeight = hasCaption ? (vw < 640 ? 108 : 118) : 14;
  let width = maxW;
  let height = Math.round((width - 28) * 0.92 + chinHeight + 28);
  if (height > maxH) {
    height = maxH;
    width = Math.max(260, Math.round((height - chinHeight - 28) / 0.92 + 28));
  }
  return { width: Math.max(260, width), height: Math.max(260, height) };
}

export const PhotoLightbox: React.FC<Props> = ({
  photo,
  origin,
  getCurrentOrigin,
  closeRequest,
  navRequest,
  hasHand = false,
  handCursorX = 0.5,
  isFirstOpen = false,
  packetVariant = 0,
  onCloseStart,
  onClose,
}) => {
  const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const openDuration = prefersReducedMotion
    ? 1
    : isFirstOpen
      ? UNBOX_DURATION_MS
      : OPEN_DURATION_MS;
  const closeDuration = prefersReducedMotion ? 1 : CLOSE_DURATION_MS;

  // Build normalized slide deck for this packet (supports 1 photo OR N photos inside the same gift!)
  const slides: MemoryPhotoSlide[] = useMemo(() => {
    if (!photo) return [];
    if (photo.slides && photo.slides.length > 0) {
      return photo.slides.map((s) => ({
        url: s.url,
        title: s.title !== undefined ? s.title : photo.title,
        subtitle: s.subtitle !== undefined ? s.subtitle : photo.subtitle,
        author: s.author !== undefined ? s.author : photo.author,
      }));
    }
    return [
      {
        url: photo.url,
        title: photo.title,
        subtitle: photo.subtitle,
        author: photo.author,
      },
    ];
  }, [photo]);

  const isMultiPhoto = slides.length > 1;
  const [activeIndex, setActiveIndex] = useState(0);
  const [slideAnimKey, setSlideAnimKey] = useState(0);
  const [outgoingSlide, setOutgoingSlide] = useState<{
    slide: MemoryPhotoSlide;
    slideIndex: number;
    dir: -1 | 1;
    key: number;
  } | null>(null);
  const outgoingTimerRef = useRef<number | null>(null);
  const frontFaceRef = useRef<HTMLDivElement | null>(null);
  const frontFaceAnimRef = useRef<Animation | null>(null);
  const activeIndexRef = useRef(0);
  activeIndexRef.current = activeIndex;
  const currentSlide = slides[Math.min(activeIndex, Math.max(0, slides.length - 1))];
  const isFirstSlide = activeIndex <= 0;
  const isLastSlide = isMultiPhoto && activeIndex >= slides.length - 1;

  const hasAnyCaptionInDeck = useMemo(
    () =>
      slides.some((s) => Boolean(s.title?.trim() || s.subtitle?.trim() || s.author?.trim())),
    [slides]
  );
  const hasCurrentCaption = Boolean(
    currentSlide &&
      (currentSlide.title?.trim() || currentSlide.subtitle?.trim() || currentSlide.author?.trim())
  );

  const cinemaTitle = photo?.cinemaTitle?.trim() || '';
  const cinemaSubtitle = photo?.cinemaSubtitle?.trim() || '';
  const hasCinemaTitle = Boolean(cinemaTitle);
  const hasCinemaSubtitle = Boolean(hasCinemaTitle && cinemaSubtitle);
  const hasCinemaTitleRef = useRef(hasCinemaTitle);
  hasCinemaTitleRef.current = hasCinemaTitle;
  const hasCinemaSubtitleRef = useRef(hasCinemaSubtitle);
  hasCinemaSubtitleRef.current = hasCinemaSubtitle;
  const isCinemaCjk = useMemo(() => /[\u4e00-\u9fff]/.test(cinemaTitle), [cinemaTitle]);
  const cinemaWords = useMemo(() => {
    if (!cinemaTitle) return [];
    // Split CJK titles character-by-character while keeping emojis/Latin tokens intact!
    if (/[\u4e00-\u9fff]/.test(cinemaTitle)) {
      return cinemaTitle.match(/[\u4e00-\u9fff]|[^\s\u4e00-\u9fff]+/gu) ?? [cinemaTitle];
    }
    return cinemaTitle.split(/\s+/);
  }, [cinemaTitle]);
  const [cinemaPhase, setCinemaPhase] = useState<'none' | 'intro' | 'docked'>('none');
  const cinemaTimersRef = useRef<number[]>([]);
  const cardAnimStartedRef = useRef(false);

  const clearCinemaTimers = useCallback(() => {
    cinemaTimersRef.current.forEach((id) => window.clearTimeout(id));
    cinemaTimersRef.current = [];
  }, []);

  const [dims, setDims] = useState<{ width: number; height: number }>(() =>
    getPolaroidShowcaseDimensions(hasAnyCaptionInDeck || isMultiPhoto, hasCinemaTitle, hasCinemaSubtitle)
  );
  const [isPresented, setIsPresented] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [loadedUrls, setLoadedUrls] = useState<Record<string, boolean>>({});
  const handleSlideImageLoaded = useCallback((url: string) => {
    setLoadedUrls((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
  }, []);

  const backdropRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const sheenRef = useRef<HTMLDivElement | null>(null);
  const captionRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  // First-time Secret Gift Unboxing GPU refs (zero React re-renders during 60fps animation!)
  const giftBoxRef = useRef<HTMLDivElement | null>(null);
  const giftLidRef = useRef<HTMLDivElement | null>(null);
  const giftFlashRef = useRef<HTMLDivElement | null>(null);
  const sparkRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const fanfarePlayedRef = useRef(false);

  // Seamless Close Envelope Tuck-In GPU refs (Polaroid slides right into the starry pocket before flying home!)
  const closeEnvBackRef = useRef<HTMLDivElement | null>(null);
  const closeEnvCoverRef = useRef<HTMLDivElement | null>(null);
  const closeEnvFrontRef = useRef<HTMLDivElement | null>(null);

  const animFrameRef = useRef<number | null>(null);
  const closeStartedRef = useRef(false);
  const lastCloseRequestRef = useRef(closeRequest);
  const lastNavSeqRef = useRef(navRequest?.seq ?? 0);
  const handleCloseRef = useRef<() => void>(() => {});
  const pointerSwipeStartXRef = useRef<number | null>(null);
  const dimsRef = useRef(dims);
  dimsRef.current = dims;

  // Store the live idle floating state so closing begins smoothly from the EXACT current float pose!
  const idleOffsetRef = useRef({ dy: 0, rotZ: 0, rotY: 0 });

  // Reset active slide to 0 & preload all slides in this packet for instant zero-flicker flipping!
  useEffect(() => {
    if (outgoingTimerRef.current !== null) {
      window.clearTimeout(outgoingTimerRef.current);
      outgoingTimerRef.current = null;
    }
    frontFaceAnimRef.current?.cancel();
    frontFaceAnimRef.current = null;
    setActiveIndex(0);
    setSlideAnimKey(0);
    setOutgoingSlide(null);
    preloadPhotosImmediately(slides.map((s) => s.url));
    return () => {
      if (outgoingTimerRef.current !== null) {
        window.clearTimeout(outgoingTimerRef.current);
        outgoingTimerRef.current = null;
      }
      frontFaceAnimRef.current?.cancel();
      frontFaceAnimRef.current = null;
    };
  }, [photo?.id, slides]);

  const triggerSlideTransition = useCallback(
    (fromIdx: number, toIdx: number, dir: -1 | 1) => {
      const prevSlide = slides[fromIdx];
      if (outgoingTimerRef.current !== null) {
        window.clearTimeout(outgoingTimerRef.current);
      }
      if (prevSlide && !prefersReducedMotion) {
        setOutgoingSlide({
          slide: prevSlide,
          slideIndex: fromIdx,
          dir,
          key: Date.now() + Math.random(),
        });
        outgoingTimerRef.current = window.setTimeout(() => {
          outgoingTimerRef.current = null;
          setOutgoingSlide(null);
        }, 530);
      }
      setActiveIndex(toIdx);
      setSlideAnimKey((k) => k + 1);

      // Physical 3D Polaroid deck motion on the ENTIRE card (zero inner cropping!)
      if (!prefersReducedMotion && frontFaceRef.current?.animate) {
        frontFaceAnimRef.current?.cancel();
        const keyframes: Keyframe[] =
          dir === 1
            ? [
                {
                  transform: 'translate3d(10px, 6px, -22px) rotateZ(2.6deg) scale(0.945)',
                  opacity: 0.82,
                },
                {
                  transform: 'translate3d(0px, 0px, 0px) rotateZ(0deg) scale(1)',
                  opacity: 1,
                },
              ]
            : [
                {
                  transform: 'translate3d(-58%, -6%, 36px) rotateY(-20deg) rotateZ(-9deg) scale(0.9)',
                  opacity: 0,
                },
                {
                  transform: 'translate3d(0px, 0px, 0px) rotateY(0deg) rotateZ(0deg) scale(1)',
                  opacity: 1,
                },
              ];
        frontFaceAnimRef.current = frontFaceRef.current.animate(keyframes, {
          duration: 500,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        });
      }
    },
    [slides, prefersReducedMotion]
  );

  const stepSlide = useCallback(
    (delta: -1 | 1) => {
      if (slides.length <= 1 || !cardAnimStartedRef.current) return;
      const cur = activeIndexRef.current;
      if (delta === 1 && cur >= slides.length - 1) {
        // Advancing past the final slide automatically closes the gift packet back into the orbit!
        handleCloseRef.current();
        return;
      }
      if (delta === -1 && cur <= 0) {
        return;
      }
      const next = Math.max(0, Math.min(slides.length - 1, cur + delta));
      triggerSlideTransition(cur, next, delta);
    },
    [slides.length, triggerSlideTransition]
  );

  const jumpToSlide = useCallback(
    (index: number) => {
      if (index === activeIndex || index < 0 || index >= slides.length) return;
      triggerSlideTransition(activeIndex, index, index > activeIndex ? 1 : -1);
    },
    [activeIndex, slides.length, triggerSlideTransition]
  );

  // Respond to hand-tracking left/right pinch navigation inside multi-photo packets
  useEffect(() => {
    if (!navRequest || navRequest.seq === lastNavSeqRef.current) return;
    lastNavSeqRef.current = navRequest.seq;
    if (photo && isMultiPhoto && !isClosing) {
      stepSlide(navRequest.dir);
    }
  }, [navRequest, photo, isMultiPhoto, isClosing, stepSlide]);

  useEffect(() => {
    const updateDims = () =>
      setDims(
        getPolaroidShowcaseDimensions(hasAnyCaptionInDeck || isMultiPhoto, hasCinemaTitle, hasCinemaSubtitle)
      );
    updateDims();
    window.addEventListener('resize', updateDims);
    return () => window.removeEventListener('resize', updateDims);
  }, [hasAnyCaptionInDeck, isMultiPhoto, hasCinemaTitle, hasCinemaSubtitle]);

  // Standard direct 720° 3D Polaroid flip (used for already-opened photos AND all close flights!)
  const applyPolaroidTransform = useCallback(
    (
      originRect: PhotoTransitionOrigin | undefined,
      posProgress: number,
      spinProgress: number,
      rawPhase: number,
      closing: boolean
    ) => {
      const card = cardRef.current;
      const backdrop = backdropRef.current;
      if (!card || !backdrop) return;

      // Ensure gift unboxing overlay is completely hidden during direct open/close
      if (giftBoxRef.current) giftBoxRef.current.style.opacity = '0';
      if (giftFlashRef.current) giftFlashRef.current.style.opacity = '0';
      for (let i = 0; i < sparkRefs.current.length; i++) {
        const sp = sparkRefs.current[i];
        if (sp) sp.style.opacity = '0';
      }

      const { width: targetW, height: targetH } = dimsRef.current;
      const centerX = window.innerWidth / 2;
      const centerY = window.innerHeight / 2;

      const origX = originRect ? originRect.x : centerX;
      const origY = originRect ? originRect.y : centerY + 60;
      const origW = originRect ? Math.max(44, originRect.width) : targetW * 0.2;
      const origTilt = originRect?.tilt ?? (origX < centerX ? -5 : 5);
      const origYaw = originRect?.yaw ?? (origX < centerX ? 11 : -11);
      const startScale = Math.max(0.12, Math.min(0.62, origW / targetW));

      const t = posProgress;
      const clampedT = clamp01(t);
      const inv = 1 - t;
      const clampedInv = 1 - clampedT;

      const arcLift = -Math.sin(Math.PI * rawPhase) * (closing ? 34 : 46);
      const startDy = closing ? idleOffsetRef.current.dy * clampedT : 0;
      const dx = (origX - centerX) * inv;
      const dy = (origY - centerY) * inv + arcLift + startDy;
      const scale = Math.max(0.11, startScale + (1 - startScale) * t);

      const sideSign = origX < centerX ? 1 : -1;
      const totalSpinDeg = 720;
      let rotY: number;
      if (!closing) {
        rotY = (origYaw - sideSign * totalSpinDeg) * (1 - spinProgress);
      } else {
        const startYaw = idleOffsetRef.current.rotY;
        const targetYaw = origYaw + sideSign * totalSpinDeg;
        rotY = startYaw + (targetYaw - startYaw) * spinProgress;
      }

      const midBell = Math.sin(Math.PI * rawPhase);
      const rotX = midBell * (closing ? 13 : 16);
      const rotZ =
        origTilt * clampedInv +
        (closing ? idleOffsetRef.current.rotZ * clampedT : 0) -
        sideSign * 5.5 * midBell;
      const zDepth = (closing ? -140 : -170) * midBell;

      card.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, ${zDepth.toFixed(
        1
      )}px) rotateY(${rotY.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg) rotateZ(${rotZ.toFixed(
        2
      )}deg) scale(${scale.toFixed(4)})`;
      card.style.opacity = '1';

      backdrop.style.opacity = !closing && hasCinemaTitleRef.current ? '1' : `${clampedT.toFixed(3)}`;

      if (captionRef.current) {
        const capOpacity = closing
          ? clamp01((clampedT - 0.55) / 0.45)
          : clamp01((rawPhase - 0.58) / 0.36);
        captionRef.current.style.opacity = `${capOpacity.toFixed(3)}`;
        captionRef.current.style.transform = `translateY(${((1 - capOpacity) * 8).toFixed(1)}px)`;
      }
      if (closeBtnRef.current) {
        const btnOpacity = closing
          ? clamp01((clampedT - 0.6) / 0.4)
          : clamp01((rawPhase - 0.62) / 0.32);
        closeBtnRef.current.style.opacity = `${btnOpacity.toFixed(3)}`;
      }
      if (sheenRef.current) {
        if (!closing && rawPhase > 0.55) {
          const sheenT = (rawPhase - 0.55) / 0.45;
          const sheenPos = -130 + sheenT * 280;
          const sheenAlpha = Math.sin(Math.PI * sheenT) * 0.48;
          sheenRef.current.style.transform = `translateX(${sheenPos.toFixed(1)}%) skewX(-24deg)`;
          sheenRef.current.style.opacity = `${sheenAlpha.toFixed(3)}`;
        } else {
          sheenRef.current.style.opacity = '0';
        }
      }

      if (card.style.width !== `${targetW}px`) card.style.width = `${targetW}px`;
      if (card.style.height !== `${targetH}px`) card.style.height = `${targetH}px`;
    },
    []
  );

  // SHOWSTOPPER 3-ACT SECRET GIFT UNBOXING (First open only!):
  // Act 1 (0.00 -> 0.30): Sealed velvet gift flies from orbit to center with anticipation wiggle!
  // Act 2 (0.30 -> 0.56): Ribboned lid bursts open in 3D + champagne flash + 16 golden firework stars!
  // Act 3 (0.38 -> 1.00): Polaroid rises right out of the glowing box with a silky 720° 3D spin-reveal!
  const applyUnboxFrame = useCallback(
    (originRect: PhotoTransitionOrigin | undefined, raw: number) => {
      const card = cardRef.current;
      const backdrop = backdropRef.current;
      const giftBox = giftBoxRef.current;
      const giftLid = giftLidRef.current;
      const giftFlash = giftFlashRef.current;
      if (!card || !backdrop) return;

      const { width: targetW, height: targetH } = dimsRef.current;
      const centerX = window.innerWidth / 2;
      const centerY = window.innerHeight / 2;
      const origX = originRect ? originRect.x : centerX;
      const origY = originRect ? originRect.y : centerY + 60;
      const origTilt = originRect?.tilt ?? 0;
      const origYaw = originRect?.yaw ?? 0;
      const sideSign = origX < centerX ? 1 : -1;

      if (card.style.width !== `${targetW}px`) card.style.width = `${targetW}px`;
      if (card.style.height !== `${targetH}px`) card.style.height = `${targetH}px`;

      // Smooth backdrop fade-in right from Act 1 (or stay solid if already faded in for a cinema title!)
      backdrop.style.opacity = hasCinemaTitleRef.current ? '1' : `${clamp01(raw / 0.28).toFixed(3)}`;

      if (raw >= 0.30 && !fanfarePlayedRef.current) {
        fanfarePlayedRef.current = true;
      }

      // 1. 3D LUXURY GIFT BOX BASE & ANTICIPATION WIGGLE -> OPEN -> EXIT DOWNWARD
      if (giftBox) {
        if (raw < 0.76) {
          const flyT = clamp01(raw / 0.26);
          const flyEase = easeOutQuart(flyT);
          const invFly = 1 - flyEase;

          // Playful anticipation shake right before popping open (0.19 -> 0.32)
          const shakeEnv =
            raw > 0.18 && raw < 0.33
              ? Math.sin(((raw - 0.18) / 0.15) * Math.PI)
              : 0;
          const shakeRotZ = Math.sin(raw * 88) * 7.5 * shakeEnv;
          const shakeScale = 1 + 0.065 * shakeEnv;

          // Graceful drop & dissolve once the Polaroid has risen out (0.50 -> 0.75)
          const exitT = clamp01((raw - 0.50) / 0.25);
          const exitEase = exitT * exitT;

          const gx = (origX - centerX) * invFly;
          const gy =
            (origY - centerY) * invFly -
            Math.sin(Math.PI * flyT) * 28 +
            32 * flyEase +
            exitEase * 145;
          const gScale = (0.36 + 0.64 * flyEase) * shakeScale * (1 - exitEase * 0.22);
          const gRotY = origYaw * invFly + sideSign * Math.sin(flyT * Math.PI) * 18;
          const gRotZ = origTilt * invFly + shakeRotZ;
          const gOpacity = (1 - exitEase) * (raw < 0.04 ? raw / 0.04 : 1);

          giftBox.style.transform = `translate3d(${gx.toFixed(2)}px, ${gy.toFixed(
            2
          )}px, 0px) rotateY(${gRotY.toFixed(2)}deg) rotateZ(${gRotZ.toFixed(2)}deg) scale(${gScale.toFixed(
            4
          )})`;
          giftBox.style.opacity = `${clamp01(gOpacity).toFixed(3)}`;
        } else {
          giftBox.style.opacity = '0';
        }
      }

      // 2. HINGED 3D SCALLOPED ENVELOPE FLAP SWINGING OPEN UPWARD!
      if (giftLid) {
        const popT = clamp01((raw - 0.28) / 0.24);
        const popEase = easeOutQuart(popT);
        const flapRotX = popEase * 172;
        const flapOpacity = 1 - clamp01((popT - 0.55) / 0.45);

        giftLid.style.transform = `rotateX(${flapRotX.toFixed(1)}deg)`;
        giftLid.style.opacity = `${flapOpacity.toFixed(3)}`;
      }

      // 3. GOLDEN MAGIC LIGHT FLASH BURSTING FROM INSIDE THE OPEN GIFT BOX!
      if (giftFlash) {
        if (raw > 0.27 && raw < 0.72) {
          const fT = (raw - 0.27) / 0.45;
          const fAlpha = Math.sin(Math.min(1, fT * 1.65) * Math.PI) * Math.pow(1 - fT, 1.35) * 0.95;
          const fScale = 0.28 + 1.55 * easeOutQuart(fT);
          giftFlash.style.transform = `translate3d(0px, 8px, 0px) scale(${fScale.toFixed(3)})`;
          giftFlash.style.opacity = `${clamp01(fAlpha).toFixed(3)}`;
        } else {
          giftFlash.style.opacity = '0';
        }
      }

      // 4. 16 GOLDEN FIREWORK STAR SPARKS BURSTING OUT OF THE GIFT!
      for (let i = 0; i < UNBOX_SPARKS.length; i++) {
        const el = sparkRefs.current[i];
        if (!el) continue;
        const sp = UNBOX_SPARKS[i];
        const sT = clamp01((raw - (0.30 + sp.delay)) / 0.48);
        if (sT <= 0.001 || sT >= 0.999) {
          el.style.opacity = '0';
        } else {
          const travel = easeOutQuart(sT);
          const sx = sp.dx * travel;
          const sy = sp.dy * travel + sT * sT * 46; // subtle graceful gravity arc!
          const sc = (0.3 + 0.95 * Math.sin(sT * Math.PI)) * (1 - sT * 0.35);
          const alpha = Math.sin(Math.min(1, sT * 2.2) * Math.PI * 0.5) * Math.pow(1 - sT, 1.25);
          el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0px) rotate(${(
            sp.spin * travel
          ).toFixed(1)}deg) scale(${sc.toFixed(3)})`;
          el.style.opacity = `${clamp01(alpha).toFixed(3)}`;
        }
      }

      // 5. THE POLAROID CARD EMERGES FROM INSIDE THE BOX & PERFORMS A SILKY 720° 3D SPIN-REVEAL!
      if (raw < 0.35) {
        card.style.opacity = '0';
        card.style.transform = 'translate3d(0px, 40px, -80px) rotateY(720deg) scale(0.18)';
      } else {
        const cardRaw = clamp01((raw - 0.35) / 0.65);
        const posEase = easeOutElasticSoft(cardRaw);
        const spinEase = easeOutQuart(cardRaw);
        const popOpacity = clamp01(cardRaw / 0.14);

        // Card rises out of the glowing box (+54px -> high triumphant lift -38px -> dead-center 0px!)
        const riseArc = -Math.sin(Math.PI * cardRaw) * 46;
        const dy = 54 * (1 - posEase) + riseArc;
        const scale = Math.max(0.16, 0.24 + 0.76 * posEase);

        // Two silky 360° 3D spins (720° -> 0°) revealing the embossed gold back & then the photo!
        const rotY = -sideSign * 720 * (1 - spinEase);
        const midBell = Math.sin(Math.PI * cardRaw);
        const rotX = midBell * 15;
        const rotZ = -sideSign * 5 * midBell;
        const zDepth = -130 * midBell;

        card.style.transform = `translate3d(0px, ${dy.toFixed(2)}px, ${zDepth.toFixed(
          1
        )}px) rotateY(${rotY.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg) rotateZ(${rotZ.toFixed(
          2
        )}deg) scale(${scale.toFixed(4)})`;
        card.style.opacity = `${popOpacity.toFixed(3)}`;

        if (captionRef.current) {
          const capOp = clamp01((cardRaw - 0.56) / 0.36);
          captionRef.current.style.opacity = `${capOp.toFixed(3)}`;
          captionRef.current.style.transform = `translateY(${((1 - capOp) * 8).toFixed(1)}px)`;
        }
        if (closeBtnRef.current) {
          const btnOp = clamp01((cardRaw - 0.62) / 0.32);
          closeBtnRef.current.style.opacity = `${btnOp.toFixed(3)}`;
        }
        if (sheenRef.current) {
          if (cardRaw > 0.58) {
            const sheenT = (cardRaw - 0.58) / 0.42;
            const sheenPos = -130 + sheenT * 280;
            const sheenAlpha = Math.sin(Math.PI * sheenT) * 0.54;
            sheenRef.current.style.transform = `translateX(${sheenPos.toFixed(1)}%) skewX(-24deg)`;
            sheenRef.current.style.opacity = `${sheenAlpha.toFixed(3)}`;
          } else {
            sheenRef.current.style.opacity = '0';
          }
        }
      }
    },
    []
  );

  // SEAMLESS 2-ACT CLOSE ("Tuck Back Into Starry Envelope"):
  // Act 1 (0.00 -> 0.44): Opened Starry Christmas Envelope rises up while the Polaroid slides smoothly INTO the pocket!
  // Act 2 (0.44 -> 1.00): The packed opened envelope flies home together & docks pixel-perfectly into orbit (ZERO flash!)
  const applyCloseEnvelopeFrame = useCallback(
    (originRect: PhotoTransitionOrigin | undefined, raw: number) => {
      const card = cardRef.current;
      const backdrop = backdropRef.current;
      const envBack = closeEnvBackRef.current;
      const envCover = closeEnvCoverRef.current;
      const envFront = closeEnvFrontRef.current;
      if (!card || !backdrop) return;

      // Ensure first-open unboxing overlay stays hidden during close
      if (giftBoxRef.current) giftBoxRef.current.style.opacity = '0';
      if (giftFlashRef.current) giftFlashRef.current.style.opacity = '0';
      for (let i = 0; i < sparkRefs.current.length; i++) {
        const sp = sparkRefs.current[i];
        if (sp) sp.style.opacity = '0';
      }

      const ENV_W = 216;
      const { width: targetW, height: targetH } = dimsRef.current;
      if (card.style.width !== `${targetW}px`) card.style.width = `${targetW}px`;
      if (card.style.height !== `${targetH}px`) card.style.height = `${targetH}px`;

      const padTop = hasCinemaSubtitleRef.current ? 76 : hasCinemaTitleRef.current ? 56 : 0;
      const centerX = window.innerWidth / 2;
      const restCenterY = window.innerHeight / 2 + padTop / 2;

      const origX = originRect ? originRect.x : centerX;
      const origY = originRect ? originRect.y : restCenterY + 60;
      const origW = originRect ? Math.max(40, originRect.width) : 84;
      const origTilt = originRect?.tilt ?? 0;
      const origYaw = originRect?.yaw ?? 0;

      const tuckScale = Math.max(0.24, Math.min(0.6, (ENV_W * 0.82) / targetW));
      const tuckedCardOffsetY = -23; // aligns Polaroid cleanly inside envelope pocket (16%..70% of 330px)
      const targetEnvScale = Math.max(0.18, origW / ENV_W);

      const idle = idleOffsetRef.current;
      const ACT1_END = 0.44;

      // Fade out Polaroid chin/close button cleanly right at start of close
      const uiFade = 1 - clamp01(raw / 0.22);
      if (captionRef.current) {
        captionRef.current.style.opacity = `${uiFade.toFixed(3)}`;
      }
      if (closeBtnRef.current) {
        closeBtnRef.current.style.opacity = `${uiFade.toFixed(3)}`;
      }
      if (sheenRef.current) {
        sheenRef.current.style.opacity = '0';
      }

      if (raw <= ACT1_END) {
        // ACT 1: Starry envelope rises smoothly around the Polaroid while the Polaroid tucks snugly inside!
        const t1 = clamp01(raw / ACT1_END);
        const tuckEase = easeInOutCubic(t1);
        const envRiseEase = easeOutQuart(clamp01(raw / 0.36));
        const envOp = clamp01(raw / 0.17);

        const envY = (1 - envRiseEase) * 76;
        const envSc = 0.9 + 0.1 * envRiseEase;
        const envTransform = `translate3d(0px, ${envY.toFixed(2)}px, 0px) scale(${envSc.toFixed(4)})`;

        if (envBack) {
          envBack.style.transform = envTransform;
          envBack.style.opacity = `${envOp.toFixed(3)}`;
        }
        if (envFront) {
          envFront.style.transform = envTransform;
          envFront.style.opacity = `${envOp.toFixed(3)}`;
        }
        if (envCover) {
          envCover.style.opacity = '0';
        }

        const cardY = idle.dy * (1 - tuckEase) + tuckedCardOffsetY * tuckEase;
        const cardScale = 1 + (tuckScale - 1) * tuckEase;
        const cardRotY = idle.rotY * (1 - tuckEase);
        const cardRotZ = idle.rotZ * (1 - tuckEase) + -2.2 * tuckEase;

        card.style.transform = `translate3d(0px, ${cardY.toFixed(2)}px, 0px) rotateY(${cardRotY.toFixed(
          2
        )}deg) rotateZ(${cardRotZ.toFixed(2)}deg) scale(${cardScale.toFixed(4)})`;
        card.style.opacity = '1';

        backdrop.style.opacity = `${(1 - 0.32 * tuckEase).toFixed(3)}`;
      } else {
        // ACT 2: Packed Starry Envelope flies back in one unified piece & docks seamlessly into orbit!
        const t2 = clamp01((raw - ACT1_END) / (1 - ACT1_END));
        const flyEase = easeInOutCubic(t2);
        const arcLift = -Math.sin(Math.PI * flyEase) * 28;

        const dx = (origX - centerX) * flyEase;
        const dy = (origY - restCenterY) * flyEase + arcLift;
        const envSc = 1 + (targetEnvScale - 1) * flyEase;
        const rotY = origYaw * flyEase;
        const rotZ = origTilt * flyEase;

        const envTransform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0px) rotateY(${rotY.toFixed(
          2
        )}deg) rotateZ(${rotZ.toFixed(2)}deg) scale(${envSc.toFixed(4)})`;

        if (envBack) {
          envBack.style.transform = envTransform;
          envBack.style.opacity = '1';
        }
        if (envFront) {
          envFront.style.transform = envTransform;
          envFront.style.opacity = '1';
        }

        // Cross-fade smoothly into the envelope's exact cover Polaroid thumbnail so docking has ZERO snap!
        const coverOp = clamp01((t2 - 0.04) / 0.28);
        const bigCardOp = 1 - clamp01((t2 - 0.08) / 0.3);
        if (envCover) {
          envCover.style.opacity = `${coverOp.toFixed(3)}`;
        }

        const cardScale = tuckScale * envSc;
        const cardY = dy + tuckedCardOffsetY * envSc;
        card.style.transform = `translate3d(${dx.toFixed(2)}px, ${cardY.toFixed(2)}px, 0px) rotateY(${rotY.toFixed(
          2
        )}deg) rotateZ(${(rotZ - 2.2).toFixed(2)}deg) scale(${cardScale.toFixed(4)})`;
        card.style.opacity = `${bigCardOp.toFixed(3)}`;

        backdrop.style.opacity = `${(0.68 * (1 - flyEase)).toFixed(3)}`;
      }
    },
    []
  );

  const runAnimation = useCallback(
    (closing: boolean) => {
      if (animFrameRef.current !== null) {
        window.cancelAnimationFrame(animFrameRef.current);
      }

      if (!closing) {
        if (closeEnvBackRef.current) closeEnvBackRef.current.style.opacity = '0';
        if (closeEnvFrontRef.current) closeEnvFrontRef.current.style.opacity = '0';
      }

      const startedAt = performance.now();
      const duration = closing ? closeDuration : openDuration;
      const useUnbox = !closing && isFirstOpen && !prefersReducedMotion;

      const step = (now: number) => {
        const raw = Math.min(1, (now - startedAt) / duration);
        if (closing) {
          const liveOrigin = getCurrentOrigin() ?? origin;
          if (prefersReducedMotion) {
            applyPolaroidTransform(liveOrigin, 0, 1, 1, true);
          } else {
            applyCloseEnvelopeFrame(liveOrigin, raw);
          }
        } else if (useUnbox) {
          applyUnboxFrame(origin, raw);
        } else {
          const easedPos = easeOutElasticSoft(raw);
          const easedSpin = easeOutQuart(raw);
          applyPolaroidTransform(origin, easedPos, easedSpin, raw, false);
        }

        if (raw < 1) {
          animFrameRef.current = window.requestAnimationFrame(step);
        } else {
          animFrameRef.current = null;
          if (closing) {
            onClose();
          } else {
            idleOffsetRef.current = { dy: 0, rotZ: 0, rotY: 0 };
            setIsPresented(true);
          }
        }
      };

      animFrameRef.current = window.requestAnimationFrame(step);
    },
    [
      applyPolaroidTransform,
      applyUnboxFrame,
      applyCloseEnvelopeFrame,
      closeDuration,
      openDuration,
      isFirstOpen,
      prefersReducedMotion,
      getCurrentOrigin,
      origin,
      onClose,
    ]
  );

  // Subtle living zero-gravity float while the Polaroid is open
  useEffect(() => {
    if (!isPresented || isClosing || prefersReducedMotion) return;
    let rafId = 0;
    const t0 = performance.now();
    const idleFloat = (now: number) => {
      const card = cardRef.current;
      if (!card) return;
      const elapsed = (now - t0) / 1000;
      const dy = Math.sin(elapsed * 1.45) * 3.8;
      const rotZ = Math.sin(elapsed * 0.9) * 0.65;
      const rotY = Math.sin(elapsed * 0.7) * 2.2;
      idleOffsetRef.current = { dy, rotZ, rotY };
      card.style.transform = `translate3d(0px, ${dy.toFixed(2)}px, 0px) rotateY(${rotY.toFixed(
        2
      )}deg) rotateZ(${rotZ.toFixed(2)}deg) scale(1)`;
      rafId = window.requestAnimationFrame(idleFloat);
    };
    rafId = window.requestAnimationFrame(idleFloat);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPresented, isClosing, prefersReducedMotion]);

  useEffect(() => {
    if (!photo) {
      clearCinemaTimers();
      setCinemaPhase('none');
      return;
    }
    clearCinemaTimers();
    closeStartedRef.current = false;
    fanfarePlayedRef.current = false;
    setIsClosing(false);
    setIsPresented(false);
    idleOffsetRef.current = { dy: 0, rotZ: 0, rotY: 0 };

    const startCardReveal = () => {
      cardAnimStartedRef.current = true;
      if (backdropRef.current) {
        backdropRef.current.style.transition = '';
      }
      if (isFirstOpen && !prefersReducedMotion) {
        applyUnboxFrame(origin, 0);
      } else {
        applyPolaroidTransform(origin, 0, 0, 0, false);
      }
      animFrameRef.current = window.requestAnimationFrame(() => {
        runAnimation(false);
      });
    };

    if (hasCinemaTitle && !prefersReducedMotion) {
      // Act 0 — Cinema Title Curtain: show glowing film-title quote center-screen, then glide up & dock above card!
      cardAnimStartedRef.current = false;
      setCinemaPhase('intro');

      if (cardRef.current) cardRef.current.style.opacity = '0';
      if (giftBoxRef.current) giftBoxRef.current.style.opacity = '0';
      if (giftFlashRef.current) giftFlashRef.current.style.opacity = '0';
      for (let i = 0; i < sparkRefs.current.length; i++) {
        const sp = sparkRefs.current[i];
        if (sp) sp.style.opacity = '0';
      }
      if (backdropRef.current) {
        backdropRef.current.style.transition = 'opacity 550ms ease-out';
        backdropRef.current.style.opacity = '0';
        animFrameRef.current = window.requestAnimationFrame(() => {
          if (backdropRef.current && !closeStartedRef.current) {
            backdropRef.current.style.opacity = '1';
          }
        });
      }

      // Glide cinema title smoothly upward to dock above the Polaroid card (scaled gently for longer bilingual titles)
      const tokenStepMs = isCinemaCjk ? (cinemaWords.length > 12 ? 70 : 95) : 105;
      const revealEndMs = 260 + cinemaWords.length * tokenStepMs + (hasCinemaSubtitle ? 920 : 620);
      const dockDelayMs = Math.max(2550, Math.min(3650, revealEndMs + 820));
      const dockTid = window.setTimeout(() => {
        if (!closeStartedRef.current) setCinemaPhase('docked');
      }, dockDelayMs);
      cinemaTimersRef.current.push(dockTid);

      // Launch Polaroid / 3D gift unboxing right beneath the rising title
      const cardTid = window.setTimeout(() => {
        if (!closeStartedRef.current) startCardReveal();
      }, dockDelayMs + 210);
      cinemaTimersRef.current.push(cardTid);
    } else {
      setCinemaPhase(hasCinemaTitle ? 'docked' : 'none');
      startCardReveal();
    }

    return () => {
      clearCinemaTimers();
      if (animFrameRef.current !== null) {
        window.cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
    };
  }, [
    photo?.id,
    origin,
    isFirstOpen,
    hasCinemaTitle,
    hasCinemaSubtitle,
    isCinemaCjk,
    cinemaWords.length,
    prefersReducedMotion,
    clearCinemaTimers,
    applyUnboxFrame,
    applyPolaroidTransform,
    runAnimation,
  ]);

  const handleClose = useCallback(() => {
    if (!photo || closeStartedRef.current) return;
    closeStartedRef.current = true;
    clearCinemaTimers();
    if (outgoingTimerRef.current !== null) {
      window.clearTimeout(outgoingTimerRef.current);
      outgoingTimerRef.current = null;
    }
    frontFaceAnimRef.current?.cancel();
    frontFaceAnimRef.current = null;
    setOutgoingSlide(null);
    onCloseStart();
    setIsClosing(true);
    setIsPresented(false);

    if (!cardAnimStartedRef.current) {
      // Closed gracefully during the cinema title curtain before the card appeared
      if (backdropRef.current) {
        backdropRef.current.style.transition = 'opacity 280ms ease-out';
        backdropRef.current.style.opacity = '0';
      }
      const tid = window.setTimeout(() => {
        if (backdropRef.current) backdropRef.current.style.transition = '';
        onClose();
      }, 290);
      cinemaTimersRef.current.push(tid);
      return;
    }

    runAnimation(true);
  }, [photo, clearCinemaTimers, onCloseStart, onClose, runAnimation]);
  handleCloseRef.current = handleClose;

  useEffect(() => {
    if (lastCloseRequestRef.current === closeRequest) return;
    lastCloseRequestRef.current = closeRequest;
    if (photo) handleClose();
  }, [closeRequest, photo, handleClose]);

  // Keyboard navigation when viewing a photo / multi-photo packet
  useEffect(() => {
    if (!photo || isClosing) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        handleClose();
      } else if (isMultiPhoto && event.key === 'ArrowRight') {
        stepSlide(1);
      } else if (isMultiPhoto && event.key === 'ArrowLeft') {
        stepSlide(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [photo, isClosing, isMultiPhoto, handleClose, stepSlide]);

  if (!photo || !currentSlide) return null;

  const giftStyle = getSecretGiftStyle(packetVariant);
  const handHoverPrev = isMultiPhoto && !isFirstSlide && isPresented && !isClosing && hasHand && handCursorX < 0.42;
  const handHoverNext = isMultiPhoto && isPresented && !isClosing && hasHand && handCursorX >= 0.42;
  const maxCinemaUpShift = Math.max(0, window.innerHeight / 2 - (hasCinemaSubtitle ? 44 : 36));
  const cinemaDockDeltaY = -Math.min(dims.height / 2 + (hasCinemaSubtitle ? 16 : 6), maxCinemaUpShift);
  const cinemaDockScale = window.innerWidth < 640 ? (hasCinemaSubtitle ? 0.62 : 0.66) : hasCinemaSubtitle ? 0.56 : 0.58;
  const isCinemaDocked = cinemaPhase === 'docked';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none"
      style={{
        perspective: '1500px',
        paddingTop: hasCinemaSubtitle ? '76px' : hasCinemaTitle ? '56px' : undefined,
      }}
    >
      {/* Smooth cinematic smoked backdrop (pure GPU opacity radial scrim — zero expensive full-screen backdrop-blur over live 3D canvas!) */}
      <div
        ref={backdropRef}
        onClick={handleClose}
        className="absolute inset-0 pointer-events-auto"
        style={{
          opacity: 0,
          willChange: 'opacity',
          background:
            'radial-gradient(circle at 50% 48%, rgba(6, 10, 22, 0.78) 0%, rgba(2, 4, 11, 0.90) 100%)',
        }}
      />

      {/* CINEMA TITLE SEQUENCE: Blooms center-screen like a film title, then glides smoothly above the card! */}
      {hasCinemaTitle && cinemaPhase !== 'none' && (
        <div
          key={`cinema-${photo.id}`}
          className="pointer-events-none fixed left-1/2 top-1/2 z-[56] flex w-[92vw] max-w-[820px] flex-col items-center text-center"
          style={{
            transform: isClosing
              ? `translate3d(-50%, calc(-50% + ${(isCinemaDocked ? cinemaDockDeltaY - 12 : -14).toFixed(1)}px), 0) scale(${
                  isCinemaDocked ? cinemaDockScale : 0.96
                })`
              : isCinemaDocked
                ? `translate3d(-50%, calc(-50% + ${cinemaDockDeltaY.toFixed(1)}px), 0) scale(${cinemaDockScale})`
                : 'translate3d(-50%, -50%, 0) scale(1)',
            opacity: isClosing ? 0 : 1,
            transition: isClosing
              ? 'opacity 320ms ease-out, transform 360ms ease-out'
              : 'transform 960ms cubic-bezier(0.22, 1, 0.36, 1), opacity 420ms ease-out',
            willChange: 'transform, opacity',
          }}
        >
          {/* Warm atmospheric golden cinema halo behind the title during center-screen intro */}
          <div
            className="pointer-events-none absolute -inset-x-10 -inset-y-12 rounded-full transition-opacity duration-700"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(251,191,36,0.22) 0%, rgba(245,158,11,0.06) 48%, rgba(0,0,0,0) 76%)',
              opacity: isCinemaDocked ? 0.25 : 1,
            }}
          />

          {/* Top delicate ornament (fades softly as title docks cleanly above the card) */}
          <div
            className={`flex items-center justify-center gap-3 text-[11px] sm:text-xs tracking-[0.28em] text-amber-200/80 transition-all duration-700 animate-cinema-kicker ${
              isCinemaDocked ? 'mb-0 max-h-0 opacity-0 overflow-hidden' : 'mb-4 max-h-8 opacity-90'
            }`}
          >
            <span>✦</span>
            <span className="text-amber-300/95">♥</span>
            <span>✦</span>
          </div>

          {/* Upper anamorphic golden cinema lens flare */}
          <div
            className={`h-px bg-gradient-to-r from-transparent via-amber-200/85 to-transparent transition-all duration-700 animate-cinema-flare ${
              isCinemaDocked ? 'mb-1.5 w-44 opacity-50' : 'mb-5 w-64 sm:w-80 opacity-85'
            }`}
          />

          {/* Main Cinema Title — Staggered word/character-by-character soft-focus reveal */}
          <h2
            className={`relative px-3 text-[26px] sm:text-[40px] leading-[1.28] font-medium text-amber-50 drop-shadow-[0_0_28px_rgba(251,191,36,0.52)] ${
              isCinemaCjk ? 'tracking-[0.12em]' : 'italic tracking-[0.04em]'
            }`}
            style={{ fontFamily: '"Playfair Display", "Noto Serif SC", "STSong", "SimSun", Georgia, serif' }}
          >
            <span
              className="inline-block animate-cinema-word text-amber-200/85 mr-1"
              style={{ animationDelay: '90ms' }}
            >
              “
            </span>
            {cinemaWords.map((word, idx) => {
              const stepMs = isCinemaCjk ? (cinemaWords.length > 12 ? 70 : 95) : 105;
              return (
                <span
                  key={`${word}-${idx}`}
                  className="inline-block animate-cinema-word"
                  style={{
                    animationDelay: `${140 + idx * stepMs}ms`,
                    marginRight:
                      idx < cinemaWords.length - 1
                        ? isCinemaCjk
                          ? '0.06em'
                          : '0.28em'
                        : '0.06em',
                  }}
                >
                  {word}
                </span>
              );
            })}
            <span
              className="inline-block animate-cinema-word text-amber-200/85"
              style={{
                animationDelay: `${
                  140 + cinemaWords.length * (isCinemaCjk ? (cinemaWords.length > 12 ? 70 : 95) : 105)
                }ms`,
              }}
            >
              ”
            </span>
          </h2>

          {/* Optional Italian translation blooming gracefully beneath the cinema title */}
          {hasCinemaSubtitle && (
            <p
              className="relative mt-2 px-4 text-[16px] sm:text-[22px] leading-snug italic tracking-[0.05em] text-amber-100/85 drop-shadow-[0_0_18px_rgba(251,191,36,0.38)] animate-cinema-word"
              style={{
                fontFamily: '"Playfair Display", Georgia, serif',
                animationDelay: `${
                  260 + cinemaWords.length * (isCinemaCjk ? (cinemaWords.length > 12 ? 70 : 95) : 105)
                }ms`,
              }}
            >
              {cinemaSubtitle}
            </p>
          )}

          {/* Lower anamorphic golden lens flare */}
          <div
            className={`h-px bg-gradient-to-r from-transparent via-amber-200/75 to-transparent transition-all duration-700 animate-cinema-flare ${
              isCinemaDocked ? 'mt-1.5 w-36 opacity-45' : 'mt-5 w-52 sm:w-72 opacity-80'
            }`}
            style={{ animationDelay: '220ms' }}
          />
        </div>
      )}

      {/* FIRST-TIME UNBOXING LAYER: Champagne Light Burst + 16 Golden Star Sparks + 3D Velvet Gift Box */}
      {isFirstOpen && (
        <>
          {/* Radiant golden bloom bursting from inside the unsealed gift */}
          <div
            ref={giftFlashRef}
            className="pointer-events-none absolute z-[50] h-64 w-64 rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(255,254,240,0.96) 0%, rgba(253,224,120,0.68) 32%, rgba(245,158,11,0.18) 65%, rgba(245,158,11,0) 100%)',
              opacity: 0,
              willChange: 'transform, opacity',
            }}
          />

          {/* 16 GPU-composited golden firework star sparks */}
          <div className="pointer-events-none absolute z-[52] flex items-center justify-center">
            {UNBOX_SPARKS.map((sp, idx) => (
              <span
                key={idx}
                ref={(el) => {
                  sparkRefs.current[idx] = el;
                }}
                className="absolute select-none leading-none"
                style={{
                  fontSize: `${sp.size}px`,
                  color: sp.gold ? '#fde047' : '#fffbeb',
                  textShadow: sp.gold
                    ? '0 0 12px rgba(251, 191, 36, 0.95)'
                    : '0 0 10px rgba(255, 255, 255, 0.95)',
                  opacity: 0,
                  willChange: 'transform, opacity',
                }}
              >
                ✦
              </span>
            ))}
          </div>

          {/* 3D Starry Christmas Foil Envelope (圣诞星空烫金信封) with hinged scalloped gold-star flap */}
          <div
            ref={giftBoxRef}
            className="pointer-events-none absolute z-[50] flex items-center justify-center"
            style={{
              width: '214px',
              height: '268px',
              transformStyle: 'preserve-3d',
              opacity: 0,
              willChange: 'transform, opacity',
            }}
          >
            {/* Deep Wine-Crimson Inner Envelope Lining revealed as the flap hinges open! */}
            <div
              className="absolute inset-0 overflow-hidden rounded-[12px] shadow-[0_28px_72px_rgba(0,0,0,0.88)]"
              style={{
                background: `linear-gradient(170deg, ${giftStyle.innerLiningTop} 0%, ${giftStyle.innerLiningBottom} 100%)`,
                boxShadow: `0 28px 72px rgba(0,0,0,0.88), 0 0 54px ${giftStyle.glowRgba}`,
              }}
            >
              {/* Warm golden starlight glowing out of the unsealed envelope pocket */}
              <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-amber-200/45 to-transparent" />
            </div>

            {/* Front Starry-Night Foil Envelope Pocket (crescent moon, pine forest & leaping golden reindeer) */}
            <div className="relative z-10 h-full w-full overflow-hidden rounded-[12px]">
              <UnboxingEnvelopePocketSvg style={giftStyle} isSpecial={hasCinemaTitle} />
            </div>

            {/* Hinged 3D Scalloped Top Envelope Flap with 8-Point Gold Foil Bethlehem Star */}
            <div
              ref={giftLidRef}
              className="absolute inset-x-0 top-0 z-20 h-[88px] w-full"
              style={{
                transformOrigin: 'center top',
                transformStyle: 'preserve-3d',
                willChange: 'transform, opacity',
              }}
            >
              <UnboxingEnvelopeFlapSvg style={giftStyle} isSpecial={hasCinemaTitle} />
            </div>
          </div>
        </>
      )}

      {/* SEAMLESS CLOSE BACK LAYER: Opened Crimson-Lined Envelope Back Flap sitting behind the tucking Polaroid */}
      <div
        ref={closeEnvBackRef}
        aria-hidden="true"
        className="pointer-events-none absolute z-[50]"
        style={{
          width: '216px',
          height: '330px',
          opacity: 0,
          willChange: 'transform, opacity',
        }}
      >
        <OpenedEnvelopeBackSvg style={giftStyle} isSpecial={hasCinemaTitle} />
        {/* Exact cover Polaroid thumbnail that cross-fades in once tucked so docking has ZERO flash */}
        <div
          ref={closeEnvCoverRef}
          className="pointer-events-none absolute inset-x-[9%] top-[16%] bottom-[30%] overflow-hidden"
          style={{ opacity: 0, willChange: 'opacity' }}
        >
          {isMultiPhoto && (
            <div
              className="absolute inset-x-1 top-1 bottom-2 rounded-[5px] border border-amber-100/75 bg-[#f7f4ec] shadow-md"
              style={{ transform: 'rotate(6deg) translate(6px, 3px)' }}
            />
          )}
          <div
            className="relative h-full w-full rounded-[5px] border border-amber-100/90 bg-[#fcfaf5] p-[7px] pb-[20px] shadow-[0_10px_24px_rgba(0,0,0,0.62)]"
            style={{ transform: 'rotate(-2.2deg)' }}
          >
            <img
              src={getPreloadedPhotoSrc(photo.url)}
              alt=""
              className="h-full w-full rounded-[3px] object-cover object-top"
              draggable={false}
            />
          </div>
        </div>
      </div>

      {/* Double-Sided 3D Flipping Polaroid Container (with subtle fanned stack behind multi-photo packets!) */}
      <div
        ref={cardRef}
        onClick={(event) => event.stopPropagation()}
        onPointerDown={(event) => {
          if (!isMultiPhoto || !isPresented || isClosing) return;
          pointerSwipeStartXRef.current = event.clientX;
        }}
        onPointerUp={(event) => {
          if (!isMultiPhoto || pointerSwipeStartXRef.current === null) return;
          const dx = event.clientX - pointerSwipeStartXRef.current;
          pointerSwipeStartXRef.current = null;
          if (Math.abs(dx) >= 48) {
            if (dx < 0) {
              stepSlide(1);
            } else {
              stepSlide(-1);
            }
          }
        }}
        className="relative z-[51] pointer-events-auto"
        style={{
          width: `${dims.width}px`,
          height: `${dims.height}px`,
          transformOrigin: 'center center',
          transformStyle: 'preserve-3d',
          willChange: 'transform, opacity',
        }}
      >
        {/* Subtle fanned background Polaroids peeking behind multi-photo albums when settled */}
        {isMultiPhoto && isPresented && !isClosing && (
          <>
            <div
              className="pointer-events-none absolute inset-0 rounded-[24px] border border-amber-200/25 bg-[#0e1018]/80 shadow-xl transition-transform duration-300 ease-out"
              style={{
                transform: outgoingSlide
                  ? `translate3d(${outgoingSlide.dir === 1 ? '-15px' : '-6px'}, 8px, -24px) rotateZ(${
                      outgoingSlide.dir === 1 ? '-4.8deg' : '-1.8deg'
                    })`
                  : 'translate3d(-10px, 6px, -24px) rotateZ(-3.2deg)',
                backfaceVisibility: 'hidden',
              }}
            />
            <div
              className="pointer-events-none absolute inset-0 rounded-[24px] border border-amber-200/30 bg-[#121520]/85 shadow-xl transition-transform duration-300 ease-out"
              style={{
                transform: outgoingSlide
                  ? `translate3d(${outgoingSlide.dir === 1 ? '5px' : '14px'}, 6px, -14px) rotateZ(${
                      outgoingSlide.dir === 1 ? '1.3deg' : '4.4deg'
                    })`
                  : 'translate3d(9px, 4px, -14px) rotateZ(2.6deg)',
                backfaceVisibility: 'hidden',
              }}
            />
          </>
        )}

        {/* FRONT FACE — Luxury Smoked-Glass & Champagne Gold Polaroid (rises/swoops as a real physical card!) */}
        <div
          ref={frontFaceRef}
          className="absolute inset-0 z-20 flex flex-col overflow-hidden rounded-[24px] border border-amber-200/45 bg-gradient-to-b from-[#1a1d2a] via-[#10121b] to-[#090b10] p-3.5 pb-4 shadow-[0_32px_90px_rgba(0,0,0,0.88),0_0_56px_rgba(251,191,36,0.22)] ring-1 ring-inset ring-white/10"
          style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', willChange: 'transform, opacity' }}
        >
          {/* Top champagne gold light hairline */}
          <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-amber-200/85 to-transparent" />

          {/* Subtle golden corner starlight accents */}
          <span className="pointer-events-none absolute left-3 top-2.5 text-[10px] text-amber-200/55">✦</span>
          <span className="pointer-events-none absolute right-3 bottom-2.5 text-[10px] text-amber-200/45">✦</span>

          {/* Sweeping golden glass reflection on arrival */}
          <div
            ref={sheenRef}
            className="pointer-events-none absolute inset-y-0 -left-1/2 z-20 w-1/2 bg-gradient-to-r from-transparent via-amber-100/30 to-transparent"
            style={{ opacity: 0, willChange: 'transform, opacity' }}
          />

          {/* Crisp Polaroid Photo Viewport (full-frame object-contain + color-matched ambient blur!) */}
          <div className="relative flex-1 w-full overflow-hidden rounded-[15px] border border-amber-100/20 bg-[#0c0e16] shadow-inner flex items-center justify-center">
            {(() => {
              const currentSrc = getPreloadedPhotoSrc(currentSlide.url);
              const isReady = isPhotoPreloaded(currentSlide.url) || Boolean(loadedUrls[currentSlide.url]);
              return (
                <>
                  {/* Soft warm champagne shimmer ONLY if network is still fetching (never a harsh black box!) */}
                  {!isReady && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 z-0 animate-pulse"
                      style={{
                        background:
                          'radial-gradient(circle at 50% 45%, rgba(251, 191, 36, 0.16) 0%, rgba(16, 20, 34, 0.92) 70%)',
                      }}
                    />
                  )}

                  {/* Soft ambient edge fill so vertical photos never look boxed by harsh black bars */}
                  <img
                    src={currentSrc}
                    alt=""
                    aria-hidden="true"
                    decoding="async"
                    className={`pointer-events-none absolute inset-0 h-full w-full object-cover scale-110 blur-md select-none transition-opacity duration-200 ${
                      isReady ? 'opacity-30' : 'opacity-0'
                    }`}
                    draggable={false}
                  />

                  {/* Main full-frame Polaroid image (moves with the whole physical card — zero inner clipping!) */}
                  <img
                    src={currentSrc}
                    alt={currentSlide.title || currentSlide.author || `Foto ${activeIndex + 1}`}
                    decoding={isPhotoPreloaded(currentSlide.url) ? 'sync' : 'async'}
                    onLoad={() => handleSlideImageLoaded(currentSlide.url)}
                    className={`relative z-10 h-full w-full object-contain select-none transition-opacity duration-200 ${
                      isReady ? 'opacity-100' : 'opacity-0'
                    }`}
                    draggable={false}
                  />
                </>
              );
            })()}

            {/* Brief golden glass shimmer gliding across the newly surfaced Polaroid */}
            {slideAnimKey > 0 && (
              <div
                key={`sheen-${slideAnimKey}`}
                className="pointer-events-none absolute inset-y-0 -left-1/2 z-20 w-1/2 bg-gradient-to-r from-transparent via-amber-100/30 to-transparent animate-slide-sheen"
              />
            )}

            <div className="pointer-events-none absolute inset-0 z-20 shadow-[inset_0_0_36px_rgba(0,0,0,0.34)]" />

            {/* Multi-Photo Counter Pill (top-left) */}
            {isMultiPhoto && isPresented && !isClosing && (
              <div className="pointer-events-none absolute left-3 top-3 z-30 flex items-center gap-1.5 rounded-full border border-amber-200/45 bg-black/60 px-2.5 py-1 text-[11px] font-medium tracking-wider text-amber-100 shadow-lg backdrop-blur-md">
                <span className="text-[9px] text-amber-300">✦</span>
                <span>
                  {activeIndex + 1} / {slides.length}
                </span>
              </div>
            )}

            {/* Multi-Photo Left / Right Navigation Arrows (clickable + highlighted by hand cursor!) */}
            {isMultiPhoto && isPresented && !isClosing && (
              <>
                {!isFirstSlide && (
                  <button
                    type="button"
                    onClick={() => stepSlide(-1)}
                    aria-label="Foto precedente"
                    className={`absolute left-2.5 top-1/2 z-30 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full border backdrop-blur-md shadow-lg transition-all duration-150 ${
                      handHoverPrev
                        ? 'scale-110 border-amber-200 bg-amber-300/35 text-amber-50 shadow-[0_0_20px_rgba(251,191,36,0.65)]'
                        : 'border-amber-200/40 bg-black/50 text-amber-100 hover:scale-105 hover:border-amber-200 hover:bg-amber-200 hover:text-slate-950'
                    }`}
                  >
                    <span aria-hidden="true" className="text-2xl leading-none font-light -ml-0.5">‹</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => stepSlide(1)}
                  aria-label={isLastSlide ? 'Chiudi pacchetto' : 'Foto successiva'}
                  title={isLastSlide ? 'Chiudi' : 'Foto successiva'}
                  className={`absolute right-2.5 top-1/2 z-30 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full border backdrop-blur-md shadow-lg transition-all duration-150 ${
                    handHoverNext
                      ? 'scale-110 border-amber-200 bg-amber-300/45 text-amber-50 shadow-[0_0_22px_rgba(251,191,36,0.75)]'
                      : isLastSlide
                      ? 'border-amber-300/75 bg-amber-400/25 text-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.35)] hover:scale-105 hover:border-amber-200 hover:bg-amber-200 hover:text-slate-950'
                      : 'border-amber-200/40 bg-black/50 text-amber-100 hover:scale-105 hover:border-amber-200 hover:bg-amber-200 hover:text-slate-950'
                  }`}
                >
                  {isLastSlide ? (
                    <span aria-hidden="true" className="text-lg leading-none font-semibold">✓</span>
                  ) : (
                    <span aria-hidden="true" className="text-2xl leading-none font-light ml-0.5">›</span>
                  )}
                </button>
              </>
            )}

            {/* Sleek Floating Close Button */}
            <button
              ref={closeBtnRef}
              type="button"
              onClick={handleClose}
              aria-label="Chiudi foto"
              disabled={!isPresented || isClosing}
              className="absolute right-3 top-3 z-30 flex h-9 w-9 items-center justify-center rounded-full border border-amber-200/50 bg-black/75 text-amber-100 shadow-lg transition-all duration-200 hover:scale-105 hover:border-amber-200 hover:bg-amber-200 hover:text-slate-950 disabled:pointer-events-none"
              style={{ opacity: 0 }}
            >
              <span aria-hidden="true" className="text-xl leading-none font-light">×</span>
            </button>
          </div>

          {/* Multi-Photo Pagination Dots + Romantic Dedication & Signature ("Firma") Chin */}
          {(hasAnyCaptionInDeck || isMultiPhoto) && (
            <div
              ref={captionRef}
              className="flex flex-col px-2.5 pt-3 pb-0.5"
              style={{ opacity: 0, willChange: 'opacity, transform' }}
            >
              {isMultiPhoto && (
                <div className="mb-2 flex items-center justify-center gap-1.5">
                  {slides.map((slide, idx) => (
                    <button
                      key={`${slide.url}-${idx}`}
                      type="button"
                      onClick={() => jumpToSlide(idx)}
                      aria-label={`Vai alla foto ${idx + 1}`}
                      className={`h-1.5 rounded-full transition-all duration-200 ${
                        idx === activeIndex
                          ? 'w-5 bg-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.75)]'
                          : 'w-1.5 bg-amber-100/30 hover:bg-amber-100/65'
                      }`}
                    />
                  ))}
                </div>
              )}

              {hasCurrentCaption && (
                <>
                  {currentSlide.title?.trim() && (
                    <h3
                      className="text-center text-[15px] sm:text-[18px] leading-snug font-medium italic tracking-wide text-amber-50 drop-shadow-[0_2px_10px_rgba(251,191,36,0.28)]"
                      style={{ fontFamily: '"Playfair Display", "Noto Serif SC", "STSong", "SimSun", Georgia, serif' }}
                    >
                      “{currentSlide.title.trim()}”
                    </h3>
                  )}
                  {currentSlide.subtitle?.trim() && (
                    <p
                      className="mt-1.5 text-center text-[12.5px] sm:text-[14px] leading-snug italic tracking-wide text-amber-100/80"
                      style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
                    >
                      {currentSlide.subtitle.trim()}
                    </p>
                  )}
                  {currentSlide.author?.trim() && (
                    <div className="mt-2.5 flex items-center justify-end gap-2.5">
                      <span className="h-px flex-1 bg-gradient-to-r from-transparent via-amber-200/25 to-amber-200/50" />
                      <span
                        className="shrink-0 text-sm sm:text-[15px] italic tracking-wider text-amber-200 drop-shadow-[0_0_12px_rgba(251,191,36,0.45)]"
                        style={{ fontFamily: '"Playfair Display", "Noto Serif SC", "STSong", "SimSun", Georgia, serif' }}
                      >
                        ~ {currentSlide.author.trim()}
                      </span>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* OUTGOING PHYSICAL 3D POLAROID CARD (peels off top of deck forward, or tucks back underneath backward!) */}
        {outgoingSlide && !isClosing && (
          <div
            key={`ghost-card-${outgoingSlide.key}`}
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 flex flex-col overflow-hidden rounded-[24px] border border-amber-200/45 bg-gradient-to-b from-[#1a1d2a]/96 via-[#10121b]/98 to-[#090b10]/99 p-3.5 pb-4 shadow-[0_32px_90px_rgba(0,0,0,0.85),0_0_48px_rgba(251,191,36,0.2)] ring-1 ring-inset ring-white/10 ${
              outgoingSlide.dir === 1
                ? 'z-30 animate-polaroid-peel-out-next'
                : 'z-10 animate-polaroid-tuck-prev'
            }`}
            style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', willChange: 'transform, opacity' }}
          >
            <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-amber-200/85 to-transparent" />
            <span className="pointer-events-none absolute left-3 top-2.5 text-[10px] text-amber-200/55">✦</span>
            <span className="pointer-events-none absolute right-3 bottom-2.5 text-[10px] text-amber-200/45">✦</span>

            <div className="relative flex-1 w-full overflow-hidden rounded-[15px] border border-amber-100/20 bg-[#0c0e16] shadow-inner flex items-center justify-center">
              <img
                src={getPreloadedPhotoSrc(outgoingSlide.slide.url)}
                alt=""
                decoding="async"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover scale-110 blur-md opacity-30 select-none"
                draggable={false}
              />
              <img
                src={getPreloadedPhotoSrc(outgoingSlide.slide.url)}
                alt=""
                decoding="async"
                className="relative z-10 h-full w-full object-contain select-none"
                draggable={false}
              />
              {isMultiPhoto && (
                <div className="pointer-events-none absolute left-3 top-3 z-20 flex items-center gap-1.5 rounded-full border border-amber-200/45 bg-black/75 px-2.5 py-1 text-[11px] font-medium tracking-wider text-amber-100 shadow-lg">
                  <span className="text-[9px] text-amber-300">✦</span>
                  <span>
                    {outgoingSlide.slideIndex + 1} / {slides.length}
                  </span>
                </div>
              )}
            </div>

            {(hasAnyCaptionInDeck || isMultiPhoto) && (
              <div className="flex flex-col px-2.5 pt-3 pb-0.5">
                {isMultiPhoto && (
                  <div className="mb-2 flex items-center justify-center gap-1.5">
                    {slides.map((s, idx) => (
                      <span
                        key={`ghost-dot-${s.url}-${idx}`}
                        className={`h-1.5 rounded-full ${
                          idx === outgoingSlide.slideIndex ? 'w-5 bg-amber-300' : 'w-1.5 bg-amber-100/30'
                        }`}
                      />
                    ))}
                  </div>
                )}
                {outgoingSlide.slide.title?.trim() && (
                  <h3
                    className="text-center text-[15px] sm:text-[18px] leading-snug font-medium italic tracking-wide text-amber-50"
                    style={{ fontFamily: '"Playfair Display", "Noto Serif SC", "STSong", "SimSun", Georgia, serif' }}
                  >
                    “{outgoingSlide.slide.title.trim()}”
                  </h3>
                )}
                {outgoingSlide.slide.subtitle?.trim() && (
                  <p
                    className="mt-1.5 text-center text-[12.5px] sm:text-[14px] leading-snug italic tracking-wide text-amber-100/80"
                    style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
                  >
                    {outgoingSlide.slide.subtitle.trim()}
                  </p>
                )}
                {outgoingSlide.slide.author?.trim() && (
                  <div className="mt-2.5 flex items-center justify-end gap-2.5">
                    <span className="h-px flex-1 bg-gradient-to-r from-transparent via-amber-200/25 to-amber-200/50" />
                    <span
                      className="shrink-0 text-sm sm:text-[15px] italic tracking-wider text-amber-200"
                      style={{ fontFamily: '"Playfair Display", "Noto Serif SC", "STSong", "SimSun", Georgia, serif' }}
                    >
                      ~ {outgoingSlide.slide.author.trim()}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* BACK FACE — Luxury Embossed Gold & Midnight Obsidian Reverse (visible during 360°/720° 3D flips!) */}
        <div
          className="absolute inset-0 flex flex-col items-center justify-center overflow-hidden rounded-[24px] border border-amber-300/60 bg-gradient-to-br from-[#1b1924] via-[#0e0f17] to-[#19140e] p-6 shadow-[0_32px_90px_rgba(0,0,0,0.88),0_0_50px_rgba(251,191,36,0.28)]"
          style={{
            transform: 'rotateY(180deg)',
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
          }}
        >
          <div className="flex h-full w-full flex-col items-center justify-center rounded-[16px] border border-amber-200/35 bg-gradient-to-b from-amber-200/[0.06] via-transparent to-amber-300/[0.08]">
            <span className="text-4xl text-amber-200/90 drop-shadow-[0_0_18px_rgba(251,191,36,0.75)]">✦</span>
            <p
              className="mt-3 text-lg italic tracking-[0.16em] text-amber-100/85"
              style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
            >
              Merry Christmas
            </p>
            <div className="mt-2 h-px w-20 bg-gradient-to-r from-transparent via-amber-200/60 to-transparent" />
          </div>
        </div>
      </div>

      {/* SEAMLESS CLOSE FRONT LAYER: Starry-Night Foil Envelope Front Pocket gliding in front of the tucking Polaroid */}
      <div
        ref={closeEnvFrontRef}
        aria-hidden="true"
        className="pointer-events-none absolute z-[52]"
        style={{
          width: '216px',
          height: '330px',
          opacity: 0,
          willChange: 'transform, opacity',
        }}
      >
        <OpenedEnvelopeFrontPocketSvg style={giftStyle} isSpecial={hasCinemaTitle} />
        {isMultiPhoto && (
          <div className="pointer-events-none absolute -right-2.5 top-6 z-30 rounded-full border border-amber-100/85 bg-gradient-to-br from-amber-200 via-amber-400 to-amber-600 px-2.5 py-1 text-[13px] font-bold leading-none text-amber-950 shadow-[0_3px_12px_rgba(251,191,36,0.72)]">
            ×{slides.length}
          </div>
        )}
      </div>
    </div>
  );
};
