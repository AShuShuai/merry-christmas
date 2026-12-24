import { FilesetResolver, HandLandmarker, HandLandmarkerResult } from '@mediapipe/tasks-vision';
import { HandGestureState } from '../types';

export type GestureCallback = (state: HandGestureState) => void;
export type CameraStatus =
  | 'idle'
  | 'starting'
  | 'ready'
  | 'permission_denied'
  | 'no_camera'
  | 'error';
export type StatusCallback = (status: CameraStatus, detail?: string) => void;

type InitResult = 'ready' | 'cancelled' | 'failed';
type HandLandmark = { x: number; y: number; z?: number };

function landmarkDistance(a: HandLandmark, b: HandLandmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));
}

function landmarkDistance2D(a: HandLandmark, b: HandLandmark, aspect: number = 1): number {
  return Math.hypot((a.x - b.x) * aspect, a.y - b.y);
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function fingerExtension(
  wrist: HandLandmark,
  mcp: HandLandmark,
  pip: HandLandmark,
  tip: HandLandmark
): number {
  const first = { x: mcp.x - pip.x, y: mcp.y - pip.y, z: (mcp.z ?? 0) - (pip.z ?? 0) };
  const second = { x: tip.x - pip.x, y: tip.y - pip.y, z: (tip.z ?? 0) - (pip.z ?? 0) };
  const lengths = landmarkDistance(first, { x: 0, y: 0, z: 0 }) *
    landmarkDistance(second, { x: 0, y: 0, z: 0 });
  const dot = first.x * second.x + first.y * second.y + first.z * second.z;
  const angle = lengths > 0
    ? Math.acos(Math.max(-1, Math.min(1, dot / lengths))) * 180 / Math.PI
    : 0;
  const angleExtension = clamp01((angle - 60) / 82);
  const mcpDistance = landmarkDistance(mcp, wrist);
  const reachRatio = landmarkDistance(tip, wrist) / Math.max(mcpDistance, 0.0001);
  const reachExtension = clamp01((reachRatio - 1.08) / 0.55);

  return clamp01(angleExtension * 0.7 + reachExtension * 0.3);
}

class HandTrackerEngine {
  private handLandmarker: HandLandmarker | null = null;
  private landmarkerDelegate: 'GPU' | 'CPU' = 'GPU';
  private isSwitchingToCpu: boolean = false;
  private isRunning: boolean = false;
  private animFrameId: number | null = null;
  private lastVideoTime: number = -1;
  private lastInferenceTime: number = 0;
  private generation: number = 0;
  private initPromise: Promise<InitResult> | null = null;

  private videoEl: HTMLVideoElement | null = null;
  private canvasEl: HTMLCanvasElement | null = null;
  private canvasCtx: CanvasRenderingContext2D | null = null;
  private onGestureCallback: GestureCallback | null = null;
  private onStatusCallback: StatusCallback | null = null;

  private lastHandX: number | null = null;
  private lastHandY: number | null = null;
  private smoothCursorX: number | null = null;
  private smoothCursorY: number | null = null;
  private isPinchReady: boolean = false;
  private pinchReadyEnteredAt: number = 0;
  private pinchReadyExitFrames: number = 0;
  private pinchReadyBaseline: number = 0.55;
  private isPinching: boolean = false;
  private smoothedPinchDistance: number | null = null;
  private pinchLastStrictTime: number = 0;
  private pinchStartFrames: number = 0;
  private smoothDeltaX: number = 0;
  private smoothDeltaY: number = 0;
  private lastEmittedHasHand: boolean = false;
  private lastEmittedGesture: HandGestureState['gesture'] = 'none';
  private lastEmittedPinchReady: boolean = false;
  private lastEmittedPinching: boolean = false;
  private lastEmittedCursorX: number = -1;
  private lastEmittedCursorY: number = -1;
  private lastEmittedPinchDistance: number = 1;

  public init(
    video: HTMLVideoElement,
    canvas: HTMLCanvasElement,
    onGesture: GestureCallback,
    onStatus?: StatusCallback
  ): Promise<boolean> {
    if (this.isRunning) {
      this.onGestureCallback = onGesture;
      this.onStatusCallback = onStatus ?? this.onStatusCallback;
      this.onStatusCallback?.('ready');
      return Promise.resolve(true);
    }

    if (this.initPromise) {
      return this.initPromise.then((result) => {
        if (result === 'failed') return false;
        if (result === 'ready' && this.isRunning) {
          this.onGestureCallback = onGesture;
          this.onStatusCallback = onStatus ?? this.onStatusCallback;
          this.onStatusCallback?.('ready');
          return true;
        }
        return this.init(video, canvas, onGesture, onStatus);
      });
    }

    const initialization = this.initialize(video, canvas, onGesture, onStatus);
    const queuedInitialization = initialization.then((result) => {
      if (this.initPromise === queuedInitialization) this.initPromise = null;
      return result;
    });
    this.initPromise = queuedInitialization;

    return queuedInitialization.then((result) => result === 'ready');
  }

  private async createLandmarker(preferDelegate: 'GPU' | 'CPU'): Promise<HandLandmarker> {
    const vision = await FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm'
    );
    const modelAssetPath =
      'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

    if (preferDelegate === 'GPU') {
      try {
        const landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numHands: 1,
        });
        this.landmarkerDelegate = 'GPU';
        return landmarker;
      } catch {
        // Automatic CPU fallback for restricted WebGL / Safari GPU environments
      }
    }

    const cpuLandmarker = await HandLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath, delegate: 'CPU' },
      runningMode: 'VIDEO',
      numHands: 1,
    });
    this.landmarkerDelegate = 'CPU';
    return cpuLandmarker;
  }

  private async requestCameraStream(): Promise<MediaStream> {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      throw Object.assign(new Error('Camera API non disponibile (serve HTTPS)'), {
        name: 'NotSupportedError',
      });
    }

    // Attempt 1: Lightweight 320x240 front camera without strict frameRate caps
    // (avoids OverconstrainedError on macOS FaceTime HD / Continuity Cameras!)
    try {
      return await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 320 },
          height: { ideal: 240 },
          facingMode: 'user',
        },
        audio: false,
      });
    } catch (firstErr) {
      const errName = firstErr instanceof DOMException ? firstErr.name : '';
      // If user explicitly denied permission or no camera exists, don't prompt twice
      if (
        errName === 'NotAllowedError' ||
        errName === 'PermissionDeniedError' ||
        errName === 'NotFoundError' ||
        errName === 'DevicesNotFoundError'
      ) {
        throw firstErr;
      }
      // Attempt 2: Plain universal fallback for any macOS / Continuity / external webcam
      return await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false,
      });
    }
  }

  private async initialize(
    video: HTMLVideoElement,
    canvas: HTMLCanvasElement,
    onGesture: GestureCallback,
    onStatus?: StatusCallback
  ): Promise<InitResult> {
    const generation = ++this.generation;
    this.videoEl = video;
    this.canvasEl = canvas;
    this.canvasCtx = canvas.getContext('2d');
    this.onGestureCallback = onGesture;
    this.onStatusCallback = onStatus ?? null;
    this.lastVideoTime = -1;
    this.lastInferenceTime = 0;
    this.lastEmittedHasHand = false;
    this.onStatusCallback?.('starting');

    try {
      // 1. Open camera stream FIRST (crucial on macOS/Safari so user gesture stays fresh
      //    and live camera preview appears immediately while MediaPipe WASM loads!)
      const stream = await this.requestCameraStream();

      if (generation !== this.generation) {
        stream.getTracks().forEach((track) => track.stop());
        return 'cancelled';
      }

      video.muted = true;
      video.playsInline = true;
      video.setAttribute('playsinline', 'true');
      video.srcObject = stream;

      await new Promise<void>((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timeoutId);
          resolve();
        };
        const playVideo = () => {
          video.play().then(finish).catch(finish);
        };
        const timeoutId = window.setTimeout(finish, 3000);
        if (video.readyState >= 1) playVideo();
        else video.onloadedmetadata = playVideo;
      });

      if (generation !== this.generation) {
        stream.getTracks().forEach((track) => track.stop());
        video.srcObject = null;
        return 'cancelled';
      }

      // 2. Load MediaPipe HandLandmarker (GPU primary, automatic CPU fallback)
      if (!this.handLandmarker) {
        const landmarker = await this.createLandmarker('GPU');

        if (generation !== this.generation) {
          landmarker.close();
          return 'cancelled';
        }

        this.handLandmarker = landmarker;
      }

      this.isRunning = true;
      this.onStatusCallback?.('ready');
      this.startLoop();
      return 'ready';
    } catch (err) {
      if (generation !== this.generation) return 'cancelled';
      console.error('HandTracker init error:', err);
      const errName = err instanceof DOMException || err instanceof Error ? err.name : '';
      const errMsg = err instanceof Error ? err.message : '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        this.onStatusCallback?.('permission_denied', errMsg);
      } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        this.onStatusCallback?.('no_camera', errMsg);
      } else {
        this.onStatusCallback?.('error', errMsg);
      }
      this.stop();
      return 'failed';
    }
  }

  public stop() {
    this.generation += 1;
    this.isRunning = false;
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
    if (this.videoEl && this.videoEl.srcObject) {
      const stream = this.videoEl.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      this.videoEl.srcObject = null;
    }
    if (this.videoEl) this.videoEl.onloadedmetadata = null;
    if (this.canvasEl) {
      const ctx = this.canvasEl.getContext('2d');
      ctx?.clearRect(0, 0, this.canvasEl.width, this.canvasEl.height);
    }
    this.lastHandX = null;
    this.lastHandY = null;
    this.smoothCursorX = null;
    this.smoothCursorY = null;
    this.isPinchReady = false;
    this.pinchReadyEnteredAt = 0;
    this.pinchReadyExitFrames = 0;
    this.pinchReadyBaseline = 0.55;
    this.isPinching = false;
    this.smoothedPinchDistance = null;
    this.pinchLastStrictTime = 0;
    this.pinchStartFrames = 0;
    this.lastVideoTime = -1;
    this.lastInferenceTime = 0;
    this.smoothDeltaX = 0;
    this.smoothDeltaY = 0;
    this.lastEmittedHasHand = false;
    this.lastEmittedGesture = 'none';
    this.lastEmittedPinchReady = false;
    this.lastEmittedPinching = false;
    this.lastEmittedCursorX = -1;
    this.lastEmittedCursorY = -1;
    this.lastEmittedPinchDistance = 1;
    this.canvasCtx = null;
  }

  private startLoop() {
    const loop = () => {
      if (!this.isRunning || !this.videoEl) return;

      // Skip all webcam AI inference when browser tab is hidden
      if (!document.hidden) {
        const nowInMs = performance.now();
        // Adaptive inference throttling: ~22 FPS when hand is active (instant pinch & open-palm response!), ~8 FPS when idle
        const minIntervalMs = this.lastEmittedHasHand ? 45 : 130;
        if (
          !this.isSwitchingToCpu &&
          this.handLandmarker &&
          this.videoEl.readyState >= 2 &&
          this.videoEl.videoWidth > 0 &&
          this.videoEl.videoHeight > 0 &&
          this.videoEl.currentTime !== this.lastVideoTime &&
          nowInMs - this.lastInferenceTime >= minIntervalMs
        ) {
          this.lastVideoTime = this.videoEl.currentTime;
          this.lastInferenceTime = nowInMs;
          try {
            const results: HandLandmarkerResult = this.handLandmarker.detectForVideo(
              this.videoEl,
              nowInMs
            );
            this.processResults(results);
          } catch (inferErr) {
            // Safari WebGL2 GPU delegate can occasionally fail at first detectForVideo() frame:
            // transparently rebuild on CPU delegate instead of killing the tracking loop!
            if (this.landmarkerDelegate === 'GPU' && !this.isSwitchingToCpu) {
              console.warn('MediaPipe GPU inference failed, falling back to CPU:', inferErr);
              this.isSwitchingToCpu = true;
              const gen = this.generation;
              const prev = this.handLandmarker;
              this.handLandmarker = null;
              try {
                prev?.close();
              } catch {
                // ignore
              }
              void this.createLandmarker('CPU')
                .then((cpuLm) => {
                  if (gen !== this.generation) {
                    cpuLm.close();
                    return;
                  }
                  this.handLandmarker = cpuLm;
                })
                .catch((cpuErr) => {
                  console.error('MediaPipe CPU fallback failed:', cpuErr);
                })
                .finally(() => {
                  this.isSwitchingToCpu = false;
                });
            }
          }
        }
      }

      this.animFrameId = requestAnimationFrame(loop);
    };

    this.animFrameId = requestAnimationFrame(loop);
  }

  private processResults(results: HandLandmarkerResult) {
    if (!this.canvasEl || !this.videoEl) return;
    const ctx = this.canvasCtx ?? this.canvasEl.getContext('2d');
    if (!ctx) return;
    this.canvasCtx = ctx;

    const w = this.canvasEl.width;
    const h = this.canvasEl.height;

    if (!results.landmarks || results.landmarks.length === 0) {
      // No hand detected: avoid redundant React re-renders & canvas clears if already idle!
      if (!this.lastEmittedHasHand) {
        return;
      }

      ctx.clearRect(0, 0, w, h);
      this.lastHandX = null;
      this.lastHandY = null;
      this.smoothCursorX = null;
      this.smoothCursorY = null;
      this.isPinchReady = false;
      this.pinchReadyEnteredAt = 0;
      this.pinchReadyExitFrames = 0;
      this.pinchReadyBaseline = 0.55;
      this.isPinching = false;
      this.smoothedPinchDistance = null;
      this.pinchLastStrictTime = 0;
      this.pinchStartFrames = 0;
      this.smoothDeltaX = 0;
      this.smoothDeltaY = 0;
      this.lastEmittedHasHand = false;
      this.lastEmittedGesture = 'none';
      this.lastEmittedPinchReady = false;
      this.lastEmittedPinching = false;
      this.lastEmittedCursorX = 0.5;
      this.lastEmittedCursorY = 0.5;
      this.lastEmittedPinchDistance = 1;

      this.onGestureCallback?.({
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
      return;
    }

    ctx.clearRect(0, 0, w, h);
    const landmarks = results.landmarks[0];

    // Landmark references:
    // 0: Wrist
    // 4: Thumb Tip
    // 8: Index Tip
    // 12: Middle Tip
    // 16: Ring Tip
    // 20: Pinky Tip
    const wrist = landmarks[0];
    const thumb = landmarks[4];
    const indexTip = landmarks[8];
    const middleTip = landmarks[12];
    const ringTip = landmarks[16];
    const pinkyTip = landmarks[20];

    // True isotropic aspect ratio from webcam stream (prevents 4:3 width/height distortion in pinch distance!)
    const videoAspect =
      this.videoEl.videoWidth > 0 && this.videoEl.videoHeight > 0
        ? this.videoEl.videoWidth / this.videoEl.videoHeight
        : 4 / 3;

    // Reliable aspect-corrected 2D tip-to-tip distance normalized by 2D palm scale!
    const palmLength2D = Math.max(
      landmarkDistance2D(wrist, landmarks[9], videoAspect),
      landmarkDistance2D(landmarks[5], landmarks[17], videoAspect) * 1.15,
      0.001
    );
    const rawNormalizedPinchDistance =
      landmarkDistance2D(thumb, indexTip, videoAspect) / palmLength2D;

    // Balanced smoothing (0.62 weight to latest frame: eliminates 1-frame MediaPipe spikes while staying snappy!)
    this.smoothedPinchDistance = this.smoothedPinchDistance === null
      ? rawNormalizedPinchDistance
      : this.smoothedPinchDistance +
        (rawNormalizedPinchDistance - this.smoothedPinchDistance) * 0.62;
    const normalizedPinchDistance = this.smoothedPinchDistance;

    const nowMs = performance.now();

    // Rock-Steady Anatomical Cursor Anchor (index knuckle 65% + middle knuckle 35%):
    // Moves 1:1 with your hand and stays 100% STILL when opening/closing thumb & index to pinch (zero jump / zero dip!)
    const rawMirrorX = 1 - (landmarks[5].x * 0.65 + landmarks[9].x * 0.35);
    const rawMirrorY = landmarks[5].y * 0.65 + landmarks[9].y * 0.35;
    // Natural comfortable ergonomic active zone [0.16..0.84] x [0.15..0.85]
    const rawCursorX = clamp01((rawMirrorX - 0.16) / 0.68);
    const rawCursorY = clamp01((rawMirrorY - 0.15) / 0.70);

    // Clean, predictable linear smoothing (no rubbery speed-jumps!)
    if (this.smoothCursorX === null || this.smoothCursorY === null) {
      this.smoothCursorX = rawCursorX;
      this.smoothCursorY = rawCursorY;
    } else {
      const dx = rawCursorX - this.smoothCursorX;
      const dy = rawCursorY - this.smoothCursorY;
      // Tiny micro-jitter deadzone (< 0.0018) keeps cursor rock-solid when aiming still
      if (Math.hypot(dx, dy) > 0.0018) {
        const smoothAlpha = 0.48;
        this.smoothCursorX += dx * smoothAlpha;
        this.smoothCursorY += dy * smoothAlpha;
      }
    }
    const cursorX = this.smoothCursorX;
    const cursorY = this.smoothCursorY;

    // Use the palm center rather than the wrist to reduce rotation jitter.
    const currentHandX = 1 - (wrist.x + landmarks[5].x + landmarks[9].x + landmarks[13].x + landmarks[17].x) / 5;
    const currentHandY = (wrist.y + landmarks[5].y + landmarks[9].y + landmarks[13].y + landmarks[17].y) / 5;

    let deltaX = 0;
    let deltaY = 0;

    if (this.lastHandX !== null && this.lastHandY !== null) {
      const rawDeltaX = currentHandX - this.lastHandX;
      const rawDeltaY = currentHandY - this.lastHandY;
      const filteredDeltaX = Math.abs(rawDeltaX) < 0.0038 ? 0 : rawDeltaX;
      const filteredDeltaY = Math.abs(rawDeltaY) < 0.0038 ? 0 : rawDeltaY;
      this.smoothDeltaX = this.smoothDeltaX * 0.5 + filteredDeltaX * 0.5;
      this.smoothDeltaY = this.smoothDeltaY * 0.5 + filteredDeltaY * 0.5;
      this.smoothDeltaX = Math.max(-0.017, Math.min(0.017, this.smoothDeltaX));
      this.smoothDeltaY = Math.max(-0.017, Math.min(0.017, this.smoothDeltaY));
      deltaX = this.smoothDeltaX;
      deltaY = this.smoothDeltaY;
    }

    this.lastHandX = currentHandX;
    this.lastHandY = currentHandY;

    const extensions = [
      fingerExtension(wrist, landmarks[5], landmarks[6], indexTip),
      fingerExtension(wrist, landmarks[9], landmarks[10], middleTip),
      fingerExtension(wrist, landmarks[13], landmarks[14], ringTip),
      fingerExtension(wrist, landmarks[17], landmarks[18], pinkyTip),
    ];
    const otherFingersAverage = (extensions[1] + extensions[2] + extensions[3]) / 3;
    const indexReach = landmarkDistance2D(indexTip, wrist, videoAspect) / palmLength2D;

    // A REAL tight fist has ALL 4 fingers tightly curled into the palm (index tip tucked close to knuckles/palm)
    const tightFist =
      extensions.every((ext) => ext < 0.28) &&
      otherFingersAverage < 0.22 &&
      indexReach < 1.18;

    // Strict flat-hand guard ONLY prevents accidental pinch-click if a flat open hand turns 90° edge-on
    const isStrictFlatOpen =
      extensions[0] > 0.88 &&
      otherFingersAverage > 0.80 &&
      normalizedPinchDistance > 0.25;

    // STAGE 3: ACTUAL PINCH ACTION — calibrated sweet-spot + personal pinch_ready baseline adaptation!
    // - Direct physical contact (< 0.27): instant 1-frame trigger
    // - Confirmed physical contact (< 0.30): 2-frame confirm (~88ms)
    // - Adaptive pinch from held pinch_ready (>= 150ms in pinch_ready, then closes by >= 0.12 down to < 0.33):
    //   catches slightly angled webcam pinches reliably WITHOUT ever false-firing during open_palm -> pinch_ready!
    const wasHeldInPinchReady =
      this.isPinchReady && nowMs - this.pinchReadyEnteredAt >= 150;
    const isAdaptivePinchFromReady =
      wasHeldInPinchReady &&
      normalizedPinchDistance < 0.33 &&
      this.pinchReadyBaseline - normalizedPinchDistance >= 0.12 &&
      !tightFist &&
      !isStrictFlatOpen;
    const isDirectPinchContact = normalizedPinchDistance < 0.27 && !tightFist && !isStrictFlatOpen;
    const pinchContactCandidate = normalizedPinchDistance < 0.30 && !tightFist && !isStrictFlatOpen;
    const isFist = tightFist && !isDirectPinchContact;

    if (isFist || isStrictFlatOpen) {
      this.isPinching = false;
      this.pinchLastStrictTime = 0;
      this.pinchStartFrames = 0;
    } else if (this.isPinching) {
      if (pinchContactCandidate) this.pinchLastStrictTime = nowMs;
      // Clean hysteresis release: exits pinch right back into pinch_ready once fingers open past 0.35!
      const remainsPinched =
        normalizedPinchDistance < 0.35 &&
        !tightFist &&
        nowMs - this.pinchLastStrictTime <= 135;
      if (!remainsPinched) {
        this.isPinching = false;
        this.pinchLastStrictTime = 0;
        // Return cleanly into pinch_ready without resetting to open_palm!
        this.isPinchReady = true;
        this.pinchReadyEnteredAt = nowMs;
        this.pinchReadyExitFrames = 0;
        this.pinchReadyBaseline = Math.max(normalizedPinchDistance, 0.44);
      }
    } else {
      this.pinchStartFrames = pinchContactCandidate ? this.pinchStartFrames + 1 : 0;
      if (isDirectPinchContact || isAdaptivePinchFromReady || this.pinchStartFrames >= 2) {
        this.isPinching = true;
        this.pinchLastStrictTime = nowMs;
        this.pinchStartFrames = 0;
      }
    }
    const isPinching = this.isPinching;

    // STAGE 2: PINCH-READY POSE WITH SCHMITT-TRIGGER HYSTERESIS (ZERO flicker back to open_palm!)
    // - Enter pinch_ready easily when thumb & index move together (< 0.74, or < 0.82 with slightly arched index)
    // - Stay locked in pinch_ready until fingers genuinely spread wide open (> 0.84 for 2 consecutive frames!)
    if (isFist) {
      this.isPinchReady = false;
      this.pinchReadyExitFrames = 0;
    } else if (isPinching) {
      this.isPinchReady = false;
      this.pinchReadyExitFrames = 0;
    } else if (this.isPinchReady) {
      const clearlyWideOpen =
        normalizedPinchDistance > 0.84 &&
        extensions.every((ext) => ext > 0.48);
      if (clearlyWideOpen) {
        this.pinchReadyExitFrames += 1;
        if (this.pinchReadyExitFrames >= 2) {
          this.isPinchReady = false;
          this.pinchReadyExitFrames = 0;
        }
      } else {
        this.pinchReadyExitFrames = 0;
        // Gently track the user's resting pinch-ready opening width (only while comfortably open >= 0.37)
        if (normalizedPinchDistance >= 0.37) {
          this.pinchReadyBaseline =
            this.pinchReadyBaseline * 0.82 + normalizedPinchDistance * 0.18;
        }
      }
    } else {
      const entersPinchReady =
        normalizedPinchDistance < 0.74 ||
        (normalizedPinchDistance < 0.82 && extensions[0] < 0.80);
      if (entersPinchReady) {
        this.isPinchReady = true;
        this.pinchReadyEnteredAt = nowMs;
        this.pinchReadyExitFrames = 0;
        this.pinchReadyBaseline = Math.max(0.45, Math.min(0.74, normalizedPinchDistance));
      }
    }
    const isPinchReady = this.isPinchReady;

    let gesture: HandGestureState['gesture'] = 'move';
    if (isFist) {
      gesture = 'fist';
    } else if (isPinching) {
      gesture = 'pinch';
    } else if (isPinchReady) {
      gesture = 'pinch_ready';
    } else if (extensions.every((extension) => extension > 0.45)) {
      gesture = 'open_palm';
    }

    // Draw Skeleton on PIP Canvas (blue = open, amber = pinch-ready, cyan = active pinch!)
    this.drawSkeleton(ctx, landmarks, w, h, isPinchReady, isPinching);

    // Emit on meaningful cursor movement (0.004) while reacting IMMEDIATELY to any gesture / pinch change!
    const cursorMoved =
      Math.abs(cursorX - this.lastEmittedCursorX) >= 0.004 ||
      Math.abs(cursorY - this.lastEmittedCursorY) >= 0.004;
    const pinchChanged = Math.abs(normalizedPinchDistance - this.lastEmittedPinchDistance) >= 0.03;
    const stateChanged =
      !this.lastEmittedHasHand ||
      gesture !== this.lastEmittedGesture ||
      isPinchReady !== this.lastEmittedPinchReady ||
      isPinching !== this.lastEmittedPinching ||
      cursorMoved ||
      pinchChanged ||
      deltaX !== 0 ||
      deltaY !== 0;

    if (!stateChanged) return;

    this.lastEmittedHasHand = true;
    this.lastEmittedGesture = gesture;
    this.lastEmittedPinchReady = isPinchReady;
    this.lastEmittedPinching = isPinching;
    this.lastEmittedCursorX = cursorX;
    this.lastEmittedCursorY = cursorY;
    this.lastEmittedPinchDistance = normalizedPinchDistance;

    // Emit state
    this.onGestureCallback?.({
      hasHand: true,
      gesture,
      cursorX,
      cursorY,
      deltaX,
      deltaY,
      pinchDistance: normalizedPinchDistance,
      isPinchReady,
      isPinching,
    });
  }

  private drawSkeleton(
    ctx: CanvasRenderingContext2D,
    landmarks: Array<{ x: number; y: number }>,
    w: number,
    h: number,
    isPinchReady: boolean,
    isPinching: boolean
  ) {
    const connections = [
      [0, 1], [1, 2], [2, 3], [3, 4], // Thumb
      [0, 5], [5, 6], [6, 7], [7, 8], // Index
      [5, 9], [9, 10], [10, 11], [11, 12], // Middle
      [9, 13], [13, 14], [14, 15], [15, 16], // Ring
      [13, 17], [17, 18], [18, 19], [19, 20], // Pinky
      [0, 17], // Palm base
    ];

    ctx.save();
    // Mirror horizontally so the skeleton aligns with user mirror video
    ctx.translate(w, 0);
    ctx.scale(-1, 1);

    // Draw lines
    ctx.strokeStyle = isPinching
      ? 'rgba(0, 240, 255, 0.96)'
      : isPinchReady
        ? 'rgba(251, 191, 36, 0.88)'
        : 'rgba(147, 197, 253, 0.65)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (const [start, end] of connections) {
      const p1 = landmarks[start];
      const p2 = landmarks[end];
      ctx.moveTo(p1.x * w, p1.y * h);
      ctx.lineTo(p2.x * w, p2.y * h);
    }
    ctx.stroke();

    // Draw joints
    for (let i = 0; i < landmarks.length; i++) {
      const p = landmarks[i];
      const isTip = [4, 8, 12, 16, 20].includes(i);
      const isPinchFinger = i === 4 || i === 8;
      ctx.fillStyle = isTip
        ? isPinching && isPinchFinger
          ? '#00f0ff'
          : isPinchReady && isPinchFinger
            ? '#fde047'
            : '#ffffff'
        : isPinchReady
          ? 'rgba(245, 158, 11, 0.85)'
          : 'rgba(59, 130, 246, 0.85)';

      const radius = isTip ? (isPinchFinger && (isPinchReady || isPinching) ? 5 : 4.5) : 3;
      ctx.beginPath();
      ctx.arc(p.x * w, p.y * h, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

export const handTracker = new HandTrackerEngine();
