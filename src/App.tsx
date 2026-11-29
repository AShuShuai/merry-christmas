import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ChristmasTreeCanvas, CanvasHandle } from './components/ChristmasTreeCanvas';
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
import { chimeAudio } from './utils/audio';

const SETTINGS_STORAGE_KEY = 'christmas_tree_settings_v9';
const PREVIOUS_SETTINGS_STORAGE_KEYS = [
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
  canvasRef: React.MutableRefObject<CanvasHandle | null>;
  isPhotoOpen: boolean;
  isPhotoClosing: boolean;
  selectedPhotoId?: string;
  openedPhotoIds: Set<string>;
  onSelectPhoto: (photo: MemoryPhoto, origin?: PhotoTransitionOrigin, variantIndex?: number) => void;
  onPhotoOriginUpdate: (photoId: string, origin: PhotoTransitionOrigin) => void;
  onRequestClosePhoto: () => void;
}

const ChristmasScene = React.memo<ChristmasSceneProps>(({
  settings,
  gestureState,
  portraitReady,
  onPortraitStatusUpdate,
  canvasRef,
  isPhotoOpen,
  isPhotoClosing,
  selectedPhotoId,
  openedPhotoIds,
  onSelectPhoto,
  onPhotoOriginUpdate,
  onRequestClosePhoto,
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
          gestureState.hasHand && !gestureState.isPinchReady && !gestureState.isPinching
            ? gestureState.deltaX
            : 0
        }
        gestureDeltaY={
          gestureState.hasHand && !gestureState.isPinchReady && !gestureState.isPinching
            ? gestureState.deltaY
            : 0
        }
        onPortraitStatusUpdate={onPortraitStatusUpdate}
        onCameraUpdate={handleCameraUpdate}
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
        return {
          ...DEFAULT_SETTINGS,
          ...savedSettings,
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
            // Enforce optimized lightweight particle budgets when upgrading from older settings
            totalPoints: DEFAULT_SETTINGS.totalPoints,
            orbitCount: DEFAULT_SETTINGS.orbitCount,
            petalCount: DEFAULT_SETTINGS.petalCount,
            sparkleCount: DEFAULT_SETTINGS.sparkleCount,
            meteorCount: DEFAULT_SETTINGS.meteorCount,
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
  const photoOpenRef = useRef(false);
  const closeRequestedRef = useRef(false);
  const handleSelectPhoto = useCallback(
    (photo: MemoryPhoto, origin?: PhotoTransitionOrigin, variantIndex: number = 0) => {
      closeRequestedRef.current = false;
      photoOpenRef.current = true;
      setIsPhotoClosing(false);
      selectedPhotoIdRef.current = photo.id;
      photoOriginRef.current = origin;

      const isFirstOpen = !openedPhotoIdsRef.current.has(photo.id);
      if (isFirstOpen) {
        const nextOpened = new Set(openedPhotoIdsRef.current);
        nextOpened.add(photo.id);
        openedPhotoIdsRef.current = nextOpened;
        setOpenedPhotoIds(nextOpened);
      }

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
    photoOriginRef.current = undefined;
    setPhotoOrigin(undefined);
    setSelectedPhoto(null);
  }, []);
  const requestPhotoClose = useCallback(() => {
    if (!photoOpenRef.current || closeRequestedRef.current) return;
    closeRequestedRef.current = true;
    setPhotoCloseRequest((request) => request + 1);
  }, []);

  // Sync to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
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

  // Gesture callback from MediaPipe hand tracker
  const handleGestureUpdate = useCallback((st: HandGestureState) => {
    setGestureState(st);

    // Keep the tree formed when no hand is visible; an open palm reveals the portrait.
    if (!st.hasHand || st.gesture === 'fist') {
      setSettings((prev) => (prev.treeState !== 'formed' ? { ...prev, treeState: 'formed' } : prev));
    } else if (st.gesture === 'open_palm') {
      setSettings((prev) => (prev.treeState !== 'dispersed' ? { ...prev, treeState: 'dispersed' } : prev));
    }

    // Fist ✊: Assemble tree back into conical Christmas tree & close modal
    if (st.gesture === 'fist') {
      requestPhotoClose();
    }
  }, [requestPhotoClose]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#02050c] select-none">
      <ChristmasScene
        settings={settings}
        gestureState={gestureState}
        portraitReady={portraitStatus.status === 'ready'}
        onPortraitStatusUpdate={handlePortraitStatusUpdate}
        canvasRef={canvasRef}
        isPhotoOpen={selectedPhoto !== null}
        isPhotoClosing={isPhotoClosing}
        selectedPhotoId={selectedPhoto?.id}
        openedPhotoIds={openedPhotoIds}
        onSelectPhoto={handleSelectPhoto}
        onPhotoOriginUpdate={handlePhotoOriginUpdate}
        onRequestClosePhoto={requestPhotoClose}
      />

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

      {/* Fullscreen Photo Lightbox & Secret Gift Unboxing Modal */}
      <PhotoLightbox
        key={selectedPhoto?.id ?? 'closed'}
        photo={selectedPhoto}
        origin={photoOrigin}
        getCurrentOrigin={getCurrentPhotoOrigin}
        closeRequest={photoCloseRequest}
        isFirstOpen={selectedPhotoMeta.isFirstOpen}
        packetVariant={selectedPhotoMeta.variantIndex}
        onCloseStart={handlePhotoCloseStart}
        onClose={handleClosePhoto}
      />
    </div>
  );
};

export default App;
