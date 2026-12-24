import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Loader2 } from 'lucide-react';
import { CameraStatus, handTracker } from '../utils/handTracker';
import type { HandGestureState } from '../types';

interface Props {
  onGesture: (state: HandGestureState) => void;
}

export const HandTrackingWebcam = React.memo<Props>(({ onGesture }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isMountedRef = useRef(true);
  const [status, setStatus] = useState<CameraStatus>('starting');

  const startCamera = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return;
    setStatus('starting');
    void handTracker.init(
      videoRef.current,
      canvasRef.current,
      (st) => {
        if (isMountedRef.current) onGesture(st);
      },
      (nextStatus) => {
        if (isMountedRef.current) setStatus(nextStatus);
      },
    );
  }, [onGesture]);

  useEffect(() => {
    isMountedRef.current = true;
    // Component mounts strictly after the 3D intro finishes, so start tracking right away!
    const timerId = window.setTimeout(() => {
      if (isMountedRef.current) startCamera();
    }, 150);

    return () => {
      isMountedRef.current = false;
      window.clearTimeout(timerId);
      handTracker.stop();
    };
  }, [startCamera]);

  const needsManualRetry =
    status === 'permission_denied' || status === 'error' || status === 'no_camera';

  return (
    <div
      className={`fixed bottom-4 right-4 z-40 h-28 w-36 overflow-hidden rounded-xl border border-white/15 bg-black/70 shadow-lg max-sm:bottom-auto max-sm:left-4 max-sm:right-auto max-sm:top-4 ${
        needsManualRetry ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        aria-label="Anteprima videocamera"
        className="absolute inset-0 h-full w-full object-cover scale-x-[-1]"
      />
      <canvas
        ref={canvasRef}
        width={220}
        height={165}
        aria-hidden="true"
        className="absolute inset-0 h-full w-full pointer-events-none"
      />

      {status === 'starting' && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-black/55 px-2 text-center">
          <Loader2 size={16} className="animate-spin text-amber-200/80" />
          <span className="text-[10px] tracking-wider text-amber-100/80">
            Avvio camera…
          </span>
        </div>
      )}

      {needsManualRetry && (
        <button
          type="button"
          onClick={startCamera}
          className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-black/80 px-2 text-center text-amber-100 transition-colors hover:bg-amber-950/75"
        >
          <Camera size={17} className="text-amber-300" />
          <span className="text-[11px] font-semibold leading-tight text-amber-100">
            Attiva camera
          </span>
          <span className="text-[9px] leading-tight text-amber-200/65">
            {status === 'permission_denied'
              ? 'Consenti accesso'
              : status === 'no_camera'
                ? 'Camera non trovata'
                : 'Tocca per riprovare'}
          </span>
        </button>
      )}
    </div>
  );
}, (previous, next) => previous.onGesture === next.onGesture);
