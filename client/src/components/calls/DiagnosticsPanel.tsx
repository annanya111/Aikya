import { useEffect, useState } from 'react';
import { X, Activity } from 'lucide-react';
import { useCall } from '../../providers/CallProvider';
import { useRoomStore } from '../../stores/useRoomStore';
import type { WebRtcStatsSnapshot } from '../../services/network/statsCollector';

function fmt(val: number | string | null, unit = ''): string {
  if (val === null || val === undefined) return '—';
  return `${val}${unit}`;
}

/**
 * Optional collapsible diagnostics drawer displaying 100% real WebRTC getStats() measurements.
 * Subscribes locally ONLY while open so video tiles never re-render every stats tick.
 */
export function DiagnosticsPanel() {
  const open = useRoomStore((s) => s.diagnosticsOpen);
  const setOpen = useRoomStore((s) => s.setDiagnosticsOpen);
  const pcState = useRoomStore((s) => s.pcConnectionState);
  const iceState = useRoomStore((s) => s.iceConnectionState);
  const pcInstanceId = useRoomStore((s) => s.pcInstanceId);
  const socketConnected = useRoomStore((s) => s.socketConnected);
  const syncStatus = useRoomStore((s) => s.syncStatus);
  const qualityProfile = useRoomStore((s) => s.qualityProfile);
  const { subscribeDiagnosticsStats } = useCall();

  const [stats, setStats] = useState<WebRtcStatsSnapshot | null>(null);

  useEffect(() => {
    if (!open) return;
    return subscribeDiagnosticsStats(setStats);
  }, [open, subscribeDiagnosticsStats]);

  if (!open) return null;

  const rows: Array<[string, string]> = [
    ['Signalling Socket', socketConnected ? 'Connected' : 'Disconnected'],
    ['Recovery Phase', syncStatus.recoveryStatus],
    ['Quality Grade', syncStatus.grade === 'idle' ? '—' : syncStatus.grade],
    ['Profile / Effective', `${qualityProfile} → ${syncStatus.effectiveProfile}`],
    ['Adaptive Tier', syncStatus.tier],
    ['Peer Connection', pcState],
    ['ICE State', iceState],
    ['PC Instance (verify switch)', pcInstanceId ?? 'None'],
    ['Candidate / Protocol', stats?.connectionType ? `${stats.connectionType} (${stats.protocol ?? '—'})` : '—'],
    ['RTT', fmt(stats?.rttMs ?? null, ' ms')],
    ['Avail. Outgoing Bitrate', fmt(stats?.availableOutgoingKbps ?? null, ' kbps')],
    ['Outbound Video', `${fmt(stats?.outboundVideoKbps ?? null, ' kbps')} · ${fmt(stats?.outboundResolution ?? null)} @ ${fmt(stats?.outboundFps ?? null, ' fps')}`],
    ['Inbound Video', `${fmt(stats?.inboundVideoKbps ?? null, ' kbps')} · ${fmt(stats?.inboundResolution ?? null)} @ ${fmt(stats?.inboundFps ?? null, ' fps')}`],
    ['Frames Enc / Dec / Drop', `${fmt(stats?.framesEncoded ?? null)} / ${fmt(stats?.framesDecoded ?? null)} / ${fmt(stats?.framesDropped ?? null)}`],
    ['Freeze Count / Total', `${fmt(stats?.freezeCount ?? null)} / ${fmt(stats?.totalFreezeDurationSec ?? null, ' s')}`],
    ['Video Jitter / Loss', `${fmt(stats?.videoJitterMs ?? null, ' ms')} / ${fmt(stats?.videoPacketLossPct ?? null, '%')}`],
    ['Audio Jitter / Loss', `${fmt(stats?.audioJitterMs ?? null, ' ms')} / ${fmt(stats?.audioPacketLossPct ?? null, '%')}`],
    ['Video Jitter Buffer Delay', fmt(stats?.videoJitterBufferDelayMs ?? null, ' ms')],
    ['Audio Jitter Buffer Delay', fmt(stats?.audioJitterBufferDelayMs ?? null, ' ms')],
    ['Quality Limitation', fmt(stats?.qualityLimitationReason ?? null)],
    ['Screen Audio Ch. / Stereo Req', `${fmt(stats?.audioChannels ?? null)} / ${syncStatus.stereoRequested ? 'Yes (best-effort)' : 'No'}`],
    ['Audio Ducking Active', syncStatus.duckingActive ? 'Yes' : 'No'],
  ];

  return (
    <aside
      aria-label="Connection diagnostics"
      className="fixed right-4 top-20 z-40 w-[350px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-[20px] border"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        boxShadow: 'var(--shadow-floating)',
      }}
    >
      <div
        className="flex items-center justify-between border-b px-4 py-3"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Activity size={15} aria-hidden="true" style={{ color: 'var(--accent-sage-text)' }} />
          <span>Connection Details</span>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-full p-1 hover:opacity-75"
          aria-label="Close diagnostics"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="max-h-[65vh] overflow-y-auto px-4 py-3 text-xs">
        <p className="mb-2 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          Real-time readings from your connection for troubleshooting. These numbers don&apos;t measure exact audio-video sync. A dash (—) means waiting for video or unavailable in your browser.
        </p>
        {syncStatus.reasons.length > 0 && (
          <p
            className="mb-3 rounded-[10px] px-2.5 py-2 text-[11px]"
            style={{ backgroundColor: 'var(--bg-surface-warm)', color: 'var(--text-primary)' }}
          >
            <strong>Assessment:</strong> {syncStatus.reasons.join(' · ')}
          </p>
        )}
        <dl className="space-y-1.5">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3 border-b pb-1" style={{ borderColor: 'var(--border-subtle)' }}>
              <dt style={{ color: 'var(--text-muted)' }}>{label}</dt>
              <dd className="text-right font-mono font-medium" style={{ color: 'var(--text-primary)' }}>
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </aside>
  );
}
