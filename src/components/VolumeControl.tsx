import React, { useEffect, useState } from 'react';
import { Volume1, Volume2, VolumeX } from 'lucide-react';
import { chimeAudio } from '../utils/audio';

interface Props {
  /** Optional callback kept in sync with App's settings.musicEnabled when inside the 3D scene */
  onMuteChange?: (muted: boolean) => void;
  /** Optional extra container positioning classes */
  className?: string;
}

/**
 * Compact, luxury gold-trimmed Volume Pill with interactive slider (0-100%) + one-tap mute toggle.
 * Synchronizes live with ChimeAudioEngine across both "My Secret" (Quiz) and the Christmas BGM (3D Tree).
 */
export const VolumeControl = React.memo<Props>(({ onMuteChange, className = '' }) => {
  const [volState, setVolState] = useState(() => chimeAudio.getVolumeState());
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    return chimeAudio.subscribeVolume(setVolState);
  }, []);

  const effectivePct = volState.muted ? 0 : Math.round(volState.volume * 100);

  const handleToggleMute = () => {
    const nextMuted = chimeAudio.toggleMute();
    onMuteChange?.(nextMuted);
  };

  const handleRangeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawPct = Number(e.target.value);
    const nextVol = rawPct / 100;
    chimeAudio.setUserVolume(nextVol);
    onMuteChange?.(rawPct <= 0);
  };

  const VolumeIcon = volState.muted || effectivePct === 0
    ? VolumeX
    : effectivePct < 45
      ? Volume1
      : Volume2;

  return (
    <div
      className={`pointer-events-auto flex items-center gap-2 rounded-full border border-amber-200/30 bg-[#070e20]/80 px-2.5 py-2 shadow-[0_8px_28px_rgba(0,0,0,0.45)] backdrop-blur-md transition-all duration-300 hover:border-amber-200/60 ${className}`}
      onMouseEnter={() => setExpanded(true)}
      onMouseLeave={() => setExpanded(false)}
    >
      <button
        type="button"
        onClick={handleToggleMute}
        title={volState.muted ? 'Attiva audio' : 'Disattiva audio'}
        aria-label={volState.muted ? 'Attiva audio' : 'Disattiva audio'}
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors ${
          volState.muted
            ? 'text-white/55 hover:text-amber-100'
            : 'text-amber-200 hover:text-white'
        }`}
      >
        <VolumeIcon size={17} />
      </button>

      {/* Smoothly expandable volume slider (always visible on hover/focus or compactly accessible) */}
      <div
        className={`flex items-center gap-2 overflow-hidden transition-all duration-300 ${
          expanded ? 'w-28 pr-1.5 opacity-100' : 'w-20 sm:w-24 pr-1 opacity-90'
        }`}
      >
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={effectivePct}
          onChange={handleRangeChange}
          aria-label="Volume musica"
          className="christmas-volume-slider w-full cursor-pointer"
          style={{
            background: `linear-gradient(90deg, rgba(253, 224, 138, 0.92) 0%, rgba(251, 191, 36, 0.95) ${effectivePct}%, rgba(255, 255, 255, 0.16) ${effectivePct}%, rgba(255, 255, 255, 0.16) 100%)`,
          }}
        />
        <span className="w-7 shrink-0 text-right text-[10px] font-medium tabular-nums text-amber-100/75">
          {effectivePct}%
        </span>
      </div>
    </div>
  );
});

VolumeControl.displayName = 'VolumeControl';
