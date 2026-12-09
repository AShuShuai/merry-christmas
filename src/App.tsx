import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ChristmasTreeCanvas, CanvasHandle, IntroUIState } from './components/ChristmasTreeCanvas';
import { ControlsPanel } from './components/ControlsPanel';
import { FloatingPhotosOverlay } from './components/FloatingPhotosOverlay';
import { HandTrackingWebcam } from './components/HandTrackingWebcam';
import { PhotoLightbox } from './components/PhotoLightbox';
import {
  TreeSettings,
  HandGestureState,
  MemoryPhoto,
  PhotoTransitionOrigin,
  PortraitLoadStatus,
} from './types';
import { DEFAULT_SETTINGS } from './config/themes';
import { DEFAULT_PHOTOS } from './config/defaultPhotos';
import { chimeAudio } from './utils/audio';

const SETTINGS_STORAGE_KEY = 'christmas_tree_settings_v10';
const serializePhotoSig = (p: MemoryPhoto) => {
  const slidesSig = p.slides
    ? p.slides.map((s) => `${s.url}:${s.title ?? ''}:${s.subtitle ?? ''}:${s.author ?? ''}`).join(',')
    : '';
  return `${p.id}|${p.url}|${p.title}|${p.subtitle ?? ''}|${p.author ?? ''}|${p.cinemaTitle ?? ''}|${p.cinemaSubtitle ?? ''}|${slidesSig}`;
};
const DEFAULT_PHOTOS_SIGNATURE = DEFAULT_PHOTOS.map(serializePhotoSig).join(';');
const PREVIOUS_SETTINGS_STORAGE_KEYS = [
  'christmas_tree_settings_v9',
  'christmas_tree_settings_v8',
  'christmas_tree_settings_v7',
  'christmas_tree_settings_v6',
  'christmas_tree_settings_v5',
  'christmas_tree_settings_v4',
  'christmas_tree_settings_v3',
];

interface ChristmasSceneProps {
  settings: TreeSettings;
  gestureState: HandGestureState;
  portraitReady: boolean;
  onPortraitStatusUpdate: (status: PortraitLoadStatus, message?: string) => void;
  onIntroFrameUpdate: (state: IntroUIState) => void;
  canvasRef: React.MutableRefObject<CanvasHandle | null>;
  isPhotoOpen: boolean;
  isPhotoClosing: boolean;
  selectedPhotoId?: string;
  openedPhotoIds: Set<string>;
  onSelectPhoto: (photo: MemoryPhoto, origin?: PhotoTransitionOrigin, variantIndex?: number) => void;
  onPhotoOriginUpdate: (photoId: string, origin: PhotoTransitionOrigin) => void;
  onRequestClosePhoto: () => void;
  onPinchWhilePhotoOpen: (cursorX: number) => void;
}

const ChristmasScene = React.memo<ChristmasSceneProps>(({
  settings,
  gestureState,
  portraitReady,
  onPortraitStatusUpdate,
  onIntroFrameUpdate,
  canvasRef,
  isPhotoOpen,
  isPhotoClosing,
  selectedPhotoId,
  openedPhotoIds,
  onSelectPhoto,
  onPhotoOriginUpdate,
  onRequestClosePhoto,
  onPinchWhilePhotoOpen,
}) => {
  const [cameraState, setCameraState] = useState({
    yaw: 0,
    pitch: 0,
    width: 0,
    height: 0,
    focal: 800,
    scatter: 0,
    intro: 0,
  });

  const handleCameraUpdate = useCallback(
    (
      yaw: number,
      pitch: number,
      width: number,
      height: number,
      focal: number,
      scatter: number,
      intro: number
    ) => {
      setCameraState((prev) => {
        if (
          Math.abs(prev.yaw - yaw) < 0.002 &&
          Math.abs(prev.pitch - pitch) < 0.002 &&
          Math.abs(prev.scatter - scatter) < 0.003 &&
          Math.abs(prev.intro - intro) < 0.003 &&
          prev.width === width &&
          prev.height === height
        ) {
          return prev;
        }
        return { yaw, pitch, width, height, focal, scatter, intro };
      });
    },
    []
  );

  return (
    <>
      <ChristmasTreeCanvas
        ref={canvasRef}
        settings={settings}
        gestureDeltaX={
          settings.treeState === 'formed' &&
          gestureState.hasHand &&
          !gestureState.isPinchReady &&
          !gestureState.isPinching
            ? gestureState.deltaX
            : 0
        }
        gestureDeltaY={
          settings.treeState === 'formed' &&
          gestureState.hasHand &&
          !gestureState.isPinchReady &&
          !gestureState.isPinching
            ? gestureState.deltaY
            : 0
        }
        onPortraitStatusUpdate={onPortraitStatusUpdate}
        onCameraUpdate={handleCameraUpdate}
        onIntroFrameUpdate={onIntroFrameUpdate}
      />
      {settings.showPhotos && (
        <FloatingPhotosOverlay
          photos={settings.photos}
          yaw={cameraState.yaw}
          pitch={cameraState.pitch}
          width={cameraState.width}
          height={cameraState.height}
          focal={cameraState.focal}
          scatter={cameraState.scatter}
          introProgress={cameraState.intro}
          treeIsDispersed={settings.treeState === 'dispersed'}
          portraitReady={portraitReady}
          gestureState={gestureState}
          openedPhotoIds={openedPhotoIds}
          onSelectPhoto={onSelectPhoto}
          selectedPhotoId={selectedPhotoId}
          onPhotoOriginUpdate={onPhotoOriginUpdate}
          isPhotoOpen={isPhotoOpen}
          isPhotoClosing={isPhotoClosing}
          onRequestClosePhoto={onRequestClosePhoto}
          onPinchWhilePhotoOpen={onPinchWhilePhotoOpen}
        />
      )}
    </>
  );
});

