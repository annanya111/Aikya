import { Gauge, X, Check } from 'lucide-react';
import { PROFILE_OPTIONS } from '../../services/sync/qualityProfiles';
import type { QualityProfileId } from '../../services/sync/types';
import { useCall } from '../../providers/CallProvider';
import { useRoomStore } from '../../stores/useRoomStore';

interface QualityProfilePopoverProps {
  open: boolean;
  onClose: () => void;
}

export function QualityProfilePopover({ open, onClose }: QualityProfilePopoverProps) {
  const { selectQualityProfile } = useCall();
  const activeProfile = useRoomStore((s) => s.qualityProfile);
  const syncStatus = useRoomStore((s) => s.syncStatus);

  if (!open) return null;

  const choose = (id: QualityProfileId) => {
    selectQualityProfile(id);
  };

  return (
    <div
      role="dialog"
      aria-label="Quality profile selector"
      className="aikya-card absolute bottom-16 right-0 z-40 w-80 max-w-[calc(100vw-2rem)] p-4"
      style={{ boxShadow: 'var(--shadow-floating)' }}
    >
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Gauge size={15} aria-hidden="true" style={{ color: 'var(--accent-terracotta-text)' }} />
          <span>Video &amp; Sound Quality</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close quality selector"
          className="rounded-full p-1 hover:opacity-70"
        >
          <X size={15} aria-hidden="true" />
        </button>
      </div>

      <div className="space-y-1.5">
        {PROFILE_OPTIONS.map((opt) => {
          const selected = activeProfile === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => choose(opt.id)}
              aria-pressed={selected}
              className="flex w-full items-start justify-between gap-2 rounded-[12px] border px-3 py-2 text-left transition-colors"
              style={{
                backgroundColor: selected ? 'var(--bg-surface-warm)' : 'transparent',
                borderColor: selected ? 'var(--accent-terracotta-text)' : 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <div>
                <div className="text-xs font-semibold">{opt.label}</div>
                <div className="text-[11px] leading-snug" style={{ color: 'var(--text-muted)' }}>
                  {opt.hint}
                </div>
              </div>
              {selected && (
                <Check size={14} aria-hidden="true" className="mt-0.5 shrink-0" style={{ color: 'var(--accent-terracotta-text)' }} />
              )}
            </button>
          );
        })}
      </div>

      <p className="mt-3 border-t pt-2.5 text-[11px] leading-relaxed" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
        Aikya adapts gently to your internet speed and device — smoother connections give clearer video.
        {activeProfile === 'auto' && syncStatus.grade !== 'idle' && (
          <span> Right now using <strong>{syncStatus.effectiveProfile}</strong>.</span>
        )}
      </p>
    </div>
  );
}
