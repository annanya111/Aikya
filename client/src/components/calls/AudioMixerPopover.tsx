import { Volume2, VolumeX, X } from 'lucide-react';
import { useRoomStore } from '../../stores/useRoomStore';

interface AudioMixerPopoverProps {
  open: boolean;
  onClose: () => void;
}

export function AudioMixerPopover({ open, onClose }: AudioMixerPopoverProps) {
  const remoteVoiceVolume = useRoomStore((s) => s.remoteVoiceVolume);
  const sharedMediaVolume = useRoomStore((s) => s.sharedMediaVolume);
  const gameSfxVolume = useRoomStore((s) => s.gameSfxVolume);
  const sharedAudioMuted = useRoomStore((s) => s.sharedAudioMuted);
  const duckingEnabled = useRoomStore((s) => s.duckingEnabled);

  const setRemoteVoiceVolume = useRoomStore((s) => s.setRemoteVoiceVolume);
  const setSharedMediaVolume = useRoomStore((s) => s.setSharedMediaVolume);
  const setGameSfxVolume = useRoomStore((s) => s.setGameSfxVolume);
  const setSharedAudioMuted = useRoomStore((s) => s.setSharedAudioMuted);
  const setDuckingEnabled = useRoomStore((s) => s.setDuckingEnabled);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label="Audio mixer"
      className="aikya-card absolute bottom-16 right-0 z-40 w-80 max-w-[calc(100vw-2rem)] p-4"
      style={{ boxShadow: 'var(--shadow-floating)' }}
    >
      <div className="mb-3 flex items-center justify-between">
        <span className="text-sm font-semibold">Sound Mix</span>
        <button type="button" onClick={onClose} aria-label="Close audio controls" className="rounded-full p-1 hover:opacity-70">
          <X size={15} />
        </button>
      </div>

      <div className="space-y-4 text-xs">
        <label className="block space-y-1">
          <div className="flex justify-between">
            <span>Their voice</span>
            <span>{Math.round(remoteVoiceVolume * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={remoteVoiceVolume}
            onChange={(e) => setRemoteVoiceVolume(Number(e.target.value))}
            className="w-full accent-[#748D6D]"
          />
        </label>

        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <span>Shared screen sound</span>
            <div className="flex items-center gap-2">
              <span>{sharedAudioMuted ? 'Muted' : `${Math.round(sharedMediaVolume * 100)}%`}</span>
              <button
                type="button"
                onClick={() => setSharedAudioMuted(!sharedAudioMuted)}
                aria-label={sharedAudioMuted ? 'Unmute shared audio' : 'Mute shared audio'}
                className="rounded-full p-1"
                style={{ backgroundColor: 'var(--bg-surface-sage)' }}
              >
                {sharedAudioMuted ? <VolumeX size={12} /> : <Volume2 size={12} />}
              </button>
            </div>
          </div>
          <input
            type="range"
            aria-label="Shared multimedia audio volume"
            min={0}
            max={1}
            step={0.05}
            value={sharedMediaVolume}
            onChange={(e) => setSharedMediaVolume(Number(e.target.value))}
            className="w-full accent-[#B87985]"
          />
        </div>

        <label className="block space-y-1">
          <div className="flex justify-between">
            <span>Game sounds</span>
            <span>{Math.round(gameSfxVolume * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={gameSfxVolume}
            onChange={(e) => setGameSfxVolume(Number(e.target.value))}
            className="w-full accent-[#C47C60]"
          />
        </label>

        <label className="flex cursor-pointer items-start gap-2 border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
          <input
            type="checkbox"
            checked={duckingEnabled}
            onChange={(e) => setDuckingEnabled(e.target.checked)}
            className="mt-0.5 accent-[#748D6D]"
          />
          <span style={{ color: 'var(--text-muted)' }}>
            Gently lower shared sound while talking
          </span>
        </label>
      </div>
    </div>
  );
}