export const App: React.FC = () => {
  const [settings, setSettings] = useState<TreeSettings>(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (saved) {
        const savedSettings = JSON.parse(saved);
        delete savedSettings.webcamEnabled;
        const photosUpToDate = savedSettings.defaultPhotosSignature === DEFAULT_PHOTOS_SIGNATURE;
        const customUploads: MemoryPhoto[] = Array.isArray(savedSettings.photos)
          ? savedSettings.photos.filter(
              (p: MemoryPhoto) => typeof p?.url === 'string' && p.url.startsWith('data:')
            )
          : [];
        return {
          ...DEFAULT_SETTINGS,
          ...savedSettings,
          photos: photosUpToDate ? savedSettings.photos : [...DEFAULT_PHOTOS, ...customUploads],
          themeId: savedSettings.themeId === 'frozen' ? DEFAULT_SETTINGS.themeId : savedSettings.themeId,
          treeState: 'formed',
        };
      }
      for (const storageKey of PREVIOUS_SETTINGS_STORAGE_KEYS) {
        const previousSettings = localStorage.getItem(storageKey);
        if (previousSettings) {
          const savedSettings = JSON.parse(previousSettings);
          delete savedSettings.webcamEnabled;
          return {
            ...DEFAULT_SETTINGS,
            ...savedSettings,
            // Enforce optimized lightweight particle budgets & refreshed curated photos when upgrading
            totalPoints: DEFAULT_SETTINGS.totalPoints,
            orbitCount: DEFAULT_SETTINGS.orbitCount,
            petalCount: DEFAULT_SETTINGS.petalCount,
            sparkleCount: DEFAULT_SETTINGS.sparkleCount,
            meteorCount: DEFAULT_SETTINGS.meteorCount,
            photos: DEFAULT_PHOTOS,
            themeId: savedSettings.themeId === 'frozen' ? DEFAULT_SETTINGS.themeId : savedSettings.themeId,
            treeState: 'formed',
          };
        }
      }
    } catch {
      // fallback
    }
    // Fall back to the default theme when there are no saved settings.
    return DEFAULT_SETTINGS;
  });

  const canvasRef = useRef<CanvasHandle | null>(null);
  const [introUI, setIntroUI] = useState<IntroUIState>({
    mode: 'waiting',
    uiAlpha: 0,
    letterboxRatio: 0,
    titleCardOpacity: 0,
    titleText: 'A Christmas Night',
    subtitleText: 'For Chiara',
    shotIndex: 0,
  });
  const introModeRef = useRef<IntroUIState['mode']>('waiting');
  const handleIntroFrameUpdate = useCallback((next: IntroUIState) => {
    introModeRef.current = next.mode;
    setIntroUI(next);
  }, []);
  const handleStartIntro = useCallback(() => {
    canvasRef.current?.startIntro();
  }, []);
  const handleSkipIntro = useCallback(() => {
    canvasRef.current?.skipIntro();
  }, []);

  // Keyboard shortcuts during cinematic intro: Enter/Space to start veil, Esc/Space to softly skip intro
  useEffect(() => {
    if (introUI.mode === 'complete') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (introUI.mode === 'waiting' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        canvasRef.current?.startIntro();
      } else if (introUI.mode === 'playing' && (e.key === 'Escape' || e.key === ' ')) {
        e.preventDefault();
        canvasRef.current?.skipIntro();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [introUI.mode]);

  const [portraitStatus, setPortraitStatus] = useState<{
    status: PortraitLoadStatus;
    message?: string;
  }>({ status: 'loading' });
  const handlePortraitStatusUpdate = useCallback(
    (status: PortraitLoadStatus, message?: string) => setPortraitStatus({ status, message }),
    []
  );

  // Hand Tracking Gesture State
  const [gestureState, setGestureState] = useState<HandGestureState>({
    hasHand: false,
    gesture: 'none',
    cursorX: 0.5,
    cursorY: 0.5,
    deltaX: 0,
    deltaY: 0,
    pinchDistance: 1,
    isPinchReady: false,
    isPinching: false,
  });

  // Selected Memory Photo for Lightbox Modal + Secret Gift Opened Tracker
  const [openedPhotoIds, setOpenedPhotoIds] = useState<Set<string>>(() => new Set());
  const openedPhotoIdsRef = useRef<Set<string>>(new Set());
  const [selectedPhoto, setSelectedPhoto] = useState<MemoryPhoto | null>(null);
  const [selectedPhotoMeta, setSelectedPhotoMeta] = useState<{ isFirstOpen: boolean; variantIndex: number }>({
    isFirstOpen: false,
    variantIndex: 0,
  });
  const [photoOrigin, setPhotoOrigin] = useState<PhotoTransitionOrigin | undefined>();
  const [isPhotoClosing, setIsPhotoClosing] = useState(false);
  const photoOriginRef = useRef<PhotoTransitionOrigin | undefined>();
  const selectedPhotoIdRef = useRef<string | null>(null);
  const [photoCloseRequest, setPhotoCloseRequest] = useState(0);
  const [photoNavRequest, setPhotoNavRequest] = useState<{ dir: -1 | 1; seq: number }>({ dir: 1, seq: 0 });
  const selectedPhotoSlideCountRef = useRef(1);
  const photoPinchReadyAtRef = useRef(0);
  const photoOpenRef = useRef(false);
  const closeRequestedRef = useRef(false);
  const handleSelectPhoto = useCallback(
    (photo: MemoryPhoto, origin?: PhotoTransitionOrigin, variantIndex: number = 0) => {
      closeRequestedRef.current = false;
      photoOpenRef.current = true;
      setIsPhotoClosing(false);
      selectedPhotoIdRef.current = photo.id;
      selectedPhotoSlideCountRef.current =
        photo.slides && photo.slides.length > 1 ? photo.slides.length : 1;
      photoOriginRef.current = origin;

      const isFirstOpen = !openedPhotoIdsRef.current.has(photo.id);
      if (isFirstOpen) {
        const nextOpened = new Set(openedPhotoIdsRef.current);
        nextOpened.add(photo.id);
        openedPhotoIdsRef.current = nextOpened;
        setOpenedPhotoIds(nextOpened);
      }

      // Guard against accidental hand pinch during cinema title intro / 3D gift unboxing
      const hasCinema = Boolean(photo.cinemaTitle?.trim());
      const introGuardMs = hasCinema
        ? isFirstOpen
          ? 4200
          : 3400
        : isFirstOpen
          ? 1450
          : 650;
      photoPinchReadyAtRef.current = performance.now() + introGuardMs;

      setSelectedPhotoMeta({ isFirstOpen, variantIndex });
      setPhotoOrigin(origin);
      setSelectedPhoto(photo);
    },
    []
  );
  const handlePhotoOriginUpdate = useCallback((photoId: string, origin: PhotoTransitionOrigin) => {
    if (selectedPhotoIdRef.current === photoId) {
      photoOriginRef.current = origin;
    }
  }, []);
  const handlePhotoCloseStart = useCallback(() => setIsPhotoClosing(true), []);
  const getCurrentPhotoOrigin = useCallback(() => photoOriginRef.current, []);
  const handleClosePhoto = useCallback(() => {
    photoOpenRef.current = false;
    closeRequestedRef.current = false;
    setIsPhotoClosing(false);
    selectedPhotoIdRef.current = null;
    selectedPhotoSlideCountRef.current = 1;
    photoOriginRef.current = undefined;
    setPhotoOrigin(undefined);
    setSelectedPhoto(null);
  }, []);
  const requestPhotoClose = useCallback(() => {
    if (!photoOpenRef.current || closeRequestedRef.current) return;
    closeRequestedRef.current = true;
    setPhotoCloseRequest((request) => request + 1);
  }, []);
  const handlePinchWhilePhotoOpen = useCallback(
    (cursorX: number) => {
      if (!photoOpenRef.current || closeRequestedRef.current) return;
      // Ignore accidental hand jitter while the cinema title / 3D gift unboxing is still revealing the photo
      if (performance.now() < photoPinchReadyAtRef.current) return;
      if (selectedPhotoSlideCountRef.current > 1) {
        if (cursorX < 0.42) {
          setPhotoNavRequest((prev) => ({ dir: -1, seq: prev.seq + 1 }));
        } else {
          // Center or right pinch always advances (1 -> 2 -> ... -> N -> ✓ auto-close on final slide!)
          setPhotoNavRequest((prev) => ({ dir: 1, seq: prev.seq + 1 }));
        }
        return;
      }
      chimeAudio.playChime(784, 0.12);
      requestPhotoClose();
    },
    [requestPhotoClose]
  );

  // Automatically sync curated DEFAULT_PHOTOS even across live Vite HMR updates!
  const syncedPhotosSigRef = useRef<string>('');
  useEffect(() => {
    if (syncedPhotosSigRef.current === DEFAULT_PHOTOS_SIGNATURE) return;
    syncedPhotosSigRef.current = DEFAULT_PHOTOS_SIGNATURE;
    setSettings((prev) => {
      const currentSig = prev.photos
        .filter((p) => !p.url.startsWith('data:'))
        .map(serializePhotoSig)
        .join(';');
      if (currentSig === DEFAULT_PHOTOS_SIGNATURE) return prev;
      const customUploads = prev.photos.filter((p) => p.url.startsWith('data:'));
      return {
        ...prev,
        photos: [...DEFAULT_PHOTOS, ...customUploads],
      };
    });
  }, []);

  // Sync to localStorage (with current curated photos signature)
  useEffect(() => {
    try {
      localStorage.setItem(
        SETTINGS_STORAGE_KEY,
        JSON.stringify({ ...settings, defaultPhotosSignature: DEFAULT_PHOTOS_SIGNATURE })
      );
    } catch {
      // ignore
    }
  }, [settings]);

  // Audio Toggle
  const handleToggleAudio = useCallback(() => {
    const nextState = !settings.musicEnabled;
    setSettings((prev) => ({ ...prev, musicEnabled: nextState }));
    chimeAudio.setLoop(nextState);
  }, [settings.musicEnabled]);

  // Debounced gesture state timers so an accidental micro-fist or brief hand blur NEVER misfires or resets the scene!
  const gestureHoldTimerRef = useRef<number | null>(null);
  const pendingTreeStateRef = useRef<'formed' | 'dispersed' | null>(null);
  const treeStateRef = useRef<'formed' | 'dispersed'>(settings.treeState);
  treeStateRef.current = settings.treeState;

  const clearPendingTreeTransition = useCallback(() => {
    if (gestureHoldTimerRef.current !== null) {
      window.clearTimeout(gestureHoldTimerRef.current);
      gestureHoldTimerRef.current = null;
    }
    pendingTreeStateRef.current = null;
  }, []);

  useEffect(() => clearPendingTreeTransition, [clearPendingTreeTransition]);

  // Gesture callback from MediaPipe hand tracker (strictly locked until cinematic intro completes!)
  const handleGestureUpdate = useCallback((st: HandGestureState) => {
    if (introModeRef.current !== 'complete') {
      clearPendingTreeTransition();
      return;
    }
    setGestureState(st);

    const scheduleTreeState = (nextState: 'formed' | 'dispersed', delayMs: number, closePhotoOnFire: boolean) => {
      if (treeStateRef.current === nextState) {
        clearPendingTreeTransition();
        return;
      }
      if (pendingTreeStateRef.current === nextState && gestureHoldTimerRef.current !== null) {
        return;
      }
      clearPendingTreeTransition();
      if (delayMs <= 0) {
        setSettings((prev) => (prev.treeState !== nextState ? { ...prev, treeState: nextState } : prev));
        if (closePhotoOnFire) requestPhotoClose();
        return;
      }
      pendingTreeStateRef.current = nextState;
      gestureHoldTimerRef.current = window.setTimeout(() => {
        gestureHoldTimerRef.current = null;
        pendingTreeStateRef.current = null;
        setSettings((prev) => (prev.treeState !== nextState ? { ...prev, treeState: nextState } : prev));
        if (closePhotoOnFire) requestPhotoClose();
      }, delayMs);
    };

    if (st.gesture === 'open_palm') {
      // Immediately cancel any accidental pending fist/no-hand collapse!
      // If recovering back to portrait mid-animation, respond immediately; from resting tree, crisp 120ms confirm.
      const openDelay = pendingTreeStateRef.current === 'formed' ? 0 : 120;
      scheduleTreeState('dispersed', openDelay, false);
    } else if (st.gesture === 'fist') {
      // Require intentional 280ms fist hold so an accidental brief fist while gesturing NEVER triggers collapse!
      scheduleTreeState('formed', 280, true);
    } else if (!st.hasHand) {
      // Grace period (420ms) when hand momentarily leaves webcam or blurs so portrait & open photo stay steady!
      scheduleTreeState('formed', 420, false);
    } else {
      // Neutral poses (move / pinch_ready / pinch): cancel any accidental pending fist collapse!
      if (pendingTreeStateRef.current === 'formed') {
        clearPendingTreeTransition();
      }
    }
  }, [requestPhotoClose, clearPendingTreeTransition]);

  const titleWords = introUI.titleText.split(/\s+/).filter(Boolean);
  const isUiInteractive = introUI.uiAlpha > 0.01;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#02050c] select-none">
      <ChristmasScene
        settings={settings}
        gestureState={gestureState}
        portraitReady={portraitStatus.status === 'ready'}
        onPortraitStatusUpdate={handlePortraitStatusUpdate}
        onIntroFrameUpdate={handleIntroFrameUpdate}
        canvasRef={canvasRef}
        isPhotoOpen={selectedPhoto !== null}
        isPhotoClosing={isPhotoClosing}
        selectedPhotoId={selectedPhoto?.id}
        openedPhotoIds={openedPhotoIds}
        onSelectPhoto={handleSelectPhoto}
        onPhotoOriginUpdate={handlePhotoOriginUpdate}
        onRequestClosePhoto={requestPhotoClose}
        onPinchWhilePhotoOpen={handlePinchWhilePhotoOpen}
      />

      {/* 2.39:1 Cinema Letterbox Bars (GPU-composited scaleY, smooth retraction in Shot 5) */}
      {introUI.letterboxRatio > 0.002 && (
        <>
          <div
            aria-hidden="true"
            className="fixed top-0 left-0 right-0 z-[55] bg-black pointer-events-none"
            style={{
              height: 'clamp(36px, 11.2vh, 108px)',
              transform: `scaleY(${introUI.letterboxRatio})`,
              transformOrigin: 'top center',
              willChange: 'transform',
            }}
          />
          <div
            aria-hidden="true"
            className="fixed bottom-0 left-0 right-0 z-[55] bg-black pointer-events-none"
            style={{
              height: 'clamp(36px, 11.2vh, 108px)',
              transform: `scaleY(${introUI.letterboxRatio})`,
              transformOrigin: 'bottom center',
              willChange: 'transform',
            }}
          />
        </>
      )}

      {/* Shot 1 Opening Cinema Title Card (Playfair Display Italic Gold, blur-to-sharp word-by-word) */}
      {introUI.mode === 'playing' && introUI.titleCardOpacity > 0.01 && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center px-6 text-center pointer-events-none"
          style={{ opacity: introUI.titleCardOpacity }}
        >
          <h1
            className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1 text-3xl sm:text-5xl md:text-6xl font-semibold italic tracking-wide"
            style={{
              fontFamily: '"Playfair Display", Georgia, serif',
              backgroundImage: 'linear-gradient(180deg, #fffdf4 0%, #fde68a 48%, #f59e0b 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              filter: 'drop-shadow(0 0 24px rgba(251, 191, 36, 0.45))',
            }}
          >
            {titleWords.map((word, idx) => (
              <span
                key={`${word}-${idx}`}
                className="inline-block opacity-0"
                style={{
                  animation: 'cinemaWordReveal 0.85s cubic-bezier(0.16, 1, 0.3, 1) forwards',
                  animationDelay: `${0.14 + idx * 0.16}s`,
                }}
              >
                {word}
              </span>
            ))}
          </h1>
          <div
            className="mt-4 h-[1px] w-40 sm:w-56 opacity-0"
            style={{
              background: 'linear-gradient(90deg, transparent, rgba(253, 224, 138, 0.9), transparent)',
              animation: 'cinemaFlareExpand 1.1s cubic-bezier(0.16, 1, 0.3, 1) 0.45s forwards',
            }}
          />
          <p
            className="mt-3.5 text-xs sm:text-sm uppercase tracking-[0.26em] text-amber-100/85 opacity-0"
            style={{
              fontFamily: '"Cinzel", "Playfair Display", Georgia, serif',
              animation: 'cinemaSubtitleFade 0.95s ease-out 0.62s forwards',
            }}
          >
            {introUI.subtitleText}
          </p>
        </div>
      )}

      {/* Autoplay-Unlock Minimalist Start Veil (rendered directly over the live snowy starry sky) */}
      {introUI.mode === 'waiting' && (
        <div className="fixed inset-0 z-[65] flex flex-col items-center justify-center bg-[#02050c]/20 px-6 text-center">
          <div className="flex flex-col items-center">
            <div
              className="mb-5 h-[1px] w-24"
              style={{
                background: 'linear-gradient(90deg, transparent, rgba(253, 224, 138, 0.72), transparent)',
              }}
            />
            <p
              className="mb-2 text-xs sm:text-sm uppercase tracking-[0.32em] text-amber-200/75"
              style={{ fontFamily: '"Cinzel", Georgia, serif' }}
            >
              For Chiara
            </p>
            <h1
              className="mb-8 text-3xl sm:text-5xl italic font-semibold tracking-wide text-amber-50/95"
              style={{
                fontFamily: '"Playfair Display", Georgia, serif',
                textShadow: '0 0 28px rgba(251, 191, 36, 0.32)',
              }}
            >
              A Christmas Night
            </h1>

            <button
              type="button"
              onClick={handleStartIntro}
              className="group relative inline-flex items-center gap-3 rounded-full border border-amber-200/45 bg-amber-200/[0.08] px-8 py-3 text-sm font-medium tracking-[0.2em] uppercase text-amber-50 backdrop-blur-md transition-all duration-500 hover:border-amber-200/85 hover:bg-amber-200/[0.16] hover:shadow-[0_0_32px_rgba(251,191,36,0.28)] active:scale-95"
              style={{ fontFamily: '"Cinzel", Georgia, serif' }}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-amber-300 shadow-[0_0_10px_#fde047] transition-transform duration-500 group-hover:scale-125" />
              <span>Apri</span>
            </button>

            <span className="mt-4 text-[11px] tracking-wider text-white/45">
              Tocca per attivare l&apos;audio e iniziare
            </span>
          </div>
        </div>
      )}

      {/* Discrete Cinema Skip Pill ("Salta intro ->") — performs smooth 0.65s handoff blend */}
      {introUI.mode === 'playing' && (
        <button
          type="button"
          onClick={handleSkipIntro}
          className="fixed bottom-4 right-5 z-[70] rounded-full border border-white/20 bg-black/45 px-3.5 py-1.5 text-[11px] font-medium tracking-wide text-white/75 backdrop-blur-md transition-all duration-300 hover:border-amber-200/55 hover:bg-black/65 hover:text-amber-100"
        >
          Salta intro →
        </button>
      )}

      {/* Main Interactive UI & Webcam Preview (fades in smoothly during the final 0.9s of Shot 5) */}
      <div
        aria-hidden={!isUiInteractive}
        style={{
          opacity: introUI.uiAlpha,
          visibility: isUiInteractive ? 'visible' : 'hidden',
        }}
      >
        <HandTrackingWebcam
          onGesture={handleGestureUpdate}
        />

        {/* Floating Controls Overlay */}
        <ControlsPanel
          settings={settings}
          onUpdateSettings={setSettings}
          portraitStatus={portraitStatus}
          canvasRef={canvasRef}
          onToggleAudio={handleToggleAudio}
        />
      </div>

      {/* Fullscreen Photo Lightbox & Secret Gift Unboxing Modal */}
      <PhotoLightbox
        key={selectedPhoto?.id ?? 'closed'}
        photo={selectedPhoto}
        origin={photoOrigin}
        getCurrentOrigin={getCurrentPhotoOrigin}
        closeRequest={photoCloseRequest}
        navRequest={photoNavRequest}
        hasHand={gestureState.hasHand}
        handCursorX={gestureState.cursorX}
        isFirstOpen={selectedPhotoMeta.isFirstOpen}
        packetVariant={selectedPhotoMeta.variantIndex}
        onCloseStart={handlePhotoCloseStart}
        onClose={handleClosePhoto}
      />
    </div>
  );
};

export default App;
