import React, { useState } from 'react';
import { Info } from 'lucide-react';
import { TreeSettings, PortraitLoadStatus } from '../types';
import { CanvasHandle } from './ChristmasTreeCanvas';
import { VolumeControl } from './VolumeControl';

interface Props {
  settings: TreeSettings;
  onUpdateSettings?: (updater: (prev: TreeSettings) => TreeSettings) => void;
  portraitStatus?: { status: PortraitLoadStatus; message?: string };
  canvasRef?: React.RefObject<CanvasHandle>;
  onToggleAudio?: () => void;
}

export const ControlsPanel = React.memo<Props>(({
  onUpdateSettings,
}) => {
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isHelpHovered, setIsHelpHovered] = useState(false);

  return (
    <>
      {/* Top Right Luxury Volume Slider + Mute Toggle */}
      <div className="fixed top-4 right-4 z-40 flex items-center gap-2 pointer-events-auto">
        <VolumeControl
          onMuteChange={(muted) => {
            onUpdateSettings?.((prev) =>
              prev.musicEnabled === !muted ? prev : { ...prev, musicEnabled: !muted },
            );
          }}
        />
      </div>

      {/* Bottom Left Minimal Hand Gesture Guide */}
      <div
        className="fixed bottom-4 left-4 z-40 pointer-events-auto"
        onPointerEnter={(event) => {
          if (event.pointerType === 'mouse') setIsHelpHovered(true);
        }}
        onPointerLeave={() => setIsHelpHovered(false)}
      >
        {(isHelpOpen || isHelpHovered) && (
          <div
            id="gesture-help"
            role="tooltip"
            className="absolute bottom-full left-0 mb-3 w-64 rounded-2xl border border-white/15 bg-[#07101c]/85 p-4 text-left text-xs text-white/80 shadow-2xl backdrop-blur-xl"
          >
            <h2 className="mb-2 font-semibold text-cyan-200">Gesti della mano</h2>
            <p className="mb-1.5">Palmo aperto: rivela il ritratto e fai girare dolcemente i pacchetti spostando la mano.</p>
            <p className="mb-1.5">Mano a pinza vicino a un pacchetto: rallenta per mirare.</p>
            <p className="mb-1.5">Chiudi indice e pollice (pizzico): scarta o richiudi la foto.</p>
            <p>Pugno chiuso: ricomponi l&apos;albero di Natale.</p>
          </div>
        )}
        <button
          type="button"
          aria-label="Istruzioni per i gesti"
          aria-expanded={isHelpOpen || isHelpHovered}
          aria-controls="gesture-help"
          onClick={() => setIsHelpOpen((open) => !open)}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-black/45 text-white/75 shadow-lg backdrop-blur-md transition-colors hover:border-cyan-300/50 hover:bg-black/65 hover:text-cyan-100"
        >
          <Info size={17} />
        </button>
      </div>
    </>
  );
});

ControlsPanel.displayName = 'ControlsPanel';
